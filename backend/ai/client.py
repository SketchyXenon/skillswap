"""Provider client for the AI module: an OpenAI-compatible chat/embeddings API.

Stdlib only (urllib), like core.services.embeddings. The same code talks to
OpenAI, Groq, OpenRouter, Gemini's compatible endpoint or a local Ollama by
changing AI_BASE_URL. Every call is bounded by a timeout and a circuit
breaker, so a slow provider cannot hold a Django worker for long.
"""
import json
import logging
import time
import urllib.error
import urllib.request

from django.conf import settings

logger = logging.getLogger(__name__)

# Hard cap on what we send per text: bounds cost and limits how much user
# content ever reaches the provider.
MAX_TEXT_CHARS = 2000
RETRYABLE_STATUS = {429, 500, 502, 503, 504}

_breaker = {'failures': 0, 'open_until': 0.0}


class AIError(Exception):
    """Base class. Messages are safe to return to the client."""


class AINotConfigured(AIError):
    pass


class AIProviderError(AIError):
    pass


def is_enabled():
    return bool(settings.AI_API_KEY)


def _clean(text, limit):
    """Plain text out: control characters dropped, length bounded."""
    text = ''.join(c for c in (text or '') if c in '\n\t' or ord(c) >= 32)
    return text.strip()[:limit]


def _breaker_open():
    return time.monotonic() < _breaker['open_until']


def _record_failure():
    _breaker['failures'] += 1
    if _breaker['failures'] >= settings.AI_BREAKER_FAILURES:
        _breaker['open_until'] = time.monotonic() + settings.AI_BREAKER_COOLDOWN
        logger.warning('ai circuit breaker open for %ss after %s failures',
                       settings.AI_BREAKER_COOLDOWN, _breaker['failures'])


def _post_once(path, payload):
    url = settings.AI_BASE_URL.rstrip('/') + path
    request = urllib.request.Request(
        url, data=json.dumps(payload).encode(), method='POST',
        headers={'Content-Type': 'application/json',
                 # Groq's edge rejects urllib's default Python-urllib
                 # signature (403 / Cloudflare 1010). Identify this app
                 # explicitly for OpenAI-compatible providers.
                 'User-Agent': 'SkillSwap/1.0',
                 # The key lives only in this header; it is never logged.
                 'Authorization': f'Bearer {settings.AI_API_KEY}'})
    with urllib.request.urlopen(request, timeout=settings.AI_TIMEOUT) as response:
        return json.loads(response.read())


def _post(path, payload):
    """POST JSON and return (parsed body, usage dict). One retry on
    transient failures; every failure feeds the circuit breaker."""
    if not is_enabled():
        raise AINotConfigured('AI features are not configured on this server.')
    if _breaker_open():
        raise AIProviderError('The AI service is temporarily unavailable.')
    for attempt in (1, 2):
        try:
            body = _post_once(path, payload)
            _breaker['failures'] = 0
            usage = body.get('usage') if isinstance(body, dict) else None
            return body, (usage if isinstance(usage, dict) else {})
        except urllib.error.HTTPError as exc:
            # Provider error bodies may echo prompts, credentials or request
            # details. Keep logs to status and endpoint path only.
            logger.warning('ai provider HTTP %s on %s', exc.code, path)
            if exc.code not in RETRYABLE_STATUS:
                _record_failure()
                raise AIProviderError('The AI service rejected the request.')
        except (urllib.error.URLError, TimeoutError, ValueError) as exc:
            logger.warning('ai provider call failed on %s: %s', path, exc)
        if attempt == 1:
            time.sleep(0.5)
    _record_failure()
    raise AIProviderError('The AI service could not be reached. Try again later.')


def complete(system, user):
    """One chat completion. Returns the reply as cleaned plain text."""
    payload = {
        'model': settings.AI_MODEL,
        'temperature': 0.4,
        'max_tokens': settings.AI_MAX_TOKENS,
        'messages': [{'role': 'system', 'content': system},
                     {'role': 'user', 'content': user}],
    }
    # Groq's GPT-OSS models spend completion tokens on internal reasoning.
    # The old 400-token max_tokens cap often left no usable final plan, which
    # was then interpreted as a stub and served by the mock fallback.
    if settings.AI_MODEL.lower().startswith('openai/gpt-oss-'):
        payload.pop('max_tokens')
        payload['max_completion_tokens'] = settings.AI_MAX_COMPLETION_TOKENS
        payload['reasoning_effort'] = 'low'
        payload['include_reasoning'] = False
    body, usage = _post('/chat/completions', payload)
    try:
        choice = body['choices'][0]
        content = choice['message']['content']
    except (KeyError, IndexError, TypeError):
        raise AIProviderError('The AI service returned an unusable response.')
    if isinstance(content, list):  # some providers return content parts
        content = ''.join(part.get('text', '') for part in content
                          if isinstance(part, dict))
    text = _clean(content, settings.AI_MAX_OUTPUT_CHARS)
    if not text:
        raise AIProviderError('The AI service returned an empty response.')
    return text, {'model': settings.AI_MODEL, **usage}


def embed(texts):
    """Embedding vectors for a list of texts, in input order."""
    body, _ = _post('/embeddings', {
        'model': settings.AI_EMBEDDING_MODEL,
        'input': [_clean(t, MAX_TEXT_CHARS) for t in texts],
    })
    try:
        rows = sorted(body['data'], key=lambda row: row['index'])
        vectors = [[float(v) for v in row['embedding']] for row in rows]
    except (KeyError, IndexError, TypeError, ValueError):
        raise AIProviderError('The AI service returned an unusable response.')
    if len(vectors) != len(texts) or any(not v for v in vectors):
        raise AIProviderError('The AI service returned an unusable response.')
    return vectors
