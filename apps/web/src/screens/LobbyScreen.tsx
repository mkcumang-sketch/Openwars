import React from 'react';
import { Award, Crosshair, Globe, Lock, Radar, Settings, Shield, User } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import { StatusPill } from '../components/StatusPill';
import { useGameStore } from '../store/useGameStore';

export function LobbyScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const openArmory = useGameStore((s) => s.openArmory);
  const operator = useGameStore((s) => s.operator);
  const socketConnected = useGameStore((s) => s.socketConnected);
  const pingMs = useGameStore((s) => s.pingMs);

  return (
    <ScreenShell
      title="COMMAND LOBBY"
      subtitle="Select game mode"
      rightSlot={
        <button
          type="button"
          aria-label="Open Settings"
          onClick={() => setScreen('settings')}
          className="ow-btn-secondary flex h-11 w-11 items-center justify-center rounded-md"
        >
          <Settings className="h-5 w-5" />
        </button>
      }
    >
      <div className="ow-card flex items-center justify-between gap-3 rounded-lg p-4">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#A0A0A0]">
            ACTIVE OPERATOR
          </div>
          <div className="truncate text-xl font-bold text-[#FFFFFF]">
            {operator?.callsign ?? 'UNASSIGNED'}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <StatusPill
              label={socketConnected ? 'ONLINE' : 'CONNECTING'}
              tone={socketConnected ? 'solid' : 'muted'}
            />
            {pingMs !== null && <StatusPill label={`${pingMs} MS`} tone="outline" />}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setScreen('profile')}
          className="ow-btn-primary flex h-11 shrink-0 items-center gap-2 rounded-md px-3.5 text-sm"
        >
          <User className="h-4 w-4" aria-hidden="true" />
          <span>PROFILE</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3">
        <button
          type="button"
          onClick={() => setScreen('solo-setup')}
          className="ow-card flex items-center justify-between gap-4 rounded-lg p-4 text-left transition hover:border-[#FFFFFF] active:scale-[0.99]"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#303030] bg-[#080808] text-[#FFFFFF]">
              <Crosshair className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-base font-bold text-[#FFFFFF]">SOLO TRAINING</div>
              <div className="mt-0.5 text-sm text-[#A0A0A0]">
                Wave survival against drones and boss encounters
              </div>
            </div>
          </div>
          <StatusPill label="SOLO" tone="outline" />
        </button>

        <button
          type="button"
          onClick={() => setScreen('matchmaking')}
          className="ow-card flex items-center justify-between gap-4 rounded-lg p-4 text-left transition hover:border-[#FFFFFF] active:scale-[0.99]"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#303030] bg-[#080808] text-[#FFFFFF]">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-base font-bold text-[#FFFFFF]">WORLDWIDE MATCHMAKING</div>
              <div className="mt-0.5 text-sm text-[#A0A0A0]">
                Public Free For All and Team Deathmatch rooms
              </div>
            </div>
          </div>
          <StatusPill label="LIVE" tone="solid" />
        </button>

        <button
          type="button"
          onClick={() => setScreen('nearby')}
          className="ow-card flex items-center justify-between gap-4 rounded-lg p-4 text-left transition hover:border-[#FFFFFF] active:scale-[0.99]"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#303030] bg-[#080808] text-[#FFFFFF]">
              <Radar className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-base font-bold text-[#FFFFFF]">NEARBY RADAR</div>
              <div className="mt-0.5 text-sm text-[#A0A0A0]">
                Opt-in coarse GPS matchmaking without exact location
              </div>
            </div>
          </div>
          <StatusPill label="GPS" tone="outline" />
        </button>

        <button
          type="button"
          onClick={() => setScreen('private')}
          className="ow-card flex items-center justify-between gap-4 rounded-lg p-4 text-left transition hover:border-[#FFFFFF] active:scale-[0.99]"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#303030] bg-[#080808] text-[#FFFFFF]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-base font-bold text-[#FFFFFF]">PRIVATE SQUAD ROOM</div>
              <div className="mt-0.5 text-sm text-[#A0A0A0]">
                Create or join with a 6-character invite code (2–12 players)
              </div>
            </div>
          </div>
          <StatusPill label="CODE" tone="outline" />
        </button>
        <button
          type="button"
          onClick={() => openArmory('lobby')}
          className="ow-card flex items-center justify-between gap-4 rounded-lg p-4 text-left transition hover:border-[#FFFFFF] active:scale-[0.99]"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#303030] bg-[#080808] text-[#FFFFFF]">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-base font-bold text-[#FFFFFF]">WEAPON ARMORY</div>
              <div className="mt-0.5 text-sm text-[#A0A0A0]">
                3D weapon inspection, specs and mechanics preview
              </div>
            </div>
          </div>
          <StatusPill label="3D" tone="outline" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={() => setScreen('leaderboard')}
          className="ow-btn-secondary flex h-12 items-center justify-center gap-2 rounded-md text-sm"
        >
          <Award className="h-4 w-4" aria-hidden="true" />
          <span>LEADERBOARD</span>
        </button>
        <button
          type="button"
          onClick={() => setScreen('settings')}
          className="ow-btn-secondary flex h-12 items-center justify-center gap-2 rounded-md text-sm"
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
          <span>SETTINGS</span>
        </button>
      </div>
    </ScreenShell>
  );
}
