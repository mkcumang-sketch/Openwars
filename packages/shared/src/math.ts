import type { Vec3 } from './types.js';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function normalizeAngle(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(a: number, b: number, t: number): number {
  const diff = normalizeAngle(b - a);
  return a + diff * t;
}

/**
 * Right-handed Three.js forward direction for camera/player yaw & pitch.
 * yaw = 0 faces -Z; positive yaw rotates left (counter-clockwise around +Y).
 * positive pitch looks up (+Y).
 */
export function yawPitchToDir(yaw: number, pitch: number): Vec3 {
  const cosPitch = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cosPitch,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosPitch,
  };
}

export function normalizeVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-6) return { x: 0, y: 0, z: -1 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function dotVec3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function subVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function addVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function scaleVec3(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function angleBetweenDirs(a: Vec3, b: Vec3): number {
  const na = normalizeVec3(a);
  const nb = normalizeVec3(b);
  return Math.acos(clamp(dotVec3(na, nb), -1, 1));
}

export function raySphereIntersectDistance(
  origin: Vec3,
  dir: Vec3,
  center: Vec3,
  radius: number
): number | null {
  const oc = subVec3(origin, center);
  const b = dotVec3(oc, dir);
  const c = dotVec3(oc, oc) - radius * radius;
  const discriminant = b * b - c;
  if (discriminant < 0) return null;
  const sqrtD = Math.sqrt(discriminant);
  const t1 = -b - sqrtD;
  if (t1 >= 0) return t1;
  const t2 = -b + sqrtD;
  if (t2 >= 0) return t2;
  return null;
}

/**
 * Checks if ray or narrow cone around ray hits a sphere within maxRange and angular tolerance.
 */
export function rayConeHitsSphere(
  origin: Vec3,
  dir: Vec3,
  center: Vec3,
  radius: number,
  maxRange: number,
  extraConeRad: number
): { distance: number; angularError: number; isCenterCrit: boolean } | null {
  const toTarget = subVec3(center, origin);
  const dist = Math.hypot(toTarget.x, toTarget.y, toTarget.z);
  if (dist > maxRange || dist < 0.05) return null;

  const targetDir = scaleVec3(toTarget, 1 / dist);
  const angularError = angleBetweenDirs(dir, targetDir);
  const sphereHalfAngle = Math.asin(clamp(radius / dist, 0, 1));

  if (angularError <= sphereHalfAngle + extraConeRad) {
    return {
      distance: dist,
      angularError,
      isCenterCrit: angularError <= sphereHalfAngle * 0.42,
    };
  }
  return null;
}
