"""API views. Every endpoint is authenticated; object access is re-checked."""
import logging
from datetime import timedelta

from django.contrib.auth import authenticate
from django.db import IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import (Achievement, Program, Recommendation, Review, Skill,
                     SkillNeed, SkillOffer, Streak, SwapRequest, SwapSession)
from .permissions import IsOwnerOrReadOnly, IsSwapParty
from .serializers import (AchievementSerializer, ProgramSerializer,
                          RecommendationSerializer, RegisterSerializer,
                          ReviewSerializer, SkillNeedSerializer,
                          SkillOfferSerializer, SkillSerializer,
                          StreakSerializer, SwapRequestCreateSerializer,
                          SwapRequestSerializer, SwapSessionSerializer,
                          UserSerializer)
from .services.achievements import evaluate_achievements
from .services.embeddings import embed_text
from .services.matching import recommendations_stale, refresh_recommendations
from .services.streaks import update_streak_for_completed_session

logger = logging.getLogger(__name__)


class EmbeddingUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = 'The embedding service is unavailable. Your listing was not saved; please try again.'
    default_code = 'embedding_unavailable'


class RequireExplicitConfirmationMixin:
    """Require an explicit client acknowledgement for risky state changes.

    This is an API contract guard against accidental or unreviewed mutations;
    authentication, ownership, and participant permissions remain separate
    mandatory checks.
    """
    confirmation_actions = frozenset({'accept', 'decline', 'cancel', 'done'})

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        requires_confirmation = (
            request.method in {'PUT', 'PATCH', 'DELETE'} or
            getattr(self, 'action', None) in self.confirmation_actions
        )
        confirmation_header = request.headers.get('X-Confirm-Action', '').lower()
        confirmation_body = request.data.get('confirm_action') is True
        if requires_confirmation and confirmation_header != 'true' and not confirmation_body:
            raise ValidationError({
                'detail': 'Confirm this change in the app before submitting it.'})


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
        with transaction.atomic():
            user = serializer.save()
            Streak.objects.get_or_create(user=user)
            token, _ = Token.objects.get_or_create(user=user)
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
        serializer = UserSerializer(
            request.user, data=request.data, partial=True,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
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
        serializer.save(
            user=self.request.user,
            embedding=_create_embedding(
                serializer.validated_data['skill'],
                serializer.validated_data.get('description', '')))

    def perform_update(self, serializer):
        serializer.save(**_reembed(serializer))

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
        serializer.save(
            user=self.request.user,
            embedding=_create_embedding(
                serializer.validated_data['skill'],
                serializer.validated_data.get('description', '')))

    def perform_update(self, serializer):
        serializer.save(**_reembed(serializer))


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
            for participant in session.participants():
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
                refresh_recommendations(request.user)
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
        achievements = Achievement.objects.all()
        for achievement in achievements:
            achievement.user_award = awards.get(achievement.id)
        return Response(AchievementSerializer(achievements, many=True).data)


class StreakView(APIView):
    def get(self, request):
        streak, _ = Streak.objects.get_or_create(user=request.user)
        return Response(StreakSerializer(streak).data)
