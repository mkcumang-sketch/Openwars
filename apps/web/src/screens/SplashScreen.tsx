import React from 'react';
import { Crosshair, ShieldCheck, Smartphone, Wifi } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../lib/audio';

export function SplashScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const operator = useGameStore((s) => s.operator);

  const handleEnter = () => {
    audioEngine.unlock();
    setScreen(operator ? 'lobby' : 'auth');
  };

  return (
    <div className="safe-top safe-bottom safe-x flex min-h-[100dvh] w-full flex-col items-center justify-between bg-[#080808] px-5 py-8 text-[#FFFFFF]">
      <div className="flex w-full max-w-[480px] items-center justify-between border-b border-[#303030] pb-3 text-xs text-[#A0A0A0]">
        <span>OPENWAR · v1.0</span>
        <span>MOBILE MULTIPLAYER</span>
      </div>

      <div className="flex w-full max-w-[480px] flex-col items-center text-center">
        <div className="ow-card mb-6 flex h-20 w-20 items-center justify-center rounded-xl">
          <Crosshair className="h-10 w-10 text-[#FFFFFF]" aria-hidden="true" />
        </div>

        <h1 className="text-2xl font-bold tracking-wider text-[#FFFFFF]">OPENWAR</h1>
        <p className="mt-3 max-w-[360px] text-base text-[#A0A0A0]">
          Real-time camera-backed laser combat. Aim with your device motion or touch controls and
          battle players in live rooms.
        </p>

        <div className="mt-7 grid w-full grid-cols-3 gap-2.5 text-left">
          <div className="ow-card rounded-lg p-3">
            <Smartphone className="mb-1.5 h-4 w-4 text-[#FFFFFF]" aria-hidden="true" />
            <div className="text-sm font-bold text-[#FFFFFF]">Camera Feed</div>
            <div className="mt-0.5 text-xs text-[#A0A0A0]">Live rear lens</div>
          </div>
          <div className="ow-card rounded-lg p-3">
            <Wifi className="mb-1.5 h-4 w-4 text-[#FFFFFF]" aria-hidden="true" />
            <div className="text-sm font-bold text-[#FFFFFF]">20 Hz Sync</div>
            <div className="mt-0.5 text-xs text-[#A0A0A0]">Server-authoritative</div>
          </div>
          <div className="ow-card rounded-lg p-3">
            <ShieldCheck className="mb-1.5 h-4 w-4 text-[#FFFFFF]" aria-hidden="true" />
            <div className="text-sm font-bold text-[#FFFFFF]">5 Weapons</div>
            <div className="mt-0.5 text-xs text-[#A0A0A0]">Health kits &amp; dodge</div>
          </div>
        </div>
      </div>

      <div className="w-full max-w-[480px]">
        <button
          type="button"
          onClick={handleEnter}
          className="ow-btn-primary flex h-12 w-full items-center justify-center rounded-lg text-base tracking-wide transition active:scale-[0.98]"
        >
          INITIALIZE VISOR
        </button>
      </div>
    </div>
  );
}
