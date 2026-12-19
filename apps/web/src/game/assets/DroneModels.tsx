import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PLAYER_EYE_HEIGHT, type EnemyClass, type PlayerState } from '@lightwars/shared';
import type { SoloCombatEngine } from '../SoloEngine';
import { getProceduralMaterials } from './Materials';

interface DroneGeometries {
  scoutWing: THREE.ExtrudeGeometry;
  interceptorWing: THREE.ExtrudeGeometry;
  coreSphere: THREE.IcosahedronGeometry;
  coreHex: THREE.CylinderGeometry;
  thrusterCone: THREE.ConeGeometry;
  nacellePod: THREE.CapsuleGeometry;
  sentinelRing: THREE.TorusGeometry;
  sentinelHorn: THREE.ConeGeometry;
  bossRingOuter: THREE.TorusGeometry;
  bossRingInner: THREE.TorusGeometry;
  bossPylon: THREE.OctahedronGeometry;
  shieldDome: THREE.IcosahedronGeometry;
  operatorTorso: THREE.CylinderGeometry;
  operatorChestplate: THREE.CylinderGeometry;
  operatorHelmet: THREE.OctahedronGeometry;
  operatorVisorArc: THREE.TorusGeometry;
}

let cachedDroneGeoms: DroneGeometries | null = null;

function createSweptWingGeometry(span: number, sweep: number, chord: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, chord * 0.5);
  shape.lineTo(span, -sweep);
  shape.lineTo(span * 0.88, -sweep - chord * 0.45);
  shape.lineTo(0, -chord * 0.35);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geom.rotateX(Math.PI / 2);
  return geom;
}

export function getDroneGeometries(): DroneGeometries {
  if (cachedDroneGeoms) return cachedDroneGeoms;

  const thrusterCone = new THREE.ConeGeometry(0.11, 0.36, 8);
  thrusterCone.rotateX(-Math.PI / 2);

  const sentinelHorn = new THREE.ConeGeometry(0.1, 0.48, 6);
  sentinelHorn.rotateX(-Math.PI / 2);

  const nacellePod = new THREE.CapsuleGeometry(0.12, 0.38, 4, 8);
  nacellePod.rotateX(Math.PI / 2);

  const operatorVisorArc = new THREE.TorusGeometry(0.18, 0.045, 6, 12, Math.PI);
  operatorVisorArc.rotateX(Math.PI / 2);

  cachedDroneGeoms = {
    scoutWing: createSweptWingGeometry(0.82, 0.25, 0.34),
    interceptorWing: createSweptWingGeometry(0.95, 0.58, 0.28),
    coreSphere: new THREE.IcosahedronGeometry(0.32, 1),
    coreHex: new THREE.CylinderGeometry(0.45, 0.38, 0.34, 6),
    thrusterCone,
    nacellePod,
    sentinelRing: new THREE.TorusGeometry(0.78, 0.065, 8, 24),
    sentinelHorn,
    bossRingOuter: new THREE.TorusGeometry(1.75, 0.11, 8, 32),
    bossRingInner: new THREE.TorusGeometry(1.22, 0.08, 8, 28),
    bossPylon: new THREE.OctahedronGeometry(0.28, 0),
    shieldDome: new THREE.IcosahedronGeometry(1.05, 1),
    operatorTorso: new THREE.CylinderGeometry(0.28, 0.2, 0.95, 8),
    operatorChestplate: new THREE.CylinderGeometry(0.34, 0.27, 0.48, 6),
    operatorHelmet: new THREE.OctahedronGeometry(0.22, 1),
    operatorVisorArc,
  };

  return cachedDroneGeoms;
}

export function disposeDroneGeometries(): void {
  if (!cachedDroneGeoms) return;
  Object.values(cachedDroneGeoms).forEach((g) => g.dispose());
  cachedDroneGeoms = null;
}

export function SoloDroneActor({
  droneId,
  enemyClass,
  engineRef,
}: {
  droneId: string;
  enemyClass: EnemyClass;
  engineRef: React.MutableRefObject<SoloCombatEngine | null>;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const eyeRef = useRef<THREE.Mesh>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const pylonOrbitRef = useRef<THREE.Group>(null);
  const shieldRef = useRef<THREE.Mesh>(null);

  const geoms = useMemo(() => getDroneGeometries(), []);
  const mats = useMemo(() => getProceduralMaterials(), []);
  const baseEyeMat = enemyClass === 'sentinel' ? mats.glowAmber : mats.glowRed;

  useFrame((_, delta) => {
    const drone = engineRef.current?.drones.find((d) => d.id === droneId);
    if (!drone || !rootRef.current) return;

    rootRef.current.position.set(drone.position.x, drone.position.y, drone.position.z);
    rootRef.current.lookAt(0, PLAYER_EYE_HEIGHT, 0);
    if (enemyClass === 'interceptor') {
      rootRef.current.rotateZ(Math.sin(Date.now() * 0.005 + drone.orbitAngle) * 0.32);
    }

    if (eyeRef.current) {
      eyeRef.current.material = Date.now() < drone.hitFlashUntil ? mats.glowWhite : baseEyeMat;
    }
    if (shieldRef.current) {
      shieldRef.current.visible = drone.shield > 0;
      shieldRef.current.rotation.y += delta * 0.8;
    }
    if (ringARef.current) {
      ringARef.current.rotation.z += delta * 2.1;
      ringARef.current.rotation.x += delta * 0.7;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.y -= delta * 1.8;
      ringBRef.current.rotation.z -= delta * 1.1;
    }
    if (pylonOrbitRef.current) {
      pylonOrbitRef.current.rotation.y += delta * 1.6;
    }
  });

  if (enemyClass === 'boss') {
    return (
      <group ref={rootRef}>
        <mesh geometry={geoms.coreHex} scale={[1.8, 1.8, 1.8]} material={mats.hullCrimsonArmor} />
        <mesh ref={eyeRef} geometry={geoms.coreSphere} scale={[1.65, 1.65, 1.65]} material={baseEyeMat} />
        <mesh ref={ringARef} geometry={geoms.bossRingOuter} material={mats.hullTitanium} />
        <mesh
          ref={ringBRef}
          geometry={geoms.bossRingInner}
          rotation={[Math.PI / 3, 0, 0]}
          material={mats.hullCarbon}
        />
        <group ref={pylonOrbitRef}>
          {[0, 1, 2, 3].map((i) => {
            const a = (i * Math.PI) / 2;
            return (
              <group key={i} position={[Math.cos(a) * 1.95, 0, Math.sin(a) * 1.95]}>
                <mesh geometry={geoms.bossPylon} material={mats.hullTitanium} />
                <mesh position={[0, 0.34, 0]} scale={[0.4, 0.4, 0.4]} material={mats.glowRed} geometry={geoms.coreSphere} />
              </group>
            );
          })}
        </group>
        <mesh
          ref={shieldRef}
          scale={[2.15, 2.15, 2.15]}
          geometry={geoms.shieldDome}
          material={mats.shieldHexRed}
        />
      </group>
    );
  }

  if (enemyClass === 'sentinel') {
    return (
      <group ref={rootRef}>
        <mesh geometry={geoms.coreHex} material={mats.hullTitanium} />
        <mesh ref={eyeRef} position={[0, 0, 0.34]} scale={[0.68, 0.68, 0.68]} geometry={geoms.coreSphere} material={baseEyeMat} />
        <mesh ref={ringARef} geometry={geoms.sentinelRing} material={mats.hullCarbon} />
        <mesh position={[-0.45, 0, 0.25]} geometry={geoms.sentinelHorn} material={mats.hullTitanium} />
        <mesh position={[0.45, 0, 0.25]} geometry={geoms.sentinelHorn} material={mats.hullTitanium} />
        <mesh ref={shieldRef} geometry={geoms.shieldDome} material={mats.shieldHex} />
      </group>
    );
  }

  if (enemyClass === 'interceptor') {
    return (
      <group ref={rootRef}>
        <mesh geometry={geoms.nacellePod} scale={[1.3, 0.9, 1.5]} material={mats.hullCrimsonArmor} />
        <mesh ref={eyeRef} position={[0, 0, 0.42]} scale={[0.52, 0.52, 0.52]} geometry={geoms.coreSphere} material={baseEyeMat} />
        <mesh geometry={geoms.interceptorWing} material={mats.hullTitanium} />
        <mesh scale={[-1, 1, 1]} geometry={geoms.interceptorWing} material={mats.hullTitanium} />
        <mesh position={[-0.36, -0.08, -0.25]} geometry={geoms.thrusterCone} material={mats.glowRed} />
        <mesh position={[0.36, -0.08, -0.25]} geometry={geoms.thrusterCone} material={mats.glowRed} />
        <mesh ref={shieldRef} scale={[0.92, 0.92, 0.92]} geometry={geoms.shieldDome} material={mats.shieldHexRed} />
      </group>
    );
  }

  return (
    <group ref={rootRef}>
      <mesh geometry={geoms.coreHex} scale={[0.72, 0.72, 0.72]} material={mats.hullCarbon} />
      <mesh ref={eyeRef} position={[0, 0, 0.24]} scale={[0.58, 0.58, 0.58]} geometry={geoms.coreSphere} material={baseEyeMat} />
      <mesh geometry={geoms.scoutWing} material={mats.hullTitanium} />
      <mesh scale={[-1, 1, 1]} geometry={geoms.scoutWing} material={mats.hullTitanium} />
      <mesh position={[-0.56, 0, -0.15]} geometry={geoms.nacellePod} material={mats.hullCarbon} />
      <mesh position={[0.56, 0, -0.15]} geometry={geoms.nacellePod} material={mats.hullCarbon} />
      <mesh position={[-0.56, 0, -0.45]} scale={[0.75, 0.75, 0.75]} geometry={geoms.thrusterCone} material={mats.glowCyan} />
      <mesh position={[0.56, 0, -0.45]} scale={[0.75, 0.75, 0.75]} geometry={geoms.thrusterCone} material={mats.glowCyan} />
    </group>
  );
}

export function MultiplayerOpponentModel({ player }: { player: PlayerState }) {
  const groupRef = useRef<THREE.Group>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const geoms = useMemo(() => getDroneGeometries(), []);
  const mats = useMemo(() => getProceduralMaterials(), []);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.position.set(player.position.x, player.position.y, player.position.z);
      groupRef.current.rotation.set(0, player.yaw, 0);
    }
    if (shieldRef.current) {
      shieldRef.current.rotation.y += delta * 0.9;
    }
  });

  if (!player.alive) return null;

  const teamMat =
    player.team === 'cyan'
      ? mats.teamCyan
      : player.team === 'crimson'
        ? mats.teamCrimson
        : mats.teamNeutral;
  const glowMat = player.team === 'crimson' ? mats.glowRed : mats.glowCyan;

  return (
    <group ref={groupRef}>
      <mesh position={[0, 0.85, 0]} geometry={geoms.operatorTorso} material={mats.hullCarbon} />
      <mesh position={[0, 1.12, 0]} geometry={geoms.operatorChestplate} material={teamMat} />
      <mesh position={[0, 1.62, 0]} geometry={geoms.operatorHelmet} material={mats.hullTitanium} />
      <mesh position={[0, 1.64, -0.08]} geometry={geoms.operatorVisorArc} material={glowMat} />
      <mesh position={[0.28, 1.18, -0.35]} geometry={geoms.nacellePod} material={mats.hullTitanium} />
      {player.shield > 0 && (
        <mesh
          ref={shieldRef}
          position={[0, 1.1, 0]}
          scale={[0.85, 1.2, 0.85]}
          geometry={geoms.shieldDome}
          material={player.team === 'crimson' ? mats.shieldHexRed : mats.shieldHex}
        />
      )}
    </group>
  );
}
