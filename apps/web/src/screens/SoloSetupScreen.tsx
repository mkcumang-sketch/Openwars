import React from 'react';
import {
  BedDouble,
  Building2,
  Crosshair,
  Factory,
  Home,
  Infinity as InfinityIcon,
  ShieldAlert,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { WEAPON_ORDER } from '@lightwars/shared';
import { ScreenShell } from '../components/ScreenShell';
import { ENVIRONMENTS, ENVIRONMENT_ORDER, type EnvironmentId } from '../game/assets/Environments';
import { getUpgradedWeaponSpec } from '../lib/progression';
import { cameraEngine } from '../lib/camera';
import { motionController } from '../lib/motion';
import { audioEngine } from '../lib/audio';
import { useGameStore } from '../store/useGameStore';

function EnvIcon({ id }: { id: EnvironmentId }) {
  if (id === 'office') return <Building2 className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />;
  if (id === 'warehouse') return <Factory className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />;
  if (id === 'bedroom') return <BedDouble className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />;
  if (id === 'kitchen') return <UtensilsCrossed className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />;
  if (id === 'arena') return <ShieldAlert className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />;
  return <Home className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />;
}

export function SoloSetupScreen() {
  const selectedWeapon = useGameStore((s) => s.selectedWeapon);
  const setSelectedWeapon = useGameStore((s) => s.setSelectedWeapon);
  const soloStartWave = useGameStore((s) => s.soloStartWave);
  const setSoloStartWave = useGameStore((s) => s.setSoloStartWave);
  const selectedEnvironment = useGameStore((s) => s.selectedEnvironment);
  const setSelectedEnvironment = useGameStore((s) => s.setSelectedEnvironment);
  const endlessMode = useGameStore((s) => s.endlessMode);
  const setEndlessMode = useGameStore((s) => s.setEndlessMode);
  const progression = useGameStore((s) => s.progression);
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
      subtitle="Pick a room, gun, and mode"
      onBack={() => setScreen('lobby')}
    >
      {/* Environment Selection */}
      <div className="ow-card flex flex-col gap-3 rounded-xl p-4">
        <span className="ow-section-label">Choose Environment</span>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {ENVIRONMENT_ORDER.map((envId) => {
            const meta = ENVIRONMENTS[envId];
            const active = selectedEnvironment === envId;
            return (
              <button
                key={envId}
                type="button"
                onClick={() => setSelectedEnvironment(envId)}
                className={`flex flex-col gap-1 rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-[#D96B27] bg-[#D96B27]/15 text-[#F2EFE8]'
                    : 'border-white/15 bg-[#121512]/65 text-[#F2EFE8] hover:border-[#D96B27]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <EnvIcon id={envId} />
                  <span className="text-[10px] font-bold text-[#A6AB9D]">{meta.code}</span>
                </div>
                <div className="mt-1 text-sm font-extrabold">{meta.name}</div>
                <div className="text-[11px] text-[#A6AB9D]">{meta.subtitle}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-[1.25fr_0.75fr] md:items-start">
        <div className="ow-card flex flex-col gap-3 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="ow-section-label">Choose Your Gun</span>
            <button
              type="button"
              onClick={() => openArmory('solo-setup')}
              className="ow-btn-secondary rounded-md px-2.5 py-1 text-[11px] font-bold"
            >
              Upgrades &amp; 3D
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {WEAPON_ORDER.map((wId) => {
              const w = getUpgradedWeaponSpec(wId, progression.weaponUpgrades[wId]);
              const active = selectedWeapon === wId;
              const totalTiers = Object.values(progression.weaponUpgrades[wId]).reduce((a, b) => a + b, 0);
              return (
                <button
                  key={wId}
                  type="button"
                  onClick={() => {
                    audioEngine.playWeaponSwitch();
                    setSelectedWeapon(wId);
                  }}
                  className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-[#D96B27] bg-[#D96B27]/15 text-[#F2EFE8]'
                      : 'border-white/15 bg-[#121512]/65 text-[#F2EFE8] hover:border-[#D96B27]/50'
                  }`}
                >
                  <div className="pr-3">
                    <div className="flex items-center gap-2">
                      <Zap
                        className={`h-4 w-4 ${active ? 'text-[#D96B27]' : 'text-[#A6AB9D]'}`}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-extrabold">{w.name}</span>
                      {totalTiers > 0 && (
                        <span className="rounded bg-[#6B7D5E]/35 px-1.5 py-0.5 text-[10px] font-bold text-[#B8CAA8]">
                          +{totalTiers}
                        </span>
                      )}
                    </div>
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
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { wave: 1, label: 'Wave 1', sub: 'Scout 96' },
                { wave: 2, label: 'Wave 2', sub: 'Swarm' },
                { wave: 3, label: 'Wave 3', sub: 'Boss' },
                { wave: 5, label: 'Wave 5', sub: 'Final' },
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

            <button
              type="button"
              onClick={() => setEndlessMode(!endlessMode)}
              className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-bold transition ${
                endlessMode
                  ? 'border-[#D96B27] bg-[#D96B27]/15 text-[#F2EFE8]'
                  : 'border-white/15 bg-[#121512]/65 text-[#A6AB9D]'
              }`}
            >
              <span className="flex items-center gap-2">
                <InfinityIcon className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
                Endless Scaling
              </span>
              <span>{endlessMode ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDeploy}
            className="ow-btn-primary flex h-14 items-center justify-center gap-2 rounded-xl text-sm font-extrabold tracking-[0.08em] uppercase active:scale-[0.98]"
          >
            <Crosshair className="h-5 w-5" aria-hidden="true" />
            <span>Start Game</span>
          </button>
        </div>
      </div>
    </ScreenShell>
  );
}
