# SkillSwap

SkillSwap lets COT students teach one skill and learn another across programs.

This repository is a complete full-stack skeleton built from the SkillSwap Database Design (ERD). It covers profiles and skill offers, cross-program matching with AI text embeddings, ratings, swap scheduling, and streaks and achievements.

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Verify the Setup](#verify-the-setup)
- [Command Cheat Sheet](#command-cheat-sheet)
- [Troubleshooting](#troubleshooting)

## Features

- Token authentication for register, login, and profile access
- Skill offers and needs, with unique per-user constraints
- AI matching using text embeddings and cosine similarity
- Optional AI assistant: draft a listing, explain a match, plan a session
  (bring your own OpenAI-compatible API key)
- Swap requests with accept, decline, and cancel actions
- Session management with reschedule, cancel, and mark-done options
- Weekly streaks and badge achievements
- Django admin panel at `/admin` for managing all models
- Demo data with sample users and skills

## Tech Stack

| Layer         | Technology                        | Role                                                |
| ------------- | --------------------------------- | --------------------------------------------------- |
| Frontend      | React.js with Vite                | Student, instructor, and admin screens              |
| Backend       | Django with Django REST Framework | API, matching service, streak and achievement logic |
| Database      | MySQL (SQLite as fallback)        | Relational storage                                  |
| ORM           | Django ORM                        | Models and migrations                               |
| Emerging tech | AI text embeddings                | Semantic matching of skill descriptions             |

## Prerequisites

Make sure the following are installed before you begin:

- **Python 3.10+** (3.12 or newer recommended)
- **MySQL 8.0+** (optional; SQLite works as a fallback)
- **Node.js 18+** and **npm**
- **Git**

## Quick Start

### 1. Set up the database

Install MySQL, then create a database and user:

```sql
CREATE DATABASE skillswap;
CREATE USER 'skillswap_user'@'localhost' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON skillswap.* TO 'skillswap_user'@'localhost';
FLUSH PRIVILEGES;
```

> **No MySQL?** Set `DB_BACKEND=sqlite` in `backend/.env` and skip this step. The project will run on SQLite instead.

### 2. Set up the backend

From the project root, move into the backend folder:

```bash
cd backend
```

Create and activate a virtual environment:

```bash
# Windows (PowerShell)
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Windows (CMD)
python -m venv .venv
.venv\Scripts\activate

# macOS / Linux
python -m venv .venv
source .venv/bin/activate
```

Install the dependencies:

```bash
pip install django==4.2.16 djangorestframework python-dotenv pymysql numpy scikit-learn Pillow
```

> **Why PyMySQL?** This project uses PyMySQL instead of `mysqlclient` (MySQLdb) for an easier Windows setup. If you prefer `mysqlclient`, run `pip install mysqlclient` and skip the `__init__.py` change below.

Make sure `backend/__init__.py` contains these two lines:

```python
import pymysql
pymysql.install_as_MySQLdb()
```

Configure your environment variables:

```bash
cp .env.example .env    # on Windows CMD: copy .env.example .env
```

Then open `.env` and set your database credentials:

```env
DB_NAME=skillswap
DB_USER=skillswap_user
DB_PASSWORD=your_password
DB_HOST=localhost
DB_PORT=3306
DB_BACKEND=mysql
```

Run the migrations:

```bash
python manage.py migrate
```

Create an admin user (the same command works in PowerShell and CMD):

```bash
python manage.py shell -c "from django.contrib.auth.models import User; User.objects.create_superuser('admin', 'admin@email.com', 'your_password')"
```

Set `SKILLSWAP_DEMO_PASSWORD` in `backend/.env` to a strong, unique password,
then seed the demo data. The command sets that password on the demo accounts:

```bash
python manage.py seed_demo
```

Start the development server:

```bash
python manage.py runserver
```

The backend is now running at <http://localhost:8000>.

### 3. Set up the frontend

Open a **new terminal**, then:

```bash
cd frontend
npm install
npm run dev
```

The frontend is now running at <http://localhost:5173>.

## Verify the Setup

1. Open <http://localhost:5173> in your browser.
2. Log in with `ana` and the password you set as `SKILLSWAP_DEMO_PASSWORD`.
3. (Optional) Open the Django admin panel at <http://localhost:8000/admin> and sign in with your superuser credentials.

## Command Cheat Sheet

The full sequence, start to finish:

```bash
# 1. Create the MySQL database (run once)
mysql -u root -p -e "CREATE DATABASE skillswap;"
mysql -u root -p -e "CREATE USER 'skillswap_user'@'localhost' IDENTIFIED BY 'your_password';"
mysql -u root -p -e "GRANT ALL PRIVILEGES ON skillswap.* TO 'skillswap_user'@'localhost'; FLUSH PRIVILEGES;"

# 2. Create and activate a virtual environment
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1      # PowerShell (CMD: .venv\Scripts\activate)

# 3. Install dependencies
pip install django==4.2.16 djangorestframework python-dotenv pymysql numpy scikit-learn Pillow django-cors-headers

# 4. Configure the environment (then edit .env)
cp .env.example .env

# 5. Migrate, create an admin, and seed demo data
python manage.py migrate
python manage.py shell -c "from django.contrib.auth.models import User; User.objects.create_superuser('admin', 'admin@email.com', 'your_password')"
# Set SKILLSWAP_DEMO_PASSWORD in backend/.env before running:
python manage.py seed_demo

# 6. Start the backend
python manage.py runserver

# 7. In a NEW terminal, start the frontend
cd ../frontend
npm install
npm run dev
```

## Troubleshooting

### MySQL connection failed

- Check that MySQL is running: open `services.msc` (Windows) or run `sudo systemctl status mysql` (Linux).
- Verify that the credentials in `.env` match the MySQL user you created.
- If you are connecting as `root`, update `.env`:

  ```env
  DB_USER=root
  DB_PASSWORD=your_root_password
  ```

### Port already in use

- **Backend:** run on another port, e.g. `python manage.py runserver 8001`.
- **Frontend:** Vite will prompt you to use an alternative port.

### Module not found errors

Install the missing package and retry:

```bash
pip install <package_name>
```

Commonly missing packages:

| Package               | Install command                   |
| --------------------- | --------------------------------- |
| `django`              | `pip install django==4.2.16`      |
| `djangorestframework` | `pip install djangorestframework` |
| `pymysql`             | `pip install pymysql`             |
| `python-dotenv`       | `pip install python-dotenv`       |

### `NotSupportedError: MySQL 8.4 or later is required`

Your Django version is newer than the one this project pins. Install the pinned version and migrate again:

```bash
pip install django==4.2.16
python manage.py migrate
```

### PowerShell activation fails

If `.\.venv\Scripts\Activate.ps1` fails with an execution policy error, allow scripts for the current session and try again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

### Packages installed in system Python instead of the venv

If `pip` reports packages as "already satisfied" at system paths such as `AppData\Local\Python\...`, your virtual environment is not active. Recreate it:

```powershell
Remove-Item -Recurse -Force .venv
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install django==4.2.16 djangorestframework python-dotenv pymysql numpy scikit-learn  Pillow django-cors-headers
pip list
```

Confirm all packages appear in the `pip list` output before continuing.

### `ImproperlyConfigured: Error loading MySQLdb module`

Django is trying to use `mysqlclient`, but PyMySQL is installed. Make sure `backend/__init__.py` contains:

```python
import pymysql
pymysql.install_as_MySQLdb()
```
