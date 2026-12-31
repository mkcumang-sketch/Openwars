import crypto from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  CombatDodgeSchema,
  CombatFireSchema,
  CreateRoomSchema,
  JoinRoomSchema,
  MatchmakingJoinSchema,
  PlayerInputSchema,
  RejoinRoomSchema,
  SelectTeamSchema,
  SelectWeaponSchema,
  TICK_MS,
  type RoomNoticeEvent,
} from '@lightwars/shared';
import { verifySessionToken, type AuthenticatedOperator } from '../auth.js';
import type { MatchManager } from '../simulation/MatchManager.js';
import type { PersistenceService } from '../persistence.js';

interface SocketRateWindow {
  inputCount: number;
  fireCount: number;
  roomCount: number;
  windowStart: number;
}

function makeNotice(kind: RoomNoticeEvent['kind'], message: string): RoomNoticeEvent {
  return {
    id: crypto.randomUUID(),
    kind,
    message,
    timestamp: Date.now(),
  };
}

export function registerSocketHandlers(
  io: Server,
  matchManager: MatchManager,
  persistence: PersistenceService
): NodeJS.Timeout {
  const playerSocketMap = new Map<string, string>();

  io.use(async (socket, next) => {
    const token =
      typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : undefined;
    const operator = await verifySessionToken(token);
    if (!operator) {
      next(new Error('UNAUTHORIZED'));
      return;
    }
    socket.data.operator = operator;
    await persistence.ensureProfile(operator.id, operator.callsign, operator.isGuest);
    next();
  });

  io.on('connection', (socket: Socket) => {
    const operator = socket.data.operator as AuthenticatedOperator;
    playerSocketMap.set(operator.id, socket.id);
    const rate: SocketRateWindow = {
      inputCount: 0,
      fireCount: 0,
      roomCount: 0,
      windowStart: Date.now(),
    };

    const checkRate = (kind: 'input' | 'fire' | 'room', limitPerSec: number): boolean => {
      const now = Date.now();
      if (now - rate.windowStart >= 1000) {
        rate.inputCount = 0;
        rate.fireCount = 0;
        rate.roomCount = 0;
        rate.windowStart = now;
      }
      if (kind === 'input') return ++rate.inputCount <= limitPerSec;
      if (kind === 'fire') return ++rate.fireCount <= limitPerSec;
      return ++rate.roomCount <= limitPerSec;
    };

    const leaveCurrentRoom = (): void => {
      const current = matchManager.getPlayerRoom(operator.id);
      if (!current) return;
      socket.leave(current.id);
      const removedCallsign = current.removePlayer(operator.id);
      matchManager.unbindPlayer(operator.id);
      if (!current.isEmpty()) {
        if (removedCallsign) {
          io.to(current.id).emit(
            'room:notice',
            makeNotice('leave', `${removedCallsign} left the squad`)
          );
        }
        io.to(current.id).emit('match:snapshot', current.getSnapshot());
      }
      matchManager.pruneEmptyRooms();
    };

    socket.on('room:create', (raw, ack) => {
      if (!checkRate('room', 5)) {
        ack?.({ ok: false, error: 'Rate limit exceeded.' });
        return;
      }
      const parsed = CreateRoomSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, error: 'Invalid room creation payload.' });
        return;
      }

      leaveCurrentRoom();
      const room = matchManager.createRoom({
        name: parsed.data.name,
        mode: parsed.data.mode,
        isPrivate: parsed.data.isPrivate,
        isNearby: parsed.data.isNearby,
        geohashCell: parsed.data.geohashCell ?? null,
        maxPlayers: parsed.data.maxPlayers,
        hostId: operator.id,
      });

      const joined = room.addOrReconnectPlayer(operator.id, operator.callsign);
      if (!joined.ok) {
        ack?.({ ok: false, error: joined.error });
        return;
      }
      matchManager.bindPlayerToRoom(operator.id, room.id);
      socket.join(room.id);
      const snapshot = room.getSnapshot();
      io.to(room.id).emit('match:snapshot', snapshot);
      ack?.({ ok: true, snapshot });
    });

    socket.on('room:join', (raw, ack) => {
      if (!checkRate('room', 8)) {
        ack?.({ ok: false, error: 'Rate limit exceeded.' });
        return;
      }
      const parsed = JoinRoomSchema.safeParse(raw);
      if (!parsed.success || (!parsed.data.roomId && !parsed.data.code)) {
        ack?.({ ok: false, error: 'Provide a valid room ID or 6-character invite code.' });
        return;
      }

      const target = parsed.data.code
        ? matchManager.getRoomByCode(parsed.data.code)
        : matchManager.getRoom(parsed.data.roomId!);

      if (!target) {
        ack?.({ ok: false, error: 'Room not found or expired.' });
        return;
      }

      if (target.isPrivate && !parsed.data.code && !target.hasPlayer(operator.id)) {
        ack?.({ ok: false, error: 'Invite code required for private rooms.' });
        return;
      }

      const existing = matchManager.getPlayerRoom(operator.id);
      if (existing && existing.id !== target.id) {
        leaveCurrentRoom();
      }

      const joined = target.addOrReconnectPlayer(operator.id, operator.callsign);
      if (!joined.ok) {
        ack?.({ ok: false, error: joined.error });
        return;
      }
      matchManager.bindPlayerToRoom(operator.id, target.id);
      socket.join(target.id);
      const snapshot = target.getSnapshot();
      io.to(target.id).emit(
        'room:notice',
        makeNotice('join', `${operator.callsign} joined the room`)
      );
      io.to(target.id).emit('match:snapshot', snapshot);
      ack?.({ ok: true, snapshot });
    });

    socket.on('room:rejoin', (raw, ack) => {
      if (!checkRate('room', 8)) {
        ack?.({ ok: false, error: 'Rate limit exceeded.' });
        return;
      }
      const parsed = RejoinRoomSchema.safeParse(raw ?? {});
      if (!parsed.success) {
        ack?.({ ok: false, error: 'Invalid rejoin payload.' });
        return;
      }
      const room = parsed.data.roomId
        ? matchManager.getRoom(parsed.data.roomId)
        : matchManager.getPlayerRoom(operator.id);
      if (!room) {
        ack?.({ ok: false, error: 'Session room no longer exists.' });
        return;
      }
      if (!room.hasPlayer(operator.id)) {
        ack?.({ ok: false, error: 'Not a member of that room.' });
        return;
      }
      const joined = room.addOrReconnectPlayer(operator.id, operator.callsign);
      if (!joined.ok) {
        ack?.({ ok: false, error: joined.error });
        return;
      }
      matchManager.bindPlayerToRoom(operator.id, room.id);
      socket.join(room.id);
      const snapshot = room.getSnapshot();
      if (joined.reconnected) {
        io.to(room.id).emit(
          'room:notice',
          makeNotice('reconnect', `${operator.callsign} reconnected`)
        );
      }
      io.to(room.id).emit('match:snapshot', snapshot);
      ack?.({ ok: true, snapshot });
    });

    socket.on('matchmaking:join', (raw, ack) => {
      if (!checkRate('room', 6)) {
        ack?.({ ok: false, error: 'Rate limit exceeded.' });
        return;
      }
      const parsed = MatchmakingJoinSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, error: 'Invalid matchmaking parameters.' });
        return;
      }
      if (parsed.data.isNearby && !parsed.data.geohashCell) {
        ack?.({ ok: false, error: 'Coarse geohash cell required for Nearby matchmaking.' });
        return;
      }

      leaveCurrentRoom();
      const room = matchManager.findOrCreateMatchmakingRoom({
        mode: parsed.data.mode,
        maxPlayers: parsed.data.maxPlayers,
        isNearby: parsed.data.isNearby,
        geohashCell: parsed.data.geohashCell,
        radiusKm: parsed.data.radiusKm,
        requesterId: operator.id,
      });

      const joined = room.addOrReconnectPlayer(operator.id, operator.callsign);
      if (!joined.ok) {
        ack?.({ ok: false, error: joined.error });
        return;
      }
      matchManager.bindPlayerToRoom(operator.id, room.id);
      socket.join(room.id);
      const snapshot = room.getSnapshot();
      io.to(room.id).emit(
        'room:notice',
        makeNotice('join', `${operator.callsign} deployed to matchmaking`)
      );
      io.to(room.id).emit('match:snapshot', snapshot);
      ack?.({ ok: true, snapshot });
    });

    socket.on('room:leave', (ack) => {
      leaveCurrentRoom();
      ack?.({ ok: true });
    });

    socket.on('room:team', (raw, ack) => {
      const parsed = SelectTeamSchema.safeParse(raw);
      const room = matchManager.getPlayerRoom(operator.id);
      if (!parsed.success || !room) {
        ack?.({ ok: false, error: 'Invalid team request.' });
        return;
      }
      const ok = room.setTeam(operator.id, parsed.data.team);
      if (ok) io.to(room.id).emit('match:snapshot', room.getSnapshot());
      ack?.({ ok });
    });

    socket.on('room:weapon', (raw, ack) => {
      const parsed = SelectWeaponSchema.safeParse(raw);
      const room = matchManager.getPlayerRoom(operator.id);
      if (!parsed.success || !room) {
        ack?.({ ok: false, error: 'Invalid weapon request.' });
        return;
      }
      const ok = room.setWeapon(operator.id, parsed.data.weaponId);
      if (ok) io.to(room.id).emit('match:snapshot', room.getSnapshot());
      ack?.({ ok });
    });

    socket.on('room:ready', (raw, ack) => {
      const room = matchManager.getPlayerRoom(operator.id);
      if (!room || typeof raw?.ready !== 'boolean') {
        ack?.({ ok: false });
        return;
      }
      room.setReady(operator.id, raw.ready);
      room.maybeAutoStartPublic();
      io.to(room.id).emit('match:snapshot', room.getSnapshot());
      ack?.({ ok: true });
    });

    socket.on('room:start', (ack) => {
      const room = matchManager.getPlayerRoom(operator.id);
      if (!room) {
        ack?.({ ok: false, error: 'Not in a room.' });
        return;
      }
      const started = room.startMatch(operator.id);
      if (!started.ok) {
        ack?.({ ok: false, error: started.error });
        return;
      }
      io.to(room.id).emit('match:snapshot', room.getSnapshot());
      ack?.({ ok: true });
    });

    socket.on('player:input', (raw) => {
      if (!checkRate('input', 50)) return;
      const parsed = PlayerInputSchema.safeParse(raw);
      if (!parsed.success) return;
      const room = matchManager.getPlayerRoom(operator.id);
      if (!room) return;
      room.applyInput(operator.id, parsed.data);
    });

    socket.on('combat:reload', () => {
      if (!checkRate('fire', 6)) return;
      const room = matchManager.getPlayerRoom(operator.id);
      if (!room) return;
      if (room.handleReload(operator.id)) {
        io.to(room.id).emit('match:snapshot', room.getSnapshot());
      }
    });

    socket.on('combat:heal', (ack) => {
      if (!checkRate('fire', 6)) {
        ack?.({ ok: false, reason: 'Rate limit exceeded' });
        return;
      }
      const room = matchManager.getPlayerRoom(operator.id);
      if (!room) {
        ack?.({ ok: false, reason: 'Not in room' });
        return;
      }
      const res = room.handleHeal(operator.id);
      if (!res.ok) {
        ack?.({ ok: false, reason: res.reason });
        return;
      }
      socket.emit('combat:healed', res.heal);
      io.to(room.id).emit('match:snapshot', room.getSnapshot());
      ack?.({ ok: true, heal: res.heal });
    });

    socket.on('combat:dodge', (raw, ack) => {
      if (!checkRate('fire', 6)) {
        ack?.({ ok: false, reason: 'Rate limit exceeded' });
        return;
      }
      const parsed = CombatDodgeSchema.safeParse(raw);
      const room = matchManager.getPlayerRoom(operator.id);
      if (!parsed.success || !room) {
        ack?.({ ok: false, reason: 'Invalid dodge request' });
        return;
      }
      const res = room.handleDodge(operator.id, parsed.data.dirX, parsed.data.dirZ);
      if (!res.ok) {
        ack?.({ ok: false, reason: res.reason });
        return;
      }
      io.to(room.id).emit('match:snapshot', room.getSnapshot());
      ack?.({ ok: true });
    });

    socket.on('combat:fire', (raw, ack) => {
      if (!checkRate('fire', 22)) {
        ack?.({ ok: false, reason: 'Rate limit exceeded' });
        return;
      }
      const parsed = CombatFireSchema.safeParse(raw);
      if (!parsed.success) {
        ack?.({ ok: false, reason: 'Malformed fire packet' });
        return;
      }
      const room = matchManager.getPlayerRoom(operator.id);
      if (!room) {
        ack?.({ ok: false, reason: 'Not in room' });
        return;
      }

      const result = room.handleFire(operator.id, parsed.data);
      if (!result.accepted) {
        ack?.({ ok: false, reason: result.reason });
        return;
      }

      for (const shot of result.shots) {
        io.to(room.id).emit('combat:shot', shot);
      }
      for (const h of result.hits) {
        socket.emit('combat:hit', h.confirm);
      }
      for (const d of result.damageEvents) {
        const victimSocketId = playerSocketMap.get(d.victimId);
        if (victimSocketId) {
          io.to(victimSocketId).emit('combat:damaged', d.event);
        }
      }
      for (const k of result.kills) {
        io.to(room.id).emit('combat:kill', k);
      }
      if (result.matchEnded) {
        io.to(room.id).emit('match:ended', result.matchEnded);
      }
      io.to(room.id).emit('match:snapshot', room.getSnapshot());
      ack?.({ ok: true });
    });

    socket.on('ping:heartbeat', (ts: number, ack) => {
      ack?.({ clientTs: ts, serverTime: Date.now() });
    });

    socket.on('disconnect', () => {
      if (playerSocketMap.get(operator.id) === socket.id) {
        playerSocketMap.delete(operator.id);
      }
      const room = matchManager.getPlayerRoom(operator.id);
      if (room) {
        const callsign = room.markDisconnected(operator.id);
        if (callsign) {
          io.to(room.id).emit(
            'room:notice',
            makeNotice('disconnect', `${callsign} connection lost`)
          );
        }
        io.to(room.id).emit('match:snapshot', room.getSnapshot());
      }
    });
  });

  // Authoritative 20 Hz server simulation loop
  return setInterval(() => {
    const now = Date.now();
    for (const room of matchManager.allRooms()) {
      const { matchEnded, pickupEvents } = room.tick(now);
      if (pickupEvents.length > 0) {
        for (const ev of pickupEvents) {
          io.to(room.id).emit('combat:healed', ev);
        }
      }
      if (room.phase === 'countdown' || room.phase === 'active') {
        io.to(room.id).emit('match:snapshot', room.getSnapshot(now));
      }
      if (matchEnded) {
        io.to(room.id).emit('match:ended', matchEnded);
        io.to(room.id).emit('match:snapshot', room.getSnapshot(now));
      }
    }
    matchManager.pruneEmptyRooms();
  }, TICK_MS);
}
