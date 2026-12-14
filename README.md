# Sinop Personal Finance App

Sinop is a personal finance web app with a React frontend and a Django REST backend. The current foundation includes account registration and login, a user dashboard, transaction management, categories, budgets, savings goals, bill reminders, notifications, and user settings.

New accounts start with an empty finance workspace. Users manually create their own accounts, categories, and transactions instead of receiving demo finance records.

## Tech Stack

- Frontend
  - React 19
  - Vite 8
  - React Router v7
  - Tailwind CSS 4
  - `lucide-react` for icon components
- Backend
  - Django 6.0.11
  - Django REST Framework
  - DRF Token Authentication (`rest_framework.authtoken`)
  - `django-cors-headers` for frontend/backend local development
- Database
  - SQLite for local development
  - PostgreSQL in production through `DATABASE_URL`

## Project structure

- `frontend/src/components/` - shared layout and auth modal
- `frontend/src/pages/` - home, dashboard, transactions, settings, marketing pages
- `frontend/src/lib/` - auth and finance API clients
- `backend/api/models.py` - finance domain schema
- `backend/api/views.py` - auth endpoints, dashboard summary, and REST resource viewsets
- `backend/api/services.py` - profile/settings bootstrap and default finance data provisioning

## Finance schema

The backend currently models these core entities:

- `UserProfile`
- `UserSettings`
- `FinancialAccount`
- `Category`
- `Transaction`
- `RecurringTransaction`
- `Budget`
- `IncomeSource`
- `BillReminder`
- `SavingsGoal`
- `Notification`
- `DashboardWidget`

## API overview

Auth endpoints:

- `POST /api/auth/register/`
- `POST /api/auth/login/`
- `GET /api/auth/me/`
- `PATCH /api/auth/me/`
- `POST /api/auth/logout/`

Dashboard and settings:

- `GET /api/health/`
- `GET /api/dashboard/`
- `GET /api/settings/`
- `PATCH /api/settings/`

REST resources:

- `/api/accounts/`
- `/api/categories/`
- `/api/transactions/`
- `/api/budgets/`
- `/api/income-sources/`
- `/api/bills/`
- `/api/goals/`
- `/api/notifications/`
- `/api/recurring-transactions/`
- `/api/dashboard-widgets/`

All finance resource endpoints are token-protected and scoped to the authenticated user.

## Local run instructions

Run these from the project folder, with your virtual environment (`.venv`) active.

### 1. Turn on debug mode for this terminal

Debug mode is off by default. Without it, the backend needs a real `DJANGO_SECRET_KEY` and refuses to start.
On your own computer, turn debug mode on in every new terminal before running the backend.

PowerShell:

```powershell
$env:DJANGO_DEBUG = "True"
```

Command Prompt (cmd):

```bat
set DJANGO_DEBUG=True
```

Never set `DJANGO_DEBUG=True` on Render.

### 2. Set up the database

```powershell
cd backend
python manage.py migrate
```

`migrate` creates every table, including `sinop_cache`, where the login limits are kept.
If login ever fails with `no such table: sinop_cache`, run `python manage.py migrate` again.
On an older copy of the database you can also run `python manage.py createcachetable`; it is safe to run more than once.

### 3. Create the admin account

The admin account is never created automatically and no admin password is stored in the code.
Set `DJANGO_ADMIN_EMAIL` and `DJANGO_ADMIN_PASSWORD` in the same terminal, then run `ensure_admin`.

PowerShell:

```powershell
$env:DJANGO_ADMIN_EMAIL = "you@example.com"
$env:DJANGO_ADMIN_PASSWORD = "a-long-private-password"
python manage.py ensure_admin
```

Command Prompt (cmd):

```bat
set DJANGO_ADMIN_EMAIL=you@example.com
set DJANGO_ADMIN_PASSWORD=a-long-private-password
python manage.py ensure_admin
```

This account is the superuser. Running `ensure_admin` again resets its password to the current
`DJANGO_ADMIN_PASSWORD` and turns it back on if it was turned off.

### 4. Start the backend

```powershell
python manage.py runserver
```

### 5. Start the frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

## Validation commands

Backend tests:

```powershell
Set-Location backend
& "c:/Users/Aimee/OneDrive/ドキュメント/Sinop/.venv/Scripts/python.exe" manage.py test
```

Frontend production build:

```powershell
Set-Location frontend
npm run build
```

## Local URLs

- Frontend: `http://localhost:5173`
- Backend: `http://127.0.0.1:8000`

The Vite dev server proxies `/api` to the Django backend, so the frontend uses relative API requests such as `fetch('/api/dashboard/')`.

## Deployment

Sinop is designed as a static frontend on Vercel and a Django backend on Render. The frontend uses `VITE_API_BASE` to connect to the backend in production.

### Frontend deployment on Vercel

1. Push the repo to GitHub.
2. Create a Vercel project and connect the repo.
3. Configure the project settings:
   - Root directory: `frontend`
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Output directory: `dist`
4. Set environment variables in Vercel:
   - `VITE_API_BASE=https://<your-backend-domain>/api`
5. Deploy.

### Backend deployment on Render

The step-by-step guide is in [DEPLOYMENT-CHECKLIST.md](DEPLOYMENT-CHECKLIST.md).
In short, `render.yaml` describes the backend and its PostgreSQL database, so in Render you pick
**New** > **Blueprint**, choose this repository, and fill in the values Render asks for.

What the Blueprint sets up:

- Root directory: `backend`
- Build command: `pip install -r requirements.txt && python manage.py collectstatic --noinput`
- Start command: `python manage.py migrate && python manage.py createcachetable && python manage.py ensure_admin && gunicorn config.wsgi:application --workers 2 --bind 0.0.0.0:$PORT`
- Python version: 3.13, from `.python-version` in the project folder
- `DATABASE_URL` from the new database, and a random `DJANGO_SECRET_KEY`

You still fill in `DJANGO_ADMIN_EMAIL`, `DJANGO_ADMIN_PASSWORD`, `CORS_ALLOWED_ORIGINS` and `FRONTEND_URL`,
and optionally the email settings for Forgot password emails. Render's own address is trusted automatically,
so `DJANGO_ALLOWED_HOSTS` and `DJANGO_CSRF_TRUSTED_ORIGINS` are only needed for a custom domain.

### Required files

- `render.yaml`
- `.python-version`
- `backend/requirements.txt`
- `frontend/vercel.json`
- `frontend/.env.example`

### Environment variable notes

- `VITE_API_BASE` should point to the backend API root, for example `https://sinop-api.onrender.com/api`.
- `DJANGO_ALLOWED_HOSTS` can be a comma-separated list of hostnames.
- `DJANGO_ADMIN_EMAIL` and `DJANGO_ADMIN_PASSWORD` set up the superuser through `python manage.py ensure_admin`. Without them, no admin account is created.
- `CORS_ALLOWED_ORIGINS` can be a comma-separated list of allowed frontend origins.
- `DATABASE_URL` is a PostgreSQL address. Without it the backend uses SQLite, and Render deletes that file on every deploy.

### Production setup summary

- Build the frontend in `frontend` with `npm run build`.
- Serve the backend from `backend` with Gunicorn.
- Use Vercel for the frontend static site and Render for the Django API.
