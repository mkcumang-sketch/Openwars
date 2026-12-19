import type { EnemyClass, EnemyClassSpec, WeaponId, WeaponSpec } from './types.js';

export const ARENA_RADIUS = 22;
export const PLAYER_EYE_HEIGHT = 1.6;
export const PLAYER_HIT_RADIUS = 0.9;
export const MAX_MOVE_SPEED = 4.6;
export const TICK_RATE_HZ = 20;
export const TICK_MS = 1000 / TICK_RATE_HZ;
export const COUNTDOWN_MS = 3_000;
export const MATCH_DURATION_MS = 180_000;
export const RESPAWN_MS = 3_500;
export const SPAWN_SHIELD_MS = 1_500;
export const MAX_HEALTH = 100;
export const MAX_SHIELD = 60;
export const SHIELD_REGEN_DELAY_MS = 4_000;
export const SHIELD_REGEN_PER_SEC = 14;
export const STARTING_MEDKITS = 1;
export const MAX_MEDKITS = 2;
export const MEDKIT_HEAL_AMOUNT = 45;
export const MEDKIT_COOLDOWN_MS = 1_500;
export const PICKUP_RADIUS = 2.4;
export const PICKUP_RESPAWN_MS = 18_000;
export const DODGE_COOLDOWN_MS = 1_800;
export const DODGE_IMPULSE_METERS = 3.8;
export const FFA_SCORE_LIMIT = 20;
export const TDM_SCORE_LIMIT = 30;
export const MIN_ROOM_CAPACITY = 2;
export const MAX_ROOM_CAPACITY = 12;
export const RECONNECT_GRACE_MS = 20_000;
export const TARGET_LOCK_CONE_RAD = (4.5 * Math.PI) / 180;
export const SERVER_HIT_TOLERANCE_RAD = (5.5 * Math.PI) / 180;

export const WEAPON_ORDER: WeaponId[] = ['pulse', 'blaster', 'cannon', 'rail', 'scatter'];

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  pulse: {
    id: 'pulse',
    name: 'VX-9 Assault Rifle',
    code: 'VX-9',
    damage: 22,
    critDamage: 36,
    pellets: 1,
    spreadRad: 0.012,
    magSize: 20,
    fireIntervalMs: 165,
    reloadDurationMs: 1300,
    range: 46,
    projectileSpeed: 72,
    recoil: 0.075,
    color: '#00E5FF',
    description: 'Assault Rifle · Balanced fire rate, medium recoil and damage.',
  },
  blaster: {
    id: 'blaster',
    name: 'RX-12 Tactical SMG',
    code: 'RX-12',
    damage: 13,
    critDamage: 21,
    pellets: 1,
    spreadRad: 0.028,
    magSize: 32,
    fireIntervalMs: 90,
    reloadDurationMs: 1200,
    range: 34,
    projectileSpeed: 78,
    recoil: 0.055,
    color: '#10F5A0',
    description: 'SMG · High fire rate, lower per-shot damage, continuous climb.',
  },
  scatter: {
    id: 'scatter',
    name: 'ARC-4 Combat Shotgun',
    code: 'ARC-4',
    damage: 12,
    critDamage: 18,
    pellets: 6,
    spreadRad: 0.08,
    magSize: 8,
    fireIntervalMs: 580,
    reloadDurationMs: 1650,
    range: 22,
    projectileSpeed: 58,
    recoil: 0.135,
    color: '#FFB020',
    description: 'Shotgun · 6-pellet short-range spread with high close-range damage.',
  },
  rail: {
    id: 'rail',
    name: 'HELIO-X Sniper Rifle',
    code: 'HX-1',
    damage: 70,
    critDamage: 110,
    pellets: 1,
    spreadRad: 0.0015,
    magSize: 5,
    fireIntervalMs: 920,
    reloadDurationMs: 2050,
    range: 75,
    projectileSpeed: 115,
    recoil: 0.14,
    color: '#FF3355',
    description: 'Sniper · Slow precision fire with optical ADS scope zoom.',
  },
  cannon: {
    id: 'cannon',
    name: 'TITAN-7 Energy Rifle',
    code: 'TT-7',
    damage: 54,
    critDamage: 84,
    pellets: 1,
    spreadRad: 0.006,
    magSize: 6,
    fireIntervalMs: 680,
    reloadDurationMs: 1850,
    range: 52,
    projectileSpeed: 64,
    recoil: 0.145,
    color: '#FF7A00',
    description: 'Energy Rifle · High-energy plasma discharges with thermal vent reload.',
  },
};

export const ENEMY_SPECS: Record<EnemyClass, EnemyClassSpec> = {
  scout: {
    enemyClass: 'scout',
    label: 'Recon Scout',
    maxHp: 45,
    maxShield: 0,
    radius: 0.72,
    speed: 4.2,
    fireIntervalMs: 2600,
    damage: 10,
    scoreValue: 100,
    color: '#FF3355',
  },
  sentinel: {
    enemyClass: 'sentinel',
    label: 'Aegis Sentinel',
    maxHp: 95,
    maxShield: 50,
    radius: 1.0,
    speed: 2.4,
    fireIntervalMs: 2200,
    damage: 16,
    scoreValue: 220,
    color: '#FFB020',
  },
  interceptor: {
    enemyClass: 'interceptor',
    label: 'Valkyrie Interceptor',
    maxHp: 60,
    maxShield: 25,
    radius: 0.82,
    speed: 5.8,
    fireIntervalMs: 1950,
    damage: 14,
    scoreValue: 175,
    color: '#FF5E7E',
  },
  boss: {
    enemyClass: 'boss',
    label: 'NEXUS-09 Overlord',
    maxHp: 420,
    maxShield: 220,
    radius: 1.85,
    speed: 1.9,
    fireIntervalMs: 1350,
    damage: 22,
    scoreValue: 1000,
    color: '#FF1744',
  },
};

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
