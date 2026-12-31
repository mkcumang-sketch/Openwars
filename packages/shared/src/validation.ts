import { z } from 'zod';
import { MAX_ROOM_CAPACITY, MIN_ROOM_CAPACITY } from './constants.js';

export const WeaponIdSchema = z.enum(['pulse', 'blaster', 'cannon', 'rail', 'scatter']);
export const MultiplayerModeSchema = z.enum(['ffa', 'tdm']);
export const TeamIdSchema = z.enum(['cyan', 'crimson', 'none']);

export const GuestAuthSchema = z.object({
  callsign: z
    .string()
    .trim()
    .min(2)
    .max(18)
    .regex(/^[A-Za-z0-9_-]+$/, 'Callsign must use letters, numbers, - or _'),
});

export const RegisterAuthSchema = z.object({
  email: z.string().trim().email('Valid email address required').max(120),
  callsign: z
    .string()
    .trim()
    .min(2)
    .max(18)
    .regex(/^[A-Za-z0-9_-]+$/, 'Callsign must use letters, numbers, - or _'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const LoginAuthSchema = z.object({
  identifier: z.string().trim().min(2, 'Email or callsign required').max(120),
  password: z.string().min(1, 'Password required').max(128),
});

export const CreateRoomSchema = z.object({
  name: z.string().trim().min(2).max(32).default('Tactical Arena'),
  mode: MultiplayerModeSchema,
  isPrivate: z.boolean().default(true),
  isNearby: z.boolean().default(false),
  geohashCell: z
    .string()
    .regex(/^[0-9b-hjkmnp-z]{4,5}$/)
    .optional(),
  maxPlayers: z.number().int().min(MIN_ROOM_CAPACITY).max(MAX_ROOM_CAPACITY).default(6),
});

export const JoinRoomSchema = z.object({
  roomId: z.string().min(1).max(64).optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6}$/)
    .optional(),
});

export const RejoinRoomSchema = z.object({
  roomId: z.string().trim().min(1).max(64).optional(),
});

export const MatchmakingJoinSchema = z.object({
  mode: MultiplayerModeSchema,
  maxPlayers: z.number().int().min(MIN_ROOM_CAPACITY).max(MAX_ROOM_CAPACITY).default(6),
  isNearby: z.boolean().default(false),
  geohashCell: z
    .string()
    .regex(/^[0-9b-hjkmnp-z]{4,5}$/)
    .optional(),
  radiusKm: z.union([z.literal(5), z.literal(15)]).default(15),
});

export const NearbyRegisterSchema = z.object({
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  geohashCell: z
    .string()
    .regex(/^[0-9b-hjkmnp-z]{4,5}$/)
    .optional(),
  radiusKm: z.union([z.literal(5), z.literal(15)]).default(15),
});

export const Vec3Schema = z.object({
  x: z.number().finite().min(-100).max(100),
  y: z.number().finite().min(-100).max(100),
  z: z.number().finite().min(-100).max(100),
});

export const PlayerInputSchema = z.object({
  yaw: z.number().finite().min(-Math.PI * 4).max(Math.PI * 4),
  pitch: z.number().finite().min(-Math.PI / 2).max(Math.PI / 2),
  moveX: z.number().finite().min(-1).max(1),
  moveZ: z.number().finite().min(-1).max(1),
  seq: z.number().int().nonnegative(),
});

export const CombatFireSchema = z.object({
  weaponId: WeaponIdSchema,
  dir: Vec3Schema,
  targetHintId: z.string().max(64).optional(),
  clientTime: z.number().finite().nonnegative(),
  shotSeq: z.number().int().nonnegative().optional(),
});

export const CombatDodgeSchema = z.object({
  dirX: z.number().finite().min(-1).max(1),
  dirZ: z.number().finite().min(-1).max(1),
});

export const SelectTeamSchema = z.object({
  team: TeamIdSchema,
});

export const SelectWeaponSchema = z.object({
  weaponId: WeaponIdSchema,
});

export const SubmitSoloResultSchema = z
  .object({
    score: z.number().int().min(0).max(250_000),
    kills: z.number().int().min(0).max(1000),
    deaths: z.number().int().min(0).max(100),
    shotsFired: z.number().int().min(0).max(50_000),
    shotsHit: z.number().int().min(0).max(50_000),
    waveReached: z.number().int().min(1).max(200),
    durationMs: z.number().int().min(1000).max(7_200_000),
  })
  .refine((d) => d.shotsHit <= d.shotsFired, {
    message: 'shotsHit cannot exceed shotsFired',
    path: ['shotsHit'],
  });
