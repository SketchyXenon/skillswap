"""AI endpoints. All authenticated and throttled under the 'ai' scope:
each provider call costs money and holds a worker for up to AI_TIMEOUT.

Responses carry `source`: 'provider' for real model output, 'mock' for the
deterministic backup (the frontend shows an offline notice for it).
Out-of-scope requests get 400 with a fixed message; when the mock fallback
is disabled, provider failures give 502 without leaking provider details.
"""
from django.conf import settings
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core.models import SkillNeed, SkillOffer, SwapSession
from core.permissions import IsSwapParty

from . import guardrails, services
from .client import AIError, AINotConfigured
from .serializers import DescriptionDraftSerializer

PROVIDER_DOWN = 'The AI service is unavailable right now. Try again later.'


class AIThrottle(ScopedRateThrottle):
    """Exists so tests can patch THROTTLE_RATES on the class."""
    scope = 'ai'


class AIView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [AIThrottle]
    # ScopedRateThrottle reads the scope from this attribute, per view.
    throttle_scope = 'ai'

    def respond(self, call, payload_fn):
        """Shared completion path: scope refusal to 400, provider failure
        to 502 (only reachable with the mock fallback disabled), and the
        source marker added to every payload."""
        try:
            text, source = call()
        except services.AIOutOfScope:
            return Response({'detail': guardrails.OFF_TOPIC_MESSAGE,
                             'source': 'refused'},
                            status=status.HTTP_400_BAD_REQUEST)
        except AINotConfigured:
            return Response(
                {'detail': 'AI features are not configured on this server.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except AIError:
            return Response({'detail': PROVIDER_DOWN},
                            status=status.HTTP_502_BAD_GATEWAY)
        payload = payload_fn(text)
        payload['source'] = source
        return Response(payload)


class AIStatusView(AIView):
    """Lets the frontend show or hide AI buttons without a failing call."""

    def get(self, request):
        chat_enabled = bool(settings.AI_API_KEY)
        embedding_enabled = bool(
            (settings.AI_API_KEY and settings.AI_EMBEDDING_MODEL) or
            settings.EMBEDDING_API_URL)
        return Response({
            # Keep `enabled` for existing clients; it means chat is configured.
            'enabled': chat_enabled,
            'chat_enabled': chat_enabled,
            'model': settings.AI_MODEL if chat_enabled else None,
            'embedding_enabled': embedding_enabled,
            'matching_mode': 'provider' if embedding_enabled else 'local',
            'mock_fallback': bool(settings.AI_MOCK_FALLBACK),
        })


class DescriptionDraftView(AIView):
    def post(self, request):
        serializer = DescriptionDraftSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        kind = serializer.validated_data['kind']
        skill = serializer.validated_data['skill']
        notes = serializer.validated_data['notes']
        level = serializer.validated_data['level'] if kind == 'offer' else None
        # Slurs and profanity never reach the provider: refuse at the door.
        if guardrails.contains_profanity(notes):
            return Response(
                {'detail': 'Please remove the inappropriate language from '
                           'your notes and try again.'},
                status=status.HTTP_400_BAD_REQUEST)
        model, label = ((SkillOffer, 'an offer') if kind == 'offer'
                        else (SkillNeed, 'a need'))
        # Refuse before paying for a generation the form would reject.
        if model.objects.filter(user=request.user, skill=skill).exists():
            return Response(
                {'detail': f'You already have {label} for this skill.'},
                status=status.HTTP_400_BAD_REQUEST)
        return self.respond(
            lambda: services.draft_description(request.user, kind, skill, notes, level),
            lambda text: {'kind': kind, 'skill': skill.name, 'description': text})


class MatchExplanationView(AIView):
    def get(self, request, offer_id):
        # Inactive offers are invisible, and own offers are never matches:
        # the same rules the recommendations feed follows.
        offer = get_object_or_404(
            SkillOffer.objects.select_related('skill', 'skill__program', 'user'),
            pk=offer_id, is_active=True)
        if offer.user_id == request.user.id:
            return Response({'detail': 'This is your own offer.'},
                            status=status.HTTP_400_BAD_REQUEST)
        return self.respond(
            lambda: services.explain_match(request.user, offer),
            lambda text: {'offer_id': offer.id, 'explanation': text})


class SessionPlanView(AIView):
    permission_classes = AIView.permission_classes + [IsSwapParty]

    def get(self, request, session_id):
        # Filtered queryset plus the object permission: strangers get 404
        # (existence hidden), as in core.views.SwapSessionViewSet.
        user = request.user
        queryset = SwapSession.objects.filter(
            Q(swap_request__requester=user) | Q(swap_request__receiver=user),
        ).select_related(
            'swap_request__requester', 'swap_request__receiver',
            'swap_request__offered_offer__skill',
            'swap_request__offered_offer__skill__program',
            'swap_request__requested_offer__skill',
            'swap_request__requested_offer__skill__program')
        session = get_object_or_404(queryset, pk=session_id)
        self.check_object_permissions(request, session)
        if session.status == SwapSession.Status.CANCELLED:
            return Response({'detail': 'A cancelled session has no plan.'},
                            status=status.HTTP_400_BAD_REQUEST)
        return self.respond(
            lambda: services.session_plan(request.user, session),
            lambda text: {'session_id': session.id, 'plan': text})
