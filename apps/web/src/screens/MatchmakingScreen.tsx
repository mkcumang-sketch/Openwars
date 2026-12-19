import React, { useEffect, useState } from 'react';
import { Globe, RefreshCw, Users } from 'lucide-react';
import type { RoomSnapshot } from '@lightwars/shared';
import { ScreenShell } from '../components/ScreenShell';
import { StatusPill } from '../components/StatusPill';
import { fetchPublicRooms } from '../lib/api';
import { connectGameSocket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

export function MatchmakingScreen() {
  const operator = useGameStore((s) => s.operator);
  const publicRooms = useGameStore((s) => s.publicRooms);
  const setPublicRooms = useGameStore((s) => s.setPublicRooms);
  const setRoomSnapshot = useGameStore((s) => s.setRoomSnapshot);
  const setScreen = useGameStore((s) => s.setScreen);
  const setBannerError = useGameStore((s) => s.setBannerError);

  const [mode, setMode] = useState<'ffa' | 'tdm'>('ffa');
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [loading, setLoading] = useState(false);

  const refreshRooms = async () => {
    setLoading(true);
    try {
      const res = await fetchPublicRooms();
      setPublicRooms(res.rooms);
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshRooms();
  }, []);

  const handleAutoMatch = () => {
    if (!operator) return;
    const socket = connectGameSocket(operator.token);
    socket.emit(
      'matchmaking:join',
      { mode, maxPlayers, isNearby: false },
      (ack: { ok: boolean; error?: string; snapshot?: RoomSnapshot }) => {
        if (!ack?.ok || !ack.snapshot) {
          setBannerError(ack?.error || 'Matchmaking failed.');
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
      title="WORLDWIDE MATCH"
      subtitle="Public real-time combat arenas"
      onBack={() => setScreen('lobby')}
      rightSlot={
        <button
          type="button"
          onClick={refreshRooms}
          aria-label="Refresh public rooms"
          className="ow-btn-secondary flex h-11 w-11 items-center justify-center rounded-md"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      }
    >
      <div className="ow-card flex flex-col gap-4 rounded-lg p-4">
        <div className="text-sm font-bold text-[#FFFFFF]">COMBAT MODE</div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setMode('ffa')}
            className={`rounded-md border p-3 text-left transition ${
              mode === 'ffa' ? 'ow-btn-primary' : 'ow-btn-secondary'
            }`}
          >
            <div className="text-sm font-bold">FREE FOR ALL</div>
            <div className={`mt-0.5 text-xs ${mode === 'ffa' ? 'text-[#080808]/75' : 'text-[#A0A0A0]'}`}>
              Solo eliminations
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMode('tdm')}
            className={`rounded-md border p-3 text-left transition ${
              mode === 'tdm' ? 'ow-btn-primary' : 'ow-btn-secondary'
            }`}
          >
            <div className="text-sm font-bold">TEAM DEATHMATCH</div>
            <div className={`mt-0.5 text-xs ${mode === 'tdm' ? 'text-[#080808]/75' : 'text-[#A0A0A0]'}`}>
              Team A vs Team B
            </div>
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-semibold text-[#A0A0A0]">
            <span>ROOM CAPACITY</span>
            <span className="text-[#FFFFFF]">{maxPlayers} PLAYERS</span>
          </div>
          <input
            type="range"
            min={2}
            max={12}
            step={1}
            value={maxPlayers}
            onChange={(e) => setMaxPlayers(Number(e.target.value))}
            className="accent-[#FFFFFF]"
          />
        </label>

        <button
          type="button"
          onClick={handleAutoMatch}
          className="ow-btn-primary flex h-12 items-center justify-center gap-2 rounded-md text-sm"
        >
          <Globe className="h-4 w-4" aria-hidden="true" />
          <span>AUTO-MATCH QUEUE</span>
        </button>
      </div>

      <div className="ow-card flex flex-col gap-3 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-bold text-[#FFFFFF]">
            <Users className="h-4 w-4" aria-hidden="true" />
            LIVE PUBLIC ROOMS
          </span>
          <StatusPill label={`${publicRooms.length} ACTIVE`} tone="outline" />
        </div>

        {publicRooms.length === 0 ? (
          <p className="py-2 text-sm text-[#A0A0A0]">
            No public rooms open right now. Tap AUTO-MATCH QUEUE to open a live arena.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {publicRooms.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-md border border-[#303030] bg-[#080808] px-3 py-2.5"
              >
                <div>
                  <div className="text-sm font-bold text-[#FFFFFF]">{r.name}</div>
                  <div className="text-xs text-[#A0A0A0]">
                    {r.mode.toUpperCase()} · {r.playerCount}/{r.maxPlayers} · {r.phase.toUpperCase()}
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
      </div>
    </ScreenShell>
  );
}
