# SkillSwap

SkillSwap lets COT students teach one skill and learn another across programs.
This repository is a complete full stack skeleton built from the SkillSwap
Database Design (ERD): profiles and skill offers, cross-program matching with
AI text embeddings, ratings, swap scheduling, and streaks and achievements.

## Stack

| Layer         | Technology                        | Role                                                |
| ------------- | --------------------------------- | --------------------------------------------------- |
| Frontend      | React.js with Vite                | Student, instructor and admin screens               |
| Backend       | Django with Django REST Framework | API, matching service, streak and achievement logic |
| Database      | MySQL                             | Relational storage, or SQLite as fallback           |
| ORM           | Django ORM                        | Models and migrations                               |
| Emerging tech | AI text embeddings                | Semantic matching of skill descriptions             |

## Prerequisites

Ensure these are installed on your system before proceeding:

- **Python 3.10+** (3.15 recommended)
- **MySQL 8.4+** (or SQLite as fallback)
- **Node.js 18+** and **npm**
- **Git**

## Quick Start

### 1. Set Up the Database

Install MySQL (or use SQLite, see the note below). Create a database and user:

```sql
CREATE DATABASE skillswap;
CREATE USER 'skillswap_user'@'localhost' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON skillswap.* TO 'skillswap_user'@'localhost';
FLUSH PRIVILEGES;
No MySQL? Set DB_BACKEND=sqlite in backend/.env and skip this step. The project runs on SQLite instead.

2. Set Up the Backend
Open a terminal and navigate to the backend folder:

bash

Copy
cd backend
Create and activate a virtual environment:

bash

Copy
# Windows (PowerShell):
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Windows (CMD):
python -m venv .venv
.venv\Scripts\activate

# macOS/Linux:
python -m venv .venv
source .venv/bin/activate
Install all required packages:

bash

Copy
pip install django==4.2.16 djangorestframework python-dotenv pymysql numpy scikit-learn Pillow
Note: This project uses PyMySQL instead of mysqlclient (MySQLdb) for easier Windows setup. If you prefer mysqlclient, install it with pip install mysqlclient and skip the PyMySQL step below.

Ensure backend/__init__.py has these two lines:

python

Copy
import pymysql
pymysql.install_as_MySQLdb()
Configure environment variables:

bash

Copy
# Copy the example file
cp .env.example .env
Open .env and set your database credentials:

DB_NAME=skillswap
DB_USER=skillswap_user
DB_PASSWORD=your_password
DB_HOST=localhost
DB_PORT=3306
DB_BACKEND=mysql
Run database migrations:

bash

Copy
python manage.py migrate
Create an admin user:

bash

Copy
# PowerShell:
python manage.py shell -c "from django.contrib.auth.models import User; User.objects.create_superuser('admin', 'admin@email.com', 'your_password')"

# CMD:
python manage.py shell -c "from django.contrib.auth.models import User; User.objects.create_superuser('admin', 'admin@email.com', 'your_password')"
Seed demo data (creates the demo account ana / skillswap123):

bash

Copy
python manage.py seed_demo
Start the development server:

bash

Copy
python manage.py runserver
The backend is now running at http://localhost:8000.

3. Set Up the Frontend
Open a new terminal and navigate to the frontend folder:

bash

Copy
cd frontend
npm install
npm run dev
The frontend is now running at http://localhost:5173.

4. Verify Everything Works
Open your browser and go to http://localhost:5173
Log in with ana / skillswap123
You can also access the Django admin panel at http://localhost:8000/admin using your superuser credentials
Troubleshooting
MySQL connection failed
Check that MySQL is running: Open services.msc (Windows) or sudo systemctl status mysql (Linux/macOS)
Verify your .env credentials match what you set when creating the MySQL user
If using root as the database user, update .env:
DB_USER=root
DB_PASSWORD=your_root_password
Port already in use
Backend: Change the port with python manage.py runserver 8001
Frontend: Vite will prompt you to use an alternative port
Module not found errors
Install the missing package and retry:

bash

Copy
pip install <package_name>
Common missing packages:

Package	Install Command
django	pip install django==4.2.16
djangorestframework	pip install djangorestframework
pymysql	pip install pymysql
python-dotenv	pip install python-dotenv
Django requires MySQL 8.4+ but you have 8.0
If you see NotSupportedError: MySQL 8.4 or later is required, downgrade Django:

bash

Copy
pip install django==4.2.16
Then run python manage.py migrate again.

PowerShell activation issues
If .\.venv\Scripts\Activate.ps1 fails with an execution policy error:

powershell

Copy
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
Then activate again:

powershell

Copy
.\.venv\Scripts\Activate.ps1
Virtual environment is empty (packages installed in system Python)
If packages show as "already satisfied" at system paths like AppData\Local\Python\..., your venv is not active. Delete and recreate it:

powershell

Copy
Remove-Item -Recurse -Force .venv
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install django==4.2.16 djangorestframework python-dotenv pymysql numpy scikit-learn Pillow
pip list
Verify all packages appear in pip list output before continuing.

ImproperlyConfigured: Error loading MySQLdb module
Django is trying to use mysqlclient but PyMySQL is installed. Make sure backend/__init__.py contains:

python

Copy
import pymysql
pymysql.install_as_MySQLdb()
Commands Summary
Here is the complete sequence of commands from start to finish:

bash

Copy
# 1. Create MySQL database (run once)
mysql -u root -p -e "CREATE DATABASE skillswap;"
mysql -u root -p -e "CREATE USER 'skillswap_user'@'localhost' IDENTIFIED BY 'your_password';"
mysql -u root -p -e "GRANT ALL PRIVILEGES ON skillswap.* TO 'skillswap_user'@'localhost'; FLUSH PRIVILEGES;"

# 2. Navigate to backend
cd backend

# 3. Create and activate virtual environment
python -m venv .venv
# PowerShell:
.\.venv\Scripts\Activate.ps1
# CMD:
.venv\Scripts\activate

# 4. Install dependencies
pip install django==4.2.16 djangorestframework python-dotenv pymysql numpy scikit-learn Pillow

# 5. Configure environment (edit .env file manually)
cp .env.example .env

# 6. Run migrations
python manage.py migrate

# 7. Create superuser
python manage.py shell -c "from django.contrib.auth.models import User; User.objects.create_superuser('admin', 'admin@email.com', 'your_password')"

# 8. Seed demo data
python manage.py seed_demo

# 9. Start backend server
python manage.py runserver

# 10. In a NEW terminal, start frontend
cd ../frontend
npm install
npm run dev
What You Get
After completing all steps:

Token authentication for register, login, and profile access
Skill offers and needs with unique per-user constraints
AI matching using embeddings and cosine similarity
Swap requests with accept, decline, and cancel actions
Session management with reschedule, cancel, and mark-done options
Weekly streaks and badge achievements
Django admin panel at /admin for managing all models
Demo data loaded with sample users and skills
```
