# FEATURE STATUS — DRONE INVASION

**Last updated:** 2026-12-31  
**Active Playable Vertical Slice:** `apps/web` + `apps/server` (`L_LivingRoom`, WebGL/Three.js)  
**Native UE5 Skeleton:** `DroneInvasion/` (uncompiled — awaiting UE5 workstation)

---

## Implemented & Verified

| Area | Status | Evidence / Notes |
| --- | --- | --- |
| **Security Hardening (High & Medium)** | Verified | Upgraded `zod` → `4.6.7` (`npm audit`: `0` vulnerabilities); locked down `public.profiles` RLS in `supabase/migrations/202612310001_lock_profiles_rls.sql`; escaped Postgres `ILIKE` wildcards + switched to async `crypto.scrypt` in `auth.ts`; blocked private `room:join` bypass & validated/rate-limited `room:rejoin`; added `shotsHit <= shotsFired` check in `SubmitSoloResultSchema` + shotgun pellet fix in `SoloEngine.ts`; route-level `10/min` rate limits on `/api/auth/login` & `/api/auth/register`; added CSP header in `vercel.json` |
| **3D Living Room (`L_LivingRoom`)** | Implemented & Browser-Verified | Oak hardwood floor, woven rugs, brick fireplace w/ glowing embers, bookshelves, armchairs, coffee table, glowing ceramic lamp, curtained windows, overhead chandelier, and wooden staircase; `cameraEnabled` now defaults to `false` so the 3D living room is immediately visible on launch |
| **Scout Drone `96`, Heavy & Boss Sphere `01`** | Implemented & Browser-Verified | Scout `96` (`1.22x` readable scale, weathered olive/gunmetal + stencil `96`, twin spinning ducted rotors, vivid red optical eye, amber side LEDs, tall red-tipped antenna, twin-barrel turret); Wave 3 & 5 Boss (`SPHERE-01 OVERLORD`) w/ roll-cage rings & shield dome |
| **Foreground Rifle, Open Reflex Sight & Viewmodel Lighting** | Implemented & Build-Verified | Dedicated camera-attached warm key + cool rim point lights so matte-black gunmetal & gloved hands never crush to black; closer lower-right `hipPose`; **replaced opaque closed reflex cylinder with see-through open holographic window + crisp red dot** |
| **Minimal Tactical HUD (`HudOverlay.tsx`)** | Implemented & Build-Verified | Top-center `Enemy: X/Y` pill + progress bar, left circular sweeping radar (desktop + mobile) w/ live red blips, top-right white weapon silhouette + ammo counter, bottom-left thin HP/armour bar, center crosshair + brief hitmarker `X`, discrete Pause/Mute; mobile touch controls auto-hidden on fine-pointer laptops |
| **Web Audio Synth Engine (`audio.ts`)** | Implemented & Build-Verified | Layered gunshot punch + crack, snappy hitmarker tick + headshot ping, two-stage reload w/ slide lock, bass + noise crackle drone explosions, and subtle ambient drone hum while drones are alive |
| **Core Gameplay Loop & Multiplayer Backend** | Verified | 5-wave escalation, weakpoint crits, recoil/ADS/reload/ammo bounds, pause/resume/restart/results (`operator.callsign` bug fixed), Fastify + Socket.IO 20 Hz server (`npm test`: `4/4` shared + `5/5` server passing) |
| **Simplified Olive/Charcoal + Amber Menus** | Implemented & Build-Verified | Minimal `SplashScreen` & `LobbyScreen` with clear `Play Solo`, `Weapons`, `Settings`, and `Multiplayer & Private Rooms` buttons |

---

## Partial / Needs Polish

- **Post-declutter visual re-capture:** The browser subagent verified the initial living-room combat, Boss Wave 3, and mobile HUD with `0` console errors and caught the default camera, opaque reflex cylinder, callsign, and mobile right-edge clip bugs—all 4 were fixed afterward. Run one quick manual visual check in Chrome to confirm the open reflex sight, rifle rim lighting, and desktop-clean HUD feel right to you.
- **Playwright E2E selectors (`tests/e2e.spec.ts`):** Existing E2E specs still reference pre-redesign monochrome colors and old button text (`INITIALIZE VISOR`, `COMMAND LOBBY`, etc.).
- **Bundle chunk warning:** Vite warns on `three` chunk size (`~883 kB` minified) and `zod/v4` Rollup comment annotations (both non-blocking).

---

## Blocked / Not Yet Built

- **Native Unreal Engine 5 Compilation (`DroneInvasion/`):** Blocked in this environment — UE5, MSVC/Visual Studio 2022, Android NDK, and Xcode are not installed; `C:` has `9.6 GB` free and GPU is integrated AMD Radeon (`0.5 GB` VRAM).
- **Native ARCore / ARKit Plane Tracking:** Currently browser `getUserMedia` + `DeviceOrientationEvent` optional AR fallback.
- **Live Cloud Deployment:** Requires pushing to GitHub, configuring Supabase credentials + applying migrations, Redis (optional), persistent server host (`apps/server/Dockerfile`), and setting `VITE_SERVER_URL` on Vercel.
- **Additional Maps (`L_Bedroom`, `L_Office`, `L_Kitchen`, `L_Warehouse`, `L_Arena`):** Planned for later UE5 phases.
