import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crosshair,
  Flame,
  RefreshCw,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { WEAPONS, WEAPON_ORDER, clamp, type WeaponId } from '@lightwars/shared';
import { getWeaponAsset } from '../game/assets/WeaponModels';
import type { ArmoryOrbitState } from '../game/ArmoryCanvas';
import type { WeaponMechanicsState } from '../game/assets/weaponAnimationDriver';
import {
  MAX_UPGRADE_TIER,
  getUpgradeCost,
  getUpgradedWeaponSpec,
  type UpgradeStatKey,
} from '../lib/progression';
import { audioEngine } from '../lib/audio';
import { getGameSocket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

const LazyArmoryCanvas = lazy(() => import('../game/ArmoryCanvas'));

const WEAPON_CATEGORY: Record<WeaponId, string> = {
  pulse: 'ASSAULT RIFLE',
  blaster: 'FAST SMG',
  scatter: 'SHOTGUN',
  rail: 'SNIPER RIFLE',
  cannon: 'HEAVY ENERGY GUN',
};

export function ArmoryScreen() {
  const selectedWeapon = useGameStore((s) => s.selectedWeapon);
  const setSelectedWeapon = useGameStore((s) => s.setSelectedWeapon);
  const armoryReturnScreen = useGameStore((s) => s.armoryReturnScreen);
  const setScreen = useGameStore((s) => s.setScreen);
  const roomSnapshot = useGameStore((s) => s.roomSnapshot);
  const progression = useGameStore((s) => s.progression);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const setBannerError = useGameStore((s) => s.setBannerError);

  const [inspectedId, setInspectedId] = useState<WeaponId>(selectedWeapon);
  const [autoSpin, setAutoSpin] = useState(true);
  const [equippedNotice, setEquippedNotice] = useState(false);

  const levels = progression.weaponUpgrades[inspectedId];
  const spec = getUpgradedWeaponSpec(inspectedId, levels);
  const asset = getWeaponAsset(inspectedId);

  const orbitRef = useRef<ArmoryOrbitState>({
    yaw: 0.72,
    pitch: 0.18,
    dist: asset.armoryCameraDist,
    targetYaw: 0.72,
    targetPitch: 0.18,
    targetDist: asset.armoryCameraDist,
    autoSpin: true,
    isDragging: false,
  });

  const mechanicsRef = useRef<WeaponMechanicsState>({
    shotAt: 0,
    reloadStartedAt: 0,
    reloadDurationMs: spec.reloadDurationMs,
    isReloading: false,
    coreSpinAngle: 0,
  });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);

  useEffect(() => {
    orbitRef.current.autoSpin = autoSpin;
  }, [autoSpin]);

  useEffect(() => {
    orbitRef.current.targetDist = getWeaponAsset(inspectedId).armoryCameraDist;
    mechanicsRef.current.isReloading = false;
    mechanicsRef.current.reloadDurationMs = WEAPONS[inspectedId].reloadDurationMs;
  }, [inspectedId]);

  const applyPreset = (preset: 'profile' | 'side' | 'top' | 'muzzle') => {
    setAutoSpin(false);
    const baseDist = getWeaponAsset(inspectedId).armoryCameraDist;
    if (preset === 'profile') {
      orbitRef.current.targetYaw = 0.72;
      orbitRef.current.targetPitch = 0.18;
      orbitRef.current.targetDist = baseDist;
    } else if (preset === 'side') {
      orbitRef.current.targetYaw = Math.PI * 0.5;
      orbitRef.current.targetPitch = 0.04;
      orbitRef.current.targetDist = baseDist * 0.94;
    } else if (preset === 'top') {
      orbitRef.current.targetYaw = 0.35;
      orbitRef.current.targetPitch = 0.85;
      orbitRef.current.targetDist = baseDist * 0.98;
    } else {
      orbitRef.current.targetYaw = 2.65;
      orbitRef.current.targetPitch = 0.12;
      orbitRef.current.targetDist = baseDist * 0.84;
    }
  };

  const adjustZoom = (delta: number) => {
    orbitRef.current.targetDist = clamp(orbitRef.current.targetDist + delta, 0.42, 1.85);
  };

  const handleTestFire = () => {
    audioEngine.unlock();
    audioEngine.playLaser(inspectedId);
    mechanicsRef.current.shotAt = Date.now();
  };

  const handleTestReload = () => {
    audioEngine.unlock();
    audioEngine.playReload();
    mechanicsRef.current.reloadStartedAt = Date.now();
    mechanicsRef.current.reloadDurationMs = spec.reloadDurationMs;
    mechanicsRef.current.isReloading = true;
  };

  const handleEquip = () => {
    audioEngine.unlock();
    audioEngine.playWeaponSwitch();
    setSelectedWeapon(inspectedId);
    if (roomSnapshot) {
      getGameSocket()?.emit('room:weapon', { weaponId: inspectedId });
    }
    setEquippedNotice(true);
    setTimeout(() => setEquippedNotice(false), 1400);
  };

  const rpm = Math.round(60_000 / spec.fireIntervalMs);
  const spreadDeg = ((spec.spreadRad * 180) / Math.PI).toFixed(2);
  const isEquipped = selectedWeapon === inspectedId;

  return (
    <div className="safe-top safe-bottom safe-x flex min-h-[100dvh] w-full flex-col text-[#F2EFE8]">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 border-b border-slate-400/20 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => setScreen(armoryReturnScreen)}
            className="ow-btn-secondary flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
          >
            <ArrowLeft className="h-5 w-5 text-[#D96B27]" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold text-[#F2EFE8]">Weapons</h1>
            <p className="truncate text-xs text-[#A6AB9D]">
              Drag to spin • Scroll or pinch to zoom
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleEquip}
          className={`flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-extrabold ${
            isEquipped ? 'ow-btn-secondary' : 'ow-btn-primary'
          }`}
        >
          {isEquipped || equippedNotice ? (
            <>
              <Check className="h-4 w-4 text-[#D96B27]" aria-hidden="true" />
              <span>Equipped</span>
            </>
          ) : (
            <>
              <Crosshair className="h-4 w-4" aria-hidden="true" />
              <span>Use Gun</span>
            </>
          )}
        </button>
      </header>

      {/* Main content */}
      <div className="mx-auto grid w-full max-w-[1160px] flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-[1fr_360px]">
        {/* Interactive 3D Inspection Stage */}
        <div className="ow-card relative flex min-h-[300px] flex-col overflow-hidden rounded-xl bg-[#121512] sm:min-h-[380px] lg:min-h-[520px]">
          <div
            aria-label="3D weapon inspection viewport"
            className="relative flex-1 cursor-grab touch-none select-none active:cursor-grabbing"
            onWheel={(e) => {
              adjustZoom(e.deltaY * 0.0008);
            }}
            onPointerDown={(e) => {
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              orbitRef.current.isDragging = true;
              if (pointersRef.current.size === 2) {
                const pts = Array.from(pointersRef.current.values());
                pinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
              }
            }}
            onPointerMove={(e) => {
              const prev = pointersRef.current.get(e.pointerId);
              if (!prev) return;
              const dx = e.clientX - prev.x;
              const dy = e.clientY - prev.y;
              pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

              if (pointersRef.current.size === 2) {
                const pts = Array.from(pointersRef.current.values());
                const nextPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                if (pinchDistRef.current !== null) {
                  adjustZoom((pinchDistRef.current - nextPinch) * 0.003);
                }
                pinchDistRef.current = nextPinch;
                return;
              }

              orbitRef.current.targetYaw -= dx * 0.01;
              orbitRef.current.targetPitch = clamp(
                orbitRef.current.targetPitch + dy * 0.008,
                -0.45,
                0.95
              );
            }}
            onPointerUp={(e) => {
              pointersRef.current.delete(e.pointerId);
              if (pointersRef.current.size < 2) pinchDistRef.current = null;
              if (pointersRef.current.size === 0) orbitRef.current.isDragging = false;
            }}
            onPointerCancel={(e) => {
              pointersRef.current.delete(e.pointerId);
              pinchDistRef.current = null;
              if (pointersRef.current.size === 0) orbitRef.current.isDragging = false;
            }}
          >
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-sm text-[#A6AB9D]">
                  Loading 3D preview...
                </div>
              }
            >
              <LazyArmoryCanvas
                weaponId={inspectedId}
                orbitRef={orbitRef}
                mechanicsRef={mechanicsRef}
              />
            </Suspense>

            {/* Top-left Weapon Title Overlay */}
            <div className="ow-hud-pill pointer-events-none absolute left-3 top-3 rounded-lg px-3 py-2">
              <div className="text-[10px] font-bold tracking-[0.12em] text-[#D96B27]">
                {WEAPON_CATEGORY[inspectedId]} • {spec.code}
              </div>
              <div className="text-base font-extrabold text-[#F2EFE8]">{spec.name}</div>
            </div>

            {/* Top-right Zoom & Spin Quick Controls */}
            <div className="pointer-events-auto absolute right-3 top-3 flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Zoom in weapon"
                onClick={() => adjustZoom(-0.14)}
                className="ow-btn-secondary flex h-9 w-9 items-center justify-center rounded-lg"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom out weapon"
                onClick={() => adjustZoom(0.14)}
                className="ow-btn-secondary flex h-9 w-9 items-center justify-center rounded-lg"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Toggle auto rotation"
                onClick={() => setAutoSpin((v) => !v)}
                className={`flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold ${
                  autoSpin ? 'ow-btn-primary' : 'ow-btn-secondary'
                }`}
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Spin</span>
              </button>
            </div>
          </div>

          {/* Bottom Stage Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-400/20 bg-[#1B2019]/90 px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'profile', label: '3/4' },
                  { id: 'side', label: 'Side' },
                  { id: 'top', label: 'Top' },
                  { id: 'muzzle', label: 'Front' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className="ow-btn-secondary rounded-md px-2.5 py-1.5 text-xs font-bold"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTestFire}
                className="ow-btn-danger flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-extrabold"
              >
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Test Fire</span>
              </button>
              <button
                type="button"
                onClick={handleTestReload}
                className="ow-btn-secondary flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#D96B27]" aria-hidden="true" />
                <span>Reload</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel: Gun List & Stats */}
        <div className="flex flex-col gap-3">
          <div className="ow-card flex flex-col gap-2 rounded-xl p-3.5">
            <div className="ow-section-label">Pick a Gun</div>
            <div className="grid grid-cols-1 gap-1.5">
              {WEAPON_ORDER.map((id, idx) => {
                const w = WEAPONS[id];
                const active = id === inspectedId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      audioEngine.playWeaponSwitch();
                      setInspectedId(id);
                    }}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left transition ${
                      active
                        ? 'border-[#D96B27] bg-[#D96B27]/15 text-[#F2EFE8] shadow-[0_0_14px_rgba(217,107,39,0.2)]'
                        : 'border-slate-400/20 bg-[#121512]/65 text-[#F2EFE8] hover:border-[#D96B27]/45'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-sm font-bold">
                        {idx + 1}. {w.name}
                      </div>
                      <div className="truncate text-xs text-[#A6AB9D]">{WEAPON_CATEGORY[id]}</div>
                    </div>
                    <div
                      className={`shrink-0 text-right text-xs font-extrabold ${
                        active ? 'text-[#D96B27]' : 'text-[#A6AB9D]'
                      }`}
                    >
                      {w.code}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ow-card flex flex-col gap-3 rounded-xl p-3.5">
            <div className="flex items-center justify-between">
              <div className="ow-section-label">Weapon Upgrades</div>
              <span className="rounded bg-[#D96B27]/20 px-2 py-0.5 text-xs font-extrabold text-[#FF8A3D]">
                {progression.credits} Credits
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {(
                [
                  { key: 'damage', label: 'Damage' },
                  { key: 'fireRate', label: 'Fire Rate' },
                  { key: 'magSize', label: 'Mag Size' },
                  { key: 'reloadSpeed', label: 'Reload Speed' },
                  { key: 'recoil', label: 'Recoil Control' },
                ] as Array<{ key: UpgradeStatKey; label: string }>
              ).map(({ key, label }) => {
                const tier = levels[key];
                const isMax = tier >= MAX_UPGRADE_TIER;
                const cost = getUpgradeCost(tier);
                const canAfford = !isMax && progression.credits >= cost;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-400/15 bg-[#121512]/70 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-xs font-bold text-[#F2EFE8]">
                        <span>{label}</span>
                        <span className="text-[#A6AB9D]">
                          T{tier}/{MAX_UPGRADE_TIER}
                        </span>
                      </div>
                      <div className="mt-1 flex gap-1">
                        {Array.from({ length: MAX_UPGRADE_TIER }, (_, i) => (
                          <span
                            key={i}
                            className={`h-1.5 flex-1 rounded-full ${
                              i < tier ? 'bg-[#D96B27]' : 'bg-white/10'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isMax}
                      onClick={() => {
                        const res = buyUpgrade(inspectedId, key);
                        if (!res.ok && res.reason) {
                          setBannerError(res.reason);
                        } else {
                          audioEngine.playWeaponSwitch();
                        }
                      }}
                      className={`h-9 min-h-[36px] shrink-0 rounded-md px-2.5 text-[11px] font-extrabold ${
                        isMax
                          ? 'bg-white/10 text-[#A6AB9D]'
                          : canAfford
                            ? 'ow-btn-primary'
                            : 'ow-btn-secondary opacity-60'
                      }`}
                    >
                      {isMax ? 'MAX' : `${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="ow-card flex flex-col gap-3 rounded-xl p-3.5">
            <div className="ow-section-label">Gun Stats</div>
            <p className="text-sm text-[#CBD5E1]">{spec.description}</p>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-slate-400/15 bg-[#121512]/70 p-2.5">
                <div className="text-[#A6AB9D]">Damage</div>
                <div className="mt-0.5 font-hud text-sm font-extrabold text-[#FF8A3D]">
                  {spec.damage}
                  {spec.pellets > 1 ? ` ×${spec.pellets}` : ''} ({spec.critDamage * spec.pellets} head)
                </div>
              </div>
              <div className="rounded-lg border border-slate-400/15 bg-[#121512]/70 p-2.5">
                <div className="text-[#A6AB9D]">Fire Speed</div>
                <div className="mt-0.5 font-hud text-sm font-extrabold text-[#D96B27]">
                  {rpm} RPM
                </div>
              </div>
              <div className="rounded-lg border border-slate-400/15 bg-[#121512]/70 p-2.5">
                <div className="text-[#A6AB9D]">Ammo / Mag</div>
                <div className="mt-0.5 font-hud text-sm font-extrabold text-[#F2EFE8]">
                  {spec.magSize} shots
                </div>
              </div>
              <div className="rounded-lg border border-slate-400/15 bg-[#121512]/70 p-2.5">
                <div className="text-[#A6AB9D]">Reload Time</div>
                <div className="mt-0.5 font-hud text-sm font-extrabold text-[#F2EFE8]">
                  {(spec.reloadDurationMs / 1000).toFixed(2)}s
                </div>
              </div>
              <div className="rounded-lg border border-slate-400/15 bg-[#121512]/70 p-2.5">
                <div className="text-[#A6AB9D]">Range</div>
                <div className="mt-0.5 font-hud text-sm font-extrabold text-[#F2EFE8]">
                  {spec.range}m
                </div>
              </div>
              <div className="rounded-lg border border-slate-400/15 bg-[#121512]/70 p-2.5">
                <div className="text-[#A6AB9D]">Bullet Spread</div>
                <div className="mt-0.5 font-hud text-sm font-extrabold text-[#F2EFE8]">
                  {spreadDeg}°
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
