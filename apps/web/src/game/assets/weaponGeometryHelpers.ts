import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface GeomTransform {
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
}

/**
 * Applies position, Euler rotation, and scale directly into geometry vertices.
 */
export function bakeTransform(geom: THREE.BufferGeometry, t: GeomTransform): THREE.BufferGeometry {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(t.rot?.[0] ?? 0, t.rot?.[1] ?? 0, t.rot?.[2] ?? 0, 'XYZ')
  );
  m.compose(
    new THREE.Vector3(t.pos?.[0] ?? 0, t.pos?.[1] ?? 0, t.pos?.[2] ?? 0),
    q,
    new THREE.Vector3(t.scale?.[0] ?? 1, t.scale?.[1] ?? 1, t.scale?.[2] ?? 1)
  );
  geom.applyMatrix4(m);
  return geom;
}

/**
 * Merges a list of procedural sub-geometries cleanly into one non-indexed draw call
 * and disposes the intermediate input geometries.
 */
export function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const valid: THREE.BufferGeometry[] = [];
  for (const src of parts) {
    const g = src.index ? src.toNonIndexed() : src.clone();
    src.dispose();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes such as tangent if inconsistent
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    valid.push(g);
  }
  if (valid.length === 0) {
    return new THREE.BoxGeometry(0.001, 0.001, 0.001);
  }
  const merged = mergeGeometries(valid, false);
  for (const g of valid) g.dispose();
  if (!merged) {
    return new THREE.BoxGeometry(0.001, 0.001, 0.001);
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Creates a chamfered 2D silhouette extruded symmetrically along X (side profile in ZY).
 * Points are specified in [z, y] coordinates where -Z is downrange.
 */
export function makeSideExtrude(
  zyPoints: Array<[number, number]>,
  thicknessX: number,
  bevel = 0.004,
  bevelSegments = 2
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  zyPoints.forEach(([z, y], idx) => {
    // Shape X maps to -Z after rotateY(PI/2), so invert Z here so shape coords match world [z, y]
    const sx = -z;
    if (idx === 0) shape.moveTo(sx, y);
    else shape.lineTo(sx, y);
  });
  shape.closePath();

  const innerDepth = Math.max(0.002, thicknessX - bevel * 2);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
    curveSegments: 6,
  });
  // Center extrusion along X before rotating
  geom.translate(0, 0, -innerDepth * 0.5);
  geom.rotateY(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a Z-aligned cylinder (length along Z).
 */
export function makeZCylinder(
  rFront: number,
  rBack: number,
  lengthZ: number,
  radialSegments = 16,
  pos?: [number, number, number]
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rFront, rBack, lengthZ, radialSegments);
  g.rotateX(Math.PI / 2);
  if (pos) bakeTransform(g, { pos });
  return g;
}

/**
 * Creates a beveled box cleanly centered or positioned.
 */
export function makeBox(
  w: number,
  h: number,
  d: number,
  t?: GeomTransform
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (t) bakeTransform(g, t);
  return g;
}

/**
 * Builds a Picatinny MIL-STD-1913 style rail spanning [zStart, zEnd] at yBase.
 */
export function buildPicatinnyRailParts(
  zStart: number,
  zEnd: number,
  yBase: number,
  widthX = 0.024,
  toothPitch = 0.015
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const zMin = Math.min(zStart, zEnd);
  const zMax = Math.max(zStart, zEnd);
  const len = zMax - zMin;
  const midZ = (zMin + zMax) * 0.5;

  // Lower stem & dovetail spline
  parts.push(makeBox(widthX * 0.68, 0.006, len, { pos: [0, yBase + 0.003, midZ] }));
  parts.push(makeBox(widthX, 0.0035, len, { pos: [0, yBase + 0.0065, midZ] }));

  // Individual transverse rail lugs
  const count = Math.max(2, Math.floor(len / toothPitch));
  for (let i = 0; i < count; i++) {
    const z = zMin + (i + 0.5) * (len / count);
    parts.push(makeBox(widthX * 1.04, 0.0045, toothPitch * 0.56, { pos: [0, yBase + 0.0095, z] }));
  }
  return parts;
}

/**
 * Adds steel receiver takedown pins / Torx screw heads at given [x, y, z] locations.
 */
export function buildCrossPins(
  positions: Array<[number, number, number]>,
  widthX: number,
  radius = 0.0042
): THREE.BufferGeometry[] {
  return positions.map(([x, y, z]) => {
    const g = new THREE.CylinderGeometry(radius, radius, widthX, 10);
    g.rotateZ(Math.PI / 2);
    return bakeTransform(g, { pos: [x, y, z] });
  });
}

/**
 * Builds an octagonal ventilated handguard shroud around the barrel.
 */
export function buildVentilatedHandguardParts(
  zFront: number,
  zRear: number,
  yCenter: number,
  halfW: number,
  halfH: number,
  ribCount: number
): { body: THREE.BufferGeometry[]; ribs: THREE.BufferGeometry[] } {
  const body: THREE.BufferGeometry[] = [];
  const ribs: THREE.BufferGeometry[] = [];
  const len = Math.abs(zRear - zFront);
  const midZ = (zFront + zRear) * 0.5;

  // Barrel nut collar at receiver junction
  body.push(makeZCylinder(halfW * 0.94, halfW * 0.98, 0.032, 16, [0, yCenter, zRear - 0.016]));
  // Top & bottom continuous guard bridges
  body.push(makeBox(halfW * 1.35, 0.012, len, { pos: [0, yCenter + halfH - 0.006, midZ] }));
  body.push(makeBox(halfW * 1.25, 0.013, len, { pos: [0, yCenter - halfH + 0.006, midZ] }));
  // Front retaining cap
  body.push(makeBox(halfW * 1.8, halfH * 1.8, 0.014, { pos: [0, yCenter, zFront + 0.007] }));

  // Slotted side armor strakes separated by M-LOK / cooling gaps
  const segLen = (len - 0.04) / ribCount;
  for (let i = 0; i < ribCount; i++) {
    const z = zFront + 0.02 + (i + 0.5) * segLen;
    const wSeg = segLen * 0.64;
    for (const side of [-1, 1]) {
      body.push(
        makeBox(0.007, halfH * 0.55, wSeg, {
          pos: [side * (halfW - 0.004), yCenter + halfH * 0.38, z],
        })
      );
      body.push(
        makeBox(0.007, halfH * 0.55, wSeg, {
          pos: [side * (halfW - 0.004), yCenter - halfH * 0.34, z],
        })
      );
    }
    // Exposed steel cooling collar between slots
    ribs.push(makeZCylinder(halfW * 0.68, halfW * 0.68, segLen * 0.25, 12, [0, yCenter, z]));
  }
  return { body, ribs };
}

/**
 * Builds an ergonomic textured pistol grip + trigger guard assembly.
 */
export function buildGripAndGuardParts(
  gripTopZ: number,
  gripTopY: number,
  guardFrontZ: number,
  gripAngleRad = 0.34
): { polymer: THREE.BufferGeometry[]; frame: THREE.BufferGeometry[] } {
  const polymer: THREE.BufferGeometry[] = [];
  const frame: THREE.BufferGeometry[] = [];

  // Contoured side-extruded pistol grip with integrated flared heel
  const gripProfile = makeSideExtrude(
    [
      [0.018, 0.005],
      [-0.024, 0.005],
      [-0.028, -0.022],
      [-0.024, -0.088],
      [-0.027, -0.098],
      [0.026, -0.104],
      [0.024, -0.09],
      [0.032, -0.032],
    ],
    0.03,
    0.005,
    2
  );
  bakeTransform(gripProfile, {
    pos: [0, gripTopY, gripTopZ],
    rot: [gripAngleRad, 0, 0],
  });
  polymer.push(gripProfile);

  // Trigger guard bow (bottom bar + front strut)
  const guardMidZ = (gripTopZ + guardFrontZ) * 0.5 - 0.012;
  const guardLen = Math.abs(gripTopZ - guardFrontZ) + 0.012;
  frame.push(makeBox(0.016, 0.006, guardLen, { pos: [0, gripTopY - 0.038, guardMidZ] }));
  frame.push(
    makeBox(0.016, 0.038, 0.006, {
      pos: [0, gripTopY - 0.019, guardFrontZ],
      rot: [-0.22, 0, 0],
    })
  );

  return { polymer, frame };
}

/**
 * Curved match trigger blade pivoted around [0, 0, 0] for shot pull animation.
 */
export function buildTriggerGeometry(): THREE.BufferGeometry {
  return makeSideExtrude(
    [
      [0.003, 0.004],
      [-0.004, 0.004],
      [-0.006, -0.015],
      [0.001, -0.025],
      [0.006, -0.021],
      [0.002, -0.011],
    ],
    0.006,
    0.0015,
    1
  );
}

/**
 * Builds an optical reflex sight (closed emitter tube or open hood) mounted to top rail.
 */
export function buildReflexSight(
  mountZ: number,
  railTopY: number,
  style: 'micro' | 'cqb'
): {
  housing: THREE.BufferGeometry[];
  steel: THREE.BufferGeometry[];
  glass: THREE.BufferGeometry[];
  reticle: THREE.BufferGeometry[];
} {
  const housing: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const reticle: THREE.BufferGeometry[] = [];

  if (style === 'micro') {
    const centerY = railTopY + 0.033;
    // Riser clamp base
    housing.push(makeBox(0.034, 0.014, 0.056, { pos: [0, railTopY + 0.007, mountZ] }));
    steel.push(...buildCrossPins([[0, railTopY + 0.007, mountZ - 0.014], [0, railTopY + 0.007, mountZ + 0.014]], 0.04, 0.0032));

    // See-through open-window holographic reflex sight frame (never blocks ADS view)
    housing.push(makeBox(0.0055, 0.036, 0.042, { pos: [-0.0175, centerY, mountZ] }));
    housing.push(makeBox(0.0055, 0.036, 0.042, { pos: [0.0175, centerY, mountZ] }));
    housing.push(makeBox(0.04, 0.0055, 0.042, { pos: [0, centerY + 0.018, mountZ] }));
    housing.push(makeBox(0.04, 0.006, 0.044, { pos: [0, centerY - 0.017, mountZ] }));

    // Top elevation & right windage turret caps
    const topTurret = new THREE.CylinderGeometry(0.006, 0.006, 0.007, 12);
    bakeTransform(topTurret, { pos: [0, centerY + 0.023, mountZ] });
    steel.push(topTurret);

    const sideTurret = new THREE.CylinderGeometry(0.006, 0.006, 0.007, 12);
    sideTurret.rotateZ(Math.PI / 2);
    bakeTransform(sideTurret, { pos: [0.022, centerY, mountZ] });
    steel.push(sideTurret);

    // Thin clear coated holographic glass pane
    glass.push(makeBox(0.029, 0.028, 0.0018, { pos: [0, centerY, mountZ] }));

    // Vivid red holographic center dot inside open sight window
    const dot = new THREE.SphereGeometry(0.0022, 10, 10);
    bakeTransform(dot, { pos: [0, centerY, mountZ] });
    reticle.push(dot);
    reticle.push(makeBox(0.011, 0.0009, 0.0009, { pos: [0, centerY, mountZ] }));
    reticle.push(makeBox(0.0009, 0.011, 0.0009, { pos: [0, centerY, mountZ] }));
  } else {
    // Open-hood CQB holographic window sight (for RX-12 SMG)
    const baseH = railTopY + 0.011;
    const winY = railTopY + 0.032;
    housing.push(makeBox(0.034, 0.014, 0.068, { pos: [0, railTopY + 0.007, mountZ] }));
    // Slotted protective steel shroud arching over lens
    housing.push(makeBox(0.005, 0.034, 0.044, { pos: [-0.016, winY, mountZ + 0.004] }));
    housing.push(makeBox(0.005, 0.034, 0.044, { pos: [0.016, winY, mountZ + 0.004] }));
    housing.push(makeBox(0.037, 0.005, 0.044, { pos: [0, winY + 0.017, mountZ + 0.004] }));
    // Forward battery housing bevel
    housing.push(makeBox(0.03, 0.022, 0.026, { pos: [0, baseH + 0.009, mountZ - 0.022] }));
    steel.push(...buildCrossPins([[0, railTopY + 0.007, mountZ + 0.016]], 0.04, 0.0032));

    // Coated window pane
    glass.push(makeBox(0.026, 0.024, 0.002, { pos: [0, winY, mountZ + 0.006] }));
    reticle.push(makeBox(0.008, 0.0008, 0.0008, { pos: [0, winY, mountZ + 0.005] }));
    reticle.push(makeBox(0.0008, 0.008, 0.0008, { pos: [0, winY, mountZ + 0.005] }));
  }

  return { housing, steel, glass, reticle };
}
