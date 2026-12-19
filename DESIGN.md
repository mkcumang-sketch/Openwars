# DESIGN — LIGHT//WARS UI & Design System

> **Note on Stitch Design plugin:** The Stitch MCP plugin was not authenticated in this environment (`stitch` API key unconfigured), so this design system was authored directly following mobile-first optical-HUD ergonomics and Modern Web Guidance accessibility standards (`360px` baseline, `44px` touch targets, `env(safe-area-inset-*)`).

## 1. Visual Direction

- **Aesthetic**: Tactical optical visor — pitch-dark translucent matte obsidian panels (`rgba(7, 11, 18, 0.82)`) with crisp `1px` technical hairlines so the live rear-camera feed remains unmistakable behind the combat UI.
- **Color Palette**:
  - Void Base: `#05080F`
  - Visor Surface: `#0B111D` (translucent `rgba(11, 17, 29, 0.78)` in HUD)
  - Elevated Panel: `#121B2D`
  - Electric Cyan (Primary / Vanguard / Lock): `#00E5FF`
  - Controlled Red (Hostile / Crimson / Danger): `#FF3355`
  - Tactical Amber (Reload / Warning / Shield Low): `#FFB020`
  - Emerald Confirm (Hit / Ready / Online): `#10F5A0`
  - Text Primary: `#F1F6FC`
  - Text Secondary: `#8CA0BD`
  - Hairline Border: `rgba(0, 229, 255, 0.22)`
- **Typography**:
  - Display / HUD Numerals: `'Rajdhani', 'Orbitron', system-ui, sans-serif` with `font-variant-numeric: tabular-nums` so timers, ammo, and scores never jitter.
  - UI Body: `'Inter', system-ui, sans-serif`.
  - Monospace Codes / Telemetry: `'JetBrains Mono', ui-monospace, monospace`.
- **Prohibitions**: Zero emoji icons in UI (sharp custom inline SVG vector iconography only), zero muddy multi-stop rainbow gradients, zero generic SaaS dashboard cards.

## 2. Mobile-First Layout & Ergonomics (`360px+`)

- **Base Viewport**: Designed for `360×740` portrait and landscape mobile screens first, scaling cleanly to tablets and desktop viewports (`max-width: 520px` centered tactical shell for menus; full-bleed `100dvw × 100dvh` for Live Combat).
- **Safe Areas**: All edge-anchored HUD bars respect `env(safe-area-inset-top/bottom/left/right)` with `viewport-fit=cover`.
- **Touch Targets**: Every interactive button meets `min-height: 44px; min-width: 44px` on `pointer: coarse` devices. Thumb-zone primary fire trigger (`76×76px`) sits at bottom-right; reload/weapon-switch/virtual-stick sit in bottom-left/right thumb arcs.

## 3. Screen Inventory (All 14 Required Views)

1. **Splash**: Tactical boot sequence, optical hardware readiness badges, primary `INITIALIZE VISOR` CTA.
2. **Authentication**: Callsign Instant Session (server HMAC token) + Supabase Email/Password sign-in & sign-up tabs.
3. **Main Lobby**: Operator summary bar, 4 primary deployment cards (`Solo Training`, `Worldwide Match`, `Nearby Radar`, `Private Squad`), quick links to `Profile`, `Leaderboard`, `Settings`.
4. **Player Profile**: Callsign badge, rank tier, K/D ratio, accuracy %, career eliminations, recent match log.
5. **Solo Training**: Weapon loadout selector, starting difficulty/wave option, camera/motion preflight status, `DEPLOY SOLO` launch.
6. **Nearby Matchmaking**: Clear inline privacy disclosure before GPS prompt, radius selector (`5km` / `15km`), geohash cell badge (e.g. `CELL: TDR1V`), live nearby rooms list, and explicit location-denied fallback to Worldwide/Room Code.
7. **Worldwide Matchmaking**: Mode selector (`Free For All` / `Team Deathmatch`), room capacity selector (`2–12`), live active rooms + instant `AUTO-MATCH` queue.
8. **Private Room Creation**: Mode toggle, capacity slider (`2–12`), generate 6-char room code OR enter friend's invite code to join.
9. **Room Waiting Lobby**: Shareable code + copy button, Team selector (`Cyan Vanguard` vs `Crimson Strike` in TDM), live player roster with ping/ready indicators, host `START MATCH` button.
10. **Live Combat**: Layer 0 live rear-camera `<video>` (or explicit fallback backdrop), Layer 1 Three.js 3D drones/lasers/shields, Layer 2 crisp HUD (top status bar, dynamic center reticle + target lock ring, mini-radar, kill feed, bottom-right FIRE trigger, RELOAD, WEAPON SWAP, optional touch joystick, pause & recalibrate pills).
11. **Pause Screen**: Translucent tactical overlay with `RESUME`, `RECALIBRATE AIM`, quick sensitivity/audio/camera controls, and `ABORT MATCH`.
12. **Match Results**: Victory/Defeat/Complete header, MVP callout, personal stats (Kills, Deaths, Score, Accuracy %), full scoreboard table, `PLAY AGAIN` / `LOBBY`.
13. **Leaderboard**: Global operator rankings (Kills, Wins, Score, Accuracy) fetched from server/Supabase.
14. **Settings**: Gyroscope X/Y sensitivity, dead-zone slider, aim mode (`Gyro + Touch`, `Touch Drag`, `Virtual Joystick`), Adaptive Quality (`Auto`, `High`, `Battery Saver`), Master Audio volume, Camera feed toggle, Calibration button.
