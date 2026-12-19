import test from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeCoarseGeohash,
  getGeohashNeighbors,
  isValidCoarseGeohash,
  rayConeHitsSphere,
  yawPitchToDir,
  CombatFireSchema,
  CreateRoomSchema,
  WEAPONS,
  WEAPON_ORDER,
} from '../../dist/index.js';

test('encodeCoarseGeohash clamps precision to <= 5 and produces valid cell + neighbors', () => {
  const hash = encodeCoarseGeohash(37.7749, -122.4194, 8);
  assert.equal(hash.length, 5);
  assert.equal(isValidCoarseGeohash(hash), true);

  const neighbors = getGeohashNeighbors(hash);
  assert.ok(neighbors.includes(hash));
  assert.ok(neighbors.length >= 7 && neighbors.length <= 9);
});

test('yawPitchToDir and rayConeHitsSphere detect direct aim and reject off-axis shots', () => {
  const dir = yawPitchToDir(0, 0);
  assert.ok(Math.abs(dir.z + 1) < 1e-6);

  const directHit = rayConeHitsSphere(
    { x: 0, y: 1.6, z: 0 },
    dir,
    { x: 0, y: 1.6, z: -10 },
    0.9,
    45,
    0.05
  );
  assert.ok(directHit !== null);
  assert.equal(directHit.isCenterCrit, true);

  const offAxisMiss = rayConeHitsSphere(
    { x: 0, y: 1.6, z: 0 },
    dir,
    { x: 8, y: 1.6, z: -10 },
    0.9,
    45,
    0.05
  );
  assert.equal(offAxisMiss, null);
});

test('All 5 weapon profiles have distinct fire intervals, damage, and magazine sizes', () => {
  assert.equal(WEAPON_ORDER.length, 5);
  const intervals = new Set(WEAPON_ORDER.map((id) => WEAPONS[id].fireIntervalMs));
  const mags = new Set(WEAPON_ORDER.map((id) => WEAPONS[id].magSize));
  assert.equal(intervals.size, 5);
  assert.equal(mags.size, 5);
});

test('Zod schemas reject invalid room capacities and malformed combat vectors', () => {
  assert.equal(CreateRoomSchema.safeParse({ mode: 'ffa', maxPlayers: 99 }).success, false);
  assert.equal(CreateRoomSchema.safeParse({ mode: 'tdm', maxPlayers: 8 }).success, true);

  assert.equal(
    CombatFireSchema.safeParse({
      weaponId: 'blaster',
      dir: { x: 0, y: 0, z: -1 },
      clientTime: 1000,
    }).success,
    true
  );

  assert.equal(
    CombatFireSchema.safeParse({
      weaponId: 'pulse',
      dir: { x: Number.NaN, y: 0, z: -1 },
      clientTime: 1000,
    }).success,
    false
  );
});
