from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from datetime import timedelta
from django.utils import timezone
from django.utils import timezone
from rest_framework import generics, status
from django.db import IntegrityError, transaction
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core.models import Skill, SkillOffer, SwapRequest, SwapSession
from workspaces.base import WorkspaceSkeletonAPIView
from workspaces.permissions import IsInstructor

from .serializers import (InstructorOfferReadSerializer,
                          InstructorOfferSerializer,
                          InstructorRegisterSerializer,
                          InstructorSessionSerializer,
                          InstructorSkillSerializer,
                          InstructorSwapRequestSerializer,
                          RequestDecisionSerializer, UserBriefSerializer)
from core.serializers import duplicate_account_fields

User = get_user_model()

# Lists are capped instead of paginated so the UI always shows the full set.
LIST_LIMIT = 200

from .serializers import InstructorRegisterSerializer
from core.serializers import duplicate_account_fields


class InstructorWorkspaceView(WorkspaceSkeletonAPIView):
    """Instructor API skeleton using the shared workspace response."""
    permission_classes = [IsAuthenticated, IsInstructor]
    workspace_name = 'instructor'
    workspace_message = 'The instructor workspace is ready for future tools.'


class InstructorRegisterView(APIView):
    """POST /api/instructor/register/ - open instructor sign-up.

    Same tight throttle scope as student registration and token login.
    authentication_classes is empty so a stale browser session cookie can
    never trigger a CSRF failure on this public endpoint.
    """
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'

    def post(self, request):
        serializer = InstructorRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                user = serializer.save()
                token, _ = Token.objects.get_or_create(user=user)
        except IntegrityError:
            conflicts = duplicate_account_fields(serializer.Meta.model,
                                                 serializer.validated_data)
            if conflicts:
                raise ValidationError(conflicts)
            raise
        return Response({
            'token': token.key,
            'user': {
                'id': user.pk,
                'username': user.get_username(),
                'email': user.email,
                'role': user.role,
            },
        }, status=status.HTTP_201_CREATED)


class InstructorOverviewView(APIView):
    """GET /api/instructor/overview/ - counts for the dashboard."""
    permission_classes = [IsInstructor]

    def get(self, request):
        upcoming = SwapSession.objects.filter(
            status=SwapSession.Status.SCHEDULED,
            scheduled_at__gte=timezone.now())
        return Response({
            'pending_requests': SwapRequest.objects.filter(
                status=SwapRequest.Status.PENDING).count(),
            'upcoming_sessions': upcoming.count(),
            'students': User.objects.filter(role=User.Role.STUDENT).count(),
            'active_offers': SkillOffer.objects.filter(is_active=True).count(),
            'next_session': (
                InstructorSessionSerializer(
                    upcoming.select_related(
                        'swap_request__requester__program',
                        'swap_request__receiver__program',
                        'swap_request__offered_offer__skill',
                        'swap_request__requested_offer__skill',
                    ).order_by('scheduled_at').first()).data
                if upcoming.exists() else None),
        })


class InstructorRequestListView(generics.ListAPIView):
    """GET /api/instructor/requests/?status=PENDING - all students' swap requests."""
    permission_classes = [IsInstructor]
    pagination_class = None
    serializer_class = InstructorSwapRequestSerializer

    def get_queryset(self):
        queryset = SwapRequest.objects.select_related(
            'requester__program', 'receiver__program',
            'offered_offer__skill', 'requested_offer__skill',
        ).order_by('-created_at')
        wanted = self.request.query_params.get('status', '').upper()
        if wanted in SwapRequest.Status.values:
            queryset = queryset.filter(status=wanted)
        return queryset[:LIST_LIMIT]


class InstructorRequestDecisionView(APIView):
    """POST /api/instructor/requests/<id>/decision/ with {decision}.

    Only a PENDING request can be decided; the row is locked so two
    instructors cannot decide the same request at once.
    """
    permission_classes = [IsInstructor]

    def post(self, request, pk):
        serializer = RequestDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        decision = str(serializer.validated_data['decision'])
        with transaction.atomic():
            swap = get_object_or_404(
                SwapRequest.objects.select_for_update(), pk=pk)
            if swap.status != SwapRequest.Status.PENDING:
                return Response(
                    {'detail': f'This request is already {swap.status.lower()}.'},
                    status=status.HTTP_409_CONFLICT)
            swap.status = decision
            swap.save(update_fields=['status'])
            if decision == SwapRequest.Status.ACCEPTED:
                starts_at = timezone.now() + timedelta(days=7)
                SwapSession.objects.bulk_create([
                    SwapSession(
                        swap_request=swap,
                        direction=SwapSession.Direction.REQUESTER_TEACHES,
                        scheduled_at=starts_at),
                    SwapSession(
                        swap_request=swap,
                        direction=SwapSession.Direction.RECEIVER_TEACHES,
                        scheduled_at=starts_at),
                ])
        swap = SwapRequest.objects.select_related(
            'requester__program', 'receiver__program',
            'offered_offer__skill', 'requested_offer__skill').get(pk=pk)
        return Response(InstructorSwapRequestSerializer(swap).data)


class InstructorSessionListView(generics.ListAPIView):
    """GET /api/instructor/sessions/ - read-only monitoring of every session."""
    permission_classes = [IsInstructor]
    pagination_class = None
    serializer_class = InstructorSessionSerializer

    def get_queryset(self):
        return SwapSession.objects.select_related(
            'swap_request__requester__program',
            'swap_request__receiver__program',
            'swap_request__offered_offer__skill',
            'swap_request__requested_offer__skill',
        ).order_by('-scheduled_at')[:LIST_LIMIT]


class InstructorStudentListView(generics.ListAPIView):
    """GET /api/instructor/students/?q= - search students by name or ID."""
    permission_classes = [IsInstructor]
    pagination_class = None
    serializer_class = UserBriefSerializer

    def get_queryset(self):
        queryset = User.objects.filter(role=User.Role.STUDENT) \
            .select_related('program').order_by('first_name', 'username')
        term = self.request.query_params.get('q', '').strip()
        if term:
            queryset = queryset.filter(
                Q(username__icontains=term) | Q(first_name__icontains=term) |
                Q(last_name__icontains=term) | Q(student_id__icontains=term))
        return queryset[:50]


class InstructorSkillListCreateView(generics.ListCreateAPIView):
    """GET/POST /api/instructor/skills/ - the shared skill catalog."""
    permission_classes = [IsInstructor]
    pagination_class = None
    serializer_class = InstructorSkillSerializer
    queryset = Skill.objects.select_related('program').order_by('name')


class InstructorOfferListCreateView(generics.ListCreateAPIView):
    """GET/POST /api/instructor/offers/ - skill offers uploaded for students."""
    permission_classes = [IsInstructor]
    pagination_class = None

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return InstructorOfferSerializer
        return InstructorOfferReadSerializer

    def get_queryset(self):
        return SkillOffer.objects.select_related(
            'user__program', 'skill').order_by('-id')[:50]

    def create(self, request, *args, **kwargs):
        serializer = InstructorOfferSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        offer = serializer.save()
        return Response(InstructorOfferReadSerializer(offer).data,
                        status=status.HTTP_201_CREATED)
