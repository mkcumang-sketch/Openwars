import React from 'react';
import { Camera, LogOut, Play, RotateCcw, Sliders } from 'lucide-react';
import { motionController } from '../lib/motion';
import { useGameStore } from '../store/useGameStore';

interface PauseModalProps {
  onResume: () => void;
  onLeave: () => void;
  onRestart?: () => void;
  onToggleCamera: () => void;
}

export function PauseModal({ onResume, onLeave, onRestart, onToggleCamera }: PauseModalProps) {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const cameraStatus = useGameStore((s) => s.cameraStatus);
  const combatMode = useGameStore((s) => s.combatMode);
  const [confirmingLeave, setConfirmingLeave] = React.useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Match paused"
      className="safe-top safe-bottom safe-x fixed inset-0 z-40 flex items-center justify-center bg-[#070A10]/80 px-4 backdrop-blur-md"
    >
      <div className="ow-card flex w-full max-w-[400px] flex-col gap-4 rounded-2xl p-5">
        <div className="border-b border-slate-400/20 pb-3">
          <div className="ow-section-label">Paused</div>
          <h2 className="mt-0.5 text-xl font-extrabold text-[#F2EFE8]">Game Paused</h2>
        </div>

        <label className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-bold text-[#A6AB9D]">
            <span className="flex items-center gap-1.5">
              <Sliders className="h-3.5 w-3.5 text-[#D96B27]" aria-hidden="true" />
              Aim Speed
            </span>
            <span className="text-[#D96B27]">{settings.sensitivityX.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.4}
            step={0.05}
            value={settings.sensitivityX}
            onChange={(e) => {
              const v = Number(e.target.value);
              updateSettings({ sensitivityX: v, sensitivityY: v * 0.9 });
              motionController.setConfig({ sensitivityX: v, sensitivityY: v * 0.9 });
            }}
            className="accent-[#D96B27]"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => motionController.recalibrate()}
            className="ow-btn-secondary flex h-11 items-center justify-center gap-1.5 rounded-lg text-xs"
          >
            <RotateCcw className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
            <span>Reset Aim</span>
          </button>

          <button
            type="button"
            onClick={onToggleCamera}
            className="ow-btn-secondary flex h-11 items-center justify-center gap-1.5 rounded-lg text-xs"
          >
            <Camera className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
            <span>{cameraStatus === 'active' ? 'Camera Off' : 'Camera On'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onResume}
          className="ow-btn-primary flex h-12 items-center justify-center gap-2 rounded-xl text-sm"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          <span>Resume Game</span>
        </button>

        {combatMode === 'solo' && onRestart && !confirmingLeave && (
          <button
            type="button"
            onClick={onRestart}
            className="ow-btn-secondary flex h-11 items-center justify-center gap-2 rounded-lg text-xs font-bold"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Restart Match</span>
          </button>
        )}

        {confirmingLeave ? (
          <div className="flex flex-col gap-2 rounded-xl border border-[#FF6B00]/50 bg-[#FF6B00]/10 p-3">
            <div className="text-center text-xs font-bold text-[#F2EFE8]">
              Leave this match?
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmingLeave(false)}
                className="ow-btn-secondary h-10 rounded-lg text-xs font-bold"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={onLeave}
                className="ow-btn-danger h-10 rounded-lg text-xs font-bold"
              >
                Yes, Leave
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (combatMode === 'multiplayer') setConfirmingLeave(true);
              else onLeave();
            }}
            className="ow-btn-secondary flex h-12 items-center justify-center gap-2 rounded-xl text-sm"
          >
            <LogOut className="h-4 w-4 text-[#FF6B00]" aria-hidden="true" />
            <span>{combatMode === 'solo' ? 'Finish & See Score' : 'Leave Match'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
