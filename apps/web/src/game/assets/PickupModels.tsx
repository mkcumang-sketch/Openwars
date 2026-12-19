import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ArenaPickupState } from '@lightwars/shared';
import { getProceduralMaterials } from './Materials';

export function ArenaPickupsLayer({ pickups }: { pickups: ArenaPickupState[] }) {
  const mats = useMemo(() => getProceduralMaterials(), []);
  const ringGeom = useMemo(() => new THREE.TorusGeometry(0.48, 0.055, 8, 20), []);
  const crossArmGeom = useMemo(() => new THREE.CapsuleGeometry(0.085, 0.34, 4, 8), []);

  useEffect(() => {
    return () => {
      ringGeom.dispose();
      crossArmGeom.dispose();
    };
  }, [ringGeom, crossArmGeom]);

  return (
    <>
      {pickups
        .filter((p) => p.active)
        .map((p) => (
          <MedkitNode key={p.id} pickup={p} ringGeom={ringGeom} crossArmGeom={crossArmGeom} mats={mats} />
        ))}
    </>
  );
}

function MedkitNode({
  pickup,
  ringGeom,
  crossArmGeom,
  mats,
}: {
  pickup: ArenaPickupState;
  ringGeom: THREE.TorusGeometry;
  crossArmGeom: THREE.CapsuleGeometry;
  mats: ReturnType<typeof getProceduralMaterials>;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y += delta * 1.8;
    groupRef.current.position.y = pickup.position.y + Math.sin(Date.now() * 0.0035) * 0.14;
  });

  return (
    <group ref={groupRef} position={[pickup.position.x, pickup.position.y, pickup.position.z]}>
      <mesh geometry={ringGeom} material={mats.medkitRing} />
      <mesh geometry={crossArmGeom} material={mats.glowEmerald} />
      <mesh rotation={[0, 0, Math.PI / 2]} geometry={crossArmGeom} material={mats.glowEmerald} />
    </group>
  );
}
