"""AI features. Each function gathers only the data its prompt needs,
runs the provider through the guardrails, and falls back to the mock
assistant when the provider is unavailable. Every call is audited."""
import logging
import time

from django.conf import settings

from core.models import SkillNeed
from core.services.matching import cosine_similarity

from . import mock, prompts
from .client import AIError, AINotConfigured, complete, is_enabled
from .guardrails import OFF_TOPIC_MESSAGE, contains_profanity, is_off_topic
from .models import AIRequestLog

logger = logging.getLogger(__name__)

# Shorter than this and the reply is a stub, not a usable result.
MIN_REPLY_CHARS = 10


class AIOutOfScope(AIError):
    """The model flagged the request as outside SkillSwap's scope.

    Carries the fixed user-facing message; the raw refusal never leaks.
    """
    default_message = OFF_TOPIC_MESSAGE

    def __init__(self):
        super().__init__(OFF_TOPIC_MESSAGE)


def _record(user, feature, outcome, usage=None, error=''):
    """Audit trail: who, what, latency, token cost. Prompt and reply content
    are deliberately not stored (data minimization)."""
    usage = usage or {}
    try:
        AIRequestLog.objects.create(
            user=user, feature=feature, outcome=outcome,
            model=str(usage.get('model', ''))[:60],
            prompt_tokens=usage.get('prompt_tokens'),
            completion_tokens=usage.get('completion_tokens'),
            latency_ms=int(usage.get('latency_ms', 0)),
            error=(error or '')[:120])
    except Exception:  # the audit row must never break the feature
        logger.exception('could not write the AI audit row')


def _mock_enabled():
    return settings.AI_MOCK_FALLBACK


def _mock(user, feature, factory):
    """Serve the deterministic mock and audit it as its own outcome."""
    started = time.monotonic()
    _record(user, feature, 'mock',
            {'latency_ms': (time.monotonic() - started) * 1000,
             'model': 'mock'})
    return factory(), 'mock'


def _run(user, feature, prompt, mock_factory):
    """Provider call wrapped in the guardrails, with the mock as backup.

    Guardrail order on every reply: off-topic sentinel first (a refusal is
    the caller's error, not a provider failure), then profanity. A reply
    failing the profanity filter triggers one regeneration; a second
    failure falls back to the mock, because a filter-dodging provider is
    not trustworthy enough to retry indefinitely.
    """
    if not is_enabled():
        if _mock_enabled():
            return _mock(user, feature, mock_factory)
        _record(user, feature, 'unconfigured', error='AINotConfigured')
        raise AINotConfigured('AI features are not configured on this server.')
    started = time.monotonic()
    failure = None
    for attempt in (1, 2):
        try:
            text, usage = complete(*prompt)
        except AIError as exc:
            # Provider problems are not fixed by retrying here: the client
            # already retried transient errors once. Audit and fall through.
            _record(user, feature, 'error',
                    {'latency_ms': (time.monotonic() - started) * 1000},
                    error=type(exc).__name__)
            failure = exc
            break
        except Exception as exc:
            # Fail safe: a bug or an unexpected provider payload must never
            # 500 the endpoint. Logged in full, summarized in the audit row.
            logger.exception('unexpected AI failure in %s', feature)
            _record(user, feature, 'error',
                    {'latency_ms': (time.monotonic() - started) * 1000},
                    error=type(exc).__name__)
            failure = AIError('The AI service returned an unusable response.')
            break
        latency = {'latency_ms': (time.monotonic() - started) * 1000}
        if is_off_topic(text):
            _record(user, feature, 'refused', {'model': usage.get('model', ''), **latency})
            raise AIOutOfScope()
        if contains_profanity(text):
            _record(user, feature, 'error', {'model': usage.get('model', ''), **latency},
                    error='ProfanityFilter')
            failure = AIError('The AI service returned inappropriate content.')
            continue
        if len(text) < MIN_REPLY_CHARS:
            _record(user, feature, 'error', {'model': usage.get('model', ''), **latency},
                    error='ShortReply')
            failure = AIError('The AI service returned an unusable response.')
            continue
        usage['latency_ms'] = latency['latency_ms']
        _record(user, feature, 'success', usage)
        return text, 'provider'
    if _mock_enabled():
        return _mock(user, feature, mock_factory)
    raise failure


def draft_description(user, kind, skill, notes, level=None):
    """A first-person listing the user can edit before saving."""
    from core.models import DESCRIPTION_MAX
    factory = lambda: mock.mock_draft(kind, skill, notes, level)
    text, source = _run(user, 'description_draft',
                        prompts.description_draft(kind, skill, notes, level), factory)
    return text[:DESCRIPTION_MAX], source


def best_need_for(user, offer):
    """The user's learning need closest to this offer, or None."""
    needs = list(SkillNeed.objects.filter(user=user).select_related('skill'))
    if not needs:
        return None

    def closeness(need):
        if need.embedding and offer.embedding:
            return cosine_similarity(need.embedding, offer.embedding)
        return 0.0
    return max(needs, key=closeness)


def explain_match(user, offer):
    offer_need = best_need_for(user, offer)
    score = 0.0
    if offer_need is not None and offer_need.embedding and offer.embedding:
        score = cosine_similarity(offer_need.embedding, offer.embedding)
    factory = lambda: mock.mock_explanation(offer, score)
    return _run(user, 'match_explanation',
                prompts.match_explanation(offer_need, offer, score), factory)


def session_plan(user, session):
    factory = lambda: mock.mock_plan(session)
    return _run(user, 'session_plan', prompts.session_plan(session), factory)
