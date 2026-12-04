# SkillSwap

SkillSwap lets COT students teach one skill and learn another across programs.
This repository is a complete full stack skeleton built from the SkillSwap
Database Design (ERD): profiles and skill offers, cross-program matching with
AI text embeddings, ratings, swap scheduling, and streaks and achievements.

## Stack

| Layer | Technology | Role |
|---|---|---|
| Frontend | React.js with Vite | Student, instructor and admin screens |
| Backend | Django with Django REST Framework | API, matching service, streak and achievement logic |
| Database | MySQL | Relational storage |
| ORM | Django ORM | Models and migrations |
| Emerging tech | AI text embeddings | Semantic matching of skill descriptions |

The data model has 12 tables: programs, users, skills, skill_offers,
skill_needs, swap_requests, sessions, reviews, recommendations, achievements,
user_achievements, streaks. See docs/database-design.md.

## What works out of the box

- Token authentication: register, log in, see your profile.
- Skill offers and needs with unique per user and skill constraints.
- AI matching: offers and needs are embedded and scored with cosine
  similarity; results are cached in the recommendations table.
- Swap requests with accept, decline and cancel, and object level
  authorization for every action.
- Accepted swaps create two sessions (one per direction). Sessions can be
  rescheduled, cancelled and marked done.
- Completing a session updates the weekly streak and evaluates the badge
  catalog. Users can review a completed session once.
- Django admin for every model, and a seed_demo command with demo data.

## Quick start

```bash
# 1. Backend
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                # then edit values
python manage.py migrate
python manage.py seed_demo
python manage.py runserver

# 2. Frontend (second terminal)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and log in as ana / skillswap123.

No MySQL installed yet? Set `DB_BACKEND=sqlite` in backend/.env and migrate;
the same code runs on either engine. See docs/setup-guide.md.

## Documentation

| File | Contents |
|---|---|
| docs/setup-guide.md | Step by step setup for backend, MySQL and frontend |
| docs/database-design.md | Tables, relationships, constraints from the ERD |
| docs/api-reference.md | Every endpoint with methods, payloads and rules |
| docs/architecture.md | Components, matching pipeline, trade offs, roadmap |
| docs/testing-guide.md | How to run the suite and what it covers |
| docs/security-notes.md | Auth model, authorization, OWASP mapping, limits |
| docs/activity-log.md | What was built and verified, in order |

## Repository layout

```
skillswap/
├── backend/
│   ├── config/          Django project: settings, urls, wsgi
│   ├── core/            All SkillSwap models, serializers, views, services
│   │   ├── services/    embeddings, matching, streaks, achievements
│   │   └── management/commands/seed_demo.py
│   └── requirements.txt
├── frontend/
│   └── src/             React app: pages, components, api client
└── docs/                Guides and references
```

## Known trade offs

- Authentication uses DRF tokens, not JWT or sessions; simple and dependency
  free, but tokens do not expire. See docs/security-notes.md.
- The default embedding pipeline is an offline deterministic vectorizer so the
  project runs with no external service. Point EMBEDDING_API_URL at a real
  embedding endpoint for production quality matching.
- Sessions created on accept use a placeholder schedule one week ahead;
  reschedule them from the Sessions page.
