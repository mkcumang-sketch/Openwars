import React, { useEffect, useState } from 'react';
import { Check, Copy, Play, Shield, Users } from 'lucide-react';
import { WEAPONS, WEAPON_ORDER, type WeaponId } from '@lightwars/shared';
import { ScreenShell } from '../components/ScreenShell';
import { StatusPill } from '../components/StatusPill';
import { cameraEngine } from '../lib/camera';
import { motionController } from '../lib/motion';
import { audioEngine } from '../lib/audio';
import { getGameSocket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

export function WaitingRoomScreen() {
  const operator = useGameStore((s) => s.operator);
  const roomSnapshot = useGameStore((s) => s.roomSnapshot);
  const settings = useGameStore((s) => s.settings);
  const selectedWeapon = useGameStore((s) => s.selectedWeapon);
  const setSelectedWeapon = useGameStore((s) => s.setSelectedWeapon);
  const setCombatMode = useGameStore((s) => s.setCombatMode);
  const setScreen = useGameStore((s) => s.setScreen);
  const openArmory = useGameStore((s) => s.openArmory);
  const setRoomSnapshot = useGameStore((s) => s.setRoomSnapshot);
  const setBannerError = useGameStore((s) => s.setBannerError);
  const setCameraState = useGameStore((s) => s.setCameraState);
  const setMotionStatus = useGameStore((s) => s.setMotionStatus);
  const roomNotices = useGameStore((s) => s.roomNotices);

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (roomSnapshot && (roomSnapshot.phase === 'countdown' || roomSnapshot.phase === 'active')) {
      setCombatMode('multiplayer');
      setScreen('combat');
    }
  }, [roomSnapshot?.phase]);

  if (!roomSnapshot) {
    return (
      <ScreenShell title="WAITING ROOM" onBack={() => setScreen('lobby')}>
        <p className="text-sm text-[#A6AB9D]">No active room session.</p>
      </ScreenShell>
    );
  }

  const isHost = operator?.id === roomSnapshot.hostId;
  const me = roomSnapshot.players.find((p) => p.id === operator?.id);
  const socket = getGameSocket();

  const handleCopyCode = async () => {
    await navigator.clipboard?.writeText(roomSnapshot.code).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const prepareSensors = async () => {
    audioEngine.unlock();
    if (settings.cameraEnabled && !cameraEngine.isStreamActive()) {
      const camRes = await cameraEngine.start();
      setCameraState(camRes.status, camRes.error ?? null);
    }
    const mStatus = await motionController.requestPermissionAndStart();
    setMotionStatus(mStatus);
    motionController.recalibrate();
  };

  const handleToggleReady = async () => {
    await prepareSensors();
    socket?.emit('room:ready', { ready: !me?.ready });
  };

  const handleStartMatch = async () => {
    await prepareSensors();
    socket?.emit('room:start', (ack: { ok: boolean; error?: string }) => {
      if (!ack?.ok) {
        setBannerError(ack?.error || 'Unable to start match.');
      }
    });
  };

  const handleLeave = () => {
    socket?.emit('room:leave', () => {
      setRoomSnapshot(null);
      setScreen('lobby');
    });
  };

  return (
    <ScreenShell
      title={roomSnapshot.name.toUpperCase()}
      subtitle={`${roomSnapshot.mode.toUpperCase()} · ${roomSnapshot.players.length}/${roomSnapshot.maxPlayers} PLAYERS`}
      onBack={handleLeave}
    >
      <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
        <div className="flex flex-col gap-3">
          <div className="ow-card flex items-center justify-between gap-3 rounded-lg p-4">
            <div>
              <div className="ow-section-label">INVITE CODE</div>
              <div
                data-testid="invite-code"
                className="font-hud text-2xl font-bold tracking-[0.22em] text-[#F2EFE8]"
              >
                {roomSnapshot.code}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="ow-btn-primary flex h-11 items-center gap-1.5 rounded-lg px-3.5 text-xs"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'COPIED' : 'COPY CODE'}</span>
            </button>
          </div>

          {roomSnapshot.mode === 'tdm' && (
            <div className="ow-card flex flex-col gap-2.5 rounded-lg p-4">
              <div className="ow-section-label">SELECT TEAM</div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => socket?.emit('room:team', { team: 'cyan' })}
                  className={`flex h-11 items-center justify-center gap-2 rounded-lg text-xs font-bold ${
                    me?.team === 'cyan' ? 'ow-btn-primary' : 'ow-btn-secondary'
                  }`}
                >
                  <Shield className="h-4 w-4" aria-hidden="true" />
                  <span>TEAM ALPHA</span>
                </button>
                <button
                  type="button"
                  onClick={() => socket?.emit('room:team', { team: 'crimson' })}
                  className={`flex h-11 items-center justify-center gap-2 rounded-lg text-xs font-bold ${
                    me?.team === 'crimson' ? 'ow-btn-primary' : 'ow-btn-secondary'
                  }`}
                >
                  <Shield className="h-4 w-4" aria-hidden="true" />
                  <span>TEAM BRAVO</span>
                </button>
              </div>
            </div>
          )}

          <div className="ow-card flex flex-col gap-2 rounded-lg p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="ow-section-label">
                LOADOUT ({WEAPONS[me?.weaponId ?? selectedWeapon].name})
              </div>
              <button
                type="button"
                onClick={() => openArmory('waiting')}
                className="ow-btn-secondary rounded-lg px-2 py-1 text-[11px] font-bold"
              >
                3D INSPECT
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {WEAPON_ORDER.map((wId: WeaponId) => (
                <button
                  key={wId}
                  type="button"
                  onClick={() => {
                    audioEngine.playWeaponSwitch();
                    setSelectedWeapon(wId);
                    socket?.emit('room:weapon', { weaponId: wId });
                  }}
                  className={`rounded-lg py-2 text-center text-xs font-bold ${
                    (me?.weaponId ?? selectedWeapon) === wId ? 'ow-btn-primary' : 'ow-btn-secondary'
                  }`}
                >
                  {WEAPONS[wId].code}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="ow-card flex flex-col gap-2.5 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold tracking-[0.1em] text-[#F2EFE8]">
                <Users className="h-4 w-4" aria-hidden="true" />
                ROSTER
              </span>
              <span className="font-hud text-xs text-[#A6AB9D]">
                {roomSnapshot.players.length}/{roomSnapshot.maxPlayers}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {roomSnapshot.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-slate-400/20 bg-[#121512] px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#F2EFE8]">{p.callsign}</span>
                    {p.id === roomSnapshot.hostId && <StatusPill label="HOST" tone="solid" />}
                  </div>
                  <StatusPill
                    label={p.ready ? 'READY' : p.connected ? 'STANDBY' : 'OFFLINE'}
                    tone={p.ready ? 'solid' : 'muted'}
                  />
                </div>
              ))}
            </div>
            {roomNotices.length > 0 && (
              <div className="border-t border-slate-400/20 pt-2 text-xs text-[#A6AB9D]">
                {roomNotices[0].message}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleToggleReady}
              className={`flex h-12 items-center justify-center rounded-lg text-xs font-bold tracking-[0.08em] ${
                me?.ready ? 'ow-btn-primary' : 'ow-btn-secondary'
              }`}
            >
              {me?.ready ? 'READY CONFIRMED' : 'MARK READY & CALIBRATE'}
            </button>

            {isHost && (
              <button
                type="button"
                onClick={handleStartMatch}
                className="ow-btn-primary flex h-12 items-center justify-center gap-2 rounded-lg text-xs tracking-[0.08em]"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>START MATCH ({roomSnapshot.players.length}/2 MIN)</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </ScreenShell>
  );
}
