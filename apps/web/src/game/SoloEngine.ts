import {
  ARENA_RADIUS,
  DODGE_COOLDOWN_MS,
  DODGE_IMPULSE_METERS,
  ENEMY_SPECS,
  MAX_HEALTH,
  MAX_MEDKITS,
  MAX_MOVE_SPEED,
  MAX_SHIELD,
  MEDKIT_COOLDOWN_MS,
  MEDKIT_HEAL_AMOUNT,
  PICKUP_RADIUS,
  PICKUP_RESPAWN_MS,
  PLAYER_EYE_HEIGHT,
  SHIELD_REGEN_DELAY_MS,
  SHIELD_REGEN_PER_SEC,
  STARTING_MEDKITS,
  TARGET_LOCK_CONE_RAD,
  WEAPONS,
  addVec3,
  clamp,
  computeWeaponDamageWithFalloff,
  normalizeVec3,
  rayArenaObstaclesDistance,
  rayConeHitsSphere,
  resolveObstacleCollisions,
  scaleVec3,
  type ArenaPickupState,
  type EnemyClass,
  type HitConfirmEvent,
  type KillFeedEvent,
  type MatchResultSummary,
  type ShotVisualEvent,
  type Vec3,
  type WeaponId,
  type WeaponSpec,
} from '@lightwars/shared';
import type { SoloLiveState, WaveClearSummary } from '../store/useGameStore';
import { ENVIRONMENTS, type EnvironmentId } from './assets/Environments';
import {
  getUpgradedWeaponSpec,
  type WeaponUpgradeLevels,
} from '../lib/progression';

export type SoloDroneVariant =
  | EnemyClass
  | 'kamikaze'
  | 'sniper'
  | 'swarm';

export interface SoloDroneSpec {
  label: string;
  maxHp: number;
  maxShield: number;
  radius: number;
  speed: number;
  damage: number;
  fireIntervalMs: number;
  scoreValue: number;
}

export const SOLO_DRONE_SPECS: Record<SoloDroneVariant, SoloDroneSpec> = {
  scout: ENEMY_SPECS.scout,
  interceptor: ENEMY_SPECS.interceptor,
  sentinel: ENEMY_SPECS.sentinel,
  boss: ENEMY_SPECS.boss,
  kamikaze: {
    label: 'KAMIKAZE DRONE',
    maxHp: 40,
    maxShield: 0,
    radius: 0.65,
    speed: 4.4,
    damage: 24,
    fireIntervalMs: 999999,
    scoreValue: 130,
  },
  sniper: {
    label: 'SNIPER DRONE',
    maxHp: 55,
    maxShield: 0,
    radius: 0.72,
    speed: 0.85,
    damage: 28,
    fireIntervalMs: 4200,
    scoreValue: 180,
  },
  swarm: {
    label: 'SWARM DRONE',
    maxHp: 28,
    maxShield: 0,
    radius: 0.55,
    speed: 3.1,
    damage: 7,
    fireIntervalMs: 2400,
    scoreValue: 75,
  },
};

export interface SoloDrone {
  id: string;
  enemyClass: SoloDroneVariant;
  position: Vec3;
  orbitAngle: number;
  orbitRadius: number;
  baseHeight: number;
  orbitSpeed: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  nextShotAt: number;
  telegraphUntil?: number;
  hitFlashUntil: number;
}

export interface SoloEnemyBolt {
  id: string;
  position: Vec3;
  velocity: Vec3;
  damage: number;
  expiresAt: number;
}

export interface SoloStepOutput {
  playerPos: Vec3;
  drones: SoloDrone[];
  enemyBolts: SoloEnemyBolt[];
  pickups: ArenaPickupState[];
  playerDamaged: boolean;
  pickedUpMedkit: boolean;
  kamikazeAlert: boolean;
  sniperChargeAlert: boolean;
  waveCleared: WaveClearSummary | null;
  matchEnded: MatchResultSummary | null;
}

export class SoloCombatEngine {
  public wave = 1;
  public hp = MAX_HEALTH;
  public shield = MAX_SHIELD;
  public medkits = STARTING_MEDKITS;
  public maxMedkits = MAX_MEDKITS;
  public lives = 3;
  public weaponId: WeaponId = 'pulse';
  public ammo = WEAPONS.pulse.magSize;
  public isReloading = false;
  public reloadEndsAt = 0;
  public healCooldownUntil = 0;
  public dodgeCooldownUntil = 0;

  public score = 0;
  public kills = 0;
  public deaths = 0;
  public streak = 0;
  public shotsFired = 0;
  public shotsHit = 0;
  public waveBanner: string | null = 'WAVE 1 // RECON SWEEP';

  public playerPos: Vec3 = { x: 0, y: 0, z: 0 };
  public drones: SoloDrone[] = [];
  public enemyBolts: SoloEnemyBolt[] = [];
  public pickups: ArenaPickupState[] = [
    { id: 'solo_pk_1', kind: 'medkit', position: { x: -6.8, y: 0.7, z: -5.5 }, active: true, respawnAt: 0 },
    { id: 'solo_pk_2', kind: 'medkit', position: { x: 7.4, y: 0.7, z: 1.5 }, active: true, respawnAt: 0 },
    { id: 'solo_pk_3', kind: 'medkit', position: { x: -7.2, y: 0.7, z: 3.5 }, active: true, respawnAt: 0 },
  ];

  private startedAt = Date.now();
  private lastShotAt = 0;
  private lastDamagedAt = 0;
  private nextWaveAt = 0;
  private bannerClearAt = Date.now() + 2600;
  private droneSeq = 1;
  private waveTotalEnemies = 5;
  private lastPlayerYaw = 0;
  private ended = false;
  private waitingForNextWave = false;
  private waveKills = 0;
  private waveHeadshots = 0;
  private environmentId: EnvironmentId = 'living_room';
  private endlessMode = false;
  private weaponUpgrades: Partial<Record<WeaponId, WeaponUpgradeLevels>> = {};
  private lastKamikazeBeepAt = 0;

  constructor(
    startWave = 1,
    weaponId: WeaponId = 'pulse',
    opts?: {
      environmentId?: EnvironmentId;
      endlessMode?: boolean;
      weaponUpgrades?: Partial<Record<WeaponId, WeaponUpgradeLevels>>;
    }
  ) {
    this.wave = Math.max(1, startWave);
    this.weaponId = weaponId;
    this.environmentId = opts?.environmentId ?? 'living_room';
    this.endlessMode = Boolean(opts?.endlessMode);
    this.weaponUpgrades = opts?.weaponUpgrades ?? {};
    this.ammo = this.getActiveWeaponSpec().magSize;
    this.spawnWave(this.wave, Date.now());
  }

  getActiveWeaponSpec(wId: WeaponId = this.weaponId): WeaponSpec {
    return getUpgradedWeaponSpec(wId, this.weaponUpgrades[wId]);
  }

  setWeaponUpgrades(upgrades: Partial<Record<WeaponId, WeaponUpgradeLevels>>): void {
    this.weaponUpgrades = upgrades;
  }

  advanceToNextWave(now = Date.now()): void {
    if (!this.waitingForNextWave || this.ended) return;
    this.waitingForNextWave = false;
    this.wave += 1;
    this.waveKills = 0;
    this.waveHeadshots = 0;
    this.shield = MAX_SHIELD;
    this.ammo = this.getActiveWeaponSpec().magSize;
    this.isReloading = false;
    this.spawnWave(this.wave, now);
  }

  setWeapon(weaponId: WeaponId): void {
    if (this.weaponId === weaponId) return;
    this.weaponId = weaponId;
    this.ammo = this.getActiveWeaponSpec(weaponId).magSize;
    this.isReloading = false;
    this.reloadEndsAt = 0;
  }

  triggerReload(now = Date.now()): boolean {
    const spec = this.getActiveWeaponSpec();
    if (this.isReloading || this.ammo >= spec.magSize) return false;
    this.isReloading = true;
    this.reloadEndsAt = now + spec.reloadDurationMs;
    return true;
  }

  useMedkit(now = Date.now()): { ok: boolean; healed: number } {
    if (this.ended || this.hp <= 0 || this.medkits <= 0 || this.hp >= MAX_HEALTH) {
      return { ok: false, healed: 0 };
    }
    if (now < this.healCooldownUntil) {
      return { ok: false, healed: 0 };
    }
    const prev = this.hp;
    this.hp = Math.min(MAX_HEALTH, this.hp + MEDKIT_HEAL_AMOUNT);
    this.medkits -= 1;
    this.healCooldownUntil = now + MEDKIT_COOLDOWN_MS;
    return { ok: true, healed: Math.round(this.hp - prev) };
  }

  dodge(yaw: number, moveX: number, moveZ: number, now = Date.now()): boolean {
    if (this.ended || now < this.dodgeCooldownUntil) return false;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const rx = Math.abs(moveX) < 0.05 && Math.abs(moveZ) < 0.05 ? 1 : moveX;
    const rz = Math.abs(moveX) < 0.05 && Math.abs(moveZ) < 0.05 ? 0 : moveZ;

    const vx = rx * cosY + -rz * -sinY;
    const vz = rx * -sinY + -rz * -cosY;
    const len = Math.hypot(vx, vz) || 1;
    this.playerPos.x += (vx / len) * DODGE_IMPULSE_METERS;
    this.playerPos.z += (vz / len) * DODGE_IMPULSE_METERS;
    const dist = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (dist > ARENA_RADIUS * 0.7) {
      const s = (ARENA_RADIUS * 0.7) / dist;
      this.playerPos.x *= s;
      this.playerPos.z *= s;
    }
    this.dodgeCooldownUntil = now + DODGE_COOLDOWN_MS;
    return true;
  }

  getHudSnapshot(): SoloLiveState {
    const boss = this.drones.find((d) => d.enemyClass === 'boss');
    return {
      wave: this.wave,
      hp: Math.round(this.hp),
      maxHp: MAX_HEALTH,
      shield: Math.round(this.shield),
      maxShield: MAX_SHIELD,
      medkits: this.medkits,
      maxMedkits: this.maxMedkits,
      healCooldownUntil: this.healCooldownUntil,
      dodgeCooldownUntil: this.dodgeCooldownUntil,
      lives: this.lives,
      ammo: this.ammo,
      maxAmmo: this.getActiveWeaponSpec().magSize,
      isReloading: this.isReloading,
      score: this.score,
      kills: this.kills,
      deaths: this.deaths,
      streak: this.streak,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      enemiesRemaining: this.drones.length,
      waveTotalEnemies: Math.max(this.waveTotalEnemies, this.drones.length, 1),
      radarBlips: this.drones.map((d) => {
        const wx = d.position.x - this.playerPos.x;
        const wz = d.position.z - this.playerPos.z;
        const cosY = Math.cos(-this.lastPlayerYaw);
        const sinY = Math.sin(-this.lastPlayerYaw);
        const rx = wx * cosY - wz * sinY;
        const rz = wx * sinY + wz * cosY;
        const range = 14;
        return {
          id: d.id,
          dx: clamp(rx / range, -0.9, 0.9),
          dy: clamp(rz / range, -0.9, 0.9),
          isBoss: d.enemyClass === 'boss',
        };
      }),
      bossActive: Boolean(boss),
      bossName: 'SPHERE-01 OVERLORD',
      bossHpPct: boss
        ? Math.round(((boss.hp + boss.shield) / (boss.maxHp + boss.maxShield)) * 100)
        : 0,
      waveBanner: this.waveBanner,
    };
  }

  fire(dirInput: Vec3, now = Date.now()): {
    accepted: boolean;
    shots: ShotVisualEvent[];
    hitConfirm: HitConfirmEvent | null;
    kills: KillFeedEvent[];
  } {
    if (this.ended || this.waitingForNextWave) {
      return { accepted: false, shots: [], hitConfirm: null, kills: [] };
    }
    const spec = this.getActiveWeaponSpec();
    if (this.isReloading) {
      if (now >= this.reloadEndsAt) {
        this.isReloading = false;
        this.ammo = spec.magSize;
      } else {
        return { accepted: false, shots: [], hitConfirm: null, kills: [] };
      }
    }
    if (this.ammo <= 0) {
      this.triggerReload(now);
      return { accepted: false, shots: [], hitConfirm: null, kills: [] };
    }
    if (now - this.lastShotAt < spec.fireIntervalMs) {
      return { accepted: false, shots: [], hitConfirm: null, kills: [] };
    }

    this.lastShotAt = now;
    this.ammo -= 1;
    this.shotsFired += 1;

    const dir = normalizeVec3(dirInput);
    const origin: Vec3 = {
      x: this.playerPos.x,
      y: this.playerPos.y + PLAYER_EYE_HEIGHT,
      z: this.playerPos.z,
    };

    const shots: ShotVisualEvent[] = [];
    const kills: KillFeedEvent[] = [];
    let bestConfirm: HitConfirmEvent | null = null;
    let shotLanded = false;

    for (let i = 0; i < spec.pellets; i++) {
      const pelletDir =
        spec.pellets === 1
          ? dir
          : normalizeVec3({
              x: dir.x + (Math.random() - 0.5) * spec.spreadRad * 2,
              y: dir.y + (Math.random() - 0.5) * spec.spreadRad * 2,
              z: dir.z + (Math.random() - 0.5) * spec.spreadRad * 2,
            });

      const wallHit = rayArenaObstaclesDistance(origin, pelletDir, spec.range);
      let hitDrone: SoloDrone | null = null;
      let hitDist = wallHit ? wallHit.distance : spec.range;
      let hitCrit = false;

      for (const drone of this.drones) {
        const enemySpec = SOLO_DRONE_SPECS[drone.enemyClass];
        const hit = rayConeHitsSphere(
          origin,
          pelletDir,
          drone.position,
          enemySpec.radius,
          hitDist,
          TARGET_LOCK_CONE_RAD * 0.65
        );
        if (hit && hit.distance < hitDist) {
          hitDist = hit.distance;
          hitDrone = drone;
          hitCrit = hit.isCenterCrit;
        }
      }

      shots.push({
        id: `s_${now}_${i}_${Math.random()}`,
        shooterId: 'local',
        weaponId: this.weaponId,
        origin,
        dir: pelletDir,
        endPoint: addVec3(origin, scaleVec3(pelletDir, hitDist)),
        hit: hitDrone !== null,
        surface: hitDrone ? 'body' : wallHit?.surface,
        targetId: hitDrone?.id,
        timestamp: now,
      });

      if (hitDrone) {
        shotLanded = true;
        const baseDmg = hitCrit ? spec.critDamage : spec.damage;
        const dmg = computeWeaponDamageWithFalloff(baseDmg, hitDist, spec.range, this.weaponId);
        const shieldDmg = Math.min(hitDrone.shield, dmg);
        const hullDmg = Math.max(0, dmg - shieldDmg);
        hitDrone.shield = Math.max(0, hitDrone.shield - shieldDmg);
        hitDrone.hp = Math.max(0, hitDrone.hp - hullDmg);
        hitDrone.hitFlashUntil = now + 130;

        const killed = hitDrone.hp <= 0;
        if (killed) {
          const enemySpec = SOLO_DRONE_SPECS[hitDrone.enemyClass];
          this.kills += 1;
          this.waveKills += 1;
          if (hitCrit) this.waveHeadshots += 1;
          this.streak += 1;
          const streakBonus = Math.min(150, (this.streak - 1) * 25);
          this.score += enemySpec.scoreValue + (hitCrit ? 35 : 0) + streakBonus;

          kills.push({
            id: `k_${now}_${hitDrone.id}`,
            killerId: 'local',
            killerCallsign: 'YOU',
            victimId: hitDrone.id,
            victimCallsign: enemySpec.label,
            weaponId: this.weaponId,
            crit: hitCrit,
            timestamp: now,
          });

          this.drones = this.drones.filter((d) => d.id !== hitDrone!.id);
        } else {
          this.score += Math.round(dmg * 0.4);
        }

        bestConfirm = {
          targetId: hitDrone.id,
          targetName: SOLO_DRONE_SPECS[hitDrone.enemyClass].label,
          damage: dmg,
          shieldDamage: shieldDmg,
          hullDamage: hullDmg,
          crit: hitCrit,
          hitZone: hitCrit ? 'head' : 'body',
          killed,
          remainingHp: hitDrone.hp,
          remainingShield: hitDrone.shield,
        };
      }
    }

    if (this.ammo <= 0) {
      this.triggerReload(now);
    }

    if (this.drones.length === 0 && this.nextWaveAt === 0) {
      this.nextWaveAt = now + 2200;
      this.waveBanner = `WAVE ${this.wave} CLEARED`;
      this.bannerClearAt = now + 2100;
    }

    if (shotLanded) {
      this.shotsHit += 1;
    }
    return { accepted: true, shots, hitConfirm: bestConfirm, kills };
  }

  step(
    dt: number,
    yaw: number,
    moveX: number,
    moveZ: number,
    now = Date.now()
  ): SoloStepOutput {
    const safeDt = clamp(dt, 0.001, 0.1);
    this.lastPlayerYaw = yaw;
    let playerDamaged = false;
    let pickedUpMedkit = false;
    let kamikazeAlert = false;
    let sniperChargeAlert = false;
    let waveCleared: WaveClearSummary | null = null;

    if (now > this.bannerClearAt) {
      this.waveBanner = null;
    }

    if (this.isReloading && now >= this.reloadEndsAt) {
      this.isReloading = false;
      this.ammo = this.getActiveWeaponSpec().magSize;
    }

    if (this.shield < MAX_SHIELD && now - this.lastDamagedAt >= SHIELD_REGEN_DELAY_MS) {
      this.shield = Math.min(MAX_SHIELD, this.shield + SHIELD_REGEN_PER_SEC * safeDt);
    }

    if (moveX !== 0 || moveZ !== 0) {
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const vx = moveX * cosY + -moveZ * -sinY;
      const vz = moveX * -sinY + -moveZ * -cosY;
      const len = Math.hypot(vx, vz);
      if (len > 1e-4) {
        this.playerPos.x += (vx / len) * MAX_MOVE_SPEED * safeDt;
        this.playerPos.z += (vz / len) * MAX_MOVE_SPEED * safeDt;
        this.playerPos = resolveObstacleCollisions(this.playerPos, 0.55);
        const dist = Math.hypot(this.playerPos.x, this.playerPos.z);
        const envBound = ENVIRONMENTS[this.environmentId].roomHalfBound * 0.72;
        if (dist > envBound) {
          const s = envBound / dist;
          this.playerPos.x *= s;
          this.playerPos.z *= s;
        }
      }
    }

    // Check arena pickups
    for (const pk of this.pickups) {
      if (!pk.active && now >= pk.respawnAt) {
        pk.active = true;
        pk.respawnAt = 0;
      }
      if (pk.active && (this.hp < MAX_HEALTH || this.medkits < this.maxMedkits)) {
        const d = Math.hypot(this.playerPos.x - pk.position.x, this.playerPos.z - pk.position.z);
        if (d <= PICKUP_RADIUS) {
          pk.active = false;
          pk.respawnAt = now + PICKUP_RESPAWN_MS;
          if (this.hp < MAX_HEALTH) {
            this.hp = Math.min(MAX_HEALTH, this.hp + MEDKIT_HEAL_AMOUNT);
          } else {
            this.medkits = Math.min(this.maxMedkits, this.medkits + 1);
          }
          pickedUpMedkit = true;
        }
      }
    }

    if (this.drones.length === 0 && !this.waitingForNextWave && !this.ended) {
      this.waitingForNextWave = true;
      const creditsEarned = 80 + this.wave * 35 + this.waveHeadshots * 15;
      const xpEarned = 140 + this.wave * 55 + this.waveHeadshots * 25;
      waveCleared = {
        waveCleared: this.wave,
        nextWave: this.wave + 1,
        kills: this.waveKills,
        headshots: this.waveHeadshots,
        creditsEarned,
        xpEarned,
      };
      // If campaign mode (!endlessMode) finishes Wave 5, end match as victory
      if (!this.endlessMode && this.wave >= 5) {
        return {
          playerPos: { ...this.playerPos },
          drones: this.drones,
          enemyBolts: [],
          pickups: this.pickups,
          playerDamaged,
          pickedUpMedkit,
          kamikazeAlert: false,
          sniperChargeAlert: false,
          waveCleared,
          matchEnded: this.buildSummary('extracted', now),
        };
      }
    }

    const playerEye: Vec3 = {
      x: this.playerPos.x,
      y: this.playerPos.y + PLAYER_EYE_HEIGHT,
      z: this.playerPos.z,
    };

    const survivingDrones: SoloDrone[] = [];
    for (const drone of this.drones) {
      const spec = SOLO_DRONE_SPECS[drone.enemyClass];

      if (drone.enemyClass === 'kamikaze') {
        // High-speed direct dive toward player with proximity detonation
        const dx = playerEye.x - drone.position.x;
        const dy = playerEye.y - drone.position.y;
        const dz = playerEye.z - drone.position.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        drone.position.x += (dx / dist) * spec.speed * safeDt;
        drone.position.y += (dy / dist) * spec.speed * 0.7 * safeDt;
        drone.position.z += (dz / dist) * spec.speed * safeDt;

        if (dist < 6.0 && now - this.lastKamikazeBeepAt > 420) {
          this.lastKamikazeBeepAt = now;
          kamikazeAlert = true;
        }
        if (dist <= 1.35) {
          // Self-destruct blast!
          playerDamaged = true;
          this.lastDamagedAt = now;
          const sDmg = Math.min(this.shield, spec.damage);
          const hDmg = Math.max(0, spec.damage - sDmg);
          this.shield = Math.max(0, this.shield - sDmg);
          this.hp = Math.max(0, this.hp - hDmg);
          continue;
        }
        survivingDrones.push(drone);
        continue;
      }

      drone.orbitAngle += drone.orbitSpeed * safeDt;
      const bob =
        drone.enemyClass === 'swarm'
          ? Math.sin(now * 0.007 + drone.orbitAngle * 3) * 0.9
          : drone.enemyClass === 'interceptor'
            ? Math.sin(now * 0.004 + drone.orbitAngle * 2) * 1.1
            : drone.enemyClass === 'sniper'
              ? Math.sin(now * 0.0015 + drone.orbitAngle) * 0.25
              : Math.sin(now * 0.0022 + drone.orbitAngle) * 0.55;

      const radiusPulse =
        drone.enemyClass === 'interceptor' || drone.enemyClass === 'swarm'
          ? drone.orbitRadius + Math.cos(now * 0.0025 + drone.orbitAngle) * 1.8
          : drone.orbitRadius;

      const envMax = ENVIRONMENTS[this.environmentId].maxDroneRadius;
      const clampedR = Math.min(envMax, Math.max(3.2, radiusPulse));
      drone.position.x = this.playerPos.x + Math.cos(drone.orbitAngle) * clampedR;
      drone.position.z = this.playerPos.z + Math.sin(drone.orbitAngle) * clampedR;
      drone.position.y = Math.max(1.25, drone.baseHeight + bob);

      if (drone.enemyClass === 'sniper') {
        // 1.2s visible laser telegraph before firing high-damage shot
        if (!drone.telegraphUntil && now >= drone.nextShotAt - 1200) {
          drone.telegraphUntil = drone.nextShotAt;
          sniperChargeAlert = true;
        }
        if (drone.telegraphUntil && now >= drone.telegraphUntil) {
          drone.telegraphUntil = undefined;
          drone.nextShotAt = now + spec.fireIntervalMs + Math.random() * 900;
          const aimDir = normalizeVec3({
            x: playerEye.x - drone.position.x,
            y: playerEye.y - drone.position.y,
            z: playerEye.z - drone.position.z,
          });
          this.enemyBolts.push({
            id: `eb_snp_${now}_${Math.random()}`,
            position: { ...drone.position },
            velocity: scaleVec3(aimDir, 19),
            damage: spec.damage,
            expiresAt: now + 3000,
          });
        }
        survivingDrones.push(drone);
        continue;
      }

      if (now >= drone.nextShotAt) {
        drone.nextShotAt = now + spec.fireIntervalMs + Math.random() * 750;
        const aimDir = normalizeVec3({
          x: playerEye.x - drone.position.x + (Math.random() - 0.5) * 1.2,
          y: playerEye.y - drone.position.y + (Math.random() - 0.5) * 0.5,
          z: playerEye.z - drone.position.z + (Math.random() - 0.5) * 1.2,
        });

        const boltSpeed = drone.enemyClass === 'boss' ? 14 : 11;
        this.enemyBolts.push({
          id: `eb_${now}_${Math.random()}`,
          position: { ...drone.position },
          velocity: scaleVec3(aimDir, boltSpeed),
          damage: spec.damage,
          expiresAt: now + 3500,
        });
      }
      survivingDrones.push(drone);
    }
    this.drones = survivingDrones;

    const survivingBolts: SoloEnemyBolt[] = [];
    for (const bolt of this.enemyBolts) {
      if (now >= bolt.expiresAt) continue;
      bolt.position.x += bolt.velocity.x * safeDt;
      bolt.position.y += bolt.velocity.y * safeDt;
      bolt.position.z += bolt.velocity.z * safeDt;

      const distToPlayer = Math.hypot(
        bolt.position.x - playerEye.x,
        bolt.position.y - playerEye.y,
        bolt.position.z - playerEye.z
      );
      if (distToPlayer <= 1.05) {
        playerDamaged = true;
        this.lastDamagedAt = now;
        const sDmg = Math.min(this.shield, bolt.damage);
        const hDmg = Math.max(0, bolt.damage - sDmg);
        this.shield = Math.max(0, this.shield - sDmg);
        this.hp = Math.max(0, this.hp - hDmg);

        if (this.hp <= 0) {
          this.deaths += 1;
          this.streak = 0;
          this.lives -= 1;
          if (this.lives <= 0) {
            return {
              playerPos: { ...this.playerPos },
              drones: this.drones,
              enemyBolts: [],
              pickups: this.pickups,
              playerDamaged: true,
              pickedUpMedkit,
              kamikazeAlert,
              sniperChargeAlert,
              waveCleared: null,
              matchEnded: this.buildSummary('eliminated', now),
            };
          }
          this.hp = MAX_HEALTH;
          this.shield = MAX_SHIELD;
          this.medkits = STARTING_MEDKITS;
          this.waveBanner = `TACTICAL REBOOT // ${this.lives} REMAINING`;
          this.bannerClearAt = now + 2200;
        }
        continue;
      }
      survivingBolts.push(bolt);
    }
    this.enemyBolts = survivingBolts;

    return {
      playerPos: { ...this.playerPos },
      drones: this.drones,
      enemyBolts: this.enemyBolts,
      pickups: this.pickups,
      playerDamaged,
      pickedUpMedkit,
      kamikazeAlert,
      sniperChargeAlert,
      waveCleared,
      matchEnded: null,
    };
  }

  buildSummary(reason: 'eliminated' | 'extracted', now = Date.now()): MatchResultSummary {
    this.ended = true;
    const accuracyPct =
      this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;
    return {
      roomId: `solo_${this.startedAt}`,
      mode: 'solo',
      winnerTeam: reason === 'extracted' || this.wave > 1 ? 'cyan' : 'draw',
      mvpPlayerId: 'local',
      durationMs: now - this.startedAt,
      endedReason: reason,
      waveReached: this.wave,
      timestamp: now,
      players: [
        {
          playerId: 'local',
          callsign: 'OPERATOR',
          team: 'cyan',
          kills: this.kills,
          deaths: this.deaths,
          score: this.score,
          shotsFired: this.shotsFired,
          shotsHit: this.shotsHit,
          accuracyPct,
        },
      ],
    };
  }

  private spawnWave(wave: number, now: number): void {
    const env = ENVIRONMENTS[this.environmentId];
    const isBossWave = wave % 3 === 0 || wave === 5;
    const baseCount = wave === 1 ? 5 : isBossWave ? 3 : Math.min(8, 2 + wave);
    this.waveTotalEnemies = 0;

    const pushDrone = (variant: SoloDroneVariant, angle: number, radius: number, height: number, delayMs: number) => {
      const spec = SOLO_DRONE_SPECS[variant];
      const scale = wave > 5 ? 1 + (wave - 5) * 0.14 : 1;
      const maxHp = Math.round(spec.maxHp * scale);
      this.drones.push({
        id: `drone_${this.droneSeq++}`,
        enemyClass: variant,
        position: { x: Math.cos(angle) * radius, y: height, z: Math.sin(angle) * radius },
        orbitAngle: angle,
        orbitRadius: radius,
        baseHeight: height,
        orbitSpeed: (this.droneSeq % 2 === 0 ? 1 : -1) * (spec.speed / Math.max(3, radius)),
        hp: maxHp,
        maxHp,
        shield: spec.maxShield,
        maxShield: spec.maxShield,
        nextShotAt: now + delayMs,
        hitFlashUntil: 0,
      });
    };

    if (isBossWave) {
      pushDrone('boss', -Math.PI / 2, Math.min(env.maxDroneRadius, 7.6), 2.85, 1900);
    }

    // Core scouts / heavy / interceptors
    for (let i = 0; i < baseCount; i++) {
      let variant: SoloDroneVariant = 'scout';
      if (wave >= 2 && i % 3 === 1) variant = 'interceptor';
      if (wave >= 3 && i % 4 === 2) variant = 'sentinel';
      const angle = (i / baseCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const r = Math.min(env.maxDroneRadius, env.minDroneRadius + (i % 3) * 0.8);
      pushDrone(variant, angle, r, 1.7 + (i % 3) * 0.5, 1500 + i * 420);
    }

    // Wave 2+: Swarm cluster (3 agile flankers)
    if (wave >= 2) {
      const clusterBase = (Math.random() - 0.5) * Math.PI;
      const swarmCount = wave >= 4 ? 4 : 3;
      for (let i = 0; i < swarmCount; i++) {
        pushDrone('swarm', clusterBase + i * 0.28, env.minDroneRadius, 1.9 + (i % 2) * 0.4, 1600 + i * 250);
      }
    }

    // Wave 2+: Kamikaze rusher(s)
    if (wave >= 2) {
      const kCount = wave >= 4 ? 2 : 1;
      for (let i = 0; i < kCount; i++) {
        pushDrone('kamikaze', -Math.PI / 2 + (i === 0 ? -0.6 : 0.6), env.maxDroneRadius, 1.8, 999999);
      }
    }

    // Wave 3+: High-altitude Sniper drone(s) with 1.2s laser telegraph
    if (wave >= 3) {
      const sCount = wave >= 5 ? 2 : 1;
      for (let i = 0; i < sCount; i++) {
        pushDrone('sniper', -Math.PI * 0.75 + i * Math.PI * 0.5, env.maxDroneRadius, 3.25, 2900 + i * 1100);
      }
    }

    this.waveTotalEnemies = this.drones.length;
    this.waveBanner = isBossWave
      ? `WAVE ${wave} • BOSS DETECTED`
      : `WAVE ${wave} • ${this.waveTotalEnemies} DRONES`;
    this.bannerClearAt = now + 2600;
  }
}
