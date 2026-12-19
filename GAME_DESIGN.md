# GAME DESIGN — LIGHT//WARS

## 1. Core Combat Fantasy

Players step into a fast-paced optical laser arena using their smartphone as a tactical targeting visor. Rotating the phone physically aims the weapon reticle across a 360-degree spherical combat space overlaid onto the live rear camera feed.

## 2. Game Modes

| Mode | Players | Objective | Respawn |
| --- | --- | --- | --- |
| **Solo Training** | 1 Player vs AI Waves | Survive escalating drone waves & defeat Boss Encounters | 3s tactical reboot (3 lives or endless wave score) |
| **Free For All (FFA)** | 2–12 Players | Highest elimination score before 3:00 timer or 20-kill cap | 3.5s respawn with 1.5s spawn shield |
| **Team Deathmatch (TDM)** | 2–12 Players (Cyan Vanguard vs Crimson Strike) | First team to 30 eliminations or highest score at 3:00 | 3.5s respawn on team sector |
| **Private Friends Room** | 2–12 Players (Configurable) | FFA or TDM with 6-character invite code | Mode-dependent |

## 3. Weapons & Loadout

All weapons are energy-based with distinct tactical profiles, ammo magazines, reload times, and fire-rate limits enforced identically by the Solo engine and the Authoritative Server:

| Weapon | Damage (Hull / Crit) | Magazine | Fire Interval | Reload Time | Optimal Role |
| --- | --- | --- | --- | --- | --- |
| **VX-9 Pulse Carbine** | 22 / 34 | 18 cells | 160 ms | 1.35 s | Balanced full-auto mid-range laser |
| **ARC-4 Scatter Beam** | 14 × 3 bolts (42 max) | 8 cells | 520 ms | 1.65 s | Close-quarters wide-cone burst |
| **HELIO-X Precision Rail** | 58 / 88 | 5 cells | 850 ms | 1.90 s | High-precision long-range sniper beam |

## 4. Health, Shields & Damage Rules

- **Max Health (Hull):** `100`
- **Max Shield:** `60`
- **Shield Absorption:** Incoming laser damage drains Shield first; excess damage overflows to Hull.
- **Shield Regeneration:** After `4.0` seconds without taking damage, Shield regenerates at `14 / sec`.
- **Target Lock Assist:** Subtle reticle lock indicator activates when crosshair angular error to an enemy center is `<= 4.5°`, improving visual target confirmation on small mobile screens without auto-aiming.

## 5. Enemy Classes (Solo Training & Wave Events)

1. **Recon Scout (`scout`)**
   - Fast agile tri-wing drone (`HP: 45`, `Shield: 0`).
   - Orbits player laterally at `10–16m` distance, weaving vertically; fires light plasma pulses every `2.6s`.
   - Score: `100 pts`.
2. **Aegis Sentinel (`sentinel`)**
   - Heavy armored octa-frame drone (`HP: 95`, `Shield: 50`).
   - Strafes deliberately at `12–20m`, deploying a rotating energy barrier; fires dual laser bursts every `2.2s`.
   - Score: `220 pts`.
3. **Valkyrie Interceptor (`interceptor`)**
   - High-speed dart unit (`HP: 60`, `Shield: 25`).
   - Performs flanking dive runs from high elevation toward the player's blind flank (`8–18m`).
   - Score: `175 pts`.
4. **NEXUS-09 Overlord (`boss`)**
   - Appears on Wave 3, 6, 9... (`HP: 420 + wave * 60`, `Shield: 220`).
   - Multi-ring dreadnought core with rotating armor pylons, sweeping barrage lasers, and shield recharge phases.
   - Score: `1,000 pts`.

## 6. Wave Progression & Match Flow

1. **Countdown (`3..2..1..ENGAGE`)** locks firing until `active`.
2. **Combat Phase**: Kills award base score + streak bonus (`+25` per consecutive kill without dying) + accuracy/crit bonus.
3. **Match End Conditions**:
   - Multiplayer: Score limit reached (`20` FFA / `30` TDM) OR match clock (`180s`) expires.
   - Solo Training: Player loses all 3 tactical reboots, OR manually extracts after clearing waves.
4. **Results Screen**: Displays MVP, Kills, Deaths, Accuracy %, Damage Dealt, and persistent leaderboard delta.
