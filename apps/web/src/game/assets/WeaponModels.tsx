import React, { useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { WeaponId } from '@lightwars/shared';
import { getProceduralMaterials, type ProceduralMaterialBank } from './Materials';
import { makeBox, mergeParts } from './weaponGeometryHelpers';
import {
  disposeAllWeaponAssets,
  getWeaponAsset,
  type BuiltWeaponAsset,
  type WeaponRigidMesh,
} from './weaponBuilders';

export interface WeaponAnimationTargets {
  triggerRef: THREE.Group | null;
  boltRef: THREE.Group | null;
  magRef: THREE.Group | null;
  pumpRef: THREE.Group | null;
  coreRef: THREE.Group | null;
  ventRef: THREE.Group | null;
  muzzleRef: THREE.Group | null;
}

export interface FirstPersonWeaponHandle {
  root: THREE.Group | null;
  parts: WeaponAnimationTargets;
  asset: BuiltWeaponAsset;
}

interface HandGeometryBank {
  rightHandCloth: THREE.BufferGeometry;
  rightHandArmor: THREE.BufferGeometry;
  rightHandAccent: THREE.BufferGeometry;
  leftHandCloth: THREE.BufferGeometry;
  leftHandArmor: THREE.BufferGeometry;
  leftHandAccent: THREE.BufferGeometry;
  muzzleStar: THREE.BufferGeometry;
  muzzleCore: THREE.BufferGeometry;
}

let cachedHandBank: HandGeometryBank | null = null;

function makeAlignedCylinder(
  from: [number, number, number],
  to: [number, number, number],
  rFrom: number,
  rTo: number,
  radialSegments = 12
): THREE.BufferGeometry {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.005, dir.length());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const geom = new THREE.CylinderGeometry(rTo, rFrom, len, radialSegments);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  geom.applyMatrix4(mat);
  return geom;
}

function getHandGeometryBank(): HandGeometryBank {
  if (cachedHandBank) return cachedHandBank;

  // Sculpted Right Trigger Hand + continuous aligned tactical forearm sleeve (anchor [0,0,0] = pistol grip)
  const rWrist: [number, number, number] = [0.022, -0.022, 0.045];
  const rCuffEnd: [number, number, number] = [0.036, -0.056, 0.115];
  const rElbow: [number, number, number] = [0.075, -0.145, 0.30];
  const rWristCuff = makeAlignedCylinder(rWrist, rCuffEnd, 0.024, 0.028, 12);
  const rForearm = makeAlignedCylinder(rCuffEnd, rElbow, 0.029, 0.042, 12);
  const rPalm = makeBox(0.042, 0.052, 0.052, { pos: [0.012, -0.004, 0.016], rot: [0.18, -0.08, 0] });
  const rFingers = makeBox(0.036, 0.042, 0.03, { pos: [-0.004, -0.012, -0.018], rot: [0.2, 0, 0] });
  const rTriggerFinger = makeBox(0.012, 0.011, 0.046, { pos: [0.022, 0.02, -0.022], rot: [0.08, 0.14, 0] });
  const rThumb = makeBox(0.014, 0.015, 0.038, { pos: [-0.02, 0.022, 0.0], rot: [0.24, -0.2, 0] });
  const rKnuckle = makeBox(0.044, 0.013, 0.038, { pos: [0.014, 0.024, 0.014], rot: [0.18, 0, 0] });
  const rCuffSeam = makeAlignedCylinder(
    [0.033, -0.049, 0.10],
    [0.039, -0.062, 0.128],
    0.031,
    0.032,
    12
  );

  // Sculpted Left Support Hand + continuous aligned tactical forearm sleeve (anchor [0,0,0] = foregrip/handguard)
  const lWrist: [number, number, number] = [-0.022, -0.018, 0.024];
  const lCuffEnd: [number, number, number] = [-0.054, -0.058, 0.095];
  const lElbow: [number, number, number] = [-0.145, -0.155, 0.29];
  const lWristCuff = makeAlignedCylinder(lWrist, lCuffEnd, 0.023, 0.027, 12);
  const lForearm = makeAlignedCylinder(lCuffEnd, lElbow, 0.028, 0.041, 12);
  const lPalm = makeBox(0.042, 0.028, 0.052, { pos: [-0.01, -0.008, 0.008], rot: [0.08, 0.16, -0.22] });
  const lFingersWrap = makeBox(0.036, 0.024, 0.044, { pos: [0.014, 0.002, -0.004], rot: [0, 0, 0.32] });
  const lThumbSupport = makeBox(0.013, 0.012, 0.04, { pos: [-0.022, 0.016, -0.01], rot: [-0.12, -0.1, 0] });
  const lKnuckle = makeBox(0.038, 0.011, 0.042, { pos: [-0.022, 0.0, 0.008], rot: [0, 0.14, 0.32] });
  const lCuffSeam = makeAlignedCylinder(
    [-0.048, -0.051, 0.082],
    [-0.059, -0.064, 0.106],
    0.03,
    0.031,
    12
  );

  // Subtle tactical wrist strap indicators
  const rWristGlow = makeBox(0.012, 0.004, 0.026, { pos: [0.036, -0.032, 0.108], rot: [0.42, -0.18, 0] });
  const lWristGlow = makeBox(0.012, 0.004, 0.026, { pos: [-0.052, -0.035, 0.09], rot: [0.42, 0.32, 0] });

  // Tactical 4-vane muzzle star + hot inner flash cone (faces -Z)
  const vaneA = new THREE.ConeGeometry(0.052, 0.19, 4);
  vaneA.rotateX(-Math.PI / 2);
  const vaneB = vaneA.clone();
  vaneB.rotateZ(Math.PI / 4);
  const vaneCross = makeBox(0.145, 0.016, 0.016, { pos: [0, 0, -0.02] });
  const vaneCross2 = makeBox(0.016, 0.145, 0.016, { pos: [0, 0, -0.02] });
  const coreCone = new THREE.ConeGeometry(0.03, 0.11, 8);
  coreCone.rotateX(-Math.PI / 2);

  cachedHandBank = {
    rightHandCloth: mergeParts([rWristCuff, rForearm, rPalm, rFingers, rTriggerFinger, rThumb]),
    rightHandArmor: mergeParts([rKnuckle, rCuffSeam]),
    rightHandAccent: mergeParts([rWristGlow]),
    leftHandCloth: mergeParts([lWristCuff, lForearm, lPalm, lFingersWrap, lThumbSupport]),
    leftHandArmor: mergeParts([lKnuckle, lCuffSeam]),
    leftHandAccent: mergeParts([lWristGlow]),
    muzzleStar: mergeParts([vaneA, vaneB, vaneCross, vaneCross2]),
    muzzleCore: mergeParts([coreCone]),
  };

  return cachedHandBank;
}

export function disposeWeaponGeometries(): void {
  disposeAllWeaponAssets();
  if (cachedHandBank) {
    Object.values(cachedHandBank).forEach((g) => g.dispose());
    cachedHandBank = null;
  }
}

function MeshList({
  items,
  mats,
}: {
  items: WeaponRigidMesh[];
  mats: ProceduralMaterialBank;
}) {
  return (
    <>
      {items.map((item, idx) => (
        <mesh key={idx} geometry={item.geometry} material={mats[item.materialKey]} />
      ))}
    </>
  );
}

export const DetailedWeaponModel = React.forwardRef<
  FirstPersonWeaponHandle,
  {
    weaponId: WeaponId;
    showHands?: boolean;
    muzzleRef?: React.RefObject<THREE.Group | null>;
  }
>(function DetailedWeaponModel({ weaponId, showHands = false, muzzleRef: externalMuzzleRef }, ref) {
  const rootRef = useRef<THREE.Group>(null);
  const triggerRef = useRef<THREE.Group>(null);
  const boltRef = useRef<THREE.Group>(null);
  const magRef = useRef<THREE.Group>(null);
  const pumpRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Group>(null);
  const ventRef = useRef<THREE.Group>(null);
  const internalMuzzleRef = useRef<THREE.Group>(null);
  const activeMuzzleRef = externalMuzzleRef ?? internalMuzzleRef;

  const asset = useMemo(() => getWeaponAsset(weaponId), [weaponId]);
  const mats = useMemo(() => getProceduralMaterials(), []);
  const hands = useMemo(() => getHandGeometryBank(), []);

  useImperativeHandle(
    ref,
    () => ({
      get root() {
        return rootRef.current;
      },
      parts: {
        get triggerRef() {
          return triggerRef.current;
        },
        get boltRef() {
          return boltRef.current;
        },
        get magRef() {
          return magRef.current;
        },
        get pumpRef() {
          return pumpRef.current;
        },
        get coreRef() {
          return coreRef.current;
        },
        get ventRef() {
          return ventRef.current;
        },
        get muzzleRef() {
          return activeMuzzleRef.current;
        },
      },
      asset,
    }),
    [asset, activeMuzzleRef]
  );

  const flashScale =
    weaponId === 'cannon' ? 1.25 : weaponId === 'rail' ? 1.35 : weaponId === 'blaster' ? 0.65 : 1.0;

  return (
    <group ref={rootRef}>
      {/* Static merged PBR receiver, barrel, stock, rails, optics & fasteners */}
      <MeshList items={asset.staticMeshes} mats={mats} />

      {/* Animated Trigger */}
      <group ref={triggerRef} position={asset.triggerPivot}>
        <mesh geometry={asset.triggerMesh} material={mats.weaponSteel} />
      </group>

      {/* Animated Reciprocating Bolt / Charging Handle */}
      {asset.boltMeshes.length > 0 && (
        <group ref={boltRef} position={asset.boltOrigin}>
          <MeshList items={asset.boltMeshes} mats={mats} />
        </group>
      )}

      {/* Animated Detachable Magazine / Capacitor / Loading Shell */}
      {asset.magMeshes.length > 0 && (
        <group ref={magRef} position={asset.magOrigin}>
          <MeshList items={asset.magMeshes} mats={mats} />
        </group>
      )}

      {/* Animated Shotgun Pump-Action Forend (carries left support hand when present) */}
      <group ref={pumpRef} position={asset.pumpOrigin}>
        {asset.pumpMeshes.length > 0 && <MeshList items={asset.pumpMeshes} mats={mats} />}
        {showHands && asset.handAnchors.leftAttachedToPump && (
          <group position={[0, -0.022, 0]}>
            <mesh geometry={hands.leftHandCloth} material={mats.gloveCloth} />
            <mesh geometry={hands.leftHandArmor} material={mats.gloveArmor} />
            <mesh geometry={hands.leftHandAccent} material={mats.weaponAccentGlow} />
          </group>
        )}
      </group>

      {/* Animated Energy Core (TITAN-7 internal containment coil) */}
      {asset.coreMeshes.length > 0 && (
        <group ref={coreRef} position={asset.coreOrigin}>
          <MeshList items={asset.coreMeshes} mats={mats} />
        </group>
      )}

      {/* Animated Thermal Vents (TITAN-7 dorsal/side louver cooling) */}
      {asset.ventMeshes.length > 0 && (
        <group ref={ventRef} position={asset.ventOrigin}>
          <MeshList items={asset.ventMeshes} mats={mats} />
        </group>
      )}

      {/* Articulated First-Person Tactical Gloved Hands */}
      {showHands && (
        <>
          <group
            position={asset.handAnchors.rightGrip}
            rotation={[asset.handAnchors.rightGripPitch, 0, 0]}
          >
            <mesh geometry={hands.rightHandCloth} material={mats.gloveCloth} />
            <mesh geometry={hands.rightHandArmor} material={mats.gloveArmor} />
            <mesh geometry={hands.rightHandAccent} material={mats.weaponAccentGlow} />
          </group>

          {!asset.handAnchors.leftAttachedToPump && (
            <group position={asset.handAnchors.leftSupport}>
              <mesh geometry={hands.leftHandCloth} material={mats.gloveCloth} />
              <mesh geometry={hands.leftHandArmor} material={mats.gloveArmor} />
              <mesh geometry={hands.leftHandAccent} material={mats.weaponAccentGlow} />
            </group>
          )}
        </>
      )}

      {/* Muzzle Flash Assembly (controlled transient flash on fire) */}
      <group
        ref={activeMuzzleRef}
        visible={false}
        position={asset.muzzlePos}
        scale={[flashScale, flashScale, flashScale]}
      >
        <mesh geometry={hands.muzzleStar} material={mats.weaponMuzzleFlash} />
        <mesh
          geometry={hands.muzzleCore}
          material={weaponId === 'cannon' ? mats.weaponEnergyCell : mats.glowWhite}
        />
      </group>
    </group>
  );
});

export { getWeaponAsset };
