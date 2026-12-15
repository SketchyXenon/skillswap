# Database design

This mirrors the SkillSwap Database Design (ERD): 12 tables, 16
relationships. Foreign keys point from child to parent. Table names are
pinned with Meta.db_table so the schema matches the ERD exactly.

## Tables

| Table | Model | Purpose | Key fields |
|---|---|---|---|
| programs | Program | Academic programs | code (unique), name |
| users | User | Custom user (AbstractUser) | email (unique), role-specific identity: student_id (unique, 7 digits starting with 32) for students or staff_id (unique) for instructors/admins, program FK, year_level (1 to 4), bio (max 500) |
| skills | Skill | Skill catalog | name (unique), category, program FK |
| skill_offers | SkillOffer | What a student can teach | user FK, skill FK, description, level, availability, embedding JSON, is_active |
| skill_needs | SkillNeed | What a student wants to learn | user FK, skill FK, description, embedding JSON |
| swap_requests | SwapRequest | Offer for offer exchange | requester FK, receiver FK, offered_offer FK, requested_offer FK, message, status, created_at |
| sessions | SwapSession | Two sessions per swap, one per direction | swap_request FK, direction, scheduled_at, duration_mins, location, status |
| reviews | Review | Rating of a session partner | session FK, reviewer FK, reviewee FK, rating 1 to 5, comment |
| recommendations | Recommendation | Cached cosine similarity matches | user FK, skill_offer FK, similarity_score, generated_at |
| achievements | Achievement | Badge catalog | code (unique), name, description, criteria, threshold |
| user_achievements | UserAchievement | Badge earned by a user | user FK, achievement FK, earned_at |
| streaks | Streak | Consecutive weeks with a completed session | user (one to one), current_count, longest_count, last_activity_date |

## Relationships (16)

1. program 1..n users (PROTECT)
2. program 1..n skills (PROTECT)
3. user 1..n skill_offers (CASCADE)
4. skill 1..n skill_offers (PROTECT)
5. user 1..n skill_needs (CASCADE)
6. skill 1..n skill_needs (PROTECT)
7. user 1..n swap_requests as requester (PROTECT)
8. user 1..n swap_requests as receiver (PROTECT)
9. skill_offer 1..n swap_requests as offered_offer (PROTECT)
10. skill_offer 1..n swap_requests as requested_offer (PROTECT)
11. swap_request 1..n sessions (CASCADE)
12. session 1..n reviews (CASCADE)
13. user 1..n reviews as reviewer (PROTECT)
14. user 1..n reviews as reviewee (PROTECT)
15. user 1..n recommendations (CASCADE) and skill_offer 1..n recommendations (CASCADE)
16. user 1..n user_achievements (CASCADE), achievement 1..n user_achievements (CASCADE), user 1..1 streak (CASCADE)

## Constraints

| Constraint | Table | Rule |
|---|---|---|
| uniq_offer_user_skill | skill_offers | One offer per user per skill |
| uniq_need_user_skill | skill_needs | One need per user per skill |
| uniq_review_per_session | reviews | A user reviews a session once |
| uniq_recommendation | recommendations | One cached match per user per offer |
| uniq_user_achievement | user_achievements | A badge is earned once |
| users.email, users.student_id, users.staff_id | users | Unique account and role identity fields; a check constraint requires exactly the identity column for the user's role |
| programs.code, skills.name, achievements.code | catalogs | Unique catalog entries |
| reviews.rating | reviews | Validator: 1 to 5 |

## Lifecycle rules enforced in code

- Delete rules: PROTECT on catalog and identity links so a program or skill
  cannot disappear under live data; CASCADE from user to offers, needs,
  recommendations and achievements; CASCADE from swap_request to sessions to
  reviews.
- Status machines: swap_requests move PENDING to ACCEPTED, DECLINED or
  CANCELLED; sessions move SCHEDULED to DONE or CANCELLED. Only valid
  transitions are allowed by the views.
- When a swap request is accepted, exactly two sessions are created:
  REQUESTER_TEACHES and RECEIVER_TEACHES.
- When all sessions of a request are DONE, the request becomes COMPLETED.
- The streak updates once per ISO week: a completed session in the same week
  does not increment it again; a gap of a week increments; a longer gap
  resets to 1. longest_count tracks the maximum.

## Embedding strategy

skill_offers.embedding and skill_needs.embedding store one vector each as
JSON. Vectors are generated when an offer or need is written, using:

- EMBEDDING_API_URL (production): the text is POSTed to a real AI embedding
  endpoint and the returned vector is stored.
- Empty (default): an offline deterministic hash bag of words vectorizer, so
  matching works with no external service. It is a stand in, not a semantic
  model; expect matches only on shared words.

Matching scores needs against offers with cosine similarity and caches the
top RECOMMENDATION_LIMIT rows in recommendations per user.
