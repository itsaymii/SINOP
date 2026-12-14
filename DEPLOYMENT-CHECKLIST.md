# Deployment checklist after the security and feature fixes

These steps can only be done by the project owner in Render, Vercel and the database host.
Do them once, before or right after deploying the `fix/security-and-features` branch.

## 1. Database (do this first)

Render's disk is wiped on every deploy, so with SQLite all users and records are lost each time.

1. Create a PostgreSQL database (Render PostgreSQL, Neon or Supabase all work).
2. Copy its connection address (it starts with `postgres://` or `postgresql://`).
3. Add it on Render as `DATABASE_URL`.

The first deploy with `DATABASE_URL` starts with an empty database. Anything in the current
SQLite file is not copied over.

## 2. Render environment variables

In the Render web service, open **Environment** and set:

| Name | Value |
| --- | --- |
| `DJANGO_SECRET_KEY` | A new long random value. The backend will not start without it. |
| `DJANGO_DEBUG` | Leave it unset, or `False`. Never `True` on Render. |
| `DJANGO_ALLOWED_HOSTS` | The backend's domain, for example `sinop.onrender.com` |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | `https://` plus the backend's domain |
| `CORS_ALLOWED_ORIGINS` | The Vercel address of the frontend, for example `https://sinop-flame.vercel.app` |
| `DATABASE_URL` | From step 1 |
| `DJANGO_ADMIN_EMAIL` | The admin's email |
| `DJANGO_ADMIN_PASSWORD` | A new password of 12 or more characters. It must be different from any password that was ever written in this repository. |
| `DJANGO_NUM_PROXIES` | The number of proxies Render puts in front of the app. See the note below. |

**About `DJANGO_NUM_PROXIES`:** the login and sign-up limits count attempts per visitor address.
Without this setting, someone can fake their address and skip the limits. Render does not publish
how many proxies it uses; one Render user found 3. To check the value: deploy, log in to the app
yourself, then open the admin page's Security Logs. The address next to your login should match
your own public address (any "what is my IP" site shows it). If every login shows the same address,
or an address that isn't yours, change the number and deploy again.

For the Forgot password email, also set `DJANGO_EMAIL_HOST`, `DJANGO_EMAIL_PORT`,
`DJANGO_EMAIL_HOST_USER`, `DJANGO_EMAIL_HOST_PASSWORD`, `DJANGO_DEFAULT_FROM_EMAIL` and
`FRONTEND_URL` (the Vercel address). Without them the form says email is not set up.

## 3. Render start command

Replace the start command with:

```
python manage.py migrate && python manage.py createcachetable && python manage.py ensure_admin && gunicorn config.wsgi:application --workers 2 --bind 0.0.0.0:$PORT
```

`createcachetable` is new. The login limits are stored there, so both workers see the same count.

## 4. The old admin password

An earlier commit put the admin password in the code, and it is still in the git history, which
anyone can read on GitHub. Setting a new `DJANGO_ADMIN_PASSWORD` (step 2) and deploying changes it,
because `ensure_admin` resets the admin password on every start. After deploying, try logging in
to `/admin/login` with the old password and make sure it fails. If that old password was used
anywhere else, change it there too.

## 5. Vercel

Nothing new to set. `frontend/vercel.json` now sends every page address to the app, so links such
as `/dashboard` or `/reset-password?...` open correctly when typed or refreshed.
Keep `VITE_API_BASE=https://<backend-domain>/api`.

## 6. What changes for users

- Login sessions now end after 30 days (`DJANGO_AUTH_TOKEN_LIFETIME_DAYS` changes this).
- After 10 wrong passwords, that email is locked for 15 minutes.
- The dark mode and two-factor switches were removed from Settings because they did nothing yet.
