import React, { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { clamp, type WeaponId } from '@lightwars/shared';
import { DetailedWeaponModel, type FirstPersonWeaponHandle } from './assets/WeaponModels';
import { stepWeaponMechanicsAnimation, type WeaponMechanicsState } from './assets/weaponAnimationDriver';
import { createProceduralStudioEnv } from './assets/Materials';
import { useGameStore } from '../store/useGameStore';

export interface ArmoryOrbitState {
  yaw: number;
  pitch: number;
  dist: number;
  targetYaw: number;
  targetPitch: number;
  targetDist: number;
  autoSpin: boolean;
  isDragging: boolean;
}

function ArmoryStage({
  weaponId,
  orbitRef,
  mechanicsRef,
}: {
  weaponId: WeaponId;
  orbitRef: React.MutableRefObject<ArmoryOrbitState>;
  mechanicsRef: React.MutableRefObject<WeaponMechanicsState>;
}) {
  const { camera, gl, scene } = useThree();
  const handleRef = useRef<FirstPersonWeaponHandle>(null);
  const muzzleLightRef = useRef<THREE.PointLight>(null);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.22;
    gl.outputColorSpace = THREE.SRGBColorSpace;

    const envTex = createProceduralStudioEnv(gl);
    if (envTex) {
      scene.environment = envTex;
    }
    return () => {
      if (envTex) {
        if (scene.environment === envTex) scene.environment = null;
        envTex.dispose();
      }
    };
  }, [gl, scene]);

  useFrame((_, rawDelta) => {
    const dt = clamp(rawDelta, 0.001, 0.08);
    const now = Date.now();
    const orbit = orbitRef.current;

    if (orbit.autoSpin && !orbit.isDragging) {
      orbit.targetYaw += dt * 0.34;
    }

    const lerpFactor = 1 - Math.exp(-dt * 10);
    orbit.yaw += (orbit.targetYaw - orbit.yaw) * lerpFactor;
    orbit.pitch += (orbit.targetPitch - orbit.pitch) * lerpFactor;
    orbit.dist += (orbit.targetDist - orbit.dist) * lerpFactor;

    const cosP = Math.cos(orbit.pitch);
    const lookCenterY = 0.02;
    camera.position.set(
      Math.sin(orbit.yaw) * cosP * orbit.dist,
      lookCenterY + Math.sin(orbit.pitch) * orbit.dist,
      Math.cos(orbit.yaw) * cosP * orbit.dist
    );
    camera.lookAt(0, lookCenterY, 0);

    const handle = handleRef.current;
    if (handle) {
      stepWeaponMechanicsAnimation(handle.parts, handle.asset, weaponId, mechanicsRef.current, now, dt);
      if (muzzleLightRef.current) {
        const flashOn = now - mechanicsRef.current.shotAt < 75;
        muzzleLightRef.current.intensity = flashOn ? 4.5 : 0;
        if (flashOn && handle.root) {
          const [mx, my, mz] = handle.asset.muzzlePos;
          muzzleLightRef.current.position
            .set(mx, my, mz - 0.06)
            .applyMatrix4(handle.root.matrixWorld);
        }
      }
    }

    if (mechanicsRef.current.isReloading) {
      if (now - mechanicsRef.current.reloadStartedAt >= mechanicsRef.current.reloadDurationMs) {
        mechanicsRef.current.isReloading = false;
      }
    }
  });

  // Offset weapon +Z slightly so long front barrel and rear stock sit evenly centered on stage
  const centerOffsetZ = weaponId === 'rail' ? 0.25 : weaponId === 'scatter' ? 0.14 : 0.11;

  return (
    <>
      <color attach="background" args={['#0B0E14']} />
      <fog attach="fog" args={['#0B0E14', 2.4, 7.5]} />
      <hemisphereLight args={['#94A3B8', '#0F172A', 0.85]} />
      <directionalLight position={[4.5, 6.5, 5]} intensity={2.45} color="#FFF4E4" />
      <directionalLight position={[-5.5, 3.5, -4.5]} intensity={1.7} color="#00E5FF" />
      <directionalLight position={[0, -2.5, 3.5]} intensity={0.65} color="#FF6B00" />
      <pointLight ref={muzzleLightRef} intensity={0} distance={5.5} decay={2} color="#FFAD42" />

      {/* Technical calibration plinth below weapon */}
      <group position={[0, -0.24, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.76, 56]} />
          <meshStandardMaterial color="#111824" metalness={0.62} roughness={0.48} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <ringGeometry args={[0.48, 0.492, 56]} />
          <meshBasicMaterial color="#00E5FF" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <ringGeometry args={[0.71, 0.722, 64]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
      </group>

      <group position={[0, 0.02, centerOffsetZ]}>
        <DetailedWeaponModel ref={handleRef} weaponId={weaponId} showHands={false} />
      </group>
    </>
  );
}

export default function ArmoryCanvas({
  weaponId,
  orbitRef,
  mechanicsRef,
}: {
  weaponId: WeaponId;
  orbitRef: React.MutableRefObject<ArmoryOrbitState>;
  mechanicsRef: React.MutableRefObject<WeaponMechanicsState>;
}) {
  const quality = useGameStore((s) => s.settings.quality);
  const dpr: number | [number, number] =
    quality === 'low' ? 1 : quality === 'high' ? [1, 2] : [1, 1.5];

  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: 40, near: 0.04, far: 30, position: [0.65, 0.25, 0.65] }}
      gl={{ antialias: quality !== 'low', powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <ArmoryStage weaponId={weaponId} orbitRef={orbitRef} mechanicsRef={mechanicsRef} />
    </Canvas>
  );
}
