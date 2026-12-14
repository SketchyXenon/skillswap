# API reference

Base URL: /api. Endpoints require a token header unless marked public:

```
Authorization: Token <key>
```

Edits and deletes for offers, needs and sessions, review submission, and
swap/session state actions (accept, decline, cancel, done) require an explicit
acknowledgement: send `X-Confirm-Action: true` or include
`"confirm_action": true` in the JSON body. The frontend sends the acknowledgement
only after the user confirms. It does not replace authentication or object-level
authorization. An offer linked to swap history returns 409 if deletion is blocked;
deactivate that offer instead.

Get a token at /api/auth/token/ or at registration. List endpoints for
viewsets are paginated (page=1, page_size=20 default): responses have
count, next, previous and results. Custom APIViews return plain arrays.

## Authentication

| Method and path | Auth | Purpose |
|---|---|---|
| POST /api/auth/register/ | public | Create account. Body: username (min 3 chars), email, password, student_id (7 digits, school code 324 first, e.g. 3240000, unique), program (id), year_level (1 to 4), bio (max 500 chars). Role is not accepted: every self-registered account is a STUDENT. Returns token and user. |
| POST /api/auth/token/ | public | Log in with username and password. Returns token. Invalid credentials receive the same natural-language response whether the username is unknown or the password is wrong. |
| POST /api/auth/password-reset/ | public | Body: email. Always returns the same 200 response whether or not the email belongs to an active account. Sends a single-use reset link when it does. |
| POST /api/auth/password-reset/confirm/ | public | Body: token, new_password, password_confirm. Requires a valid unused reset token. Tokens expire after `PASSWORD_RESET_TIMEOUT` seconds (1800 by default). A successful reset revokes existing API tokens. |
| POST /api/auth/logout/ | token | Delete the caller's token. Returns 204. |
| GET /api/auth/me/ | token | Current user, editable profile details, nested program, and streak. |
| PATCH /api/auth/me/ | token and `X-Confirm-Action: true` | Updates the signed-in user's bio, headline, location, time zone, skill tags, availability, and HTTPS profile links. Account identity and role fields are read-only. |

## Catalog

| Method and path | Auth | Purpose |
|---|---|---|
| GET /api/programs/ | public | All programs, for the register form. |
| GET /api/skills/?program= | public | All skills, optionally filtered by program id. |

## Offers and needs

| Method and path | Auth | Purpose |
|---|---|---|
| GET /api/offers/ | token | Active offers from everyone. Filters: ?mine=1, ?skill=<id>. |
| POST /api/offers/ | token | Create your offer. Body: skill_id, description, level (BEGINNER, INTERMEDIATE, ADVANCED), availability. One offer per skill per user. |
| GET, PATCH, DELETE /api/offers/{id}/ | token | Read, edit or delete. Only the owner can write. PATCH is_active to pause an offer. PATCH and DELETE require `X-Confirm-Action: true`. |
| GET /api/needs/?mine=1 | token | Your needs (add ?skill= to filter). |
| POST /api/needs/ | token | Create a need. Body: skill_id, description. |
| GET, PATCH, DELETE /api/needs/{id}/ | token | Owner only for writes; PATCH and DELETE require `X-Confirm-Action: true`. |

Writing an offer or need generates its embedding automatically.

## Matching

| Method and path | Auth | Purpose |
|---|---|---|
| GET /api/recommendations/ | token | Recomputes and returns cached matches, best first: offer, similarity_score (0 to 1), generated_at. Your own offers are never recommended. |

## Swap requests

| Method and path | Auth | Purpose |
|---|---|---|
| GET /api/swap-requests/ | token | Yours (sent and received). Filters: ?box=sent or received, ?status=PENDING and friends. |
## AI (app `ai`)

Provider backed features. Disabled unless AI_API_KEY is set on the server;
GET /api/ai/status/ tells the frontend which. All routes need a token and
share the `ai` throttle scope (10 per minute by default). Provider problems
never leak: 503 when not configured, 502 when the provider fails.

| Method and path | Auth | Purpose |
|---|---|---|
| GET /api/ai/status/ | token | Reports chat configuration, embedding configuration, `matching_mode` (`provider` or `local`) and `mock_fallback`; `enabled` remains an alias for `chat_enabled`. |
| POST /api/ai/descriptions/draft/ | token | Body: kind (`offer` or `need`), skill_id, notes (optional, max 500 chars), and optional offer `level` (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`; defaults to `BEGINNER`). Level shapes offer draft depth. Returns an editable first-person description (max 500 chars); drafts are not saved automatically. 400 if you already have that offer or need. |
| GET /api/ai/recommendations/{offer_id}/explanation/ | token | Two or three sentences on why an active offer from another user fits your closest learning need. 400 for your own offer, 404 for inactive or unknown offers. |
| GET /api/ai/sessions/{id}/plan/ | token | Participants only. A timed study plan for one direction of the swap, built from the teacher's offer and the learner's request. 404 for non-participants, 400 for a cancelled session. |

Every success response carries `source`: `provider` for real model output,
`mock` for the deterministic backup (with `AI_MOCK_FALLBACK=true`, the
default, an unavailable provider or a reply that fails the guardrails is
answered by the mock instead of an error; the frontend should show an
offline notice for `mock`).

Context restriction: the model is instructed to flag anything outside
SkillSwap (its offers, needs, matching and session planning) by leading its
reply with a sentinel. The API turns that into 400 with a fixed message;
the model's refusal text never reaches the client. Profanity, slurs and
insults are filtered from every reply (leetspeak and plural aware); a
filtered reply is regenerated once, then the mock serves. Profane notes on
the draft endpoint are refused with 400 before anything is sent out.

Every call writes a row to `ai_request_logs` (feature, outcome: success,
error, mock, refused or unconfigured; model, token counts, latency). Prompt
and reply text are not stored.

| Code | Meaning |
|---|---|
| 400 | Request outside SkillSwap's scope, or profane draft notes |
| 503 | AI not configured and AI_MOCK_FALLBACK=false |
| 502 | Provider failed and AI_MOCK_FALLBACK=false |

## Swap requests

| Method and path | Auth | Purpose |
|---|---|---|
| POST /api/swap-requests/ | token | Body: requested_offer_id (their offer), offered_offer_id (your offer), message. Rules: cannot request your own offer, offered offer must be yours and active, one pending request per target offer. |
| GET /api/swap-requests/{id}/ | token | Detail, visible only to the requester or receiver. |
| POST /api/swap-requests/{id}/accept/ | token | Receiver only, PENDING only. Creates two sessions. Requires `X-Confirm-Action: true`. |
| POST /api/swap-requests/{id}/decline/ | token | Receiver only, PENDING only. Requires `X-Confirm-Action: true`. |
| POST /api/swap-requests/{id}/cancel/ | token | Requester only, PENDING or ACCEPTED with no completed sessions. Cancels scheduled sessions too. Requires `X-Confirm-Action: true`. |

## Sessions

| Method and path | Auth | Purpose |
|---|---|---|
| GET /api/sessions/ | token | Sessions of your swaps. |
| GET, PATCH /api/sessions/{id}/ | token | Participants only. PATCH only while SCHEDULED: scheduled_at, duration_mins, location. PATCH requires `X-Confirm-Action: true`. |
| POST /api/sessions/{id}/done/ | token | Participant. Marks DONE, updates both streaks, awards badges, completes the swap request when both directions are done. Requires `X-Confirm-Action: true`. |
| POST /api/sessions/{id}/cancel/ | token | Participant, SCHEDULED only. Requires `X-Confirm-Action: true`. |

## Reviews

| Method and path | Auth | Purpose |
|---|---|---|
| GET /api/reviews/?box=written or received | token | Your written or received reviews. |
| POST /api/reviews/ | token | Body: session, rating (1 to 5), comment. Rules: you took part, session is DONE, reviewee is your partner, one review per session per reviewer. Requires `X-Confirm-Action: true`. |

## Gamification

| Method and path | Auth | Purpose |
|---|---|---|
| GET /api/achievements/ | token | Badge catalog with earned_at when you hold it. |
| GET /api/streak/ | token | current_count, longest_count, last_activity_date. |

## Administrator workspace

Administrator account edits accept `username`, `email`, `role`, `is_active`,
`program_id` and `year_level`. Username and email are validated on the server;
both must be nonblank, valid for their field, and unique without regard to
letter case. The current administrator cannot change their own role or
deactivate themselves, and at least one active administrator must remain.

## Status codes

| Code | Meaning |
|---|---|
| 200 | Success |
| 201 | Created (register, offers, needs, requests, reviews) |
| 400 | Validation error: field errors or detail |
| 401 | Missing or invalid token |
| 403 | Not allowed: wrong party or invalid status transition |
| 404 | Not found or not visible (filtered querysets hide foreign objects) |
| 429 | Rate limited (anon 30 per minute, user 120 per minute, auth and AI 10 per minute) |

## Curl examples

```bash
# login
curl -s -X POST http://127.0.0.1:8000/api/auth/token/ \
  -d username=ana -d password="<SKILLSWAP_DEMO_PASSWORD>"

# browse offers
curl -s http://127.0.0.1:8000/api/offers/ \
  -H "Authorization: Token <key>"

# request a swap
curl -s -X POST http://127.0.0.1:8000/api/swap-requests/ \
  -H "Authorization: Token <key>" -H "Content-Type: application/json" \
  -d '{"requested_offer_id": 2, "offered_offer_id": 1, "message": "Hi!"}'
```
