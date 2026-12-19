import React, { useState } from 'react';
import { KeyRound, PlusCircle } from 'lucide-react';
import type { RoomSnapshot } from '@lightwars/shared';
import { ScreenShell } from '../components/ScreenShell';
import { connectGameSocket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

export function PrivateRoomScreen() {
  const operator = useGameStore((s) => s.operator);
  const setRoomSnapshot = useGameStore((s) => s.setRoomSnapshot);
  const setScreen = useGameStore((s) => s.setScreen);
  const setBannerError = useGameStore((s) => s.setBannerError);

  const [roomName, setRoomName] = useState('Squad Skirmish');
  const [mode, setMode] = useState<'ffa' | 'tdm'>('tdm');
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [inviteCode, setInviteCode] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!operator) return;
    const socket = connectGameSocket(operator.token);
    socket.emit(
      'room:create',
      {
        name: roomName.trim() || 'Squad Skirmish',
        mode,
        isPrivate: true,
        isNearby: false,
        maxPlayers,
      },
      (ack: { ok: boolean; error?: string; snapshot?: RoomSnapshot }) => {
        if (!ack?.ok || !ack.snapshot) {
          setBannerError(ack?.error || 'Could not create private room.');
          return;
        }
        setRoomSnapshot(ack.snapshot);
        setScreen('waiting');
      }
    );
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!operator) return;
    const code = inviteCode.trim().toUpperCase();
    if (code.length !== 6) {
      setBannerError('Enter a valid 6-character invite code.');
      return;
    }
    const socket = connectGameSocket(operator.token);
    socket.emit(
      'room:join',
      { code },
      (ack: { ok: boolean; error?: string; snapshot?: RoomSnapshot }) => {
        if (!ack?.ok || !ack.snapshot) {
          setBannerError(ack?.error || 'Room code not found.');
          return;
        }
        setRoomSnapshot(ack.snapshot);
        setScreen('waiting');
      }
    );
  };

  return (
    <ScreenShell
      title="PRIVATE SQUAD ROOM"
      subtitle="Invite friends with a 6-character code"
      onBack={() => setScreen('lobby')}
    >
      <form onSubmit={handleJoinByCode} className="ow-card flex flex-col gap-3 rounded-lg p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#FFFFFF]">
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span>JOIN WITH INVITE CODE</span>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            maxLength={6}
            placeholder="AB12CD"
            className="flex-1 rounded-md border border-[#303030] bg-[#080808] px-3.5 py-3 text-base tracking-[0.25em] uppercase text-[#FFFFFF] outline-none focus:border-[#FFFFFF]"
          />
          <button type="submit" className="ow-btn-primary rounded-md px-5 text-sm">
            JOIN
          </button>
        </div>
      </form>

      <form onSubmit={handleCreate} className="ow-card flex flex-col gap-4 rounded-lg p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#FFFFFF]">
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>CREATE PRIVATE ARENA</span>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase text-[#A0A0A0]">Room Title</span>
          <input
            type="text"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            maxLength={32}
            className="rounded-md border border-[#303030] bg-[#080808] px-3.5 py-2.5 text-base text-[#FFFFFF] outline-none focus:border-[#FFFFFF]"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('tdm')}
            className={`rounded-md py-2.5 text-xs font-bold ${
              mode === 'tdm' ? 'ow-btn-primary' : 'ow-btn-secondary'
            }`}
          >
            TEAM DEATHMATCH
          </button>
          <button
            type="button"
            onClick={() => setMode('ffa')}
            className={`rounded-md py-2.5 text-xs font-bold ${
              mode === 'ffa' ? 'ow-btn-primary' : 'ow-btn-secondary'
            }`}
          >
            FREE FOR ALL
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-semibold text-[#A0A0A0]">
            <span>MAX PLAYERS</span>
            <span className="text-[#FFFFFF]">{maxPlayers}</span>
          </div>
          <input
            type="range"
            min={2}
            max={12}
            value={maxPlayers}
            onChange={(e) => setMaxPlayers(Number(e.target.value))}
            className="accent-[#FFFFFF]"
          />
        </label>

        <button type="submit" className="ow-btn-primary flex h-12 items-center justify-center rounded-md text-sm">
          GENERATE PRIVATE CODE
        </button>
      </form>
    </ScreenShell>
  );
}
