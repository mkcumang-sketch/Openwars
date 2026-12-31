import { create } from 'zustand';
import type {
  HitConfirmEvent,
  KillFeedEvent,
  LeaderboardEntry,
  MatchResultSummary,
  NearbyCellStats,
  PlayerProfile,
  RoomNoticeEvent,
  RoomSnapshot,
  RoomSummary,
  ShotVisualEvent,
  WeaponId,
} from '@lightwars/shared';
import type { CameraStatus } from '../lib/camera';
import type { MotionStatus } from '../lib/motion';
import type { GpsStatus } from '../lib/geolocation';
import type { EnvironmentId } from '../game/assets/Environments';
import {
  claimAchievementLocal,
  claimDailyRewardLocal,
  loadProgression,
  purchaseWeaponUpgrade,
  saveProgression,
  type LocalProgression,
  type UpgradeStatKey,
} from '../lib/progression';

export type ScreenId =
  | 'splash'
  | 'auth'
  | 'lobby'
  | 'armory'
  | 'drone-database'
  | 'rewards'
  | 'credits'
  | 'profile'
  | 'solo-setup'
  | 'nearby'
  | 'matchmaking'
  | 'private'
  | 'waiting'
  | 'combat'
  | 'results'
  | 'leaderboard'
  | 'settings';

export type AimMode = 'hybrid' | 'touch' | 'joystick';
export type QualityMode = 'low' | 'medium' | 'high';
export type PopupKind =
  | 'info'
  | 'room'
  | 'kill'
  | 'headshot'
  | 'low-health'
  | 'ammo'
  | 'reload'
  | 'health'
  | 'weapon'
  | 'connection'
  | 'respawn';

export interface PopupNotification {
  id: string;
  kind: PopupKind;
  title: string;
  subtitle?: string;
  critical?: boolean;
  dedupeKey?: string;
  durationMs: number;
  createdAt: number;
}

export interface OperatorSession {
  id: string;
  callsign: string;
  isGuest: boolean;
  token: string;
}

export interface GameSettings {
  sensitivityX: number;
  sensitivityY: number;
  deadzoneDeg: number;
  aimMode: AimMode;
  quality: QualityMode;
  volume: number;
  musicVolume: number;
  voiceVolume: number;
  cameraEnabled: boolean;
  notificationsEnabled: boolean;
}

export interface WaveClearSummary {
  waveCleared: number;
  nextWave: number;
  kills: number;
  headshots: number;
  creditsEarned: number;
  xpEarned: number;
}

export interface SoloLiveState {
  wave: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  medkits: number;
  maxMedkits: number;
  healCooldownUntil: number;
  dodgeCooldownUntil: number;
  lives: number;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  score: number;
  kills: number;
  deaths: number;
  streak: number;
  shotsFired: number;
  shotsHit: number;
  enemiesRemaining: number;
  waveTotalEnemies: number;
  radarBlips: Array<{ id: string; dx: number; dy: number; isBoss: boolean }>;
  bossActive: boolean;
  bossName: string;
  bossHpPct: number;
  waveBanner: string | null;
}

interface GameStoreState {
  screen: ScreenId;
  paused: boolean;
  combatMode: 'solo' | 'multiplayer';
  operator: OperatorSession | null;
  settings: GameSettings;

  cameraStatus: CameraStatus;
  cameraError: string | null;
  motionStatus: MotionStatus;
  gpsStatus: GpsStatus;
  gpsError: string | null;
  geohashCell: string | null;

  socketConnected: boolean;
  pingMs: number | null;
  selectedWeapon: WeaponId;
  armoryReturnScreen: ScreenId;
  soloStartWave: number;
  selectedEnvironment: EnvironmentId;
  endlessMode: boolean;
  progression: LocalProgression;
  waveSummary: WaveClearSummary | null;

  roomSnapshot: RoomSnapshot | null;
  soloState: SoloLiveState | null;
  matchResult: MatchResultSummary | null;
  killFeed: KillFeedEvent[];
  roomNotices: RoomNoticeEvent[];
  recentShots: ShotVisualEvent[];
  hitMarker: { crit: boolean; hitZone: 'head' | 'body'; killed: boolean; timestamp: number } | null;
  damageIndicator: { angleRad: number; crit: boolean; timestamp: number } | null;
  damageFlashAt: number;
  healFlashAt: number;
  targetLocked: boolean;
  lockedTargetName: string | null;

  nearbyData: NearbyCellStats | null;
  publicRooms: RoomSummary[];
  leaderboard: LeaderboardEntry[];
  profile: PlayerProfile | null;
  bannerError: string | null;
  popups: PopupNotification[];

  setScreen: (screen: ScreenId) => void;
  openArmory: (returnScreen: ScreenId) => void;
  setPaused: (paused: boolean) => void;
  setCombatMode: (mode: 'solo' | 'multiplayer') => void;
  setOperator: (op: OperatorSession | null) => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  setCameraState: (status: CameraStatus, error?: string | null) => void;
  setMotionStatus: (status: MotionStatus) => void;
  setGpsState: (status: GpsStatus, geohashCell?: string | null, error?: string | null) => void;
  setSocketConnected: (connected: boolean) => void;
  setPingMs: (ms: number | null) => void;
  setSelectedWeapon: (weapon: WeaponId) => void;
  setSoloStartWave: (wave: number) => void;
  setSelectedEnvironment: (env: EnvironmentId) => void;
  setEndlessMode: (enabled: boolean) => void;
  setWaveSummary: (summary: WaveClearSummary | null) => void;
  awardSoloRewards: (delta: {
    xp: number;
    credits: number;
    kills?: number;
    headshots?: number;
    wavesCleared?: number;
    waveReached?: number;
    score?: number;
    completedMatch?: boolean;
  }) => void;
  buyUpgrade: (weaponId: WeaponId, stat: UpgradeStatKey) => { ok: boolean; reason?: string };
  claimDailyReward: () => { ok: boolean; creditsAdded?: number; streak?: number; reason?: string };
  claimAchievement: (achievementId: string) => { ok: boolean; creditsAdded?: number; reason?: string };
  setRoomSnapshot: (snap: RoomSnapshot | null) => void;
  setSoloState: (solo: SoloLiveState | null) => void;
  setMatchResult: (res: MatchResultSummary | null) => void;
  pushKillFeed: (ev: KillFeedEvent) => void;
  clearKillFeed: () => void;
  pushRoomNotice: (notice: RoomNoticeEvent) => void;
  pushShotEvent: (shot: ShotVisualEvent) => void;
  triggerHitMarker: (confirm: HitConfirmEvent) => void;
  triggerDamageIndicator: (angleRad: number, crit: boolean) => void;
  triggerDamageFlash: () => void;
  triggerHealFlash: () => void;
  setTargetLock: (locked: boolean, name?: string | null) => void;
  setNearbyData: (data: NearbyCellStats | null) => void;
  setPublicRooms: (rooms: RoomSummary[]) => void;
  setLeaderboard: (entries: LeaderboardEntry[]) => void;
  setProfile: (profile: PlayerProfile | null) => void;
  setBannerError: (err: string | null) => void;
  pushPopup: (opts: {
    kind: PopupKind;
    title: string;
    subtitle?: string;
    critical?: boolean;
    dedupeKey?: string;
    durationMs?: number;
  }) => void;
  dismissPopup: (idOrKey: string) => void;
}

const SETTINGS_STORAGE_KEY = 'lw_settings';

const DEFAULT_SETTINGS: GameSettings = {
  sensitivityX: 1.15,
  sensitivityY: 1.0,
  deadzoneDeg: 0.4,
  aimMode: 'hybrid',
  quality: 'medium',
  volume: 0.75,
  musicVolume: 0.35,
  voiceVolume: 0.65,
  cameraEnabled: false,
  notificationsEnabled: true,
};

function loadPersistedSettings(): GameSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      sensitivityX:
        typeof parsed.sensitivityX === 'number' ? Math.max(0.4, Math.min(2.4, parsed.sensitivityX)) : DEFAULT_SETTINGS.sensitivityX,
      sensitivityY:
        typeof parsed.sensitivityY === 'number' ? Math.max(0.4, Math.min(2.4, parsed.sensitivityY)) : DEFAULT_SETTINGS.sensitivityY,
      deadzoneDeg:
        typeof parsed.deadzoneDeg === 'number' ? Math.max(0, Math.min(2.5, parsed.deadzoneDeg)) : DEFAULT_SETTINGS.deadzoneDeg,
      aimMode:
        parsed.aimMode === 'hybrid' || parsed.aimMode === 'touch' || parsed.aimMode === 'joystick'
          ? parsed.aimMode
          : DEFAULT_SETTINGS.aimMode,
      quality:
        parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high'
          ? parsed.quality
          : DEFAULT_SETTINGS.quality,
      volume:
        typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : DEFAULT_SETTINGS.volume,
      musicVolume:
        typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : DEFAULT_SETTINGS.musicVolume,
      voiceVolume:
        typeof parsed.voiceVolume === 'number' ? Math.max(0, Math.min(1, parsed.voiceVolume)) : DEFAULT_SETTINGS.voiceVolume,
      cameraEnabled:
        typeof parsed.cameraEnabled === 'boolean' ? parsed.cameraEnabled : DEFAULT_SETTINGS.cameraEnabled,
      notificationsEnabled:
        typeof parsed.notificationsEnabled === 'boolean'
          ? parsed.notificationsEnabled
          : DEFAULT_SETTINGS.notificationsEnabled,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function savePersistedSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export const useGameStore = create<GameStoreState>((set) => ({
  screen: 'splash',
  paused: false,
  combatMode: 'solo',
  operator: null,
  settings: loadPersistedSettings(),

  cameraStatus: 'idle',
  cameraError: null,
  motionStatus: 'idle',
  gpsStatus: 'idle',
  gpsError: null,
  geohashCell: null,

  socketConnected: false,
  pingMs: null,
  selectedWeapon: 'pulse',
  armoryReturnScreen: 'lobby',
  soloStartWave: 1,
  selectedEnvironment: 'living_room',
  endlessMode: false,
  progression: loadProgression(),
  waveSummary: null,

  roomSnapshot: null,
  soloState: null,
  matchResult: null,
  killFeed: [],
  roomNotices: [],
  recentShots: [],
  hitMarker: null,
  damageIndicator: null,
  damageFlashAt: 0,
  healFlashAt: 0,
  targetLocked: false,
  lockedTargetName: null,

  nearbyData: null,
  publicRooms: [],
  leaderboard: [],
  profile: null,
  bannerError: null,
  popups: [],

  setScreen: (screen) => set({ screen, bannerError: null }),
  openArmory: (armoryReturnScreen) => set({ screen: 'armory', armoryReturnScreen, bannerError: null }),
  setPaused: (paused) => set({ paused }),
  setCombatMode: (combatMode) => set({ combatMode }),
  setOperator: (operator) => set({ operator }),
  updateSettings: (patch) =>
    set((s) => {
      const next = { ...s.settings, ...patch };
      savePersistedSettings(next);
      return { settings: next };
    }),
  setCameraState: (cameraStatus, cameraError = null) => set({ cameraStatus, cameraError }),
  setMotionStatus: (motionStatus) => set({ motionStatus }),
  setGpsState: (gpsStatus, geohashCell = null, gpsError = null) =>
    set({ gpsStatus, geohashCell, gpsError }),
  setSocketConnected: (socketConnected) => set({ socketConnected }),
  setPingMs: (pingMs) => set({ pingMs }),
  setSelectedWeapon: (selectedWeapon) => set({ selectedWeapon }),
  setSoloStartWave: (soloStartWave) => set({ soloStartWave }),
  setSelectedEnvironment: (selectedEnvironment) => set({ selectedEnvironment }),
  setEndlessMode: (endlessMode) => set({ endlessMode }),
  setWaveSummary: (waveSummary) => set({ waveSummary }),
  awardSoloRewards: (delta) =>
    set((s) => {
      const next: LocalProgression = {
        ...s.progression,
        xp: s.progression.xp + Math.max(0, Math.round(delta.xp)),
        credits: s.progression.credits + Math.max(0, Math.round(delta.credits)),
        totalKills: s.progression.totalKills + Math.max(0, Math.round(delta.kills ?? 0)),
        totalHeadshots: s.progression.totalHeadshots + Math.max(0, Math.round(delta.headshots ?? 0)),
        totalWavesCleared: s.progression.totalWavesCleared + Math.max(0, Math.round(delta.wavesCleared ?? 0)),
        bestWave: Math.max(s.progression.bestWave, delta.waveReached ?? 1),
        highScore: Math.max(s.progression.highScore, Math.round(delta.score ?? 0)),
        matchesPlayed: s.progression.matchesPlayed + (delta.completedMatch ? 1 : 0),
      };
      saveProgression(next);
      return { progression: next };
    }),
  buyUpgrade: (weaponId, stat) => {
    let outcome: { ok: boolean; reason?: string } = { ok: false };
    set((s) => {
      const res = purchaseWeaponUpgrade(s.progression, weaponId, stat);
      if (res.ok) {
        outcome = { ok: true };
        return { progression: res.next };
      }
      outcome = { ok: false, reason: res.reason };
      return s;
    });
    return outcome;
  },
  claimDailyReward: () => {
    let outcome: { ok: boolean; creditsAdded?: number; streak?: number; reason?: string } = { ok: false };
    set((s) => {
      const res = claimDailyRewardLocal(s.progression);
      if (res.ok) {
        outcome = { ok: true, creditsAdded: res.creditsAdded, streak: res.streak };
        return { progression: res.next };
      }
      outcome = { ok: false, reason: res.reason };
      return s;
    });
    return outcome;
  },
  claimAchievement: (achievementId) => {
    let outcome: { ok: boolean; creditsAdded?: number; reason?: string } = { ok: false };
    set((s) => {
      const res = claimAchievementLocal(s.progression, achievementId);
      if (res.ok) {
        outcome = { ok: true, creditsAdded: res.creditsAdded };
        return { progression: res.next };
      }
      outcome = { ok: false, reason: res.reason };
      return s;
    });
    return outcome;
  },
  setRoomSnapshot: (roomSnapshot) => set({ roomSnapshot }),
  setSoloState: (soloState) => set({ soloState }),
  setMatchResult: (matchResult) => set({ matchResult }),
  pushKillFeed: (ev) => set((s) => ({ killFeed: [ev, ...s.killFeed].slice(0, 5) })),
  clearKillFeed: () => set({ killFeed: [] }),
  pushRoomNotice: (notice) => set((s) => ({ roomNotices: [notice, ...s.roomNotices].slice(0, 4) })),
  pushShotEvent: (shot) => set((s) => ({ recentShots: [...s.recentShots.slice(-24), shot] })),
  triggerHitMarker: (confirm) =>
    set({
      hitMarker: {
        crit: confirm.crit,
        hitZone: confirm.hitZone,
        killed: confirm.killed,
        timestamp: Date.now(),
      },
    }),
  triggerDamageIndicator: (angleRad, crit) =>
    set({ damageIndicator: { angleRad, crit, timestamp: Date.now() } }),
  triggerDamageFlash: () => set({ damageFlashAt: Date.now() }),
  triggerHealFlash: () => set({ healFlashAt: Date.now() }),
  setTargetLock: (targetLocked, lockedTargetName = null) =>
    set({ targetLocked, lockedTargetName }),
  setNearbyData: (nearbyData) => set({ nearbyData }),
  setPublicRooms: (publicRooms) => set({ publicRooms }),
  setLeaderboard: (leaderboard) => set({ leaderboard }),
  setProfile: (profile) => set({ profile }),
  setBannerError: (bannerError) => set({ bannerError }),
  pushPopup: (opts) =>
    set((s) => {
      const now = Date.now();
      const filtered = opts.dedupeKey
        ? s.popups.filter((p) => p.dedupeKey !== opts.dedupeKey)
        : s.popups;
      const next: PopupNotification = {
        id: `p_${now}_${Math.random().toString(36).slice(2, 7)}`,
        kind: opts.kind,
        title: opts.title,
        subtitle: opts.subtitle,
        critical: opts.critical,
        dedupeKey: opts.dedupeKey,
        durationMs: opts.durationMs ?? 2500,
        createdAt: now,
      };
      return { popups: [next, ...filtered].slice(0, 6) };
    }),
  dismissPopup: (idOrKey) =>
    set((s) => ({
      popups: s.popups.filter((p) => p.id !== idOrKey && p.dedupeKey !== idOrKey),
    })),
}));
