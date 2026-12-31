import React from 'react';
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
    <div className="safe-top safe-bottom safe-x flex min-h-[100dvh] w-full flex-col items-center justify-center px-6 text-center text-[#F2EFE8]">
      <div className="flex max-w-[460px] flex-col items-center gap-4">
        <div className="text-[11px] font-bold tracking-[0.22em] text-[#D96B27] uppercase">
          Living Room Survival
        </div>
        <h1 className="text-5xl font-extrabold tracking-[0.06em] text-[#F2EFE8] sm:text-6xl">
          DRONE <span className="text-[#D96B27]">INVASION</span>
        </h1>
        <p className="text-sm text-[#A6AB9D]">
          Your room. Your battlefield. Your survival.
        </p>

        <button
          type="button"
          onClick={handleEnter}
          className="ow-btn-primary mt-4 flex h-13 w-full max-w-[260px] items-center justify-center rounded-xl text-sm tracking-[0.12em] uppercase active:scale-[0.98]"
        >
          Start Game
        </button>
      </div>
    </div>
  );
}
