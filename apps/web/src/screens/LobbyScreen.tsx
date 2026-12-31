import React from 'react';
import { Award, Crosshair, Database, Gift, Settings, Shield, Users } from 'lucide-react';
import { ScreenShell } from '../components/ScreenShell';
import { getLevelFromXp } from '../lib/progression';
import { useGameStore } from '../store/useGameStore';

export function LobbyScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const openArmory = useGameStore((s) => s.openArmory);
  const progression = useGameStore((s) => s.progression);
  const { level } = getLevelFromXp(progression.xp);

  return (
    <ScreenShell
      title="DRONE INVASION"
      subtitle={`Level ${level} • ${progression.credits} Credits`}
      size="narrow"
      rightSlot={
        <button
          type="button"
          aria-label="Open Settings"
          onClick={() => setScreen('settings')}
          className="ow-btn-secondary flex h-11 w-11 items-center justify-center rounded-lg"
        >
          <Settings className="h-5 w-5" />
        </button>
      }
    >
      <div className="flex flex-1 flex-col justify-center gap-3 py-4">
        <button
          type="button"
          onClick={() => setScreen('solo-setup')}
          className="ow-btn-primary flex h-16 w-full items-center justify-center gap-3 rounded-xl text-base font-extrabold tracking-[0.1em] uppercase active:scale-[0.99]"
        >
          <Crosshair className="h-5 w-5" aria-hidden="true" />
          <span>Play Solo</span>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => openArmory('lobby')}
            className="ow-btn-secondary flex h-14 items-center justify-center gap-2 rounded-xl text-sm font-bold"
          >
            <Shield className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
            <span>Weapons &amp; Upgrades</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('drone-database')}
            className="ow-btn-secondary flex h-14 items-center justify-center gap-2 rounded-xl text-sm font-bold"
          >
            <Database className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
            <span>Drone Database</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('profile')}
            className="ow-btn-secondary flex h-14 items-center justify-center gap-2 rounded-xl text-sm font-bold"
          >
            <Award className="h-4 w-4 text-[#6B7D5E]" aria-hidden="true" />
            <span>Statistics</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('rewards')}
            className="ow-btn-secondary flex h-14 items-center justify-center gap-2 rounded-xl text-sm font-bold"
          >
            <Gift className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
            <span>Rewards</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('settings')}
            className="ow-btn-secondary col-span-2 flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-bold"
          >
            <Settings className="h-4 w-4 text-[#A6AB9D]" aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setScreen('private')}
          className="ow-btn-secondary mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold tracking-wider text-[#A6AB9D]"
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>Multiplayer &amp; Private Rooms</span>
        </button>

        <button
          type="button"
          onClick={() => setScreen('credits')}
          className="text-center text-xs font-semibold text-[#A6AB9D] underline-offset-4 hover:text-[#F2EFE8] hover:underline"
        >
          Credits &amp; Privacy
        </button>
      </div>
    </ScreenShell>
  );
}
