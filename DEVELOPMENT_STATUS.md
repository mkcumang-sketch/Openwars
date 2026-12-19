# DEVELOPMENT STATUS — OPENWAR

Last updated: 2026-12-19

Classification legend:
- **Implemented**: Source code written and wired end-to-end.
- **Tested**: Verified via automated unit, integration, or headless Chromium E2E tests.
- **Verified on real device**: Tested directly on physical Android Chrome / iOS Safari over HTTPS.
- **Blocked by external dependency**: Integration boundary complete; requires user credentials or physical hardware to execute live.

| Area / Feature | Status | Notes |
| --- | --- | --- |
| Monochrome Black-and-White Helvetica UI | Tested | `#080808` bg, `#151515` surface, `#202020` secondary surface, `#FFFFFF` primary, `#A0A0A0` secondary, `#303030` borders, Helvetica 16px base, zero blue/purple/gradients/blur |
| Persistent Database Auth (`public.operator_accounts`) | Implemented / Tested | Removed JSON-file persistence; `auth.ts` uses PostgreSQL (`operator_accounts`, `scrypt` + random salt + `timingSafeEqual`) when `SUPABASE_*` is set and refuses non-DB auth in `production` (dev uses ephemeral memory) |
| Production Env & URL Validation | Tested | `config.ts` enforces HTTPS `ALLOWED_ORIGINS`, strong `SERVER_TOKEN_SECRET`, and `SUPABASE_*` in `production`; `api.ts` validates non-loopback `VITE_SERVER_URL` in prod |
| Monorepo & Shared Protocol (`packages/shared`) | Tested | 5 weapons, medkits, dodge, geohash, ray-cone math, Zod validation (`4/4` unit tests passing) |
| Authoritative Multiplayer Server (`apps/server`) | Tested | Fastify + Socket.IO 20Hz simulation, fire-rate/ammo/hit/headshot/heal/pickup/dodge/score authority, 3+ player notices, disconnect/reconnect |
| Mobile Controls (Portrait & Landscape) | Tested | Pointer-captured `FIRE`, `Touch aiming`, `Thumbstick`, `ADS/SCOPE`, `HEAL`, `DODGE`, `RELOAD`, 5-weapon switcher, desktop M+KB, `overscroll-behavior: none`, `visibilitychange` pause |
| Procedural 3D Assets & FPS Kinematics | Tested | AAA multi-part merged PBR models for all 5 weapons (`VX-9`, `RX-12`, `ARC-4`, `HELIO-X`, `TITAN-7`) with brushed-metal & stipple canvas maps, PMREM studio env lighting, ACESFilmic tone mapping, tactical gloved hands, trigger/bolt/pump/mag/core-vent animations, and `InstancedMesh` tracer/casing/spark VFX |
| 3D Weapon Inspection Armory (`ArmoryScreen`) | Tested | Studio-lit interactive 3D turntable (`ArmoryCanvas`) with drag-to-orbit, pinch/wheel zoom, angle presets (`3/4`, `SIDE`, `TOP`, `MUZZLE`), `TEST FIRE` / `RELOAD` animation previews, and real ballistic telemetry (`8/8` Playwright E2E passing) |
| Web Audio Sound Design (`audio.ts`) | Implemented | 5 weapon laser synths, reload/hit/kill/explosion/heal/dodge/ADS/respawn/UI-click/victory/defeat effects, toggleable ambient synth bed, separate SFX & Music volume controls |
| Mobile Camera Engine (`getUserMedia`) | Tested | Verified in Chromium E2E with fake media stream & denial fallback |
| Motion Control System (`DeviceOrientationEvent`) | Tested | Verified `DeviceOrientationEvent` dispatch + touch-drag fallback in Chromium E2E |
| Supabase Migrations & RLS (`supabase/migrations/`) | Implemented | `202612190001_init_lightwars.sql` + `202612190002_operator_accounts.sql` ready; live cloud push requires user Supabase project |
| GitHub Repository (`mkcumang-sketch/OPENWAR.git`) | Blocked by external dependency | Committed locally on `main` (`82` files; `.gitignore` audited, zero secrets/certs/account files); `git push -u origin main` returned HTTP 403 (`Permission to mkcumang-sketch/OPENWAR.git denied to arabianaromawebdeveloper-tech`) due to local Git Credential Manager account mismatch |
| Vercel Frontend + Persistent WebSocket Backend | Blocked by external dependency | Vercel project `openwar` (`prj_skjOFGZxRVD3repuIi0gUqVn2u90`) created & linked to `mkcumang-sketch/OPENWAR`; initial deployment + `VITE_SERVER_URL` blocked until `main` is pushed to GitHub, `apps/server/Dockerfile` is hosted persistently (Fly.io/Railway/Render), and Supabase DB credentials are supplied |
| Real Android / iOS Physical Device Test | Blocked by external dependency | Requires physical Android Chrome / iOS Safari HTTPS verification by user |
