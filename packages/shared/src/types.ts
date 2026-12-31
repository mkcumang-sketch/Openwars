export type WeaponId = 'pulse' | 'blaster' | 'cannon' | 'rail' | 'scatter';

export type GameMode = 'solo' | 'ffa' | 'tdm';

export type TeamId = 'cyan' | 'crimson' | 'none';

export type MatchPhase = 'waiting' | 'countdown' | 'active' | 'ended';

export type EnemyClass = 'scout' | 'sentinel' | 'interceptor' | 'boss';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  code: string;
  damage: number;
  critDamage: number;
  pellets: number;
  spreadRad: number;
  magSize: number;
  fireIntervalMs: number;
  reloadDurationMs: number;
  range: number;
  projectileSpeed: number;
  recoil: number;
  color: string;
  description: string;
}

export interface EnemyClassSpec {
  enemyClass: EnemyClass;
  label: string;
  maxHp: number;
  maxShield: number;
  radius: number;
  speed: number;
  fireIntervalMs: number;
  damage: number;
  scoreValue: number;
  color: string;
}

export interface ArenaPickupState {
  id: string;
  kind: 'medkit';
  position: Vec3;
  active: boolean;
  respawnAt: number;
}

export interface PlayerState {
  id: string;
  callsign: string;
  team: TeamId;
  position: Vec3;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  medkits: number;
  maxMedkits: number;
  dodgeCooldownUntil: number;
  healCooldownUntil: number;
  weaponId: WeaponId;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadEndsAt: number;
  alive: boolean;
  respawnAt: number;
  spawnShieldUntil: number;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  streak: number;
  shotsFired: number;
  shotsHit: number;
  ready: boolean;
  connected: boolean;
}

export interface ArenaDroneState {
  id: string;
  enemyClass: EnemyClass;
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  alive: boolean;
  targetPlayerId: string | null;
}

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  mode: Exclude<GameMode, 'solo'>;
  isPrivate: boolean;
  isNearby: boolean;
  geohashCell: string | null;
  maxPlayers: number;
  playerCount: number;
  phase: MatchPhase;
  hostId: string;
}

export interface RoomSnapshot {
  roomId: string;
  code: string;
  name: string;
  mode: Exclude<GameMode, 'solo'>;
  isPrivate: boolean;
  isNearby: boolean;
  geohashCell: string | null;
  phase: MatchPhase;
  maxPlayers: number;
  hostId: string;
  countdownRemainingMs: number;
  matchRemainingMs: number;
  wave: number;
  players: PlayerState[];
  drones: ArenaDroneState[];
  pickups: ArenaPickupState[];
  teamScores: {
    cyan: number;
    crimson: number;
  };
  serverTime: number;
}

export interface ShotVisualEvent {
  id: string;
  shooterId: string;
  weaponId: WeaponId;
  origin: Vec3;
  dir: Vec3;
  endPoint: Vec3;
  hit: boolean;
  surface?: 'body' | 'wall' | 'ground';
  targetId?: string;
  timestamp: number;
}

export interface DamageDirectionEvent {
  attackerId: string;
  attackerPos: Vec3;
  damage: number;
  crit: boolean;
  killed: boolean;
  timestamp: number;
}

export interface HitConfirmEvent {
  targetId: string;
  targetName: string;
  damage: number;
  shieldDamage: number;
  hullDamage: number;
  crit: boolean;
  hitZone: 'head' | 'body';
  killed: boolean;
  remainingHp: number;
  remainingShield: number;
}

export interface HealConfirmEvent {
  playerId: string;
  amount: number;
  newHp: number;
  medkitsRemaining: number;
  source: 'kit' | 'pickup';
}

export interface RoomNoticeEvent {
  id: string;
  kind: 'join' | 'leave' | 'disconnect' | 'reconnect' | 'heal' | 'pickup';
  message: string;
  timestamp: number;
}

export interface KillFeedEvent {
  id: string;
  killerId: string;
  killerCallsign: string;
  victimId: string;
  victimCallsign: string;
  weaponId: WeaponId | 'drone';
  crit: boolean;
  timestamp: number;
}

export interface MatchResultPlayer {
  playerId: string;
  callsign: string;
  team: TeamId;
  kills: number;
  deaths: number;
  score: number;
  shotsFired: number;
  shotsHit: number;
  accuracyPct: number;
}

export interface MatchResultSummary {
  roomId: string;
  mode: GameMode;
  winnerTeam: TeamId | 'draw';
  mvpPlayerId: string | null;
  durationMs: number;
  endedReason: 'score_limit' | 'time_expired' | 'eliminated' | 'extracted';
  players: MatchResultPlayer[];
  waveReached?: number;
  timestamp: number;
}

export interface PlayerProfile {
  id: string;
  callsign: string;
  isGuest: boolean;
  rank: string;
  totalKills: number;
  totalDeaths: number;
  totalMatches: number;
  totalWins: number;
  totalScore: number;
  bestSoloWave: number;
  accuracyPct: number;
  recentMatches: Array<{
    id: string;
    mode: GameMode;
    score: number;
    kills: number;
    deaths: number;
    won: boolean;
    playedAt: string;
  }>;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  callsign: string;
  totalScore: number;
  totalKills: number;
  totalWins: number;
  accuracyPct: number;
  bestSoloWave: number;
}

export interface NearbyCellStats {
  geohashCell: string;
  neighborCells: string[];
  activeRooms: RoomSummary[];
  nearbyPlayersCount: number;
  radiusKm: 5 | 15;
}
