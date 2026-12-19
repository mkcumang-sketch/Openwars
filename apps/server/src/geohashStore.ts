import { encodeCoarseGeohash, getGeohashNeighbors, isValidCoarseGeohash } from '@lightwars/shared';

interface PresenceCellRecord {
  geohashCell: string;
  radiusKm: 5 | 15;
  updatedAt: number;
  switchesInWindow: number;
  windowStart: number;
}

const CELL_TTL_MS = 10 * 60 * 1000;
const SWITCH_WINDOW_MS = 60 * 1000;
const MAX_CELL_SWITCHES_PER_MIN = 2;

/**
 * Stores ONLY coarse geohash cells (precision <= 5) for opted-in Nearby players.
 * Raw latitude/longitude coordinates are never retained or broadcast.
 */
export class GeohashPresenceStore {
  private readonly records = new Map<string, PresenceCellRecord>();

  registerPlayerLocation(
    playerId: string,
    input: { lat?: number; lng?: number; geohashCell?: string; radiusKm: 5 | 15 },
    now = Date.now()
  ): { ok: true; geohashCell: string; neighborCells: string[] } | { ok: false; error: string } {
    let cell = input.geohashCell?.toLowerCase();
    if (!cell && typeof input.lat === 'number' && typeof input.lng === 'number') {
      cell = encodeCoarseGeohash(input.lat, input.lng, 5);
    }
    if (!cell || !isValidCoarseGeohash(cell)) {
      return { ok: false, error: 'Valid coarse geohash or coordinates required.' };
    }

    const existing = this.records.get(playerId);
    let switchesInWindow = 0;
    let windowStart = now;

    if (existing) {
      const sameWindow = now - existing.windowStart < SWITCH_WINDOW_MS;
      windowStart = sameWindow ? existing.windowStart : now;
      switchesInWindow = sameWindow ? existing.switchesInWindow : 0;

      if (existing.geohashCell !== cell) {
        switchesInWindow += 1;
        if (switchesInWindow > MAX_CELL_SWITCHES_PER_MIN) {
          return {
            ok: false,
            error: 'Location cell changes are rate-limited to prevent spoofing.',
          };
        }
      }
    }

    this.records.set(playerId, {
      geohashCell: cell,
      radiusKm: input.radiusKm,
      updatedAt: now,
      switchesInWindow,
      windowStart,
    });

    const neighborCells = input.radiusKm === 5 ? [cell] : getGeohashNeighbors(cell);
    return { ok: true, geohashCell: cell, neighborCells };
  }

  clearPlayer(playerId: string): void {
    this.records.delete(playerId);
  }

  getPlayerCell(playerId: string, now = Date.now()): PresenceCellRecord | null {
    const rec = this.records.get(playerId);
    if (!rec) return null;
    if (now - rec.updatedAt > CELL_TTL_MS) {
      this.records.delete(playerId);
      return null;
    }
    return rec;
  }

  countNearbyPlayers(neighborCells: string[], excludePlayerId?: string, now = Date.now()): number {
    const cellSet = new Set(neighborCells);
    let count = 0;
    for (const [pid, rec] of this.records.entries()) {
      if (now - rec.updatedAt > CELL_TTL_MS) {
        this.records.delete(pid);
        continue;
      }
      if (pid === excludePlayerId) continue;
      if (cellSet.has(rec.geohashCell)) {
        count += 1;
      }
    }
    return count;
  }
}
