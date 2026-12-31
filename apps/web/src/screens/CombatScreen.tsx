import React, { Suspense, useEffect, useRef } from 'react';
import { WEAPONS, WEAPON_ORDER, type WeaponId } from '@lightwars/shared';
import { HudOverlay } from '../components/HudOverlay';
import { SoloCombatEngine } from '../game/SoloEngine';
import { audioEngine } from '../lib/audio';
import { cameraEngine } from '../lib/camera';
import { motionController } from '../lib/motion';
import { getGameSocket } from '../lib/socket';
import { submitSoloResult } from '../lib/api';
import { useGameStore } from '../store/useGameStore';
import { PauseModal } from './PauseModal';

const LazyCombatCanvas = React.lazy(() => import('../game/CombatCanvas'));

export function CombatScreen() {
  const combatMode = useGameStore((s) => s.combatMode);
  const paused = useGameStore((s) => s.paused);
  const setPaused = useGameStore((s) => s.setPaused);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const selectedWeapon = useGameStore((s) => s.selectedWeapon);
  const setSelectedWeapon = useGameStore((s) => s.setSelectedWeapon);
  const soloStartWave = useGameStore((s) => s.soloStartWave);
  const cameraStatus = useGameStore((s) => s.cameraStatus);
  const cameraError = useGameStore((s) => s.cameraError);
  const setCameraState = useGameStore((s) => s.setCameraState);
  const setMotionStatus = useGameStore((s) => s.setMotionStatus);
  const operator = useGameStore((s) => s.operator);
  const setMatchResult = useGameStore((s) => s.setMatchResult);
  const setRoomSnapshot = useGameStore((s) => s.setRoomSnapshot);
  const setScreen = useGameStore((s) => s.setScreen);
  const openArmory = useGameStore((s) => s.openArmory);
  const waveSummary = useGameStore((s) => s.waveSummary);
  const setWaveSummary = useGameStore((s) => s.setWaveSummary);
  const selectedEnvironment = useGameStore((s) => s.selectedEnvironment);
  const endlessMode = useGameStore((s) => s.endlessMode);
  const progression = useGameStore((s) => s.progression);
  const clearKillFeed = useGameStore((s) => s.clearKillFeed);

  const [adsActive, setAdsActive] = React.useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const soloEngineRef = useRef<SoloCombatEngine | null>(null);
  const moveInputRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const fireTriggerRef = useRef<boolean>(false);
  const adsTriggerRef = useRef<boolean>(false);
  const inputSeqRef = useRef<number>(1);
  const lastMpFireSentRef = useRef<number>(0);

  useEffect(() => {
    clearKillFeed();
    setPaused(false);
    motionController.setConfig({
      sensitivityX: settings.sensitivityX,
      sensitivityY: settings.sensitivityY,
      deadzoneDeg: settings.deadzoneDeg,
    });
    motionController.setGyroEnabled(settings.aimMode === 'hybrid');
    motionController.setStatusListener((st) => setMotionStatus(st));
    audioEngine.setVolume(settings.volume);
    audioEngine.setMusicVolume(settings.musicVolume);
    audioEngine.setVoiceVolume(settings.voiceVolume);
    audioEngine.startAmbience();
    if (!settings.cameraEnabled) {
      cameraEngine.stop();
      setCameraState('idle', null);
    }

    if (combatMode === 'solo') {
      setWaveSummary(null);
      soloEngineRef.current = new SoloCombatEngine(soloStartWave, selectedWeapon, {
        environmentId: selectedEnvironment,
        endlessMode,
        weaponUpgrades: progression.weaponUpgrades,
      });
    } else {
      soloEngineRef.current = null;
    }

    if (videoRef.current) {
      cameraEngine.attachVideoElement(videoRef.current);
    }

    const keys = new Set<string>();
    const syncKeys = () => {
      let x = 0;
      let z = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
      moveInputRef.current = { x, z };
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyF') fireTriggerRef.current = true;
      if (e.code === 'KeyR') handleReload();
      if (e.code === 'KeyQ' || e.code === 'KeyH') handleHeal();
      if (e.code === 'KeyE') toggleAds();
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') handleDodge();
      if (e.code === 'Escape') setPaused(!useGameStore.getState().paused);
      if (e.key >= '1' && e.key <= '5') {
        const w = WEAPON_ORDER[Number(e.key) - 1];
        if (w) handleWeaponSelect(w);
      }
      keys.add(e.code);
      syncKeys();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyF') fireTriggerRef.current = false;
      keys.delete(e.code);
      syncKeys();
    };

    const onBlur = () => {
      fireTriggerRef.current = false;
      keys.clear();
      moveInputRef.current = { x: 0, z: 0 };
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        fireTriggerRef.current = false;
        if (combatMode === 'solo') {
          setPaused(true);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      fireTriggerRef.current = false;
      audioEngine.stopAmbience();
      motionController.stopListening();
      motionController.setStatusListener(undefined);
    };
  }, [combatMode]);

  const handleRequestCamera = async () => {
    setCameraState('requesting');
    const res = await cameraEngine.start();
    if (videoRef.current) cameraEngine.attachVideoElement(videoRef.current);
    setCameraState(res.status, res.error ?? null);
  };

  const handleRequestMotion = async () => {
    const st = await motionController.requestPermissionAndStart();
    setMotionStatus(st);
    motionController.recalibrate();
  };

  const toggleAds = () => {
    adsTriggerRef.current = !adsTriggerRef.current;
    setAdsActive(adsTriggerRef.current);
    audioEngine.playAds(adsTriggerRef.current);
  };

  const syncSoloHud = () => {
    if (combatMode === 'solo' && soloEngineRef.current) {
      useGameStore.getState().setSoloState(soloEngineRef.current.getHudSnapshot());
    }
  };

  const handleReload = () => {
    const activeW = useGameStore.getState().selectedWeapon;
    audioEngine.playReload(WEAPONS[activeW].reloadDurationMs / 1000);
    audioEngine.playVoiceCallout('Reloading');
    if (combatMode === 'solo') {
      soloEngineRef.current?.triggerReload();
      syncSoloHud();
    } else {
      getGameSocket()?.emit('combat:reload');
    }
  };

  const handleWeaponSelect = (next: WeaponId) => {
    if (useGameStore.getState().selectedWeapon === next) return;
    setSelectedWeapon(next);
    audioEngine.playWeaponSwitch();
    useGameStore.getState().pushPopup({
      kind: 'weapon',
      title: `EQUIPPED ${WEAPONS[next].code}`,
      subtitle: WEAPONS[next].name,
      dedupeKey: 'weapon_switch',
      durationMs: 1800,
    });
    if (combatMode === 'solo') {
      soloEngineRef.current?.setWeapon(next);
      syncSoloHud();
    } else {
      getGameSocket()?.emit('room:weapon', { weaponId: next });
    }
  };

  const handleWeaponCycle = () => {
    const cur = useGameStore.getState().selectedWeapon;
    const next = WEAPON_ORDER[(WEAPON_ORDER.indexOf(cur) + 1) % WEAPON_ORDER.length];
    handleWeaponSelect(next);
  };

  const handleHeal = () => {
    if (combatMode === 'solo' && soloEngineRef.current) {
      const res = soloEngineRef.current.useMedkit();
      if (res.ok) {
        audioEngine.playHeal();
        useGameStore.getState().triggerHealFlash();
        syncSoloHud();
      }
    } else {
      getGameSocket()?.emit('combat:heal', (ack: { ok: boolean }) => {
        if (ack?.ok) {
          audioEngine.playHeal();
          useGameStore.getState().triggerHealFlash();
        }
      });
    }
  };

  const handleDodge = () => {
    const mv = moveInputRef.current;
    if (combatMode === 'solo' && soloEngineRef.current) {
      const yaw = motionController.step(0.016).yaw;
      if (soloEngineRef.current.dodge(yaw, mv.x, mv.z)) {
        audioEngine.playDodge();
        syncSoloHud();
      }
    } else {
      getGameSocket()?.emit('combat:dodge', { dirX: mv.x, dirZ: mv.z }, (ack: { ok: boolean }) => {
        if (ack?.ok) audioEngine.playDodge();
      });
    }
  };

  const handleMultiplayerInput = (yaw: number, pitch: number, moveX: number, moveZ: number) => {
    const socket = getGameSocket();
    if (!socket?.connected) return;
    socket.emit('player:input', {
      yaw,
      pitch,
      moveX,
      moveZ,
      seq: inputSeqRef.current++,
    });
  };

  const handleMultiplayerFire = (dir: { x: number; y: number; z: number }) => {
    const socket = getGameSocket();
    const activeW = useGameStore.getState().selectedWeapon;
    const interval = WEAPONS[activeW].fireIntervalMs * 0.9;
    const now = Date.now();
    if (!socket?.connected || now - lastMpFireSentRef.current < interval) return;
    lastMpFireSentRef.current = now;
    socket.emit(
      'combat:fire',
      {
        weaponId: activeW,
        dir,
        clientTime: now,
      },
      (ack: { ok: boolean }) => {
        if (ack?.ok) {
          audioEngine.playLaser(activeW);
        }
      }
    );
  };

  const handleLeaveMatch = () => {
    setPaused(false);
    cameraEngine.stop();
    audioEngine.stopAmbience();
    if (combatMode === 'solo' && soloEngineRef.current) {
      const summary = soloEngineRef.current.buildSummary('extracted');
      if (operator) {
        summary.players[0].playerId = operator.id;
        summary.players[0].callsign = operator.callsign;
        void submitSoloResult(operator.token, {
          score: summary.players[0].score,
          kills: summary.players[0].kills,
          deaths: summary.players[0].deaths,
          shotsFired: summary.players[0].shotsFired,
          shotsHit: summary.players[0].shotsHit,
          waveReached: summary.waveReached ?? 1,
          durationMs: Math.max(1000, summary.durationMs),
        }).catch(() => undefined);
      }
      setMatchResult(summary);
      setScreen('results');
    } else {
      getGameSocket()?.emit('room:leave', () => {
        setRoomSnapshot(null);
        setScreen('lobby');
      });
    }
  };

  const handleRestartSolo = () => {
    if (combatMode !== 'solo') return;
    setWaveSummary(null);
    const st = useGameStore.getState();
    soloEngineRef.current = new SoloCombatEngine(soloStartWave, st.selectedWeapon, {
      environmentId: st.selectedEnvironment,
      endlessMode: st.endlessMode,
      weaponUpgrades: st.progression.weaponUpgrades,
    });
    clearKillFeed();
    useGameStore.getState().dismissPopup('low_hp');
    useGameStore.getState().pushPopup({
      kind: 'info',
      title: 'MATCH RESTARTED',
      dedupeKey: 'match_restart',
      durationMs: 2000,
    });
    setPaused(false);
    syncSoloHud();
  };

  const handleToggleCamera = async () => {
    if (cameraStatus === 'active') {
      cameraEngine.stop();
      updateSettings({ cameraEnabled: false });
      setCameraState('idle', null);
    } else {
      updateSettings({ cameraEnabled: true });
      await handleRequestCamera();
    }
  };

  return (
    <div className="fixed inset-0 h-[100dvh] w-[100dvw] overflow-hidden overscroll-none bg-[#121512] touch-none">
      {/* Layer 0: Live Rear Camera Feed */}
      <video
        ref={(el) => {
          videoRef.current = el;
          if (el) cameraEngine.attachVideoElement(el);
        }}
        playsInline
        muted
        autoPlay
        aria-label="Live rear camera optical background"
        className={`fixed inset-0 z-0 h-full w-full object-cover transition-opacity duration-200 ${
          cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Tactical Fallback Backdrop when camera is denied, unavailable, or disabled */}
      {cameraStatus !== 'active' && (
        <div
          className="fixed inset-0 z-0 flex flex-col items-center justify-end pb-40 text-center"
          style={{
            background:
              'radial-gradient(circle at 50% 25%, #162336 0%, #121512 62%, #07090E 100%)',
          }}
        >
          <div className="ow-hud-pill rounded-full px-3 py-1 text-[11px] font-semibold text-[#A6AB9D]">
            {!settings.cameraEnabled
              ? 'Camera is off in Controls'
              : (cameraError ?? 'Playing without camera')}
          </div>
        </div>
      )}

      {/* Layer 1: Lazy-loaded Three.js 3D Combat Overlay */}
      <Suspense fallback={null}>
        <LazyCombatCanvas
          combatMode={combatMode}
          soloEngineRef={soloEngineRef}
          moveInputRef={moveInputRef}
          fireTriggerRef={fireTriggerRef}
          adsTriggerRef={adsTriggerRef}
          weaponId={selectedWeapon}
          paused={paused}
          onMultiplayerInput={handleMultiplayerInput}
          onMultiplayerFire={handleMultiplayerFire}
        />
      </Suspense>

      {/* Layer 2: Futuristic Combat HUD */}
      <HudOverlay
        adsActive={adsActive}
        onToggleAds={toggleAds}
        onFireStart={() => {
          audioEngine.unlock();
          fireTriggerRef.current = true;
        }}
        onFireStop={() => {
          fireTriggerRef.current = false;
        }}
        onReload={handleReload}
        onWeaponCycle={handleWeaponCycle}
        onWeaponSelect={handleWeaponSelect}
        onHeal={handleHeal}
        onDodge={handleDodge}
        onMoveStick={(x, z) => {
          moveInputRef.current = { x, z };
        }}
        onRequestMotion={handleRequestMotion}
        onRequestCamera={handleRequestCamera}
      />

      {/* Wave Completed Intermission Overlay */}
      {waveSummary && combatMode === 'solo' && !paused && (
        <div
          role="dialog"
          aria-label="Wave completed"
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm"
        >
          <div className="ow-card flex w-full max-w-[360px] flex-col gap-4 rounded-xl p-5 text-center">
            <div>
              <div className="ow-section-label">Wave {waveSummary.waveCleared} Cleared</div>
              <h2 className="mt-1 text-2xl font-extrabold text-[#F2EFE8]">Area Secure</h2>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-[#121512]/80 p-2.5">
                <div className="text-[#A6AB9D]">Kills</div>
                <div className="font-hud text-lg font-extrabold text-[#F2EFE8]">{waveSummary.kills}</div>
              </div>
              <div className="rounded-lg bg-[#121512]/80 p-2.5">
                <div className="text-[#A6AB9D]">Headshots</div>
                <div className="font-hud text-lg font-extrabold text-[#FF6B00]">{waveSummary.headshots}</div>
              </div>
              <div className="rounded-lg bg-[#121512]/80 p-2.5">
                <div className="text-[#A6AB9D]">Credits</div>
                <div className="font-hud text-lg font-extrabold text-[#D96B27]">+{waveSummary.creditsEarned}</div>
              </div>
              <div className="rounded-lg bg-[#121512]/80 p-2.5">
                <div className="text-[#A6AB9D]">XP</div>
                <div className="font-hud text-lg font-extrabold text-[#6B7D5E]">+{waveSummary.xpEarned}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setWaveSummary(null);
                  soloEngineRef.current?.advanceToNextWave();
                  syncSoloHud();
                }}
                className="ow-btn-primary h-11 rounded-lg text-xs font-extrabold uppercase"
              >
                Next Wave ({waveSummary.nextWave})
              </button>
              <button
                type="button"
                onClick={() => {
                  setWaveSummary(null);
                  openArmory('lobby');
                }}
                className="ow-btn-secondary h-11 rounded-lg text-xs font-bold"
              >
                Upgrades
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Layer 3: Pause Overlay */}
      {paused && (
        <PauseModal
          onResume={() => setPaused(false)}
          onLeave={handleLeaveMatch}
          onRestart={combatMode === 'solo' ? handleRestartSolo : undefined}
          onToggleCamera={handleToggleCamera}
        />
      )}
    </div>
  );
}
