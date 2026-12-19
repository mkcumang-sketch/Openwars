import crypto from 'node:crypto';
import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  getGeohashNeighbors,
  type GameMode,
  type MatchResultSummary,
  type RoomSummary,
} from '@lightwars/shared';
import { CombatRoom } from './CombatRoom.js';
import type { PersistenceService } from '../persistence.js';

function generateRoomCode(): string {
  const bytes = crypto.randomBytes(ROOM_CODE_LENGTH);
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export class MatchManager {
  private readonly rooms = new Map<string, CombatRoom>();
  private readonly codeIndex = new Map<string, string>();
  private readonly playerRoomIndex = new Map<string, string>();

  constructor(private readonly persistence: PersistenceService) {}

  createRoom(opts: {
    name: string;
    mode: Exclude<GameMode, 'solo'>;
    isPrivate: boolean;
    isNearby: boolean;
    geohashCell: string | null;
    maxPlayers: number;
    hostId: string;
  }): CombatRoom {
    let code = generateRoomCode();
    while (this.codeIndex.has(code)) {
      code = generateRoomCode();
    }

    const id = `room_${crypto.randomUUID().slice(0, 8)}`;
    const room = new CombatRoom({
      id,
      code,
      name: opts.name,
      mode: opts.mode,
      isPrivate: opts.isPrivate,
      isNearby: opts.isNearby,
      geohashCell: opts.geohashCell,
      maxPlayers: opts.maxPlayers,
      hostId: opts.hostId,
      onMatchEnd: (summary: MatchResultSummary) => {
        void this.persistence.recordMatchResult(summary);
      },
    });

    this.rooms.set(id, room);
    this.codeIndex.set(code, id);
    return room;
  }

  getRoom(roomId: string): CombatRoom | undefined {
    return this.rooms.get(roomId);
  }

  getRoomByCode(code: string): CombatRoom | undefined {
    const id = this.codeIndex.get(code.toUpperCase());
    return id ? this.rooms.get(id) : undefined;
  }

  getPlayerRoom(playerId: string): CombatRoom | undefined {
    const roomId = this.playerRoomIndex.get(playerId);
    return roomId ? this.rooms.get(roomId) : undefined;
  }

  bindPlayerToRoom(playerId: string, roomId: string): void {
    this.playerRoomIndex.set(playerId, roomId);
  }

  unbindPlayer(playerId: string): void {
    this.playerRoomIndex.delete(playerId);
  }

  findOrCreateMatchmakingRoom(opts: {
    mode: Exclude<GameMode, 'solo'>;
    maxPlayers: number;
    isNearby: boolean;
    geohashCell?: string;
    radiusKm: 5 | 15;
    requesterId: string;
  }): CombatRoom {
    const allowedCells =
      opts.isNearby && opts.geohashCell
        ? new Set(opts.radiusKm === 5 ? [opts.geohashCell] : getGeohashNeighbors(opts.geohashCell))
        : null;

    for (const room of this.rooms.values()) {
      if (room.isPrivate) continue;
      if (room.mode !== opts.mode) continue;
      if (room.phase === 'ended') continue;
      if (room.playerCount >= room.maxPlayers) continue;
      if (opts.isNearby) {
        if (!room.isNearby || !room.geohashCell || !allowedCells?.has(room.geohashCell)) continue;
      } else if (room.isNearby) {
        continue;
      }
      return room;
    }

    return this.createRoom({
      name: opts.isNearby
        ? `Sector ${opts.geohashCell?.toUpperCase() ?? 'LOCAL'} Skirmish`
        : opts.mode === 'tdm'
          ? 'Global Vanguard TDM'
          : 'Global Laser FFA',
      mode: opts.mode,
      isPrivate: false,
      isNearby: opts.isNearby,
      geohashCell: opts.isNearby ? opts.geohashCell ?? null : null,
      maxPlayers: opts.maxPlayers,
      hostId: opts.requesterId,
    });
  }

  listPublicRooms(geohashFilter?: { cell: string; radiusKm: 5 | 15 }): RoomSummary[] {
    const allowedCells = geohashFilter
      ? new Set(
          geohashFilter.radiusKm === 5
            ? [geohashFilter.cell]
            : getGeohashNeighbors(geohashFilter.cell)
        )
      : null;

    const list: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.isPrivate || room.phase === 'ended') continue;
      if (allowedCells) {
        if (!room.isNearby || !room.geohashCell || !allowedCells.has(room.geohashCell)) {
          continue;
        }
      } else if (room.isNearby) {
        continue;
      }
      list.push(room.getSummary());
    }
    return list;
  }

  allRooms(): CombatRoom[] {
    return Array.from(this.rooms.values());
  }

  pruneEmptyRooms(): void {
    for (const [id, room] of this.rooms.entries()) {
      if (room.isEmpty()) {
        this.codeIndex.delete(room.code);
        this.rooms.delete(id);
      }
    }
  }
}
