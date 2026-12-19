# ARCHITECTURE — LIGHT//WARS

## 1. System Topology

LIGHT//WARS splits responsibilities strictly between a static/CDN-delivered PWA frontend, a persistent stateful WebSocket simulation backend, and a PostgreSQL + Auth persistence tier:

```text
+-----------------------------------+        HTTPS / WSS (Origin-validated)       +------------------------------------------+
|  Mobile PWA (Vercel / Vite)       | <=========================================> |  Authoritative Server (Fastify + IO)     |
|  - Rear Camera (getUserMedia)     |                                             |  - 20 Hz Server Tick Simulation          |
|  - Gyro + Touch Aiming            |        REST HTTPS (Auth / Profiles)         |  - Weapon / Cooldown / Hit Validation    |
|  - Three.js / R3F Overlay (60Hz)  | <-----------------------------------------> |  - Room & Matchmaking State Machine      |
|  - Zustand Client Store           |                                             |  - Coarse Geohash Proximity Index        |
|  - Web Audio Synthesizer          |                                             |  - Redis Pub/Sub Adapter (optional)      |
+-----------------------------------+                                             +------------------------------------------+
         |                                                                                     |
         | Supabase Auth SDK (PKCE / JWT)                                                      | Service Role / SQL (Match Persist)
         v                                                                                     v
+-------------------------------------------------------------------------------------------------------------------------+
|                                     Supabase (Auth + PostgreSQL + Row Level Security)                                   |
+-------------------------------------------------------------------------------------------------------------------------+
```

## 2. Why This Topology

- **Camera + 3D Compositing**: An HTML `<video>` element (`playsInline`, `muted`, `autoPlay`) occupies the bottom layer (`z-index: 0`, `object-fit: cover`). The Three.js WebGL canvas sits immediately above it (`z-index: 1`, `alpha: true`, transparent background). HUD controls sit at `z-index: 10+` with safe-area inset padding. No ARCore/ARKit plane detection is used; targets exist in a spherical 3D combat dome centered around the player.
- **Persistent WebSocket Server**: Real-time combat requires continuous in-memory room state, 20 Hz snapshots, heartbeat monitoring, and reconnection recovery. Therefore `apps/server` runs as a stateful Node.js Fastify process (with optional `@socket.io/redis-adapter` for horizontal scaling), never as short-lived serverless functions.
- **Server Authority**: Clients transmit aiming orientation (`yaw`, `pitch`), movement intent (`moveX`, `moveZ`), and `fire` / `reload` requests with sequence numbers. The server advances player positions (clamped to max speed), simulates AI drones/bots where applicable, evaluates ray/cone intersection for shots, enforces fire rates and ammo, calculates shield/hull damage, attributes kills, and broadcasts authoritative snapshots.

## 3. Data Flow

### 3.1 Authentication Flow
1. User enters Callsign (Server HMAC Session) or signs in with Supabase Email/Password on `AuthScreen`.
2. Client receives either a Supabase access JWT or a server-issued HMAC-SHA256 operator token (`POST /api/auth/guest`).
3. When opening Socket.IO, the token is sent inside the Socket.IO handshake `auth` object (`{ token }`) — never in URL query parameters.
4. Server verifies the token signature (via Supabase JWKS/Auth API or `SERVER_TOKEN_SECRET` HMAC verification) and binds `socket.data.playerId` before joining any room.

### 3.2 Matchmaking & Room Lifecycle
- **Solo Training**: Runs locally inside `SoloEngine.ts` at 60 Hz with wave progression and boss encounters; upon match completion, authenticated clients can submit signed match summaries or view local breakdown.
- **Private Friends Room**: Host sends `room:create` (`mode: 'ffa' | 'tdm'`, `maxPlayers: 2..12`, `isPrivate: true`). Server generates a cryptographically random 6-character code (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) and places host in `waiting` state.
- **Worldwide Matchmaking**: Client emits `matchmaking:join` (`mode: 'ffa' | 'tdm'`). Server matches into an open public room in `waiting` or `active` state with spare capacity, or creates one.
- **Nearby Matchmaking**: Client requests `navigator.geolocation.getCurrentPosition` only after explicit user tap. Client or server encodes coordinates into a **5-character geohash (~4.9 km x 4.9 km)** cell (`packages/shared/src/geohash.ts`) and immediately discards raw latitude/longitude. Discovery searches the player's cell and its 8 adjacent neighbor cells (`~15 km` configurable radius).

### 3.3 Combat Sync & Reconnection
- Client sends `player:input` throttled up to 30 Hz (`yaw`, `pitch`, `moveX`, `moveZ`, `seq`).
- Client sends `combat:fire` (`weaponId`, `originDir`, `targetHintId`, `clientTime`) and `combat:reload`.
- Server runs a fixed `50ms` (`20 Hz`) tick (`CombatRoom.ts`):
  - Updates player cooldowns, reloads, shield regeneration, respawn timers, and arena target motion.
  - Emits `match:snapshot` to room participants with authoritative positions, HP, shields, scores, and countdown.
  - Emits immediate `combat:hit`, `combat:kill`, and `match:ended` events.
- **Connection Recovery**: Disconnect marks player `disconnected` with a `20s` grace window (`connectionStateRecovery` + `room:rejoin` using roomId + session token) before cleanup.

## 4. Resource Disposal & Performance

- `ProceduralModels.ts` caches shared `BufferGeometry` and `Material` instances at module/scene level and disposes them cleanly on unmount.
- Laser bolts and hit particles use fixed-size object pools (`MAX_POOL_BOLTS = 48`, `MAX_POOL_SPARKS = 64`) to eliminate per-shot GC spikes.
- Adaptive quality monitors frame delta over a rolling 30-frame window, stepping DPR down from `min(devicePixelRatio, 2)` to `1.0` and halving spark counts if frame times exceed `24ms`.
