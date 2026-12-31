import React, { useRef } from 'react';
import {
  Crosshair,
  HeartPulse,
  Pause,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { WEAPONS, type WeaponId } from '@lightwars/shared';
import { useGameStore } from '../store/useGameStore';
import { motionController } from '../lib/motion';
import { audioEngine } from '../lib/audio';

interface HudOverlayProps {
  adsActive: boolean;
  onToggleAds: () => void;
  onFireStart: () => void;
  onFireStop: () => void;
  onReload: () => void;
  onWeaponCycle: () => void;
  onWeaponSelect: (w: WeaponId) => void;
  onHeal: () => void;
  onDodge: () => void;
  onMoveStick: (x: number, z: number) => void;
  onRequestMotion: () => void;
  onRequestCamera: () => void;
}

function WeaponSilhouette({ weaponId }: { weaponId: WeaponId }) {
  if (weaponId === 'scatter') {
    return (
      <svg width="56" height="16" viewBox="0 0 56 16" fill="none" aria-hidden="true">
        <path d="M2 9H12L17 6H53V9H31L29 13H24L22 9H14L10 14H2V9Z" fill="#F2EFE8" />
        <rect x="33" y="9" width="10" height="2.2" rx="1" fill="#A6AB9D" />
      </svg>
    );
  }
  if (weaponId === 'rail') {
    return (
      <svg width="64" height="16" viewBox="0 0 64 16" fill="none" aria-hidden="true">
        <path d="M2 9H14L18 6H62V8.5H38L35 13H31L29 9H16L11 15H2V9Z" fill="#F2EFE8" />
        <rect x="20" y="2" width="18" height="2.8" rx="1" fill="#F2EFE8" />
      </svg>
    );
  }
  return (
    <svg width="58" height="16" viewBox="0 0 58 16" fill="none" aria-hidden="true">
      <path d="M2 8H13L17 5H48L56 6.5V9H41L38 10H29L27 15H23L22 10H16L11 15H2V8Z" fill="#F2EFE8" />
      <rect x="21" y="2" width="9" height="2.4" rx="1" fill="#FF3B30" />
    </svg>
  );
}

/**
 * Ultra-clean minimal tactical HUD matching the first-person living room reference:
 * - Top-center: single translucent pill `Enemy: X/Y` + thin progress bar
 * - Left edge: circular sweeping radar with crisp red drone blips
 * - Top-right: crisp white weapon silhouette + ammo counter
 * - Bottom-left: minimal thin health/armour bar (no bulky card)
 * - Center: sharp crosshair + brief hitmarker X on hit
 * - Top-left: discrete Pause icon (+ tiny mute toggle)
 * - Touch controls auto-hidden on fine-pointer desktop laptops (`[@media(pointer:coarse)]:flex`)
 */
export function HudOverlay({
  adsActive,
  onToggleAds,
  onFireStart,
  onFireStop,
  onReload,
  onWeaponCycle,
  onHeal,
  onDodge,
  onMoveStick,
}: HudOverlayProps) {
  const combatMode = useGameStore((s) => s.combatMode);
  const soloState = useGameStore((s) => s.soloState);
  const roomSnapshot = useGameStore((s) => s.roomSnapshot);
  const operator = useGameStore((s) => s.operator);
  const selectedWeapon = useGameStore((s) => s.selectedWeapon);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setPaused = useGameStore((s) => s.setPaused);

  const hitMarker = useGameStore((s) => s.hitMarker);
  const damageIndicator = useGameStore((s) => s.damageIndicator);
  const damageFlashAt = useGameStore((s) => s.damageFlashAt);
  const healFlashAt = useGameStore((s) => s.healFlashAt);
  const targetLocked = useGameStore((s) => s.targetLocked);

  const touchAimRef = useRef<{ id: number; lastX: number; lastY: number } | null>(null);
  const stickRef = useRef<{ id: number; cx: number; cy: number } | null>(null);
  const firePointerRef = useRef<number | null>(null);
  const [stickKnob, setStickKnob] = React.useState({ x: 0, y: 0 });

  const meMp =
    combatMode === 'multiplayer' && roomSnapshot && operator
      ? roomSnapshot.players.find((p) => p.id === operator.id) ?? null
      : null;

  const now = Date.now();
  const hp = combatMode === 'solo' ? (soloState?.hp ?? 100) : (meMp?.hp ?? 100);
  const maxHp = combatMode === 'solo' ? (soloState?.maxHp ?? 100) : (meMp?.maxHp ?? 100);
  const shield = combatMode === 'solo' ? (soloState?.shield ?? 60) : (meMp?.shield ?? 60);
  const maxShield = combatMode === 'solo' ? (soloState?.maxShield ?? 60) : (meMp?.maxShield ?? 60);
  const medkits = combatMode === 'solo' ? (soloState?.medkits ?? 1) : (meMp?.medkits ?? 1);
  const healCooldownUntil =
    combatMode === 'solo' ? (soloState?.healCooldownUntil ?? 0) : (meMp?.healCooldownUntil ?? 0);
  const dodgeCooldownUntil =
    combatMode === 'solo' ? (soloState?.dodgeCooldownUntil ?? 0) : (meMp?.dodgeCooldownUntil ?? 0);

  const ammo = combatMode === 'solo' ? (soloState?.ammo ?? 20) : (meMp?.ammo ?? 20);
  const maxAmmo = combatMode === 'solo' ? (soloState?.maxAmmo ?? 20) : (meMp?.maxAmmo ?? 20);
  const isReloading =
    combatMode === 'solo' ? Boolean(soloState?.isReloading) : Boolean(meMp?.isReloading);
  const alive = combatMode === 'solo' ? true : (meMp?.alive ?? true);

  const activeWeaponSpec = WEAPONS[meMp?.weaponId ?? selectedWeapon];
  const enemiesLeft = soloState?.enemiesRemaining ?? 0;
  const waveTotal = Math.max(soloState?.waveTotalEnemies ?? 5, enemiesLeft, 1);
  const enemyBarPct = Math.max(0, Math.min(100, (enemiesLeft / waveTotal) * 100));
  const radarBlips = combatMode === 'solo' ? (soloState?.radarBlips ?? []) : [];

  const canHeal = alive && medkits > 0 && hp < maxHp && now >= healCooldownUntil;
  const dodgeReady = alive && now >= dodgeCooldownUntil;
  const lowHp = hp <= maxHp * 0.35;
  const lowAmmo = ammo <= Math.max(2, Math.ceil(maxAmmo * 0.2));

  const showHitMarker = Boolean(hitMarker && now - hitMarker.timestamp < 220);
  const showDamageIndicator = damageIndicator && now - damageIndicator.timestamp < 800;
  const showDamageFlash = now - damageFlashAt < 240;
  const showHealFlash = now - healFlashAt < 340;

  const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const shieldPct = Math.max(0, Math.min(100, (shield / Math.max(1, maxShield)) * 100));

  const matchRemainSec =
    combatMode === 'multiplayer' && roomSnapshot
      ? Math.ceil(roomSnapshot.matchRemainingMs / 1000)
      : 0;
  const formatTimer = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="no-select pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Screen-edge Damage & Heal Flash */}
      {showDamageFlash && (
        <div className="pointer-events-none fixed inset-0 border-[5px] border-[#DC2626]/80 bg-[#DC2626]/10" />
      )}
      {showHealFlash && (
        <div className="pointer-events-none fixed inset-0 border-[4px] border-[#6B7D5E]/70 bg-[#6B7D5E]/10" />
      )}

      {/* Fullscreen Aiming Surface (Mouse-look + Touch drag) */}
      <div
        aria-label="Touch aiming surface"
        className="pointer-events-auto fixed inset-0 z-0 touch-none"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          audioEngine.unlock();
          if (e.pointerType === 'mouse') {
            if (e.button === 2) {
              onToggleAds();
              return;
            }
            if (e.button === 0 && document.pointerLockElement === e.currentTarget) {
              firePointerRef.current = e.pointerId;
              onFireStart();
              return;
            }
          }
          if (touchAimRef.current !== null) return;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // fallback
          }
          touchAimRef.current = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY };
        }}
        onPointerMove={(e) => {
          if (document.pointerLockElement === e.currentTarget) {
            motionController.applyTouchDelta(e.movementX, e.movementY);
            return;
          }
          if (!touchAimRef.current || touchAimRef.current.id !== e.pointerId) return;
          const dx = e.clientX - touchAimRef.current.lastX;
          const dy = e.clientY - touchAimRef.current.lastY;
          touchAimRef.current.lastX = e.clientX;
          touchAimRef.current.lastY = e.clientY;
          motionController.applyTouchDelta(dx, dy);
        }}
        onDoubleClick={(e) => {
          if (typeof e.currentTarget.requestPointerLock === 'function' && !document.pointerLockElement) {
            void e.currentTarget.requestPointerLock();
          }
        }}
        onPointerUp={(e) => {
          if (firePointerRef.current === e.pointerId) {
            firePointerRef.current = null;
            onFireStop();
          }
          if (touchAimRef.current?.id === e.pointerId) touchAimRef.current = null;
        }}
        onPointerCancel={(e) => {
          if (firePointerRef.current === e.pointerId) {
            firePointerRef.current = null;
            onFireStop();
          }
          if (touchAimRef.current?.id === e.pointerId) touchAimRef.current = null;
        }}
      />

      {/* TOP STRIP: Discrete Pause | Enemy: X/Y Pill | Weapon Silhouette & Ammo */}
      <div className="safe-top safe-x pointer-events-none relative z-10 flex items-center justify-between gap-2 px-4 pt-3">
        {/* Top-Left: Discrete Pause + tiny Mute */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Pause match"
            onClick={() => setPaused(true)}
            className="flex h-9 w-9 min-h-[36px] items-center justify-center rounded-full border border-white/15 bg-black/45 text-[#F2EFE8]/90 backdrop-blur-md transition hover:bg-black/65 active:scale-95"
          >
            <Pause className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={settings.volume > 0 ? 'Mute audio' : 'Unmute audio'}
            onClick={() => {
              const nextVol = settings.volume > 0 ? 0 : 0.75;
              updateSettings({ volume: nextVol });
              audioEngine.setVolume(nextVol);
            }}
            className="flex h-9 w-9 min-h-[36px] items-center justify-center rounded-full border border-white/15 bg-black/45 text-[#F2EFE8]/80 backdrop-blur-md transition hover:bg-black/65 active:scale-95"
          >
            {settings.volume > 0 ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-[#A6AB9D]" />
            )}
          </button>
        </div>

        {/* Top-Center: One Sleek Compact Translucent Pill */}
        <div className="flex min-w-[148px] flex-col items-center gap-1 rounded-full border border-white/15 bg-black/45 px-4 py-1.5 backdrop-blur-md sm:min-w-[180px]">
          {combatMode === 'solo' ? (
            <>
              <span className="text-[11px] font-bold tracking-wide text-[#F2EFE8]">
                Enemy: {enemiesLeft}/{waveTotal}
              </span>
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#EF4444] transition-all duration-150"
                  style={{ width: `${enemyBarPct}%` }}
                />
              </div>
            </>
          ) : (
            <span className="text-[11px] font-bold tracking-wide text-[#F2EFE8]">
              {roomSnapshot?.mode === 'tdm'
                ? `${roomSnapshot.teamScores.cyan} : ${roomSnapshot.teamScores.crimson} · ${formatTimer(matchRemainSec)}`
                : `FFA · ${formatTimer(matchRemainSec)}`}
            </span>
          )}
        </div>

        {/* Top-Right: Crisp White Weapon Silhouette + Clean Ammo Counter */}
        <button
          type="button"
          onClick={onReload}
          aria-label="Reload weapon"
          className="pointer-events-auto flex min-h-[36px] items-center gap-2.5 rounded-full border border-white/15 bg-black/45 px-3 py-1 backdrop-blur-md transition active:scale-95"
        >
          <div className="hidden sm:block">
            <WeaponSilhouette weaponId={activeWeaponSpec.id} />
          </div>
          <span className="font-hud text-sm font-extrabold leading-none text-[#F2EFE8]">
            {isReloading ? (
              <span className="text-[11px] text-[#D96B27]">RELOAD</span>
            ) : (
              <>
                <span className={lowAmmo ? 'text-[#FF6B00]' : 'text-[#F2EFE8]'}>{ammo}</span>
                <span className="text-xs font-medium text-white/60">/{maxAmmo}</span>
              </>
            )}
          </span>
        </button>
      </div>

      {/* LEFT CIRCULAR SWEEPING RADAR (Semi-transparent dark glass, red drone dots) */}
      <div className="pointer-events-none fixed left-3 top-1/2 z-10 -translate-y-1/2">
        <div className="relative h-20 w-20 overflow-hidden rounded-full border border-white/30 bg-black/40 shadow-[0_6px_18px_rgba(0,0,0,0.4)] backdrop-blur-md sm:h-28 sm:w-28">
          <div className="absolute inset-2.5 rounded-full border border-white/12 sm:inset-3" />
          <div className="absolute inset-5 rounded-full border border-white/12 sm:inset-7" />
          <div className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
          <div className="absolute inset-y-0 left-1/2 w-px bg-white/10" />
          <div
            className="radar-sweep-cone absolute inset-0 rounded-full"
            style={{
              background:
                'conic-gradient(from 0deg, rgba(255, 255, 255, 0.24) 0deg, rgba(255, 255, 255, 0.04) 48deg, transparent 68deg)',
            }}
          />
          {radarBlips.map((b) => (
            <span
              key={b.id}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
                b.isBoss
                  ? 'h-2.5 w-2.5 bg-[#FF6B00] ring-2 ring-[#FF6B00]/50'
                  : 'h-1.5 w-1.5 bg-[#EF4444] shadow-[0_0_6px_rgba(239,68,68,0.95)] sm:h-2 sm:w-2'
              }`}
              style={{
                left: `${50 + b.dx * 42}%`,
                top: `${50 + b.dy * 42}%`,
              }}
            />
          ))}
          <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
        </div>
      </div>

      {/* Transient Sniper Scope Overlay */}
      {adsActive && activeWeaponSpec.id === 'rail' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div className="relative h-72 w-72 rounded-full border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.88)] sm:h-80 sm:w-80">
            <div className="absolute inset-x-0 top-1/2 h-px bg-white/60" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/60" />
          </div>
        </div>
      )}

      {/* CENTER: Sharp Minimal Crosshair + Brief Hitmarker X Only on Hit */}
      <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
        <div className="relative flex items-center justify-center">
          {showDamageIndicator && (
            <div
              aria-label="Damage direction indicator"
              className="pointer-events-none absolute h-24 w-24"
              style={{ transform: `rotate(${damageIndicator.angleRad}rad)` }}
            >
              <div className="mx-auto h-1.5 w-8 rounded-full bg-[#EF4444]" />
            </div>
          )}

          {(() => {
            const gap = adsActive ? 4 : targetLocked ? 6 : 9;
            const color = targetLocked ? 'bg-[#EF4444]' : 'bg-white/90';
            return (
              <div className="relative flex items-center justify-center">
                <div className={`absolute h-[1.5px] w-2.5 ${color}`} style={{ transform: `translateX(-${gap + 4}px)` }} />
                <div className={`absolute h-[1.5px] w-2.5 ${color}`} style={{ transform: `translateX(${gap + 4}px)` }} />
                <div className={`absolute h-2.5 w-[1.5px] ${color}`} style={{ transform: `translateY(-${gap + 4}px)` }} />
                <div className={`absolute h-2.5 w-[1.5px] ${color}`} style={{ transform: `translateY(${gap + 4}px)` }} />
                <div className={`h-1 w-1 rounded-full ${targetLocked ? 'bg-[#EF4444]' : 'bg-white'}`} />
              </div>
            );
          })()}

          {showHitMarker && hitMarker && (
            <div
              key={hitMarker.timestamp}
              className="hitmarker-anim pointer-events-none absolute flex items-center justify-center"
            >
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                {(() => {
                  const stroke = hitMarker.hitZone === 'head' ? '#FF3B30' : '#FFFFFF';
                  return (
                    <>
                      <line x1="4" y1="4" x2="10" y2="10" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                      <line x1="24" y1="4" x2="18" y2="10" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                      <line x1="4" y1="24" x2="10" y2="18" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                      <line x1="24" y1="24" x2="18" y2="18" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                    </>
                  );
                })()}
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM STRIP: Minimal Thin HP/Armour Bar (Left) | Touch-Only Controls (Hidden on Laptop/Desktop) */}
      <div className="safe-bottom safe-x pointer-events-none relative z-10 flex items-end justify-between gap-2 px-4 pb-3">
        {/* Bottom-Left: Minimal Thin Health / Armour Bars (NO bulky card box) */}
        <div className="flex flex-col items-start gap-2.5">
          {/* Touch-only movement thumbstick */}
          {settings.aimMode !== 'touch' && (
            <div
              aria-label="Movement thumbstick"
              role="application"
              className="pointer-events-auto relative hidden h-20 w-20 touch-none items-center justify-center rounded-full border border-white/25 bg-black/35 backdrop-blur-sm [@media(pointer:coarse)]:flex"
              onPointerDown={(e) => {
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // fallback
                }
                const rect = e.currentTarget.getBoundingClientRect();
                stickRef.current = {
                  id: e.pointerId,
                  cx: rect.left + rect.width / 2,
                  cy: rect.top + rect.height / 2,
                };
              }}
              onPointerMove={(e) => {
                if (!stickRef.current || stickRef.current.id !== e.pointerId) return;
                const maxR = 26;
                const dx = e.clientX - stickRef.current.cx;
                const dy = e.clientY - stickRef.current.cy;
                const dist = Math.hypot(dx, dy);
                const clampedDist = Math.min(maxR, dist);
                const angle = Math.atan2(dy, dx);
                const kx = Math.cos(angle) * clampedDist;
                const ky = Math.sin(angle) * clampedDist;
                setStickKnob({ x: kx, y: ky });
                onMoveStick(kx / maxR, ky / maxR);
              }}
              onPointerUp={(e) => {
                if (stickRef.current?.id === e.pointerId) {
                  stickRef.current = null;
                  setStickKnob({ x: 0, y: 0 });
                  onMoveStick(0, 0);
                }
              }}
              onPointerCancel={() => {
                stickRef.current = null;
                setStickKnob({ x: 0, y: 0 });
                onMoveStick(0, 0);
              }}
            >
              <div
                className="h-8 w-8 rounded-full border border-white/70 bg-white/20 transition-transform duration-75"
                style={{ transform: `translate(${stickKnob.x}px, ${stickKnob.y}px)` }}
              />
            </div>
          )}

          {/* Minimal slim bars (always visible, zero chunky box) */}
          <div className="flex w-36 flex-col gap-1 sm:w-44">
            <div className="flex items-center justify-between text-[10px] font-bold text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              <span className="flex items-center gap-1">
                <Shield className="h-3 w-3 text-[#7A946A]" aria-hidden="true" />
                {shield}
              </span>
              <span className={lowHp ? 'text-[#EF4444]' : 'text-white'}>{hp}</span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-black/45">
              <div
                className="h-full rounded-full bg-[#7A946A] transition-all duration-100"
                style={{ width: `${shieldPct}%` }}
              />
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/45">
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  lowHp ? 'bg-[#EF4444]' : 'bg-white/95'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Bottom-Right: Sleek Semi-Transparent Touch Buttons (Auto-hidden on Laptop/Desktop) */}
        <div className="pointer-events-auto hidden items-end gap-2 pr-1 [@media(pointer:coarse)]:flex">
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              aria-label="Use health kit"
              onClick={onHeal}
              disabled={!canHeal}
              className="flex h-9 w-9 min-h-[36px] items-center justify-center rounded-full border border-white/25 bg-black/45 text-white/90 backdrop-blur-md active:scale-95 disabled:opacity-40"
            >
              <HeartPulse className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Dodge dash"
              onClick={onDodge}
              disabled={!dodgeReady}
              className="flex h-9 w-9 min-h-[36px] items-center justify-center rounded-full border border-white/25 bg-black/45 text-white/90 backdrop-blur-md active:scale-95 disabled:opacity-40"
            >
              <Wind className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              aria-label="Aim down sights"
              onClick={onToggleAds}
              className={`flex h-10 w-10 min-h-[40px] items-center justify-center rounded-full border backdrop-blur-md active:scale-95 ${
                adsActive
                  ? 'border-[#D96B27] bg-[#D96B27]/80 text-white'
                  : 'border-white/25 bg-black/45 text-white/90'
              }`}
            >
              <Crosshair className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Reload weapon"
              onClick={onReload}
              className="flex h-10 w-10 min-h-[40px] items-center justify-center rounded-full border border-white/25 bg-black/45 text-white/90 backdrop-blur-md active:scale-95"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            aria-label="Fire laser weapon"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // fallback
              }
              firePointerRef.current = e.pointerId;
              onFireStart();
            }}
            onPointerUp={(e) => {
              if (firePointerRef.current === e.pointerId) {
                firePointerRef.current = null;
                onFireStop();
              }
            }}
            onPointerCancel={(e) => {
              if (firePointerRef.current === e.pointerId) {
                firePointerRef.current = null;
                onFireStop();
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              onWeaponCycle();
            }}
            className="flex h-16 w-16 touch-none items-center justify-center rounded-full border-2 border-[#D96B27]/85 bg-[#D96B27]/70 text-[11px] font-extrabold tracking-widest text-white backdrop-blur-md active:scale-95"
          >
            FIRE
          </button>
        </div>
      </div>
    </div>
  );
}
