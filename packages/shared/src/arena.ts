import type { Vec3, WeaponId } from './types.js';
import { clamp } from './math.js';

export interface ArenaObstacle {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
}

/**
 * Deterministic tactical cover layout shared by SoloEngine, CombatRoom, and CombatCanvas.
 * Leaves center (0,0) and outer spawn ring clear while providing real line-of-sight cover.
 */
export const ARENA_OBSTACLES: readonly ArenaObstacle[] = [
  { id: 'cover_ne', x: 3.2, z: -3.2, halfW: 1.1, halfD: 0.65, height: 2.2 },
  { id: 'cover_nw', x: -3.2, z: -3.2, halfW: 1.1, halfD: 0.65, height: 2.2 },
  { id: 'cover_se', x: 3.2, z: 3.2, halfW: 1.1, halfD: 0.65, height: 2.2 },
  { id: 'cover_sw', x: -3.2, z: 3.2, halfW: 1.1, halfD: 0.65, height: 2.2 },
  { id: 'pillar_ne', x: 11.2, z: -11.2, halfW: 0.9, halfD: 0.9, height: 3.1 },
  { id: 'pillar_nw', x: -11.2, z: -11.2, halfW: 0.9, halfD: 0.9, height: 3.1 },
  { id: 'pillar_se', x: 11.2, z: 11.2, halfW: 0.9, halfD: 0.9, height: 3.1 },
  { id: 'pillar_sw', x: -11.2, z: 11.2, halfW: 0.9, halfD: 0.9, height: 3.1 },
];

/**
 * Ray-AABB intersection against all arena cover obstacles + floor plane (y = 0).
 * Returns the closest hit distance <= maxDist, or null if unobstructed.
 */
export function rayArenaObstaclesDistance(
  origin: Vec3,
  dir: Vec3,
  maxDist: number
): { distance: number; surface: 'wall' | 'ground' } | null {
  let closestDist = maxDist;
  let closestSurface: 'wall' | 'ground' | null = null;

  // Floor plane intersection (y = 0)
  if (dir.y < -1e-4 && origin.y > 0) {
    const tFloor = -origin.y / dir.y;
    if (tFloor > 0.05 && tFloor < closestDist) {
      closestDist = tFloor;
      closestSurface = 'ground';
    }
  }

  for (const obs of ARENA_OBSTACLES) {
    const minX = obs.x - obs.halfW;
    const maxX = obs.x + obs.halfW;
    const minY = 0;
    const maxY = obs.height;
    const minZ = obs.z - obs.halfD;
    const maxZ = obs.z + obs.halfD;

    let tmin = 0;
    let tmax = closestDist;

    // X slab
    if (Math.abs(dir.x) < 1e-8) {
      if (origin.x < minX || origin.x > maxX) continue;
    } else {
      const invX = 1 / dir.x;
      let t1 = (minX - origin.x) * invX;
      let t2 = (maxX - origin.x) * invX;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Y slab
    if (Math.abs(dir.y) < 1e-8) {
      if (origin.y < minY || origin.y > maxY) continue;
    } else {
      const invY = 1 / dir.y;
      let t1 = (minY - origin.y) * invY;
      let t2 = (maxY - origin.y) * invY;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Z slab
    if (Math.abs(dir.z) < 1e-8) {
      if (origin.z < minZ || origin.z > maxZ) continue;
    } else {
      const invZ = 1 / dir.z;
      let t1 = (minZ - origin.z) * invZ;
      let t2 = (maxZ - origin.z) * invZ;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0.05 && tmin < closestDist) {
      closestDist = tmin;
      closestSurface = 'wall';
    }
  }

  return closestSurface ? { distance: closestDist, surface: closestSurface } : null;
}

/**
 * Pushes a circle entity (player or drone) out of arena cover obstacles.
 */
export function resolveObstacleCollisions(pos: Vec3, radius: number): Vec3 {
  let x = pos.x;
  let z = pos.z;

  for (const obs of ARENA_OBSTACLES) {
    const closestX = clamp(x, obs.x - obs.halfW, obs.x + obs.halfW);
    const closestZ = clamp(z, obs.z - obs.halfD, obs.z + obs.halfD);
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 1e-5) {
        const push = radius - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        // Center inside box: push out along shallowest axis
        const penX = obs.halfW + radius - Math.abs(x - obs.x);
        const penZ = obs.halfD + radius - Math.abs(z - obs.z);
        if (penX < penZ) {
          x += x >= obs.x ? penX : -penX;
        } else {
          z += z >= obs.z ? penZ : -penZ;
        }
      }
    }
  }

  return { x, y: pos.y, z };
}

/**
 * Computes distance-based damage falloff per weapon class.
 * Shotgun & SMG drop off at range; Sniper retains full damage across the arena.
 */
export function computeWeaponDamageWithFalloff(
  baseDamage: number,
  distance: number,
  maxRange: number,
  weaponId: WeaponId
): number {
  if (weaponId === 'rail') return baseDamage;

  const falloffStartRatio =
    weaponId === 'scatter' ? 0.36 : weaponId === 'blaster' ? 0.45 : weaponId === 'cannon' ? 0.65 : 0.55;
  const minScale =
    weaponId === 'scatter' ? 0.35 : weaponId === 'blaster' ? 0.55 : weaponId === 'cannon' ? 0.72 : 0.65;

  const startDist = maxRange * falloffStartRatio;
  if (distance <= startDist) return baseDamage;

  const t = clamp((distance - startDist) / Math.max(0.01, maxRange - startDist), 0, 1);
  const scale = 1 - t * (1 - minScale);
  return Math.max(1, Math.round(baseDamage * scale));
}
