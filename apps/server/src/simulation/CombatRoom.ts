import crypto from 'node:crypto';
import {
  ARENA_RADIUS,
  COUNTDOWN_MS,
  DODGE_COOLDOWN_MS,
  DODGE_IMPULSE_METERS,
  FFA_SCORE_LIMIT,
  MATCH_DURATION_MS,
  MAX_HEALTH,
  MAX_MEDKITS,
  MAX_MOVE_SPEED,
  MAX_SHIELD,
  MEDKIT_COOLDOWN_MS,
  MEDKIT_HEAL_AMOUNT,
  PICKUP_RADIUS,
  PICKUP_RESPAWN_MS,
  PLAYER_EYE_HEIGHT,
  PLAYER_HIT_RADIUS,
  RECONNECT_GRACE_MS,
  RESPAWN_MS,
  SERVER_HIT_TOLERANCE_RAD,
  SHIELD_REGEN_DELAY_MS,
  SHIELD_REGEN_PER_SEC,
  SPAWN_SHIELD_MS,
  STARTING_MEDKITS,
  TDM_SCORE_LIMIT,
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
  type DamageDirectionEvent,
  type GameMode,
  type HealConfirmEvent,
  type HitConfirmEvent,
  type KillFeedEvent,
  type MatchPhase,
  type MatchResultSummary,
  type PlayerState,
  type RoomSnapshot,
  type RoomSummary,
  type ShotVisualEvent,
  type TeamId,
  type Vec3,
  type WeaponId,
} from '@lightwars/shared';

interface InternalPlayer extends PlayerState {
  lastShotAt: number;
  lastShotSeq: number;
  lastDamagedAt: number;
  disconnectedAt: number | null;
  moveX: number;
  moveZ: number;
  lastInputSeq: number;
}

export interface FireResult {
  accepted: boolean;
  reason?: string;
  shots: ShotVisualEvent[];
  hits: Array<{ shooterId: string; confirm: HitConfirmEvent }>;
  damageEvents: Array<{ victimId: string; event: DamageDirectionEvent }>;
  kills: KillFeedEvent[];
  matchEnded?: MatchResultSummary;
}

function getSpawnPosition(index: number, total: number, team: TeamId): { pos: Vec3; yaw: number } {
  if (team === 'cyan') {
    const angle = -Math.PI / 2 + ((index % 6) - 2.5) * 0.35;
    const pos = { x: Math.cos(angle) * 10, y: 0, z: Math.sin(angle) * 10 };
    return { pos, yaw: Math.atan2(-pos.x, -pos.z) };
  }
  if (team === 'crimson') {
    const angle = Math.PI / 2 + ((index % 6) - 2.5) * 0.35;
    const pos = { x: Math.cos(angle) * 10, y: 0, z: Math.sin(angle) * 10 };
    return { pos, yaw: Math.atan2(-pos.x, -pos.z) };
  }
  const slot = (index / Math.max(1, total)) * Math.PI * 2;
  const pos = { x: Math.cos(slot) * 10.5, y: 0, z: Math.sin(slot) * 10.5 };
  return { pos, yaw: Math.atan2(-pos.x, -pos.z) };
}

function createInitialPickups(): ArenaPickupState[] {
  const coords: Array<[number, number]> = [
    [0, -15],
    [15, 0],
    [0, 15],
    [-15, 0],
  ];
  return coords.map(([x, z], i) => ({
    id: `pk_med_${i + 1}`,
    kind: 'medkit',
    position: { x, y: 0.7, z },
    active: true,
    respawnAt: 0,
  }));
}

export class CombatRoom {
  public readonly id: string;
  public readonly code: string;
  public readonly name: string;
  public readonly mode: Exclude<GameMode, 'solo'>;
  public readonly isPrivate: boolean;
  public readonly isNearby: boolean;
  public readonly geohashCell: string | null;
  public readonly maxPlayers: number;
  public hostId: string;
  public phase: MatchPhase = 'waiting';
  public wave = 1;
  public teamScores = { cyan: 0, crimson: 0 };

  private readonly players = new Map<string, InternalPlayer>();
  private pickups: ArenaPickupState[] = createInitialPickups();
  private countdownEndsAt = 0;
  private matchStartedAt = 0;
  private matchEndsAt = 0;
  private lastTickAt = Date.now();
  private endedSummary: MatchResultSummary | null = null;
  private onMatchEndCallback?: (summary: MatchResultSummary) => void;

  constructor(opts: {
    id: string;
    code: string;
    name: string;
    mode: Exclude<GameMode, 'solo'>;
    isPrivate: boolean;
    isNearby: boolean;
    geohashCell: string | null;
    maxPlayers: number;
    hostId: string;
    onMatchEnd?: (summary: MatchResultSummary) => void;
  }) {
    this.id = opts.id;
    this.code = opts.code;
    this.name = opts.name;
    this.mode = opts.mode;
    this.isPrivate = opts.isPrivate;
    this.isNearby = opts.isNearby;
    this.geohashCell = opts.geohashCell;
    this.maxPlayers = opts.maxPlayers;
    this.hostId = opts.hostId;
    this.onMatchEndCallback = opts.onMatchEnd;
  }

  get playerCount(): number {
    return this.players.size;
  }

  hasPlayer(playerId: string): boolean {
    return this.players.has(playerId);
  }

  isEmpty(): boolean {
    return this.players.size === 0;
  }

  getSummary(): RoomSummary {
    return {
      id: this.id,
      code: this.code,
      name: this.name,
      mode: this.mode,
      isPrivate: this.isPrivate,
      isNearby: this.isNearby,
      geohashCell: this.geohashCell,
      maxPlayers: this.maxPlayers,
      playerCount: this.players.size,
      phase: this.phase,
      hostId: this.hostId,
    };
  }

  addOrReconnectPlayer(
    playerId: string,
    callsign: string
  ): { ok: true; player: PlayerState; reconnected: boolean } | { ok: false; error: string } {
    const existing = this.players.get(playerId);
    if (existing) {
      const wasDisconnected = !existing.connected;
      existing.connected = true;
      existing.disconnectedAt = null;
      existing.callsign = callsign;
      return { ok: true, player: this.stripInternal(existing), reconnected: wasDisconnected };
    }

    if (this.players.size >= this.maxPlayers) {
      return { ok: false, error: 'Room is at maximum capacity.' };
    }

    if (this.phase === 'ended') {
      return { ok: false, error: 'Match has already ended.' };
    }

    const team = this.pickBalancedTeam();
    const spawn = getSpawnPosition(this.players.size, this.maxPlayers, team);
    const defaultWeapon: WeaponId = 'pulse';
    const weapon = WEAPONS[defaultWeapon];

    const player: InternalPlayer = {
      id: playerId,
      callsign,
      team,
      position: spawn.pos,
      yaw: spawn.yaw,
      pitch: 0,
      hp: MAX_HEALTH,
      maxHp: MAX_HEALTH,
      shield: MAX_SHIELD,
      maxShield: MAX_SHIELD,
      medkits: STARTING_MEDKITS,
      maxMedkits: MAX_MEDKITS,
      dodgeCooldownUntil: 0,
      healCooldownUntil: 0,
      weaponId: defaultWeapon,
      ammo: weapon.magSize,
      maxAmmo: weapon.magSize,
      isReloading: false,
      reloadEndsAt: 0,
      alive: true,
      respawnAt: 0,
      spawnShieldUntil: Date.now() + SPAWN_SHIELD_MS,
      kills: 0,
      deaths: 0,
      assists: 0,
      score: 0,
      streak: 0,
      shotsFired: 0,
      shotsHit: 0,
      ready: false,
      connected: true,
      lastShotAt: 0,
      lastShotSeq: -1,
      lastDamagedAt: 0,
      disconnectedAt: null,
      moveX: 0,
      moveZ: 0,
      lastInputSeq: 0,
    };

    this.players.set(playerId, player);
    if (!this.hostId || !this.players.has(this.hostId)) {
      this.hostId = playerId;
    }

    return { ok: true, player: this.stripInternal(player), reconnected: false };
  }

  markDisconnected(playerId: string, now = Date.now()): string | null {
    const p = this.players.get(playerId);
    if (!p) return null;
    p.connected = false;
    p.disconnectedAt = now;
    p.moveX = 0;
    p.moveZ = 0;
    return p.callsign;
  }

  removePlayer(playerId: string): string | null {
    const p = this.players.get(playerId);
    const callsign = p?.callsign ?? null;
    this.players.delete(playerId);
    if (this.hostId === playerId) {
      const nextHost =
        Array.from(this.players.values()).find((pl) => pl.connected) ??
        Array.from(this.players.values())[0];
      this.hostId = nextHost ? nextHost.id : '';
    }
    return callsign;
  }

  setTeam(playerId: string, team: TeamId): boolean {
    const p = this.players.get(playerId);
    if (!p || this.phase !== 'waiting') return false;
    if (this.mode === 'ffa') {
      p.team = 'none';
      return true;
    }
    if (team !== 'cyan' && team !== 'crimson') return false;
    p.team = team;
    return true;
  }

  setWeapon(playerId: string, weaponId: WeaponId): boolean {
    const p = this.players.get(playerId);
    if (!p) return false;
    const spec = WEAPONS[weaponId];
    p.weaponId = weaponId;
    p.maxAmmo = spec.magSize;
    p.ammo = spec.magSize;
    p.isReloading = false;
    p.reloadEndsAt = 0;
    return true;
  }

  setReady(playerId: string, ready: boolean): boolean {
    const p = this.players.get(playerId);
    if (!p || this.phase !== 'waiting') return false;
    p.ready = ready;
    return true;
  }

  startMatch(requesterId: string, now = Date.now()): { ok: true } | { ok: false; error: string } {
    if (this.phase !== 'waiting' && this.phase !== 'ended') {
      return { ok: false, error: 'Match is already running.' };
    }
    if (requesterId !== this.hostId) {
      return { ok: false, error: 'Only the room host can start the match.' };
    }
    if (this.players.size < 2) {
      return { ok: false, error: 'At least 2 players are required to start a multiplayer match.' };
    }

    this.resetForNewMatch(now);
    this.phase = 'countdown';
    this.countdownEndsAt = now + COUNTDOWN_MS;
    return { ok: true };
  }

  maybeAutoStartPublic(now = Date.now()): boolean {
    if (this.isPrivate || this.phase !== 'waiting') return false;
    if (this.players.size < 2) return false;
    const connectedPlayers = Array.from(this.players.values()).filter((p) => p.connected);
    if (connectedPlayers.length < 2) return false;
    const readyCount = connectedPlayers.filter((p) => p.ready).length;
    if (readyCount === connectedPlayers.length) {
      this.resetForNewMatch(now);
      this.phase = 'countdown';
      this.countdownEndsAt = now + COUNTDOWN_MS;
      return true;
    }
    return false;
  }

  applyInput(
    playerId: string,
    input: { yaw: number; pitch: number; moveX: number; moveZ: number; seq: number }
  ): void {
    const p = this.players.get(playerId);
    if (!p || !p.connected) return;
    if (input.seq < p.lastInputSeq) return;
    p.lastInputSeq = input.seq;
    p.yaw = input.yaw;
    p.pitch = clamp(input.pitch, -Math.PI * 0.48, Math.PI * 0.48);
    p.moveX = clamp(input.moveX, -1, 1);
    p.moveZ = clamp(input.moveZ, -1, 1);
  }

  handleReload(playerId: string, now = Date.now()): boolean {
    const p = this.players.get(playerId);
    if (!p || !p.alive || this.phase !== 'active') return false;
    const spec = WEAPONS[p.weaponId];
    if (p.isReloading || p.ammo >= spec.magSize) return false;
    p.isReloading = true;
    p.reloadEndsAt = now + spec.reloadDurationMs;
    return true;
  }

  handleHeal(
    playerId: string,
    now = Date.now()
  ): { ok: true; heal: HealConfirmEvent } | { ok: false; reason: string } {
    const p = this.players.get(playerId);
    if (!p || !p.connected) return { ok: false, reason: 'Player not in room' };
    if (this.phase !== 'active') return { ok: false, reason: 'Match not active' };
    if (!p.alive) return { ok: false, reason: 'Cannot heal while eliminated' };
    if (p.medkits <= 0) return { ok: false, reason: 'No health kits available' };
    if (p.hp >= p.maxHp) return { ok: false, reason: 'Health already at maximum' };
    if (now < p.healCooldownUntil) return { ok: false, reason: 'Health kit on cooldown' };

    const prevHp = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + MEDKIT_HEAL_AMOUNT);
    p.medkits -= 1;
    p.healCooldownUntil = now + MEDKIT_COOLDOWN_MS;

    return {
      ok: true,
      heal: {
        playerId: p.id,
        amount: Math.round(p.hp - prevHp),
        newHp: Math.round(p.hp),
        medkitsRemaining: p.medkits,
        source: 'kit',
      },
    };
  }

  handleDodge(
    playerId: string,
    dirX: number,
    dirZ: number,
    now = Date.now()
  ): { ok: true } | { ok: false; reason: string } {
    const p = this.players.get(playerId);
    if (!p || !p.connected) return { ok: false, reason: 'Player not in room' };
    if (this.phase !== 'active') return { ok: false, reason: 'Match not active' };
    if (!p.alive) return { ok: false, reason: 'Cannot dodge while eliminated' };
    if (now < p.dodgeCooldownUntil) return { ok: false, reason: 'Dodge recharging' };

    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    const rawX = Math.abs(dirX) < 0.05 && Math.abs(dirZ) < 0.05 ? 1 : dirX;
    const rawZ = Math.abs(dirX) < 0.05 && Math.abs(dirZ) < 0.05 ? 0 : dirZ;

    const worldVx = rawX * cosY + -rawZ * -sinY;
    const worldVz = rawX * -sinY + -rawZ * -cosY;
    const len = Math.hypot(worldVx, worldVz) || 1;

    p.position.x += (worldVx / len) * DODGE_IMPULSE_METERS;
    p.position.z += (worldVz / len) * DODGE_IMPULSE_METERS;
    const dist = Math.hypot(p.position.x, p.position.z);
    if (dist > ARENA_RADIUS) {
      const scale = ARENA_RADIUS / dist;
      p.position.x *= scale;
      p.position.z *= scale;
    }

    p.dodgeCooldownUntil = now + DODGE_COOLDOWN_MS;
    return { ok: true };
  }

  handleFire(
    playerId: string,
    payload: { weaponId: WeaponId; dir: Vec3; targetHintId?: string; clientTime: number; shotSeq?: number },
    now = Date.now()
  ): FireResult {
    const shooter = this.players.get(playerId);
    if (!shooter || !shooter.connected) {
      return { accepted: false, reason: 'Player not in room', shots: [], hits: [], damageEvents: [], kills: [] };
    }
    if (this.phase !== 'active') {
      return { accepted: false, reason: 'Match not active', shots: [], hits: [], damageEvents: [], kills: [] };
    }
    if (!shooter.alive) {
      return { accepted: false, reason: 'Player is respawning', shots: [], hits: [], damageEvents: [], kills: [] };
    }

    if (shooter.weaponId !== payload.weaponId) {
      return { accepted: false, reason: 'Weapon mismatch', shots: [], hits: [], damageEvents: [], kills: [] };
    }

    if (payload.shotSeq !== undefined && payload.shotSeq <= shooter.lastShotSeq) {
      return { accepted: false, reason: 'Duplicate shot sequence', shots: [], hits: [], damageEvents: [], kills: [] };
    }

    const weapon = WEAPONS[shooter.weaponId];
    if (shooter.isReloading) {
      if (now >= shooter.reloadEndsAt) {
        shooter.isReloading = false;
        shooter.ammo = weapon.magSize;
      } else {
        return { accepted: false, reason: 'Reloading', shots: [], hits: [], damageEvents: [], kills: [] };
      }
    }

    if (shooter.ammo <= 0) {
      return { accepted: false, reason: 'Magazine empty', shots: [], hits: [], damageEvents: [], kills: [] };
    }

    if (now - shooter.lastShotAt < weapon.fireIntervalMs * 0.88) {
      return { accepted: false, reason: 'Fire rate limit', shots: [], hits: [], damageEvents: [], kills: [] };
    }

    shooter.lastShotAt = now;
    if (payload.shotSeq !== undefined) {
      shooter.lastShotSeq = payload.shotSeq;
    }
    shooter.ammo -= 1;
    shooter.shotsFired += 1;

    const dir = normalizeVec3(payload.dir);
    const origin: Vec3 = {
      x: shooter.position.x,
      y: shooter.position.y + PLAYER_EYE_HEIGHT,
      z: shooter.position.z,
    };

    const shots: ShotVisualEvent[] = [];
    const hits: Array<{ shooterId: string; confirm: HitConfirmEvent }> = [];
    const damageEvents: Array<{ victimId: string; event: DamageDirectionEvent }> = [];
    const kills: KillFeedEvent[] = [];

    const pellets = weapon.pellets;
    for (let i = 0; i < pellets; i++) {
      const pelletDir =
        pellets === 1
          ? dir
          : normalizeVec3({
              x: dir.x + (Math.random() - 0.5) * weapon.spreadRad * 2,
              y: dir.y + (Math.random() - 0.5) * weapon.spreadRad * 2,
              z: dir.z + (Math.random() - 0.5) * weapon.spreadRad * 2,
            });

      const wallHit = rayArenaObstaclesDistance(origin, pelletDir, weapon.range);
      let bestTarget: InternalPlayer | null = null;
      let bestDist = wallHit ? wallHit.distance : weapon.range;
      let bestCrit = false;
      let bestHitZone: 'head' | 'body' = 'body';

      for (const candidate of this.players.values()) {
        if (candidate.id === shooter.id) continue;
        if (!candidate.alive || !candidate.connected) continue;
        if (now < candidate.spawnShieldUntil) continue;
        if (this.mode === 'tdm' && candidate.team === shooter.team && shooter.team !== 'none') {
          continue;
        }

        // Distinct Head (y + 1.62) and Body (y + 0.98) hit zones matching 3D avatar model
        const headCenter: Vec3 = {
          x: candidate.position.x,
          y: candidate.position.y + 1.62,
          z: candidate.position.z,
        };
        const bodyCenter: Vec3 = {
          x: candidate.position.x,
          y: candidate.position.y + 0.98,
          z: candidate.position.z,
        };

        const headHit = rayConeHitsSphere(
          origin,
          pelletDir,
          headCenter,
          0.34,
          bestDist,
          SERVER_HIT_TOLERANCE_RAD * 0.55
        );
        const bodyHit = rayConeHitsSphere(
          origin,
          pelletDir,
          bodyCenter,
          PLAYER_HIT_RADIUS * 0.72,
          bestDist,
          SERVER_HIT_TOLERANCE_RAD
        );

        const chosen = headHit ?? bodyHit;
        const zone: 'head' | 'body' = headHit ? 'head' : 'body';

        if (chosen && chosen.distance < bestDist) {
          bestDist = chosen.distance;
          bestTarget = candidate;
          bestCrit = zone === 'head' || chosen.isCenterCrit;
          bestHitZone = zone;
        }
      }

      const endPoint = addVec3(origin, scaleVec3(pelletDir, bestDist));
      shots.push({
        id: crypto.randomUUID(),
        shooterId: shooter.id,
        weaponId: shooter.weaponId,
        origin,
        dir: pelletDir,
        endPoint,
        hit: bestTarget !== null,
        surface: bestTarget ? 'body' : wallHit?.surface,
        targetId: bestTarget?.id,
        timestamp: now,
      });

      if (bestTarget) {
        shooter.shotsHit += 1;
        const baseDmg = bestCrit ? weapon.critDamage : weapon.damage;
        const rawDmg = computeWeaponDamageWithFalloff(baseDmg, bestDist, weapon.range, shooter.weaponId);
        const shieldDmg = Math.min(bestTarget.shield, rawDmg);
        const hullDmg = Math.max(0, rawDmg - shieldDmg);

        bestTarget.shield = Math.max(0, bestTarget.shield - shieldDmg);
        bestTarget.hp = Math.max(0, bestTarget.hp - hullDmg);
        bestTarget.lastDamagedAt = now;

        const killed = bestTarget.hp <= 0;
        damageEvents.push({
          victimId: bestTarget.id,
          event: {
            attackerId: shooter.id,
            attackerPos: { ...shooter.position },
            damage: rawDmg,
            crit: bestCrit,
            killed,
            timestamp: now,
          },
        });
        if (killed) {
          bestTarget.alive = false;
          bestTarget.deaths += 1;
          bestTarget.streak = 0;
          bestTarget.respawnAt = now + RESPAWN_MS;

          shooter.kills += 1;
          shooter.streak += 1;
          const streakBonus = Math.min(100, (shooter.streak - 1) * 25);
          shooter.score += 100 + (bestCrit ? 25 : 0) + streakBonus;

          if (this.mode === 'tdm' && (shooter.team === 'cyan' || shooter.team === 'crimson')) {
            this.teamScores[shooter.team] += 1;
          }

          kills.push({
            id: crypto.randomUUID(),
            killerId: shooter.id,
            killerCallsign: shooter.callsign,
            victimId: bestTarget.id,
            victimCallsign: bestTarget.callsign,
            weaponId: shooter.weaponId,
            crit: bestCrit,
            timestamp: now,
          });
        } else {
          shooter.score += Math.round(rawDmg * 0.5);
        }

        hits.push({
          shooterId: shooter.id,
          confirm: {
            targetId: bestTarget.id,
            targetName: bestTarget.callsign,
            damage: rawDmg,
            shieldDamage: shieldDmg,
            hullDamage: hullDmg,
            crit: bestCrit,
            hitZone: bestHitZone,
            killed,
            remainingHp: bestTarget.hp,
            remainingShield: bestTarget.shield,
          },
        });
      }
    }

    if (shooter.ammo <= 0) {
      shooter.isReloading = true;
      shooter.reloadEndsAt = now + weapon.reloadDurationMs;
    }

    const ended = this.checkScoreWin(now);
    return {
      accepted: true,
      shots,
      hits,
      damageEvents,
      kills,
      matchEnded: ended ?? undefined,
    };
  }

  tick(now = Date.now()): {
    matchEnded: MatchResultSummary | null;
    pickupEvents: HealConfirmEvent[];
  } {
    const dt = clamp((now - this.lastTickAt) / 1000, 0.001, 0.25);
    this.lastTickAt = now;
    const pickupEvents: HealConfirmEvent[] = [];

    for (const [pid, p] of this.players.entries()) {
      if (!p.connected && p.disconnectedAt && now - p.disconnectedAt > RECONNECT_GRACE_MS) {
        this.removePlayer(pid);
      }
    }

    if (this.phase === 'countdown' && now >= this.countdownEndsAt) {
      this.phase = 'active';
      this.matchStartedAt = now;
      this.matchEndsAt = now + MATCH_DURATION_MS;
    }

    if (this.phase === 'active') {
      // Respawn arena health-kit pickups
      for (const pk of this.pickups) {
        if (!pk.active && now >= pk.respawnAt) {
          pk.active = true;
          pk.respawnAt = 0;
        }
      }

      for (const p of this.players.values()) {
        if (p.isReloading && now >= p.reloadEndsAt) {
          p.isReloading = false;
          p.ammo = WEAPONS[p.weaponId].magSize;
        }

        if (!p.alive && now >= p.respawnAt) {
          const spawn = getSpawnPosition(Math.floor(Math.random() * 12), this.maxPlayers, p.team);
          p.alive = true;
          p.hp = MAX_HEALTH;
          p.shield = MAX_SHIELD;
          p.medkits = STARTING_MEDKITS;
          p.position = spawn.pos;
          p.spawnShieldUntil = now + SPAWN_SHIELD_MS;
          p.ammo = WEAPONS[p.weaponId].magSize;
          p.isReloading = false;
        }

        if (p.alive && p.shield < p.maxShield && now - p.lastDamagedAt >= SHIELD_REGEN_DELAY_MS) {
          p.shield = Math.min(p.maxShield, p.shield + SHIELD_REGEN_PER_SEC * dt);
        }

        if (p.alive && p.connected && (p.moveX !== 0 || p.moveZ !== 0)) {
          const sinY = Math.sin(p.yaw);
          const cosY = Math.cos(p.yaw);
          const worldVx = p.moveX * cosY + -p.moveZ * -sinY;
          const worldVz = p.moveX * -sinY + -p.moveZ * -cosY;
          const len = Math.hypot(worldVx, worldVz);
          if (len > 1e-4) {
            p.position.x += (worldVx / len) * MAX_MOVE_SPEED * dt;
            p.position.z += (worldVz / len) * MAX_MOVE_SPEED * dt;
            p.position = resolveObstacleCollisions(p.position, 0.55);
            const distFromCenter = Math.hypot(p.position.x, p.position.z);
            if (distFromCenter > ARENA_RADIUS) {
              const scale = ARENA_RADIUS / distFromCenter;
              p.position.x *= scale;
              p.position.z *= scale;
            }
          }
        }

        // Authoritative arena medkit pickup check (atomic, prevents duplicate pickup)
        if (p.alive && p.connected) {
          for (const pk of this.pickups) {
            if (!pk.active) continue;
            const d = Math.hypot(p.position.x - pk.position.x, p.position.z - pk.position.z);
            if (d <= PICKUP_RADIUS && (p.hp < p.maxHp || p.medkits < p.maxMedkits)) {
              pk.active = false;
              pk.respawnAt = now + PICKUP_RESPAWN_MS;
              let healed = 0;
              if (p.hp < p.maxHp) {
                const prev = p.hp;
                p.hp = Math.min(p.maxHp, p.hp + MEDKIT_HEAL_AMOUNT);
                healed = Math.round(p.hp - prev);
              } else {
                p.medkits = Math.min(p.maxMedkits, p.medkits + 1);
              }
              pickupEvents.push({
                playerId: p.id,
                amount: healed,
                newHp: Math.round(p.hp),
                medkitsRemaining: p.medkits,
                source: 'pickup',
              });
            }
          }
        }
      }

      if (now >= this.matchEndsAt) {
        return { matchEnded: this.finishMatch('time_expired', now), pickupEvents };
      }
    }

    return { matchEnded: null, pickupEvents };
  }

  getSnapshot(now = Date.now()): RoomSnapshot {
    return {
      roomId: this.id,
      code: this.code,
      name: this.name,
      mode: this.mode,
      isPrivate: this.isPrivate,
      isNearby: this.isNearby,
      geohashCell: this.geohashCell,
      phase: this.phase,
      maxPlayers: this.maxPlayers,
      hostId: this.hostId,
      countdownRemainingMs:
        this.phase === 'countdown' ? Math.max(0, this.countdownEndsAt - now) : 0,
      matchRemainingMs:
        this.phase === 'active'
          ? Math.max(0, this.matchEndsAt - now)
          : this.phase === 'waiting' || this.phase === 'countdown'
            ? MATCH_DURATION_MS
            : 0,
      wave: this.wave,
      players: Array.from(this.players.values()).map((p) => this.stripInternal(p)),
      drones: [],
      pickups: this.pickups.map((pk) => ({ ...pk, position: { ...pk.position } })),
      teamScores: { ...this.teamScores },
      serverTime: now,
    };
  }

  private checkScoreWin(now: number): MatchResultSummary | null {
    if (this.mode === 'tdm') {
      if (this.teamScores.cyan >= TDM_SCORE_LIMIT || this.teamScores.crimson >= TDM_SCORE_LIMIT) {
        return this.finishMatch('score_limit', now);
      }
    } else {
      for (const p of this.players.values()) {
        if (p.kills >= FFA_SCORE_LIMIT) {
          return this.finishMatch('score_limit', now);
        }
      }
    }
    return null;
  }

  private finishMatch(
    reason: 'score_limit' | 'time_expired',
    now: number
  ): MatchResultSummary {
    if (this.endedSummary) return this.endedSummary;
    this.phase = 'ended';

    const playerSummaries = Array.from(this.players.values())
      .map((p) => ({
        playerId: p.id,
        callsign: p.callsign,
        team: p.team,
        kills: p.kills,
        deaths: p.deaths,
        score: p.score,
        shotsFired: p.shotsFired,
        shotsHit: p.shotsHit,
        accuracyPct: p.shotsFired > 0 ? Math.round((p.shotsHit / p.shotsFired) * 100) : 0,
      }))
      .sort((a, b) => b.score - a.score || b.kills - a.kills);

    let winnerTeam: TeamId | 'draw' = 'draw';
    if (this.mode === 'tdm') {
      if (this.teamScores.cyan > this.teamScores.crimson) winnerTeam = 'cyan';
      else if (this.teamScores.crimson > this.teamScores.cyan) winnerTeam = 'crimson';
    } else if (playerSummaries.length > 0) {
      winnerTeam = 'none';
    }

    const summary: MatchResultSummary = {
      roomId: this.id,
      mode: this.mode,
      winnerTeam,
      mvpPlayerId: playerSummaries[0]?.playerId ?? null,
      durationMs: this.matchStartedAt > 0 ? now - this.matchStartedAt : 0,
      endedReason: reason,
      players: playerSummaries,
      timestamp: now,
    };

    this.endedSummary = summary;
    this.onMatchEndCallback?.(summary);
    return summary;
  }

  private resetForNewMatch(now: number): void {
    this.endedSummary = null;
    this.teamScores = { cyan: 0, crimson: 0 };
    this.pickups = createInitialPickups();
    let idx = 0;
    for (const p of this.players.values()) {
      const spawn = getSpawnPosition(idx++, this.maxPlayers, p.team);
      p.position = spawn.pos;
      p.yaw = spawn.yaw;
      p.pitch = 0;
      p.hp = MAX_HEALTH;
      p.shield = MAX_SHIELD;
      p.medkits = STARTING_MEDKITS;
      p.dodgeCooldownUntil = 0;
      p.healCooldownUntil = 0;
      p.ammo = WEAPONS[p.weaponId].magSize;
      p.isReloading = false;
      p.alive = true;
      p.spawnShieldUntil = now + COUNTDOWN_MS + SPAWN_SHIELD_MS;
      p.kills = 0;
      p.deaths = 0;
      p.assists = 0;
      p.score = 0;
      p.streak = 0;
      p.shotsFired = 0;
      p.shotsHit = 0;
      p.ready = false;
    }
  }

  private pickBalancedTeam(): TeamId {
    if (this.mode === 'ffa') return 'none';
    let cyanCount = 0;
    let crimsonCount = 0;
    for (const p of this.players.values()) {
      if (p.team === 'cyan') cyanCount++;
      else if (p.team === 'crimson') crimsonCount++;
    }
    return cyanCount <= crimsonCount ? 'cyan' : 'crimson';
  }

  private stripInternal(p: InternalPlayer): PlayerState {
    return {
      id: p.id,
      callsign: p.callsign,
      team: p.team,
      position: { ...p.position },
      yaw: p.yaw,
      pitch: p.pitch,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      shield: Math.round(p.shield),
      maxShield: p.maxShield,
      medkits: p.medkits,
      maxMedkits: p.maxMedkits,
      dodgeCooldownUntil: p.dodgeCooldownUntil,
      healCooldownUntil: p.healCooldownUntil,
      weaponId: p.weaponId,
      ammo: p.ammo,
      maxAmmo: p.maxAmmo,
      isReloading: p.isReloading,
      reloadEndsAt: p.reloadEndsAt,
      alive: p.alive,
      respawnAt: p.respawnAt,
      spawnShieldUntil: p.spawnShieldUntil,
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      score: p.score,
      streak: p.streak,
      shotsFired: p.shotsFired,
      shotsHit: p.shotsHit,
      ready: p.ready,
      connected: p.connected,
    };
  }
}
