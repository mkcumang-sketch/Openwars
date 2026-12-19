import { encodeCoarseGeohash } from '@lightwars/shared';

export type GpsStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable';

export interface CoarseLocationResult {
  status: GpsStatus;
  geohashCell?: string;
  error?: string;
}

/**
 * Requests user geolocation ONLY when invoked from Nearby Matchmaking,
 * immediately encodes into a coarse 5-char geohash (~4.9km cell),
 * and discards exact latitude/longitude without storing or returning them.
 */
export function requestCoarseLocation(): Promise<CoarseLocationResult> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        status: 'unavailable',
        error: 'Geolocation API is unavailable in this browser.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const geohashCell = encodeCoarseGeohash(pos.coords.latitude, pos.coords.longitude, 5);
        resolve({
          status: 'granted',
          geohashCell,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({
            status: 'denied',
            error: 'Location permission denied. Use Worldwide Matchmaking or a Private Room Code.',
          });
        } else {
          resolve({
            status: 'unavailable',
            error: 'Unable to determine coarse sector right now. Try Worldwide or Room Code.',
          });
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 120_000,
      }
    );
  });
}
