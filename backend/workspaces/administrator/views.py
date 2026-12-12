"""Role-gated, paginated record management for application administrators."""
from django.db.models import Q
from django.db.models.deletion import ProtectedError
from rest_framework import mixins, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.models import (Achievement, Program, Review, Skill, SkillNeed,
                         SkillOffer, SwapRequest, SwapSession, User)
from core.views import RequireExplicitConfirmationMixin, _create_embedding
from workspaces.permissions import IsApplicationAdmin
from .serializers import (AdminAchievementSerializer, AdminNeedSerializer,
                          AdminOfferSerializer, AdminProgramSerializer,
                          AdminReviewSerializer, AdminSessionSerializer,
                          AdminSkillSerializer, AdminSwapRequestSerializer,
                          AdminUserSerializer)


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

    def get_queryset(self):
        qs = self.queryset.all()
        search = self.request.query_params.get('search', '').strip()
        if search and self.search_fields:
            query = Q()
            for field in self.search_fields:
                query |= Q(**{f'{field}__icontains': search})
            qs = qs.filter(query)
        for field in self.filter_fields:
            value = self.request.query_params.get(field)
            if value is not None:
                qs = qs.filter(**{field: value})
        ordering = self.request.query_params.get('ordering', '-id')
        if ordering.removeprefix('-') in self.ordering_fields:
            qs = qs.order_by(ordering)
        return qs

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response({'detail': 'This record is linked to existing data and cannot be deleted.'},
                            status=status.HTTP_409_CONFLICT)


class AdminUserViewSet(AdminRecordViewSet):
    queryset = User.objects.select_related('program')
    serializer_class = AdminUserSerializer
    search_fields = ('username', 'email', 'student_id')
    ordering_fields = ('id', 'username', 'email', 'role')
    filter_fields = ('role', 'is_active', 'program_id')


class AdminProgramViewSet(AdminRecordViewSet):
    queryset = Program.objects.all()
    serializer_class = AdminProgramSerializer
    search_fields = ('code', 'name')
    ordering_fields = ('id', 'code', 'name')
    filter_fields = ('is_active',)


class AdminSkillViewSet(AdminRecordViewSet):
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
        offer = serializer.instance
        data = serializer.validated_data
        skill = data.get('skill', offer.skill)
        description = data.get('description', offer.description)
        extra = {}
        if skill != offer.skill or description != offer.description:
            extra['embedding'] = _create_embedding(skill, description)
        serializer.save(**extra)


class AdminNeedViewSet(AdminRecordViewSet):
    queryset = SkillNeed.objects.select_related('user', 'skill', 'skill__program')
    serializer_class = AdminNeedSerializer
    search_fields = ('user__username', 'skill__name', 'description')
    ordering_fields = ('id',)
    filter_fields = ('skill_id',)

    def perform_update(self, serializer):
        need = serializer.instance
        data = serializer.validated_data
        skill = data.get('skill', need.skill)
        description = data.get('description', need.description)
        extra = {}
        if skill != need.skill or description != need.description:
            extra['embedding'] = _create_embedding(skill, description)
        serializer.save(**extra)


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


class AdminSessionViewSet(AdminRecordViewSet):
    queryset = SwapSession.objects.select_related(
        'swap_request__requester', 'swap_request__receiver')
    serializer_class = AdminSessionSerializer
    search_fields = ('swap_request__requester__username',
                     'swap_request__receiver__username', 'location')
    ordering_fields = ('id', 'scheduled_at', 'status')
    filter_fields = ('status',)


class AdminAchievementViewSet(AdminRecordViewSet):
    queryset = Achievement.objects.all()
    serializer_class = AdminAchievementSerializer
    search_fields = ('code', 'name', 'description')
    ordering_fields = ('id', 'code', 'name', 'threshold')
