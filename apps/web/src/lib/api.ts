import type {
  LeaderboardEntry,
  NearbyCellStats,
  PlayerProfile,
  RoomSummary,
} from '@lightwars/shared';

function isLoopbackUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(url);
}

/**
 * Resolves the API/WebSocket base URL.
 * - In Vite dev (`import.meta.env.DEV`), uses same-origin relative paths ('') when unset or loopback
 *   so LAN HTTPS devices proxy cleanly through Vite without mixed-content or localhost bugs.
 * - In production builds, requires a non-loopback VITE_SERVER_URL (HTTPS) pointing to the persistent backend.
 */
export function getServerBaseUrl(): string {
  const envUrl = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim();
  if (import.meta.env.DEV) {
    if (!envUrl || isLoopbackUrl(envUrl)) return '';
    return envUrl.replace(/\/+$/, '');
  }
  if (!envUrl || isLoopbackUrl(envUrl)) {
    return '';
  }
  return envUrl.replace(/\/+$/, '');
}

async function apiFetch<T>(path: string, opts?: RequestInit & { token?: string }): Promise<T> {
  const baseUrl = getServerBaseUrl();
  if (!import.meta.env.DEV && !baseUrl) {
    throw new Error(
      'Production multiplayer server URL (VITE_SERVER_URL) is not configured on this frontend deployment.'
    );
  }

  const headers = new Headers(opts?.headers);
  if (opts?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (opts?.token) {
    headers.set('Authorization', `Bearer ${opts.token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...opts,
      headers,
      credentials: 'same-origin',
    });
  } catch {
    throw new Error(
      'Unable to reach OPENWAR server. Verify the backend is running and reachable over HTTPS.'
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function createGuestSession(callsign: string): Promise<{
  token: string;
  operator: { id: string; callsign: string; isGuest: boolean };
}> {
  return apiFetch('/api/auth/guest', {
    method: 'POST',
    body: JSON.stringify({ callsign }),
  });
}

export async function registerUserAccount(
  email: string,
  callsign: string,
  password: string
): Promise<{
  token: string;
  operator: { id: string; callsign: string; isGuest: boolean };
}> {
  return apiFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, callsign, password }),
  });
}

export async function loginUserAccount(
  identifier: string,
  password: string
): Promise<{
  token: string;
  operator: { id: string; callsign: string; isGuest: boolean };
}> {
  return apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}

export async function fetchMyProfile(token: string): Promise<PlayerProfile> {
  return apiFetch('/api/profile/me', { token });
}

export async function fetchLeaderboard(): Promise<{ entries: LeaderboardEntry[] }> {
  return apiFetch('/api/leaderboard');
}

export async function fetchPublicRooms(): Promise<{ rooms: RoomSummary[] }> {
  return apiFetch('/api/rooms/public');
}

export async function registerNearbyCell(
  token: string,
  geohashCell: string,
  radiusKm: 5 | 15
): Promise<NearbyCellStats> {
  return apiFetch('/api/nearby/register', {
    method: 'POST',
    token,
    body: JSON.stringify({ geohashCell, radiusKm }),
  });
}

export async function clearNearbyCell(token: string): Promise<void> {
  await apiFetch('/api/nearby/register', {
    method: 'DELETE',
    token,
  });
}

export async function submitSoloResult(
  token: string,
  payload: {
    score: number;
    kills: number;
    deaths: number;
    shotsFired: number;
    shotsHit: number;
    waveReached: number;
    durationMs: number;
  }
): Promise<void> {
  await apiFetch('/api/solo/result', {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  });
}
