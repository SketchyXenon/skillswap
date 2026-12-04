# Activity log

Build log for the generated skeleton. Newest last. Kept per the repo guidance
so future changes can be traced.

## 2026-12-04 initial skeleton

- Read the SkillSwap ERD PDF and derived the 12 model definitions verbatim
  (db_table names, choices, constraints).
- Backend: config project (env driven settings, MySQL default, sqlite
  fallback), core app with models, serializers, permissions, views, urls.
- Services: embeddings (offline vectorizer plus optional live endpoint),
  matching (cosine similarity plus recommendations cache), streaks (ISO week
  buckets), achievements (data driven criteria).
- Management command seed_demo: programs, skills, badge catalog, three demo
  users with offers and needs.
- Admin registration for all 12 models.
- Frontend: Vite + React SPA with token auth context and pages for login,
  register, dashboard, offers, needs, matches, swap requests, sessions,
  achievements, profile. Vite dev proxy removes the CORS step in dev.
- Verification: makemigrations and migrate clean on sqlite, manage.py check
  clean, 17 tests green, seed_demo run, runserver smoke test (programs list
  and token login by curl), npm install and vite build clean.
- Fixes during verification: post method enabled for session actions, source
  mapping for skill_id write fields, unique constraint validation moved into
  serializer validate, create action returns the read serializer, swap party
  permission unwraps session swap_request, streak created on register,
  matching backfills missing embeddings, stranger visibility asserted as
  403 or 404.

## Known debt (next steps)

- Swap-in plan for a real embedding endpoint is documented but untested
  against a live service.
- No notification surface (email or in-app); requests pages act as the inbox.
- Pagination behavior tests and a double-accept concurrency test are listed
  as the next tests to add in docs/testing-guide.md.
