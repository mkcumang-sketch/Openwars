import React, { useRef } from 'react';
import {
  Camera,
  Compass,
  Crosshair,
  HeartPulse,
  Pause,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { WEAPONS, WEAPON_ORDER, type WeaponId } from '@lightwars/shared';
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

export function HudOverlay({
  adsActive,
  onToggleAds,
  onFireStart,
  onFireStop,
  onReload,
  onWeaponCycle,
  onWeaponSelect,
  onHeal,
  onDodge,
  onMoveStick,
  onRequestMotion,
  onRequestCamera,
}: HudOverlayProps) {
  const combatMode = useGameStore((s) => s.combatMode);
  const soloState = useGameStore((s) => s.soloState);
  const roomSnapshot = useGameStore((s) => s.roomSnapshot);
  const operator = useGameStore((s) => s.operator);
  const selectedWeapon = useGameStore((s) => s.selectedWeapon);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setPaused = useGameStore((s) => s.setPaused);

  const cameraStatus = useGameStore((s) => s.cameraStatus);
  const motionStatus = useGameStore((s) => s.motionStatus);
  const pingMs = useGameStore((s) => s.pingMs);
  const killFeed = useGameStore((s) => s.killFeed);
  const roomNotices = useGameStore((s) => s.roomNotices);
  const hitMarker = useGameStore((s) => s.hitMarker);
  const damageFlashAt = useGameStore((s) => s.damageFlashAt);
  const healFlashAt = useGameStore((s) => s.healFlashAt);
  const targetLocked = useGameStore((s) => s.targetLocked);
  const lockedTargetName = useGameStore((s) => s.lockedTargetName);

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
  const maxMedkits = combatMode === 'solo' ? (soloState?.maxMedkits ?? 2) : (meMp?.maxMedkits ?? 2);
  const healCooldownUntil =
    combatMode === 'solo' ? (soloState?.healCooldownUntil ?? 0) : (meMp?.healCooldownUntil ?? 0);
  const dodgeCooldownUntil =
    combatMode === 'solo' ? (soloState?.dodgeCooldownUntil ?? 0) : (meMp?.dodgeCooldownUntil ?? 0);

  const ammo = combatMode === 'solo' ? (soloState?.ammo ?? 20) : (meMp?.ammo ?? 20);
  const maxAmmo = combatMode === 'solo' ? (soloState?.maxAmmo ?? 20) : (meMp?.maxAmmo ?? 20);
  const isReloading =
    combatMode === 'solo' ? Boolean(soloState?.isReloading) : Boolean(meMp?.isReloading);
  const score = combatMode === 'solo' ? (soloState?.score ?? 0) : (meMp?.score ?? 0);
  const kills = combatMode === 'solo' ? (soloState?.kills ?? 0) : (meMp?.kills ?? 0);
  const alive = combatMode === 'solo' ? true : (meMp?.alive ?? true);

  const activeWeaponSpec = WEAPONS[meMp?.weaponId ?? selectedWeapon];
  const nextWeaponId =
    WEAPON_ORDER[(WEAPON_ORDER.indexOf(activeWeaponSpec.id) + 1) % WEAPON_ORDER.length];

  const canHeal = alive && medkits > 0 && hp < maxHp && now >= healCooldownUntil;
  const dodgeReady = alive && now >= dodgeCooldownUntil;

  const showHitMarker = hitMarker && now - hitMarker.timestamp < 240;
  const showDamageFlash = now - damageFlashAt < 250;
  const showHealFlash = now - healFlashAt < 380;

  const countdownSec =
    combatMode === 'multiplayer' && roomSnapshot?.phase === 'countdown'
      ? Math.ceil(roomSnapshot.countdownRemainingMs / 1000)
      : 0;

  const matchRemainSec =
    combatMode === 'multiplayer' && roomSnapshot
      ? Math.ceil(roomSnapshot.matchRemainingMs / 1000)
      : 0;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="no-select fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Damage & Heal border flash */}
      {showDamageFlash && (
        <div className="pointer-events-none fixed inset-0 border-[6px] border-[#FFFFFF] bg-[#080808]/40" />
      )}
      {showHealFlash && (
        <div className="pointer-events-none fixed inset-0 border-[4px] border-[#A0A0A0] bg-[#FFFFFF]/10" />
      )}

      {/* Touch aiming surface */}
      <div
        aria-label="Touch aiming surface"
        className="pointer-events-auto fixed inset-0 z-0 touch-none"
        onPointerDown={(e) => {
          if (touchAimRef.current !== null) return;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Non-captured pointer fallback
          }
          touchAimRef.current = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!touchAimRef.current || touchAimRef.current.id !== e.pointerId) return;
          const dx = e.clientX - touchAimRef.current.lastX;
          const dy = e.clientY - touchAimRef.current.lastY;
          touchAimRef.current.lastX = e.clientX;
          touchAimRef.current.lastY = e.clientY;
          motionController.applyTouchDelta(dx, dy);
        }}
        onPointerUp={(e) => {
          if (touchAimRef.current?.id === e.pointerId) touchAimRef.current = null;
        }}
        onPointerCancel={(e) => {
          if (touchAimRef.current?.id === e.pointerId) touchAimRef.current = null;
        }}
      />

      {/* TOP BAR */}
      <div className="safe-top safe-x hud-landscape-compact pointer-events-none relative z-10 flex items-start justify-between gap-2 px-3 pt-2">
        {/* Left: Health & Shield */}
        <div className="ow-hud-pill pointer-events-auto flex min-w-[144px] flex-col gap-1 rounded-md px-3 py-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#A0A0A0]">
            <span className="flex items-center gap-1 text-[#FFFFFF]">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              SHD {shield}
            </span>
            <span className="font-bold text-[#FFFFFF]">
              HP {hp}/{maxHp}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[#303030]">
            <div
              className="h-full bg-[#A0A0A0] transition-all duration-100"
              style={{ width: `${Math.max(0, Math.min(100, (shield / maxShield) * 100))}%` }}
            />
          </div>
          <div className="h-2 w-full overflow-hidden rounded-sm bg-[#303030]">
            <div
              className="h-full bg-[#FFFFFF] transition-all duration-100"
              style={{ width: `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%` }}
            />
          </div>
        </div>

        {/* Center: Match Clock / Wave */}
        <div className="ow-hud-pill flex flex-col items-center rounded-md px-3 py-1.5 text-center">
          {combatMode === 'solo' ? (
            <>
              <span className="text-xs font-semibold text-[#A0A0A0]">
                WAVE {soloState?.wave ?? 1} · LIVES {soloState?.lives ?? 3}
              </span>
              <span className="text-sm font-bold text-[#FFFFFF]">
                {soloState?.enemiesRemaining ?? 0} HOSTILES
              </span>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-[#A0A0A0]">
                {roomSnapshot?.mode === 'tdm'
                  ? `TEAM A ${roomSnapshot.teamScores.cyan} : ${roomSnapshot.teamScores.crimson} TEAM B`
                  : `FFA · ${roomSnapshot?.players.length ?? 1} PLAYERS`}
              </span>
              <span className="text-sm font-bold text-[#FFFFFF]">
                {formatTimer(matchRemainSec)}
              </span>
            </>
          )}
        </div>

        {/* Right: Score + Audio + Pause */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="ow-hud-pill hidden flex-col items-end rounded-md px-2.5 py-1.5 sm:flex">
            <span className="text-[11px] text-[#A0A0A0]">SCORE</span>
            <span className="text-sm font-bold text-[#FFFFFF]">{score}</span>
          </div>
          <button
            type="button"
            aria-label={settings.volume > 0 ? 'Mute audio' : 'Unmute audio'}
            onClick={() => {
              const nextVol = settings.volume > 0 ? 0 : 0.75;
              updateSettings({ volume: nextVol });
              audioEngine.setVolume(nextVol);
            }}
            className="ow-hud-pill flex h-11 w-11 items-center justify-center rounded-md text-[#FFFFFF] active:scale-95"
          >
            {settings.volume > 0 ? (
              <Volume2 className="h-5 w-5" />
            ) : (
              <VolumeX className="h-5 w-5 text-[#A0A0A0]" />
            )}
          </button>
          <button
            type="button"
            aria-label="Pause match"
            onClick={() => setPaused(true)}
            className="ow-hud-pill flex h-11 w-11 items-center justify-center rounded-md text-[#FFFFFF] active:scale-95"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Wave / Boss / Countdown / Notices / Kill Feed */}
      <div className="pointer-events-none relative z-10 flex flex-col items-center gap-1.5 px-4">
        {combatMode === 'solo' && soloState?.bossActive && (
          <div className="ow-hud-pill w-full max-w-[300px] rounded-md border-[#FFFFFF] px-3 py-1.5">
            <div className="flex justify-between text-xs font-bold text-[#FFFFFF]">
              <span>{soloState.bossName}</span>
              <span>{soloState.bossHpPct}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#303030]">
              <div
                className="h-full bg-[#FFFFFF] transition-all"
                style={{ width: `${soloState.bossHpPct}%` }}
              />
            </div>
          </div>
        )}

        {combatMode === 'solo' && soloState?.waveBanner && (
          <div className="ow-hud-pill rounded-md px-3.5 py-1 text-xs font-bold tracking-wider text-[#FFFFFF]">
            {soloState.waveBanner}
          </div>
        )}

        {countdownSec > 0 && (
          <div className="ow-hud-pill rounded-lg px-6 py-3 text-center">
            <div className="text-xs font-semibold text-[#A0A0A0]">MATCH STARTING</div>
            <div className="text-3xl font-bold text-[#FFFFFF]">{countdownSec}</div>
          </div>
        )}

        {!alive && combatMode === 'multiplayer' && (
          <div className="ow-hud-pill rounded-lg border-[#FFFFFF] px-5 py-2.5 text-center">
            <div className="text-sm font-bold text-[#FFFFFF]">RESPAWNING...</div>
          </div>
        )}

        {roomNotices.length > 0 && now - roomNotices[0].timestamp < 4500 && (
          <div className="ow-hud-pill rounded px-2.5 py-0.5 text-xs text-[#A0A0A0]">
            {roomNotices[0].message}
          </div>
        )}

        {killFeed.length > 0 && (
          <div className="pointer-events-none flex flex-col items-center gap-1">
            {killFeed.slice(0, 2).map((k) => (
              <div
                key={k.id}
                className="ow-hud-pill rounded px-2.5 py-0.5 text-xs text-[#FFFFFF]"
              >
                <span className="font-bold">{k.killerCallsign}</span>
                <span className="mx-1.5 text-[#A0A0A0]">[{k.weaponId.toUpperCase()}]</span>
                <span className="text-[#A0A0A0]">{k.victimCallsign}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sniper ADS Optical Scope Overlay */}
      {adsActive && activeWeaponSpec.id === 'rail' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div className="relative h-72 w-72 rounded-full border-[3px] border-[#FFFFFF]/90 shadow-[0_0_0_9999px_rgba(8,8,8,0.88)] sm:h-80 sm:w-80">
            <div className="absolute inset-2 rounded-full border border-[#303030]" />
            {/* Horizontal stadia line + heavy outer posts */}
            <div className="absolute inset-x-0 top-1/2 h-px bg-[#FFFFFF]/70" />
            <div className="absolute left-0 top-1/2 h-1 w-8 -translate-y-1/2 bg-[#FFFFFF]" />
            <div className="absolute right-0 top-1/2 h-1 w-8 -translate-y-1/2 bg-[#FFFFFF]" />
            {/* Vertical stadia line + bottom post */}
            <div className="absolute inset-y-0 left-1/2 w-px bg-[#FFFFFF]/70" />
            <div className="absolute bottom-0 left-1/2 h-8 w-1 -translate-x-1/2 bg-[#FFFFFF]" />
            {/* Mil-dot range ticks */}
            {[-48, -24, 24, 48].map((offset) => (
              <React.Fragment key={offset}>
                <div
                  className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-[#FFFFFF]"
                  style={{ left: `calc(50% + ${offset}px)` }}
                />
                <div
                  className="absolute left-1/2 h-px w-2 -translate-x-1/2 bg-[#FFFFFF]"
                  style={{ top: `calc(50% + ${offset}px)` }}
                />
              </React.Fragment>
            ))}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded bg-[#080808]/90 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#A0A0A0]">
              HX-1 · 4.0X OPTIC
            </div>
          </div>
        </div>
      )}

      {/* CENTER RETICLE */}
      <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
        <div className="relative flex items-center justify-center">
          <div
            className={`rounded-full border transition-transform duration-100 ${
              adsActive
                ? 'h-8 w-8 border-[#FFFFFF]'
                : targetLocked
                  ? 'h-12 w-12 scale-90 border-2 border-[#FFFFFF]'
                  : 'h-12 w-12 scale-100 border-[#FFFFFF]/70'
            }`}
          />
          <div className="absolute h-1.5 w-1.5 rounded-full bg-[#FFFFFF]" />
          {showHitMarker && (
            <div className="absolute flex flex-col items-center">
              <Crosshair className="h-7 w-7 rotate-45 text-[#FFFFFF]" aria-hidden="true" />
              {hitMarker.hitZone === 'head' && (
                <span className="mt-8 rounded bg-[#FFFFFF] px-1.5 py-0.5 text-[10px] font-bold text-[#080808]">
                  HEADSHOT
                </span>
              )}
            </div>
          )}
          {targetLocked && lockedTargetName && (
            <span className="ow-hud-pill absolute top-14 whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold text-[#FFFFFF]">
              TARGET: {lockedTargetName}
            </span>
          )}
        </div>
      </div>

      {/* BOTTOM TACTICAL CONTROLS */}
      <div className="safe-bottom safe-x hud-landscape-compact pointer-events-none relative z-10 flex flex-col gap-1.5 px-3 pb-2">
        {/* Hardware + Score strip */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {cameraStatus !== 'active' && (
              <button
                type="button"
                onClick={onRequestCamera}
                className="ow-hud-pill flex h-9 min-h-[36px] items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#FFFFFF]"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{cameraStatus === 'denied' ? 'CAMERA DENIED' : 'ENABLE CAMERA'}</span>
              </button>
            )}
            {motionStatus !== 'active' && (
              <button
                type="button"
                onClick={onRequestMotion}
                className="ow-hud-pill flex h-9 min-h-[36px] items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#FFFFFF]"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ENABLE GYRO</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => motionController.recalibrate()}
              className="ow-hud-pill flex h-9 min-h-[36px] items-center gap-1 rounded-md px-2.5 text-xs text-[#A0A0A0]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ZERO AIM</span>
            </button>
          </div>

          <div className="ow-hud-pill flex items-center gap-2 rounded-md px-2.5 py-1 text-xs">
            <span className="text-[#A0A0A0]">KILLS {kills}</span>
            <span className="font-bold text-[#FFFFFF]">SCORE {score}</span>
            {combatMode === 'multiplayer' && pingMs !== null && (
              <span className="text-[#A0A0A0]">{pingMs}ms</span>
            )}
          </div>
        </div>

        {/* 5-Weapon Quick Selector */}
        <div className="pointer-events-auto flex items-center gap-1 overflow-x-auto pb-0.5">
          {WEAPON_ORDER.map((wId, idx) => {
            const spec = WEAPONS[wId];
            const active = activeWeaponSpec.id === wId;
            return (
              <button
                key={wId}
                type="button"
                onClick={() => onWeaponSelect(wId)}
                className={`flex h-9 min-h-[36px] shrink-0 items-center gap-1 rounded-md border px-2.5 text-xs font-bold transition ${
                  active
                    ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#080808]'
                    : 'border-[#303030] bg-[#151515] text-[#FFFFFF]'
                }`}
              >
                <span className="opacity-70">{idx + 1}</span>
                <span>{spec.code}</span>
              </button>
            );
          })}
        </div>

        {/* Thumb Arc */}
        <div className="flex items-end justify-between gap-2">
          {/* Left: Stick + Kit + Dodge */}
          <div className="pointer-events-auto flex items-end gap-2">
            {settings.aimMode !== 'touch' ? (
              <div
                aria-label="Movement thumbstick"
                role="application"
                className="ow-hud-pill relative flex h-20 w-20 touch-none items-center justify-center rounded-full sm:h-24 sm:w-24"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Synthetic fallback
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
                  const maxR = 28;
                  const dx = e.clientX - stickRef.current.cx;
                  const dy = e.clientY - stickRef.current.cy;
                  const dist = Math.hypot(dx, dy);
                  const clampedDist = Math.min(maxR, dist);
                  const angle = Math.atan2(dy, dx);
                  const kx = Math.cos(angle) * clampedDist;
                  const ky = Math.sin(angle) * clampedDist;
                  setStickKnob({ x: kx, y: ky });
                  onMoveStick(kx / maxR, -ky / maxR);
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
                  className="h-8 w-8 rounded-full border border-[#FFFFFF] bg-[#FFFFFF]/25"
                  style={{ transform: `translate(${stickKnob.x}px, ${stickKnob.y}px)` }}
                />
              </div>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                aria-label="Use health kit"
                onClick={onHeal}
                disabled={!canHeal}
                className={`flex h-11 items-center gap-1.5 rounded-md border px-2.5 text-xs font-bold transition active:scale-95 ${
                  canHeal
                    ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#080808]'
                    : 'border-[#303030] bg-[#151515] text-[#A0A0A0]'
                }`}
              >
                <HeartPulse className="h-4 w-4" aria-hidden="true" />
                <span>KIT {medkits}/{maxMedkits}</span>
              </button>

              <button
                type="button"
                aria-label="Dodge dash"
                onClick={onDodge}
                disabled={!dodgeReady}
                className={`flex h-11 items-center gap-1.5 rounded-md border px-2.5 text-xs font-bold transition active:scale-95 ${
                  dodgeReady
                    ? 'border-[#FFFFFF] bg-[#151515] text-[#FFFFFF]'
                    : 'border-[#303030] bg-[#151515] text-[#A0A0A0]'
                }`}
              >
                <Wind className="h-4 w-4" aria-hidden="true" />
                <span>{dodgeReady ? 'DODGE' : 'COOLING'}</span>
              </button>
            </div>
          </div>

          {/* Right: Weapon Name + ADS + Reload + Primary FIRE */}
          <div className="pointer-events-auto flex items-end gap-2">
            <div className="flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Aim down sights"
                  onClick={onToggleAds}
                  className={`flex h-11 items-center gap-1 rounded-md border px-2.5 text-xs font-bold active:scale-95 ${
                    adsActive ? 'ow-btn-primary' : 'ow-hud-pill text-[#FFFFFF]'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{activeWeaponSpec.id === 'rail' ? 'SCOPE' : 'ADS'}</span>
                </button>
                <button
                  type="button"
                  onClick={onWeaponCycle}
                  className="ow-hud-pill flex h-11 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold text-[#FFFFFF] active:scale-95"
                >
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  <span>{activeWeaponSpec.name}</span>
                  <span className="hidden text-[#A0A0A0] sm:inline">
                    → {WEAPONS[nextWeaponId].code}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={onReload}
                className="ow-hud-pill flex h-11 min-w-[128px] items-center justify-between gap-2 rounded-md px-2.5 text-xs active:scale-95"
              >
                <span className="text-[#A0A0A0]">
                  {isReloading ? 'RELOAD...' : 'RELOAD'}
                </span>
                <span className="text-sm font-bold text-[#FFFFFF]">
                  {ammo}/{maxAmmo}
                </span>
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
                  // Synthetic fallback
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
              className="ow-btn-primary flex h-20 w-20 touch-none items-center justify-center rounded-full text-sm font-bold tracking-wider active:scale-95"
            >
              FIRE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
