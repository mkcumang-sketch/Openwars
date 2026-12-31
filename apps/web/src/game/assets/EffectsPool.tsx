import React, { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ShotVisualEvent, WeaponId } from '@lightwars/shared';
import type { SoloEnemyBolt } from '../SoloEngine';
import { getProceduralMaterials } from './Materials';

const MAX_INSTANCED_BOLTS = 52;
const MAX_INSTANCED_ENEMY_BOLTS = 48;
const MAX_INSTANCED_SPARKS = 96;
const MAX_EJECT_CASINGS = 32;
const MAX_SMOKE_PUFFS = 24;
const MAX_SHOCKWAVES = 10;

interface BoltSlot {
  active: boolean;
  start: THREE.Vector3;
  end: THREE.Vector3;
  dir: THREE.Vector3;
  quaternion: THREE.Quaternion;
  totalDist: number;
  tracerLength: number;
  speed: number;
  thickness: number;
  color: THREE.Color;
  startedAt: number;
  expiresAt: number;
}

interface SparkSlot {
  active: boolean;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  scale: number;
  color: THREE.Color;
  expiresAt: number;
}

interface CasingSlot {
  active: boolean;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  rot: THREE.Euler;
  color: THREE.Color;
  expiresAt: number;
}

interface SmokeSlot {
  active: boolean;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  startedAt: number;
  durationMs: number;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  active: boolean;
  startedAt: number;
  durationMs: number;
}

export interface EffectsPoolHandle {
  spawnShot: (shot: ShotVisualEvent, localPlayerId?: string) => void;
  spawnExplosion: (pos: { x: number; y: number; z: number }, colorHex?: string, scale?: number) => void;
  spawnShellEject: (
    origin: THREE.Vector3,
    right: THREE.Vector3,
    up: THREE.Vector3,
    weaponId: WeaponId
  ) => void;
  syncEnemyBolts: (bolts: SoloEnemyBolt[]) => void;
}

function weaponColor(weaponId: WeaponId): THREE.Color {
  // Bright emissive tactical tracer palette (cyan friendly + warm amber heavy/shotgun)
  if (weaponId === 'rail') return new THREE.Color('#38BDF8');
  if (weaponId === 'scatter') return new THREE.Color('#FFB04A');
  if (weaponId === 'blaster') return new THREE.Color('#00E5FF');
  if (weaponId === 'cannon') return new THREE.Color('#FF6B00');
  return new THREE.Color('#00E5FF');
}

export const EffectsPool = React.forwardRef<
  EffectsPoolHandle,
  { quality: 'low' | 'medium' | 'high' }
>(function EffectsPool({ quality }, ref) {
  const boltMeshRef = useRef<THREE.InstancedMesh>(null);
  const enemyBoltMeshRef = useRef<THREE.InstancedMesh>(null);
  const sparkMeshRef = useRef<THREE.InstancedMesh>(null);
  const casingMeshRef = useRef<THREE.InstancedMesh>(null);
  const smokeMeshRef = useRef<THREE.InstancedMesh>(null);
  const shockwaveGroupRef = useRef<THREE.Group>(null);
  const mats = useMemo(() => getProceduralMaterials(), []);

  // Crisp glowing emissive tracer needle
  const boltGeom = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.011, 0.004, 1, 6);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
  const enemyBoltGeom = useMemo(() => new THREE.OctahedronGeometry(0.17, 0), []);
  const sparkGeom = useMemo(() => new THREE.OctahedronGeometry(0.08, 0), []);
  const casingGeom = useMemo(() => new THREE.CylinderGeometry(0.014, 0.014, 0.055, 6), []);
  const smokeGeom = useMemo(() => new THREE.IcosahedronGeometry(0.06, 0), []);
  const shockGeom = useMemo(() => new THREE.TorusGeometry(0.55, 0.045, 6, 20), []);

  const smokeMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#A1A1AA',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    []
  );

  const instancedMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const bolts = useRef<BoltSlot[]>(
    Array.from({ length: MAX_INSTANCED_BOLTS }, () => ({
      active: false,
      start: new THREE.Vector3(),
      end: new THREE.Vector3(),
      dir: new THREE.Vector3(0, 0, -1),
      quaternion: new THREE.Quaternion(),
      totalDist: 1,
      tracerLength: 1.8,
      speed: 120,
      thickness: 1,
      color: new THREE.Color('#FFF3D1'),
      startedAt: 0,
      expiresAt: 0,
    }))
  );
  const sparks = useRef<SparkSlot[]>(
    Array.from({ length: MAX_INSTANCED_SPARKS }, () => ({
      active: false,
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      scale: 1,
      color: new THREE.Color('#00E5FF'),
      expiresAt: 0,
    }))
  );
  const casings = useRef<CasingSlot[]>(
    Array.from({ length: MAX_EJECT_CASINGS }, () => ({
      active: false,
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      rot: new THREE.Euler(),
      color: new THREE.Color('#FFFFFF'),
      expiresAt: 0,
    }))
  );

  const smokes = useRef<SmokeSlot[]>(
    Array.from({ length: MAX_SMOKE_PUFFS }, () => ({
      active: false,
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      startedAt: 0,
      durationMs: 420,
    }))
  );

  const enemyBoltsRef = useRef<SoloEnemyBolt[]>([]);
  const shockwaves = useRef<ShockwaveSlot[]>([]);
  const cursor = useRef({ bolt: 0, spark: 0, wave: 0, casing: 0, smoke: 0 });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const zAxis = useMemo(() => new THREE.Vector3(0, 0, 1), []);

  useEffect(() => {
    const group = shockwaveGroupRef.current;
    if (!group) return;
    const list: ShockwaveSlot[] = [];
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mesh = new THREE.Mesh(shockGeom, mats.shockwaveRing);
      mesh.visible = false;
      group.add(mesh);
      list.push({ mesh, active: false, startedAt: 0, durationMs: 360 });
    }
    shockwaves.current = list;

    return () => {
      for (const s of list) group.remove(s.mesh);
      boltGeom.dispose();
      enemyBoltGeom.dispose();
      sparkGeom.dispose();
      casingGeom.dispose();
      smokeGeom.dispose();
      shockGeom.dispose();
      smokeMat.dispose();
      instancedMat.dispose();
    };
  }, [boltGeom, enemyBoltGeom, sparkGeom, casingGeom, smokeGeom, shockGeom, smokeMat, instancedMat, mats]);

  const pushSparks = (origin: THREE.Vector3, count: number, color: THREE.Color, speed = 8) => {
    for (let i = 0; i < count; i++) {
      const slot = sparks.current[cursor.current.spark];
      cursor.current.spark = (cursor.current.spark + 1) % MAX_INSTANCED_SPARKS;
      slot.active = true;
      slot.position.copy(origin);
      slot.velocity.set(
        (Math.random() - 0.5) * speed,
        (Math.random() - 0.15) * speed,
        (Math.random() - 0.5) * speed
      );
      slot.scale = 0.7 + Math.random() * 0.9;
      slot.color.copy(color);
      slot.expiresAt = Date.now() + 260 + Math.random() * 140;
    }
  };

  useImperativeHandle(ref, () => ({
    spawnShot: (shot, localPlayerId) => {
      const start = new THREE.Vector3(shot.origin.x, shot.origin.y, shot.origin.z);
      if (shot.shooterId === 'local' || shot.shooterId === localPlayerId) {
        start.y -= 0.15;
      }
      const end = new THREE.Vector3(shot.endPoint.x, shot.endPoint.y, shot.endPoint.z);
      const deltaVec = end.clone().sub(start);
      const len = Math.max(0.5, deltaVec.length());
      const dirVec = deltaVec.normalize();

      const slot = bolts.current[cursor.current.bolt];
      cursor.current.bolt = (cursor.current.bolt + 1) % MAX_INSTANCED_BOLTS;
      const nowMs = Date.now();
      const speed =
        shot.weaponId === 'rail' ? 175 : shot.weaponId === 'scatter' ? 95 : shot.weaponId === 'blaster' ? 115 : 135;
      const travelMs = Math.max(38, Math.min(180, (len / speed) * 1000));

      slot.active = true;
      slot.start.copy(start);
      slot.end.copy(end);
      slot.dir.copy(dirVec);
      slot.quaternion.setFromUnitVectors(zAxis, dirVec);
      slot.totalDist = len;
      slot.tracerLength = Math.min(
        len * 0.65,
        shot.weaponId === 'rail' ? 4.8 : shot.weaponId === 'scatter' ? 1.45 : 2.6
      );
      slot.speed = speed;
      slot.thickness = shot.weaponId === 'rail' ? 1.7 : shot.weaponId === 'cannon' ? 1.85 : 1.3;
      slot.color.copy(weaponColor(shot.weaponId));
      slot.startedAt = nowMs;
      slot.expiresAt = nowMs + travelMs;

      if (shot.hit) {
        const count = quality === 'low' ? 4 : quality === 'medium' ? 8 : 12;
        pushSparks(end, count, new THREE.Color('#FF6B00'), 8.2);
      } else if (shot.surface === 'wall' || shot.surface === 'ground') {
        const count = quality === 'low' ? 3 : quality === 'medium' ? 6 : 9;
        const surfColor = new THREE.Color(shot.surface === 'wall' ? '#FFD166' : '#00E5FF');
        pushSparks(end, count, surfColor, 5.4);
        // Dust puff on concrete/ground impact
        if (quality !== 'low') {
          const dust = smokes.current[cursor.current.smoke];
          cursor.current.smoke = (cursor.current.smoke + 1) % MAX_SMOKE_PUFFS;
          dust.active = true;
          dust.position.copy(end);
          dust.velocity.set((Math.random() - 0.5) * 0.6, 0.75 + Math.random() * 0.4, (Math.random() - 0.5) * 0.6);
          dust.startedAt = nowMs;
          dust.durationMs = 420;
        }
      }

      if (quality !== 'low') {
        const smoke = smokes.current[cursor.current.smoke];
        cursor.current.smoke = (cursor.current.smoke + 1) % MAX_SMOKE_PUFFS;
        smoke.active = true;
        smoke.position.copy(start).addScaledVector(dirVec, 0.45);
        smoke.velocity.set(
          (Math.random() - 0.5) * 0.25,
          0.45 + Math.random() * 0.25,
          (Math.random() - 0.5) * 0.25
        );
        smoke.startedAt = Date.now();
        smoke.durationMs = 360 + Math.random() * 140;
      }
    },

    spawnExplosion: (pos, colorHex = '#FF6B00', scale = 1.4) => {
      const origin = new THREE.Vector3(pos.x, pos.y, pos.z);
      const color = new THREE.Color(colorHex);
      const burstCount = quality === 'low' ? 10 : quality === 'medium' ? 18 : 26;
      pushSparks(origin, Math.ceil(burstCount * 0.65), color, 13);
      pushSparks(origin, Math.floor(burstCount * 0.35), new THREE.Color('#FFE066'), 9);
      // Rising fiery smoke puffs on drone destruction
      const puffCount = quality === 'low' ? 2 : 5;
      const nowMs = Date.now();
      for (let i = 0; i < puffCount; i++) {
        const sm = smokes.current[cursor.current.smoke];
        cursor.current.smoke = (cursor.current.smoke + 1) % MAX_SMOKE_PUFFS;
        sm.active = true;
        sm.position.set(
          origin.x + (Math.random() - 0.5) * 0.5,
          origin.y + (Math.random() - 0.5) * 0.35,
          origin.z + (Math.random() - 0.5) * 0.5
        );
        sm.velocity.set((Math.random() - 0.5) * 0.9, 1.1 + Math.random() * 0.8, (Math.random() - 0.5) * 0.9);
        sm.startedAt = nowMs;
        sm.durationMs = 520 + Math.random() * 240;
      }

      const wave = shockwaves.current[cursor.current.wave];
      if (wave) {
        cursor.current.wave = (cursor.current.wave + 1) % MAX_SHOCKWAVES;
        wave.active = true;
        wave.startedAt = Date.now();
        wave.durationMs = 380;
        wave.mesh.position.copy(origin);
        wave.mesh.lookAt(0, 1.6, 0);
        wave.mesh.scale.setScalar(0.4 * scale);
        wave.mesh.visible = true;
      }
    },

    spawnShellEject: (origin, right, up, weaponId) => {
      if (quality === 'low') return;
      const slot = casings.current[cursor.current.casing];
      cursor.current.casing = (cursor.current.casing + 1) % MAX_EJECT_CASINGS;
      slot.active = true;
      slot.position.copy(origin).addScaledVector(right, 0.06).addScaledVector(up, 0.04);
      slot.velocity
        .copy(right)
        .multiplyScalar(1.7 + Math.random() * 0.6)
        .addScaledVector(up, 1.3 + Math.random() * 0.5);
      slot.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      slot.color.set(weaponId === 'scatter' ? '#991B1B' : weaponId === 'cannon' ? '#D97706' : '#C8A860');
      slot.expiresAt = Date.now() + 420;
    },

    syncEnemyBolts: (list) => {
      enemyBoltsRef.current = list;
    },
  }));

  useFrame((_, delta) => {
    const now = Date.now();

    if (boltMeshRef.current) {
      for (let i = 0; i < MAX_INSTANCED_BOLTS; i++) {
        const b = bolts.current[i];
        if (b.active && now < b.expiresAt) {
          const elapsedSec = (now - b.startedAt) / 1000;
          const traveled = Math.min(b.totalDist, elapsedSec * b.speed);
          const headDist = Math.max(b.tracerLength * 0.5, traveled);
          dummy.position.copy(b.start).addScaledVector(b.dir, headDist);
          dummy.quaternion.copy(b.quaternion);
          dummy.scale.set(b.thickness, b.thickness, b.tracerLength);
          dummy.updateMatrix();
          boltMeshRef.current.setMatrixAt(i, dummy.matrix);
          boltMeshRef.current.setColorAt(i, b.color);
        } else {
          b.active = false;
          dummy.position.set(0, -999, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          boltMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
      }
      boltMeshRef.current.instanceMatrix.needsUpdate = true;
      if (boltMeshRef.current.instanceColor) boltMeshRef.current.instanceColor.needsUpdate = true;
    }

    if (enemyBoltMeshRef.current) {
      const list = enemyBoltsRef.current;
      for (let i = 0; i < MAX_INSTANCED_ENEMY_BOLTS; i++) {
        const eb = list[i];
        if (eb) {
          dummy.position.set(eb.position.x, eb.position.y, eb.position.z);
          dummy.rotation.set(now * 0.008, now * 0.012, 0);
          dummy.scale.setScalar(1.1);
          dummy.updateMatrix();
          enemyBoltMeshRef.current.setMatrixAt(i, dummy.matrix);
        } else {
          dummy.position.set(0, -999, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          enemyBoltMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
      }
      enemyBoltMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (sparkMeshRef.current) {
      for (let i = 0; i < MAX_INSTANCED_SPARKS; i++) {
        const s = sparks.current[i];
        if (s.active && now < s.expiresAt) {
          s.position.addScaledVector(s.velocity, delta);
          s.velocity.multiplyScalar(0.95);
          dummy.position.copy(s.position);
          dummy.rotation.set(now * 0.01, now * 0.012, 0);
          dummy.scale.setScalar(s.scale);
          dummy.updateMatrix();
          sparkMeshRef.current.setMatrixAt(i, dummy.matrix);
          sparkMeshRef.current.setColorAt(i, s.color);
        } else {
          s.active = false;
          dummy.position.set(0, -999, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          sparkMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
      }
      sparkMeshRef.current.instanceMatrix.needsUpdate = true;
      if (sparkMeshRef.current.instanceColor) sparkMeshRef.current.instanceColor.needsUpdate = true;
    }

    if (casingMeshRef.current) {
      for (let i = 0; i < MAX_EJECT_CASINGS; i++) {
        const c = casings.current[i];
        if (c.active && now < c.expiresAt) {
          c.velocity.y -= 9.5 * delta;
          c.position.addScaledVector(c.velocity, delta);
          c.rot.x += delta * 12;
          c.rot.z += delta * 9;
          dummy.position.copy(c.position);
          dummy.rotation.copy(c.rot);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          casingMeshRef.current.setMatrixAt(i, dummy.matrix);
          casingMeshRef.current.setColorAt(i, c.color);
        } else {
          c.active = false;
          dummy.position.set(0, -999, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          casingMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
      }
      casingMeshRef.current.instanceMatrix.needsUpdate = true;
      if (casingMeshRef.current.instanceColor) casingMeshRef.current.instanceColor.needsUpdate = true;
    }

    if (smokeMeshRef.current) {
      for (let i = 0; i < MAX_SMOKE_PUFFS; i++) {
        const sm = smokes.current[i];
        if (sm.active && now < sm.startedAt + sm.durationMs) {
          const p = (now - sm.startedAt) / sm.durationMs;
          sm.position.addScaledVector(sm.velocity, delta);
          dummy.position.copy(sm.position);
          dummy.rotation.set(p * 1.4, p * 0.9, 0);
          dummy.scale.setScalar(0.8 + p * 2.1);
          dummy.updateMatrix();
          smokeMeshRef.current.setMatrixAt(i, dummy.matrix);
        } else {
          sm.active = false;
          dummy.position.set(0, -999, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          smokeMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
      }
      smokeMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    for (const w of shockwaves.current) {
      if (!w.active) continue;
      const progress = (now - w.startedAt) / w.durationMs;
      if (progress >= 1) {
        w.active = false;
        w.mesh.visible = false;
      } else {
        w.mesh.scale.setScalar(0.5 + progress * 3.2);
      }
    }
  });

  return (
    <>
      <instancedMesh
        ref={boltMeshRef}
        args={[boltGeom, instancedMat, MAX_INSTANCED_BOLTS]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={enemyBoltMeshRef}
        args={[enemyBoltGeom, mats.glowRed, MAX_INSTANCED_ENEMY_BOLTS]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={sparkMeshRef}
        args={[sparkGeom, instancedMat, MAX_INSTANCED_SPARKS]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={casingMeshRef}
        args={[casingGeom, instancedMat, MAX_EJECT_CASINGS]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={smokeMeshRef}
        args={[smokeGeom, smokeMat, MAX_SMOKE_PUFFS]}
        frustumCulled={false}
      />
      <group ref={shockwaveGroupRef} />
    </>
  );
});
