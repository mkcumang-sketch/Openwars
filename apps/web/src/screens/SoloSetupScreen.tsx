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
      title="SOLO TRAINING"
      subtitle="Select weapon loadout and starting wave"
      onBack={() => setScreen('lobby')}
    >
      <div className="ow-card flex flex-col gap-3 rounded-lg p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#FFFFFF]">SELECT LASER WEAPON</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openArmory('solo-setup')}
              className="ow-btn-secondary rounded px-2.5 py-1 text-xs font-bold"
            >
              3D INSPECT
            </button>
            <StatusPill label="5 PROFILES" tone="outline" />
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
                className={`flex items-center justify-between rounded-md border p-3 text-left transition ${
                  active
                    ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#080808]'
                    : 'border-[#303030] bg-[#080808] text-[#FFFFFF]'
                }`}
              >
                <div className="pr-3">
                  <div className="flex items-center gap-2">
                    <Zap className="h-4 w-4" aria-hidden="true" />
                    <span className="text-sm font-bold">{w.name}</span>
                  </div>
                  <p className={`mt-0.5 text-xs ${active ? 'text-[#080808]/80' : 'text-[#A0A0A0]'}`}>
                    {w.description}
                  </p>
                </div>
                <div className="shrink-0 text-right text-xs font-semibold">
                  <div>DMG {w.damage * w.pellets}</div>
                  <div className={active ? 'text-[#080808]/75' : 'text-[#A0A0A0]'}>
                    MAG {w.magSize}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="ow-card flex flex-col gap-3 rounded-lg p-4">
        <span className="text-sm font-bold text-[#FFFFFF]">STARTING WAVE TIER</span>
        <div className="grid grid-cols-3 gap-2">
          {[
            { wave: 1, label: 'WAVE 1', sub: 'Recon Sweep' },
            { wave: 3, label: 'WAVE 3', sub: 'Boss Wave' },
            { wave: 5, label: 'WAVE 5', sub: 'Heavy Assault' },
          ].map((opt) => (
            <button
              key={opt.wave}
              type="button"
              onClick={() => setSoloStartWave(opt.wave)}
              className={`rounded-md border px-2 py-2.5 text-center transition ${
                soloStartWave === opt.wave ? 'ow-btn-primary' : 'ow-btn-secondary'
              }`}
            >
              <div className="text-sm font-bold">{opt.label}</div>
              <div className="text-xs opacity-80">{opt.sub}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="ow-card flex flex-col gap-2 rounded-lg p-4 text-sm text-[#A0A0A0]">
        <div className="flex items-center gap-2 text-[#FFFFFF]">
          <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Deploying requests rear-camera and gyroscope access on tap.</span>
        </div>
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>If camera or gyro is denied, monochrome fallback remains playable.</span>
        </div>
      </div>

      <button
        type="button"
        onClick={handleDeploy}
        className="ow-btn-primary mt-auto flex h-12 items-center justify-center gap-2 rounded-lg text-base active:scale-[0.98]"
      >
        <Crosshair className="h-5 w-5" aria-hidden="true" />
        <span>DEPLOY TO ARENA</span>
      </button>
    </ScreenShell>
  );
}
