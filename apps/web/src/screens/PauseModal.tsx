import React from 'react';
import { Camera, LogOut, Play, RotateCcw, Sliders } from 'lucide-react';
import { motionController } from '../lib/motion';
import { useGameStore } from '../store/useGameStore';

interface PauseModalProps {
  onResume: () => void;
  onLeave: () => void;
  onToggleCamera: () => void;
}

export function PauseModal({ onResume, onLeave, onToggleCamera }: PauseModalProps) {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const cameraStatus = useGameStore((s) => s.cameraStatus);
  const combatMode = useGameStore((s) => s.combatMode);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Match paused"
      className="safe-top safe-bottom safe-x fixed inset-0 z-40 flex items-center justify-center bg-[#080808]/90 px-4"
    >
      <div className="ow-card flex w-full max-w-[400px] flex-col gap-4 rounded-lg p-5">
        <div className="border-b border-[#303030] pb-3">
          <div className="text-xs font-semibold uppercase text-[#A0A0A0]">PAUSED</div>
          <h2 className="text-xl font-bold text-[#FFFFFF]">COMBAT PAUSED</h2>
        </div>

        <label className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-semibold text-[#A0A0A0]">
            <span className="flex items-center gap-1.5">
              <Sliders className="h-3.5 w-3.5 text-[#FFFFFF]" aria-hidden="true" />
              AIM SENSITIVITY
            </span>
            <span className="text-[#FFFFFF]">{settings.sensitivityX.toFixed(2)}x</span>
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
            className="accent-[#FFFFFF]"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => motionController.recalibrate()}
            className="ow-btn-secondary flex h-11 items-center justify-center gap-1.5 rounded-md text-xs"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>RECALIBRATE</span>
          </button>

          <button
            type="button"
            onClick={onToggleCamera}
            className="ow-btn-secondary flex h-11 items-center justify-center gap-1.5 rounded-md text-xs"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>{cameraStatus === 'active' ? 'CAM OFF' : 'CAM ON'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onResume}
          className="ow-btn-primary flex h-12 items-center justify-center gap-2 rounded-md text-sm"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          <span>RESUME COMBAT</span>
        </button>

        <button
          type="button"
          onClick={onLeave}
          className="ow-btn-secondary flex h-12 items-center justify-center gap-2 rounded-md text-sm"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{combatMode === 'solo' ? 'EXTRACT & END' : 'LEAVE MATCH'}</span>
        </button>
      </div>
    </div>
  );
}
