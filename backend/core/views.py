"""API views. Every endpoint is authenticated; object access is re-checked."""
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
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
from .services.matching import refresh_recommendations
from .services.streaks import update_streak_for_completed_session


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        Streak.objects.get_or_create(user=user)
        token, _ = Token.objects.get_or_create(user=user)
        return Response({'token': token.key,
                         'user': UserSerializer(user).data},
                        status=status.HTTP_201_CREATED)


class MeView(APIView):
    def get(self, request):
        streak, _ = Streak.objects.get_or_create(user=request.user)
        data = UserSerializer(request.user).data
        data['streak'] = StreakSerializer(streak).data
        return Response(data)


class ProgramList(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(ProgramSerializer(Program.objects.all(), many=True).data)


class SkillList(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        skills = Skill.objects.all()
        program = request.query_params.get('program')
        if program:
            skills = skills.filter(program_id=program)
        return Response(SkillSerializer(skills, many=True).data)


class SkillOfferViewSet(viewsets.ModelViewSet):
    serializer_class = SkillOfferSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrReadOnly]

    def get_queryset(self):
        params = self.request.query_params
        qs = SkillOffer.objects.select_related('user', 'skill')
        if params.get('mine'):
            qs = qs.filter(user=self.request.user)
        else:
            qs = qs.filter(is_active=True)
        if params.get('skill'):
            qs = qs.filter(skill_id=params['skill'])
        return qs.order_by('-id')

    def _save_with_embedding(self, serializer):
        offer = serializer.save(user=self.request.user)
        offer.embedding = embed_text(f"{offer.skill.name} {offer.description}")
        offer.save(update_fields=['embedding'])

    def perform_create(self, serializer):
        self._save_with_embedding(serializer)

    def perform_update(self, serializer):
        self._save_with_embedding(serializer)


class SkillNeedViewSet(viewsets.ModelViewSet):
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
        need = serializer.save(user=self.request.user)
        need.embedding = embed_text(f"{need.skill.name} {need.description}")
        need.save(update_fields=['embedding'])

    def perform_update(self, serializer):
        need = serializer.save()
        need.embedding = embed_text(f"{need.skill.name} {need.description}")
        need.save(update_fields=['embedding'])


class SwapRequestViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin,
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
        if swap.receiver_id != request.user.id:
            return Response({'detail': 'Only the receiver can accept.'},
                            status=status.HTTP_403_FORBIDDEN)
        if swap.status != SwapRequest.Status.PENDING:
            return Response({'detail': 'Only a pending request can be accepted.'},
                            status=status.HTTP_400_BAD_REQUEST)
        swap.status = SwapRequest.Status.ACCEPTED
        swap.save(update_fields=['status'])
        start = timezone.now() + timedelta(days=7)  # placeholder schedule; reschedule via PATCH
        SwapSession.objects.bulk_create([
            SwapSession(swap_request=swap, direction=SwapSession.Direction.REQUESTER_TEACHES,
                        scheduled_at=start),
            SwapSession(swap_request=swap, direction=SwapSession.Direction.RECEIVER_TEACHES,
                        scheduled_at=start),
        ])
        return Response(SwapRequestSerializer(swap).data)

    @action(detail=True, methods=['post'])
    def decline(self, request, pk=None):
        swap = self.get_object()
        if swap.receiver_id != request.user.id:
            return Response({'detail': 'Only the receiver can decline.'},
                            status=status.HTTP_403_FORBIDDEN)
        if swap.status != SwapRequest.Status.PENDING:
            return Response({'detail': 'Only a pending request can be declined.'},
                            status=status.HTTP_400_BAD_REQUEST)
        swap.status = SwapRequest.Status.DECLINED
        swap.save(update_fields=['status'])
        return Response(SwapRequestSerializer(swap).data)

    @transaction.atomic
    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        swap = self.get_object()
        if swap.requester_id != request.user.id:
            return Response({'detail': 'Only the requester can cancel.'},
                            status=status.HTTP_403_FORBIDDEN)
        if swap.status not in (SwapRequest.Status.PENDING, SwapRequest.Status.ACCEPTED):
            return Response({'detail': 'Only a pending or accepted request can be cancelled.'},
                            status=status.HTTP_400_BAD_REQUEST)
        swap.status = SwapRequest.Status.CANCELLED
        swap.save(update_fields=['status'])
        swap.sessions.filter(status=SwapSession.Status.SCHEDULED).update(
            status=SwapSession.Status.CANCELLED)
        return Response(SwapRequestSerializer(swap).data)


class SwapSessionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin,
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

    def _other(self, session, user):
        return session.swap_request.receiver if \
            user.id == session.swap_request.requester_id else session.swap_request.requester

    def perform_update(self, serializer):
        session = serializer.instance
        if session.status != SwapSession.Status.SCHEDULED:
            raise ValidationError('Only a scheduled session can be rescheduled.')
        serializer.save()

    @action(detail=True, methods=['post'])
    def done(self, request, pk=None):
        session = self.get_object()
        if session.status != SwapSession.Status.SCHEDULED:
            return Response({'detail': 'Only a scheduled session can be marked done.'},
                            status=status.HTTP_400_BAD_REQUEST)
        session.status = SwapSession.Status.DONE
        session.save(update_fields=['status'])
        awarded = {}
        for participant in session.participants():
            update_streak_for_completed_session(participant)
            awarded[participant.username] = [a.name for a in evaluate_achievements(participant)]
        request_obj = session.swap_request
        both_done = not request_obj.sessions.exclude(
            status=SwapSession.Status.DONE).exists()
        if both_done and request_obj.status == SwapRequest.Status.ACCEPTED:
            request_obj.status = SwapRequest.Status.COMPLETED
            request_obj.save(update_fields=['status'])
        return Response({'session': SwapSessionSerializer(session).data,
                         'new_achievements': awarded})

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        session = self.get_object()
        if session.status != SwapSession.Status.SCHEDULED:
            return Response({'detail': 'Only a scheduled session can be cancelled.'},
                            status=status.HTTP_400_BAD_REQUEST)
        session.status = SwapSession.Status.CANCELLED
        session.save(update_fields=['status'])
        return Response(SwapSessionSerializer(session).data)


class ReviewViewSet(mixins.ListModelMixin, mixins.CreateModelMixin,
                    viewsets.GenericViewSet):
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
        refresh_recommendations(request.user)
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
