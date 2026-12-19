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

export type ScreenId =
  | 'splash'
  | 'auth'
  | 'lobby'
  | 'armory'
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
  cameraEnabled: boolean;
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

  roomSnapshot: RoomSnapshot | null;
  soloState: SoloLiveState | null;
  matchResult: MatchResultSummary | null;
  killFeed: KillFeedEvent[];
  roomNotices: RoomNoticeEvent[];
  recentShots: ShotVisualEvent[];
  hitMarker: { crit: boolean; hitZone: 'head' | 'body'; killed: boolean; timestamp: number } | null;
  damageFlashAt: number;
  healFlashAt: number;
  targetLocked: boolean;
  lockedTargetName: string | null;

  nearbyData: NearbyCellStats | null;
  publicRooms: RoomSummary[];
  leaderboard: LeaderboardEntry[];
  profile: PlayerProfile | null;
  bannerError: string | null;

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
  setRoomSnapshot: (snap: RoomSnapshot | null) => void;
  setSoloState: (solo: SoloLiveState | null) => void;
  setMatchResult: (res: MatchResultSummary | null) => void;
  pushKillFeed: (ev: KillFeedEvent) => void;
  clearKillFeed: () => void;
  pushRoomNotice: (notice: RoomNoticeEvent) => void;
  pushShotEvent: (shot: ShotVisualEvent) => void;
  triggerHitMarker: (confirm: HitConfirmEvent) => void;
  triggerDamageFlash: () => void;
  triggerHealFlash: () => void;
  setTargetLock: (locked: boolean, name?: string | null) => void;
  setNearbyData: (data: NearbyCellStats | null) => void;
  setPublicRooms: (rooms: RoomSummary[]) => void;
  setLeaderboard: (entries: LeaderboardEntry[]) => void;
  setProfile: (profile: PlayerProfile | null) => void;
  setBannerError: (err: string | null) => void;
}

const DEFAULT_SETTINGS: GameSettings = {
  sensitivityX: 1.15,
  sensitivityY: 1.0,
  deadzoneDeg: 0.4,
  aimMode: 'hybrid',
  quality: 'medium',
  volume: 0.75,
  musicVolume: 0.35,
  cameraEnabled: true,
};

export const useGameStore = create<GameStoreState>((set) => ({
  screen: 'splash',
  paused: false,
  combatMode: 'solo',
  operator: null,
  settings: DEFAULT_SETTINGS,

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

  roomSnapshot: null,
  soloState: null,
  matchResult: null,
  killFeed: [],
  roomNotices: [],
  recentShots: [],
  hitMarker: null,
  damageFlashAt: 0,
  healFlashAt: 0,
  targetLocked: false,
  lockedTargetName: null,

  nearbyData: null,
  publicRooms: [],
  leaderboard: [],
  profile: null,
  bannerError: null,

  setScreen: (screen) => set({ screen, bannerError: null }),
  openArmory: (armoryReturnScreen) => set({ screen: 'armory', armoryReturnScreen, bannerError: null }),
  setPaused: (paused) => set({ paused }),
  setCombatMode: (combatMode) => set({ combatMode }),
  setOperator: (operator) => set({ operator }),
  updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
  setCameraState: (cameraStatus, cameraError = null) => set({ cameraStatus, cameraError }),
  setMotionStatus: (motionStatus) => set({ motionStatus }),
  setGpsState: (gpsStatus, geohashCell = null, gpsError = null) =>
    set({ gpsStatus, geohashCell, gpsError }),
  setSocketConnected: (socketConnected) => set({ socketConnected }),
  setPingMs: (pingMs) => set({ pingMs }),
  setSelectedWeapon: (selectedWeapon) => set({ selectedWeapon }),
  setSoloStartWave: (soloStartWave) => set({ soloStartWave }),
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
  triggerDamageFlash: () => set({ damageFlashAt: Date.now() }),
  triggerHealFlash: () => set({ healFlashAt: Date.now() }),
  setTargetLock: (targetLocked, lockedTargetName = null) =>
    set({ targetLocked, lockedTargetName }),
  setNearbyData: (nearbyData) => set({ nearbyData }),
  setPublicRooms: (publicRooms) => set({ publicRooms }),
  setLeaderboard: (leaderboard) => set({ leaderboard }),
  setProfile: (profile) => set({ profile }),
  setBannerError: (bannerError) => set({ bannerError }),
}));
