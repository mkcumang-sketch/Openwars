import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { WeaponId } from '@lightwars/shared';
import { getProceduralMaterials } from './Materials';

interface WeaponGeometries {
  receiver: THREE.ExtrudeGeometry;
  mainBarrel: THREE.CylinderGeometry;
  heavyBarrel: THREE.CylinderGeometry;
  shroudRing: THREE.TorusGeometry;
  drumMag: THREE.CylinderGeometry;
  coilFin: THREE.CylinderGeometry;
  opticFrame: THREE.TorusGeometry;
  railBar: THREE.CylinderGeometry;
  muzzleVane: THREE.ConeGeometry;
}

let cachedWeaponGeoms: WeaponGeometries | null = null;

function createReceiverGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, -0.04);
  shape.lineTo(0.24, -0.04);
  shape.lineTo(0.32, 0.03);
  shape.lineTo(0.22, 0.09);
  shape.lineTo(-0.16, 0.09);
  shape.lineTo(-0.24, 0.02);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geom.center();
  geom.rotateY(Math.PI / 2);
  return geom;
}

export function getWeaponGeometries(): WeaponGeometries {
  if (cachedWeaponGeoms) return cachedWeaponGeoms;

  const mainBarrel = new THREE.CylinderGeometry(0.024, 0.032, 0.5, 8);
  mainBarrel.rotateX(Math.PI / 2);

  const heavyBarrel = new THREE.CylinderGeometry(0.056, 0.068, 0.54, 8);
  heavyBarrel.rotateX(Math.PI / 2);

  const railBar = new THREE.CylinderGeometry(0.014, 0.016, 0.64, 6);
  railBar.rotateX(Math.PI / 2);

  const coilFin = new THREE.CylinderGeometry(0.048, 0.048, 0.02, 6);
  coilFin.rotateX(Math.PI / 2);

  const drumMag = new THREE.CylinderGeometry(0.055, 0.055, 0.09, 10);
  drumMag.rotateZ(Math.PI / 2);

  const muzzleVane = new THREE.ConeGeometry(0.048, 0.19, 4);
  muzzleVane.rotateX(-Math.PI / 2);

  cachedWeaponGeoms = {
    receiver: createReceiverGeometry(),
    mainBarrel,
    heavyBarrel,
    shroudRing: new THREE.TorusGeometry(0.046, 0.011, 6, 12),
    drumMag,
    coilFin,
    opticFrame: new THREE.TorusGeometry(0.032, 0.006, 6, 12),
    railBar,
    muzzleVane,
  };
  return cachedWeaponGeoms;
}

export function disposeWeaponGeometries(): void {
  if (!cachedWeaponGeoms) return;
  Object.values(cachedWeaponGeoms).forEach((g) => g.dispose());
  cachedWeaponGeoms = null;
}

export const FirstPersonWeaponModel = React.forwardRef<
  THREE.Group,
  { weaponId: WeaponId; muzzleRef: React.RefObject<THREE.Group | null> }
>(function FirstPersonWeaponModel({ weaponId, muzzleRef }, ref) {
  const geoms = useMemo(() => getWeaponGeometries(), []);
  const mats = useMemo(() => getProceduralMaterials(), []);

  const accentMat =
    weaponId === 'rail'
      ? mats.glowRed
      : weaponId === 'scatter'
        ? mats.glowAmber
        : weaponId === 'blaster'
          ? mats.glowEmerald
          : weaponId === 'cannon'
            ? mats.glowOrange
            : mats.glowCyan;

  const muzzleZ = weaponId === 'rail' ? -0.7 : weaponId === 'cannon' ? -0.62 : -0.55;

  return (
    <group ref={ref}>
      {/* Sculpted chamfered receiver */}
      <mesh
        scale={weaponId === 'cannon' ? [1.35, 1.25, 1.05] : weaponId === 'blaster' ? [0.9, 0.9, 0.82] : [1, 1, 1]}
        geometry={geoms.receiver}
        material={weaponId === 'cannon' ? mats.hullCrimsonArmor : mats.hullCarbon}
      />

      {/* Reflex holographic sight */}
      <mesh position={[0, 0.095, 0.04]} geometry={geoms.opticFrame} material={mats.hullTitanium} />
      <mesh position={[0, 0.095, 0.04]} scale={[0.7, 0.7, 0.1]} geometry={geoms.coilFin} material={mats.opticGlass} />

      {weaponId === 'pulse' && (
        <>
          <mesh position={[0, 0.02, -0.3]} geometry={geoms.mainBarrel} material={mats.hullTitanium} />
          <mesh position={[0, 0.02, -0.22]} geometry={geoms.shroudRing} material={accentMat} />
          <mesh position={[0, 0.02, -0.36]} geometry={geoms.shroudRing} material={accentMat} />
        </>
      )}

      {weaponId === 'blaster' && (
        <>
          <mesh position={[-0.022, 0.022, -0.22]} scale={[0.72, 0.72, 0.78]} geometry={geoms.mainBarrel} material={mats.hullTitanium} />
          <mesh position={[0.022, 0.022, -0.22]} scale={[0.72, 0.72, 0.78]} geometry={geoms.mainBarrel} material={mats.hullTitanium} />
          <mesh position={[0.06, -0.025, 0.02]} geometry={geoms.drumMag} material={accentMat} />
          <mesh position={[0, 0.022, -0.28]} scale={[0.9, 0.9, 1]} geometry={geoms.shroudRing} material={accentMat} />
        </>
      )}

      {weaponId === 'cannon' && (
        <>
          <mesh position={[0, 0.024, -0.34]} geometry={geoms.heavyBarrel} material={mats.hullTitanium} />
          <mesh position={[0, 0.024, -0.22]} scale={[1.4, 1.4, 1.2]} geometry={geoms.coilFin} material={accentMat} />
          <mesh position={[0, 0.024, -0.32]} scale={[1.4, 1.4, 1.2]} geometry={geoms.coilFin} material={accentMat} />
          <mesh position={[0, 0.024, -0.42]} scale={[1.4, 1.4, 1.2]} geometry={geoms.coilFin} material={accentMat} />
        </>
      )}

      {weaponId === 'scatter' && (
        <>
          <mesh position={[-0.034, 0.02, -0.26]} scale={[0.9, 0.9, 0.85]} geometry={geoms.mainBarrel} material={mats.hullTitanium} />
          <mesh position={[0.034, 0.02, -0.26]} scale={[0.9, 0.9, 0.85]} geometry={geoms.mainBarrel} material={mats.hullTitanium} />
          <mesh position={[0, -0.02, -0.26]} scale={[0.9, 0.9, 0.85]} geometry={geoms.mainBarrel} material={mats.hullTitanium} />
          <mesh position={[0, 0.005, -0.24]} scale={[1.3, 1.3, 1]} geometry={geoms.shroudRing} material={accentMat} />
          <mesh position={[0, 0.005, -0.34]} scale={[1.3, 1.3, 1]} geometry={geoms.shroudRing} material={accentMat} />
        </>
      )}

      {weaponId === 'rail' && (
        <>
          <mesh position={[-0.032, 0.028, -0.38]} geometry={geoms.railBar} material={mats.hullTitanium} />
          <mesh position={[0.032, 0.028, -0.38]} geometry={geoms.railBar} material={mats.hullTitanium} />
          <mesh position={[0, 0.028, -0.36]} scale={[0.35, 0.35, 1.1]} geometry={geoms.mainBarrel} material={accentMat} />
          <mesh position={[0, 0.028, -0.28]} geometry={geoms.coilFin} material={mats.hullCrimsonArmor} />
          <mesh position={[0, 0.028, -0.44]} geometry={geoms.coilFin} material={mats.hullCrimsonArmor} />
        </>
      )}

      {/* Multi-vane star muzzle flash */}
      <group
        ref={muzzleRef}
        visible={false}
        position={[0, 0.025, muzzleZ]}
        scale={weaponId === 'cannon' ? [1.5, 1.5, 1.5] : [1, 1, 1]}
      >
        <mesh geometry={geoms.muzzleVane} material={accentMat} />
        <mesh rotation={[0, 0, Math.PI / 2]} geometry={geoms.muzzleVane} material={mats.glowWhite} />
        <mesh rotation={[0, 0, Math.PI / 4]} scale={[1.25, 1.25, 0.65]} geometry={geoms.muzzleVane} material={accentMat} />
      </group>
    </group>
  );
});
