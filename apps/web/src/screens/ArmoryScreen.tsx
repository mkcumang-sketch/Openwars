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
import { audioEngine } from '../lib/audio';
import { getGameSocket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

const LazyArmoryCanvas = lazy(() => import('../game/ArmoryCanvas'));

const WEAPON_CATEGORY: Record<WeaponId, string> = {
  pulse: 'ASSAULT RIFLE',
  blaster: 'TACTICAL SMG',
  scatter: 'COMBAT SHOTGUN',
  rail: 'PRECISION SNIPER',
  cannon: 'DIRECTED ENERGY RIFLE',
};

export function ArmoryScreen() {
  const selectedWeapon = useGameStore((s) => s.selectedWeapon);
  const setSelectedWeapon = useGameStore((s) => s.setSelectedWeapon);
  const armoryReturnScreen = useGameStore((s) => s.armoryReturnScreen);
  const setScreen = useGameStore((s) => s.setScreen);
  const roomSnapshot = useGameStore((s) => s.roomSnapshot);

  const [inspectedId, setInspectedId] = useState<WeaponId>(selectedWeapon);
  const [autoSpin, setAutoSpin] = useState(true);
  const [equippedNotice, setEquippedNotice] = useState(false);

  const spec = WEAPONS[inspectedId];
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
    <div className="safe-top safe-bottom safe-x flex min-h-[100dvh] w-full flex-col bg-[#080808] text-[#FFFFFF]">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 border-b border-[#303030] px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => setScreen(armoryReturnScreen)}
            className="ow-btn-secondary flex h-11 w-11 shrink-0 items-center justify-center rounded-md"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-wide text-[#FFFFFF]">
              WEAPON ARMORY
            </h1>
            <p className="truncate text-xs text-[#A0A0A0]">
              3D Tactical Inspection · Drag to rotate · Pinch/Scroll to zoom
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleEquip}
          className={`flex h-10 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-bold ${
            isEquipped ? 'ow-btn-secondary' : 'ow-btn-primary'
          }`}
        >
          {isEquipped || equippedNotice ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>EQUIPPED</span>
            </>
          ) : (
            <>
              <Crosshair className="h-4 w-4" aria-hidden="true" />
              <span>EQUIP</span>
            </>
          )}
        </button>
      </header>

      {/* Main content */}
      <div className="mx-auto grid w-full max-w-[1160px] flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-[1fr_360px]">
        {/* Interactive 3D Inspection Stage */}
        <div className="relative flex min-h-[300px] flex-col overflow-hidden rounded-lg border border-[#303030] bg-[#0B0C0E] sm:min-h-[380px] lg:min-h-[520px]">
          <div
            aria-label="3D weapon inspection viewport"
            className="relative flex-1 touch-none select-none cursor-grab active:cursor-grabbing"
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
            <Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-[#A0A0A0]">INITIALIZING 3D ARMORY...</div>}>
              <LazyArmoryCanvas
                weaponId={inspectedId}
                orbitRef={orbitRef}
                mechanicsRef={mechanicsRef}
              />
            </Suspense>

            {/* Top-left Weapon Title Overlay */}
            <div className="pointer-events-none absolute left-3 top-3 rounded-md border border-[#303030] bg-[#151515]/90 px-3 py-2">
              <div className="text-[11px] font-semibold tracking-wider text-[#A0A0A0]">
                {WEAPON_CATEGORY[inspectedId]} · {spec.code}
              </div>
              <div className="text-base font-bold text-[#FFFFFF]">{spec.name}</div>
            </div>

            {/* Top-right Zoom & Spin Quick Controls */}
            <div className="pointer-events-auto absolute right-3 top-3 flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Zoom in weapon"
                onClick={() => adjustZoom(-0.14)}
                className="ow-btn-secondary flex h-9 w-9 items-center justify-center rounded-md"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom out weapon"
                onClick={() => adjustZoom(0.14)}
                className="ow-btn-secondary flex h-9 w-9 items-center justify-center rounded-md"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Toggle auto rotation"
                onClick={() => setAutoSpin((v) => !v)}
                className={`flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold ${
                  autoSpin ? 'ow-btn-primary' : 'ow-btn-secondary'
                }`}
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>SPIN</span>
              </button>
            </div>
          </div>

          {/* Bottom Stage Controls: Camera Presets & Mechanical Tests */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#303030] bg-[#151515] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'profile', label: '3/4' },
                  { id: 'side', label: 'SIDE' },
                  { id: 'top', label: 'TOP' },
                  { id: 'muzzle', label: 'MUZZLE' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className="ow-btn-secondary rounded px-2.5 py-1.5 text-xs font-semibold"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTestFire}
                className="ow-btn-primary flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold"
              >
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                <span>TEST FIRE</span>
              </button>
              <button
                type="button"
                onClick={handleTestReload}
                className="ow-btn-secondary flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>RELOAD</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel: Weapon Selector + Real Ballistic Telemetry */}
        <div className="flex flex-col gap-3">
          <div className="ow-card flex flex-col gap-2 rounded-lg p-3.5">
            <div className="text-xs font-bold tracking-wider text-[#A0A0A0]">
              SELECT WEAPON SYSTEM
            </div>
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
                    className={`flex items-center justify-between rounded-md border px-3 py-2.5 text-left transition ${
                      active
                        ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#080808]'
                        : 'border-[#303030] bg-[#080808] text-[#FFFFFF] hover:border-[#A0A0A0]'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-sm font-bold">
                        {idx + 1}. {w.name}
                      </div>
                      <div
                        className={`truncate text-xs ${
                          active ? 'text-[#080808]/75' : 'text-[#A0A0A0]'
                        }`}
                      >
                        {WEAPON_CATEGORY[id]}
                      </div>
                    </div>
                    <div className="shrink-0 text-right text-xs font-bold">{w.code}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ow-card flex flex-col gap-3 rounded-lg p-3.5">
            <div className="text-xs font-bold tracking-wider text-[#A0A0A0]">
              TECHNICAL SPECIFICATIONS
            </div>
            <p className="text-sm text-[#FFFFFF]">{spec.description}</p>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded border border-[#303030] bg-[#080808] p-2.5">
                <div className="text-[#A0A0A0]">DAMAGE / SHOT</div>
                <div className="mt-0.5 text-sm font-bold text-[#FFFFFF]">
                  {spec.damage}
                  {spec.pellets > 1 ? ` x${spec.pellets}` : ''} ({spec.critDamage * spec.pellets} CRIT)
                </div>
              </div>
              <div className="rounded border border-[#303030] bg-[#080808] p-2.5">
                <div className="text-[#A0A0A0]">FIRE RATE</div>
                <div className="mt-0.5 text-sm font-bold text-[#FFFFFF]">{rpm} RPM</div>
              </div>
              <div className="rounded border border-[#303030] bg-[#080808] p-2.5">
                <div className="text-[#A0A0A0]">MAGAZINE</div>
                <div className="mt-0.5 text-sm font-bold text-[#FFFFFF]">
                  {spec.magSize} ROUNDS
                </div>
              </div>
              <div className="rounded border border-[#303030] bg-[#080808] p-2.5">
                <div className="text-[#A0A0A0]">RELOAD CYCLE</div>
                <div className="mt-0.5 text-sm font-bold text-[#FFFFFF]">
                  {(spec.reloadDurationMs / 1000).toFixed(2)}s
                </div>
              </div>
              <div className="rounded border border-[#303030] bg-[#080808] p-2.5">
                <div className="text-[#A0A0A0]">EFFECTIVE RANGE</div>
                <div className="mt-0.5 text-sm font-bold text-[#FFFFFF]">{spec.range}m</div>
              </div>
              <div className="rounded border border-[#303030] bg-[#080808] p-2.5">
                <div className="text-[#A0A0A0]">DISPERSION</div>
                <div className="mt-0.5 text-sm font-bold text-[#FFFFFF]">{spreadDeg}°</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
