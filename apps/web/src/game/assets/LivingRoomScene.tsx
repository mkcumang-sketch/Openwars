import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function createOakFloorTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#7C5332';
  ctx.fillRect(0, 0, size, size);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const plankRows = 8;
  const plankH = size / plankRows;
  for (let row = 0; row < plankRows; row++) {
    const y = row * plankH;
    const toneShift = (rand() - 0.5) * 28;
    const r = Math.round(126 + toneShift);
    const g = Math.round(86 + toneShift * 0.72);
    const b = Math.round(52 + toneShift * 0.45);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, plankH - 1.5);

    // Subtle oak wood grain lines
    for (let i = 0; i < 42; i++) {
      const gy = y + rand() * (plankH - 3);
      ctx.fillStyle = `rgba(${Math.max(40, r - 28)},${Math.max(25, g - 20)},${Math.max(15, b - 14)},${0.14 + rand() * 0.22})`;
      ctx.fillRect(0, gy, size, 1 + (rand() > 0.75 ? 1 : 0));
    }

    // Staggered vertical plank joint
    const jointX = ((row * 173 + 90) % size);
    ctx.fillStyle = 'rgba(42, 26, 14, 0.55)';
    ctx.fillRect(jointX, y, 2, plankH);

    // Horizontal plank seam
    ctx.fillStyle = 'rgba(38, 22, 12, 0.6)';
    ctx.fillRect(0, y + plankH - 2, size, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWovenRugTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#B8A68E';
  ctx.fillRect(0, 0, size, size);

  // Subtle woven noise
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(90, 68, 48, 0.14)' : 'rgba(220, 208, 190, 0.14)';
    ctx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = 'rgba(72, 54, 38, 0.08)';
    ctx.fillRect(x, 0, 1, size);
  }

  // Geometric brown borders
  ctx.strokeStyle = '#6E523A';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, size - 28, size - 28);
  ctx.strokeStyle = '#4A3626';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, size - 56, size - 56);

  // Inner diamond pattern
  ctx.strokeStyle = 'rgba(92, 66, 44, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, 46);
  ctx.lineTo(size - 46, size / 2);
  ctx.lineTo(size / 2, size - 46);
  ctx.lineTo(46, size / 2);
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrickTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#3B3632';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const bh = size / rows;
  const bw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = ((r * 17 + c * 31) & 15) - 7;
      ctx.fillStyle = `rgb(${118 + shade},${98 + shade},${84 + shade})`;
      ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFramedArtTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const sky = ctx.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#4E5F6E');
  sky.addColorStop(1, '#C9B295');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 120);
  ctx.fillStyle = '#3F473E';
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(75, 76);
  ctx.lineTo(155, 108);
  ctx.lineTo(220, 68);
  ctx.lineTo(256, 98);
  ctx.lineTo(256, 192);
  ctx.lineTo(0, 192);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2B312B';
  ctx.fillRect(0, 138, 256, 54);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function Bookshelf({ position }: { position: [number, number, number] }) {
  const bookColors = ['#2C3B4E', '#4F5D4E', '#6B342E', '#B8AA93', '#3D3B38', '#8A6A4A'];
  return (
    <group position={position}>
      {/* Wooden cabinet backing & frame */}
      <mesh position={[0, 1.85, 0]}>
        <boxGeometry args={[2.1, 3.7, 0.48]} />
        <meshStandardMaterial color="#4A3423" roughness={0.68} metalness={0.05} />
      </mesh>
      {[0.65, 1.35, 2.05, 2.75, 3.45].map((sy, idx) => (
        <group key={sy} position={[0, sy, 0.14]}>
          <mesh>
            <boxGeometry args={[1.96, 0.05, 0.42]} />
            <meshStandardMaterial color="#5A402C" roughness={0.6} />
          </mesh>
          {idx < 4 && (
            <group position={[-0.7, 0.24, 0.04]}>
              {[0, 1, 2, 3, 4, 5, 6].map((bIdx) => (
                <mesh
                  key={bIdx}
                  position={[bIdx * 0.22 + (idx % 2) * 0.03, ((bIdx + idx) % 3) * 0.02, 0]}
                >
                  <boxGeometry args={[0.14, 0.34 + ((bIdx * 7 + idx) % 3) * 0.05, 0.24]} />
                  <meshStandardMaterial
                    color={bookColors[(bIdx + idx * 2) % bookColors.length]}
                    roughness={0.85}
                  />
                </mesh>
              ))}
            </group>
          )}
        </group>
      ))}
    </group>
  );
}

function Armchair({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Base legs */}
      {[
        [-0.4, 0.14, -0.38],
        [0.4, 0.14, -0.38],
        [-0.4, 0.14, 0.38],
        [0.4, 0.14, 0.38],
      ].map(([lx, ly, lz], i) => (
        <mesh key={i} position={[lx, ly, lz]}>
          <boxGeometry args={[0.09, 0.28, 0.09]} />
          <meshStandardMaterial color="#3B291B" roughness={0.65} />
        </mesh>
      ))}
      {/* Cushion seat */}
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[0.96, 0.28, 0.92]} />
        <meshStandardMaterial color="#6D6354" roughness={0.92} />
      </mesh>
      {/* Backrest */}
      <mesh position={[0, 0.88, -0.34]}>
        <boxGeometry args={[0.96, 0.72, 0.24]} />
        <meshStandardMaterial color="#5E5548" roughness={0.94} />
      </mesh>
      {/* Armrests */}
      <mesh position={[-0.45, 0.62, 0.04]}>
        <boxGeometry args={[0.16, 0.32, 0.82]} />
        <meshStandardMaterial color="#5E5548" roughness={0.94} />
      </mesh>
      <mesh position={[0.45, 0.62, 0.04]}>
        <boxGeometry args={[0.16, 0.32, 0.82]} />
        <meshStandardMaterial color="#5E5548" roughness={0.94} />
      </mesh>
    </group>
  );
}

/**
 * Grounded, warm-lit residential Living Room (L_LivingRoom vertical slice).
 * Optimized for integrated AMD Radeon GPUs (single cached canvas PBR textures, minimal lights).
 */
export function LivingRoomScene() {
  const fireLightRef = useRef<THREE.PointLight>(null);

  const textures = useMemo(() => {
    return {
      oak: createOakFloorTexture(),
      rug: createWovenRugTexture(),
      brick: createBrickTexture(),
      art: createFramedArtTexture(),
    };
  }, []);

  useEffect(() => {
    return () => {
      textures.oak?.dispose();
      textures.rug?.dispose();
      textures.brick?.dispose();
      textures.art?.dispose();
    };
  }, [textures]);

  useFrame(({ clock }) => {
    if (fireLightRef.current) {
      const t = clock.getElapsedTime();
      fireLightRef.current.intensity = 2.6 + Math.sin(t * 7.3) * 0.4 + Math.cos(t * 11.1) * 0.25;
    }
  });

  const roomW = 24;
  const roomD = 24;
  const roomH = 4.9;

  return (
    <group name="L_LivingRoom">
      {/* Warm Oak Hardwood Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[roomW, roomD]} />
        <meshStandardMaterial
          map={textures.oak ?? undefined}
          color="#FFFFFF"
          roughness={0.58}
          metalness={0.04}
        />
      </mesh>

      {/* Main Woven Beige/Brown Area Rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -2.5]}>
        <planeGeometry args={[7.4, 5.4]} />
        <meshStandardMaterial map={textures.rug ?? undefined} roughness={0.96} metalness={0} />
      </mesh>
      {/* Foyer Runner Rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 5.4]}>
        <planeGeometry args={[3.2, 4.6]} />
        <meshStandardMaterial map={textures.rug ?? undefined} roughness={0.96} metalness={0} />
      </mesh>

      {/* Warm Plaster Ceiling + Crown Molding */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, roomH, 0]}>
        <planeGeometry args={[roomW, roomD]} />
        <meshStandardMaterial color="#D6CEC2" roughness={0.92} />
      </mesh>

      {/* Outer Residential Walls */}
      {/* North Wall (behind fireplace) */}
      <mesh position={[0, roomH / 2, -roomD / 2]}>
        <planeGeometry args={[roomW, roomH]} />
        <meshStandardMaterial color="#C8BEB0" roughness={0.9} />
      </mesh>
      {/* South Wall (behind foyer) */}
      <mesh position={[0, roomH / 2, roomD / 2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[roomW, roomH]} />
        <meshStandardMaterial color="#BEB4A5" roughness={0.9} />
      </mesh>
      {/* West Wall (curtained windows) */}
      <mesh position={[-roomW / 2, roomH / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[roomD, roomH]} />
        <meshStandardMaterial color="#C4B9AA" roughness={0.9} />
      </mesh>
      {/* East Wall (staircase side) */}
      <mesh position={[roomW / 2, roomH / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[roomD, roomH]} />
        <meshStandardMaterial color="#C0B5A6" roughness={0.9} />
      </mesh>

      {/* Warm Timber Baseboards */}
      {[
        { pos: [0, 0.14, -roomD / 2 + 0.06] as [number, number, number], size: [roomW, 0.28, 0.1] as [number, number, number] },
        { pos: [0, 0.14, roomD / 2 - 0.06] as [number, number, number], size: [roomW, 0.28, 0.1] as [number, number, number] },
        { pos: [-roomW / 2 + 0.06, 0.14, 0] as [number, number, number], size: [0.1, 0.28, roomD] as [number, number, number] },
        { pos: [roomW / 2 - 0.06, 0.14, 0] as [number, number, number], size: [0.1, 0.28, roomD] as [number, number, number] },
      ].map((bb, i) => (
        <mesh key={i} position={bb.pos}>
          <boxGeometry args={bb.size} />
          <meshStandardMaterial color="#4B3626" roughness={0.65} />
        </mesh>
      ))}

      {/* Foyer-to-Lounge Archway (subtle framing columns left & right) */}
      <mesh position={[-5.2, roomH / 2, 3.8]}>
        <boxGeometry args={[0.45, roomH, 0.55]} />
        <meshStandardMaterial color="#B5AA9A" roughness={0.86} />
      </mesh>
      <mesh position={[5.2, roomH / 2, 3.8]}>
        <boxGeometry args={[0.45, roomH, 0.55]} />
        <meshStandardMaterial color="#B5AA9A" roughness={0.86} />
      </mesh>
      <mesh position={[0, roomH - 0.35, 3.8]}>
        <boxGeometry args={[10.85, 0.7, 0.58]} />
        <meshStandardMaterial color="#B5AA9A" roughness={0.86} />
      </mesh>

      {/* Fireplace + Hearth + Mantel + Framed Art + Flanking Bookshelves (North Wall) */}
      <group position={[0, 0, -roomD / 2 + 0.5]}>
        {/* Brick Chimney Breast */}
        <mesh position={[0, 2.45, 0]}>
          <boxGeometry args={[3.4, 4.9, 0.9]} />
          <meshStandardMaterial map={textures.brick ?? undefined} roughness={0.88} />
        </mesh>
        {/* Stone Hearth Slab */}
        <mesh position={[0, 0.1, 0.65]}>
          <boxGeometry args={[3.8, 0.2, 0.85]} />
          <meshStandardMaterial color="#59534E" roughness={0.82} />
        </mesh>
        {/* Dark Firebox Opening */}
        <mesh position={[0, 0.72, 0.42]}>
          <boxGeometry args={[1.65, 1.05, 0.15]} />
          <meshStandardMaterial color="#181311" roughness={0.95} />
        </mesh>
        {/* Glowing Fireplace Embers */}
        <mesh position={[0, 0.42, 0.45]}>
          <boxGeometry args={[1.15, 0.22, 0.22]} />
          <meshBasicMaterial color="#FF6B1A" />
        </mesh>
        <pointLight
          ref={fireLightRef}
          position={[0, 0.85, 1.1]}
          color="#FF8C3B"
          intensity={2.6}
          distance={9}
          decay={2}
        />
        {/* Wooden Mantel */}
        <mesh position={[0, 1.56, 0.52]}>
          <boxGeometry args={[3.65, 0.18, 0.42]} />
          <meshStandardMaterial color="#4B3525" roughness={0.58} />
        </mesh>
        {/* Framed Wall Art above Fireplace */}
        <group position={[0, 2.95, 0.48]}>
          <mesh>
            <boxGeometry args={[2.15, 1.62, 0.08]} />
            <meshStandardMaterial color="#3B2A1E" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0, 0.045]}>
            <planeGeometry args={[1.95, 1.42]} />
            <meshStandardMaterial map={textures.art ?? undefined} roughness={0.82} />
          </mesh>
        </group>
        {/* Built-in Bookshelves left & right */}
        <Bookshelf position={[-3.3, 0, 0.05]} />
        <Bookshelf position={[3.3, 0, 0.05]} />
      </group>

      {/* Curtained Dusk/Daylight Window (Visible left-midground) */}
      {[-7.2, -2.2].map((wz) => (
        <group key={wz} position={[-8.8, 2.35, wz]} rotation={[0, Math.PI / 2, 0]}>
          {/* Bright Dusk/Natural Daylight Pane */}
          <mesh>
            <planeGeometry args={[2.8, 2.75]} />
            <meshBasicMaterial color="#8DA7C2" />
          </mesh>
          {/* Window Frame & Mullions */}
          <mesh position={[0, 1.38, 0.04]}>
            <boxGeometry args={[3.0, 0.14, 0.1]} />
            <meshStandardMaterial color="#DDD6CA" roughness={0.6} />
          </mesh>
          <mesh position={[0, -1.38, 0.04]}>
            <boxGeometry args={[3.0, 0.14, 0.16]} />
            <meshStandardMaterial color="#DDD6CA" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[0.07, 2.75, 0.08]} />
            <meshStandardMaterial color="#DDD6CA" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.1, 0.04]}>
            <boxGeometry args={[2.8, 0.07, 0.08]} />
            <meshStandardMaterial color="#DDD6CA" roughness={0.6} />
          </mesh>
          {/* Soft Linen Curtains Left & Right */}
          <mesh position={[-1.55, 0, 0.18]}>
            <boxGeometry args={[0.62, 3.55, 0.18]} />
            <meshStandardMaterial color="#7B7266" roughness={0.95} />
          </mesh>
          <mesh position={[1.55, 0, 0.18]}>
            <boxGeometry args={[0.62, 3.55, 0.18]} />
            <meshStandardMaterial color="#7B7266" roughness={0.95} />
          </mesh>
        </group>
      ))}

      {/* Wooden Staircase along East Wall (Visible right-midground framing) */}
      <group position={[7.4, 0, -5.2]}>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} position={[0, 0.18 + i * 0.36, i * 0.54 - 2.6]}>
            <boxGeometry args={[2.4, 0.24, 0.52]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#5C3F28' : '#533824'} roughness={0.64} />
          </mesh>
        ))}
        {/* Handrail & Newel Post */}
        <mesh position={[-1.12, 1.0, -2.9]}>
          <boxGeometry args={[0.14, 1.65, 0.14]} />
          <meshStandardMaterial color="#3E2A1B" roughness={0.55} />
        </mesh>
        <mesh position={[-1.12, 2.75, 0.3]} rotation={[-0.58, 0, 0]}>
          <boxGeometry args={[0.1, 0.1, 7.6]} />
          <meshStandardMaterial color="#3E2A1B" roughness={0.5} />
        </mesh>
      </group>

      {/* Upholstered Armchairs flanking the main lounge rug */}
      <Armchair position={[-3.9, 0, -3.5]} rotationY={1.15} />
      <Armchair position={[3.8, 0, -3.5]} rotationY={-1.15} />

      {/* Low Oak Coffee Table on Main Rug */}
      <group position={[0, 0, -4.4]}>
        <mesh position={[0, 0.44, 0]}>
          <boxGeometry args={[1.95, 0.08, 1.05]} />
          <meshStandardMaterial color="#583C26" roughness={0.52} />
        </mesh>
        {[
          [-0.82, 0.22, -0.38],
          [0.82, 0.22, -0.38],
          [-0.82, 0.22, 0.38],
          [0.82, 0.22, 0.38],
        ].map(([lx, ly, lz], i) => (
          <mesh key={i} position={[lx, ly, lz]}>
            <boxGeometry args={[0.1, 0.44, 0.1]} />
            <meshStandardMaterial color="#3B291B" roughness={0.6} />
          </mesh>
        ))}
      </group>

      {/* Side Table + Glowing White Ceramic Lamp (Visible left of armchair) */}
      <group position={[-5.1, 0, -4.6]}>
        <mesh position={[0, 0.62, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.06, 16]} />
          <meshStandardMaterial color="#4D3624" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.31, 0]}>
          <cylinderGeometry args={[0.06, 0.12, 0.62, 12]} />
          <meshStandardMaterial color="#3B291B" roughness={0.6} />
        </mesh>
        {/* Ceramic Lamp Base */}
        <mesh position={[0, 0.84, 0]}>
          <cylinderGeometry args={[0.1, 0.14, 0.36, 14]} />
          <meshStandardMaterial color="#ECE7DE" roughness={0.35} />
        </mesh>
        {/* Glowing Warm Lampshade */}
        <mesh position={[0, 1.15, 0]}>
          <cylinderGeometry args={[0.2, 0.28, 0.3, 16]} />
          <meshBasicMaterial color="#FFF1D0" />
        </mesh>
        <pointLight position={[0, 1.25, 0]} color="#FFE2AE" intensity={2.1} distance={8} decay={2} />
      </group>

      {/* Overhead Brass Chandelier (Slightly lower/forward so it frames the room) */}
      <group position={[0, roomH - 1.15, -5.2]}>
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.7, 8]} />
          <meshStandardMaterial color="#8A6E3E" metalness={0.85} roughness={0.32} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.68, 0.035, 8, 24]} />
          <meshStandardMaterial color="#9E7E47" metalness={0.85} roughness={0.3} />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.68, 0.08, Math.sin(a) * 0.68]}>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshBasicMaterial color="#FFF5DC" />
            </mesh>
          );
        })}
        <pointLight position={[0, -0.3, 0]} color="#FFEBD0" intensity={3.2} distance={18} decay={1.6} />
      </group>
    </group>
  );
}
