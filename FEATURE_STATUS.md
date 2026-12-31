# FEATURE STATUS — DRONE INVASION

**Last updated:** 2026-12-31 (Milestone 4)  
**Active Playable Build:** `apps/web` + `apps/server` (WebGL/Three.js)  
**Native UE5 Skeleton:** `DroneInvasion/` (uncompiled — awaiting UE5 workstation)

---

## Implemented & Verified

| Area | Status | Evidence / Notes |
| --- | --- | --- |
| **Security Hardening (High & Medium + Low)** | Verified | `zod@4.6.7` (`npm audit`: `0` vulnerabilities), `public.profiles` RLS migration `202612310001_lock_profiles_rls.sql`, `ILIKE` escaping + async `scrypt`, private room join/rejoin hardening, `shotsHit <= shotsFired`, route rate limits, CSP, `apps/server/Dockerfile` (`npm ci` + `USER node`), bounded `memoryProfiles` cap (`2000`) in `persistence.ts` |
| **All 6 Playable 3D Indoor Environments** | Browser-Verified (`0` console errors) | `L_LivingRoom`, `L_Office`, `L_Warehouse` (verified Milestone 3), plus **`L_Bedroom`**, **`L_Kitchen`**, and **`L_Arena`** (verified Milestone 4). All 6 appear in Environment Selection with per-room spawn radii & bounds; removed invisible multiplayer `ARENA_OBSTACLES` blocking from `SoloEngine.ts` |
| **Expanded Enemy Drone Roster (6 Variants)** | Browser-Verified (Waves 1–3) | `Scout Drone 96`, `Heavy Attack Drone`, `Interceptor`, `Kamikaze Drone` (fast diver + proximity warning), `Sniper Drone` (1.2s laser telegraph + charge tone), `Swarm Drone` (clusters of 3–4), and `Sphere Boss 01` (roll-cage, gatling pods, shield) |
| **5 Weapons + Viewmodel & Open Reflex Sight** | Browser-Verified (Fire/Reload/Rig) | Collinear vector-aligned dark gloved forearms/hands, warm key + cool rim lights on gunmetal, open see-through holographic reflex sight with red dot; sway, ADS zoom, recoil, reload, muzzle flash, tracers, spark/smoke explosions |
| **Local Progression, Upgrades, Rewards & Achievements** | Browser-Verified & Node-Verified | `progression.ts` (`localStorage` + FNV-1a checksum + legacy migration): XP/Credits, 5-tier Weapon Upgrades (`250 → 130` persisted across reload), **Daily Rewards** (idempotent per day: `290 → 390` persisted disabled `Claimed Today`), and **6 Achievements** with one-time claimable rewards |
| **Wave Completed Intermission & Endless Mode** | Engine-Verified & Build-Verified | Wave 1 clear → `waveCleared` summary (`kills`, `creditsEarned`, `xpEarned`) → `advanceToNextWave()` → Wave 2 (`swarm`, `kamikaze`, `scout`, `interceptor`) verified across all 6 environments in Node (`SoloCombatEngine`). *(Live headless browser drag aiming did not eliminate all 5 moving drones; intermission UI rendering itself is build-verified.)* |
| **Core Navigation Screens (Zero Dead Buttons)** | Browser-Verified (`0` console errors) | Minimal olive/charcoal + amber **Main Menu**, **Solo Setup (6 rooms, Waves 1/2/3/5, Endless)**, **Weapons & Upgrades (3D Armory)**, **Drone Database**, **Rewards & Achievements**, **Statistics / Profile**, **Settings**, **Credits & Privacy**, **Pause → Finish & See Score → Match Summary**, and **Multiplayer & Private Rooms** |
| **Bundle Code-Splitting & Build Performance** | Verified | Lazy-loaded secondary screens in `App.tsx`; `index` chunk reduced `532.29 kB` → **`368.47 kB`** (`110.50 kB` gzip), below Vite's `500 kB` warning limit |
| **Playwright E2E Suite (`tests/e2e.spec.ts`)** | Updated (Selectors Repaired) | Rewritten to match DRONE INVASION olive/amber UI, `Enemy: X/Y` HUD, all 6 environments, Daily Rewards, Upgrades persistence, Credits & Privacy, Settings, Auth, and Private Room join. *(Playwright Chromium binary is not installed in this environment, so suite is typechecked but not executed via `npx playwright test`.)* |
| **Backend & Unit Tests** | Verified | `npm run typecheck`, `npm run build`, `npm test` (`4/4` shared + `5/5` server), and `npm audit` (`0` vulnerabilities) |

---

## Remaining Future Scope / Blocked

- **Online Co-op Cloud Deployment:** Push to GitHub, provision Supabase + Redis + persistent host for `apps/server/Dockerfile`, set `VITE_SERVER_URL` on Vercel, and verify multi-device play live.
- **Native UE5 / ARCore / ARKit Builds (`DroneInvasion/`):** Blocked on this workstation — no Unreal Engine 5, MSVC, Android NDK, or Xcode installed (see `IMPLEMENTATION_AUDIT.md`).
- **Live Browser Wave-Clear E2E:** Run `npx playwright install && npm run test:e2e` on a workstation with Chromium installed to execute the repaired `tests/e2e.spec.ts` suite end-to-end.
