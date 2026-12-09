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

## 2026-12-07 backend hardening and optimization pass

Changes guided by the engineering playbook (AGENT.md and 01-07 reference files):

- Security: register and token login moved onto a dedicated ScopedRateThrottle
  'auth' scope (10/min), tighter than the global anon rate (credential stuffing
  defense, 06-security-architecture SS7); added SECURE_REFERRER_POLICY.
  EMBEDDING_API_URL is validated as http(s) only (outbound call allowlist).
- Correctness: registration now wraps user + streak + token in one transaction
  (no half-created accounts); swap accept uses a conditional
  filter(status=PENDING).update() so two concurrent accepts cannot both flip
  the status (TOCTOU, 06 SS6); session 'done' wraps streak, achievements and
  swap completion in a transaction; sessions can no longer be rescheduled into
  the past (serializer validation).
- Performance: GET /api/recommendations/ no longer recomputes on every read -
  a TTL (RECOMMENDATION_REFRESH_TTL env, default 60s) serves the cache until
  stale; offer/need create and update compute the embedding from validated
  data before saving (one DB write instead of save-then-update);
  refresh_recommendations returns early when the user has no needs instead of
  backfilling every other user's offers; removed dead _other helper on the
  session viewset.
- Tests: 5 regression tests added (accept of non-pending request, reschedule
  validation, recommendation cache served without recompute, no-needs early
  exit skips embedding backfill, register throttled after a burst). Suite grew
  from 17 to 22 tests, all green on sqlite.
- Verification: full suite 22/22 pass, manage.py check clean, live runserver
  smoke test (scripts/smoke_test.sh in the workspace) covers 18 checks across
  auth, offers, swap flow, sessions, reviews, throttling and security headers;
  ORM state after the smoke run confirmed embeddings on every offer, cached
  recommendations, updated streaks and awarded badges.
- Note: mysqlclient is still in requirements.txt for the MySQL (ERD) path but
  is not needed for the sqlite fallback used here.

## 2026-12-07 hardening pass: hidden bugs fixed, logout, MySQL robustness

Second pass per the playbook (failing-first regression tests, then fixes):

- BOPLA fix: 'role' removed from RegisterSerializer bindable fields. Self
  registration always creates a STUDENT; passing role=ADMIN in the payload is
  now ignored (was: created a working admin account).
- 500 crash fix: evaluate_achievements read user.streak directly, which raises
  RelatedObjectDoesNotExist for users without a Streak row (seed_demo/admin
  created users). The streak metric now uses a tolerant lookup (0 if missing).
  seed_demo also creates Streak rows now, matching the register API invariant.
- TTL cache fix: Recommendation.generated_at is auto_now_add, so the refresh
  path never reset it and the staleness check recomputed on every read once
  the first rows aged past the TTL. refresh now sets generated_at explicitly.
  refresh also prunes rows that fell out of the top set (inactive/dead offers),
  and recommendations_stale treats cached rows pointing at deactivated offers
  as stale so the prune actually runs on read.
- MySQL race hardening: update_streak_for_completed_session locks the Streak
  row with select_for_update (prevents lost increments under concurrent
  completions; no-op on sqlite); the done action re-reads the swap request
  with select_for_update so the COMPLETED transition cannot be missed under
  REPEATABLE READ snapshots. accept already used a conditional update.
- Perf: offer/need PATCH recomputes the embedding only when skill or
  description actually changed (saves an API call per cosmetic update when a
  live embedding endpoint is configured).
- Feature: POST /api/auth/logout/ deletes the caller's token (204).
- MySQL: CONN_MAX_AGE=60 (DB_CONN_MAX_AGE env) reuses connections.
- Verification: suite 22 -> 28 tests, all green (6 red first, per regression
  discipline); live smoke re-run 21/21 including new role-guard and logout
  checks; server log shows zero 500s; edge probes (double done, cancel
  completed swap, stranger session access 404, no-needs recommendations [])
  all behave as designed.
- Honest limitation: the select_for_update paths are verified by design and
  by unit behavior on sqlite (where locks are no-ops); true concurrency was
  not load-tested here - worth a quick two-terminal double-accept check on
  your MySQL machine before trusting it under production load.

## 2026-12-07 validation pass: student ID scheme and strict field validation

- Student ID is now a strict scheme: exactly 7 digits starting with the
  school code 324 (e.g. 3240000), enforced at model level (RegexValidator,
  max_length 7) and surfaced through the API by DRF. Unique-constraint
  messages were moved onto the model fields because DRF builds
  UniqueValidator messages from model error_messages, not serializer
  extra_kwargs; API and admin now show the same wording.
- Model-level validation added: year_level 1 to 6, bio max 500,
  offer/need/review comment descriptions max 500, swap message max 300,
  session duration 15 to 240 minutes, achievement threshold at least 1.
  Migration core 0002 carries the schema change (student_id varchar(7)).
- Serializer-level messages made precise and specific: minimum description
  lengths with explanations of why (the matcher scores the text), custom
  messages for every bound. Blank student IDs are rejected outright
  (allow_blank would have skipped the format validator entirely; caught by
  the tests).
- seed_demo and tests updated to the new format (3240001/2/3, monotonic
  sequence for ORM users). Smoke script registers 3240400.
- Docs updated: api-reference.md (register contract, logout endpoint),
  database-design.md (users row).
- Verification: suite 28 -> 40 tests, all green; smoke 21/21 on a fresh
  database; live probes confirm each new message verbatim; zero em dashes
  in any user-facing string (grep sweep); zero 500s in the server log.

## 2026-12-09 AI module (app `ai`)

- New Django app `ai` at /api/ai/: an OpenAI-compatible chat and embeddings
  client (stdlib only, no new dependency), prompt templates, three
  features (draft a listing, explain a match, session study plan), a
  status endpoint, and the ai_request_logs audit table (migration ai 0001,
  no prompt or reply content stored).
- core.services.embeddings now uses the AI provider for embeddings when
  AI_API_KEY and AI_EMBEDDING_MODEL are set, with the offline vectorizer as
  fallback so posting still works during an outage. Existing behavior is
  unchanged when those variables are empty.
- Resilience: timeout per call, one retry on transient failures, circuit
  breaker, output validation, generic 502/503 errors. Security: prompt
  fencing of user text, key only in the Authorization header, dedicated
  `ai` throttle scope.
- Frontend not wired yet: no page calls the new endpoints.
- Not verified against a real provider (no key available). Verified with a
  local stand-in provider over HTTP plus mocked tests.
- Out of scope finding: Django's 5xx admin email handler crashes on this
  Python 3.15 / Django 4.2.16 pair (template context copy), so any 500
  breaks a test here. Tests for AI error paths drop that handler.
- Docs updated: api-reference.md, architecture.md, security-notes.md,
  setup-guide.md, testing-guide.md, README.md, backend/.env.example.
- Verification: suite 40 -> 66 tests, green on SQLite and on MySQL.

## 2026-12-09 AI round two: guardrails and mock fallback

- Context restriction: every system prompt now carries a scope rule and the
  model leads its reply with an OFF_TOPIC sentinel outside SkillSwap's
  domain. ai.guardrails.is_off_topic turns that into AIOutOfScope; the API
  answers 400 with one fixed message (source refused) and the model's
  refusal text never reaches the client. Audited as outcome refused.
- Content filter: profanity, slurs and insults are rejected on every reply
  (word boundaries, leetspeak, letter repeats, plurals, high-risk prefix
  roots for compounds; class and assess stay clean). Filtered replies are
  regenerated once, then the mock serves. Profane draft notes get 400
  before anything is sent out.
- Mock fallback (AI_MOCK_FALLBACK, default true): ai/mock.py serves
  deterministic drafts, explanations and session plans when the provider is
  unconfigured, unreachable, breaker-open, or keeps failing the guardrails.
  Responses carry source provider or mock; audit outcomes mock and refused
  added (migration ai 0002, choices only).
- Hidden bug found by the new tests: any non-AIError exception inside the
  provider call path escaped as a 500. The provider step now catches
  everything, logs it, audits the exception class, and degrades to mock or
  a generic 502. FailSafeTests cover both branches.
- Docs updated: api-reference.md, architecture.md, security-notes.md,
  setup-guide.md, testing-guide.md, backend/.env.example.
- Verification: suite 66 -> 89 tests, green on SQLite and on MySQL.

## 2026-12-07 follow-up: year level capped at 4

- YEAR_LEVEL_MAX reduced from 6 to 4. The limit lives in one constant in
  core/models.py; the serializer message now derives from the constant
  (f-string) and the admin validator follows it, so a future change is a
  single line. Migration core 0003 records the validator change.
- Test boundary updated (5 rejected, message says "cannot exceed 4").
  Docs updated: api-reference.md and database-design.md now say 1 to 4.
- Verification: suite 40/40 green.
