# Architecture

## Shape of the system

A single Django monolith serving a JSON API, with a React single page app
that talks to it. MySQL holds all state. This is the simplest pattern that
satisfies the requirements; splitting into services would add operational
cost with no benefit at student club scale. The cost of the monolith choice:
the matching recompute and the API share one process, so a heavy batch will
compete with request traffic. That is acceptable now and is the first thing
to change if load grows.

```
Browser (React + Vite)
  │  fetch /api/... (token header)
  ▼
Vite dev proxy ──► Django + DRF  ──► MySQL
                    │
                    ├──► services: embeddings, matching, streaks, achievements
                    │
                    └──► ai app ──► AI provider (OpenAI-compatible API)
```

In development the Vite proxy forwards /api to Django, so the browser sees a
same-origin API and CORS never comes up. In production, serve the built
frontend from the same origin, or add django-cors-headers.

## Layers

| Layer | Location | Responsibility |
|---|---|---|
| Models | core/models.py | The 12 ERD tables, constraints and status choices. No business logic beyond str and helpers. |
| Serializers | core/serializers.py | Explicit field allowlists, validation, nested reads. This is the trust boundary for client input. |
| Views | core/views.py | HTTP surface, status transitions, calls into services. Object access is re-checked per request. |
| Services | core/services/ | Domain logic with no HTTP dependency: embeddings, matching, streaks, achievements. |
| Permissions | core/permissions.py | Object level guards (owner, swap party). |
| Frontend | frontend/src | Pages call the api client; state is local per page plus the auth context. |

The service layer is the seam for extension: a real embedding model, a
different similarity metric, or notification hooks all live there without
touching views.

## The AI matching pipeline

1. On every offer or need write, embed_text() produces a vector. With
   EMBEDDING_API_URL set it calls the real endpoint; otherwise an offline
   deterministic hash vectorizer runs so the pipeline works with no service.
   Offer vectors include skill name, category, teaching level and description.
   Need vectors include the learning goal, category and description.
2. GET /api/recommendations/ runs refresh_recommendations(user):
   - backfill any missing embeddings,
   - score each active offer from other users against the user's needs with
     cosine similarity, keeping the best score per offer; scores are bounded
     to 0–1 and zero-score matches are omitted,
   - cache the top RECOMMENDATION_LIMIT rows into the recommendations table
     (update_or_create, so the unique constraint holds).
3. The endpoint returns the cached rows joined to offer and skill.

Trade offs: recommendations are computed on read rather than on a schedule,
which is instant and needs no worker, but the first request after many writes
is slower. The scoring is O(needs x offers) per user, fine at club scale. The
recommendations table is a write through cache: stale rows are possible by
design and refreshed on every call.

## The AI module (app `ai`)

A separate Django app for generative features, mounted at /api/ai/. It is
the only code that talks to a large language model.

- `client.py`: stdlib HTTP client for an OpenAI-compatible API (chat and
  embeddings). One provider interface covers OpenAI, Groq, OpenRouter,
  Gemini's compatible endpoint and local Ollama. No new dependency.
- `prompts.py`: prompt templates. This is the trust boundary: everything a
  user typed is fenced in <user_input> tags and declared as data.
- `guardrails.py`: deterministic checks on every reply. Scope: the prompts
  tell the model to lead with the OFF_TOPIC sentinel when the request
  leaves SkillSwap's world, and the sentinel becomes a fixed 400 message
  (the refusal text is never shown). Profanity: a word list with leetspeak,
  plural and letter-repeat normalization on word boundaries, so "class"
  and "assess" stay clean. A reply failing the filter is regenerated once,
  then the mock serves. Profane draft notes are refused before any call.
- `mock.py`: a deterministic mock assistant. With AI_MOCK_FALLBACK=true
  (default) it answers whenever the provider is unconfigured, unreachable,
  breaker-open, or its output keeps failing the guardrails. Responses
  carry `source: mock` so the frontend can say so honestly.
- `services.py`: one function per feature, each with output validation and
  an audit row.
- `views.py`: four endpoints under the `ai` throttle scope.
- `models.py`: `ai_request_logs`, an audit table with no prompt content.

Features: drafting an offer or need description, explaining a match, and a
study plan for a session.

Embeddings share the provider: with AI_API_KEY and AI_EMBEDDING_MODEL set,
core.services.embeddings embeds through the AI client, so matching becomes
semantic instead of the hash placeholder. If the configured provider fails,
the offer or need write returns 503 and is not saved; mixing provider vectors
with local vectors would make matching unreliable. After enabling or changing
the embedding model, run `python manage.py reembed_skill_vectors` to rebuild
existing vectors and clear cached recommendations. The command batches provider
calls and writes only after all batches succeed.

Trade off: AI calls run inside the request. The timeout (AI_TIMEOUT) and
the circuit breaker bound the damage, but a slow provider still holds a
worker for up to about twice the timeout because of the single retry.
Moving generation to a background task is the first change if that hurts.

### AI failure modes

| Failure | Behavior |
|---|---|
| AI_API_KEY empty | status reports chat disabled; with the default fallback, generation returns labeled mock content; with fallback off, calls return 503 |
| Provider slow | times out after AI_TIMEOUT, one retry, then 502 |
| Provider down repeatedly | circuit breaker opens after AI_BREAKER_FAILURES calls; requests fail fast with 502 for AI_BREAKER_COOLDOWN seconds |
| Provider returns junk or a stub | rejected by the client or service; 502; audited |
| Provider key invalid | 502 with a generic message; the provider's error body is logged truncated, never returned |

## Streak and achievement triggers

- Completing a session (POST /sessions/{id}/done/) updates the streak of both
  participants (weekly buckets, ISO week, reset on gaps) and evaluates the
  badge catalog for both.
- Creating a review evaluates badges for the reviewee (five star counts).
- When both directions of a swap are DONE, the swap request becomes
  COMPLETED.
- SESSIONS_COMPLETED achievement thresholds count completed swaps once, only
  after both directions are DONE.

Badge criteria are data driven: achievements rows define a metric
(SESSIONS_COMPLETED, STREAK_WEEKS, FIVE_STAR_REVIEWS) and a threshold, so new
badges need no code.

## Failure modes

| Failure | Behavior |
|---|---|
| Configured embedding provider down or slow | Offer/need writes return 503 without saving; the local vectorizer is used only when no live embedding provider is configured. Timeout is bounded by AI_TIMEOUT. |
| Duplicate pending swap requests racing | Creation locks the requester row and repeats the duplicate check inside the transaction. |
| Stale recommendations | Accepted: refreshed on every read of /recommendations/. |
| Clock or time zone drift | All timestamps are timezone aware (USE_TZ); streak weeks use local dates. |

## Security posture (summary)

Token auth on every endpoint, filtered querysets plus object permissions, no
client supplied user or status fields (explicit serializer allowlists), DRF
throttling, security headers, and env based secrets. Full details and known
limitations: docs/security-notes.md.

## Observability and operations

- Structured console logging is configured in settings (levelname, name,
  message). DRF logs 4xx and 5xx through django.request.
- Migrations are the single source of schema truth; apply with migrate.
- Backup plan: any MySQL dump covers all state; there is no external queue or
  cache to reconstruct.

## Scaling path (when needed, not before)

1. Move matching recompute to a periodic job or Celery task; the
   recommendations cache already decouples readers from scorers.
2. Add Redis for throttling and, later, a read cache for the skills catalog.
3. Serve the frontend from a CDN and run several Django workers; the app is
   stateless, so horizontal scale needs no code change.

## Deliberate simplifications

- Tokens do not expire and there is no refresh flow (simplest secure default
  for a course project; swap in simplejwt when needed).
- No realtime notifications; the requests and sessions pages are the inbox.
- The seed schedule for accepted swaps is one week ahead; users reschedule.
