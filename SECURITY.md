# SECURITY — LIGHT//WARS

## 1. Threat Model & Trust Boundaries

The browser client is **untrusted**. Any code executing on the user's phone—including WebSocket payloads, GPS coordinates, and score claims—can be inspected or forged.

### Never Trusted from Client
- Damage values, kill declarations, hit confirmation, or match scores.
- Ammunition counts, reload completion, or weapon cooldown bypasses.
- Exact GPS coordinates of other players or self-reported arbitrary speed teleports.

## 2. Server-Authoritative Combat Validation

Every multiplayer match runs inside `apps/server/src/simulation/CombatRoom.ts`:
- **Fire Rate & Ammo**: Server tracks `ammo`, `isReloading`, `reloadEndsAt`, and `lastShotAt` per player. Shots arriving faster than `weapon.fireIntervalMs * 0.9` or with `ammo <= 0` are rejected and flagged.
- **Ray & Angular Hit Validation**: Client sends its aim unit vector `(dx, dy, dz)` (validated as finite and normalized within tolerance) and optional `targetHintId`. Server checks whether the ray from the shooter's server position intersects the target's bounding sphere/capsule (accounting for player radius + bounded latency compensation `<= 0.95 rad` max cone sanity check, strictly rejecting shots against dead, spawn-shielded, or friendly TDM targets).
- **Movement Clamping**: Player `moveX`/`moveZ` deltas are clamped to `[-1, 1]` and integrated server-side at `MAX_MOVE_SPEED = 4.5 m/s` within the `22m` arena radius.
- **Rate Limiting**: REST routes use Fastify `@fastify/rate-limit`; WebSocket events enforce per-socket token-bucket limits (`input <= 45/s`, `fire <= 15/s`, `room actions <= 10/10s`).

## 3. Transport, Origin & Session Security

- **WebSocket Origin Validation**: Socket.IO's `allowRequest` hook strictly validates the HTTP `Origin` header against `ALLOWED_ORIGINS` (in production, rejects missing or untrusted origins with HTTP `403` to prevent Cross-Site WebSocket Hijacking).
- **No Tokens in Query Strings**: Authentication tokens are passed in Socket.IO `auth: { token }` during the WebSocket handshake payload, never in URL query strings (`?token=...`).
- **Session Verification**:
  - Supabase JWTs are verified server-side via Supabase Auth (`supabase.auth.getUser(token)`).
  - Guest Callsign tokens are signed with HMAC-SHA256 (`SERVER_TOKEN_SECRET`, timing-safe comparison via `crypto.timingSafeEqual`) and expire after 24 hours.
- **Input Validation**: All REST and WebSocket payloads are strictly validated with `zod` schemas (`packages/shared/src/validation.ts`) before touching room state.
- **Security Headers (`vercel.json` & Fastify)**:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy`: enables `camera=(self), geolocation=(self), gyroscope=(self), accelerometer=(self)` only for `'self'` and blocks `microphone=()`.

## 4. GPS & Nearby Privacy Architecture

- **Explicit Opt-In**: `navigator.geolocation` is never called at startup or in non-Nearby modes; it is triggered only on explicit user action inside the Nearby Matchmaking screen.
- **Coarse Geohash Truncation**: Coordinates are quantized to **geohash precision 5** (`~4.9 km x 4.9 km` cell). Raw `latitude` and `longitude` are immediately discarded and **never stored in PostgreSQL** and **never broadcast to other clients**.
- **Anti-Spoofing**:
  - Players can only query nearby rooms matching their geohash cell + 8 immediate neighbors.
  - Cell transitions are rate-limited (`max 2 cell updates per 60s`) so rapid GPS spoofing cannot scrape global rooms or gain combat advantages (GPS plays zero role in combat physics or damage).

## 5. Database Security (Supabase RLS)

- `profiles`: Readable by authenticated users (public callsign/stats only, never email); updates strictly scoped to `(select auth.uid()) = id` with both `USING` and `WITH CHECK`.
- `matches` & `match_participants`: Readable by participants or public match summaries; `INSERT`/`UPDATE` restricted exclusively to `service_role` (authoritative game server), preventing clients from forging match scores or kills directly via the Supabase REST API.
- `leaderboard_view`: Created with `WITH (security_invoker = true)` to respect underlying RLS rules.
