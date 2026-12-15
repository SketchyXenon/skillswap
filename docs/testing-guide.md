# Testing guide

## Running the suite

```bash
cd backend
python manage.py test
```

The suite includes API integration tests for the core and AI applications.
With `DB_BACKEND=mysql` it needs a dedicated test database; use
`--settings=config.test_settings` to run against isolated in-memory SQLite.

## What is covered, by risk

| Area | Tests | What they prove |
|---|---|---|
| Auth | AuthTests, PasswordResetTests | Registration and login work; seeded student/admin demo accounts receive local reset emails; unknown emails get the same response; valid, expired, reused, replaced, malformed, mismatched, and weak-password reset cases are covered; successful reset changes the password and revokes API tokens. |
| Offers | test_create_offer_generates_embedding, test_duplicate_offer_rejected, test_other_user_cannot_edit_offer | Writing an offer stores a vector; the per user per skill unique rule returns 400; strangers cannot edit. |
| Swap flow | test_full_swap_flow, test_decline_and_cancel, test_stranger_cannot_see_swap | Accept creates exactly two sessions with both directions; only the receiver accepts; only the receiver declines; only the requester cancels; strangers get 404 because the queryset filters them out; both sessions done completes the request. |
| Reviews | test_review_rules_and_five_star_award | Reviewing an unfinished session fails; a stranger cannot review; a participant reviews their partner exactly once; a duplicate is rejected; a five star review awards the badge. |
| Streaks | test_streak_increments_across_weeks_and_resets_after_gap, test_same_week_counts_once | Weekly increments, reset after a 3 week gap, one increment per ISO week. |
| Achievements | test_session_done_awards_badge | Marking a session done awards the first-swap badge and moves the streak. |
| Matching | test_cosine_similarity_basics, test_recommendations_rank_relevant_offers, test_own_offers_never_recommended | Cosine edge cases (empty, orthogonal, parallel); a relevant offer appears first with a positive score; own offers never appear. |
| AI client | ai/tests.py ClientTests | No key means no outbound call; the key goes only in the Authorization header; one retry on transient failures, none on a 4xx; the circuit breaker stops calls after repeated failures; malformed replies are rejected; the key never reaches the logs. |
| AI prompts and services | PromptTests, ServiceTests | User text cannot close its own fence; drafts are truncated; failed and stub replies are audited; the closest need is chosen for an explanation. |
| AI endpoints | EndpointTests | 401 without a token; status toggles without leaking the key; 503 when disabled; drafts validated before the provider is called; explanation and plan follow the same visibility rules as offers and sessions; provider failures give a generic 502; the `ai` throttle returns 429. |
| AI embeddings | EmbeddingTests | Provider vectors are used when configured; provider outages reject listing writes without storing incompatible local vectors; the backfill command batches, updates atomically, and clears recommendations. |
| AI guardrails | GuardrailTests, ScopeTests, ProfanityTests | Profanity caught plain, leetspeak (sh1t), repeats (fuuuck), plurals (idiots) and compounds (shithead) while class and assess stay clean; off-topic replies raise a refusal audited as refused and return the fixed 400 message without leaking the model's text; profane notes are refused before the provider is called; a filtered reply is regenerated once, then the mock serves. |
| AI mock fallback | MockFallbackTests, MockContentTests, FailSafeTests | Unconfigured, provider-down and breaker-open all serve source=mock; with AI_MOCK_FALLBACK=false the old 503/502 paths hold; mock drafts, plans and explanations are complete usable content; an unexpected exception in the provider path degrades to mock or 502 instead of a 500. |

## Method notes

- The suite sits mostly at the integration level: it drives the real API with
  APIClient against a real (test) database, which is where permission and
  transition bugs actually live. Unit tests cover the pure math (cosine) and
  the streak week logic.
- Boundary values are covered deliberately: rating 1 and 5 (validators),
  week boundaries in the streak tests, empty vectors in cosine.
- State transitions are enumerated: pending accepted declined cancelled
  completed paths all have at least one assertion.
- No test reaches a real AI provider: the provider is mocked at urlopen or
  at ai.services.complete, and an override keeps Django's 5xx email handler
  from rendering (that template crashes on the Python 3.15 / Django 4.2.16
  pair used here, for any 5xx response in any test).
- Known gaps (next tests to add): pagination shape, throttling behavior,
  embedding API failure path, a concurrency check on double accept, and
  the AI session plan against a live provider.

## Manual test script (five minute pass)

1. Register a new account; expect the dashboard with a 0 week streak.
2. Post an offer and a need; check Matches after a reload.
3. Swap request flow between two browser profiles (or ana and bert).
4. Accept, reschedule a session, mark both done, check the streak and badge.
5. Review the partner twice; the second attempt must fail with a clear error.
