import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { LivingRoomScene } from './LivingRoomScene';

export type EnvironmentId = 'living_room' | 'office' | 'warehouse';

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
};

export const ENVIRONMENT_ORDER: EnvironmentId[] = ['living_room', 'office', 'warehouse'];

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

export function EnvironmentScene({ environmentId }: { environmentId: EnvironmentId }) {
  if (environmentId === 'office') return <OfficeScene />;
  if (environmentId === 'warehouse') return <WarehouseScene />;
  return <LivingRoomScene />;
}
