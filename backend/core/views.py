"""API views. Every endpoint is authenticated; object access is re-checked."""
import logging
from datetime import timedelta
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth import authenticate
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, NotFound, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import (Achievement, PasswordResetToken, Program, Recommendation, Review, Skill,
                     SkillNeed, SkillOffer, Streak, SwapRequest, SwapSession,
                     User)
from .permissions import IsOwnerOrReadOnly, IsSwapParty
from .serializers import (AchievementSerializer, ProgramSerializer,
                          RecommendationSerializer, RegisterSerializer,
                          PasswordResetConfirmSerializer,
                          PasswordResetRequestSerializer,
                          ReviewSerializer, SkillNeedSerializer,
                          SkillOfferSerializer, SkillSerializer,
                          StreakSerializer, SwapRequestCreateSerializer,
                          SwapRequestSerializer, SwapSessionSerializer,
                          duplicate_account_fields,
                          UserSerializer)
from .services.achievements import evaluate_achievements
from .services.embeddings import embed_text
from .services.matching import recommendations_stale, refresh_recommendations
from .services.password_reset import generate_reset_token
from .services.streaks import update_streak_for_completed_session

logger = logging.getLogger(__name__)


class EmbeddingUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = 'The embedding service is unavailable. Your listing was not saved; please try again.'
    default_code = 'embedding_unavailable'


class ConcurrentRecordChange(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = 'This record changed while you were editing it. Reload it and try again.'
    default_code = 'concurrent_record_change'


def locked_listing_update(serializer, model, embedding_factory=None):
    """Apply listing changes without lost updates or holding locks over AI calls."""
    if embedding_factory is None:
        embedding_factory = _create_embedding
    original = serializer.instance
    original_skill_id = original.skill_id
    original_description = original.description
    data = serializer.validated_data
    content_was_submitted = 'skill' in data or 'description' in data

    with transaction.atomic():
        try:
            current = model.objects.select_for_update().get(pk=original.pk)
        except model.DoesNotExist:
            raise NotFound('This listing no longer exists.')
        if content_was_submitted and (
                current.skill_id != original_skill_id or
                current.description != original_description):
            raise ConcurrentRecordChange()
        skill = data.get('skill', current.skill)
        description = data.get('description', current.description)
        needs_embedding = (skill != current.skill or
                           description != current.description)
        if not needs_embedding:
            serializer.instance = current
            try:
                serializer.save()
            except IntegrityError:
                _raise_listing_duplicate_if_present(model, current.user_id, data,
                                                    current.pk)
                raise
            return
        snapshot_skill_id = current.skill_id
        snapshot_description = current.description

    embedding = embedding_factory(skill, description)
    try:
        with transaction.atomic():
            try:
                current = model.objects.select_for_update().get(pk=original.pk)
            except model.DoesNotExist:
                raise NotFound('This listing no longer exists.')
            if (current.skill_id != snapshot_skill_id or
                    current.description != snapshot_description):
                raise ConcurrentRecordChange()
            serializer.instance = current
            serializer.save(embedding=embedding)
    except IntegrityError:
        _raise_listing_duplicate_if_present(model, current.user_id, data, current.pk)
        raise


def _raise_listing_duplicate_if_present(model, owner_id, data, instance_id):
    skill = data.get('skill')
    owner = data.get('user')
    if owner is not None:
        owner_id = owner.pk
    if not skill:
        return
    if model.objects.filter(user_id=owner_id, skill=skill).exclude(pk=instance_id).exists():
        label = 'offer' if model is SkillOffer else 'need'
        raise ValidationError({'skill_id': f'You already have a {label} for this skill.'})


class RequireExplicitConfirmationMixin:
    """Require an explicit client acknowledgement for risky state changes.

    This is an API contract guard against accidental or unreviewed mutations;
    authentication, ownership, and participant permissions remain separate
    mandatory checks.
    """
    confirmation_actions = frozenset({'accept', 'decline', 'cancel', 'done'})
    confirmation_phrases = {
        'decline': 'DECLINE',
        'cancel': 'CANCEL',
        'done': 'DONE',
    }

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        requires_confirmation = (
            request.method in {'PUT', 'PATCH', 'DELETE'} or
            (request.method == 'POST' and getattr(self, 'action', None) == 'create') or
            getattr(self, 'action', None) in self.confirmation_actions
        )
        confirmation_header = request.headers.get('X-Confirm-Action', '').lower()
        confirmation_body = request.data.get('confirm_action') is True
        if requires_confirmation and confirmation_header != 'true' and not confirmation_body:
            raise ValidationError({
                'detail': 'Confirm this change in the app before submitting it.'})
        if request.method == 'DELETE':
            expected_id = str(getattr(self, 'kwargs', {}).get('pk', ''))
            if not expected_id or str(request.data.get('confirm_delete_id', '')) != expected_id:
                raise ValidationError({
                    'confirm_delete_id': 'Confirm the exact record identifier in the final delete step.'})
        expected_phrase = self.confirmation_phrases.get(getattr(self, 'action', None))
        if request.method == 'POST' and expected_phrase:
            if request.data.get('confirmation_phrase') != expected_phrase:
                raise ValidationError({
                    'confirmation_phrase': f'Type {expected_phrase} in the final confirmation step.'})


class RegisterView(APIView):
    """Registration and token login are abuse magnets (credential stuffing):
    they get their own tighter throttle scope, tighter than the global anon one."""
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Streak and token belong to the user: create all three or none.
        try:
            with transaction.atomic():
                user = serializer.save()
                Streak.objects.get_or_create(user=user)
                token, _ = Token.objects.get_or_create(user=user)
        except IntegrityError:
            conflicts = duplicate_account_fields(serializer.Meta.model,
                                                 serializer.validated_data)
            if conflicts:
                raise ValidationError(conflicts)
            raise
        return Response({'token': token.key,
                         'user': UserSerializer(user).data},
                        status=status.HTTP_201_CREATED)


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user = authenticate(
            request=self.context.get('request'),
            username=attrs['username'],
            password=attrs['password'],
        )
        if user is None:
            raise serializers.ValidationError(
                'That username or password doesn’t look right. Check your details and try again.')
        attrs['user'] = user
        return attrs


class LoginView(ObtainAuthToken):
    """Same tighter throttle scope as registration."""
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'
    serializer_class = LoginSerializer


class PasswordResetRequestView(APIView):
    """Send reset links without revealing whether an email is registered."""
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        user = User.objects.filter(email__iexact=email, is_active=True).first()

        if user is not None:
            raw_token, token_hash = generate_reset_token()
            expires_at = timezone.now() + timedelta(
                seconds=settings.PASSWORD_RESET_TIMEOUT)
            with transaction.atomic():
                locked_user = User.objects.select_for_update().get(pk=user.pk)
                PasswordResetToken.objects.filter(user=locked_user).delete()
                PasswordResetToken.objects.create(
                    user=locked_user,
                    token_hash=token_hash,
                    expires_at=expires_at,
                )

            reset_url = (
                f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?"
                f"{urlencode({'token': raw_token})}")
            timeout_minutes = max(
                1, (settings.PASSWORD_RESET_TIMEOUT + 59) // 60)
            body = (
                f"A password reset was requested for your SkillSwap account.\n\n"
                f"Set a new password using this link (valid for {timeout_minutes} minutes):\n"
                f"{reset_url}\n\n"
                "If you did not request this, you can ignore this email.")
            try:
                send_mail(
                    'Reset your SkillSwap password', body,
                    settings.DEFAULT_FROM_EMAIL, [user.email],
                    fail_silently=False)
            except Exception:
                # Do not leave a valid token that was never delivered.
                PasswordResetToken.objects.filter(token_hash=token_hash).delete()
                logger.exception('Password reset email delivery failed')

        return Response(
            {'detail': 'If an account with that email exists, a password reset link has been sent.'},
            status=status.HTTP_200_OK,
            headers={'Cache-Control': 'no-store'},
        )


class PasswordResetConfirmView(APIView):
    """Validate a single-use reset token and update the account password."""
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {'detail': 'Your password has been reset. Sign in with your new password.'},
            status=status.HTTP_200_OK,
            headers={'Cache-Control': 'no-store'},
        )


class LogoutView(APIView):
    """Invalidates the caller's token, so a leaked one dies immediately."""

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(RequireExplicitConfirmationMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        streak, _ = Streak.objects.get_or_create(user=request.user)
        data = UserSerializer(request.user).data
        data['streak'] = StreakSerializer(streak).data
        return Response(data)

    def patch(self, request):
        try:
            with transaction.atomic():
                # Reload under a row lock so concurrent profile PATCH requests
                # merge against the latest row instead of saving stale columns.
                current = type(request.user).objects.select_for_update().get(pk=request.user.pk)
                serializer = UserSerializer(
                    current, data=request.data, partial=True,
                    context={'request': request},
                )
                serializer.is_valid(raise_exception=True)
                user = serializer.save()
        except IntegrityError:
            conflicts = duplicate_account_fields(type(request.user), request.data)
            if conflicts:
                raise ValidationError(conflicts)
            raise
        data = UserSerializer(user).data
        streak, _ = Streak.objects.get_or_create(user=user)
        data['streak'] = StreakSerializer(streak).data
        return Response(data)


class ProgramList(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(ProgramSerializer(
            Program.objects.filter(is_active=True).order_by('id'), many=True).data)


class SkillList(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        skills = Skill.objects.all()
        program = request.query_params.get('program')
        if program:
            skills = skills.filter(program_id=program)
        return Response(SkillSerializer(skills, many=True).data)


def _embedding_text(skill, description):
    return f"{skill.name} {description or ''}"


def _create_embedding(skill, description):
    from ai.client import AIError
    try:
        return embed_text(_embedding_text(skill, description))
    except AIError as exc:
        logger.warning('Embedding provider failed: %s', type(exc).__name__)
        raise EmbeddingUnavailable() from exc


def _reembed(serializer):
    """Embedding only when the embedded text actually changed.

    Returns the embedding kwarg for serializer.save(): a new vector when
    skill or description changed, nothing (keep the stored one) otherwise.
    With a live embedding API every avoided call is real cost saved.
    """
    data = serializer.validated_data
    instance = serializer.instance
    skill = data.get('skill', instance.skill)
    description = data.get('description', instance.description)
    if skill == instance.skill and description == instance.description:
        return {}
    return {'embedding': _create_embedding(skill, description)}


class SkillOfferViewSet(RequireExplicitConfirmationMixin, viewsets.ModelViewSet):
    serializer_class = SkillOfferSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrReadOnly]

    def get_queryset(self):
        params = self.request.query_params
        qs = SkillOffer.objects.select_related('user', 'skill')
        if params.get('mine'):
            qs = qs.filter(user=self.request.user)
        else:
            # Keep inactive offers out of public browsing, but let owners
            # retrieve them by ID so they can reactivate or delete them.
            qs = qs.filter(Q(is_active=True) | Q(user=self.request.user))
        if params.get('skill'):
            qs = qs.filter(skill_id=params['skill'])
        return qs.order_by('-id')

    def perform_create(self, serializer):
        # Embedding is computed from validated data before saving: one write
        # instead of save-then-update, and the row is never without a vector.
        skill = serializer.validated_data['skill']
        embedding = _create_embedding(
            skill, serializer.validated_data.get('description', ''))
        try:
            with transaction.atomic():
                serializer.save(user=self.request.user, embedding=embedding)
        except IntegrityError:
            if SkillOffer.objects.filter(user=self.request.user, skill=skill).exists():
                raise ValidationError({'skill_id': 'You already have an offer for this skill.'})
            raise

    def perform_update(self, serializer):
        locked_listing_update(serializer, SkillOffer)

    def destroy(self, request, *args, **kwargs):
        offer = self.get_object()
        try:
            offer.delete()
        except ProtectedError:
            return Response({
                'detail': 'This offer is linked to swap history and cannot be deleted. Deactivate it instead.'},
                status=status.HTTP_409_CONFLICT)
        return Response(status=status.HTTP_204_NO_CONTENT)


class SkillNeedViewSet(RequireExplicitConfirmationMixin, viewsets.ModelViewSet):
    serializer_class = SkillNeedSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrReadOnly]

    def get_queryset(self):
        params = self.request.query_params
        qs = SkillNeed.objects.select_related('skill', 'user')
        if params.get('mine'):
            qs = qs.filter(user=self.request.user)
        if params.get('skill'):
            qs = qs.filter(skill_id=params['skill'])
        return qs.order_by('-id')

    def perform_create(self, serializer):
        skill = serializer.validated_data['skill']
        embedding = _create_embedding(
            skill, serializer.validated_data.get('description', ''))
        try:
            with transaction.atomic():
                serializer.save(user=self.request.user, embedding=embedding)
        except IntegrityError:
            if SkillNeed.objects.filter(user=self.request.user, skill=skill).exists():
                raise ValidationError({'skill_id': 'You already have a need for this skill.'})
            raise

    def perform_update(self, serializer):
        locked_listing_update(serializer, SkillNeed)


class SwapRequestViewSet(RequireExplicitConfirmationMixin,
                         mixins.ListModelMixin, mixins.RetrieveModelMixin,
                         mixins.CreateModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, IsSwapParty]

    def get_queryset(self):
        user = self.request.user
        qs = SwapRequest.objects.filter(Q(requester=user) | Q(receiver=user))
        box = self.request.query_params.get('box')
        if box == 'sent':
            qs = qs.filter(requester=user)
        elif box == 'received':
            qs = qs.filter(receiver=user)
        stat = self.request.query_params.get('status')
        if stat:
            qs = qs.filter(status=stat)
        return qs.select_related('requester', 'receiver',
                                 'offered_offer__skill', 'requested_offer__skill')

    def get_serializer_class(self):
        return SwapRequestCreateSerializer if self.action == 'create' else SwapRequestSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        swap = serializer.save()
        read = SwapRequestSerializer(swap, context=self.get_serializer_context())
        return Response(read.data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    @action(detail=True, methods=['post'])
    def accept(self, request, pk=None):
        swap = self.get_object()
        swap = SwapRequest.objects.select_for_update().get(pk=swap.pk)
        if swap.receiver_id != request.user.id:
            return Response({'detail': 'Only the person who received this request can accept it.'},
                            status=status.HTTP_403_FORBIDDEN)
        # Conditional update instead of check-then-save: two concurrent
        # accepts cannot both flip the status (TOCTOU protection).
        flipped = SwapRequest.objects.filter(
            pk=swap.pk, status=SwapRequest.Status.PENDING).update(
            status=SwapRequest.Status.ACCEPTED)
        if not flipped:
            return Response({'detail': 'This request is no longer pending, so it can’t be accepted.'},
                            status=status.HTTP_400_BAD_REQUEST)
        swap.refresh_from_db(fields=['status'])
        start = timezone.now() + timedelta(days=7)  # placeholder schedule; reschedule via PATCH
        SwapSession.objects.bulk_create([
            SwapSession(swap_request=swap, direction=SwapSession.Direction.REQUESTER_TEACHES,
                        scheduled_at=start),
            SwapSession(swap_request=swap, direction=SwapSession.Direction.RECEIVER_TEACHES,
                        scheduled_at=start),
        ])
        return Response(SwapRequestSerializer(swap).data)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def decline(self, request, pk=None):
        swap = self.get_object()
        swap = SwapRequest.objects.select_for_update().get(pk=swap.pk)
        if swap.receiver_id != request.user.id:
            return Response({'detail': 'Only the person who received this request can decline it.'},
                            status=status.HTTP_403_FORBIDDEN)
        if swap.status != SwapRequest.Status.PENDING:
            return Response({'detail': 'This request is no longer pending, so it can’t be declined.'},
                            status=status.HTTP_400_BAD_REQUEST)
        swap.status = SwapRequest.Status.DECLINED
        swap.save(update_fields=['status'])
        return Response(SwapRequestSerializer(swap).data)

    @transaction.atomic
    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        swap = self.get_object()
        swap = SwapRequest.objects.select_for_update().get(pk=swap.pk)
        if swap.requester_id != request.user.id:
            return Response({'detail': 'Only the person who sent this request can cancel it.'},
                            status=status.HTTP_403_FORBIDDEN)
        if swap.sessions.filter(status=SwapSession.Status.DONE).exists():
            return Response({'detail': 'This swap can’t be cancelled after a session has been completed.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if swap.status not in (SwapRequest.Status.PENDING, SwapRequest.Status.ACCEPTED):
            return Response({'detail': 'This request can no longer be cancelled.'},
                            status=status.HTTP_400_BAD_REQUEST)
        updated = SwapRequest.objects.filter(
            pk=swap.pk,
            status__in=(SwapRequest.Status.PENDING, SwapRequest.Status.ACCEPTED),
        ).update(status=SwapRequest.Status.CANCELLED)
        if not updated:
            return Response({'detail': 'This request can no longer be cancelled.'},
                            status=status.HTTP_400_BAD_REQUEST)
        swap.status = SwapRequest.Status.CANCELLED
        swap.sessions.filter(status=SwapSession.Status.SCHEDULED).update(
            status=SwapSession.Status.CANCELLED)
        return Response(SwapRequestSerializer(swap).data)


class SwapSessionViewSet(RequireExplicitConfirmationMixin,
                         mixins.ListModelMixin, mixins.RetrieveModelMixin,
                         mixins.UpdateModelMixin, viewsets.GenericViewSet):
    serializer_class = SwapSessionSerializer
    permission_classes = [IsAuthenticated, IsSwapParty]
    # No 'put'/'delete': sessions are rescheduled via PATCH and changed via actions.
    http_method_names = ['get', 'patch', 'post', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        return SwapSession.objects.filter(
            Q(swap_request__requester=user) | Q(swap_request__receiver=user)
        ).select_related('swap_request__requester', 'swap_request__receiver')

    def perform_update(self, serializer):
        with transaction.atomic():
            session = serializer.instance
            SwapRequest.objects.select_for_update().get(pk=session.swap_request_id)
            session = SwapSession.objects.select_for_update().get(pk=session.pk)
            if session.status != SwapSession.Status.SCHEDULED:
                raise ValidationError('Only scheduled sessions can be rescheduled.')
            scheduled_at = serializer.validated_data.get(
                'scheduled_at', session.scheduled_at)
            if scheduled_at <= timezone.now():
                raise ValidationError({
                    'scheduled_at': 'Choose a session date and time in the future.'})
            duration = serializer.validated_data.get(
                'duration_mins', session.duration_mins)
            if not 15 <= duration <= 240:
                raise ValidationError({
                    'duration_mins': 'Duration must be between 15 and 240 minutes.'})
            serializer.instance = session
            serializer.save()

    @action(detail=True, methods=['post'])
    def done(self, request, pk=None):
        session = self.get_object()
        # Streak, achievements and swap completion update together: a partial
        # write here would leave the badge/streak state inconsistent.
        with transaction.atomic():
            swap = SwapRequest.objects.select_for_update().get(
                pk=session.swap_request_id)
            session = SwapSession.objects.select_for_update().get(pk=session.pk)
            updated = SwapSession.objects.filter(
                pk=session.pk, status=SwapSession.Status.SCHEDULED).update(
                status=SwapSession.Status.DONE)
            if not updated:
                return Response(
                    {'detail': 'This session has already been updated and can’t be marked complete again.'},
                    status=status.HTTP_400_BAD_REQUEST)
            session.status = SwapSession.Status.DONE
            both_done = not swap.sessions.exclude(
                status=SwapSession.Status.DONE).exists()
            if both_done and swap.status == SwapRequest.Status.ACCEPTED:
                SwapRequest.objects.filter(
                    pk=swap.pk, status=SwapRequest.Status.ACCEPTED).update(
                    status=SwapRequest.Status.COMPLETED)
                swap.status = SwapRequest.Status.COMPLETED
            awarded = {}
            for participant in sorted(session.participants(), key=lambda member: member.pk):
                update_streak_for_completed_session(participant)
                awarded[participant.username] = [
                    a.name for a in evaluate_achievements(participant)]
        return Response({'session': SwapSessionSerializer(session).data,
                         'new_achievements': awarded})

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def cancel(self, request, pk=None):
        session = self.get_object()
        swap = SwapRequest.objects.select_for_update().get(
            pk=session.swap_request_id)
        session = SwapSession.objects.select_for_update().get(pk=session.pk)
        if swap.sessions.filter(status=SwapSession.Status.DONE).exists():
            return Response(
                {'detail': 'This session can’t be cancelled after the swap is complete.'},
                status=status.HTTP_400_BAD_REQUEST)
        updated = SwapSession.objects.filter(
            pk=session.pk, status=SwapSession.Status.SCHEDULED).update(
            status=SwapSession.Status.CANCELLED)
        if not updated:
            return Response({'detail': 'This session is no longer scheduled, so it can’t be cancelled.'},
                            status=status.HTTP_400_BAD_REQUEST)
        session.status = SwapSession.Status.CANCELLED
        return Response(SwapSessionSerializer(session).data)


class ReviewViewSet(RequireExplicitConfirmationMixin,
                    mixins.ListModelMixin, mixins.CreateModelMixin,
                    viewsets.GenericViewSet):
    confirmation_actions = frozenset({'create'})
    serializer_class = ReviewSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Review.objects.select_related('session__swap_request')
        box = self.request.query_params.get('box', 'written')
        return qs.filter(reviewer=user) if box == 'written' else qs.filter(reviewee=user)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        session = serializer.validated_data['session']
        if request.user.id not in session.participants_ids():
            return Response({'detail': 'You can only review sessions you took part in.'},
                            status=status.HTTP_403_FORBIDDEN)
        if session.status != SwapSession.Status.DONE:
            return Response({'detail': 'You can only review a completed session.'},
                            status=status.HTTP_400_BAD_REQUEST)
        reviewee = session.other_participant(request.user)
        try:
            review = Review.objects.create(
                session=session, reviewer=request.user, reviewee=reviewee,
                rating=serializer.validated_data['rating'],
                comment=serializer.validated_data.get('comment', ''))
        except IntegrityError:
            return Response({'detail': 'You already reviewed this session.'},
                            status=status.HTTP_400_BAD_REQUEST)
        evaluate_achievements(reviewee)
        return Response(ReviewSerializer(review).data, status=status.HTTP_201_CREATED)


class RecommendationsView(APIView):
    def get(self, request):
        # Recomputing every read scores offers x needs and rewrites up to
        # RECOMMENDATION_LIMIT rows. Only refresh when the cache went stale.
        if recommendations_stale(request.user):
            from ai.client import AIError
            try:
                # A per-user row lock plus the second freshness check prevents
                # simultaneous requests from all recomputing the same cache.
                with transaction.atomic():
                    locked_user = User.objects.select_for_update().get(
                        pk=request.user.pk)
                    if recommendations_stale(locked_user):
                        refresh_recommendations(locked_user)
            except AIError as exc:
                logger.warning('Recommendation embedding failed: %s',
                               type(exc).__name__)
                return Response(
                    {'detail': 'Matching is temporarily unavailable because the embedding service failed.'},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(RecommendationSerializer(
            Recommendation.objects.filter(user=request.user)
            .select_related('skill_offer__skill', 'skill_offer__user')
            .order_by('-similarity_score'), many=True).data)


class AchievementsView(APIView):
    def get(self, request):
        awards = {a.achievement_id: a for a in
                  request.user.user_achievements.select_related('achievement')}
        progress = {
            Achievement.Criteria.SESSIONS_COMPLETED: SwapRequest.objects.filter(
                Q(requester=request.user) | Q(receiver=request.user),
                status=SwapRequest.Status.COMPLETED).count(),
            Achievement.Criteria.STREAK_WEEKS: (
                Streak.objects.filter(user=request.user)
                .values_list('current_count', flat=True).first() or 0),
            Achievement.Criteria.FIVE_STAR_REVIEWS: Review.objects.filter(
                reviewee=request.user, rating=5).count(),
        }
        achievements = Achievement.objects.all()
        for achievement in achievements:
            achievement.user_award = awards.get(achievement.id)
            achievement.progress = progress[achievement.criteria]
        return Response(AchievementSerializer(achievements, many=True).data)


class StreakView(APIView):
    def get(self, request):
        streak, _ = Streak.objects.get_or_create(user=request.user)
        return Response(StreakSerializer(streak).data)
