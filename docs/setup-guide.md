# Setup guide

## Prerequisites

- Python 3.11 or newer
- Node.js 18 or newer
- MySQL 8 (optional: the backend can run on SQLite with no install)
- VS Code with the **Python** (ms-python.python) and **ESLint** extensions;
  the repo ships `.vscode/launch.json` and `.vscode/tasks.json` already.

## 0. Local MySQL, step by step

1. Install MySQL 8: `mysql-8.0.msi` from dev.mysql.com (Windows) or
   `brew install mysql` (macOS) or `sudo apt install mysql-server` (Ubuntu).
   Remember the root password you set during the Windows installer.
2. Make sure the server is running, then create the database and a project
   user (do not run the app as root):

   ```sql
   CREATE DATABASE skillswap CHARACTER SET utf8mb4;
   CREATE USER 'skillswap'@'localhost' IDENTIFIED BY 'choose-a-password';
   GRANT ALL PRIVILEGES ON skillswap.* TO 'skillswap'@'localhost';
   ```

3. In `backend/.env` set:

   ```
   DB_BACKEND=mysql
   DB_NAME=skillswap
   DB_USER=skillswap
   DB_PASSWORD=choose-a-password
   DB_HOST=127.0.0.1
   DB_PORT=3306
   ```

4. `pip install -r requirements.txt` installs `mysqlclient`. On Windows a
   prebuilt wheel is used automatically; on Debian/Ubuntu you may first need
   `sudo apt install python3-dev default-libmysqlclient-dev build-essential`.
5. Verify the connection: `python manage.py migrate` should create ~12 tables
   in the `skillswap` database. `python manage.py dbshell` opens MySQL directly
   if the credentials are right.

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
| DJANGO_SECRET_KEY | required | Generate a unique random value; the server will not start without it |
| DJANGO_DEBUG | false | Set true only for local development |
| DJANGO_ALLOWED_HOSTS | localhost,127.0.0.1 | Comma separated host list |
| DJANGO_CORS_ALLOWED_ORIGINS | http://localhost:5173 | Comma-separated browser origins allowed to call the API |
| DJANGO_TIME_ZONE | Asia/Manila | Your time zone |
| FRONTEND_URL | http://localhost:5173 | Frontend origin included in password reset emails |
| PASSWORD_RESET_TIMEOUT | 1800 | Reset link lifetime in seconds |
| EMAIL_BACKEND | console in DEBUG, SMTP otherwise | Local console delivery prints reset emails in the backend terminal; set Django's SMTP backend to use MailHog or a real mail server |
| EMAIL_HOST / EMAIL_PORT | 127.0.0.1 / 1025 | SMTP host and port when using the SMTP email backend (MailHog defaults) |
| EMAIL_HOST_USER / EMAIL_HOST_PASSWORD | empty | Optional SMTP credentials |
| EMAIL_USE_TLS / EMAIL_USE_SSL | false / false | Enable the corresponding SMTP transport security option when required |
| DEFAULT_FROM_EMAIL | SkillSwap <no-reply@localhost> | Sender address for reset emails |
| DB_BACKEND | mysql | `mysql` or `sqlite` |
| DB_NAME / DB_USER / DB_PASSWORD / DB_HOST / DB_PORT | skillswap / root / empty / 127.0.0.1 / 3306 | MySQL connection |
| AI_API_KEY | empty | Enables the AI module (docs/architecture.md). Empty = AI off |
| AI_BASE_URL | https://api.openai.com/v1 | Any OpenAI-compatible API root |
| AI_MODEL | gpt-4o-mini | Chat model for drafts, explanations and plans |
| AI_MAX_COMPLETION_TOKENS | 1200 | GPT-OSS completion budget, including reasoning and final output |
| AI_EMBEDDING_MODEL | empty | Embedding model; empty keeps the offline vectorizer |
| AI_TIMEOUT | 20 | Seconds per provider call |
| AI_RATE | 10/min | Per-user throttle for AI endpoints |
| AI_MOCK_FALLBACK | true | Mock assistant answers when the provider is down or filtered |
| EMBEDDING_API_URL | empty | Optional real embedding endpoint |
| EMBEDDING_DIM | 64 | Vector size for the offline vectorizer |
| RECOMMENDATION_LIMIT | 20 | Cached matches kept per user |
| SKILLSWAP_DEMO_PASSWORD | empty | Required to seed demo users; set a strong unique password |

Generate a secret key from `backend/` with:

```powershell
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Set the generated value as `DJANGO_SECRET_KEY` in `.env`. The example file
intentionally leaves it blank so an example secret cannot be used accidentally.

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

### Optional: turn on the AI features

Set `AI_API_KEY` (and `AI_MODEL` if you are not on OpenAI) in `backend/.env`,
then migrate and restart:

```bash
python manage.py migrate
```

`GET /api/ai/status/` should now report chat enabled. To also switch matching
to provider embeddings, set `AI_EMBEDDING_MODEL` (for example
`text-embedding-3-small`), restart Django, then rebuild all existing offer and
need vectors before normal use:

```bash
python manage.py reembed_skill_vectors
```

The command batches up to 50 texts per provider call by default and clears
cached recommendations after a successful rebuild. Use `--batch-size` to
choose a value from 1 to 200. It makes no database changes if the provider
fails before all batches complete. New or edited listings are not saved if a
configured embedding provider is unavailable.

For Groq, use its OpenAI-compatible base URL and an active model ID. The
backend identifies itself with a `User-Agent` header; without it, Groq's edge
may reject Python's default urllib client with HTTP 403 / error 1010. If
troubleshooting, temporarily set `AI_MOCK_FALLBACK=false` so provider errors
are returned instead of sample output, then restart Django after changing
`.env`. Restore the fallback setting when troubleshooting is complete if you
want offline sample responses during outages.

### Migrate, seed and run

```bash
python manage.py makemigrations core   # only needed if you change models
python manage.py migrate
python manage.py seed_demo             # requires SKILLSWAP_DEMO_PASSWORD in .env
python manage.py createsuperuser       # optional, for /admin/
python manage.py runserver
```

The API is now at http://127.0.0.1:8000/api/ and the admin at
http://127.0.0.1:8000/admin/.

### Password reset in local development

With `DJANGO_DEBUG=true`, the default email backend is Django's console
backend. Submit the Forgot password form at http://localhost:5173/forgot-password
and copy the reset URL printed in the backend terminal. The frontend and API
remain on localhost; no public URL, tunnel, or internet mail service is needed.
To inspect messages in a local MailHog instance instead, run MailHog locally
and set `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`,
`EMAIL_HOST=127.0.0.1`, and `EMAIL_PORT=1025` in `backend/.env`. MailHog's web
inbox is usually available at http://localhost:8025. Real inbox delivery
requires a configured SMTP provider and network access.

Demo accounts created by seed_demo (all use the password from
SKILLSWAP_DEMO_PASSWORD): students `ana`, `bert`, and `cely`; `instructor_demo`
with the Instructor role; and `admin_demo` with the Admin application role.
Re-running the command updates the password on those seeded accounts. The
Admin application role is not a Django staff or superuser account; use
`createsuperuser` separately when Django admin access is needed.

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

## 2b. Running in VS Code

1. Open the repo root (the folder containing `backend/` and `frontend/`) via
   File > Open Folder.
2. Select the interpreter: Ctrl+Shift+P > "Python: Select Interpreter" >
   `backend/.venv/bin/python` (Windows: `backend\.venv\Scripts\python.exe`).
   Create the venv first if you have not (step 1 above).
3. Two ways to run:
   - **With debugging / breakpoints**: Run > Start Debugging ("Django:
     runserver"). Breakpoints in views, serializers and services work. The
     `envFile` in `.vscode/launch.json` loads `backend/.env` for you.
   - **Plain terminals**: Terminal > Run Task > "start dev servers" starts
     Django and Vite together; or open two terminals and run the commands
     from sections 1 and 2.
4. Put `DB_BACKEND=sqlite` in `.env` when you want to run without MySQL;
   remove it when MySQL is up. Nothing else changes.
5. Debugging tips: the "Django: all tests" launch config runs the suite
   under the debugger; the Throttle / cache tests clear the cache in setUp,
   so re-run the whole suite rather than a single test after cache changes.

## 3. Verification checklist

### Frontend feedback conventions

- Put validation and request errors beside the form or section they affect;
  keep them visible until corrected or retried.
- Use short-lived toasts for routine success, such as posting an offer/need,
  saving a profile, or changing request/session state. Toasts can be dismissed
  and disappear automatically.
- Keep warnings visible in the relevant section until their condition is
  resolved. Use tooltips only for optional explanations.
- Reserve confirmation dialogs for consequential actions. Ask for typed
  confirmation for irreversible deletes; routine create and update actions
  use the primary button color, while destructive confirmations use danger.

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
| Can't connect to server on '127.0.0.1' (111/10061) | MySQL server is not running. Start it (Windows: services.msc > MySQL80; Ubuntu: sudo systemctl start mysql). |
| Access denied for user 'skillswap' | Wrong DB_USER/DB_PASSWORD in .env, or the GRANT in section 0 was not run. Test with `python manage.py dbshell`. |
| Unknown database 'skillswap' | The CREATE DATABASE in section 0 was not run, or DB_NAME is misspelled. |
| 401 on every API call | Token missing. Log in again; the frontend stores it in localStorage. |
| Empty Matches page | You have no needs, or no offers from other users exist yet. |
| CSRF errors from the browsable API | Session auth needs CSRF; use the token header, or log in via /api/auth/token/. |
| Port already in use | Change the port: runserver 127.0.0.1:8001, and update the Vite proxy target. |
