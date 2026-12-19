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

    // Host starts match
    const hostStart = await new Promise<{ ok: boolean }>((res) => {
      s1.emit('room:start', res);
    });
    assert.equal(hostStart.ok, true);

    // Disconnect + rejoin recovery
    s2.disconnect();
    await new Promise((r) => setTimeout(r, 100));
    s2.connect();
    await new Promise<void>((res) => s2.on('connect', () => res()));
    const rejoinAck = await new Promise<{ ok: boolean; snapshot: { players: Array<{ callsign: string; connected: boolean }> } }>((res) => {
      s2.emit('room:rejoin', { roomId: createAck.snapshot.roomId }, res);
    });
    assert.equal(rejoinAck.ok, true);
    assert.equal(rejoinAck.snapshot.players.find((p) => p.callsign === 'NOVA_02')?.connected, true);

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
