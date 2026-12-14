# Deploying Sinop from scratch

A step-by-step guide for a brand-new Render backend and a Vercel frontend.
Only the project owner can do these steps, because they happen in your Render and Vercel accounts.

The backend (Django) goes on Render, together with a PostgreSQL database.
The frontend (React) goes on Vercel.
Do the steps in this order, because each one needs an address from the one before it.

## Before you start

- Decide which branch to deploy. Until the fixes are merged into `main`, use `fix/security-and-features`.
- Pick a new admin email and a new strong admin password (12 or more characters).
  Never reuse the admin password that was once written in this repository. It is still in the git history,
  which anyone can read on GitHub.
- Know the limits of Render's free plan:
  - The free database is deleted 30 days after it is created, unless you upgrade it within 14 days after that.
    For real users, pick a paid database plan.
  - A free web service goes to sleep after 15 minutes with no visits, so the first visit after that is slow.
  - A free web service has no Shell, so this guide never needs one.

## Step 1. Create the backend and database on Render

`render.yaml` in the repository describes both, so Render sets most things up for you.

1. In Render, click **New** > **Blueprint**.
2. Connect the `itsaymii/SINOP` repository and pick the branch you chose.
3. Render shows a web service called `sinop-api` and a database called `sinop-db`. It fills in
   `DATABASE_URL` and makes a random `DJANGO_SECRET_KEY` by itself.
4. Render asks for the values that are left. Fill them in like this:

| Name | What to put |
| --- | --- |
| `DJANGO_ADMIN_EMAIL` | Your new admin email |
| `DJANGO_ADMIN_PASSWORD` | Your new admin password (12 or more characters, hard to guess) |
| `CORS_ALLOWED_ORIGINS` | Leave it empty for now. You fill it in at step 3. |
| `FRONTEND_URL` | Leave it empty for now. You fill it in at step 3. |
| `DJANGO_EMAIL_HOST`, `DJANGO_EMAIL_HOST_USER`, `DJANGO_EMAIL_HOST_PASSWORD` | Optional. Only needed for the Forgot password email. Leave them empty if you don't have an SMTP account. |

   If Render won't accept an empty value, type the Vercel address you plan to use, such as
   `https://sinop.vercel.app`, and correct it at step 3.
5. Click **Apply** and wait until the deploy says **Live**.
6. Copy the backend's address from the top of the `sinop-api` page, for example `https://sinop-api.onrender.com`.
7. Check it: open that address plus `/api/health/` in your browser. You should see `"status": "ok"`.

What Render runs, so you know what to expect in the logs:

- **Build:** installs the packages and collects the CSS and JavaScript for the `/admin/` pages.
- **Start:** sets up the database tables, makes the table for login limits, creates or updates the
  admin account from `DJANGO_ADMIN_EMAIL` and `DJANGO_ADMIN_PASSWORD`, then starts the server.

You don't need to set `DJANGO_ALLOWED_HOSTS` or `DJANGO_CSRF_TRUSTED_ORIGINS`.
The backend reads its own Render address automatically.

## Step 2. Create the frontend on Vercel

1. In Vercel, click **Add New** > **Project** and import the `itsaymii/SINOP` repository.
2. Set **Root Directory** to `frontend`. Vercel detects Vite by itself.
3. Under **Environment Variables**, add `VITE_API_BASE` with the backend address from step 1 plus `/api`,
   for example `https://sinop-api.onrender.com/api`.
4. Under the Git settings, pick the same branch as on Render if it isn't `main`.
5. Click **Deploy**, then copy the frontend's address, for example `https://sinop.vercel.app`.

`frontend/vercel.json` already sends every page address to the app, so links such as `/dashboard`
or `/reset-password?...` work when typed or refreshed.

## Step 3. Connect the two

1. Back in Render, open `sinop-api` > **Environment**.
2. Set `CORS_ALLOWED_ORIGINS` to the Vercel address from step 2, with no slash at the end.
   If you have more than one address, separate them with commas.
3. Set `FRONTEND_URL` to the same Vercel address. Password reset emails link there.
4. Save. Render deploys again by itself.

## Step 4. Check that everything works

1. Open the Vercel address, sign up as a normal user, add an account and a transaction.
2. Delete that transaction and check that the account balance goes back to what it was.
3. Sign out, then go to `/admin/login` on the Vercel address and sign in with the admin email and password.
4. In the admin dashboard, open **Admin accounts**. Your account should show as **Superuser**.
5. Optional: open the backend address plus `/admin/`. The Django admin page should show with its normal styling.

## Step 5. Optional: the visitor address for login limits

The login and sign-up limits count attempts per visitor address. To make sure no one can fake their address:

1. Sign in to the app yourself, then open the admin dashboard's **Security Logs**.
2. Compare the address next to your login with your own public address (any "what is my IP" site shows it).
3. If they don't match, add `DJANGO_NUM_PROXIES` on Render. Render doesn't publish its number of proxies;
   one Render user found 3. Try a number, save, sign in again and compare.

## Admin accounts and forgotten passwords

- The admin from `DJANGO_ADMIN_EMAIL` is the **superuser**. In the admin dashboard, under **Admin accounts**,
  the superuser can add admins, give any admin a new password, and turn an admin account off or on.
  A new password signs that admin out of every device.
- Any admin can change their own password in the admin dashboard's **Settings**.
- Admins can't use the Forgot password email. The superuser replaces their password instead.

**If the superuser forgets their own password:** in Render, open `sinop-api` > **Environment**, change
`DJANGO_ADMIN_PASSWORD` to a new strong password and save. Render deploys again, and the start step resets
that account's password and turns it back on if it was off. No Shell is needed.

**If you move to a paid Render plan with a Shell,** you can also run these in the Shell from the `backend` folder:

```
python manage.py ensure_admin
python manage.py changepassword <admin email>
```

## What changed for users

- Login sessions end after 30 days (`DJANGO_AUTH_TOKEN_LIFETIME_DAYS` changes this).
- After 10 wrong passwords, that email is locked for 15 minutes.
- Deleting or editing a transaction now puts the account balance back correctly.
- The dark mode and two-factor switches were removed from Settings because they did nothing yet.
