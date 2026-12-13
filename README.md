# Findora Spaces

Findora Spaces is a Kenyan property discovery and assisted house-finding platform. It combines public rental search, evidence-based Property Passports, fresh availability confirmation, assisted search with vetted local partners, viewings, notifications and M-Pesa payments in one application.

The first launch market is **Kehancha, Migori County**. The location model covers all 47 Kenyan counties and can expand to other towns without schema changes.

> **Demo data:** every listing, photo, verification record, review and payment in the seeded environment is fictional sample data. Nothing in the demo represents a real property or a real payment.

## Stack

| Layer | Technology |
| --- | --- |
| API | FastAPI, SQLAlchemy 2, Alembic, Pydantic |
| Data | PostgreSQL 16 + PostGIS 3.4, optional Redis 7 |
| Async work | Inline by default; optional Celery worker and beat for paid scaling |
| Frontend | Next.js 15 App Router, React 19, TypeScript, Tailwind CSS |
| Maps | MapLibre GL, with optional Google Maps via API key |
| Tests | Pytest, API smoke suite, Playwright |

The backend is a modular monolith with a versioned API under `/api/v1`. The frontend proxies `/api/v1` and `/media` to FastAPI so session cookies remain same-origin.

## Landlord location pinning

Landlords and managers can pin the exact property position with their phone instead of describing it in words. In the listing form, they stand at the exact house or gate, switch on phone location/GPS, and press **Use my exact current location**. The browser records the device coordinates and accuracy.

The captured point is stored as the private property location. The public map stays approximate unless **Map precision** is deliberately set to **Exact**. Owners and authorised staff can see the private coordinates when editing the listing; public API responses never include them.

## Map provider

The public map works out of the box with MapLibre and OpenStreetMap tiles. To use Google Maps instead, set a browser key in `frontend/.env.local` and rebuild:

```bash
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your-google-maps-javascript-api-key
```

Enable the **Maps JavaScript API** in Google Cloud, attach billing, and restrict the key to your site's HTTP referrers. Next.js inlines public environment values at build time, so a rebuild is required after changing the key. If the key is absent or the Google script cannot load, the app automatically falls back to MapLibre. No Google key is included in the repository.

## Subscriptions and listing limits

Every account with listing access has a plan. The free **Landlord Starter** plan is applied automatically and allows two active listings. **Landlord Growth** raises the limit to ten and **Partner Pro** to twenty-five. Pending, approved and suspended listings count toward the limit; archived, rejected and deleted listings do not.

Landlords and managers can review their current plan, usage and renewal date at `/dashboard/subscription`. A paid plan is activated only after the backend confirms payment. The same plan renews by extending the current period; a different plan replaces the current one. Cancelling keeps the plan active until the end of the period, after which the free plan applies automatically. A full refund of a subscription payment revokes the subscription tied to that payment.

The listing API enforces the limit when a new property is submitted, returning `listing_limit_reached` with the plan and usage details. Staff accounts are exempt. In the demo environment M-Pesa remains simulated, so no real money is charged.

## Repository layout

```
backend/            FastAPI application, models, services, tasks, migrations, seed
  app/api/v1/       HTTP routers
  app/tests/        Pytest suite
  scripts/smoke.py  End-to-end API smoke checks
frontend/           Next.js PWA
  app/              Public pages, dashboards, partner and admin consoles
  components/       UI, search, property, dashboard and admin components
  e2e/              Playwright critical journeys
docker-compose.yml  Postgres, Redis, API, worker, beat and frontend
.env.example        Development configuration template
```

## Quick start with Docker Compose

Requirements: Docker with Compose v2.

```bash
cp .env.example .env
docker compose up --build
```

The API container runs `alembic upgrade head`, seeds demo data only when the database is empty (`python -m app.seed --if-empty`), then starts Uvicorn. The frontend is built as a standalone Next.js image.

| Service | URL |
| --- | --- |
| Web app | http://localhost:3000 |
| API | http://localhost:8000 |
| API docs | http://localhost:8000/docs |
| Health | http://localhost:8000/health |

Stop the stack with `docker compose down`. Add `-v` only when you deliberately want to delete the Postgres and Redis volumes.

## Local development

### 1. Start data stores

```bash
docker compose up -d db
```

Postgres is exposed on host port **5455**. Redis is optional for local development; start it with `docker compose up -d redis` only if you set `TASK_MODE=celery` or want shared rate limits across multiple API processes.

### 2. Backend

```bash
cd backend
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp ../.env.example ../.env        # if .env does not exist yet
.venv/bin/alembic upgrade head
.venv/bin/python -m app.seed      # first run only
.venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Health check: `curl http://127.0.0.1:8000/health`.

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local        # if .env.local does not exist yet
npm run dev
```

Open http://localhost:3000. The browser uses the relative API base `/api/v1`, which Next.js rewrites to `BACKEND_URL` (default `http://127.0.0.1:8000`).

### Production build locally

```bash
cd frontend
npm run build
npm run start
```

The Docker image uses the standalone output (`node .next/standalone/server.js`). `npm run start` is convenient for local verification.

## Demo accounts

All accounts use the same password pattern shown below. Sign in with the phone number or email.

| Role | Phone | Email | Password |
| --- | --- | --- | --- |
| Super admin | `+254700000001` | `admin@findora.co.ke` | `Admin123!` |
| Landlord | `+254700000002` | `landlord@findora.co.ke` | `Landlord123!` |
| Landlord | `+254700000003` | `landlord2@findora.co.ke` | `Landlord123!` |
| Property manager | `+254700000004` | `manager@findora.co.ke` | `Manager123!` |
| Seeker | `+254700000005` | `seeker@findora.co.ke` | `Seeker123!` |
| Finding partner | `+254700000006` | `partner@findora.co.ke` | `Partner123!` |
| Data partner | `+254700000007` | `data@findora.co.ke` | `Data123!` |
| Support agent | `+254700000008` | `support@findora.co.ke` | `Support123!` |
| Verifier | `+254700000009` | `verifier@findora.co.ke` | `Verify123!` |
| Moderator | `+254700000010` | `moderator@findora.co.ke` | `Moderate123!` |
| Finance officer | `+254700000011` | `finance@findora.co.ke` | `Finance123!` |

Staff sign in to `/admin`; partners sign in to `/partner`; landlords and managers land in the listing workspace; seekers land on `/dashboard`.

## Seeding and resetting demo data

```bash
cd backend
.venv/bin/python -m app.seed           # seed only when the database is empty
.venv/bin/python -m app.seed --if-empty
.venv/bin/python -m app.seed --reset   # destructive: drops and recreates all tables
```

`--reset` is refused when `ENVIRONMENT=production`. Restart the API after a reset if it is running.

The seed creates 47 counties, Kehancha/Migori neighbourhoods and landmarks, amenities, commercial uses, 11 demo users, 23 fictional properties with media, verification evidence, enquiries, favourites, shortlists, assisted requests, partner assignments and field reports, viewings, payments, invoices, a refund, complaints, reports, support tickets, notifications and audit records. Demo media are generated illustrative WebP images, not real property photos.

## Tests

### Backend unit and integration tests

```bash
cd backend
.venv/bin/python -m pytest app/tests --tb=short -q -p no:logging
```

The test suite uses the `findora_test` database and recreates it, so the development data is not touched. Postgres must be running on port 5455.

### API smoke suite

With the API running on `127.0.0.1:8000`:

```bash
cd backend
.venv/bin/python scripts/smoke.py
```

This exercises public discovery, authentication, listings, moderation, verification, assisted search, partner operations, finance, RBAC, notifications and the admin endpoints.

### Playwright critical journeys

With the web app and API running (the config reuses an existing server at `http://127.0.0.1:3000`):

```bash
cd frontend
npx playwright install chromium   # first run only
npm run test:e2e
```

The journeys cover public discovery and the Property Passport, seeker and landlord sign-in, assisted search submission, and admin RBAC.

### Type checking and linting

```bash
cd frontend
npm run typecheck
npm run lint
```

## Payments, notifications and external providers

Development defaults are deliberately offline:

- `MPESA_MOCK=true` completes the M-Pesa payment flow without calling Daraja.
- `SMS_PROVIDER=mock`, `EMAIL_PROVIDER=mock` and `WHATSAPP_PROVIDER=mock` log messages instead of sending them.
- `OTP_DEBUG=true` exposes development OTP behaviour for testing.

To use real providers, set the corresponding credentials and callback values in `.env`. The callback endpoint is `/api/v1/payments/callback` and is protected by `MPESA_CALLBACK_SECRET`.

### Phone push notifications

The notification centre also delivers to the phone's notification system through the service worker (`frontend/public/sw.js`) and the Push API. Generate a VAPID key pair once and keep the private key secret:

```bash
cd backend
.venv/bin/python - <<'PY'
import base64
from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid02

vapid = Vapid02()
vapid.generate_keys()
public = vapid.public_key.public_bytes(
    serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
)
private = vapid.private_key.private_bytes(
    serialization.Encoding.PEM,
    serialization.PrivateFormat.TraditionalOpenSSL,
    serialization.NoEncryption(),
)
print("VAPID_PUBLIC_KEY=" + base64.urlsafe_b64encode(public).decode().rstrip("="))
print("VAPID_PRIVATE_KEY=" + base64.urlsafe_b64encode(private).decode())
PY
```

Set `PUSH_PROVIDER=webpush` and both keys in `.env`. Users then press **Enable phone notifications** in the notification centre, which asks for the device permission and stores the subscription. On iPhone, the app must be added to the Home Screen before iOS allows push. With the default `PUSH_PROVIDER=mock`, in-app notifications still work and the UI explains that phone push is not configured.

### Scaling

- Run several Uvicorn workers per API container (`WEB_CONCURRENCY`). For multiple API containers, place them behind a load balancer and publish no fixed host port (or deploy on an orchestrator); migrations run once in the `migrate` service, so replicas do not race.
- Each worker owns a SQLAlchemy pool: keep `WEB_CONCURRENCY × (DB_POOL_SIZE + DB_MAX_OVERFLOW)` below Postgres `max_connections`, leaving headroom for Celery and migrations. The production overlay defaults to a smaller per-worker pool.
- The free/single-service mode uses `TASK_MODE=inline` and `RUN_SCHEDULER=true`: one API process delivers notifications and runs maintenance. Keep the scheduler on exactly one instance.
- On a paid plan, scale Celery workers separately (`--scale worker=N`) for notification and payment work; beat must stay a single instance. Set `TASK_MODE=celery` and `RUN_SCHEDULER=false`.
- Put uploaded media on S3-compatible storage when running more than one host, and serve it through the CDN.
- Postgres is the shared state. Redis is shared state only when Celery is enabled; point `DATABASE_URL` (and `REDIS_URL` if used) at managed services with backups for real production traffic.


## Deploying to Vercel (frontend) and Render (backend)

The production split is:

| Part | Host | What runs there |
| --- | --- | --- |
| Web app | Vercel Free (Hobby) | Next.js frontend. It proxies `/api/*` and `/media/*` to the backend. |
| API | Render Web Service (Docker, free) | FastAPI/Uvicorn, `backend/Dockerfile`. Notifications and scheduled upkeep run inside this process on the free plan. |
| Background worker | Optional / paid plans | Celery for SMS, email, WhatsApp and push. Not required on the free plan. |
| Scheduler | Optional / paid plans | Exactly one Celery beat instance. Not required on the free plan. |
| Database | Render Postgres or another PostGIS host | PostgreSQL **with PostGIS**. Render's free Postgres expires after 30 days; Supabase/Neon free plans are alternatives. |
| Cache/queue | Optional | Redis is only needed for Celery and shared rate limits. The free plan uses an in-process limiter. |
| Media | S3-compatible bucket or ephemeral disk | Supabase Storage/R2 recommended. Local disk disappears when a free service restarts. |

Keep the browser on the Vercel origin: `NEXT_PUBLIC_API_BASE=/api/v1` and the Next.js rewrite in `frontend/next.config.ts` proxy to Render. Pointing the browser directly at the Render API makes session cookies cross-site, and `SameSite=Lax` cookies will not be sent.

This layout runs on free plans as-is. The API uses `TASK_MODE=inline` and `RUN_SCHEDULER=true`, so SMS/email/WhatsApp/push delivery and the daily maintenance jobs happen in the web process without Redis, a worker, or Celery beat. When the free service sleeps, work pauses and resumes on the next request or wake-up.

**Free-tier setup at a glance**

| Job | Free choice | Notes |
| --- | --- | --- |
| Frontend | Vercel Hobby | No card, custom domains supported. |
| API | Render Free web service | Sleeps after inactivity; first request is slow. |
| Database | Render Free Postgres | Expires after 30 days. Use Supabase/Neon free for longer demos. |
| Media | Supabase Storage free | 1 GB; configure the S3 keys and `CDN_BASE_URL`. |
| Queue/scheduler | None | Runs inside the API process. |

### 1. Backend on Render

1. Create a **PostgreSQL** database in the Render dashboard and copy its **internal** connection string. You do **not** need Render Key Value (Redis) for the free plan; add it later only if you switch to Celery.
2. Check PostGIS before the first deploy. The initial migration runs `CREATE EXTENSION IF NOT EXISTS postgis`; if your Postgres plan does not offer PostGIS, the migration fails. Connect with `psql` and run `CREATE EXTENSION IF NOT EXISTS postgis;`, or point `DATABASE_URL` at a PostGIS-capable provider (for example Supabase, Neon or RDS) if Render's plan does not provide it.
3. In Render, choose **New → Blueprint** and select this repository. `render.yaml` defines only the `findora-api` web service on the free plan. Alternatively create a **Web Service** manually with:
   - Runtime: Docker
   - Dockerfile Path: `backend/Dockerfile`
   - Docker Context Directory: `backend`
   - Health Check Path: `/health`
   - Region: Frankfurt (or match your Vercel function region)

   Free web services do not support pre-deploy commands, so migrations are run separately (see step 6).
4. Fill the environment variables Render asks for (the `sync: false` entries in `render.yaml`):

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Postgres internal URL. Plain `postgresql://` is accepted and converted to psycopg automatically. |
   | `FRONTEND_URL` | The canonical Vercel URL, e.g. `https://findora.vercel.app` (or your domain). |
   | `CORS_ORIGINS` | The same Vercel origin(s), comma-separated. Must not contain localhost. |
   | `TRUSTED_HOSTS` | Optional comma-separated API hostnames. Leave blank to disable the Host check. |
   | `MPESA_CALLBACK_SECRET` | A long random value; M-Pesa callbacks must send it. |
   | `MPESA_CALLBACK_URL` | `https://<api-host>/api/v1/payments/callback`. |
   | `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Generated once (see “Phone push notifications”). Required for phone push. |
   | `SECRET_KEY` | Generated by the Blueprint, or a long random value. |
   | `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `CDN_BASE_URL` | Optional but strongly recommended on free: point uploads at a free S3-compatible bucket. Without these, uploads are ephemeral. |
   | `TASK_MODE` | `inline` for the free plan. |
   | `RUN_SCHEDULER` | `true` for the free plan (single web instance). |

   Add the real provider credentials for SMS, email, WhatsApp, M-Pesa, S3 and Google sign-in when you have them. The API refuses to start in production with debug OTPs, mock M-Pesa, insecure cookies, a weak secret, localhost CORS or auto table creation.
5. Media storage: free web services have an ephemeral filesystem and cannot attach a Render Disk, so uploaded media disappears on every restart or deploy unless you configure object storage. The API now uploads to S3 when `S3_BUCKET` is set. A free Supabase Storage bucket (1 GB) works well: create a public bucket, create S3 access keys, set `S3_ENDPOINT_URL=https://<project>.supabase.co/storage/v1/s3`, `S3_REGION` to the project region, and `CDN_BASE_URL=https://<project>.supabase.co/storage/v1/object/public/<bucket>`. Cloudflare R2 also works. On a paid Render plan you can attach a **Render Disk** at `/app/uploads` instead (disks are per-instance, so S3 is still better with multiple API instances).
6. Deploy, then apply the migrations. Render Free Tier has no pre-deploy command, so either:
   - From your machine, before or after the first deploy, point Alembic at the database's **external** URL:

     ```bash
     cd backend
     DATABASE_URL='postgresql://user:password@host:5432/findora' .venv/bin/alembic upgrade head
     ```

     The app normalizes the plain `postgresql://` URL to psycopg automatically.
   - Or, if your Render plan includes the **Shell**, open it for the running service and run `alembic upgrade head`, then restart the service.

   If the very first deploy fails to boot because the schema does not exist yet, run the migration from your machine against the external database URL and redeploy. Once it is up, open `https://<api-host>/health` and confirm `"status": "ok"`, `"database": true`, `"task_mode": "inline"` and `"scheduler": true`. With no `REDIS_URL`, `"redis"` is `null` and that is expected. The free web service sleeps after inactivity, so the first request after a quiet period is slow.
7. Create the first administrator. Production does not seed demo accounts, and the free plan may not include a Shell, so run the script from your machine against the database's external URL:

   ```bash
   cd backend
   DATABASE_URL='postgresql://...' .venv/bin/python -m scripts.create_admin \
     --phone +254700000001 --name "Platform admin"
   ```

   It prompts for the password, creates the account if needed and assigns `super_admin`. Running it again on the same phone promotes that account instead of duplicating it. If your Render plan includes the **Shell**, the same `python -m scripts.create_admin ...` command works there.
8. That is it for the free plan. `TASK_MODE=inline` sends notifications in the request and `RUN_SCHEDULER=true` runs availability expiry, featured-listing expiry, notification retries and session cleanup inside the web process. No worker, beat service or Redis is required.

   Free-tier limitation: public phone registration needs a real SMS provider to deliver the verification code. Without one, sign in with the administrator created in step 7, or configure Google sign-in. Never turn on `OTP_DEBUG` in production.

#### Deferred / TODO when upgrading from Render Free Tier

The free plan deliberately keeps only the web service and runs background work inline. When you move to a paid plan and expect real traffic, add Redis and these two services so requests stay fast and scheduled work is isolated from the API:

```yaml
  - type: worker
    name: findora-worker
    runtime: docker
    plan: starter
    region: frankfurt
    dockerfilePath: ./backend/Dockerfile
    dockerContext: ./backend
    dockerCommand: sh -c "celery -A app.workers.celery_app worker --loglevel=info --concurrency ${WORKER_CONCURRENCY:-2}"
    envVars:
      - fromGroup: findora-shared

  - type: worker
    name: findora-beat
    runtime: docker
    plan: starter
    region: frankfurt
    dockerfilePath: ./backend/Dockerfile
    dockerContext: ./backend
    dockerCommand: celery -A app.workers.celery_app beat --loglevel=info
    envVars:
      - fromGroup: findora-shared
```

What they restore:
- `findora-worker` delivers queued SMS, email, WhatsApp and web-push notifications, and processes other Celery tasks off the request path.
- `findora-beat` schedules availability reminders and expiry, featured-listing expiry, notification retries and session cleanup. Keep exactly **one** beat instance.

To switch over:
1. Create a Render **Key Value** instance and set `REDIS_URL` on the shared environment group.
2. Set `TASK_MODE=celery` and `RUN_SCHEDULER=false` (otherwise the API scheduler and beat would duplicate work). The API refuses to boot in production with this mismatch.
3. Re-add the two worker services above, plus `WORKER_CONCURRENCY` if you want a value other than 2.
4. Upgrade the Postgres plan at the same time: free databases have limited storage and expire, and free web services sleep after inactivity.

### 2. Frontend on Vercel

1. Import the repository in Vercel and set **Root Directory** to `frontend`. The framework is detected as Next.js; keep the default build command.
2. Set these environment variables for Production (and Preview if you use preview deployments):

   | Variable | Value |
   | --- | --- |
   | `BACKEND_URL` | `https://<api-host>` (no trailing slash). |
   | `NEXT_PUBLIC_API_BASE` | `/api/v1` |
   | `NEXT_PUBLIC_SITE_URL` | The final public site URL, e.g. `https://findora.vercel.app`. |
   | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Optional; replaces MapLibre with Google Maps. |
   | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional; must match the backend `GOOGLE_CLIENT_ID`. |

   `BACKEND_URL` is read when Next.js builds the `/api` rewrite, and `NEXT_PUBLIC_*` values are inlined into the build. After changing any of them, redeploy the frontend.
3. Set the Vercel **Function Region** to the region closest to the Render service (for example Frankfurt/`fra1`) so API calls do not cross an ocean.
4. Deploy, open the site, and check that browsing, sign-in, listing search and the notification centre load.
5. When you attach the final custom domain, update `NEXT_PUBLIC_SITE_URL` on Vercel and `FRONTEND_URL`/`CORS_ORIGINS` on Render, then redeploy both.

### 3. Manual checklist before going live

- [ ] PostGIS exists in the production database and `alembic upgrade head` completed.
- [ ] `SECRET_KEY` is unique and random; `.env` files are not committed.
- [ ] Both hosts use HTTPS and `COOKIE_SECURE=true`.
- [ ] `FRONTEND_URL` and `CORS_ORIGINS` use the final domain (no localhost).
- [ ] The first `super_admin` exists (`scripts/create_admin.py`).
- [ ] VAPID keys are set, `PUSH_PROVIDER=webpush`, and a test push reaches a phone. Without this, phone notifications stay off (in-app notifications still work).
- [ ] M-Pesa production credentials, callback URL and callback secret are set.
- [ ] SMS, email and WhatsApp providers are configured (otherwise messages are only logged).
- [ ] Uploads are on S3-compatible storage or a backed-up disk, and a test photo uploads and displays.
- [ ] Google sign-in client IDs match on both sides, or are left empty.
- [ ] Database backups are enabled and a restore has been tested; Redis persistence is enabled only if you use Celery.
- [ ] Free tier is only for evaluation: the web service sleeps, the Render database expires, and local media is ephemeral. The API still runs notifications and scheduled upkeep inline. Configure S3 storage, and upgrade to a paid plan with worker/beat before real traffic.
- [ ] Logs and uptime alerts are configured for `/health`.
- [ ] Post-deploy smoke: register/login, browse, filter, open a listing, submit an assisted request, enable notifications, upload media.
- [ ] `pytest`, `npm run typecheck` and `npm run build` pass in CI before promoting.

### 4. Running both apps locally

```bash
# terminal 1: Postgres (Redis is optional in inline mode)
docker compose up -d db

# terminal 2: API on :8000
cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000

# terminal 3: web app on :3000
cd frontend && npm run dev
```

## Configuration notes

- **Sessions:** cookie-based sessions with Argon2id password hashing and double-submit CSRF (`findora_csrf` cookie plus `X-CSRF-Token` header). Set `COOKIE_SECURE=true` behind HTTPS in production.
- **Uploads:** local filesystem under `backend/uploads` by default. When `S3_BUCKET` is set, images (resized WebP plus thumbnail) and videos are uploaded to the S3-compatible bucket; set `CDN_BASE_URL` to the public bucket/object URL. Supabase Storage and Cloudflare R2 both provide a free S3-compatible tier. Deleting a media record removes the original and thumbnail objects.
- **Freshness:** public listings must be approved, genuinely available and confirmed within `DEFAULT_FRESHNESS_DAYS` (default 14). Changing a setting never bypasses moderation or verification.
- **Background work:** `TASK_MODE=inline` (the default) delivers notifications in the API process and `RUN_SCHEDULER=true` runs the maintenance jobs there; this is the free-tier setup. `TASK_MODE=celery` queues delivery to the worker and expects Celery beat to run the schedule. Do not enable both the in-process scheduler and beat. A production deployment refuses to start with `TASK_MODE=celery` but no `REDIS_URL`, or with `RUN_SCHEDULER=true` alongside Celery.
- **Locations:** all counties are seeded; add towns and neighbourhoods through the data model without changing the API contract.
- **Migrations:** the Alembic migration is the source of schema. Run `alembic upgrade head` before starting a new API version.

## Self-hosted Docker checklist

For Vercel + Render, use the deployment section above. This checklist covers the Docker Compose route.

The API refuses to start when `ENVIRONMENT=production` and any of these are still development-grade: `DEBUG`, `COOKIE_SECURE`, `OTP_DEBUG`, `MPESA_MOCK`, `AUTO_CREATE_TABLES`, a weak/placeholder `SECRET_KEY`, or localhost CORS origins.

1. Replace `SECRET_KEY` with a long random value.
2. Set `PUBLIC_SITE_URL`, `TRUSTED_HOSTS` and the real provider credentials in `.env`.
3. Configure a managed PostGIS database and set `DATABASE_URL`. Redis is optional unless you use Celery; for the single-service mode leave `TASK_MODE=inline` and `RUN_SCHEDULER=true`.
4. Set real M-Pesa, SMS, email and WhatsApp credentials, plus `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` if Google Maps should replace MapLibre, and `GOOGLE_CLIENT_ID`/`NEXT_PUBLIC_GOOGLE_CLIENT_ID` for Google sign-in.
5. Use S3-compatible storage or a persistent volume for uploads and back it up.
6. Deploy with the production overlay, which disables demo seeding, debug OTPs, mock payments, auto table creation and insecure cookies, and runs multiple API workers:

   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
   ```

7. Terminate TLS at a reverse proxy and keep `/api/` same-origin through the Next.js rewrite.
8. Back up Postgres and verify restore procedures before launch.
9. Run `pytest`, the smoke suite and the Playwright journeys against staging. GitHub Actions runs the backend suite and frontend typecheck on every push and pull request.

## Safety and data honesty

Findora does not invent property data, verification outcomes, availability, matches or payment success. Public search only returns approved listings whose availability has been freshly confirmed. Verification evidence is shown as recorded, with its limits. Assisted matches are only shared when a real partner or staff member has recorded them.

Verification reduces risk but does not guarantee a property. Always inspect a property and never send money before viewing and confirming ownership.
