import React from 'react';
import { Camera, Compass, Crosshair, Zap } from 'lucide-react';
import { WEAPONS, WEAPON_ORDER } from '@lightwars/shared';
import { ScreenShell } from '../components/ScreenShell';
import { StatusPill } from '../components/StatusPill';
import { cameraEngine } from '../lib/camera';
import { motionController } from '../lib/motion';
import { audioEngine } from '../lib/audio';
import { useGameStore } from '../store/useGameStore';

export function SoloSetupScreen() {
  const selectedWeapon = useGameStore((s) => s.selectedWeapon);
  const setSelectedWeapon = useGameStore((s) => s.setSelectedWeapon);
  const soloStartWave = useGameStore((s) => s.soloStartWave);
  const setSoloStartWave = useGameStore((s) => s.setSoloStartWave);
  const setCombatMode = useGameStore((s) => s.setCombatMode);
  const setScreen = useGameStore((s) => s.setScreen);
  const openArmory = useGameStore((s) => s.openArmory);
  const setCameraState = useGameStore((s) => s.setCameraState);
  const setMotionStatus = useGameStore((s) => s.setMotionStatus);
  const settings = useGameStore((s) => s.settings);

  const handleDeploy = async () => {
    audioEngine.unlock();
    if (settings.cameraEnabled) {
      setCameraState('requesting');
      const camRes = await cameraEngine.start();
      setCameraState(camRes.status, camRes.error ?? null);
    } else {
      cameraEngine.stop();
      setCameraState('idle', null);
    }

    const mStatus = await motionController.requestPermissionAndStart();
    setMotionStatus(mStatus);
    motionController.recalibrate();

    setCombatMode('solo');
    setScreen('combat');
  };

  return (
    <ScreenShell
      title="Play Solo"
      subtitle="Choose your gun and starting round"
      onBack={() => setScreen('lobby')}
    >
      <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-[1.25fr_0.75fr] md:items-start">
        <div className="ow-card flex flex-col gap-3 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="ow-section-label">Choose Your Gun</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openArmory('solo-setup')}
                className="ow-btn-secondary rounded-md px-2.5 py-1 text-[11px] font-bold"
              >
                View in 3D
              </button>
              <StatusPill label="5 GUNS" tone="outline" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {WEAPON_ORDER.map((wId) => {
              const w = WEAPONS[wId];
              const active = selectedWeapon === wId;
              return (
                <button
                  key={wId}
                  type="button"
                  onClick={() => {
                    audioEngine.playWeaponSwitch();
                    setSelectedWeapon(wId);
                  }}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-[#D96B27] bg-[#D96B27]/15 text-[#F2EFE8] shadow-[0_0_18px_rgba(217,107,39,0.18)]'
                      : 'border-slate-400/20 bg-[#121512]/65 text-[#F2EFE8] hover:border-[#D96B27]/50'
                  }`}
                >
                  <div className="pr-3">
                    <div className="flex items-center gap-2">
                      <Zap
                        className={`h-4 w-4 ${active ? 'text-[#D96B27]' : 'text-[#A6AB9D]'}`}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-extrabold">{w.name}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#A6AB9D]">{w.description}</p>
                  </div>
                  <div className="shrink-0 text-right font-hud text-xs font-bold">
                    <div className={active ? 'text-[#D96B27]' : 'text-[#F2EFE8]'}>
                      DMG {w.damage * w.pellets}
                    </div>
                    <div className="text-[#A6AB9D]">MAG {w.magSize}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="ow-card flex flex-col gap-3 rounded-xl p-4">
            <span className="ow-section-label">Starting Wave</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { wave: 1, label: 'Wave 1', sub: 'Easy Start' },
                { wave: 3, label: 'Wave 3', sub: 'Boss Fight' },
                { wave: 5, label: 'Wave 5', sub: 'Hard Mode' },
              ].map((opt) => (
                <button
                  key={opt.wave}
                  type="button"
                  onClick={() => setSoloStartWave(opt.wave)}
                  className={`rounded-lg border px-2 py-2.5 text-center transition ${
                    soloStartWave === opt.wave ? 'ow-btn-primary' : 'ow-btn-secondary'
                  }`}
                >
                  <div className="text-xs font-extrabold">{opt.label}</div>
                  <div className="text-[11px] opacity-80">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="ow-card flex flex-col gap-2.5 rounded-xl p-4 text-xs text-[#A6AB9D]">
            <div className="flex items-center gap-2.5 text-[#F2EFE8]">
              <Camera className="h-4 w-4 shrink-0 text-[#D96B27]" aria-hidden="true" />
              <span>Your phone may ask for camera and motion permission.</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Compass className="h-4 w-4 shrink-0 text-[#D96B27]" aria-hidden="true" />
              <span>No camera? No problem — you can still play smoothly with touch or mouse.</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDeploy}
            className="ow-btn-primary flex h-13 items-center justify-center gap-2 rounded-xl text-sm tracking-[0.06em] active:scale-[0.98]"
          >
            <Crosshair className="h-5 w-5" aria-hidden="true" />
            <span>Start Game</span>
          </button>
        </div>
      </div>
    </ScreenShell>
  );
}
