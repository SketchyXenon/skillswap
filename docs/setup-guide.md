# Setup guide

## Prerequisites

- Python 3.11 or newer
- Node.js 18 or newer
- MySQL 8 (optional: the backend can run on SQLite with no install)

## 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Configuration comes from environment variables. Copy the example and edit it:

```bash
cp .env.example .env
```

Every variable:

| Variable | Default | Meaning |
|---|---|---|
| DJANGO_SECRET_KEY | dev-only value | Set a long random value outside development |
| DJANGO_DEBUG | true | Set false in production |
| DJANGO_ALLOWED_HOSTS | localhost,127.0.0.1 | Comma separated host list |
| DJANGO_TIME_ZONE | Asia/Manila | Your time zone |
| DB_BACKEND | mysql | `mysql` or `sqlite` |
| DB_NAME / DB_USER / DB_PASSWORD / DB_HOST / DB_PORT | skillswap / root / empty / 127.0.0.1 / 3306 | MySQL connection |
| EMBEDDING_API_URL | empty | Optional real embedding endpoint |
| EMBEDDING_DIM | 64 | Vector size for the offline vectorizer |
| RECOMMENDATION_LIMIT | 20 | Cached matches kept per user |

### Database options

Option A, MySQL (matches the ERD):

```sql
CREATE DATABASE skillswap CHARACTER SET utf8mb4;
```

Then create a MySQL user and put its credentials in .env. On some systems the
mysqlclient package needs build tools; on Debian or Ubuntu:
`sudo apt install python3-dev default-libmysqlclient-dev build-essential`.

Option B, SQLite (fastest way to try the project): set `DB_BACKEND=sqlite` in
.env. No other change is needed.

### Migrate, seed and run

```bash
python manage.py makemigrations core   # only needed if you change models
python manage.py migrate
python manage.py seed_demo             # programs, skills, badges, demo users
python manage.py createsuperuser       # optional, for /admin/
python manage.py runserver
```

The API is now at http://127.0.0.1:8000/api/ and the admin at
http://127.0.0.1:8000/admin/.

Demo accounts created by seed_demo (password skillswap123): ana, bert, cely.

## 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies /api to
http://127.0.0.1:8000, so no CORS setup is needed.

If you serve the frontend from a different origin in production, set
VITE_API_BASE_URL (see frontend/.env.example) and configure CORS on the
backend, for example with django-cors-headers.

Production build: `npm run build` writes static files to frontend/dist.

## 3. Verification checklist

Run the backend test suite at any time (works with either database engine):

```bash
python manage.py test
```

Smoke test by hand:

1. Log in as ana on the frontend.
2. Offers page: post an offer, post a need on the Needs page.
3. Matches page: reload, a ranked match should appear.
4. Request a swap against another user's offer; log in as that user and
   accept it. Two sessions appear.
5. Mark both sessions done. The Dashboard streak increases once per week and
   the first-swap badge is awarded.

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Error loading MySQLdb module | mysqlclient not installed, or DB_BACKEND is mysql without MySQL. Install mysqlclient or switch to sqlite. |
| 401 on every API call | Token missing. Log in again; the frontend stores it in localStorage. |
| Empty Matches page | You have no needs, or no offers from other users exist yet. |
| CSRF errors from the browsable API | Session auth needs CSRF; use the token header, or log in via /api/auth/token/. |
| Port already in use | Change the port: runserver 127.0.0.1:8001, and update the Vite proxy target. |
