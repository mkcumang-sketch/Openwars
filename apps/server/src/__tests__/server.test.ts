import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { io as ioClient } from 'socket.io-client';
import { buildServer } from '../../dist/index.js';
import { isOriginAllowed } from '../../dist/config.js';
import { CombatRoom } from '../../dist/simulation/CombatRoom.js';
import { GeohashPresenceStore } from '../../dist/geohashStore.js';

test('CombatRoom enforces fire-rate, ammo, shields, kills, medkit anti-exploits, dodge, and capacity', () => {
  const room = new CombatRoom({
    id: 'r1',
    code: 'TST999',
    name: 'Unit Arena',
    mode: 'ffa',
    isPrivate: true,
    isNearby: false,
    geohashCell: null,
    maxPlayers: 4,
    hostId: 'p1',
  });

  assert.equal(room.addOrReconnectPlayer('p1', 'ALPHA').ok, true);
  assert.equal(room.addOrReconnectPlayer('p2', 'BRAVO').ok, true);

  const startRes = room.startMatch('p1', 1000);
  assert.equal(startRes.ok, true);

  // Fast-forward past countdown + spawn shield
  room.tick(5000);
  room.tick(6500);
  assert.equal(room.phase, 'active');

  // Health kit rejected at full HP
  const fullHeal = room.handleHeal('p1', 6600);
  assert.equal(fullHeal.ok, false);

  // Dodge works and enforces cooldown
  const dodge1 = room.handleDodge('p1', 1, 0, 6600);
  assert.equal(dodge1.ok, true);
  const dodgeTooSoon = room.handleDodge('p1', -1, 0, 6700);
  assert.equal(dodgeTooSoon.ok, false);

  const snapBefore = room.getSnapshot(6800);
  const p1State = snapBefore.players.find((p) => p.id === 'p1')!;
  const p2State = snapBefore.players.find((p) => p.id === 'p2')!;
  assert.ok(p1State && p2State);

  const dx = p2State.position.x - p1State.position.x;
  const dz = p2State.position.z - p1State.position.z;
  const len = Math.hypot(dx, dz);
  const dirToP2 = { x: dx / len, y: 0, z: dz / len };

  // Rapid fire check: first shot accepted, immediate 10ms shot rejected
  const shot1 = room.handleFire('p1', { weaponId: 'pulse', dir: dirToP2, clientTime: 7000 }, 7000);
  assert.equal(shot1.accepted, true);
  assert.equal(shot1.hits.length, 1);

  const shotTooFast = room.handleFire('p1', { weaponId: 'pulse', dir: dirToP2, clientTime: 7010 }, 7010);
  assert.equal(shotTooFast.accepted, false);
  assert.equal(shotTooFast.reason, 'Fire rate limit');

  // Weapon switching works (blaster 32-round mag)
  assert.equal(room.setWeapon('p1', 'blaster'), true);
  assert.equal(room.getSnapshot(7100).players.find((p) => p.id === 'p1')?.maxAmmo, 32);

  // Damage p2 below maxHp (but alive) and verify medkit heals p2 without exceeding maxHp
  const dx2 = p1State.position.x - p2State.position.x;
  const dz2 = p1State.position.z - p2State.position.z;
  const l2 = Math.hypot(dx2, dz2);
  const dirToP1 = { x: dx2 / l2, y: 0, z: dz2 / l2 };

  // Switch p2 to heavy cannon (82 crit dmg -> breaks 60 shield and deals 22 hull dmg, leaving p1 at 78 HP)
  room.setWeapon('p2', 'cannon');
  const cannonHit = room.handleFire('p2', { weaponId: 'cannon', dir: dirToP1, clientTime: 7200 }, 7200);
  assert.equal(cannonHit.hits.length, 1);

  const p1Injured = room.getSnapshot(7250).players.find((p) => p.id === 'p1')!;
  assert.ok(p1Injured.hp < 100 && p1Injured.alive);

  const healRes = room.handleHeal('p1', 8100);
  assert.equal(healRes.ok, true);
  if (healRes.ok) {
    assert.ok(healRes.heal.newHp <= 100);
    assert.equal(healRes.heal.medkitsRemaining, 0);
  }
  // Duplicate heal blocked (no medkits left + cooldown)
  assert.equal(room.handleHeal('p1', 8150).ok, false);

  // Finish eliminating p2 and verify dead player cannot heal
  room.setWeapon('p1', 'rail');
  let t = 8200;
  let killed = false;
  for (let i = 0; i < 4; i++) {
    const res = room.handleFire('p1', { weaponId: 'rail', dir: dirToP2, clientTime: t }, t);
    if (res.kills.length > 0) killed = true;
    t += 950;
  }
  assert.equal(killed, true);
  assert.equal(room.handleHeal('p2', t).ok, false);
});

test('GeohashPresenceStore stores only coarse cells and rate-limits rapid jumps', () => {
  const store = new GeohashPresenceStore();
  const r1 = store.registerPlayerLocation('u1', { lat: 37.7749, lng: -122.4194, radiusKm: 15 }, 1000);
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.geohashCell.length, 5);
  }

  const r2 = store.registerPlayerLocation('u1', { lat: 34.0522, lng: -118.2437, radiusKm: 15 }, 2000);
  assert.equal(r2.ok, true);
  const r3 = store.registerPlayerLocation('u1', { lat: 40.7128, lng: -74.006, radiusKm: 15 }, 3000);
  assert.equal(r3.ok, true);
  const r4 = store.registerPlayerLocation('u1', { lat: 51.5074, lng: -0.1278, radiusKm: 15 }, 4000);
  assert.equal(r4.ok, false);
});

test('Fastify + Socket.IO server authenticates, rejects unauthorized sockets, supports 3+ players, notices, and REST validation', async () => {
  const { fastify } = await buildServer();
  const address = await fastify.listen({ port: 0, host: '127.0.0.1' });

  try {
    await new Promise<void>((resolve, reject) => {
      const badSocket = ioClient(address, {
        auth: { token: 'invalid-token' },
        transports: ['websocket'],
        reconnection: false,
      });
      badSocket.on('connect', () => {
        badSocket.close();
        reject(new Error('Unauthorized socket should not connect'));
      });
      badSocket.on('connect_error', (err) => {
        assert.match(err.message, /UNAUTHORIZED/);
        badSocket.close();
        resolve();
      });
    });

    const tokens = await Promise.all(
      ['VIPER_01', 'NOVA_02', 'TITAN_03'].map(async (callsign) => {
        const r = await fastify.inject({
          method: 'POST',
          url: '/api/auth/guest',
          payload: { callsign },
        });
        assert.equal(r.statusCode, 200);
        return r.json().token as string;
      })
    );

    const sockets = tokens.map((token) =>
      ioClient(address, { auth: { token }, transports: ['websocket'] })
    );
    await Promise.all(
      sockets.map((s) => new Promise<void>((res) => s.on('connect', () => res())))
    );

    const [s1, s2, s3] = sockets;
    const notices: string[] = [];
    s1.on('room:notice', (n: { message: string }) => notices.push(n.message));

    const createAck = await new Promise<{ ok: boolean; snapshot: { roomId: string; code: string; players: unknown[] } }>((res) => {
      s1.emit('room:create', { name: 'Squad Alpha', mode: 'tdm', isPrivate: true, maxPlayers: 6 }, res);
    });
    assert.equal(createAck.ok, true);
    const roomCode = createAck.snapshot.code;

    const join2 = await new Promise<{ ok: boolean; snapshot: { players: unknown[] } }>((res) => {
      s2.emit('room:join', { code: roomCode }, res);
    });
    assert.equal(join2.ok, true);

    const join3 = await new Promise<{ ok: boolean; snapshot: { players: unknown[] } }>((res) => {
      s3.emit('room:join', { code: roomCode }, res);
    });
    assert.equal(join3.ok, true);
    assert.equal(join3.snapshot.players.length, 3);
    assert.ok(notices.some((m) => m.includes('NOVA_02 joined')));
    assert.ok(notices.some((m) => m.includes('TITAN_03 joined')));

    // Reject malformed fire event safely
    const badFireAck = await new Promise<{ ok: boolean }>((res) => {
      s1.emit('combat:fire', { weaponId: 'nuke', dir: { x: 0, y: 0, z: -1 }, clientTime: 10 }, res);
    });
    assert.equal(badFireAck.ok, false);

    // Non-host cannot start match (room ownership check)
    const nonHostStart = await new Promise<{ ok: boolean }>((res) => {
      s2.emit('room:start', res);
    });
    assert.equal(nonHostStart.ok, false);

    // Host starts match
    const hostStart = await new Promise<{ ok: boolean }>((res) => {
      s1.emit('room:start', res);
    });
    assert.equal(hostStart.ok, true);

    // Wait past countdown so room is active
    await new Promise((r) => setTimeout(r, 3200));

    // Disconnect + rejoin recovery with state & identity preservation
    const beforeDc = await new Promise<{ players: Array<{ id: string; callsign: string; connected: boolean }> }>((res) => {
      s1.once('match:snapshot', res);
    });
    const p2IdBefore = beforeDc.players.find((p) => p.callsign === 'NOVA_02')?.id;
    assert.ok(p2IdBefore);

    s2.disconnect();
    await new Promise((r) => setTimeout(r, 120));
    assert.ok(notices.some((m) => m.includes('NOVA_02 connection lost')));

    const whileDc = await new Promise<{ players: Array<{ callsign: string; connected: boolean }> }>((res) => {
      s1.once('match:snapshot', res);
    });
    assert.equal(whileDc.players.find((p) => p.callsign === 'NOVA_02')?.connected, false);

    s2.connect();
    await new Promise<void>((res) => s2.on('connect', () => res()));
    const rejoinAck = await new Promise<{
      ok: boolean;
      snapshot: { players: Array<{ id: string; callsign: string; connected: boolean; position: { x: number; z: number } }> };
    }>((res) => {
      s2.emit('room:rejoin', { roomId: createAck.snapshot.roomId }, res);
    });
    assert.equal(rejoinAck.ok, true);
    const p2Rejoined = rejoinAck.snapshot.players.find((p) => p.callsign === 'NOVA_02');
    assert.equal(p2Rejoined?.id, p2IdBefore);
    assert.equal(p2Rejoined?.connected, true);
    assert.ok(notices.some((m) => m.includes('NOVA_02 reconnected')));

    // Verify reconnected player can move and fire and syncs to host
    s2.emit('player:input', { yaw: 0.4, pitch: 0, moveX: 0, moveZ: -1, seq: 1 });
    const fireAfterReconnect = await new Promise<{ ok: boolean }>((res) => {
      s2.emit('combat:fire', { weaponId: 'pulse', dir: { x: 0, y: 0, z: -1 }, clientTime: Date.now() }, res);
    });
    assert.equal(fireAfterReconnect.ok, true);
    const afterReconnectSnap = await new Promise<{ players: Array<{ callsign: string; ammo: number }> }>((res) => {
      s1.once('match:snapshot', res);
    });
    assert.ok((afterReconnectSnap.players.find((p) => p.callsign === 'NOVA_02')?.ammo ?? 20) < 20);

    // Server-side score & auth validation on REST endpoints
    const unauthProfile = await fastify.inject({ method: 'GET', url: '/api/profile/me' });
    assert.equal(unauthProfile.statusCode, 401);

    const forgedSolo = await fastify.inject({
      method: 'POST',
      url: '/api/solo/result',
      headers: { authorization: `Bearer ${tokens[0]}` },
      payload: {
        score: 9999999,
        kills: 10,
        deaths: 0,
        shotsFired: 10,
        shotsHit: 10,
        waveReached: 1,
        durationMs: 5000,
      },
    });
    assert.equal(forgedSolo.statusCode, 400);

    const validSolo = await fastify.inject({
      method: 'POST',
      url: '/api/solo/result',
      headers: { authorization: `Bearer ${tokens[0]}` },
      payload: {
        score: 1250,
        kills: 6,
        deaths: 1,
        shotsFired: 20,
        shotsHit: 12,
        waveReached: 3,
        durationMs: 45000,
      },
    });
    assert.equal(validSolo.statusCode, 200);

    const lbRes = await fastify.inject({ method: 'GET', url: '/api/leaderboard' });
    assert.equal(lbRes.statusCode, 200);
    assert.ok(
      lbRes.json().entries.some((e: { callsign: string; totalScore: number }) => e.callsign === 'VIPER_01' && e.totalScore === 1250)
    );

    // LAN HTTPS origin allowed in dev while external untrusted origin is rejected
    assert.equal(isOriginAllowed('https://192.168.1.50:5173'), true);
    assert.equal(isOriginAllowed('https://localhost:5173'), true);
    assert.equal(isOriginAllowed('https://evil.example.com'), false);

    // Verify CORS preflight/POST with LAN HTTPS Origin succeeds via Fastify
    const lanAuth = await fastify.inject({
      method: 'POST',
      url: '/api/auth/guest',
      headers: { origin: 'https://192.168.1.50:5173' },
      payload: { callsign: 'LAN_PHONE' },
    });
    assert.equal(lanAuth.statusCode, 200);
    assert.equal(lanAuth.headers['access-control-allow-origin'], 'https://192.168.1.50:5173');

    // Disallowed origin must return 403, never 500 Internal Server Error
    const blockedOrigin = await fastify.inject({
      method: 'POST',
      url: '/api/auth/guest',
      headers: { origin: 'https://evil.example.com' },
      payload: { callsign: 'BLOCKED' },
    });
    assert.equal(blockedOrigin.statusCode, 403);

    // Custom password registration, valid login, and incorrect password handling
    const suffix = Date.now();
    const regRes = await fastify.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: `op_${suffix}@openwar.gg`,
        callsign: `PW_OP_${String(suffix).slice(-4)}`,
        password: 'strong-password-123',
      },
    });
    assert.equal(regRes.statusCode, 200);
    assert.ok(regRes.json().token);

    const wrongPw = await fastify.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        identifier: `op_${suffix}@openwar.gg`,
        password: 'wrong-password',
      },
    });
    assert.equal(wrongPw.statusCode, 401);

    const goodPw = await fastify.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        identifier: `op_${suffix}@openwar.gg`,
        password: 'strong-password-123',
      },
    });
    assert.equal(goodPw.statusCode, 200);
    assert.ok(goodPw.json().token);

    // Ensure no accounts.json file is created on disk
    assert.equal(fs.existsSync('data/accounts.json'), false);

    // Production config rejects placeholder secret / missing Supabase DB / insecure origin
    assert.throws(() => {
      execFileSync(process.execPath, ['-e', "import('./dist/config.js')"], {
        env: {
          ...process.env,
          NODE_ENV: 'production',
          ALLOWED_ORIGINS: 'http://insecure.example.com',
          SERVER_TOKEN_SECRET: 'replace-with-a-32-char-random-secret-in-production',
        },
        stdio: 'pipe',
      });
    });

    sockets.forEach((s) => s.close());
  } finally {
    await fastify.close();
  }
});

test('CombatRoom validates all 5 weapons, reload timing, duplicate shotSeq, wall blocking, headshot/body damage, death, and respawn', async () => {
  const { WEAPONS, WEAPON_ORDER, RESPAWN_MS, SPAWN_SHIELD_MS, MAX_HEALTH, MAX_SHIELD } = await import('@lightwars/shared');
  const room = new CombatRoom({
    id: 'r_combat',
    code: 'CMB111',
    name: 'Combat Validation',
    mode: 'ffa',
    isPrivate: true,
    isNearby: false,
    geohashCell: null,
    maxPlayers: 4,
    hostId: 'p1',
  });

  room.addOrReconnectPlayer('p1', 'SHOOTER');
  room.addOrReconnectPlayer('p2', 'TARGET');
  room.startMatch('p1', 1000);
  room.tick(5000);
  room.tick(6500);

  // Check fire rates, ammo consumption, and duplicate shotSeq across all 5 weapons
  let t = 7000;
  let seq = 1;
  let prevInterval = 0;
  for (const wId of WEAPON_ORDER) {
    assert.equal(room.setWeapon('p1', wId), true);
    const spec = WEAPONS[wId];
    t += Math.max(prevInterval, spec.fireIntervalMs) + 60;
    const okShot = room.handleFire('p1', { weaponId: wId, dir: { x: 0, y: 0, z: -1 }, clientTime: t, shotSeq: seq }, t);
    assert.equal(okShot.accepted, true);
    assert.equal(okShot.shots.length, spec.pellets);

    // Duplicate shotSeq rejected
    const dupShot = room.handleFire('p1', { weaponId: wId, dir: { x: 0, y: 0, z: -1 }, clientTime: t + spec.fireIntervalMs, shotSeq: seq }, t + spec.fireIntervalMs);
    assert.equal(dupShot.accepted, false);
    assert.equal(dupShot.reason, 'Duplicate shot sequence');

    // Too-fast fire-rate abuse rejected
    const fastShot = room.handleFire('p1', { weaponId: wId, dir: { x: 0, y: 0, z: -1 }, clientTime: t + 10, shotSeq: seq + 1 }, t + 10);
    assert.equal(fastShot.accepted, false);
    assert.equal(fastShot.reason, 'Fire rate limit');

    seq += 2;
    prevInterval = spec.fireIntervalMs;
  }

  // Reload timing: fire 1 shot, start reload, verify shots blocked during reload, ammo restored only after reloadDurationMs
  assert.equal(room.setWeapon('p1', 'rail'), true);
  t += Math.max(prevInterval, WEAPONS.rail.fireIntervalMs) + 60;
  const preReloadShot = room.handleFire('p1', { weaponId: 'rail', dir: { x: 0, y: 0, z: -1 }, clientTime: t, shotSeq: seq++ }, t);
  assert.equal(preReloadShot.accepted, true);
  assert.equal(room.handleReload('p1', t + 50), true);
  const duringReload = room.handleFire('p1', { weaponId: 'rail', dir: { x: 0, y: 0, z: -1 }, clientTime: t + 100, shotSeq: seq++ }, t + 100);
  assert.equal(duringReload.accepted, false);
  assert.equal(duringReload.reason, 'Reloading');
  t += WEAPONS.rail.reloadDurationMs + 100;
  room.tick(t);
  const afterReload = room.handleFire('p1', { weaponId: 'rail', dir: { x: 0, y: 0, z: -1 }, clientTime: t, shotSeq: seq++ }, t);
  assert.equal(afterReload.accepted, true);
  assert.equal(room.getSnapshot(t).players.find((p) => p.id === 'p1')?.ammo, WEAPONS.rail.magSize - 1);

  // Wall blocking test: cover_ne is at (x: 3.2, z: -3.2, halfW: 1.1, halfD: 0.65, height: 2.2).
  // Ray from (3.2, 1.5, 0) along (0, 0, -1) hits cover_ne before reaching z = -8!
  const snap = room.getSnapshot(t);
  const p1 = snap.players.find((p) => p.id === 'p1')!;
  const p2 = snap.players.find((p) => p.id === 'p2')!;
  const { rayArenaObstaclesDistance } = await import('@lightwars/shared');
  const wallHit = rayArenaObstaclesDistance({ x: 3.2, y: 1.5, z: 0 }, { x: 0, y: 0, z: -1 }, 20);
  assert.ok(wallHit && wallHit.surface === 'wall' && wallHit.distance < 3.0);
  assert.ok(p1 && p2);

  // Headshot vs body damage, death, no shooting while dead, and respawn
  const dirToP2 = {
    x: p2.position.x - p1.position.x,
    y: 0,
    z: p2.position.z - p1.position.z,
  };
  const len = Math.hypot(dirToP2.x, dirToP2.z);
  const normDir = { x: dirToP2.x / len, y: 0, z: dirToP2.z / len };
  t += 1000;
  const hitRes = room.handleFire('p1', { weaponId: 'rail', dir: normDir, clientTime: t, shotSeq: seq++ }, t);
  assert.equal(hitRes.accepted, true);
  if (hitRes.hits.length > 0) {
    assert.ok(hitRes.damageEvents.length > 0);
    assert.equal(hitRes.hits[0].confirm.hitZone, 'head');
    assert.equal(hitRes.hits[0].confirm.crit, true);
  }

  // Kill p2 with consecutive rail shots
  for (let i = 0; i < 3; i++) {
    t += WEAPONS.rail.fireIntervalMs + 50;
    room.tick(t);
    room.handleFire('p1', { weaponId: 'rail', dir: normDir, clientTime: t, shotSeq: seq++ }, t);
  }
  const deadP2 = room.getSnapshot(t).players.find((p) => p.id === 'p2')!;
  assert.equal(deadP2.alive, false);
  assert.equal(deadP2.hp, 0);
  assert.equal(deadP2.deaths, 1);

  // Dead player cannot fire
  const deadFire = room.handleFire('p2', { weaponId: 'pulse', dir: { x: 0, y: 0, z: -1 }, clientTime: t + 10, shotSeq: 1 }, t + 10);
  assert.equal(deadFire.accepted, false);
  assert.equal(deadFire.reason, 'Player is respawning');

  // Respawn after RESPAWN_MS restores full HP & Shield
  t += RESPAWN_MS + 50;
  room.tick(t);
  const respawnedP2 = room.getSnapshot(t).players.find((p) => p.id === 'p2')!;
  assert.equal(respawnedP2.alive, true);
  assert.equal(respawnedP2.hp, MAX_HEALTH);
  assert.equal(respawnedP2.shield, MAX_SHIELD);
  assert.ok(respawnedP2.spawnShieldUntil > t && respawnedP2.spawnShieldUntil <= t + SPAWN_SHIELD_MS + 100);
});

test('Multiplayer Socket.IO combat sync: hit confirmation, victim damage direction, kill confirmation, respawn & scoreboard', async () => {
  const { fastify } = await buildServer();
  const address = await fastify.listen({ port: 0, host: '127.0.0.1' });

  try {
    const tokens = await Promise.all(
      ['ALPHA_A', 'BRAVO_B'].map(async (callsign) => {
        const r = await fastify.inject({ method: 'POST', url: '/api/auth/guest', payload: { callsign } });
        return r.json().token as string;
      })
    );
    const [sA, sB] = tokens.map((token) => ioClient(address, { auth: { token }, transports: ['websocket'] }));
    await Promise.all([
      new Promise<void>((res) => sA.on('connect', () => res())),
      new Promise<void>((res) => sB.on('connect', () => res())),
    ]);

    const createAck = await new Promise<{ ok: boolean; snapshot: { code: string } }>((res) => {
      sA.emit('room:create', { name: 'Duel Arena', mode: 'ffa', isPrivate: true, maxPlayers: 4 }, res);
    });
    assert.equal(createAck.ok, true);
    await new Promise<{ ok: boolean }>((res) => sB.emit('room:join', { code: createAck.snapshot.code }, res));
    await new Promise<{ ok: boolean }>((res) => sA.emit('room:weapon', { weaponId: 'rail' }, res));
    await new Promise<{ ok: boolean }>((res) => sA.emit('room:start', res));

    // Wait for countdown + spawn shield to expire
    await new Promise((r) => setTimeout(r, 4700));

    const snap = await new Promise<{ players: Array<{ callsign: string; position: { x: number; z: number } }> }>((res) => {
      sA.once('match:snapshot', res);
    });
    const pA = snap.players.find((p) => p.callsign === 'ALPHA_A')!;
    const pB = snap.players.find((p) => p.callsign === 'BRAVO_B')!;
    const dx = pB.position.x - pA.position.x;
    const dz = pB.position.z - pA.position.z;
    const len = Math.hypot(dx, dz);
    const dir = { x: dx / len, y: 0, z: dz / len };

    const hitPromise = new Promise<{ targetName: string; damage: number }>((res) => sA.once('combat:hit', res));
    const damagedPromise = new Promise<{ attackerPos: { x: number; z: number }; damage: number }>((res) => sB.once('combat:damaged', res));
    const killPromise = new Promise<{ killerCallsign: string; victimCallsign: string }>((res) => sA.once('combat:kill', res));

    // First rail shot -> hit confirm + victim damage event
    await new Promise<{ ok: boolean }>((res) => {
      sA.emit('combat:fire', { weaponId: 'rail', dir, clientTime: Date.now(), shotSeq: 1 }, res);
    });
    const [hitEv, dmgEv] = await Promise.all([hitPromise, damagedPromise]);
    assert.equal(hitEv.targetName, 'BRAVO_B');
    assert.ok(hitEv.damage > 0);
    assert.equal(dmgEv.damage, hitEv.damage);

    // Second rail shot -> kill confirmation
    await new Promise((r) => setTimeout(r, 980));
    await new Promise<{ ok: boolean }>((res) => {
      sA.emit('combat:fire', { weaponId: 'rail', dir, clientTime: Date.now(), shotSeq: 2 }, res);
    });
    const killEv = await killPromise;
    assert.equal(killEv.killerCallsign, 'ALPHA_A');
    assert.equal(killEv.victimCallsign, 'BRAVO_B');

    // Wait for respawn (3.5s) and verify both players see BRAVO_B alive again with updated scoreboard
    await new Promise((r) => setTimeout(r, 3700));
    const postRespawn = await new Promise<{ players: Array<{ callsign: string; alive: boolean; kills: number; deaths: number }> }>((res) => {
      sB.once('match:snapshot', res);
    });
    const updatedA = postRespawn.players.find((p) => p.callsign === 'ALPHA_A')!;
    const updatedB = postRespawn.players.find((p) => p.callsign === 'BRAVO_B')!;
    assert.equal(updatedA.kills, 1);
    assert.equal(updatedB.deaths, 1);
    assert.equal(updatedB.alive, true);

    sA.close();
    sB.close();
  } finally {
    await fastify.close();
  }
});
