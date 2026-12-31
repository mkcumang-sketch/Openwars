# FEATURE STATUS — DRONE INVASION

**Last updated:** 2026-12-31 (Milestone 3)  
**Active Playable Build:** `apps/web` + `apps/server` (WebGL/Three.js)  
**Native UE5 Skeleton:** `DroneInvasion/` (uncompiled — awaiting UE5 workstation)

---

## Implemented & Verified

| Area | Status | Evidence / Notes |
| --- | --- | --- |
| **Security Hardening (High & Medium)** | Verified (`9782608`) | `zod@4.6.7` (`npm audit`: `0` vulnerabilities), `public.profiles` RLS migration `202612310001_lock_profiles_rls.sql`, `ILIKE` escaping + async `scrypt`, private room join/rejoin hardening, `shotsHit <= shotsFired`, route rate limits, CSP |
| **3 Playable 3D Indoor Environments** | Browser-Verified (0 console errors) | `L_LivingRoom` (oak floor, rugs, fireplace, bookshelves, chandelier, stairs), `L_Office` (slate carpet, walnut desks, dual monitors, glass partitions, cool daylight), `L_Warehouse` (concrete floor, corrugated walls, clerestory sunlight shafts, racks, crates). Per-room spawn radii & bounds wired via `ENVIRONMENTS` in `Environments.tsx` |
| **Expanded Enemy Drone Roster (6 Variants)** | Browser-Verified (Waves 1–3) | `Scout Drone 96` (twin ducted rotors, stencil `96`, red weakpoint eye, turret), `Heavy Attack Drone` (tri-lens optic, shrouded thrusters), `Interceptor`, `Kamikaze Drone` (fast direct diver + proximity warning audio + self-destruct), `Sniper Drone` (high corner hoverer + 1.2s visible red laser telegraph + charge tone), `Swarm Drone` (agile clusters of 3–4), and `Sphere Boss 01` (roll-cage, gatling pods, shield) |
| **5 Weapons + Viewmodel & Open Reflex Sight** | Browser-Verified (Fire/Reload/Rig) | Collinear vector-aligned dark gloved forearms/hands (no floating stumps), dedicated warm key + cool rim lights on matte-black gunmetal, open see-through holographic reflex sight with crisp red dot; smooth sway, ADS zoom, recoil, reload (`20/20 → 18/20 → 20/20`), muzzle flash, tracers, and spark/smoke explosions |
| **Checksummed Local Progression & Upgrades** | Browser-Verified (Reload-Persisted) | `progression.ts` (`localStorage` + FNV-1a checksum + schema sanitizer): earn **XP & Credits** from waves/headshots/matches; spend Credits on **5 upgrade tiers** (`Damage`, `Fire Rate`, `Mag Size`, `Reload Speed`, `Recoil Control`) applied directly inside `SoloEngine`. Verified `250 → 130` Credits and `Damage T1/5` (`22 → 24`) persisting across full reload |
| **Wave Completed Intermission & Endless Mode** | Implemented & Build-Verified | Clean intermission modal showing Kills, Headshots, +Credits, +XP, **Next Wave**, and **Upgrades**; Starting Wave picker (`1 / 2 / 3 / 5`) + optional **Endless Scaling** toggle in Solo Setup |
| **Core Navigation Screens (Zero Dead Buttons)** | Browser-Verified (0 console errors) | Minimal olive/charcoal + amber **Main Menu**, **Solo Setup + Environment Picker**, **Weapons & Upgrades (3D Armory)**, **Drone Database** (all 6 entries), **Statistics / Profile**, **Settings**, **Pause → Finish & See Score → Match Summary** (non-blocking submit), and **Multiplayer & Private Rooms** |
| **Minimal Tactical HUD & Web Audio** | Browser-Verified | Top-center `Enemy: X/Y` pill (`5/5`, `7/8`, `8/9`), circular sweeping radar w/ live red/orange blips, top-right weapon silhouette + ammo, thin HP/armour bar, center crosshair + hitmarker `X`, off-center medkits, touch-only mobile controls (hidden on desktop); layered gunshots, hit/crit ticks, 2-stage reload, bass/crackle explosions, drone hum, kamikaze beep, sniper charge |
| **Backend & Unit Tests** | Verified | `npm run typecheck`, `npm run build`, and `npm test` (`4/4` shared + `5/5` server) passing |

---

## Remaining Future Scope / Blocked

- **Remaining 3 Indoor Maps:** `L_Bedroom`, `L_Kitchen`, and `L_Arena` (3 of 6 maps now built).
- **Online Co-op Polish & Live Cloud Deploy:** Push to GitHub, provision Supabase + Redis + persistent server host for `apps/server/Dockerfile`, set `VITE_SERVER_URL` on Vercel, and test multi-device sync live.
- **Native UE5 / ARCore / ARKit Builds (`DroneInvasion/`):** Blocked on workstation without UE5, MSVC, Android NDK, or Xcode (see `IMPLEMENTATION_AUDIT.md`).
- **Playwright E2E Selector Updates:** `tests/e2e.spec.ts` still references pre-redesign monochrome color/label assertions.
