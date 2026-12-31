import { WEAPONS, WEAPON_ORDER, type WeaponId, type WeaponSpec } from '@lightwars/shared';

export type UpgradeStatKey = 'damage' | 'fireRate' | 'magSize' | 'reloadSpeed' | 'recoil';
export type WeaponUpgradeLevels = Record<UpgradeStatKey, number>;

export interface LocalProgression {
  version: 1;
  xp: number;
  credits: number;
  totalKills: number;
  totalHeadshots: number;
  totalWavesCleared: number;
  bestWave: number;
  highScore: number;
  matchesPlayed: number;
  weaponUpgrades: Record<WeaponId, WeaponUpgradeLevels>;
}

const STORAGE_KEY = 'di_progression_v1';
export const MAX_UPGRADE_TIER = 5;

export function emptyUpgrades(): WeaponUpgradeLevels {
  return { damage: 0, fireRate: 0, magSize: 0, reloadSpeed: 0, recoil: 0 };
}

export function createDefaultProgression(): LocalProgression {
  return {
    version: 1,
    xp: 0,
    credits: 250, // Small starter grant so players can try an upgrade early
    totalKills: 0,
    totalHeadshots: 0,
    totalWavesCleared: 0,
    bestWave: 1,
    highScore: 0,
    matchesPlayed: 0,
    weaponUpgrades: {
      pulse: emptyUpgrades(),
      blaster: emptyUpgrades(),
      scatter: emptyUpgrades(),
      rail: emptyUpgrades(),
      cannon: emptyUpgrades(),
    },
  };
}

function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function clampTier(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(MAX_UPGRADE_TIER, Math.floor(val)));
}

function clampInt(val: unknown, max = 10_000_000): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(max, Math.floor(val)));
}

function sanitizeProgression(raw: unknown): LocalProgression {
  const def = createDefaultProgression();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Record<string, unknown>;
  const rawUp = (r.weaponUpgrades && typeof r.weaponUpgrades === 'object'
    ? r.weaponUpgrades
    : {}) as Record<string, Record<string, unknown>>;

  const weaponUpgrades = { ...def.weaponUpgrades };
  for (const wId of WEAPON_ORDER) {
    const src = rawUp[wId];
    weaponUpgrades[wId] = src && typeof src === 'object'
      ? {
          damage: clampTier(src.damage),
          fireRate: clampTier(src.fireRate),
          magSize: clampTier(src.magSize),
          reloadSpeed: clampTier(src.reloadSpeed),
          recoil: clampTier(src.recoil),
        }
      : emptyUpgrades();
  }

  return {
    version: 1,
    xp: clampInt(r.xp),
    credits: clampInt(r.credits),
    totalKills: clampInt(r.totalKills),
    totalHeadshots: clampInt(r.totalHeadshots),
    totalWavesCleared: clampInt(r.totalWavesCleared),
    bestWave: Math.max(1, clampInt(r.bestWave, 999)),
    highScore: clampInt(r.highScore),
    matchesPlayed: clampInt(r.matchesPlayed),
    weaponUpgrades,
  };
}

export function loadProgression(): LocalProgression {
  if (typeof window === 'undefined') return createDefaultProgression();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgression();
    const parsed = JSON.parse(raw) as { data?: unknown; sig?: string };
    if (!parsed?.data || typeof parsed.sig !== 'string') {
      return createDefaultProgression();
    }
    const serialized = JSON.stringify(parsed.data);
    if (fnv1a(`di_salt_${serialized}`) !== parsed.sig) {
      // Tampered or corrupted checksum — reset safely
      return createDefaultProgression();
    }
    return sanitizeProgression(parsed.data);
  } catch {
    return createDefaultProgression();
  }
}

export function saveProgression(prog: LocalProgression): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = sanitizeProgression(prog);
    const serialized = JSON.stringify(clean);
    const sig = fnv1a(`di_salt_${serialized}`);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ data: clean, sig }));
  } catch {
    // ignore storage quota errors
  }
}

export function getLevelFromXp(xp: number): { level: number; progressPct: number } {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 200)) + 1;
  const baseXp = (level - 1) * (level - 1) * 200;
  const nextXp = level * level * 200;
  const progressPct = Math.max(0, Math.min(100, Math.round(((xp - baseXp) / Math.max(1, nextXp - baseXp)) * 100)));
  return { level, progressPct };
}

export function getUpgradeCost(currentTier: number): number {
  return 120 + Math.max(0, currentTier) * 90;
}

export function getUpgradedWeaponSpec(
  weaponId: WeaponId,
  upgrades?: WeaponUpgradeLevels
): WeaponSpec {
  const base = WEAPONS[weaponId];
  if (!upgrades) return base;
  return {
    ...base,
    damage: Math.round(base.damage * (1 + upgrades.damage * 0.09)),
    critDamage: Math.round(base.critDamage * (1 + upgrades.damage * 0.09)),
    fireIntervalMs: Math.max(55, Math.round(base.fireIntervalMs * (1 - upgrades.fireRate * 0.05))),
    magSize: Math.round(base.magSize * (1 + upgrades.magSize * 0.16)),
    reloadDurationMs: Math.max(500, Math.round(base.reloadDurationMs * (1 - upgrades.reloadSpeed * 0.07))),
    recoil: Math.max(0.015, Number((base.recoil * (1 - upgrades.recoil * 0.09)).toFixed(4))),
  };
}

export function purchaseWeaponUpgrade(
  prog: LocalProgression,
  weaponId: WeaponId,
  stat: UpgradeStatKey
): { ok: true; next: LocalProgression } | { ok: false; reason: string } {
  const curTier = prog.weaponUpgrades[weaponId]?.[stat] ?? 0;
  if (curTier >= MAX_UPGRADE_TIER) {
    return { ok: false, reason: 'Already at max tier.' };
  }
  const cost = getUpgradeCost(curTier);
  if (prog.credits < cost) {
    return { ok: false, reason: `Need ${cost} credits.` };
  }
  const next: LocalProgression = {
    ...prog,
    credits: prog.credits - cost,
    weaponUpgrades: {
      ...prog.weaponUpgrades,
      [weaponId]: {
        ...prog.weaponUpgrades[weaponId],
        [stat]: curTier + 1,
      },
    },
  };
  saveProgression(next);
  return { ok: true, next };
}
