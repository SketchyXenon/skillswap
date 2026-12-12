"""
Text embedding pipeline for the AI matching feature.

Two modes:
- EMBEDDING_API_URL set: POST {"text": ...} to that endpoint, expect a JSON
  list of floats back. Use this in production with a real embedding model.
- Empty (default): an offline deterministic vectorizer (hash bag of words).
  It is a placeholder so the whole pipeline works with no external service;
  swap in a real model by setting the env var, no code changes needed.
- AI_API_KEY + AI_EMBEDDING_MODEL set: embeddings come from the AI module's
  provider (see ai/client.py); provider errors propagate so incompatible
  local and provider vectors are never mixed in one matching catalog.
"""
import hashlib
import json
import urllib.error
import urllib.request

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from ai.client import AIError

def _local_vector(text, dim):
    """Deterministic bag-of-words hash vector, L2 normalized."""
    vec = [0.0] * dim
    for token in ''.join(c if c.isalnum() else ' ' for c in (text or '').lower()).split():
        digest = hashlib.md5(token.encode()).digest()
        index = int.from_bytes(digest[:4], 'big') % dim
        vec[index] += 1.0
    norm = sum(v * v for v in vec) ** 0.5
    return [v / norm for v in vec] if norm else vec


def embed_text(text):
    """Return an embedding vector for the given text (list of floats)."""
    if settings.AI_API_KEY and settings.AI_EMBEDDING_MODEL:
        # Real semantic vectors from the AI module (app `ai`).
        from ai.client import embed
        return embed([text])[0]
    if settings.EMBEDDING_API_URL:
        # Only http(s) is allowed: the URL is operator-supplied config, but
        # guard it anyway so a typo like file:// cannot exfiltrate data.
        try:
            if not settings.EMBEDDING_API_URL.lower().startswith(('http://', 'https://')):
                raise ImproperlyConfigured(
                    'EMBEDDING_API_URL must start with http:// or https://')
            request = urllib.request.Request(
                settings.EMBEDDING_API_URL,
                data=json.dumps({'text': text}).encode(),
                headers={'Content-Type': 'application/json',
                         'User-Agent': 'SkillSwap/1.0'})
            with urllib.request.urlopen(request, timeout=10) as response:
                vector = json.loads(response.read())
            if (not isinstance(vector, list) or not vector or
                    not all(isinstance(v, (int, float)) for v in vector)):
                raise ValueError('Embedding API returned a non-vector payload')
            return vector
        except (urllib.error.URLError, TimeoutError, ValueError,
                ImproperlyConfigured) as exc:
            raise AIError('The embedding provider is unavailable.') from exc
    return _local_vector(text, settings.EMBEDDING_DIM)
