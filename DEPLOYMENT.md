# DEPLOYMENT — OPENWAR Production Runbook

OPENWAR uses a split three-tier production architecture:
1. **Database & Auth**: Supabase PostgreSQL + Row Level Security (`supabase/migrations/`)
2. **Persistent Multiplayer WebSocket Server**: `apps/server` deployed as a long-lived Node.js container (`apps/server/Dockerfile`) on Fly.io, Railway, or Render (never Vercel Serverless Functions)
3. **Frontend PWA**: `apps/web` deployed to Vercel (`vercel.json`) over automatic HTTPS

---

## 1. Supabase PostgreSQL Setup

1. Create a Supabase project and obtain:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY` (publishable key — safe for frontend `VITE_SUPABASE_ANON_KEY`)
   - `SUPABASE_SERVICE_ROLE_KEY` (server secret — **never expose to frontend**)
2. Apply both SQL migrations in order via `supabase db push` or the Supabase SQL Editor:
   - `supabase/migrations/202612190001_init_lightwars.sql`
   - `supabase/migrations/202612190002_operator_accounts.sql`
3. Verify RLS is enabled on `profiles`, `matches`, `match_participants`, and `operator_accounts` (`operator_accounts` revokes all access from `PUBLIC`, `anon`, and `authenticated` so only `service_role` on the game server can read/write password hashes).

---

## 2. Persistent Multiplayer Backend (`apps/server`)

Deploy from repository root using `apps/server/Dockerfile` to Fly.io, Railway, or Render (at least 1 persistent instance; attach Redis + `REDIS_URL` for horizontal scaling across multiple instances).

### Required Production Environment Variables (Server)

| Variable | Requirement | Example |
| --- | --- | --- |
| `NODE_ENV` | `production` | `production` |
| `PORT` | `1..65535` | `4000` |
| `ALLOWED_ORIGINS` | Comma-separated `https://` URLs (no `*`) | `https://openwar.vercel.app` |
| `SERVER_TOKEN_SECRET` | Random `>= 32` char secret (must not use example value) | `openssl rand -hex 32` |
| `SUPABASE_URL` | Required in production | `https://xxxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Required in production (server-only) | `sb_secret_...` |
| `REDIS_URL` | Optional for multi-instance Socket.IO adapter | `rediss://...` |

> `apps/server/src/config.ts` validates all production variables at boot and refuses to start with insecure defaults, missing `SUPABASE_*`, `http://` origins, or placeholder secrets.

---

## 3. Frontend PWA Deployment (`apps/web` on Vercel)

1. Import `https://github.com/mkcumang-sketch/OPENWAR.git` into Vercel (or deploy with `vercel.json` at repo root).
2. Set Vercel Project Environment Variables:
   - `VITE_SERVER_URL`: Public `https://` URL of your deployed persistent WebSocket backend (e.g. `https://openwar-server.fly.dev`).
   - `VITE_SUPABASE_URL` (optional if using Supabase Auth UI alongside custom password auth): your Supabase URL.
   - `VITE_SUPABASE_ANON_KEY` (optional): your Supabase publishable/anon key.
3. Deploy production build (`npm run build -w @lightwars/shared && npm run build -w @lightwars/web`).

---

## 4. Post-Deploy Verification Checklist

1. **Backend Health**: `GET https://<BACKEND_HOST>/health` returns `200 OK` with `"supabaseConfigured": true`.
2. **Auth & CORS**: On the `https://<VERCEL_DOMAIN>` frontend, register an account, test wrong password (`401`), sign in (`200`), refresh page, and inspect `/api/profile/me`.
3. **Camera & Motion (Real Mobile HTTPS)**: Open on Android Chrome & iOS Safari over `https://`, deploy to Solo Training, verify rear camera permission prompt & live video stream, and verify gyroscope aiming + touch fallback.
4. **Two-Device Multiplayer**: Create a Private Room on Device A, share the 6-character code with Device B, start match, verify shots/health/kills/medkits synchronize in real time over `wss://`.
