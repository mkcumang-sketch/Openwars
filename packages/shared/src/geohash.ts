const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export const COARSE_GEOHASH_PRECISION = 5; // ~4.9km x 4.9km cell

export interface GeohashBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

/**
 * Encodes coordinates into a coarse Base32 geohash cell.
 * Precision is clamped to <= 5 so exact user coordinates are never stored or shared.
 */
export function encodeCoarseGeohash(lat: number, lng: number, precision = COARSE_GEOHASH_PRECISION): string {
  const safePrecision = Math.max(1, Math.min(COARSE_GEOHASH_PRECISION, Math.floor(precision)));
  const clampedLat = Math.max(-90, Math.min(90, lat));
  const clampedLng = Math.max(-180, Math.min(180, lng));

  let idx = 0;
  let bit = 0;
  let evenBit = true;
  let hash = '';

  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;

  while (hash.length < safePrecision) {
    if (evenBit) {
      const mid = (lngMin + lngMax) / 2;
      if (clampedLng >= mid) {
        idx = idx * 2 + 1;
        lngMin = mid;
      } else {
        idx = idx * 2;
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (clampedLat >= mid) {
        idx = idx * 2 + 1;
        latMin = mid;
      } else {
        idx = idx * 2;
        latMax = mid;
      }
    }
    evenBit = !evenBit;
    if (++bit === 5) {
      hash += BASE32[idx];
      bit = 0;
      idx = 0;
    }
  }
  return hash;
}

export function decodeGeohashBounds(geohash: string): GeohashBounds {
  let evenBit = true;
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;

  for (const ch of geohash.toLowerCase()) {
    const idx = BASE32.indexOf(ch);
    if (idx === -1) {
      throw new Error(`Invalid geohash character: ${ch}`);
    }
    for (let n = 4; n >= 0; n--) {
      const bitN = (idx >> n) & 1;
      if (evenBit) {
        const mid = (lngMin + lngMax) / 2;
        if (bitN === 1) lngMin = mid;
        else lngMax = mid;
      } else {
        const mid = (latMin + latMax) / 2;
        if (bitN === 1) latMin = mid;
        else latMax = mid;
      }
      evenBit = !evenBit;
    }
  }
  return { minLat: latMin, maxLat: latMax, minLng: lngMin, maxLng: lngMax };
}

/**
 * Returns the 8 surrounding cells + center cell for proximity matching (~15km radius at precision 5).
 */
export function getGeohashNeighbors(geohash: string): string[] {
  const precision = geohash.length;
  const bounds = decodeGeohashBounds(geohash);
  const centerLat = (bounds.minLat + bounds.maxLat) / 2;
  const centerLng = (bounds.minLng + bounds.maxLng) / 2;
  const latStep = bounds.maxLat - bounds.minLat;
  const lngStep = bounds.maxLng - bounds.minLng;

  const set = new Set<string>([geohash.toLowerCase()]);
  for (let dLat = -1; dLat <= 1; dLat++) {
    for (let dLng = -1; dLng <= 1; dLng++) {
      let nLat = Math.max(-89.999, Math.min(89.999, centerLat + dLat * latStep));
      let nLng = centerLng + dLng * lngStep;
      if (nLng > 180) nLng -= 360;
      if (nLng < -180) nLng += 360;
      set.add(encodeCoarseGeohash(nLat, nLng, precision));
    }
  }
  return Array.from(set);
}

export function isValidCoarseGeohash(value: string): boolean {
  return /^[0-9b-hjkmnp-z]{4,5}$/.test(value);
}
