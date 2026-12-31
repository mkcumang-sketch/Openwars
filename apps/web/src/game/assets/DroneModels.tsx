import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PLAYER_EYE_HEIGHT, type PlayerState } from '@lightwars/shared';
import type { SoloCombatEngine, SoloDroneVariant } from '../SoloEngine';
import { getProceduralMaterials } from './Materials';

function createStencilTexture(numberText: string, stripeColor: string, bgColor: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, size, size);

  // Cream tactical stripe
  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 26, size, 24);
  ctx.fillRect(0, 206, size, 12);

  // Subtle grime & panel seam lines
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  // Bold military stencil number
  ctx.fillStyle = '#E8DFCF';
  ctx.font = 'bold 118px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numberText, size / 2, size / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface DroneGeometries {
  scoutWing: THREE.ExtrudeGeometry;
  interceptorWing: THREE.ExtrudeGeometry;
  coreSphere: THREE.IcosahedronGeometry;
  coreHex: THREE.CylinderGeometry;
  scoutHull: THREE.BoxGeometry;
  ductRing: THREE.TorusGeometry;
  rotorBlade: THREE.BoxGeometry;
  antennaMast: THREE.CylinderGeometry;
  turretBarrel: THREE.CylinderGeometry;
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
let cachedScoutMat: THREE.MeshStandardMaterial | null = null;
let cachedScoutTex: THREE.CanvasTexture | null = null;
let cachedBossMat: THREE.MeshStandardMaterial | null = null;
let cachedBossTex: THREE.CanvasTexture | null = null;

function getDroneStencilMaterials(): {
  scoutMat: THREE.MeshStandardMaterial;
  bossMat: THREE.MeshStandardMaterial;
} {
  if (!cachedScoutMat) {
    cachedScoutTex = createStencilTexture('96', '#F2E7CC', '#606B53');
    cachedScoutMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: cachedScoutTex ?? undefined,
      metalness: 0.56,
      roughness: 0.36,
    });
  }
  if (!cachedBossMat) {
    cachedBossTex = createStencilTexture('01', '#C83B2B', '#3E4650');
    cachedBossMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: cachedBossTex ?? undefined,
      metalness: 0.84,
      roughness: 0.24,
    });
  }
  return { scoutMat: cachedScoutMat, bossMat: cachedBossMat };
}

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

  const turretBarrel = new THREE.CylinderGeometry(0.025, 0.025, 0.46, 8);
  turretBarrel.rotateX(Math.PI / 2);

  const operatorVisorArc = new THREE.TorusGeometry(0.18, 0.045, 6, 12, Math.PI);
  operatorVisorArc.rotateX(Math.PI / 2);

  cachedDroneGeoms = {
    scoutWing: createSweptWingGeometry(0.82, 0.25, 0.34),
    interceptorWing: createSweptWingGeometry(0.95, 0.58, 0.28),
    coreSphere: new THREE.IcosahedronGeometry(0.32, 1),
    coreHex: new THREE.CylinderGeometry(0.45, 0.38, 0.34, 6),
    scoutHull: new THREE.BoxGeometry(0.68, 0.42, 0.62),
    ductRing: new THREE.TorusGeometry(0.34, 0.065, 8, 20),
    rotorBlade: new THREE.BoxGeometry(0.56, 0.018, 0.085),
    antennaMast: new THREE.CylinderGeometry(0.012, 0.02, 0.58, 8),
    turretBarrel,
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
  if (cachedDroneGeoms) {
    Object.values(cachedDroneGeoms).forEach((g) => g.dispose());
    cachedDroneGeoms = null;
  }
  cachedScoutMat?.dispose();
  cachedScoutTex?.dispose();
  cachedBossMat?.dispose();
  cachedBossTex?.dispose();
  cachedScoutMat = null;
  cachedScoutTex = null;
  cachedBossMat = null;
  cachedBossTex = null;
}

export function SoloDroneActor({
  droneId,
  enemyClass,
  engineRef,
}: {
  droneId: string;
  enemyClass: SoloDroneVariant;
  engineRef: React.MutableRefObject<SoloCombatEngine | null>;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const eyeRef = useRef<THREE.Mesh>(null);
  const laserRef = useRef<THREE.Mesh>(null);
  const rotorLRef = useRef<THREE.Group>(null);
  const rotorRRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const pylonOrbitRef = useRef<THREE.Group>(null);
  const shieldRef = useRef<THREE.Mesh>(null);

  const geoms = useMemo(() => getDroneGeometries(), []);
  const mats = useMemo(() => getProceduralMaterials(), []);

  const { scoutMat: oliveHullMat, bossMat: bossSphereMat } = useMemo(
    () => getDroneStencilMaterials(),
    []
  );

  const baseEyeMat = enemyClass === 'sentinel' ? mats.glowAmber : mats.glowRed;

  useFrame((_, delta) => {
    const drone = engineRef.current?.drones.find((d) => d.id === droneId);
    if (!drone || !rootRef.current) return;

    rootRef.current.position.set(drone.position.x, drone.position.y, drone.position.z);
    rootRef.current.lookAt(0, PLAYER_EYE_HEIGHT, 0);
    if (enemyClass === 'interceptor') {
      rootRef.current.rotateZ(Math.sin(Date.now() * 0.005 + drone.orbitAngle) * 0.28);
    }

    if (rotorLRef.current) rotorLRef.current.rotation.y += delta * 28;
    if (rotorRRef.current) rotorRRef.current.rotation.y -= delta * 28;

    if (eyeRef.current) {
      eyeRef.current.material = Date.now() < drone.hitFlashUntil ? mats.glowWhite : baseEyeMat;
    }
    if (laserRef.current) {
      const charging = Boolean(drone.telegraphUntil && drone.telegraphUntil > Date.now());
      laserRef.current.visible = charging;
      if (charging) {
        const dist = Math.hypot(
          drone.position.x - (engineRef.current?.playerPos.x ?? 0),
          drone.position.y - PLAYER_EYE_HEIGHT,
          drone.position.z - (engineRef.current?.playerPos.z ?? 0)
        );
        laserRef.current.scale.set(1, 1, Math.max(1, dist));
        laserRef.current.position.set(0, 0, Math.max(1, dist) * 0.5);
      }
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

  // BOSS SPHERE DRONE ("01"): Weathered dark steel sphere + external roll-cage + crimson eye + dual quad-barrel pods
  if (enemyClass === 'boss') {
    return (
      <group ref={rootRef}>
        <mesh geometry={geoms.coreSphere} scale={[3.2, 3.2, 3.2]} material={bossSphereMat} />
        <mesh ref={eyeRef} position={[0, 0.04, 0.92]} geometry={geoms.coreSphere} scale={[0.92, 0.92, 0.45]} material={mats.glowRed} />
        <mesh ref={ringARef} geometry={geoms.bossRingOuter} material={mats.hullTitanium} />
        <mesh
          ref={ringBRef}
          geometry={geoms.bossRingInner}
          rotation={[Math.PI / 3, 0, 0]}
          material={mats.hullCarbon}
        />
        {/* Dual flank gatling gun pods */}
        {[-1.35, 1.35].map((gx) => (
          <group key={gx} position={[gx, -0.25, 0.2]}>
            <mesh geometry={geoms.nacellePod} material={mats.hullTitanium} />
            <mesh position={[-0.05, 0.04, 0.36]} geometry={geoms.turretBarrel} material={mats.weaponSteel} />
            <mesh position={[0.05, -0.04, 0.36]} geometry={geoms.turretBarrel} material={mats.weaponSteel} />
          </group>
        ))}
        <group ref={pylonOrbitRef}>
          {[0, 1, 2, 3].map((i) => {
            const a = (i * Math.PI) / 2;
            return (
              <group key={i} position={[Math.cos(a) * 1.95, 0, Math.sin(a) * 1.95]}>
                <mesh geometry={geoms.bossPylon} material={mats.hullTitanium} />
                <mesh position={[0, 0.34, 0]} scale={[0.35, 0.35, 0.35]} material={mats.glowRed} geometry={geoms.coreSphere} />
              </group>
            );
          })}
        </group>
        <mesh
          ref={shieldRef}
          scale={[2.05, 2.05, 2.05]}
          geometry={geoms.shieldDome}
          material={mats.shieldHexRed}
        />
      </group>
    );
  }

  // HEAVY ATTACK DRONE (sentinel): Angular matte-slate chassis + shrouded rotors + tri-lens optic + under-slung minigun
  if (enemyClass === 'sentinel') {
    return (
      <group ref={rootRef}>
        <mesh geometry={geoms.coreHex} scale={[1.25, 0.9, 1.25]} material={mats.hullTitanium} />
        <mesh ref={eyeRef} position={[0, 0.04, 0.44]} scale={[0.56, 0.56, 0.36]} geometry={geoms.coreSphere} material={mats.glowEmerald} />
        <mesh position={[-0.18, 0.04, 0.42]} scale={[0.22, 0.22, 0.22]} geometry={geoms.coreSphere} material={mats.glowCyan} />
        <mesh position={[0.18, 0.04, 0.42]} scale={[0.22, 0.22, 0.22]} geometry={geoms.coreSphere} material={mats.glowCyan} />
        <mesh ref={ringARef} geometry={geoms.sentinelRing} material={mats.hullCarbon} />
        <mesh position={[0, -0.34, 0.26]} geometry={geoms.turretBarrel} material={mats.weaponSteel} />
        <mesh position={[-0.06, -0.38, 0.26]} geometry={geoms.turretBarrel} material={mats.weaponGunmetal} />
        <mesh position={[0.06, -0.38, 0.26]} geometry={geoms.turretBarrel} material={mats.weaponGunmetal} />
        {/* Side shrouded thrusters */}
        {[-0.78, 0.78].map((sx) => (
          <group key={sx} position={[sx, 0.08, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} geometry={geoms.ductRing} material={mats.hullTitanium} />
            <mesh scale={[0.75, 0.75, 0.2]} geometry={geoms.coreSphere} material={mats.glowCyan} />
          </group>
        ))}
        <mesh ref={shieldRef} geometry={geoms.shieldDome} material={mats.shieldHex} />
      </group>
    );
  }

  // INTERCEPTOR DRONE: Sleek angular hunter with glowing red eye + twin wing nacelles
  if (enemyClass === 'interceptor') {
    return (
      <group ref={rootRef}>
        <mesh geometry={geoms.nacellePod} scale={[1.3, 0.9, 1.5]} material={mats.hullCrimsonArmor} />
        <mesh ref={eyeRef} position={[0, 0, 0.42]} scale={[0.52, 0.52, 0.45]} geometry={geoms.coreSphere} material={baseEyeMat} />
        <mesh geometry={geoms.interceptorWing} material={mats.hullTitanium} />
        <mesh scale={[-1, 1, 1]} geometry={geoms.interceptorWing} material={mats.hullTitanium} />
        <mesh position={[-0.36, -0.08, -0.25]} geometry={geoms.thrusterCone} material={mats.glowRed} />
        <mesh position={[0.36, -0.08, -0.25]} geometry={geoms.thrusterCone} material={mats.glowRed} />
        <mesh ref={shieldRef} scale={[0.92, 0.92, 0.92]} geometry={geoms.shieldDome} material={mats.shieldHexRed} />
      </group>
    );
  }

  // KAMIKAZE DRONE: Compact crimson-lit spiked diver charging straight at player
  if (enemyClass === 'kamikaze') {
    return (
      <group ref={rootRef}>
        <mesh geometry={geoms.coreSphere} scale={[0.92, 0.72, 1.28]} material={mats.hullCrimsonArmor} />
        <mesh ref={eyeRef} position={[0, 0, 0.38]} scale={[0.48, 0.48, 0.35]} geometry={geoms.coreSphere} material={mats.glowRed} />
        <mesh position={[-0.36, 0, -0.08]} rotation={[0, 0, 0.6]} geometry={geoms.sentinelHorn} material={mats.hullTitanium} />
        <mesh position={[0.36, 0, -0.08]} rotation={[0, 0, -0.6]} geometry={geoms.sentinelHorn} material={mats.hullTitanium} />
        <mesh position={[0, 0.28, -0.25]} geometry={geoms.thrusterCone} material={mats.glowOrange} />
      </group>
    );
  }

  // SNIPER DRONE: High-altitude corner hoverer with visible 1.2s red laser telegraph beam
  if (enemyClass === 'sniper') {
    return (
      <group ref={rootRef}>
        <mesh geometry={geoms.coreHex} scale={[0.85, 0.55, 1.3]} material={mats.hullCarbon} />
        <mesh position={[0, -0.1, 0.5]} geometry={geoms.turretBarrel} scale={[1.2, 1.2, 1.75]} material={mats.weaponSteel} />
        <mesh ref={eyeRef} position={[0, 0.08, 0.42]} scale={[0.42, 0.42, 0.3]} geometry={geoms.coreSphere} material={mats.glowAmber} />
        <mesh position={[-0.55, 0, -0.1]} geometry={geoms.scoutWing} scale={[0.7, 1, 0.7]} material={mats.hullTitanium} />
        <mesh position={[0.55, 0, -0.1]} geometry={geoms.scoutWing} scale={[-0.7, 1, 0.7]} material={mats.hullTitanium} />
        <mesh ref={laserRef} visible={false} position={[0, 0, 4]}>
          <boxGeometry args={[0.025, 0.025, 1]} />
          <meshBasicMaterial color="#FF2A2A" transparent opacity={0.82} />
        </mesh>
      </group>
    );
  }

  // SWARM DRONE: Small agile pack flanker
  if (enemyClass === 'swarm') {
    return (
      <group ref={rootRef} scale={[0.72, 0.72, 0.72]}>
        <mesh geometry={geoms.coreSphere} scale={[0.88, 0.62, 0.88]} material={mats.hullTitanium} />
        <mesh ref={eyeRef} position={[0, 0, 0.28]} scale={[0.38, 0.38, 0.28]} geometry={geoms.coreSphere} material={mats.glowRed} />
        <mesh position={[-0.45, 0, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={geoms.ductRing} scale={[0.62, 0.62, 0.62]} material={mats.hullCarbon} />
        <mesh position={[0.45, 0, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={geoms.ductRing} scale={[0.62, 0.62, 0.62]} material={mats.hullCarbon} />
      </group>
    );
  }

  // SCOUT DRONE "96" (Vertical Slice Hero Enemy):
  // Weathered olive/gunmetal chassis, stencil "96", twin ducted spinning rotors,
  // concentric red weakpoint eye, tall rear red-tipped antenna, under-slung twin-barrel turret
  return (
    <group ref={rootRef} scale={[1.22, 1.22, 1.22]}>
      {/* Armored Weathered Olive/Gunmetal Fuselage with Stencil "96" */}
      <mesh geometry={geoms.scoutHull} material={oliveHullMat} />
      {/* Top gunmetal cowling with crisp metallic edge rim */}
      <mesh position={[0, 0.23, -0.02]}>
        <boxGeometry args={[0.54, 0.08, 0.54]} />
        <meshStandardMaterial color="#4B5460" metalness={0.8} roughness={0.28} />
      </mesh>
      {/* Concentric Red Optical Weakpoint Eye (vivid emissive front target) */}
      <mesh position={[0, 0.02, 0.32]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.175, 0.032, 8, 20]} />
        <meshStandardMaterial color="#38404A" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh ref={eyeRef} position={[0, 0.02, 0.335]} scale={[0.5, 0.5, 0.32]} geometry={geoms.coreSphere} material={mats.glowRed} />
      {/* Bright Amber Side Navigation LEDs */}
      <mesh position={[-0.36, 0.08, 0.14]} scale={[0.16, 0.16, 0.16]} geometry={geoms.coreSphere} material={mats.glowOrange} />
      <mesh position={[0.36, 0.08, 0.14]} scale={[0.16, 0.16, 0.16]} geometry={geoms.coreSphere} material={mats.glowOrange} />
      {/* Tall rear red-tipped antenna */}
      <mesh position={[0.2, 0.45, -0.22]} geometry={geoms.antennaMast} material={mats.weaponSteel} />
      <mesh position={[0.2, 0.75, -0.22]} scale={[0.18, 0.18, 0.18]} geometry={geoms.coreSphere} material={mats.glowRed} />
      {/* Twin Articulated Rotor Arms & Ducted Spinning Rotors */}
      <group position={[-0.68, 0.06, -0.02]}>
        <mesh position={[0.22, 0, 0]}>
          <boxGeometry args={[0.34, 0.09, 0.14]} />
          <meshStandardMaterial color="#4B5460" metalness={0.78} roughness={0.32} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} geometry={geoms.ductRing} material={mats.hullTitanium} />
        <group ref={rotorLRef}>
          <mesh geometry={geoms.rotorBlade} material={mats.weaponSteel} />
          <mesh rotation={[0, Math.PI / 2, 0]} geometry={geoms.rotorBlade} material={mats.weaponSteel} />
        </group>
      </group>
      <group position={[0.68, 0.06, -0.02]}>
        <mesh position={[-0.22, 0, 0]}>
          <boxGeometry args={[0.34, 0.09, 0.14]} />
          <meshStandardMaterial color="#4B5460" metalness={0.78} roughness={0.32} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} geometry={geoms.ductRing} material={mats.hullTitanium} />
        <group ref={rotorRRef}>
          <mesh geometry={geoms.rotorBlade} material={mats.weaponSteel} />
          <mesh rotation={[0, Math.PI / 2, 0]} geometry={geoms.rotorBlade} material={mats.weaponSteel} />
        </group>
      </group>
      {/* Under-slung twin-barrel rotary gun turret */}
      <group position={[0, -0.28, 0.08]}>
        <mesh>
          <boxGeometry args={[0.22, 0.14, 0.24]} />
          <meshStandardMaterial color="#38404A" metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh position={[-0.048, -0.02, 0.22]} geometry={geoms.turretBarrel} material={mats.weaponSteel} />
        <mesh position={[0.048, -0.02, 0.22]} geometry={geoms.turretBarrel} material={mats.weaponSteel} />
      </group>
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
