import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ENEMY_SPECS,
  PLAYER_EYE_HEIGHT,
  TARGET_LOCK_CONE_RAD,
  WEAPONS,
  angleBetweenDirs,
  clamp,
  normalizeAngle,
  normalizeVec3,
  yawPitchToDir,
  type EnemyClass,
  type PlayerState,
  type Vec3,
  type WeaponId,
} from '@lightwars/shared';
import type { SoloCombatEngine } from './SoloEngine';
import {
  MultiplayerOpponentModel,
  SoloDroneActor,
  disposeDroneGeometries,
} from './assets/DroneModels';
import { FirstPersonWeaponModel, disposeWeaponGeometries } from './assets/WeaponModels';
import { EffectsPool, type EffectsPoolHandle } from './assets/EffectsPool';
import { ArenaPickupsLayer } from './assets/PickupModels';
import { disposeProceduralMaterials } from './assets/Materials';
import { motionController } from '../lib/motion';
import { audioEngine } from '../lib/audio';
import { useGameStore } from '../store/useGameStore';

interface CombatSceneProps {
  combatMode: 'solo' | 'multiplayer';
  soloEngineRef: React.MutableRefObject<SoloCombatEngine | null>;
  moveInputRef: React.MutableRefObject<{ x: number; z: number }>;
  fireTriggerRef: React.MutableRefObject<boolean>;
  adsTriggerRef: React.MutableRefObject<boolean>;
  weaponId: WeaponId;
  paused: boolean;
  onMultiplayerInput: (yaw: number, pitch: number, moveX: number, moveZ: number) => void;
  onMultiplayerFire: (dir: Vec3) => void;
}

function SimulationInner({
  combatMode,
  soloEngineRef,
  moveInputRef,
  fireTriggerRef,
  adsTriggerRef,
  weaponId,
  paused,
  onMultiplayerInput,
  onMultiplayerFire,
}: CombatSceneProps) {
  const { camera, gl } = useThree();
  const weaponRigRef = useRef<THREE.Group>(null);
  const muzzleRef = useRef<THREE.Group>(null);
  const effectsRef = useRef<EffectsPoolHandle>(null);

  // Frame-rate-independent FPS weapon animation state
  const animRef = useRef({
    recoilZ: 0,
    recoilPitch: 0,
    smgClimb: 0,
    swayX: 0,
    swayY: 0,
    bobPhase: 0,
    adsBlend: 0,
    reloadBlend: 0,
    switchUntil: 0,
    prevWeapon: weaponId,
    prevYaw: 0,
    prevPitch: 0,
    currentFov: 68,
  });

  const muzzleUntilRef = useRef(0);
  const lastInputSentRef = useRef(0);
  const lastHudSyncRef = useRef(0);
  const fpsWindowRef = useRef<number[]>([]);
  const dprSteppedRef = useRef(false);

  const [soloDroneKeys, setSoloDroneKeys] = useState<Array<{ id: string; enemyClass: EnemyClass }>>([]);
  const lastDroneSignatureRef = useRef('');

  const operator = useGameStore((s) => s.operator);
  const roomSnapshot = useGameStore((s) => s.roomSnapshot);
  const recentShots = useGameStore((s) => s.recentShots);
  const quality = useGameStore((s) => s.settings.quality);
  const processedShotsRef = useRef<Set<string>>(new Set());
  const prevOpponentsAliveRef = useRef<Map<string, boolean>>(new Map());

  useEffect(() => {
    return () => {
      disposeDroneGeometries();
      disposeWeaponGeometries();
      disposeProceduralMaterials();
    };
  }, []);

  // Trigger weapon switch holster/draw animation when weapon changes
  useEffect(() => {
    if (animRef.current.prevWeapon !== weaponId) {
      animRef.current.prevWeapon = weaponId;
      animRef.current.switchUntil = Date.now() + 320;
      animRef.current.smgClimb = 0;
    }
  }, [weaponId]);

  useEffect(() => {
    for (const shot of recentShots) {
      if (processedShotsRef.current.has(shot.id)) continue;
      processedShotsRef.current.add(shot.id);
      if (processedShotsRef.current.size > 120) {
        processedShotsRef.current.clear();
      }
      effectsRef.current?.spawnShot(shot, operator?.id);
    }
  }, [recentShots, operator?.id]);

  useEffect(() => {
    if (combatMode !== 'multiplayer' || !roomSnapshot) return;
    for (const p of roomSnapshot.players) {
      const wasAlive = prevOpponentsAliveRef.current.get(p.id);
      if (wasAlive === true && !p.alive) {
        audioEngine.playExplosion();
        effectsRef.current?.spawnExplosion(
          { x: p.position.x, y: p.position.y + 1.2, z: p.position.z },
          p.team === 'crimson' ? '#FF3355' : '#00E5FF',
          1.4
        );
      } else if (wasAlive === false && p.alive && p.id === operator?.id) {
        audioEngine.playRespawn();
      }
      prevOpponentsAliveRef.current.set(p.id, p.alive);
    }
  }, [combatMode, roomSnapshot, operator?.id]);

  useFrame((_, rawDelta) => {
    const dt = clamp(rawDelta, 0.001, 0.08);
    const now = Date.now();
    const anim = animRef.current;

    // Adaptive quality safeguard
    if (quality !== 'low' && !dprSteppedRef.current) {
      fpsWindowRef.current.push(dt);
      if (fpsWindowRef.current.length >= 30) {
        const avg = fpsWindowRef.current.reduce((a, b) => a + b, 0) / fpsWindowRef.current.length;
        fpsWindowRef.current = [];
        if (avg > 0.03) {
          gl.setPixelRatio(1);
          dprSteppedRef.current = true;
        }
      }
    }

    if (paused) return;

    // 1. Update camera orientation + continuous SMG recoil climb
    const { yaw, pitch } = motionController.step(dt);
    const dYaw = normalizeAngle(yaw - anim.prevYaw);
    const dPitch = pitch - anim.prevPitch;
    anim.prevYaw = yaw;
    anim.prevPitch = pitch;

    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = clamp(pitch + anim.smgClimb * 0.45, -1.35, 1.35);
    camera.rotation.z = 0;

    // ADS FOV zoom interpolation (Sniper rail gets 32° scope zoom, others 50°)
    const targetAds = adsTriggerRef.current ? 1 : 0;
    const adsAlpha = 1 - Math.exp(-dt * 14);
    anim.adsBlend += (targetAds - anim.adsBlend) * adsAlpha;
    const adsTargetFov = weaponId === 'rail' ? 32 : 50;
    const nextFov = 68 + (adsTargetFov - 68) * anim.adsBlend;
    if (Math.abs(nextFov - anim.currentFov) > 0.05 && camera instanceof THREE.PerspectiveCamera) {
      anim.currentFov = nextFov;
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    const aimDir = normalizeVec3(yawPitchToDir(yaw, clamp(pitch + anim.smgClimb * 0.45, -1.35, 1.35)));
    let isReloadingNow = false;

    const triggerLocalShotVisuals = (wId: WeaponId) => {
      const spec = WEAPONS[wId];
      anim.recoilZ = spec.recoil;
      anim.recoilPitch = wId === 'cannon' || wId === 'rail' ? 0.16 : 0.075;
      if (wId === 'blaster') {
        anim.smgClimb = Math.min(0.16, anim.smgClimb + 0.018);
      }
      muzzleUntilRef.current = now + 65;

      if (weaponRigRef.current) {
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
        effectsRef.current?.spawnShellEject(weaponRigRef.current.position, right, up, wId);
      }
    };

    // 2. Step simulation
    if (combatMode === 'solo' && soloEngineRef.current) {
      const engine = soloEngineRef.current;
      isReloadingNow = engine.isReloading;
      const beforePositions = new Map(engine.drones.map((d) => [d.id, { ...d.position }]));
      const stepOut = engine.step(dt, yaw, moveInputRef.current.x, moveInputRef.current.z, now);

      camera.position.set(
        stepOut.playerPos.x,
        stepOut.playerPos.y + PLAYER_EYE_HEIGHT,
        stepOut.playerPos.z
      );

      if (stepOut.playerDamaged) {
        audioEngine.playDamage();
        useGameStore.getState().triggerDamageFlash();
      }

      if (stepOut.pickedUpMedkit) {
        audioEngine.playPickup();
        useGameStore.getState().triggerHealFlash();
      }

      if (fireTriggerRef.current) {
        const fireRes = engine.fire(aimDir, now);
        if (fireRes.accepted) {
          audioEngine.playLaser(engine.weaponId);
          triggerLocalShotVisuals(engine.weaponId);
          for (const s of fireRes.shots) {
            effectsRef.current?.spawnShot(s, 'local');
          }
          if (fireRes.hitConfirm) {
            audioEngine.playHit(fireRes.hitConfirm.crit);
            useGameStore.getState().triggerHitMarker(fireRes.hitConfirm);
          }
          for (const k of fireRes.kills) {
            audioEngine.playKill();
            audioEngine.playExplosion();
            useGameStore.getState().pushKillFeed(k);
            const pos = beforePositions.get(k.victimId);
            if (pos) {
              effectsRef.current?.spawnExplosion(pos, '#FF3355', 1.6);
            }
          }
        }
      }

      effectsRef.current?.syncEnemyBolts(stepOut.enemyBolts);

      const sig = stepOut.drones.map((d) => d.id).join(',');
      if (sig !== lastDroneSignatureRef.current) {
        lastDroneSignatureRef.current = sig;
        setSoloDroneKeys(stepOut.drones.map((d) => ({ id: d.id, enemyClass: d.enemyClass })));
      }

      const eyePos: Vec3 = {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
      };
      let lockedName: string | null = null;
      for (const d of stepOut.drones) {
        const toTarget = normalizeVec3({
          x: d.position.x - eyePos.x,
          y: d.position.y - eyePos.y,
          z: d.position.z - eyePos.z,
        });
        if (angleBetweenDirs(aimDir, toTarget) <= TARGET_LOCK_CONE_RAD) {
          lockedName = ENEMY_SPECS[d.enemyClass].label;
          break;
        }
      }
      useGameStore.getState().setTargetLock(Boolean(lockedName), lockedName);

      if (now - lastHudSyncRef.current >= 66) {
        lastHudSyncRef.current = now;
        useGameStore.getState().setSoloState(engine.getHudSnapshot());
      }

      if (stepOut.matchEnded) {
        audioEngine.playDefeat();
        useGameStore.getState().setMatchResult(stepOut.matchEnded);
        useGameStore.getState().setScreen('results');
      }
    } else if (combatMode === 'multiplayer' && roomSnapshot && operator) {
      effectsRef.current?.syncEnemyBolts([]);
      const me = roomSnapshot.players.find((p) => p.id === operator.id);
      if (me) {
        isReloadingNow = me.isReloading;
        camera.position.set(me.position.x, me.position.y + PLAYER_EYE_HEIGHT, me.position.z);
      }

      if (now - lastInputSentRef.current >= 33) {
        lastInputSentRef.current = now;
        onMultiplayerInput(yaw, pitch, moveInputRef.current.x, moveInputRef.current.z);
      }

      if (fireTriggerRef.current) {
        const prevShotCooldown = now - muzzleUntilRef.current;
        onMultiplayerFire(aimDir);
        if (prevShotCooldown > 0) {
          triggerLocalShotVisuals(weaponId);
        }
      }

      let lockedOpponent: string | null = null;
      const eyePos: Vec3 = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
      for (const other of roomSnapshot.players) {
        if (other.id === operator.id || !other.alive) continue;
        if (roomSnapshot.mode === 'tdm' && me && other.team === me.team) continue;
        const toOther = normalizeVec3({
          x: other.position.x - eyePos.x,
          y: other.position.y + 1.35 - eyePos.y,
          z: other.position.z - eyePos.z,
        });
        if (angleBetweenDirs(aimDir, toOther) <= TARGET_LOCK_CONE_RAD) {
          lockedOpponent = other.callsign;
          break;
        }
      }
      useGameStore.getState().setTargetLock(Boolean(lockedOpponent), lockedOpponent);
    }

    // 3. Frame-rate-independent FPS weapon rig kinematics (sway + bob + idle + ADS + recoil + reload + switch)
    const decay = Math.exp(-dt * 10);
    anim.recoilZ *= decay;
    anim.recoilPitch *= decay;
    if (!fireTriggerRef.current) {
      anim.smgClimb *= Math.exp(-dt * 7);
    }

    const swayTargetX = clamp(-dYaw * 0.45, -0.045, 0.045);
    const swayTargetY = clamp(-dPitch * 0.45, -0.035, 0.035);
    const swayLerp = 1 - Math.exp(-dt * 12);
    anim.swayX += (swayTargetX - anim.swayX) * swayLerp;
    anim.swayY += (swayTargetY - anim.swayY) * swayLerp;

    const moveMag = Math.min(1, Math.hypot(moveInputRef.current.x, moveInputRef.current.z));
    anim.bobPhase += dt * (moveMag > 0.05 ? 9.5 : 2.1);
    const bobScale = (moveMag > 0.05 ? 0.014 * moveMag : 0.0025) * (1 - anim.adsBlend * 0.72);
    const bobX = Math.cos(anim.bobPhase) * bobScale;
    const bobY = Math.abs(Math.sin(anim.bobPhase)) * bobScale;

    const reloadTarget = isReloadingNow ? 1 : 0;
    anim.reloadBlend += (reloadTarget - anim.reloadBlend) * (1 - Math.exp(-dt * 11));

    const switchRem = Math.max(0, anim.switchUntil - now) / 320;
    const switchDrop = Math.sin(switchRem * Math.PI) * 0.14;

    if (weaponRigRef.current) {
      // Hide 3D gun body during Sniper full-screen scope overlay for unobstructed zoom
      weaponRigRef.current.visible = !(weaponId === 'rail' && anim.adsBlend > 0.78);

      const hipX = 0.24;
      const hipY = -0.22;
      const hipZ = 0.56;
      const adsX = 0.0;
      const adsY = -0.142;
      const adsZ = 0.43;

      const offsetRight = hipX + (adsX - hipX) * anim.adsBlend + anim.swayX + bobX;
      const offsetUp =
        hipY + (adsY - hipY) * anim.adsBlend + anim.swayY - bobY - anim.reloadBlend * 0.11 - switchDrop;
      const offsetForward = hipZ + (adsZ - hipZ) * anim.adsBlend - anim.recoilZ;

      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);

      weaponRigRef.current.position
        .copy(camera.position)
        .addScaledVector(forward, offsetForward)
        .addScaledVector(right, offsetRight)
        .addScaledVector(up, offsetUp);

      weaponRigRef.current.quaternion.copy(camera.quaternion);
      weaponRigRef.current.rotateX(anim.recoilPitch - anim.reloadBlend * 0.55 - switchDrop * 2.2);
      weaponRigRef.current.rotateY(anim.swayX * 1.6);
      weaponRigRef.current.rotateZ(anim.reloadBlend * 0.28);
    }

    if (muzzleRef.current) {
      muzzleRef.current.visible = now < muzzleUntilRef.current;
      if (muzzleRef.current.visible) {
        muzzleRef.current.rotation.z = now * 0.05;
      }
    }
  });

  const opponents: PlayerState[] = useMemo(() => {
    if (combatMode !== 'multiplayer' || !roomSnapshot || !operator) return [];
    return roomSnapshot.players.filter((p) => p.id !== operator.id);
  }, [combatMode, roomSnapshot, operator]);

  const pickups =
    combatMode === 'solo'
      ? (soloEngineRef.current?.pickups ?? [])
      : (roomSnapshot?.pickups ?? []);

  return (
    <>
      <ambientLight intensity={0.95} />
      <directionalLight position={[8, 16, 6]} intensity={1.45} color="#FFFFFF" />
      <directionalLight position={[-10, 8, -10]} intensity={0.85} color="#D8D8D8" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[17.8, 18.0, 48]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.18} side={THREE.DoubleSide} />
      </mesh>

      <FirstPersonWeaponModel ref={weaponRigRef} weaponId={weaponId} muzzleRef={muzzleRef} />
      <EffectsPool ref={effectsRef} quality={quality} />
      <ArenaPickupsLayer pickups={pickups} />

      {combatMode === 'solo' &&
        soloDroneKeys.map((d) => (
          <SoloDroneActor
            key={d.id}
            droneId={d.id}
            enemyClass={d.enemyClass}
            engineRef={soloEngineRef}
          />
        ))}

      {combatMode === 'multiplayer' &&
        opponents.map((p) => <MultiplayerOpponentModel key={p.id} player={p} />)}
    </>
  );
}

export default function CombatCanvas(props: CombatSceneProps) {
  const quality = useGameStore((s) => s.settings.quality);
  const dpr: number | [number, number] =
    quality === 'low' ? 1 : quality === 'high' ? [1, 2] : [1, 1.35];

  return (
    <Canvas
      className="pointer-events-none fixed inset-0 z-10 h-full w-full"
      dpr={dpr}
      camera={{ fov: 68, near: 0.1, far: 120 }}
      gl={{ alpha: true, antialias: quality !== 'low', powerPreference: 'high-performance' }}
    >
      <SimulationInner {...props} />
    </Canvas>
  );
}
