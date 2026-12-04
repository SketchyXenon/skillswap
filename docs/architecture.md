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
                    └──► services: embeddings, matching, streaks, achievements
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
2. GET /api/recommendations/ runs refresh_recommendations(user):
   - backfill any missing embeddings,
   - score each active offer from other users against the user's needs with
     cosine similarity, keeping the best score per offer,
   - cache the top RECOMMENDATION_LIMIT rows into the recommendations table
     (update_or_create, so the unique constraint holds).
3. The endpoint returns the cached rows joined to offer and skill.

Trade offs: recommendations are computed on read rather than on a schedule,
which is instant and needs no worker, but the first request after many writes
is slower. The scoring is O(needs x offers) per user, fine at club scale. The
recommendations table is a write through cache: stale rows are possible by
design and refreshed on every call.

## Streak and achievement triggers

- Completing a session (POST /sessions/{id}/done/) updates the streak of both
  participants (weekly buckets, ISO week, reset on gaps) and evaluates the
  badge catalog for both.
- Creating a review evaluates badges for the reviewee (five star counts).
- When both directions of a swap are DONE, the swap request becomes
  COMPLETED.

Badge criteria are data driven: achievements rows define a metric
(SESSIONS_COMPLETED, STREAK_WEEKS, FIVE_STAR_REVIEWS) and a threshold, so new
badges need no code.

## Failure modes

| Failure | Behavior |
|---|---|
| Embedding endpoint down or slow | embed_text raises; writes with live embeddings fail loudly with a 500 and are logged. The offline vectorizer avoids this in development. Timeout is 10 seconds. |
| Duplicate writes racing | Database unique constraints are the last line of defense; the API maps IntegrityError to 400. |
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
