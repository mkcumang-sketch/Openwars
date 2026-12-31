import * as THREE from 'three';
import type { WeaponId } from '@lightwars/shared';
import {
  bakeTransform,
  buildCrossPins,
  buildGripAndGuardParts,
  buildPicatinnyRailParts,
  buildReflexSight,
  buildTriggerGeometry,
  buildVentilatedHandguardParts,
  makeBox,
  makeSideExtrude,
  makeZCylinder,
  mergeParts,
} from './weaponGeometryHelpers';

export interface WeaponRigidMesh {
  geometry: THREE.BufferGeometry;
  materialKey:
    | 'weaponAnodized'
    | 'weaponGunmetal'
    | 'weaponSteel'
    | 'weaponChromeBolt'
    | 'weaponPolymer'
    | 'weaponGrip'
    | 'weaponRubber'
    | 'weaponTitaniumWarm'
    | 'weaponBrass'
    | 'weaponShellHull'
    | 'weaponScopeGlass'
    | 'weaponReticleCrisp'
    | 'weaponFiberRed'
    | 'weaponAccentGlow'
    | 'weaponEnergyCell';
}

export interface BuiltWeaponAsset {
  id: WeaponId;
  staticMeshes: WeaponRigidMesh[];
  triggerMesh: THREE.BufferGeometry;
  triggerPivot: [number, number, number];
  boltMeshes: WeaponRigidMesh[];
  boltOrigin: [number, number, number];
  magMeshes: WeaponRigidMesh[];
  magOrigin: [number, number, number];
  pumpMeshes: WeaponRigidMesh[];
  pumpOrigin: [number, number, number];
  coreMeshes: WeaponRigidMesh[];
  coreOrigin: [number, number, number];
  ventMeshes: WeaponRigidMesh[];
  ventOrigin: [number, number, number];
  muzzlePos: [number, number, number];
  ejectPortPos: [number, number, number];
  hipPose: {
    pos: [number, number, number];
    yaw: number;
    roll: number;
  };
  adsPose: {
    pos: [number, number, number];
  };
  armoryCameraDist: number;
  handAnchors: {
    rightGrip: [number, number, number];
    rightGripPitch: number;
    leftSupport: [number, number, number];
    leftAttachedToPump?: boolean;
  };
}

type MaterialBuckets = Partial<Record<WeaponRigidMesh['materialKey'], THREE.BufferGeometry[]>>;

function pushPart(
  buckets: MaterialBuckets,
  key: WeaponRigidMesh['materialKey'],
  geom: THREE.BufferGeometry
): void {
  const list = buckets[key] ?? [];
  list.push(geom);
  buckets[key] = list;
}

function finalizeBuckets(buckets: MaterialBuckets): WeaponRigidMesh[] {
  const out: WeaponRigidMesh[] = [];
  for (const [key, parts] of Object.entries(buckets)) {
    if (!parts || parts.length === 0) continue;
    out.push({
      materialKey: key as WeaponRigidMesh['materialKey'],
      geometry: mergeParts(parts),
    });
  }
  return out;
}

/**
 * 1. VX-9 Assault Rifle — Modern tactical modular carbine
 */
function buildAssaultRifle(): BuiltWeaponAsset {
  const b: MaterialBuckets = {};

  // Milled upper receiver + lower receiver + flared magwell
  pushPart(
    b,
    'weaponAnodized',
    makeSideExtrude(
      [
        [0.14, 0.005],
        [-0.08, 0.005],
        [-0.09, 0.052],
        [0.135, 0.052],
      ],
      0.042,
      0.004
    )
  );
  pushPart(
    b,
    'weaponAnodized',
    makeSideExtrude(
      [
        [0.135, -0.024],
        [0.04, -0.024],
        [0.02, -0.048],
        [-0.068, -0.048],
        [-0.075, 0.008],
        [0.135, 0.008],
      ],
      0.039,
      0.0035
    )
  );
  // Brass deflector & ejection port dust-cover frame on +X
  pushPart(b, 'weaponGunmetal', makeBox(0.009, 0.022, 0.024, { pos: [0.021, 0.028, 0.04] }));
  pushPart(b, 'weaponGunmetal', makeBox(0.006, 0.022, 0.078, { pos: [0.02, 0.028, -0.015] }));

  // Buffer tube + castle nut + SOPMOD adjustable collapsible stock
  pushPart(b, 'weaponGunmetal', makeZCylinder(0.016, 0.016, 0.16, 14, [0, 0.024, 0.21]));
  pushPart(b, 'weaponSteel', makeZCylinder(0.019, 0.019, 0.014, 12, [0, 0.024, 0.142]));
  const stockBody = makeSideExtrude(
    [
      [0.34, -0.055],
      [0.175, -0.002],
      [0.175, 0.048],
      [0.34, 0.048],
    ],
    0.038,
    0.005
  );
  pushPart(b, 'weaponPolymer', stockBody);
  // Cheek weld tubes
  pushPart(b, 'weaponPolymer', makeZCylinder(0.017, 0.014, 0.14, 12, [-0.014, 0.012, 0.26]));
  pushPart(b, 'weaponPolymer', makeZCylinder(0.017, 0.014, 0.14, 12, [0.014, 0.012, 0.26]));
  // Rubber buttpad
  pushPart(b, 'weaponRubber', makeBox(0.042, 0.105, 0.016, { pos: [0, -0.003, 0.346] }));

  // Ventilated M-LOK free-float handguard + internal barrel
  const hg = buildVentilatedHandguardParts(-0.36, -0.082, 0.028, 0.024, 0.025, 5);
  hg.body.forEach((g) => pushPart(b, 'weaponAnodized', g));
  hg.ribs.forEach((g) => pushPart(b, 'weaponSteel', g));

  // Full continuous top Picatinny rail (receiver + handguard)
  buildPicatinnyRailParts(-0.355, 0.132, 0.052, 0.023, 0.015).forEach((g) =>
    pushPart(b, 'weaponGunmetal', g)
  );

  // Fluted steel barrel + low-profile gas block + 3-prong flash hider
  pushPart(b, 'weaponSteel', makeZCylinder(0.0105, 0.0125, 0.44, 16, [0, 0.028, -0.31]));
  pushPart(b, 'weaponGunmetal', makeBox(0.02, 0.024, 0.028, { pos: [0, 0.025, -0.27] }));
  pushPart(b, 'weaponGunmetal', makeZCylinder(0.0135, 0.013, 0.024, 14, [0, 0.028, -0.525]));
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    pushPart(
      b,
      'weaponGunmetal',
      makeBox(0.005, 0.005, 0.042, {
        pos: [Math.cos(a) * 0.011, 0.028 + Math.sin(a) * 0.011, -0.556],
      })
    );
  }

  // Ergonomic stippled grip + trigger guard + angled vertical foregrip
  const grip = buildGripAndGuardParts(0.095, -0.023, 0.035, 0.34);
  grip.polymer.forEach((g) => pushPart(b, 'weaponGrip', g));
  grip.frame.forEach((g) => pushPart(b, 'weaponAnodized', g));

  // Tactical vertical foregrip mounted flush on bottom handguard rail
  pushPart(b, 'weaponPolymer', makeBox(0.028, 0.01, 0.052, { pos: [0, 0.001, -0.205] }));
  const vGrip = new THREE.CylinderGeometry(0.0135, 0.0155, 0.068, 14);
  bakeTransform(vGrip, { pos: [0, -0.034, -0.205] });
  pushPart(b, 'weaponGrip', vGrip);

  // Micro closed reflex sight mounted on receiver rail
  const optic = buildReflexSight(0.018, 0.064, 'micro');
  optic.housing.forEach((g) => pushPart(b, 'weaponAnodized', g));
  optic.steel.forEach((g) => pushPart(b, 'weaponSteel', g));
  optic.glass.forEach((g) => pushPart(b, 'weaponScopeGlass', g));
  optic.reticle.forEach((g) => pushPart(b, 'weaponReticleCrisp', g));

  // Steel takedown pins, safety selector, mag release, bolt catch
  buildCrossPins(
    [
      [0, -0.01, 0.115],
      [0, -0.01, -0.055],
      [0, -0.018, 0.062],
    ],
    0.044,
    0.0038
  ).forEach((g) => pushPart(b, 'weaponSteel', g));
  pushPart(b, 'weaponSteel', makeBox(0.006, 0.006, 0.018, { pos: [-0.022, -0.005, 0.095], rot: [0.4, 0, 0] }));
  pushPart(b, 'weaponSteel', makeBox(0.006, 0.014, 0.012, { pos: [-0.022, 0.004, -0.015] }));

  // Animated sub-parts
  const triggerMesh = buildTriggerGeometry();

  // Reciprocating chrome bolt carrier face + rear T-handle
  const boltCarrier = makeBox(0.016, 0.018, 0.065, { pos: [0.014, 0.028, -0.015] });
  const tHandleStem = makeBox(0.016, 0.008, 0.04, { pos: [0, 0.044, 0.125] });
  const tHandleLatch = makeBox(0.044, 0.012, 0.016, { pos: [0, 0.044, 0.145] });

  // Curved 30-rd STANAG polymer magazine
  const magBody = makeSideExtrude(
    [
      [-0.06, 0.012],
      [0.0, 0.012],
      [0.016, -0.065],
      [0.036, -0.145],
      [-0.024, -0.155],
      [-0.045, -0.065],
    ],
    0.025,
    0.0025
  );
  const magBase = makeBox(0.029, 0.01, 0.064, { pos: [0, -0.152, 0.006], rot: [0.18, 0, 0] });
  const brassRound = makeZCylinder(0.0045, 0.0045, 0.048, 8, [0, 0.014, -0.028]);

  // Electric-cyan tactical rail indicator strips (left & right upper receiver + handguard)
  pushPart(b, 'weaponAccentGlow', makeBox(0.003, 0.0045, 0.14, { pos: [-0.023, 0.036, 0.025] }));
  pushPart(b, 'weaponAccentGlow', makeBox(0.003, 0.0045, 0.12, { pos: [-0.026, 0.028, -0.22] }));
  pushPart(b, 'weaponAccentGlow', makeBox(0.003, 0.0045, 0.12, { pos: [0.026, 0.028, -0.22] }));
  pushPart(b, 'weaponFiberRed', makeBox(0.004, 0.008, 0.008, { pos: [0, 0.068, -0.34] }));

  return {
    id: 'pulse',
    staticMeshes: finalizeBuckets(b),
    triggerMesh,
    triggerPivot: [0, -0.024, 0.062],
    boltMeshes: [
      { materialKey: 'weaponChromeBolt', geometry: mergeParts([boltCarrier]) },
      { materialKey: 'weaponGunmetal', geometry: mergeParts([tHandleStem, tHandleLatch]) },
    ],
    boltOrigin: [0, 0, 0],
    magMeshes: [
      { materialKey: 'weaponPolymer', geometry: mergeParts([magBody]) },
      { materialKey: 'weaponRubber', geometry: mergeParts([magBase]) },
      { materialKey: 'weaponBrass', geometry: mergeParts([brassRound]) },
    ],
    magOrigin: [0, -0.035, -0.022],
    pumpMeshes: [],
    pumpOrigin: [0, 0, 0],
    coreMeshes: [],
    coreOrigin: [0, 0, 0],
    ventMeshes: [],
    ventOrigin: [0, 0, 0],
    muzzlePos: [0, 0.028, -0.575],
    ejectPortPos: [0.024, 0.028, -0.015],
    hipPose: { pos: [0.185, -0.165, 0.37], yaw: 0.11, roll: -0.028 },
    adsPose: { pos: [0, -0.096, 0.34] },
    armoryCameraDist: 0.86,
    handAnchors: {
      rightGrip: [0, -0.072, 0.112],
      rightGripPitch: 0.34,
      leftSupport: [0, -0.042, -0.205],
    },
  };
}

/**
 * 2. RX-12 Tactical SMG — Compact aggressive PDW silhouette
 */
function buildTacticalSmg(): BuiltWeaponAsset {
  const b: MaterialBuckets = {};

  // Compact angular monolithic PDW upper + lower receiver
  pushPart(
    b,
    'weaponAnodized',
    makeSideExtrude(
      [
        [0.105, -0.015],
        [-0.175, -0.015],
        [-0.185, 0.045],
        [0.105, 0.048],
      ],
      0.042,
      0.0045
    )
  );
  pushPart(
    b,
    'weaponPolymer',
    makeSideExtrude(
      [
        [0.102, -0.032],
        [0.015, -0.032],
        [-0.01, -0.056],
        [-0.145, -0.048],
        [-0.165, -0.012],
        [0.102, -0.012],
      ],
      0.038,
      0.003
    )
  );

  // Top compact Picatinny rail
  buildPicatinnyRailParts(-0.17, 0.095, 0.048, 0.022, 0.015).forEach((g) =>
    pushPart(b, 'weaponGunmetal', g)
  );

  // Collapsing twin steel PDW stock rods + compact buttpad
  pushPart(b, 'weaponSteel', makeZCylinder(0.0055, 0.0055, 0.18, 10, [-0.019, 0.022, 0.185]));
  pushPart(b, 'weaponSteel', makeZCylinder(0.0055, 0.0055, 0.18, 10, [0.019, 0.022, 0.185]));
  pushPart(b, 'weaponPolymer', makeBox(0.044, 0.082, 0.024, { pos: [0, 0.002, 0.275] }));
  pushPart(b, 'weaponRubber', makeBox(0.044, 0.084, 0.012, { pos: [0, 0.002, 0.291] }));

  // Compact vented shroud + handstop + integrated fluted tactical suppressor
  const hg = buildVentilatedHandguardParts(-0.26, -0.17, 0.024, 0.021, 0.022, 3);
  hg.body.forEach((g) => pushPart(b, 'weaponGunmetal', g));
  hg.ribs.forEach((g) => pushPart(b, 'weaponSteel', g));
  // Integrated low-profile suppressor with fluted cooling rings
  pushPart(b, 'weaponGunmetal', makeZCylinder(0.0195, 0.0195, 0.16, 18, [0, 0.024, -0.35]));
  pushPart(b, 'weaponSteel', makeZCylinder(0.0205, 0.0205, 0.014, 18, [0, 0.024, -0.285]));
  pushPart(b, 'weaponSteel', makeZCylinder(0.019, 0.016, 0.014, 18, [0, 0.024, -0.435]));

  // Stubby tactical handstop
  pushPart(
    b,
    'weaponGrip',
    makeSideExtrude(
      [
        [0.022, 0.0],
        [-0.022, 0.0],
        [-0.015, -0.044],
        [0.015, -0.036],
      ],
      0.028,
      0.004
    ).translate(0, -0.006, -0.195)
  );

  // Pistol grip & compact enclosed trigger guard
  const grip = buildGripAndGuardParts(0.078, -0.03, 0.018, 0.28);
  grip.polymer.forEach((g) => pushPart(b, 'weaponGrip', g));
  grip.frame.forEach((g) => pushPart(b, 'weaponPolymer', g));

  // Open-hood CQB holographic sight
  const optic = buildReflexSight(-0.015, 0.06, 'cqb');
  optic.housing.forEach((g) => pushPart(b, 'weaponAnodized', g));
  optic.steel.forEach((g) => pushPart(b, 'weaponSteel', g));
  optic.glass.forEach((g) => pushPart(b, 'weaponScopeGlass', g));
  optic.reticle.forEach((g) => pushPart(b, 'weaponReticleCrisp', g));

  buildCrossPins(
    [
      [0, -0.015, 0.088],
      [0, -0.015, -0.115],
    ],
    0.044,
    0.0036
  ).forEach((g) => pushPart(b, 'weaponSteel', g));

  const triggerMesh = buildTriggerGeometry();

  // Reciprocating bolt face + left-side HK-style charging handle
  const boltFace = makeBox(0.014, 0.018, 0.052, { pos: [0.016, 0.024, -0.035] });
  const cockingKnob = makeZCylinder(0.0055, 0.0055, 0.026, 10, [-0.025, 0.035, -0.145]);
  cockingKnob.rotateY(Math.PI / 2);

  // Forward-canted high-capacity 32-round PDW stick magazine (flush baseplate alignment)
  const stickMag = makeBox(0.022, 0.165, 0.036, { pos: [0, -0.08, 0] });
  bakeTransform(stickMag, { rot: [-0.16, 0, 0] });
  const stickPlate = makeBox(0.026, 0.014, 0.042, { pos: [0, -0.165, 0] });
  bakeTransform(stickPlate, { rot: [-0.16, 0, 0] });
  const topRound = makeZCylinder(0.004, 0.004, 0.03, 8, [0, 0.004, 0]);

  // Electric-cyan CQB side rail & ammo-counter glow bars
  pushPart(b, 'weaponAccentGlow', makeBox(0.003, 0.005, 0.095, { pos: [-0.022, 0.034, -0.02] }));
  pushPart(b, 'weaponAccentGlow', makeBox(0.003, 0.005, 0.095, { pos: [0.022, 0.034, -0.02] }));
  pushPart(b, 'weaponAccentGlow', makeBox(0.012, 0.005, 0.022, { pos: [0, 0.056, 0.088] }));

  return {
    id: 'blaster',
    staticMeshes: finalizeBuckets(b),
    triggerMesh,
    triggerPivot: [0, -0.032, 0.044],
    boltMeshes: [
      { materialKey: 'weaponChromeBolt', geometry: mergeParts([boltFace]) },
      { materialKey: 'weaponSteel', geometry: mergeParts([cockingKnob]) },
    ],
    boltOrigin: [0, 0, 0],
    magMeshes: [
      { materialKey: 'weaponPolymer', geometry: mergeParts([stickMag]) },
      { materialKey: 'weaponSteel', geometry: mergeParts([stickPlate]) },
      { materialKey: 'weaponBrass', geometry: mergeParts([topRound]) },
    ],
    magOrigin: [0, -0.038, -0.072],
    pumpMeshes: [],
    pumpOrigin: [0, 0, 0],
    coreMeshes: [],
    coreOrigin: [0, 0, 0],
    ventMeshes: [],
    ventOrigin: [0, 0, 0],
    muzzlePos: [0, 0.024, -0.445],
    ejectPortPos: [0.024, 0.024, -0.035],
    hipPose: { pos: [0.175, -0.158, 0.34], yaw: 0.12, roll: -0.032 },
    adsPose: { pos: [0, -0.092, 0.31] },
    armoryCameraDist: 0.72,
    handAnchors: {
      rightGrip: [0, -0.075, 0.092],
      rightGripPitch: 0.28,
      leftSupport: [0, -0.035, -0.195],
    },
  };
}

/**
 * 3. ARC-4 Combat Shotgun — Pump-action tactical 12-gauge
 */
function buildCombatShotgun(): BuiltWeaponAsset {
  const b: MaterialBuckets = {};

  // Long milled shotgun steel receiver
  pushPart(
    b,
    'weaponGunmetal',
    makeSideExtrude(
      [
        [0.145, -0.026],
        [-0.085, -0.026],
        [-0.095, 0.048],
        [0.145, 0.045],
      ],
      0.042,
      0.0045
    )
  );
  // Top Picatinny saddle rail & ghost-ring rear sight
  buildPicatinnyRailParts(-0.075, 0.12, 0.048, 0.021, 0.016).forEach((g) =>
    pushPart(b, 'weaponAnodized', g)
  );
  const rearRing = new THREE.TorusGeometry(0.011, 0.0032, 8, 16);
  bakeTransform(rearRing, { pos: [0, 0.072, 0.105] });
  pushPart(b, 'weaponSteel', rearRing);
  pushPart(b, 'weaponAnodized', makeBox(0.026, 0.014, 0.02, { pos: [0, 0.06, 0.105] }));

  // Sloped tactical stock + pistol grip neck + thick rubber recoil pad
  pushPart(
    b,
    'weaponPolymer',
    makeSideExtrude(
      [
        [0.37, -0.095],
        [0.2, -0.042],
        [0.142, -0.022],
        [0.142, 0.022],
        [0.22, 0.01],
        [0.37, 0.005],
      ],
      0.036,
      0.005
    )
  );
  pushPart(b, 'weaponRubber', makeBox(0.038, 0.102, 0.018, { pos: [0, -0.045, 0.378] }));

  // Grip neck + trigger guard + safety button
  const grip = buildGripAndGuardParts(0.14, -0.025, 0.065, 0.42);
  grip.polymer.forEach((g) => pushPart(b, 'weaponGrip', g));
  grip.frame.forEach((g) => pushPart(b, 'weaponAnodized', g));

  // Heavy 12ga barrel + perforated heat shield + full underbarrel magazine tube + breacher choke
  pushPart(b, 'weaponSteel', makeZCylinder(0.015, 0.016, 0.51, 18, [0, 0.028, -0.34]));
  // Ventilated upper heat shield
  for (let i = 0; i < 6; i++) {
    const z = -0.14 - i * 0.045;
    pushPart(b, 'weaponAnodized', makeBox(0.034, 0.014, 0.028, { pos: [0, 0.041, z] }));
  }
  pushPart(b, 'weaponAnodized', makeBox(0.035, 0.008, 0.27, { pos: [0, 0.046, -0.255] }));

  // Underbarrel tubular magazine + barrel clamp + knurled cap
  pushPart(b, 'weaponGunmetal', makeZCylinder(0.0135, 0.0135, 0.44, 16, [0, -0.002, -0.305]));
  pushPart(b, 'weaponAnodized', makeBox(0.024, 0.045, 0.02, { pos: [0, 0.013, -0.49] }));
  pushPart(b, 'weaponSteel', makeZCylinder(0.0155, 0.0155, 0.018, 12, [0, -0.002, -0.532]));

  // Breacher standoff muzzle choke with teeth
  pushPart(b, 'weaponGunmetal', makeZCylinder(0.0185, 0.0165, 0.044, 14, [0, 0.028, -0.605]));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    pushPart(
      b,
      'weaponSteel',
      makeBox(0.006, 0.006, 0.014, {
        pos: [Math.cos(a) * 0.015, 0.028 + Math.sin(a) * 0.015, -0.632],
      })
    );
  }

  // Front ramp sight with crimson fiber-optic rod
  pushPart(b, 'weaponAnodized', makeBox(0.01, 0.024, 0.024, { pos: [0, 0.052, -0.545] }));
  pushPart(b, 'weaponFiberRed', makeZCylinder(0.0025, 0.0025, 0.018, 8, [0, 0.062, -0.545]));

  // Left-flank (-X, faces camera in FPS!) 4-shell side saddle carrier with brass + crimson 12ga shells!
  pushPart(b, 'weaponPolymer', makeBox(0.008, 0.042, 0.132, { pos: [-0.024, 0.012, 0.015] }));
  for (let i = 0; i < 4; i++) {
    const sz = -0.03 + i * 0.03;
    const shellBody = new THREE.CylinderGeometry(0.009, 0.009, 0.044, 12);
    bakeTransform(shellBody, { pos: [-0.03, 0.014, sz] });
    pushPart(b, 'weaponShellHull', shellBody);
    const shellBrass = new THREE.CylinderGeometry(0.0096, 0.0096, 0.016, 12);
    bakeTransform(shellBrass, { pos: [-0.03, -0.014, sz] });
    pushPart(b, 'weaponBrass', shellBrass);
  }

  buildCrossPins(
    [
      [0, -0.014, 0.095],
      [0, -0.014, -0.02],
    ],
    0.046,
    0.0038
  ).forEach((g) => pushPart(b, 'weaponSteel', g));

  const triggerMesh = buildTriggerGeometry();

  // Right-side chrome breech bolt + handle
  const boltBody = makeBox(0.01, 0.022, 0.058, { pos: [0.019, 0.024, 0.01] });
  const boltKnob = makeBox(0.014, 0.008, 0.016, { pos: [0.026, 0.02, 0.03] });

  // Animated ribbed pump-action forend + twin steel action bars
  const pumpGrip = makeZCylinder(0.023, 0.025, 0.165, 14, [0, -0.005, 0]);
  const pumpRibs: THREE.BufferGeometry[] = [pumpGrip];
  for (let i = 0; i < 7; i++) {
    const rz = -0.066 + i * 0.022;
    pumpRibs.push(makeZCylinder(0.026, 0.026, 0.009, 14, [0, -0.005, rz]));
  }
  const actionBarL = makeBox(0.004, 0.009, 0.14, { pos: [-0.02, 0.0, 0.085] });
  const actionBarR = makeBox(0.004, 0.009, 0.14, { pos: [0.02, 0.0, 0.085] });

  // Loose 12ga shell positioned for loading-gate animation during reload
  const loadShellHull = makeZCylinder(0.0088, 0.0088, 0.046, 12, [0, -0.005, -0.01]);
  const loadShellBrass = makeZCylinder(0.0094, 0.0094, 0.016, 12, [0, -0.005, 0.02]);

  // Electric-cyan side receiver status bars + glowing muzzle shroud ring
  pushPart(b, 'weaponAccentGlow', makeBox(0.003, 0.005, 0.1, { pos: [-0.024, 0.032, -0.01] }));
  pushPart(b, 'weaponAccentGlow', makeBox(0.003, 0.005, 0.1, { pos: [0.024, 0.032, -0.01] }));
  pushPart(b, 'weaponFiberRed', makeBox(0.004, 0.007, 0.008, { pos: [0, 0.063, -0.525] }));

  return {
    id: 'scatter',
    staticMeshes: finalizeBuckets(b),
    triggerMesh,
    triggerPivot: [0, -0.025, 0.092],
    boltMeshes: [{ materialKey: 'weaponChromeBolt', geometry: mergeParts([boltBody, boltKnob]) }],
    boltOrigin: [0, 0, 0],
    magMeshes: [
      { materialKey: 'weaponShellHull', geometry: mergeParts([loadShellHull]) },
      { materialKey: 'weaponBrass', geometry: mergeParts([loadShellBrass]) },
    ],
    magOrigin: [0, -0.015, 0.0],
    pumpMeshes: [
      { materialKey: 'weaponGrip', geometry: mergeParts(pumpRibs) },
      { materialKey: 'weaponSteel', geometry: mergeParts([actionBarL, actionBarR]) },
    ],
    pumpOrigin: [0, 0, -0.255],
    coreMeshes: [],
    coreOrigin: [0, 0, 0],
    ventMeshes: [],
    ventOrigin: [0, 0, 0],
    muzzlePos: [0, 0.028, -0.635],
    ejectPortPos: [0.024, 0.026, 0.01],
    hipPose: { pos: [0.19, -0.165, 0.385], yaw: 0.105, roll: -0.026 },
    adsPose: { pos: [0, -0.072, 0.34] },
    armoryCameraDist: 0.96,
    handAnchors: {
      rightGrip: [0, -0.068, 0.145],
      rightGripPitch: 0.42,
      leftSupport: [0, -0.022, -0.255],
      leftAttachedToPump: true,
    },
  };
}

/**
 * 4. HELIO-X Precision Sniper — Long-action chassis rifle with variable scope
 */
function buildPrecisionSniper(): BuiltWeaponAsset {
  const b: MaterialBuckets = {};

  // Precision machined aluminum chassis frame + flared magwell
  pushPart(
    b,
    'weaponAnodized',
    makeSideExtrude(
      [
        [0.145, -0.026],
        [-0.25, -0.022],
        [-0.26, 0.038],
        [0.145, 0.042],
      ],
      0.042,
      0.0045
    )
  );
  // Top Picatinny action rail
  buildPicatinnyRailParts(-0.24, 0.13, 0.042, 0.022, 0.016).forEach((g) =>
    pushPart(b, 'weaponGunmetal', g)
  );

  // Skeletonized precision stock with adjustable cheek riser + rear monopod + rubber pad
  pushPart(
    b,
    'weaponGunmetal',
    makeSideExtrude(
      [
        [0.37, -0.048],
        [0.142, -0.02],
        [0.142, 0.028],
        [0.37, 0.028],
      ],
      0.028,
      0.004
    )
  );
  // Adjustable polymer cheek rest
  pushPart(b, 'weaponPolymer', makeBox(0.036, 0.022, 0.135, { pos: [0, 0.034, 0.255] }));
  pushPart(b, 'weaponSteel', makeBox(0.012, 0.028, 0.014, { pos: [0, 0.015, 0.22] }));
  pushPart(b, 'weaponSteel', makeBox(0.012, 0.028, 0.014, { pos: [0, 0.015, 0.29] }));
  pushPart(b, 'weaponRubber', makeBox(0.036, 0.092, 0.018, { pos: [0, -0.01, 0.378] }));
  // Folded monopod foot
  pushPart(b, 'weaponSteel', makeZCylinder(0.008, 0.008, 0.055, 10, [0, -0.058, 0.335]));

  // Precision vertical target grip + trigger guard
  const grip = buildGripAndGuardParts(0.115, -0.024, 0.05, 0.18);
  grip.polymer.forEach((g) => pushPart(b, 'weaponGrip', g));
  grip.frame.forEach((g) => pushPart(b, 'weaponAnodized', g));

  // Extended M-LOK precision handguard
  const hg = buildVentilatedHandguardParts(-0.43, -0.24, 0.018, 0.025, 0.024, 4);
  hg.body.forEach((g) => pushPart(b, 'weaponAnodized', g));
  hg.ribs.forEach((g) => pushPart(b, 'weaponSteel', g));

  // Folded dual bipod legs tucked neatly under front forend
  pushPart(b, 'weaponSteel', makeBox(0.038, 0.018, 0.035, { pos: [0, -0.018, -0.415] }));
  pushPart(b, 'weaponGunmetal', makeZCylinder(0.007, 0.007, 0.145, 10, [-0.024, -0.026, -0.34]));
  pushPart(b, 'weaponGunmetal', makeZCylinder(0.007, 0.007, 0.145, 10, [0.024, -0.026, -0.34]));
  pushPart(b, 'weaponRubber', makeZCylinder(0.01, 0.01, 0.024, 10, [-0.024, -0.026, -0.265]));
  pushPart(b, 'weaponRubber', makeZCylinder(0.01, 0.01, 0.024, 10, [0.024, -0.026, -0.265]));

  // Long fluted heavy match bull barrel + twin-chamber tank muzzle brake
  pushPart(b, 'weaponSteel', makeZCylinder(0.0125, 0.0155, 0.56, 18, [0, 0.024, -0.49]));
  pushPart(b, 'weaponGunmetal', makeBox(0.044, 0.028, 0.072, { pos: [0, 0.024, -0.785] }));
  pushPart(b, 'weaponSteel', makeBox(0.048, 0.03, 0.01, { pos: [0, 0.024, -0.752] }));
  pushPart(b, 'weaponSteel', makeBox(0.048, 0.03, 0.01, { pos: [0, 0.024, -0.785] }));
  pushPart(b, 'weaponSteel', makeBox(0.048, 0.03, 0.01, { pos: [0, 0.024, -0.818] }));

  // Full 34mm Variable Telescopic Rifle Scope + Dual CNC Rings + Turrets + Sunshade
  const scopeY = 0.098;
  // Two CNC scope rings
  for (const rz of [-0.095, 0.035]) {
    pushPart(b, 'weaponGunmetal', makeBox(0.034, 0.032, 0.024, { pos: [0, 0.068, rz] }));
    pushPart(b, 'weaponAnodized', makeZCylinder(0.022, 0.022, 0.026, 18, [0, scopeY, rz]));
    pushPart(b, 'weaponSteel', makeBox(0.048, 0.008, 0.008, { pos: [0, scopeY, rz] }));
  }
  // Main 34mm optical tube
  pushPart(b, 'weaponAnodized', makeZCylinder(0.0175, 0.0175, 0.24, 20, [0, scopeY, -0.02]));
  // Tapered front objective bell + sunshade hood
  pushPart(b, 'weaponAnodized', makeZCylinder(0.026, 0.0175, 0.052, 24, [0, scopeY, -0.155]));
  pushPart(b, 'weaponGunmetal', makeZCylinder(0.0275, 0.027, 0.062, 24, [0, scopeY, -0.205]));
  // Tapered rear ocular bell + diopter ring
  pushPart(b, 'weaponAnodized', makeZCylinder(0.0175, 0.0225, 0.05, 22, [0, scopeY, 0.11]));
  pushPart(b, 'weaponPolymer', makeZCylinder(0.0235, 0.0235, 0.022, 22, [0, scopeY, 0.14]));

  // Turret saddle + elevation, windage, parallax knurled turrets + throw lever
  pushPart(b, 'weaponAnodized', makeBox(0.038, 0.038, 0.042, { pos: [0, scopeY, -0.032] }));
  const elevTurret = new THREE.CylinderGeometry(0.014, 0.014, 0.02, 16);
  bakeTransform(elevTurret, { pos: [0, scopeY + 0.026, -0.032] });
  pushPart(b, 'weaponSteel', elevTurret);

  const windTurret = new THREE.CylinderGeometry(0.012, 0.012, 0.018, 16);
  windTurret.rotateZ(Math.PI / 2);
  bakeTransform(windTurret, { pos: [0.026, scopeY, -0.032] });
  pushPart(b, 'weaponSteel', windTurret);

  const paraTurret = new THREE.CylinderGeometry(0.013, 0.013, 0.016, 16);
  paraTurret.rotateZ(Math.PI / 2);
  bakeTransform(paraTurret, { pos: [-0.025, scopeY, -0.032] });
  pushPart(b, 'weaponSteel', paraTurret);
  // Magnification throw lever
  pushPart(b, 'weaponSteel', makeBox(0.006, 0.022, 0.008, { pos: [-0.018, scopeY + 0.016, 0.088], rot: [0, 0, 0.55] }));

  // Coated optical objective & ocular glass discs + crisp cross-hair reticle
  pushPart(b, 'weaponScopeGlass', makeZCylinder(0.0225, 0.0225, 0.003, 22, [0, scopeY, -0.21]));
  pushPart(b, 'weaponScopeGlass', makeZCylinder(0.0185, 0.0185, 0.003, 22, [0, scopeY, 0.142]));
  pushPart(b, 'weaponReticleCrisp', makeBox(0.02, 0.0007, 0.0007, { pos: [0, scopeY, 0.08] }));
  pushPart(b, 'weaponReticleCrisp', makeBox(0.0007, 0.02, 0.0007, { pos: [0, scopeY, 0.08] }));

  buildCrossPins(
    [
      [0, -0.012, 0.105],
      [0, -0.012, -0.085],
    ],
    0.046,
    0.004
  ).forEach((g) => pushPart(b, 'weaponSteel', g));

  const triggerMesh = buildTriggerGeometry();

  // Polished stainless bolt + swept bolt handle & oversized tactical knob
  const boltCyl = makeZCylinder(0.011, 0.011, 0.085, 14, [0.008, 0.024, 0.0]);
  const handleArm = makeBox(0.034, 0.007, 0.009, { pos: [0.026, 0.018, 0.055], rot: [0, 0.25, -0.45] });
  const handleKnob = new THREE.SphereGeometry(0.0105, 12, 12);
  bakeTransform(handleKnob, { pos: [0.042, 0.008, 0.062] });

  // Compact 5-round precision detachable box magazine
  const sniperMag = makeBox(0.026, 0.072, 0.078, { pos: [0, -0.034, 0.0] });
  const sniperMagBase = makeBox(0.03, 0.012, 0.084, { pos: [0, -0.072, 0.0] });
  const brassCart = makeZCylinder(0.0055, 0.0055, 0.06, 10, [0, 0.005, 0.0]);

  // Electric-cyan rail capacitor strips along precision barrel shroud
  pushPart(b, 'weaponAccentGlow', makeBox(0.003, 0.0045, 0.16, { pos: [-0.024, 0.032, -0.24] }));
  pushPart(b, 'weaponAccentGlow', makeBox(0.003, 0.0045, 0.16, { pos: [0.024, 0.032, -0.24] }));
  pushPart(b, 'weaponAccentGlow', makeBox(0.003, 0.0045, 0.12, { pos: [-0.023, 0.036, 0.02] }));

  return {
    id: 'rail',
    staticMeshes: finalizeBuckets(b),
    triggerMesh,
    triggerPivot: [0, -0.024, 0.078],
    boltMeshes: [
      { materialKey: 'weaponChromeBolt', geometry: mergeParts([boltCyl, handleArm]) },
      { materialKey: 'weaponAnodized', geometry: mergeParts([handleKnob]) },
    ],
    boltOrigin: [0, 0, 0],
    magMeshes: [
      { materialKey: 'weaponGunmetal', geometry: mergeParts([sniperMag]) },
      { materialKey: 'weaponRubber', geometry: mergeParts([sniperMagBase]) },
      { materialKey: 'weaponBrass', geometry: mergeParts([brassCart]) },
    ],
    magOrigin: [0, -0.032, -0.028],
    pumpMeshes: [],
    pumpOrigin: [0, 0, 0],
    coreMeshes: [],
    coreOrigin: [0, 0, 0],
    ventMeshes: [],
    ventOrigin: [0, 0, 0],
    muzzlePos: [0, 0.024, -0.825],
    ejectPortPos: [0.024, 0.026, -0.01],
    hipPose: { pos: [0.195, -0.17, 0.4], yaw: 0.095, roll: -0.022 },
    adsPose: { pos: [0, -scopeY, 0.30] },
    armoryCameraDist: 1.24,
    handAnchors: {
      rightGrip: [0, -0.068, 0.125],
      rightGripPitch: 0.18,
      leftSupport: [0, -0.032, -0.29],
    },
  };
}

/**
 * 5. TITAN-7 Energy Rifle — Industrial directed-energy weapon
 */
function buildEnergyRifle(): BuiltWeaponAsset {
  const b: MaterialBuckets = {};

  // Sculpted angular heavy exoskeleton frame with real open side containment chamber window (-0.20..-0.08)
  pushPart(
    b,
    'weaponAnodized',
    makeSideExtrude(
      [
        [0.16, -0.034],
        [-0.082, -0.034],
        [-0.082, 0.05],
        [0.16, 0.052],
      ],
      0.052,
      0.0055
    )
  );
  // Front collar + upper dorsal spine + lower belly framing open plasma chamber window
  pushPart(b, 'weaponAnodized', makeBox(0.052, 0.08, 0.072, { pos: [0, 0.008, -0.236] }));
  pushPart(b, 'weaponAnodized', makeBox(0.05, 0.02, 0.128, { pos: [0, 0.041, -0.14] }));
  pushPart(b, 'weaponAnodized', makeBox(0.05, 0.028, 0.128, { pos: [0, -0.019, -0.14] }));
  // Armored heavy stock + cheek bolster + thick shock buttpad
  pushPart(
    b,
    'weaponPolymer',
    makeSideExtrude(
      [
        [0.34, -0.072],
        [0.155, -0.03],
        [0.155, 0.042],
        [0.34, 0.036],
      ],
      0.046,
      0.006
    )
  );
  pushPart(b, 'weaponRubber', makeBox(0.048, 0.105, 0.02, { pos: [0, -0.018, 0.348] }));

  // Heavy lower pistol grip + wide armored trigger guard
  const grip = buildGripAndGuardParts(0.112, -0.034, 0.042, 0.3);
  grip.polymer.forEach((g) => pushPart(b, 'weaponGrip', g));
  grip.frame.forEach((g) => pushPart(b, 'weaponGunmetal', g));

  // Dorsal armored optical prism housing + carry bridge
  pushPart(
    b,
    'weaponGunmetal',
    makeSideExtrude(
      [
        [0.09, 0.05],
        [-0.14, 0.05],
        [-0.11, 0.092],
        [0.06, 0.092],
      ],
      0.038,
      0.004
    )
  );
  buildPicatinnyRailParts(-0.1, 0.05, 0.092, 0.022, 0.016).forEach((g) =>
    pushPart(b, 'weaponAnodized', g)
  );
  // Prism lens window
  pushPart(b, 'weaponScopeGlass', makeBox(0.024, 0.022, 0.003, { pos: [0, 0.073, 0.055] }));
  pushPart(b, 'weaponScopeGlass', makeBox(0.024, 0.022, 0.003, { pos: [0, 0.073, -0.095] }));
  pushPart(b, 'weaponReticleCrisp', makeBox(0.012, 0.0008, 0.0008, { pos: [0, 0.073, -0.01] }));
  pushPart(b, 'weaponReticleCrisp', makeBox(0.0008, 0.012, 0.0008, { pos: [0, 0.073, -0.01] }));

  // Forward twin-rail magnetic accelerator shroud + tungsten busbars
  pushPart(b, 'weaponGunmetal', makeBox(0.054, 0.02, 0.31, { pos: [0, 0.044, -0.37] }));
  pushPart(b, 'weaponGunmetal', makeBox(0.052, 0.02, 0.29, { pos: [0, -0.004, -0.36] }));
  // Twin left/right accelerator induction rails framing dark core gap
  pushPart(b, 'weaponTitaniumWarm', makeBox(0.012, 0.018, 0.32, { pos: [-0.024, 0.02, -0.375] }));
  pushPart(b, 'weaponTitaniumWarm', makeBox(0.012, 0.018, 0.32, { pos: [0.024, 0.02, -0.375] }));
  // Heavy twin-jaw muzzle accelerator tips
  pushPart(b, 'weaponSteel', makeBox(0.062, 0.016, 0.05, { pos: [0, 0.045, -0.54] }));
  pushPart(b, 'weaponSteel', makeBox(0.062, 0.016, 0.05, { pos: [0, -0.005, -0.54] }));

  // Side armored chamber inspection windows (recessed smoked glass framing rotating internal core)
  pushPart(b, 'weaponScopeGlass', makeBox(0.044, 0.032, 0.122, { pos: [0, 0.016, -0.14] }));

  buildCrossPins(
    [
      [0, -0.012, 0.125],
      [0, -0.012, -0.02],
      [0, 0.022, -0.24],
    ],
    0.056,
    0.0045
  ).forEach((g) => pushPart(b, 'weaponSteel', g));

  const triggerMesh = buildTriggerGeometry();

  // Subtle mechanical armature indicator on side receiver
  const chargeLatch = makeBox(0.01, 0.012, 0.042, { pos: [-0.03, 0.034, -0.04] });

  // Detachable twin-cell plasma battery capacitor magazine under forward frame
  const cellHousing = makeBox(0.044, 0.068, 0.072, { pos: [0, -0.036, 0] });
  const cylA = makeZCylinder(0.013, 0.013, 0.062, 12, [-0.012, -0.04, 0]);
  const cylB = makeZCylinder(0.013, 0.013, 0.062, 12, [0.012, -0.04, 0]);
  const busRing = makeBox(0.048, 0.012, 0.076, { pos: [0, -0.068, 0] });

  // Controlled internal plasma core inside containment chamber (rotates/pulses cleanly)
  const coreTube = makeZCylinder(0.014, 0.014, 0.12, 12, [0, 0, 0]);
  const coreRings: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.TorusGeometry(0.017, 0.0035, 8, 16);
    bakeTransform(r, { pos: [0, 0, -0.042 + i * 0.028] });
    coreRings.push(r);
  }

  // Animated lateral thermal louver vents that open on reload
  const ventPlates: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const z = -0.03 + i * 0.03;
    ventPlates.push(makeBox(0.008, 0.022, 0.018, { pos: [-0.028, 0.026, z], rot: [0, 0.25, 0] }));
    ventPlates.push(makeBox(0.008, 0.022, 0.018, { pos: [0.028, 0.026, z], rot: [0, -0.25, 0] }));
  }

  // Dual-tone energy rail highlights (cyan telemetry + orange containment accents)
  pushPart(b, 'weaponAccentGlow', makeBox(0.0035, 0.005, 0.15, { pos: [-0.029, 0.042, -0.14] }));
  pushPart(b, 'weaponAccentGlow', makeBox(0.0035, 0.005, 0.15, { pos: [0.029, 0.042, -0.14] }));
  pushPart(b, 'weaponFiberRed', makeBox(0.008, 0.006, 0.04, { pos: [0, 0.056, -0.49] }));

  return {
    id: 'cannon',
    staticMeshes: finalizeBuckets(b),
    triggerMesh,
    triggerPivot: [0, -0.034, 0.072],
    boltMeshes: [{ materialKey: 'weaponSteel', geometry: mergeParts([chargeLatch]) }],
    boltOrigin: [0, 0, 0],
    magMeshes: [
      { materialKey: 'weaponPolymer', geometry: mergeParts([cellHousing]) },
      { materialKey: 'weaponTitaniumWarm', geometry: mergeParts([cylA, cylB]) },
      { materialKey: 'weaponSteel', geometry: mergeParts([busRing]) },
    ],
    magOrigin: [0, -0.035, -0.08],
    pumpMeshes: [],
    pumpOrigin: [0, 0, 0],
    coreMeshes: [
      { materialKey: 'weaponEnergyCell', geometry: mergeParts([coreTube]) },
      { materialKey: 'weaponBrass', geometry: mergeParts(coreRings) },
    ],
    coreOrigin: [0, 0.018, -0.14],
    ventMeshes: [{ materialKey: 'weaponSteel', geometry: mergeParts(ventPlates) }],
    ventOrigin: [0, 0, -0.08],
    muzzlePos: [0, 0.02, -0.565],
    ejectPortPos: [0.03, 0.026, -0.08],
    hipPose: { pos: [0.19, -0.165, 0.375], yaw: 0.12, roll: -0.028 },
    adsPose: { pos: [0, -0.074, 0.34] },
    armoryCameraDist: 0.94,
    handAnchors: {
      rightGrip: [0, -0.078, 0.125],
      rightGripPitch: 0.3,
      leftSupport: [0, -0.024, -0.245],
    },
  };
}

let cachedAssets: Record<WeaponId, BuiltWeaponAsset> | null = null;

export function getWeaponAsset(weaponId: WeaponId): BuiltWeaponAsset {
  if (!cachedAssets) {
    cachedAssets = {
      pulse: buildAssaultRifle(),
      blaster: buildTacticalSmg(),
      scatter: buildCombatShotgun(),
      rail: buildPrecisionSniper(),
      cannon: buildEnergyRifle(),
    };
  }
  return cachedAssets[weaponId];
}

export function disposeAllWeaponAssets(): void {
  if (!cachedAssets) return;
  for (const asset of Object.values(cachedAssets)) {
    asset.triggerMesh.dispose();
    for (const m of [
      ...asset.staticMeshes,
      ...asset.boltMeshes,
      ...asset.magMeshes,
      ...asset.pumpMeshes,
      ...asset.coreMeshes,
      ...asset.ventMeshes,
    ]) {
      m.geometry.dispose();
    }
  }
  cachedAssets = null;
}
