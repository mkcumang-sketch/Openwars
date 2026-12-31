import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { LivingRoomScene } from './LivingRoomScene';

export type EnvironmentId =
  | 'living_room'
  | 'office'
  | 'warehouse'
  | 'bedroom'
  | 'kitchen'
  | 'arena';

export interface EnvironmentMeta {
  id: EnvironmentId;
  code: string;
  name: string;
  subtitle: string;
  roomHalfBound: number;
  maxDroneRadius: number;
  minDroneRadius: number;
  fogColor: string;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  rimColor: string;
  rimIntensity: number;
}

export const ENVIRONMENTS: Record<EnvironmentId, EnvironmentMeta> = {
  living_room: {
    id: 'living_room',
    code: 'L_LivingRoom',
    name: 'Living Room',
    subtitle: 'Warm oak floor, fireplace, bookshelves & stairs',
    roomHalfBound: 10.6,
    maxDroneRadius: 8.2,
    minDroneRadius: 5.8,
    fogColor: '#2A2520',
    hemiSky: '#FFF2DC',
    hemiGround: '#3A3229',
    hemiIntensity: 0.95,
    keyColor: '#FFF1D8',
    keyIntensity: 2.1,
    rimColor: '#A6BDD4',
    rimIntensity: 0.95,
  },
  office: {
    id: 'office',
    code: 'L_Office',
    name: 'Modern Office',
    subtitle: 'Glass partitions, walnut desks & cool daylight',
    roomHalfBound: 10.8,
    maxDroneRadius: 8.6,
    minDroneRadius: 5.8,
    fogColor: '#232A32',
    hemiSky: '#E6EFFA',
    hemiGround: '#2A3038',
    hemiIntensity: 1.0,
    keyColor: '#F4F8FF',
    keyIntensity: 2.0,
    rimColor: '#98B4CE',
    rimIntensity: 1.05,
  },
  warehouse: {
    id: 'warehouse',
    code: 'L_Warehouse',
    name: 'Industrial Warehouse',
    subtitle: 'Concrete bay, steel racks & wooden crates',
    roomHalfBound: 11.4,
    maxDroneRadius: 9.2,
    minDroneRadius: 6.2,
    fogColor: '#1E2226',
    hemiSky: '#DCE2E8',
    hemiGround: '#2B2B29',
    hemiIntensity: 0.88,
    keyColor: '#FFF0CE',
    keyIntensity: 2.25,
    rimColor: '#8CA3B8',
    rimIntensity: 0.9,
  },
  bedroom: {
    id: 'bedroom',
    code: 'L_Bedroom',
    name: 'Master Bedroom',
    subtitle: 'Warm oak, layered bed, lamps & curtained window',
    roomHalfBound: 10.2,
    maxDroneRadius: 7.9,
    minDroneRadius: 5.5,
    fogColor: '#2B231D',
    hemiSky: '#FFEFD4',
    hemiGround: '#3A2E25',
    hemiIntensity: 0.96,
    keyColor: '#FFE8C2',
    keyIntensity: 2.0,
    rimColor: '#9AB2CB',
    rimIntensity: 0.88,
  },
  kitchen: {
    id: 'kitchen',
    code: 'L_Kitchen',
    name: 'Modern Kitchen',
    subtitle: 'Stone tile, marble island, stainless & pendants',
    roomHalfBound: 10.6,
    maxDroneRadius: 8.3,
    minDroneRadius: 5.6,
    fogColor: '#262A2D',
    hemiSky: '#F4F7FA',
    hemiGround: '#343638',
    hemiIntensity: 1.05,
    keyColor: '#FFFBF2',
    keyIntensity: 2.15,
    rimColor: '#A9C2D6',
    rimIntensity: 0.96,
  },
  arena: {
    id: 'arena',
    code: 'L_Arena',
    name: 'Tactical Arena',
    subtitle: 'Steel cover barriers, floodlights & long sightlines',
    roomHalfBound: 12.4,
    maxDroneRadius: 10.2,
    minDroneRadius: 6.4,
    fogColor: '#171C22',
    hemiSky: '#D8E3EE',
    hemiGround: '#24272B',
    hemiIntensity: 0.92,
    keyColor: '#FFF5E0',
    keyIntensity: 2.35,
    rimColor: '#7EA5C8',
    rimIntensity: 1.1,
  },
};

export const ENVIRONMENT_ORDER: EnvironmentId[] = [
  'living_room',
  'office',
  'warehouse',
  'bedroom',
  'kitchen',
  'arena',
];

function createTileFloorTexture(base: string, line: string, tiles: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const step = size / 4;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const shade = ((x * 7 + y * 13) % 5 - 2) * 3;
      ctx.fillStyle = `rgba(${shade > 0 ? 255 : 0},${shade > 0 ? 255 : 0},${shade > 0 ? 255 : 0},${Math.abs(shade) / 140})`;
      ctx.fillRect(x * step, y * step, step, step);
    }
  }
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(tiles, tiles);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCorrugatedTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#4A5056';
  ctx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 0, 5, size);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + 8, 0, 6, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodCrateTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#8F6A43';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#5B4024';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(size - 8, size - 8);
  ctx.stroke();
  for (let y = 24; y < size; y += 22) {
    ctx.fillStyle = 'rgba(40,25,10,0.22)';
    ctx.fillRect(10, y, size - 20, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * L_Office — Grounded Modern Office with glass partitions, walnut desks, monitors, shelving & recessed lighting.
 */
function OfficeScene() {
  const floorTex = useMemo(() => createTileFloorTexture('#464D56', '#333940', 6), []);
  useEffect(() => () => floorTex?.dispose(), [floorTex]);
  const w = 24;
  const d = 24;
  const h = 4.6;

  return (
    <group name="L_Office">
      {/* Low-pile slate office carpet tiles */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={floorTex ?? undefined} roughness={0.88} metalness={0.04} />
      </mesh>
      {/* Acoustic drop ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, h, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#D4D9DF" roughness={0.94} />
      </mesh>
      {/* Recessed ceiling LED strips */}
      {[-5.5, 0, 5.5].map((lx) => (
        <mesh key={lx} position={[lx, h - 0.04, -3.5]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.38, 12]} />
          <meshBasicMaterial color="#F1F6FC" />
        </mesh>
      ))}
      {/* Exterior Walls */}
      <mesh position={[0, h / 2, -d / 2]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#CBD2DA" roughness={0.86} />
      </mesh>
      <mesh position={[0, h / 2, d / 2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#C2C9D2" roughness={0.86} />
      </mesh>
      <mesh position={[-w / 2, h / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial color="#C5CDD6" roughness={0.86} />
      </mesh>
      <mesh position={[w / 2, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial color="#C5CDD6" roughness={0.86} />
      </mesh>
      {/* Cool Daylight Window Wall (left side) */}
      {[-5.5, 0.5, 6.5].map((wz) => (
        <mesh key={wz} position={[-w / 2 + 0.08, 2.35, wz]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[4.4, 3.0]} />
          <meshBasicMaterial color="#9BBAD6" />
        </mesh>
      ))}
      {/* Glass Conference Partitions */}
      {[-5.2, 5.2].map((gx) => (
        <group key={gx} position={[gx, 1.85, -4.5]}>
          <mesh>
            <boxGeometry args={[0.08, 3.7, 5.4]} />
            <meshPhysicalMaterial color="#A8C6DC" transparent opacity={0.22} roughness={0.08} metalness={0.1} />
          </mesh>
          <mesh position={[0, 1.85, 0]}>
            <boxGeometry args={[0.14, 0.1, 5.5]} />
            <meshStandardMaterial color="#2C323B" metalness={0.78} roughness={0.3} />
          </mesh>
        </group>
      ))}
      {/* Dark Walnut Desks + Monitors */}
      {[
        [-3.2, -6.2],
        [3.2, -6.2],
        [0, -9.2],
      ].map(([dx, dz], idx) => (
        <group key={idx} position={[dx, 0, dz]}>
          <mesh position={[0, 0.76, 0]}>
            <boxGeometry args={[2.3, 0.08, 1.05]} />
            <meshStandardMaterial color="#4A3423" roughness={0.48} metalness={0.08} />
          </mesh>
          <mesh position={[-1.05, 0.38, 0]}>
            <boxGeometry args={[0.08, 0.76, 0.92]} />
            <meshStandardMaterial color="#2B3036" metalness={0.7} roughness={0.38} />
          </mesh>
          <mesh position={[1.05, 0.38, 0]}>
            <boxGeometry args={[0.08, 0.76, 0.92]} />
            <meshStandardMaterial color="#2B3036" metalness={0.7} roughness={0.38} />
          </mesh>
          {/* Dual monitors */}
          {[-0.42, 0.42].map((mx) => (
            <group key={mx} position={[mx, 1.12, -0.25]}>
              <mesh>
                <boxGeometry args={[0.72, 0.44, 0.04]} />
                <meshStandardMaterial color="#181C20" metalness={0.65} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, 0.025]}>
                <planeGeometry args={[0.66, 0.38]} />
                <meshBasicMaterial color={idx === 2 ? '#3A5068' : '#2E4052'} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {/* Filing / Shelving Wall */}
      {[-8.2, 8.2].map((sx) => (
        <group key={sx} position={[sx, 1.6, -11.4]}>
          <mesh>
            <boxGeometry args={[3.2, 3.2, 0.6]} />
            <meshStandardMaterial color="#363D45" metalness={0.62} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.75, 0.32]}>
            <boxGeometry args={[2.8, 0.05, 0.06]} />
            <meshStandardMaterial color="#7B8694" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.2, 0.32]}>
            <boxGeometry args={[2.8, 0.05, 0.06]} />
            <meshStandardMaterial color="#7B8694" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * L_Warehouse — Concrete bay, steel shelving racks, stacked wooden crates, corrugated walls & high sunlight shafts.
 */
function WarehouseScene() {
  const concreteTex = useMemo(() => createTileFloorTexture('#57585A', '#414244', 5), []);
  const wallTex = useMemo(() => createCorrugatedTexture(), []);
  const crateTex = useMemo(() => createWoodCrateTexture(), []);
  useEffect(
    () => () => {
      concreteTex?.dispose();
      wallTex?.dispose();
      crateTex?.dispose();
    },
    [concreteTex, wallTex, crateTex]
  );

  const w = 26;
  const d = 26;
  const h = 6.2;

  return (
    <group name="L_Warehouse">
      {/* Poured concrete floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={concreteTex ?? undefined} roughness={0.82} metalness={0.08} />
      </mesh>
      {/* Safety floor lane markings */}
      {[-4.2, 4.2].map((lx) => (
        <mesh key={lx} rotation={[-Math.PI / 2, 0, 0]} position={[lx, 0.012, -2]}>
          <planeGeometry args={[0.16, 18]} />
          <meshBasicMaterial color="#C88D2A" transparent opacity={0.62} />
        </mesh>
      ))}
      {/* Corrugated metal walls */}
      <mesh position={[0, h / 2, -d / 2]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={wallTex ?? undefined} roughness={0.58} metalness={0.52} />
      </mesh>
      <mesh position={[0, h / 2, d / 2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={wallTex ?? undefined} roughness={0.58} metalness={0.52} />
      </mesh>
      <mesh position={[-w / 2, h / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial map={wallTex ?? undefined} roughness={0.58} metalness={0.52} />
      </mesh>
      <mesh position={[w / 2, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial map={wallTex ?? undefined} roughness={0.58} metalness={0.52} />
      </mesh>
      {/* Dark steel roof + clerestory high windows */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, h, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#25282C" roughness={0.75} metalness={0.4} />
      </mesh>
      {[-7, 0, 7].map((cx) => (
        <mesh key={cx} position={[cx, h - 0.85, -d / 2 + 0.1]}>
          <planeGeometry args={[4.2, 0.95]} />
          <meshBasicMaterial color="#FCE9B8" />
        </mesh>
      ))}
      {/* Angled subtle clerestory sunlight beams */}
      {[-7, 0, 7].map((bx) => (
        <mesh key={bx} position={[bx, 3.1, -8.8]} rotation={[0.52, 0, 0]}>
          <planeGeometry args={[2.8, 7.2]} />
          <meshBasicMaterial color="#FFE7B3" transparent opacity={0.055} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* Tall Steel Shelving Racks */}
      {[
        [-8.8, -5.5],
        [8.8, -5.5],
        [-8.8, 2.2],
        [8.8, 2.2],
      ].map(([rx, rz], idx) => (
        <group key={idx} position={[rx, 0, rz]}>
          {[
            [-1.2, -0.5],
            [1.2, -0.5],
            [-1.2, 0.5],
            [1.2, 0.5],
          ].map(([px, pz], i) => (
            <mesh key={i} position={[px, 2.4, pz]}>
              <boxGeometry args={[0.12, 4.8, 0.12]} />
              <meshStandardMaterial color="#3A424C" metalness={0.78} roughness={0.34} />
            </mesh>
          ))}
          {[1.3, 2.7, 4.1].map((sy) => (
            <mesh key={sy} position={[0, sy, 0]}>
              <boxGeometry args={[2.55, 0.08, 1.1]} />
              <meshStandardMaterial color="#D96B27" metalness={0.55} roughness={0.42} />
            </mesh>
          ))}
          <mesh position={[-0.4, 1.85, 0]}>
            <boxGeometry args={[1.05, 1.0, 0.9]} />
            <meshStandardMaterial map={crateTex ?? undefined} roughness={0.86} />
          </mesh>
          <mesh position={[0.45, 3.22, 0]}>
            <boxGeometry args={[0.92, 0.92, 0.85]} />
            <meshStandardMaterial map={crateTex ?? undefined} roughness={0.86} />
          </mesh>
        </group>
      ))}
      {/* Stacked Foreground/Midground Wooden Crates (visual cover depth) */}
      <mesh position={[-3.4, 0.65, -6.2]}>
        <boxGeometry args={[1.3, 1.3, 1.3]} />
        <meshStandardMaterial map={crateTex ?? undefined} roughness={0.86} />
      </mesh>
      <mesh position={[-2.1, 0.52, -6.6]}>
        <boxGeometry args={[1.04, 1.04, 1.04]} />
        <meshStandardMaterial map={crateTex ?? undefined} roughness={0.86} />
      </mesh>
      <mesh position={[-3.3, 1.72, -6.25]}>
        <boxGeometry args={[0.88, 0.88, 0.88]} />
        <meshStandardMaterial map={crateTex ?? undefined} roughness={0.86} />
      </mesh>
      <mesh position={[3.6, 0.65, -7.2]}>
        <boxGeometry args={[1.3, 1.3, 1.3]} />
        <meshStandardMaterial map={crateTex ?? undefined} roughness={0.86} />
      </mesh>
      <mesh position={[3.6, 1.68, -7.2]} rotation={[0, 0.25, 0]}>
        <boxGeometry args={[0.86, 0.86, 0.86]} />
        <meshStandardMaterial map={crateTex ?? undefined} roughness={0.86} />
      </mesh>
    </group>
  );
}

/**
 * L_Bedroom — Warm hardwood/rug, bed with headboard & layered bedding, nightstands with warm lamps, wardrobe & curtained window.
 */
function BedroomScene() {
  const floorTex = useMemo(() => createTileFloorTexture('#7E5B3A', '#624429', 6), []);
  useEffect(() => () => floorTex?.dispose(), [floorTex]);

  const w = 22;
  const d = 22;
  const h = 4.2;

  return (
    <group name="L_Bedroom">
      {/* Warm hardwood flooring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={floorTex ?? undefined} roughness={0.62} metalness={0.05} />
      </mesh>
      {/* Woven cream area rug beneath bed */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -5.8]}>
        <planeGeometry args={[7.8, 6.2]} />
        <meshStandardMaterial color="#D8CEBC" roughness={0.95} />
      </mesh>
      {/* Warm matte plaster ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, h, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#EAE3D8" roughness={0.94} />
      </mesh>
      {/* Overhead warm drum light */}
      <mesh position={[0, h - 0.12, -3.5]}>
        <cylinderGeometry args={[0.62, 0.62, 0.18, 20]} />
        <meshBasicMaterial color="#FFF4DC" />
      </mesh>
      {/* Soft sage/warm beige bedroom walls */}
      <mesh position={[0, h / 2, -d / 2]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#C8BEB0" roughness={0.88} />
      </mesh>
      <mesh position={[0, h / 2, d / 2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#BEB4A6" roughness={0.88} />
      </mesh>
      <mesh position={[-w / 2, h / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial color="#C2B8AA" roughness={0.88} />
      </mesh>
      <mesh position={[w / 2, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial color="#C2B8AA" roughness={0.88} />
      </mesh>
      {/* Baseboard trim */}
      <mesh position={[0, 0.1, -d / 2 + 0.03]}>
        <boxGeometry args={[w, 0.2, 0.06]} />
        <meshStandardMaterial color="#4A3525" roughness={0.68} />
      </mesh>

      {/* Master Bed with upholstered headboard & layered bedding */}
      <group position={[0, 0, -8.3]}>
        {/* Timber bed frame */}
        <mesh position={[0, 0.26, 0]}>
          <boxGeometry args={[3.5, 0.52, 4.1]} />
          <meshStandardMaterial color="#4D3624" roughness={0.64} />
        </mesh>
        {/* Padded linen headboard */}
        <mesh position={[0, 1.15, -2.0]}>
          <boxGeometry args={[3.7, 1.8, 0.18]} />
          <meshStandardMaterial color="#6F675C" roughness={0.88} />
        </mesh>
        {/* White mattress & fitted sheet */}
        <mesh position={[0, 0.62, 0.02]}>
          <boxGeometry args={[3.26, 0.28, 3.85]} />
          <meshStandardMaterial color="#EFECE6" roughness={0.9} />
        </mesh>
        {/* Folded warm olive-charcoal duvet */}
        <mesh position={[0, 0.72, 0.55]}>
          <boxGeometry args={[3.32, 0.24, 2.75]} />
          <meshStandardMaterial color="#4F584A" roughness={0.92} />
        </mesh>
        {/* Accent amber throw blanket */}
        <mesh position={[0, 0.85, 1.38]}>
          <boxGeometry args={[3.34, 0.05, 0.85]} />
          <meshStandardMaterial color="#B8662E" roughness={0.9} />
        </mesh>
        {/* Pillows */}
        {[-0.85, 0.85].map((px) => (
          <mesh key={px} position={[px, 0.88, -1.42]} rotation={[0.25, 0, 0]}>
            <boxGeometry args={[1.15, 0.26, 0.58]} />
            <meshStandardMaterial color="#F6F2EB" roughness={0.92} />
          </mesh>
        ))}
      </group>

      {/* Twin Nightstands + Warm Bedside Lamps */}
      {[-2.55, 2.55].map((nx) => (
        <group key={nx} position={[nx, 0, -9.4]}>
          <mesh position={[0, 0.36, 0]}>
            <boxGeometry args={[0.92, 0.72, 0.76]} />
            <meshStandardMaterial color="#4A3422" roughness={0.58} />
          </mesh>
          {/* Brass lamp base */}
          <mesh position={[0, 0.84, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 0.26, 12]} />
            <meshStandardMaterial color="#9A7E4B" metalness={0.78} roughness={0.32} />
          </mesh>
          {/* Warm glowing shade */}
          <mesh position={[0, 1.15, 0]}>
            <cylinderGeometry args={[0.18, 0.24, 0.36, 14]} />
            <meshBasicMaterial color="#FFE6B8" />
          </mesh>
        </group>
      ))}
      {/* Single subtle warm fill point light for nightstands */}
      <pointLight position={[0, 2.2, -7.8]} intensity={1.8} distance={10} decay={2} color="#FFD9A0" />

      {/* Tall Walnut Wardrobe (right wall) */}
      <group position={[9.8, 1.55, -5.0]}>
        <mesh>
          <boxGeometry args={[0.95, 3.1, 3.4]} />
          <meshStandardMaterial color="#4A3423" roughness={0.56} />
        </mesh>
        {[-0.18, 0.18].map((hz) => (
          <mesh key={hz} position={[-0.5, -0.05, hz]}>
            <boxGeometry args={[0.04, 0.52, 0.04]} />
            <meshStandardMaterial color="#B39867" metalness={0.82} roughness={0.28} />
          </mesh>
        ))}
      </group>

      {/* Curtained Daylight Window (left wall) */}
      <group position={[-w / 2 + 0.08, 2.15, -3.5]} rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <planeGeometry args={[4.8, 2.7]} />
          <meshBasicMaterial color="#C8DEEE" />
        </mesh>
        <mesh position={[-2.25, 0, 0.06]}>
          <boxGeometry args={[0.7, 3.15, 0.12]} />
          <meshStandardMaterial color="#7B7369" roughness={0.92} />
        </mesh>
        <mesh position={[2.25, 0, 0.06]}>
          <boxGeometry args={[0.7, 3.15, 0.12]} />
          <meshStandardMaterial color="#7B7369" roughness={0.92} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * L_Kitchen — Stone tile floor, marble island counter, cabinets, stainless appliances, pendant lights & daylight window.
 */
function KitchenScene() {
  const tileTex = useMemo(() => createTileFloorTexture('#9EA2A4', '#7C8082', 6), []);
  useEffect(() => () => tileTex?.dispose(), [tileTex]);

  const w = 23;
  const d = 23;
  const h = 4.4;

  return (
    <group name="L_Kitchen">
      {/* Stone tile floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={tileTex ?? undefined} roughness={0.44} metalness={0.1} />
      </mesh>
      {/* Clean white ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, h, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#ECEEF0" roughness={0.92} />
      </mesh>
      {/* Walls */}
      <mesh position={[0, h / 2, -d / 2]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#DDE0E2" roughness={0.82} />
      </mesh>
      <mesh position={[0, h / 2, d / 2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#D4D8DB" roughness={0.82} />
      </mesh>
      <mesh position={[-w / 2, h / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial color="#D6DADF" roughness={0.82} />
      </mesh>
      <mesh position={[w / 2, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial color="#D6DADF" roughness={0.82} />
      </mesh>

      {/* Large Bright Natural Window */}
      <mesh position={[-w / 2 + 0.08, 2.35, -3.5]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[5.8, 2.6]} />
        <meshBasicMaterial color="#DCECF7" />
      </mesh>

      {/* Marble Kitchen Island Counter */}
      <group position={[0, 0, -5.6]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[4.4, 0.9, 1.55]} />
          <meshStandardMaterial color="#3D4640" roughness={0.55} />
        </mesh>
        {/* Veined marble countertop overhang */}
        <mesh position={[0, 0.95, 0.06]}>
          <boxGeometry args={[4.68, 0.1, 1.85]} />
          <meshStandardMaterial color="#E9ECEF" roughness={0.18} metalness={0.08} />
        </mesh>
        {/* Barstools */}
        {[-1.35, 0, 1.35].map((sx) => (
          <group key={sx} position={[sx, 0, 1.15]}>
            <mesh position={[0, 0.64, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.08, 14]} />
              <meshStandardMaterial color="#59402B" roughness={0.62} />
            </mesh>
            <mesh position={[0, 0.32, 0]}>
              <cylinderGeometry args={[0.04, 0.06, 0.64, 10]} />
              <meshStandardMaterial color="#2C3238" metalness={0.78} roughness={0.34} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Overhead Pendant Lights above island */}
      {[-1.4, 0, 1.4].map((px) => (
        <group key={px} position={[px, h - 1.15, -5.6]}>
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[0.014, 0.014, 1.2, 6]} />
            <meshStandardMaterial color="#25282C" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.14, 0.26, 0.24, 14]} />
            <meshStandardMaterial color="#2B3036" metalness={0.76} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshBasicMaterial color="#FFF3D2" />
          </mesh>
        </group>
      ))}

      {/* Back Wall Lower/Upper Cabinets + Range Hood */}
      <group position={[0, 0, -10.8]}>
        <mesh position={[0, 0.48, 0]}>
          <boxGeometry args={[12.4, 0.96, 1.05]} />
          <meshStandardMaterial color="#3B423D" roughness={0.54} />
        </mesh>
        <mesh position={[0, 0.98, 0]}>
          <boxGeometry args={[12.5, 0.08, 1.1]} />
          <meshStandardMaterial color="#ECEFF2" roughness={0.18} />
        </mesh>
        {/* Upper cabinets flanking hood */}
        {[-3.9, 3.9].map((cx) => (
          <mesh key={cx} position={[cx, 2.75, -0.15]}>
            <boxGeometry args={[4.4, 1.25, 0.68]} />
            <meshStandardMaterial color="#464E49" roughness={0.56} />
          </mesh>
        ))}
        {/* Stainless range hood */}
        <mesh position={[0, 2.35, -0.12]}>
          <boxGeometry args={[1.65, 0.42, 0.85]} />
          <meshStandardMaterial color="#B8C0C8" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[0, 3.25, -0.25]}>
          <boxGeometry args={[0.62, 1.45, 0.52]} />
          <meshStandardMaterial color="#B8C0C8" metalness={0.88} roughness={0.22} />
        </mesh>
        {/* Stainless Refrigerator (right end) */}
        <mesh position={[7.4, 1.25, 0.05]}>
          <boxGeometry args={[1.85, 2.5, 1.2]} />
          <meshStandardMaterial color="#A9B2BC" metalness={0.86} roughness={0.24} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * L_Arena — High-contrast tactical combat/boss arena with steel cover barriers, floodlights & long sightlines.
 */
function ArenaScene() {
  const floorTex = useMemo(() => createTileFloorTexture('#2D3238', '#1F2328', 7), []);
  useEffect(() => () => floorTex?.dispose(), [floorTex]);

  const w = 28;
  const d = 28;
  const h = 6.8;

  return (
    <group name="L_Arena">
      {/* Dark concrete deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={floorTex ?? undefined} roughness={0.78} metalness={0.14} />
      </mesh>
      {/* Center tactical ring & lane stripes */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
        <ringGeometry args={[5.8, 6.05, 48]} />
        <meshBasicMaterial color="#D96B27" transparent opacity={0.55} />
      </mesh>
      {[-6.5, 6.5].map((lx) => (
        <mesh key={lx} rotation={[-Math.PI / 2, 0, 0]} position={[lx, 0.012, -2]}>
          <planeGeometry args={[0.18, 22]} />
          <meshBasicMaterial color="#D9A13B" transparent opacity={0.45} />
        </mesh>
      ))}
      {/* Reinforced Perimeter Walls */}
      <mesh position={[0, h / 2, -d / 2]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#2C323B" roughness={0.68} metalness={0.42} />
      </mesh>
      <mesh position={[0, h / 2, d / 2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#282E36" roughness={0.68} metalness={0.42} />
      </mesh>
      <mesh position={[-w / 2, h / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial color="#2A3038" roughness={0.68} metalness={0.42} />
      </mesh>
      <mesh position={[w / 2, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[d, h]} />
        <meshStandardMaterial color="#2A3038" roughness={0.68} metalness={0.42} />
      </mesh>
      {/* Steel Overhead Roof Truss & Floodlights */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, h, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#181C21" roughness={0.82} metalness={0.4} />
      </mesh>
      {[-6.5, 0, 6.5].map((fx) => (
        <group key={fx} position={[fx, h - 0.18, -5.5]}>
          <mesh>
            <boxGeometry args={[2.4, 0.16, 0.52]} />
            <meshStandardMaterial color="#3A424D" metalness={0.78} roughness={0.32} />
          </mesh>
          <mesh position={[0, -0.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.1, 0.34]} />
            <meshBasicMaterial color="#F2F6FA" />
          </mesh>
        </group>
      ))}
      {/* Tactical Steel Cover Barriers (leaving wide central boss sightline) */}
      {[
        [-5.2, -5.8, 0.18],
        [5.2, -5.8, -0.18],
        [-7.8, 1.5, Math.PI / 2],
        [7.8, 1.5, Math.PI / 2],
      ].map(([bx, bz, ry], idx) => (
        <group key={idx} position={[bx, 0, bz]} rotation={[0, ry, 0]}>
          <mesh position={[0, 0.58, 0]}>
            <boxGeometry args={[2.8, 1.16, 0.45]} />
            <meshStandardMaterial color="#3D4652" metalness={0.7} roughness={0.38} />
          </mesh>
          <mesh position={[0, 1.18, 0]}>
            <boxGeometry args={[2.84, 0.08, 0.48]} />
            <meshStandardMaterial color="#D96B27" metalness={0.4} roughness={0.48} />
          </mesh>
        </group>
      ))}
      {/* Corner Industrial Light Pylons */}
      {[
        [-11.8, -11.8],
        [11.8, -11.8],
        [-11.8, 11.8],
        [11.8, 11.8],
      ].map(([px, pz], idx) => (
        <group key={idx} position={[px, 0, pz]}>
          <mesh position={[0, 2.8, 0]}>
            <boxGeometry args={[0.45, 5.6, 0.45]} />
            <meshStandardMaterial color="#343B44" metalness={0.76} roughness={0.36} />
          </mesh>
          <mesh position={[0, 5.3, 0]}>
            <boxGeometry args={[0.62, 0.25, 0.62]} />
            <meshBasicMaterial color="#FFAA44" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function EnvironmentScene({ environmentId }: { environmentId: EnvironmentId }) {
  if (environmentId === 'office') return <OfficeScene />;
  if (environmentId === 'warehouse') return <WarehouseScene />;
  if (environmentId === 'bedroom') return <BedroomScene />;
  if (environmentId === 'kitchen') return <KitchenScene />;
  if (environmentId === 'arena') return <ArenaScene />;
  return <LivingRoomScene />;
}
