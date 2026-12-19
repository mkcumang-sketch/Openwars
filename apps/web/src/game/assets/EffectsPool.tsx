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
const MAX_SHOCKWAVES = 10;

interface BoltSlot {
  active: boolean;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  length: number;
  thickness: number;
  color: THREE.Color;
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
  if (weaponId === 'rail') return new THREE.Color('#EF4444');
  if (weaponId === 'scatter') return new THREE.Color('#F59E0B');
  if (weaponId === 'blaster') return new THREE.Color('#E2E8F0');
  if (weaponId === 'cannon') return new THREE.Color('#FB923C');
  return new THREE.Color('#F8FAFC');
}

export const EffectsPool = React.forwardRef<
  EffectsPoolHandle,
  { quality: 'low' | 'medium' | 'high' }
>(function EffectsPool({ quality }, ref) {
  const boltMeshRef = useRef<THREE.InstancedMesh>(null);
  const enemyBoltMeshRef = useRef<THREE.InstancedMesh>(null);
  const sparkMeshRef = useRef<THREE.InstancedMesh>(null);
  const casingMeshRef = useRef<THREE.InstancedMesh>(null);
  const shockwaveGroupRef = useRef<THREE.Group>(null);
  const mats = useMemo(() => getProceduralMaterials(), []);

  const boltGeom = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.028, 0.028, 1, 6);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
  const enemyBoltGeom = useMemo(() => new THREE.OctahedronGeometry(0.17, 0), []);
  const sparkGeom = useMemo(() => new THREE.OctahedronGeometry(0.08, 0), []);
  const casingGeom = useMemo(() => new THREE.CylinderGeometry(0.014, 0.014, 0.055, 6), []);
  const shockGeom = useMemo(() => new THREE.TorusGeometry(0.55, 0.045, 6, 20), []);

  const instancedMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const bolts = useRef<BoltSlot[]>(
    Array.from({ length: MAX_INSTANCED_BOLTS }, () => ({
      active: false,
      position: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      length: 1,
      thickness: 1,
      color: new THREE.Color('#00E5FF'),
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

  const enemyBoltsRef = useRef<SoloEnemyBolt[]>([]);
  const shockwaves = useRef<ShockwaveSlot[]>([]);
  const cursor = useRef({ bolt: 0, spark: 0, wave: 0, casing: 0 });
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
      shockGeom.dispose();
      instancedMat.dispose();
    };
  }, [boltGeom, enemyBoltGeom, sparkGeom, casingGeom, shockGeom, instancedMat, mats]);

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
      slot.active = true;
      slot.position.copy(start).add(end).multiplyScalar(0.5);
      slot.quaternion.setFromUnitVectors(zAxis, dirVec);
      slot.length = len;
      slot.thickness =
        shot.weaponId === 'cannon' ? 2.1 : shot.weaponId === 'rail' ? 1.7 : 1.0;
      slot.color.copy(weaponColor(shot.weaponId));
      slot.expiresAt = Date.now() + (shot.weaponId === 'rail' ? 185 : 120);

      if (shot.hit) {
        const count = quality === 'low' ? 3 : quality === 'medium' ? 6 : 10;
        pushSparks(end, count, slot.color, 7.5);
      }
    },

    spawnExplosion: (pos, colorHex = '#FF3355', scale = 1.4) => {
      const origin = new THREE.Vector3(pos.x, pos.y, pos.z);
      const color = new THREE.Color(colorHex);
      const burstCount = quality === 'low' ? 6 : quality === 'medium' ? 12 : 18;
      pushSparks(origin, burstCount, color, 12);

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
          dummy.position.copy(b.position);
          dummy.quaternion.copy(b.quaternion);
          dummy.scale.set(b.thickness, b.thickness, b.length);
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
      <group ref={shockwaveGroupRef} />
    </>
  );
});
