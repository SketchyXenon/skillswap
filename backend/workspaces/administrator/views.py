"""Role-gated, paginated record management for application administrators."""
from datetime import timedelta

from django.core.exceptions import (FieldDoesNotExist,
                                    ValidationError as DjangoValidationError)
from django.db import IntegrityError, transaction
from django.db.models import BooleanField, ForeignKey, Q
from django.db.models.deletion import ProtectedError
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.models import (Achievement, Program, Review, Skill, SkillNeed,
                         SkillOffer, SwapRequest, SwapSession, User)
from core.views import (RequireExplicitConfirmationMixin, _create_embedding,
                        locked_listing_update)
from core.services.achievements import evaluate_achievements
from core.services.streaks import update_streak_for_completed_session
from workspaces.permissions import IsApplicationAdmin
from .serializers import (AdminAchievementSerializer, AdminNeedSerializer,
                          AdminOfferSerializer, AdminProgramSerializer,
                          AdminReviewSerializer, AdminSessionSerializer,
                          AdminSkillSerializer, AdminSwapRequestSerializer,
                          AdminUserSerializer)


def _unique_field_conflicts(serializer):
    model = serializer.Meta.model
    instance = serializer.instance
    conflicts = {}
    for name, value in serializer.validated_data.items():
        try:
            field = model._meta.get_field(name)
        except FieldDoesNotExist:
            continue
        if not field.unique or value is None:
            continue
        matches = model.objects.filter(**{name: value})
        if instance is not None:
            matches = matches.exclude(pk=instance.pk)
        if matches.exists():
            conflicts[name] = 'A record with this value already exists.'
    return conflicts


class AdminWorkspaceView(APIView):
    permission_classes = [IsAuthenticated, IsApplicationAdmin]

    def get(self, request):
        return Response({'module': 'admin', 'status': 'ready', 'user': {
            'id': request.user.pk, 'username': request.user.get_username(),
            'role': request.user.role,
        }})


class AdminRecordViewSet(RequireExplicitConfirmationMixin,
                         mixins.ListModelMixin, mixins.RetrieveModelMixin,
                         mixins.UpdateModelMixin, mixins.DestroyModelMixin,
                         viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, IsApplicationAdmin]
    search_fields = ()
    ordering_fields = ('id',)
    filter_fields = ()
    confirmation_actions = RequireExplicitConfirmationMixin.confirmation_actions | {'bulk'}

    def perform_update(self, serializer):
        # UpdateModelMixin fetched an unlocked instance before validation.
        # Reload under a row lock before applying the validated partial fields
        # so separate concurrent edits do not overwrite each other.
        try:
            with transaction.atomic():
                current = self.queryset.model.objects.select_for_update().get(
                    pk=serializer.instance.pk)
                serializer.instance = current
                serializer.save()
        except IntegrityError:
            conflicts = _unique_field_conflicts(serializer)
            if conflicts:
                raise ValidationError(conflicts)
            raise

    def get_queryset(self):
        qs = self.queryset.all()
        search = self.request.query_params.get('search', '').strip()
        if search and self.search_fields:
            for term in search.split():
                term_query = Q()
                for field in self.search_fields:
                    term_query |= Q(**{f'{field}__icontains': term})
                qs = qs.filter(term_query)
        for field in self.filter_fields:
            value = self.request.query_params.get(field)
            if value is not None:
                model_field = self.queryset.model._meta.get_field(field.removesuffix('_id'))
                try:
                    if isinstance(model_field, BooleanField):
                        boolean_values = {'true': True, '1': True,
                                          'false': False, '0': False}
                        if value.lower() not in boolean_values:
                            raise DjangoValidationError('Use true or false.')
                        value = boolean_values[value.lower()]
                    elif isinstance(model_field, ForeignKey):
                        value = model_field.target_field.to_python(value)
                    else:
                        value = model_field.to_python(value)
                except (DjangoValidationError, ValueError, TypeError):
                    raise ValidationError({field: 'Choose a valid filter value.'})
                qs = qs.filter(**{field: value})
        ordering = self.request.query_params.get('ordering', '-id')
        if ordering.removeprefix('-') in self.ordering_fields:
            qs = qs.order_by(ordering)
        return qs

    def destroy(self, request, *args, **kwargs):
        if request.data.get('confirm_delete_id') != str(kwargs.get('pk')):
            raise ValidationError({
                'confirm_delete_id': 'Confirm the exact record identifier in the final delete step.'})
        try:
            with transaction.atomic():
                if self.queryset.model is User:
                    list(User.objects.filter(role=User.Role.ADMIN, is_active=True)
                         .order_by('pk').select_for_update().values_list('pk', flat=True))
                return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response({'detail': 'This record is linked to existing data and cannot be deleted.'},
                            status=status.HTTP_409_CONFLICT)

    def perform_destroy(self, instance):
        if isinstance(instance, User):
            if instance.pk == self.request.user.pk:
                raise ValidationError({'detail': 'You cannot delete your own administrator account.'})
            if (instance.role == User.Role.ADMIN and instance.is_active and
                    not User.objects.filter(role=User.Role.ADMIN, is_active=True)
                    .exclude(pk=instance.pk).exists()):
                raise ValidationError({'detail': 'Keep at least one active administrator account.'})
        instance.delete()

    @action(detail=False, methods=['post'])
    def bulk(self, request):
        ids = request.data.get('ids')
        operation = request.data.get('operation')
        is_active = request.data.get('is_active')
        if not isinstance(ids, list) or not ids or len(ids) > 100:
            raise ValidationError({'ids': 'Choose between 1 and 100 records.'})
        if any(isinstance(value, bool) or not str(value).isdecimal() for value in ids):
            raise ValidationError({'ids': 'Every record identifier must be a positive integer.'})
        normalized_ids = [int(value) for value in ids]
        if any(value <= 0 for value in normalized_ids) or len(set(normalized_ids)) != len(normalized_ids):
            raise ValidationError({'ids': 'Identifiers must be positive and unique.'})
        if operation != 'set_active' or not isinstance(is_active, bool):
            raise ValidationError({'operation': 'Choose a supported activation change.'})
        if self.queryset.model not in {User, Program, SkillOffer}:
            raise ValidationError({'operation': 'Batch activation is unavailable for this record type.'})
        with transaction.atomic():
            queryset = self.get_queryset().model.objects.filter(pk__in=normalized_ids)
            if self.queryset.model is User:
                # Serialize all bulk administrator-role changes so two requests
                # cannot concurrently remove the last active administrator.
                list(User.objects.filter(role=User.Role.ADMIN, is_active=True)
                     .order_by('pk').select_for_update().values_list('pk', flat=True))
            records = list(queryset.order_by('pk').select_for_update())
            if len(records) != len(normalized_ids):
                raise ValidationError({'ids': 'Some selected records no longer exist. Refresh and try again.'})
            if self.queryset.model is User:
                if not is_active and any(record.pk == request.user.pk for record in records):
                    raise ValidationError({'ids': 'You cannot deactivate your own account.'})
                active_admins = User.objects.filter(role=User.Role.ADMIN, is_active=True)
                selected_admins = {record.pk for record in records
                                   if record.role == User.Role.ADMIN and record.is_active}
                remaining = active_admins.exclude(pk__in=selected_admins).count()
                if not is_active and remaining == 0:
                    raise ValidationError({'ids': 'Keep at least one active administrator account.'})
            updated = queryset.update(is_active=is_active)
        return Response({'updated': updated, 'ids': normalized_ids,
                         'is_active': is_active})


class AdminUserViewSet(AdminRecordViewSet):
    queryset = User.objects.select_related('program')
    serializer_class = AdminUserSerializer
    search_fields = ('username', 'email', 'student_id', 'staff_id', 'first_name', 'last_name')
    ordering_fields = ('id', 'username', 'email', 'role')
    filter_fields = ('role', 'is_active', 'program_id')

    def perform_update(self, serializer):
        with transaction.atomic():
            locked_admin_ids = list(User.objects.filter(role=User.Role.ADMIN, is_active=True)
                                    .order_by('pk').select_for_update()
                                    .values_list('pk', flat=True))
            current = User.objects.select_for_update().get(pk=serializer.instance.pk)
            role = serializer.validated_data.get('role', current.role)
            is_active = serializer.validated_data.get('is_active', current.is_active)
            removes_admin = current.role == User.Role.ADMIN and (
                role != User.Role.ADMIN or is_active is False)
            if (removes_admin and current.is_active and
                    not User.objects.filter(role=User.Role.ADMIN, is_active=True)
                    .exclude(pk=current.pk).exists()):
                raise ValidationError({'role': 'Keep at least one active administrator account.'})
            if current.pk == self.request.user.pk and (
                    role != current.role or is_active is False):
                raise ValidationError({'detail': 'You cannot change or deactivate your own administrator account.'})
            serializer.instance = current
            serializer.save()


class AdminCatalogViewSet(mixins.CreateModelMixin, AdminRecordViewSet):
    """Catalog rows can be created; workflow records remain update/delete only."""
    confirmation_actions = AdminRecordViewSet.confirmation_actions | {'create'}

    def perform_create(self, serializer):
        try:
            with transaction.atomic():
                serializer.save()
        except IntegrityError:
            conflicts = _unique_field_conflicts(serializer)
            if conflicts:
                raise ValidationError(conflicts)
            raise


class AdminProgramViewSet(AdminCatalogViewSet):
    queryset = Program.objects.all()
    serializer_class = AdminProgramSerializer
    search_fields = ('code', 'name')
    ordering_fields = ('id', 'code', 'name')
    filter_fields = ('is_active',)


class AdminSkillViewSet(AdminCatalogViewSet):
    queryset = Skill.objects.select_related('program')
    serializer_class = AdminSkillSerializer
    search_fields = ('name', 'category', 'program__code')
    ordering_fields = ('id', 'name', 'category')
    filter_fields = ('program_id',)


class AdminOfferViewSet(AdminRecordViewSet):
    queryset = SkillOffer.objects.select_related('user', 'skill', 'skill__program')
    serializer_class = AdminOfferSerializer
    search_fields = ('user__username', 'skill__name', 'description')
    ordering_fields = ('id', 'level', 'is_active')
    filter_fields = ('level', 'is_active')

    def perform_update(self, serializer):
        locked_listing_update(serializer, SkillOffer,
                              embedding_factory=_create_embedding)


class AdminNeedViewSet(AdminRecordViewSet):
    queryset = SkillNeed.objects.select_related('user', 'skill', 'skill__program')
    serializer_class = AdminNeedSerializer
    search_fields = ('user__username', 'skill__name', 'description')
    ordering_fields = ('id',)
    filter_fields = ('skill_id',)

    def perform_update(self, serializer):
        locked_listing_update(serializer, SkillNeed,
                              embedding_factory=_create_embedding)


class AdminReviewViewSet(AdminRecordViewSet):
    queryset = Review.objects.select_related('reviewer', 'reviewee')
    serializer_class = AdminReviewSerializer
    search_fields = ('reviewer__username', 'reviewee__username', 'comment')
    ordering_fields = ('id', 'rating', 'created_at')


class AdminSwapRequestViewSet(AdminRecordViewSet):
    queryset = SwapRequest.objects.select_related(
        'requester', 'receiver', 'offered_offer__skill', 'requested_offer__skill')
    serializer_class = AdminSwapRequestSerializer
    search_fields = ('requester__username', 'receiver__username', 'message')
    ordering_fields = ('id', 'status', 'created_at')
    filter_fields = ('status',)

    def perform_update(self, serializer):
        with transaction.atomic():
            current = SwapRequest.objects.select_for_update().get(
                pk=serializer.instance.pk)
            old_status = current.status
            new_status = serializer.validated_data.get('status', old_status)
            if new_status != old_status:
                allowed = {
                    SwapRequest.Status.PENDING: {
                        SwapRequest.Status.ACCEPTED,
                        SwapRequest.Status.DECLINED,
                        SwapRequest.Status.CANCELLED,
                    },
                    SwapRequest.Status.ACCEPTED: {
                        SwapRequest.Status.CANCELLED,
                        SwapRequest.Status.COMPLETED,
                    },
                }
                if new_status not in allowed.get(old_status, set()):
                    raise ValidationError({
                        'status': f'A request cannot move from {old_status.lower()} '
                                  f'to {new_status.lower()}.'})
                sessions = current.sessions.select_for_update()
                if old_status == SwapRequest.Status.PENDING and new_status == SwapRequest.Status.ACCEPTED:
                    if sessions.exists():
                        raise ValidationError({
                            'status': 'This pending request already has sessions and cannot be accepted again.'})
                elif old_status == SwapRequest.Status.ACCEPTED and new_status == SwapRequest.Status.CANCELLED:
                    if sessions.filter(status=SwapSession.Status.DONE).exists():
                        raise ValidationError({
                            'status': 'A swap with completed sessions cannot be cancelled.'})
                elif old_status == SwapRequest.Status.ACCEPTED and new_status == SwapRequest.Status.COMPLETED:
                    if not sessions.exists() or sessions.exclude(status=SwapSession.Status.DONE).exists():
                        raise ValidationError({
                            'status': 'Complete both sessions before completing this swap.'})

            serializer.instance = current
            serializer.save()
            if old_status == SwapRequest.Status.PENDING and new_status == SwapRequest.Status.ACCEPTED:
                starts_at = timezone.now() + timedelta(days=7)
                SwapSession.objects.bulk_create([
                    SwapSession(
                        swap_request=current,
                        direction=SwapSession.Direction.REQUESTER_TEACHES,
                        scheduled_at=starts_at),
                    SwapSession(
                        swap_request=current,
                        direction=SwapSession.Direction.RECEIVER_TEACHES,
                        scheduled_at=starts_at),
                ])
            elif old_status == SwapRequest.Status.ACCEPTED and new_status == SwapRequest.Status.CANCELLED:
                current.sessions.filter(status=SwapSession.Status.SCHEDULED).update(
                    status=SwapSession.Status.CANCELLED)


class AdminSessionViewSet(AdminRecordViewSet):
    queryset = SwapSession.objects.select_related(
        'swap_request__requester', 'swap_request__receiver')
    serializer_class = AdminSessionSerializer
    search_fields = ('swap_request__requester__username',
                     'swap_request__receiver__username', 'location')
    ordering_fields = ('id', 'scheduled_at', 'status')
    filter_fields = ('status',)

    def perform_update(self, serializer):
        with transaction.atomic():
            swap = SwapRequest.objects.select_for_update().get(
                pk=serializer.instance.swap_request_id)
            session = SwapSession.objects.select_for_update().get(
                pk=serializer.instance.pk)
            if session.status != SwapSession.Status.SCHEDULED:
                raise ValidationError('Only scheduled sessions can be edited.')
            new_status = serializer.validated_data.get('status', session.status)
            scheduled_at = serializer.validated_data.get(
                'scheduled_at', session.scheduled_at)
            schedule_changed = (
                scheduled_at.replace(second=0, microsecond=0) !=
                session.scheduled_at.replace(second=0, microsecond=0))
            completing_existing_session = (
                not schedule_changed and new_status == SwapSession.Status.DONE)
            if (scheduled_at <= timezone.now() and
                    not completing_existing_session):
                raise ValidationError({
                    'scheduled_at': 'Choose a session date and time in the future.'})
            duration = serializer.validated_data.get(
                'duration_mins', session.duration_mins)
            if not 15 <= duration <= 240:
                raise ValidationError({
                    'duration_mins': 'Duration must be between 15 and 240 minutes.'})
            if new_status == SwapSession.Status.CANCELLED and swap.sessions.filter(
                    status=SwapSession.Status.DONE).exists():
                raise ValidationError({
                    'status': 'A session cannot be cancelled after the swap has a completed session.'})

            serializer.validated_data.pop('status', None)
            serializer.instance = session
            serializer.save()
            if new_status == SwapSession.Status.DONE:
                updated = SwapSession.objects.filter(
                    pk=session.pk, status=SwapSession.Status.SCHEDULED,
                ).update(status=SwapSession.Status.DONE)
                if not updated:
                    raise ValidationError({'status': 'This session is no longer scheduled.'})
                session.status = SwapSession.Status.DONE
                if (not swap.sessions.exclude(status=SwapSession.Status.DONE).exists()
                        and swap.status == SwapRequest.Status.ACCEPTED):
                    SwapRequest.objects.filter(
                        pk=swap.pk, status=SwapRequest.Status.ACCEPTED,
                    ).update(status=SwapRequest.Status.COMPLETED)
                for participant in sorted(session.participants(), key=lambda member: member.pk):
                    update_streak_for_completed_session(participant)
                    evaluate_achievements(participant)
            elif new_status == SwapSession.Status.CANCELLED:
                updated = SwapSession.objects.filter(
                    pk=session.pk, status=SwapSession.Status.SCHEDULED,
                ).update(status=SwapSession.Status.CANCELLED)
                if not updated:
                    raise ValidationError({'status': 'This session is no longer scheduled.'})
                session.status = SwapSession.Status.CANCELLED


class AdminAchievementViewSet(AdminCatalogViewSet):
    queryset = Achievement.objects.all()
    serializer_class = AdminAchievementSerializer
    search_fields = ('code', 'name', 'description')
    ordering_fields = ('id', 'code', 'name', 'threshold')
