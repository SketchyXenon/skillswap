# Security notes

Alignment with the OWASP API Security Top 10 and the OWASP Top 10:2025, and
the known gaps. Read this before adding an endpoint.

## Authentication

- DRF token authentication (rest_framework.authtoken) on every endpoint except
  register, token, password reset request/confirm, programs and skills. Passwords use Django's built-in
  hasher (argon2 or PBKDF2 depending on Django version), never plaintext, and
  Django's password validators enforce length and common password checks.
- Login (POST /auth/token/) returns the same error body whether the username
  or password is wrong. Django's ModelBackend also performs a dummy password
  hash when a username is unknown, reducing timing-based user enumeration.
- Registration does reveal uniqueness conflicts (username, email, student_id
  already taken). Acceptable for a campus tool; a production deployment
  should confirm the email address before enabling the account.
- Password-reset requests return the same response for known and unknown
  emails. Reset credentials are cryptographically random, only their SHA-256
  hashes are stored, links expire, and successful use invalidates outstanding
  reset links and existing API tokens. Public reset endpoints are throttled.
- Tokens are long lived and do not expire. Mitigation: rotate by deleting the
  token on logout. Upgrade path: djangorestframework-simplejwt with short
  access tokens and rotating refresh tokens.

## Authorization

- Default deny: DEFAULT_PERMISSION_CLASSES is IsAuthenticated.
- Object level checks on every write: offers and needs are owner-only
  (IsOwnerOrReadOnly); swap requests and sessions are participant-only
  (IsSwapParty); reviews re-verify participation and session state in the
  view. Object access always goes through the filtered queryset, so foreign
  objects return 404, which also hides existence.
- Function level checks are explicit per action: accept and decline are
  receiver only, cancel is requester only, and each validates the current
  status before mutating.
- Edits and deletes for offers, needs and sessions, review submission, and
  swap/session state actions require `X-Confirm-Action: true`. The UI asks for confirmation
  first; the API rejects missing acknowledgements. This guards against
  accidental submissions, while authentication and object permissions remain
  the actual security boundary.
- Mass assignment is prevented by explicit serializer field allowlists: the
  user, status, embedding, similarity_score and earned_at fields are never
  client settable.
- Administrator account updates validate username and email server-side,
  including case-insensitive uniqueness. The editor cannot bypass these
  checks by sending a crafted request; existing self-deactivation and
  last-active-administrator safeguards still apply.

## Input handling

- All input is JSON parsed by DRF and validated by typed serializers; the ORM
  parameterizes every query, so SQL injection is not reachable through the
  API. There is no raw SQL in the codebase.
- React escapes rendered strings by default; no dangerouslySetInnerHTML is
  used, so stored XSS through descriptions or comments is not possible.
- The embedding API URL is configured server side only; user text is sent to
  it, but users cannot choose the destination (no SSRF surface from input).

## Abuse protection

- DRF throttling: anonymous 30 per minute, authenticated 120 per minute
  (DEFAULT_THROTTLE_RATES). Tighten per endpoint in production; auth
  endpoints deserve the strictest limits.
- Pagination caps list sizes; query limits (RECOMMENDATION_LIMIT) bound the
  matching cost. The matching recompute is O(needs x offers) per user, which
  stays cheap at campus scale but is the endpoint to rate limit hardest if
  the catalog grows.

## Transport and headers

- SECURE_CONTENT_TYPE_NOSNIFF, X-Frame-Options DENY, SameSite Lax cookies are
  set. With DEBUG false the settings also enable HSTS-style cookie security
  and SSL redirect; TLS terminates at the reverse proxy in a real deployment.
- Secrets come from environment variables (.env, never committed). The
  repo ships .env.example only.

## Logging

- django.request logs 4xx and 5xx with paths at INFO level via the console
  formatter configured in settings. No tokens or passwords are logged by the
  application code.
- Gap: there is no alerting pipeline. A production deployment should ship
  logs to a sink and alert on 401 or 403 spikes and failed login rates.

## AI module

- The provider key lives in AI_API_KEY (env only) and travels only in the
  Authorization header. It is never logged or returned; a test asserts
  that it does not reach the logs.
- Users cannot choose the destination, model or prompt structure: base URL
  and model are server settings, and user text is only ever data.
- Prompt injection: user text is stripped of the fence tags, wrapped in
  <user_input> tags and declared untrusted in the system prompt. Replies
  are treated as untrusted output too: control characters removed, length
  capped, plain text, and never rendered as HTML by the API. Residual
  risk: a model can still be talked into odd text, which is why drafts are
  returned for the user to edit and are not saved automatically.
- Content restriction: replies are scope-checked (sentinel -> fixed 400)
  and profanity-filtered before leaving the server; unexpected provider
  bugs are caught and degrade to the mock or a generic 502, never a 500
  with a stack trace. The filter is deterministic code, not model judgment.
- Data sent to the provider: skill names, the caller's own notes, offer
  and need descriptions, usernames of swap participants. Nothing else
  leaves the server.
- Cost and abuse: the `ai` throttle scope (10 per minute per user by
  default), max_tokens and output caps, duplicate drafts refused before
  the call, and an audit row per call for cost review.
- Outbound target: AI_BASE_URL is operator config, validated only by use.
  Do not derive it from request data (SSRF).

## Checklist for new endpoints

1. Authentication on, object level authorization re-checked against the
   caller, not the URL.
2. Serializer allowlist explicit; never trust client supplied ownership,
   status or computed fields.
3. Validation errors return field messages, not stack traces (DEBUG false in
   production).
4. New expensive queries get a limit and the throttle check.
5. A test covers the negative path (wrong user, wrong state) alongside the
   happy path.
