import React, { useState } from 'react';
import { Globe, Lock, MapPin, Radar, ShieldAlert } from 'lucide-react';
import type { RoomSnapshot } from '@lightwars/shared';
import { ScreenShell } from '../components/ScreenShell';
import { StatusPill } from '../components/StatusPill';
import { clearNearbyCell, registerNearbyCell } from '../lib/api';
import { requestCoarseLocation } from '../lib/geolocation';
import { connectGameSocket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

export function NearbyScreen() {
  const operator = useGameStore((s) => s.operator);
  const gpsStatus = useGameStore((s) => s.gpsStatus);
  const gpsError = useGameStore((s) => s.gpsError);
  const geohashCell = useGameStore((s) => s.geohashCell);
  const nearbyData = useGameStore((s) => s.nearbyData);
  const setGpsState = useGameStore((s) => s.setGpsState);
  const setNearbyData = useGameStore((s) => s.setNearbyData);
  const setRoomSnapshot = useGameStore((s) => s.setRoomSnapshot);
  const setScreen = useGameStore((s) => s.setScreen);
  const setBannerError = useGameStore((s) => s.setBannerError);

  const [radiusKm, setRadiusKm] = useState<5 | 15>(15);
  const [mode, setMode] = useState<'ffa' | 'tdm'>('ffa');
  const [loading, setLoading] = useState(false);

  const handleScanNearby = async () => {
    if (!operator) return;
    setBannerError(null);
    setGpsState('requesting', geohashCell, null);
    setLoading(true);

    try {
      const loc = await requestCoarseLocation();
      if (loc.status !== 'granted' || !loc.geohashCell) {
        setGpsState(loc.status, null, loc.error ?? 'Location unavailable.');
        return;
      }

      setGpsState('granted', loc.geohashCell, null);
      const stats = await registerNearbyCell(operator.token, loc.geohashCell, radiusKm);
      setNearbyData(stats);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Nearby scan failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleOptOut = async () => {
    if (!operator) return;
    await clearNearbyCell(operator.token).catch(() => undefined);
    setGpsState('idle', null, null);
    setNearbyData(null);
  };

  const handleDeployNearby = () => {
    if (!operator || !geohashCell) return;
    const socket = connectGameSocket(operator.token);
    socket.emit(
      'matchmaking:join',
      {
        mode,
        maxPlayers: 8,
        isNearby: true,
        geohashCell,
        radiusKm,
      },
      (ack: { ok: boolean; error?: string; snapshot?: RoomSnapshot }) => {
        if (!ack?.ok || !ack.snapshot) {
          setBannerError(ack?.error || 'Failed to enter nearby sector room.');
          return;
        }
        setRoomSnapshot(ack.snapshot);
        setScreen('waiting');
      }
    );
  };

  const handleJoinRoom = (roomId: string) => {
    if (!operator) return;
    const socket = connectGameSocket(operator.token);
    socket.emit(
      'room:join',
      { roomId },
      (ack: { ok: boolean; error?: string; snapshot?: RoomSnapshot }) => {
        if (!ack?.ok || !ack.snapshot) {
          setBannerError(ack?.error || 'Unable to join room.');
          return;
        }
        setRoomSnapshot(ack.snapshot);
        setScreen('waiting');
      }
    );
  };

  return (
    <ScreenShell
      title="Nearby Players"
      subtitle="Opt-in coarse sector discovery"
      onBack={() => setScreen('lobby')}
    >
      <div className="ow-card flex flex-col gap-2 rounded-lg p-4 text-sm text-[#A6AB9D]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-bold text-[#F2EFE8]">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            PRIVACY-FIRST GEOLOCATION
          </span>
          <StatusPill
            label={geohashCell ? `CELL ${geohashCell.toUpperCase()}` : 'OPT-IN ONLY'}
            tone={geohashCell ? 'solid' : 'outline'}
          />
        </div>
        <p>
          Coordinates are quantized on-device to a coarse 5-character geohash cell (~4.9 km). Exact
          GPS coordinates are never stored or shared with other players.
        </p>
      </div>

      <div className="ow-card flex flex-col gap-3 rounded-lg p-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setRadiusKm(5)}
            className={`rounded-md py-2.5 text-sm font-bold ${
              radiusKm === 5 ? 'ow-btn-primary' : 'ow-btn-secondary'
            }`}
          >
            5 KM CELL
          </button>
          <button
            type="button"
            onClick={() => setRadiusKm(15)}
            className={`rounded-md py-2.5 text-sm font-bold ${
              radiusKm === 15 ? 'ow-btn-primary' : 'ow-btn-secondary'
            }`}
          >
            15 KM SECTOR
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('ffa')}
            className={`rounded-md py-2.5 text-sm font-bold ${
              mode === 'ffa' ? 'ow-btn-primary' : 'ow-btn-secondary'
            }`}
          >
            FREE FOR ALL
          </button>
          <button
            type="button"
            onClick={() => setMode('tdm')}
            className={`rounded-md py-2.5 text-sm font-bold ${
              mode === 'tdm' ? 'ow-btn-primary' : 'ow-btn-secondary'
            }`}
          >
            TEAM DEATHMATCH
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleScanNearby}
            className="ow-btn-primary flex h-12 flex-1 items-center justify-center gap-2 rounded-md text-sm disabled:opacity-50"
          >
            <Radar className="h-4 w-4" aria-hidden="true" />
            <span>
              {loading ? 'SCANNING SECTOR...' : geohashCell ? 'REFRESH SECTOR' : 'ALLOW GPS & SCAN'}
            </span>
          </button>
          {geohashCell && (
            <button
              type="button"
              onClick={handleOptOut}
              className="ow-btn-secondary rounded-md px-3 text-xs"
            >
              OPT OUT
            </button>
          )}
        </div>
      </div>

      {(gpsStatus === 'denied' || gpsStatus === 'unavailable') && (
        <div className="ow-card flex flex-col gap-3 rounded-lg border-[#D96B27] p-4">
          <div className="flex items-start gap-2.5 text-sm text-[#F2EFE8]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <div className="font-bold">LOCATION ACCESS UNAVAILABLE</div>
              <p className="mt-1 text-[#A6AB9D]">{gpsError}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setScreen('matchmaking')}
              className="ow-btn-primary flex h-11 items-center justify-center gap-1.5 rounded-md text-xs"
            >
              <Globe className="h-4 w-4" aria-hidden="true" />
              <span>WORLDWIDE</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen('private')}
              className="ow-btn-secondary flex h-11 items-center justify-center gap-1.5 rounded-md text-xs"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>ROOM CODE</span>
            </button>
          </div>
        </div>
      )}

      {nearbyData && (
        <div className="ow-card flex flex-col gap-3 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#F2EFE8]">
              SECTOR {nearbyData.geohashCell.toUpperCase()}
            </span>
            <span className="text-xs font-semibold text-[#A6AB9D]">
              {nearbyData.nearbyPlayersCount} NEARBY PLAYERS
            </span>
          </div>

          {nearbyData.activeRooms.length === 0 ? (
            <p className="text-sm text-[#A6AB9D]">
              No open nearby skirmishes found in this sector yet. Start one now.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {nearbyData.activeRooms.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-md border border-slate-400/20 bg-[#121512] px-3 py-2.5"
                >
                  <div>
                    <div className="text-sm font-bold text-[#F2EFE8]">{r.name}</div>
                    <div className="text-xs text-[#A6AB9D]">
                      {r.mode.toUpperCase()} · {r.playerCount}/{r.maxPlayers} PLAYERS
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJoinRoom(r.id)}
                    className="ow-btn-primary rounded-md px-3 py-2 text-xs"
                  >
                    JOIN
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleDeployNearby}
            className="ow-btn-primary flex h-12 items-center justify-center rounded-md text-sm"
          >
            MATCHMAKE IN SECTOR {nearbyData.geohashCell.toUpperCase()}
          </button>
        </div>
      )}
    </ScreenShell>
  );
}
