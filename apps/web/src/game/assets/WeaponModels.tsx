import React, { useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { WeaponId } from '@lightwars/shared';
import { getProceduralMaterials, type ProceduralMaterialBank } from './Materials';
import { bakeTransform, makeBox, makeZCylinder, mergeParts } from './weaponGeometryHelpers';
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
  leftHandCloth: THREE.BufferGeometry;
  leftHandArmor: THREE.BufferGeometry;
  muzzleStar: THREE.BufferGeometry;
  muzzleCore: THREE.BufferGeometry;
}

let cachedHandBank: HandGeometryBank | null = null;

function getHandGeometryBank(): HandGeometryBank {
  if (cachedHandBank) return cachedHandBank;

  // Sculpted Right Trigger Hand (centered around grip anchor [0, 0, 0])
  const rWristCuff = makeZCylinder(0.027, 0.031, 0.075, 12);
  bakeTransform(rWristCuff, { pos: [0.026, -0.038, 0.075], rot: [-0.45, -0.18, 0] });
  const rPalm = makeBox(0.044, 0.056, 0.056, { pos: [0.014, 0.0, 0.012], rot: [0.22, -0.08, 0] });
  const rFingers = makeBox(0.038, 0.044, 0.032, { pos: [-0.004, -0.014, -0.02], rot: [0.24, 0, 0] });
  const rTriggerFinger = makeBox(0.013, 0.012, 0.048, { pos: [0.024, 0.022, -0.024], rot: [0.1, 0.16, 0] });
  const rThumb = makeBox(0.015, 0.016, 0.042, { pos: [-0.022, 0.024, -0.002], rot: [0.3, -0.22, 0] });
  const rKnuckle = makeBox(0.048, 0.016, 0.042, { pos: [0.016, 0.031, 0.01], rot: [0.2, 0, 0] });

  // Sculpted Left Support Hand (compact gloved palm & fingers wrapped cleanly under forend/pump)
  const lWristCuff = makeZCylinder(0.025, 0.028, 0.068, 12);
  bakeTransform(lWristCuff, { pos: [-0.028, -0.036, 0.046], rot: [-0.55, 0.32, 0] });
  const lPalm = makeBox(0.044, 0.032, 0.056, { pos: [-0.012, -0.006, 0.008], rot: [0, 0.16, -0.24] });
  const lFingersWrap = makeBox(0.038, 0.026, 0.046, { pos: [0.014, 0.004, -0.006], rot: [0, 0, 0.34] });
  const lThumbSupport = makeBox(0.014, 0.013, 0.042, { pos: [-0.024, 0.018, -0.014], rot: [-0.15, -0.1, 0] });
  const lKnuckle = makeBox(0.042, 0.014, 0.046, { pos: [-0.024, 0.004, 0.01], rot: [0, 0.14, 0.38] });

  // Tactical 4-vane muzzle star + hot inner flash cone (faces -Z)
  const vaneA = new THREE.ConeGeometry(0.038, 0.14, 4);
  vaneA.rotateX(-Math.PI / 2);
  const vaneB = vaneA.clone();
  vaneB.rotateZ(Math.PI / 4);
  const vaneCross = makeBox(0.11, 0.012, 0.012, { pos: [0, 0, -0.015] });
  const vaneCross2 = makeBox(0.012, 0.11, 0.012, { pos: [0, 0, -0.015] });
  const coreCone = new THREE.ConeGeometry(0.022, 0.085, 8);
  coreCone.rotateX(-Math.PI / 2);

  cachedHandBank = {
    rightHandCloth: mergeParts([rWristCuff, rPalm, rFingers, rTriggerFinger, rThumb]),
    rightHandArmor: mergeParts([rKnuckle]),
    leftHandCloth: mergeParts([lWristCuff, lPalm, lFingersWrap, lThumbSupport]),
    leftHandArmor: mergeParts([lKnuckle]),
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
          </group>

          {!asset.handAnchors.leftAttachedToPump && (
            <group position={asset.handAnchors.leftSupport}>
              <mesh geometry={hands.leftHandCloth} material={mats.gloveCloth} />
              <mesh geometry={hands.leftHandArmor} material={mats.gloveArmor} />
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
