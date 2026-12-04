# Testing guide

## Running the suite

```bash
cd backend
python manage.py test
```

17 tests, all green at delivery. With DB_BACKEND=mysql the suite needs a test
database; use DB_BACKEND=sqlite if no MySQL is available for quick runs.

## What is covered, by risk

| Area | Tests | What they prove |
|---|---|---|
| Auth | test_register_creates_user_token_and_streak, test_endpoints_require_auth, test_token_login_and_me | Registration creates a token and a streak row; unauthenticated calls get 401; login returns a working token; /auth/me exposes the streak. |
| Offers | test_create_offer_generates_embedding, test_duplicate_offer_rejected, test_other_user_cannot_edit_offer | Writing an offer stores a vector; the per user per skill unique rule returns 400; strangers cannot edit. |
| Swap flow | test_full_swap_flow, test_decline_and_cancel, test_stranger_cannot_see_swap | Accept creates exactly two sessions with both directions; only the receiver accepts; only the receiver declines; only the requester cancels; strangers get 404 because the queryset filters them out; both sessions done completes the request. |
| Reviews | test_review_rules_and_five_star_award | Reviewing an unfinished session fails; a stranger cannot review; a participant reviews their partner exactly once; a duplicate is rejected; a five star review awards the badge. |
| Streaks | test_streak_increments_across_weeks_and_resets_after_gap, test_same_week_counts_once | Weekly increments, reset after a 3 week gap, one increment per ISO week. |
| Achievements | test_session_done_awards_badge | Marking a session done awards the first-swap badge and moves the streak. |
| Matching | test_cosine_similarity_basics, test_recommendations_rank_relevant_offers, test_own_offers_never_recommended | Cosine edge cases (empty, orthogonal, parallel); a relevant offer appears first with a positive score; own offers never appear. |

## Method notes

- The suite sits mostly at the integration level: it drives the real API with
  APIClient against a real (test) database, which is where permission and
  transition bugs actually live. Unit tests cover the pure math (cosine) and
  the streak week logic.
- Boundary values are covered deliberately: rating 1 and 5 (validators),
  week boundaries in the streak tests, empty vectors in cosine.
- State transitions are enumerated: pending accepted declined cancelled
  completed paths all have at least one assertion.
- Known gaps (next tests to add): pagination shape, throttling behavior,
  embedding API failure path, and a concurrency check on double accept.

## Manual test script (five minute pass)

1. Register a new account; expect the dashboard with a 0 week streak.
2. Post an offer and a need; check Matches after a reload.
3. Swap request flow between two browser profiles (or ana and bert).
4. Accept, reschedule a session, mark both done, check the streak and badge.
5. Review the partner twice; the second attempt must fail with a clear error.
