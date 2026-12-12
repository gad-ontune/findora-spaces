# Findora Spaces

Findora Spaces is a Kenyan property discovery and assisted house-finding platform. It combines public rental search, evidence-based Property Passports, fresh availability confirmation, assisted search with vetted local partners, viewings, notifications and M-Pesa payments in one application.

The first launch market is **Kehancha, Migori County**. The location model covers all 47 Kenyan counties and can expand to other towns without schema changes.

> **Demo data:** every listing, photo, verification record, review and payment in the seeded environment is fictional sample data. Nothing in the demo represents a real property or a real payment.

## Stack

| Layer | Technology |
| --- | --- |
| API | FastAPI, SQLAlchemy 2, Alembic, Pydantic |
| Data | PostgreSQL 16 + PostGIS 3.4, Redis 7 |
| Async work | Celery worker and beat |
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
docker compose up -d db redis
```

Postgres is exposed on host port **5455** and Redis on **6380**.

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
- Scale Celery workers separately (`--scale worker=N`) for media, notification and payment callbacks; beat must stay a single instance.
- Put uploaded media on S3-compatible storage when running more than one host, and serve it through the CDN.
- Redis and Postgres are the shared state; point `DATABASE_URL` and `REDIS_URL` at managed services with backups for real production traffic.


## Deploying to Vercel (frontend) and Render (backend)

The production split is:

| Part | Host | What runs there |
| --- | --- | --- |
| Web app | Vercel | Next.js frontend. It proxies `/api/*` and `/media/*` to the backend. |
| API | Render Web Service (Docker) | FastAPI/Uvicorn, `backend/Dockerfile`. |
| Background worker | Deferred on Render Free Tier | Celery: notifications, payment callbacks, media work. Re-add when upgrading (see below). |
| Scheduler | Deferred on Render Free Tier | Exactly one Celery beat instance. Re-add when upgrading (see below). |
| Database | Render Postgres or another PostGIS host | PostgreSQL **with PostGIS**. |
| Cache/queue | Render Key Value | Redis for Celery and rate limiting. |

Keep the browser on the Vercel origin: `NEXT_PUBLIC_API_BASE=/api/v1` and the Next.js rewrite in `frontend/next.config.ts` proxy to Render. Pointing the browser directly at the Render API makes session cookies cross-site, and `SameSite=Lax` cookies will not be sent.

### 1. Backend on Render

1. Create a **PostgreSQL** database and a **Key Value** (Redis) instance in the Render dashboard. Copy their **internal** connection strings.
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
   | `REDIS_URL` | Key Value internal URL, e.g. `redis://red-...:6379`. |
   | `FRONTEND_URL` | The canonical Vercel URL, e.g. `https://findora.vercel.app` (or your domain). |
   | `CORS_ORIGINS` | The same Vercel origin(s), comma-separated. Must not contain localhost. |
   | `TRUSTED_HOSTS` | Optional comma-separated API hostnames. Leave blank to disable the Host check. |
   | `MPESA_CALLBACK_SECRET` | A long random value; M-Pesa callbacks must send it. |
   | `MPESA_CALLBACK_URL` | `https://<api-host>/api/v1/payments/callback`. |
   | `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Generated once (see “Phone push notifications”). Required for phone push. |
   | `SECRET_KEY` | Generated by the Blueprint, or a long random value. |

   Add the real provider credentials for SMS, email, WhatsApp, M-Pesa, S3 and Google sign-in when you have them. The API refuses to start in production with debug OTPs, mock M-Pesa, insecure cookies, a weak secret, localhost CORS or auto table creation.
5. Media storage: free web services have an ephemeral filesystem and cannot attach a Render Disk, so uploaded media disappears on every restart or deploy. Configure the S3-compatible storage settings and `CDN_BASE_URL`, or accept that media is temporary while evaluating the free tier. On a paid plan you can also attach a **Render Disk** at `/app/uploads` (disks are per-instance, so S3 is still better with multiple API instances).
6. Deploy, then apply the migrations. Render Free Tier has no pre-deploy command, so either:
   - From your machine, before or after the first deploy, point Alembic at the database's **external** URL:

     ```bash
     cd backend
     DATABASE_URL='postgresql://...render.com/findora' .venv/bin/alembic upgrade head
     ```

     The app normalizes the plain `postgresql://` URL to psycopg automatically.
   - Or open the Render **Shell** for the running service and run `alembic upgrade head`, then restart the service.

   If the very first deploy fails to boot because the schema does not exist yet, run the migration from your machine against the external database URL and redeploy. Once it is up, open `https://<api-host>/health` and confirm `"status": "ok"`, `"database": true`, `"redis": true`. The free web service sleeps after inactivity, so the first request after a quiet period is slow.
7. Create the first administrator from the Render **Shell** (production does not seed demo accounts):

   ```bash
   python -m scripts.create_admin --phone +254700000001 --name "Platform admin"
   ```

   It prompts for the password, creates the account if needed and assigns `super_admin`. Running it again on the same phone promotes that account instead of duplicating it.
8. Remember that the free tier has no Celery worker or scheduler, so queued SMS/email/push deliveries, availability reminders, expiry jobs and notification retries wait until you upgrade. See the note below.

#### Deferred / TODO when upgrading from Render Free Tier

Render's free tier does not support background workers, so `render.yaml` deliberately contains only the web service. Everything in the app still works synchronously, but async delivery and scheduled maintenance are paused. Re-add these two services (paid plan required) when you upgrade:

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
- `findora-worker` delivers queued SMS, email, WhatsApp and web-push notifications, and processes other Celery tasks.
- `findora-beat` schedules availability reminders and expiry, featured-listing expiry, notification retries and session cleanup. Keep exactly **one** beat instance.

Also upgrade the Postgres and Key Value plans at the same time: free databases have limited storage and expire, and free web services sleep after inactivity.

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
- [ ] Database backups and Redis persistence are enabled and a restore has been tested.
- [ ] Free tier is only for evaluation: the web service sleeps, the database expires, media is ephemeral and no worker/beat runs. Upgrade to a paid plan (and re-add the worker and beat services) before real traffic.
- [ ] Logs and uptime alerts are configured for `/health`.
- [ ] Post-deploy smoke: register/login, browse, filter, open a listing, submit an assisted request, enable notifications, upload media.
- [ ] `pytest`, `npm run typecheck` and `npm run build` pass in CI before promoting.

### 4. Running both apps locally

```bash
# terminals 1 and 2: Postgres + Redis
docker compose up -d db redis

# terminal 3: API on :8000
cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000

# terminal 4: web app on :3000
cd frontend && npm run dev
```

## Configuration notes

- **Sessions:** cookie-based sessions with Argon2id password hashing and double-submit CSRF (`findora_csrf` cookie plus `X-CSRF-Token` header). Set `COOKIE_SECURE=true` behind HTTPS in production.
- **Uploads:** local filesystem under `backend/uploads` in development. Set the S3 settings and `CDN_BASE_URL` for object storage.
- **Freshness:** public listings must be approved, genuinely available and confirmed within `DEFAULT_FRESHNESS_DAYS` (default 14). Changing a setting never bypasses moderation or verification.
- **Locations:** all counties are seeded; add towns and neighbourhoods through the data model without changing the API contract.
- **Migrations:** the Alembic migration is the source of schema. Run `alembic upgrade head` before starting a new API version.

## Self-hosted Docker checklist

For Vercel + Render, use the deployment section above. This checklist covers the Docker Compose route.

The API refuses to start when `ENVIRONMENT=production` and any of these are still development-grade: `DEBUG`, `COOKIE_SECURE`, `OTP_DEBUG`, `MPESA_MOCK`, `AUTO_CREATE_TABLES`, a weak/placeholder `SECRET_KEY`, or localhost CORS origins.

1. Replace `SECRET_KEY` with a long random value.
2. Set `PUBLIC_SITE_URL`, `TRUSTED_HOSTS` and the real provider credentials in `.env`.
3. Configure a managed PostGIS database and Redis, and set `DATABASE_URL` and `REDIS_URL`.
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
