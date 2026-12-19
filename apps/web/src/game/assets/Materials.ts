import * as THREE from 'three';

function createHexGridTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#00E5FF';
  ctx.lineWidth = 2;

  const r = 16;
  const h = Math.sqrt(3) * r;
  for (let row = -1; row < size / h + 2; row++) {
    for (let col = -1; col < size / (r * 1.5) + 2; col++) {
      const cx = col * r * 1.5;
      const cy = row * h + (col % 2 === 0 ? 0 : h / 2);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i;
        const px = cx + r * Math.cos(angle);
        const py = cy + r * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export interface ProceduralMaterialBank {
  hullCarbon: THREE.MeshStandardMaterial;
  hullTitanium: THREE.MeshStandardMaterial;
  hullCrimsonArmor: THREE.MeshStandardMaterial;
  opticGlass: THREE.MeshBasicMaterial;
  glowCyan: THREE.MeshBasicMaterial;
  glowEmerald: THREE.MeshBasicMaterial;
  glowOrange: THREE.MeshBasicMaterial;
  glowRed: THREE.MeshBasicMaterial;
  glowAmber: THREE.MeshBasicMaterial;
  glowWhite: THREE.MeshBasicMaterial;
  teamCyan: THREE.MeshStandardMaterial;
  teamCrimson: THREE.MeshStandardMaterial;
  teamNeutral: THREE.MeshStandardMaterial;
  shieldHex: THREE.MeshBasicMaterial;
  shieldHexRed: THREE.MeshBasicMaterial;
  shockwaveRing: THREE.MeshBasicMaterial;
  medkitRing: THREE.MeshBasicMaterial;
  hexTexture: THREE.CanvasTexture | null;
}

let cachedMaterials: ProceduralMaterialBank | null = null;

export function getProceduralMaterials(): ProceduralMaterialBank {
  if (cachedMaterials) return cachedMaterials;
  const hexTexture = createHexGridTexture();

  cachedMaterials = {
    hullCarbon: new THREE.MeshStandardMaterial({
      color: '#0D1420',
      metalness: 0.78,
      roughness: 0.3,
    }),
    hullTitanium: new THREE.MeshStandardMaterial({
      color: '#25354D',
      metalness: 0.85,
      roughness: 0.22,
    }),
    hullCrimsonArmor: new THREE.MeshStandardMaterial({
      color: '#2C111C',
      metalness: 0.75,
      roughness: 0.28,
    }),
    opticGlass: new THREE.MeshBasicMaterial({
      color: '#00E5FF',
      transparent: true,
      opacity: 0.42,
    }),
    glowCyan: new THREE.MeshBasicMaterial({ color: '#00E5FF' }),
    glowEmerald: new THREE.MeshBasicMaterial({ color: '#10F5A0' }),
    glowOrange: new THREE.MeshBasicMaterial({ color: '#FF7A00' }),
    glowRed: new THREE.MeshBasicMaterial({ color: '#FF3355' }),
    glowAmber: new THREE.MeshBasicMaterial({ color: '#FFB020' }),
    glowWhite: new THREE.MeshBasicMaterial({ color: '#E8FCFF' }),
    teamCyan: new THREE.MeshStandardMaterial({
      color: '#00B8D9',
      emissive: '#004A5E',
      metalness: 0.7,
      roughness: 0.25,
    }),
    teamCrimson: new THREE.MeshStandardMaterial({
      color: '#FF3355',
      emissive: '#5E0C1D',
      metalness: 0.7,
      roughness: 0.25,
    }),
    teamNeutral: new THREE.MeshStandardMaterial({
      color: '#FFB020',
      emissive: '#5E3D00',
      metalness: 0.7,
      roughness: 0.25,
    }),
    shieldHex: new THREE.MeshBasicMaterial({
      color: '#00E5FF',
      map: hexTexture ?? undefined,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    shieldHexRed: new THREE.MeshBasicMaterial({
      color: '#FF3355',
      map: hexTexture ?? undefined,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    shockwaveRing: new THREE.MeshBasicMaterial({
      color: '#00E5FF',
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    medkitRing: new THREE.MeshBasicMaterial({
      color: '#10F5A0',
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    hexTexture,
  };

  return cachedMaterials;
}

export function disposeProceduralMaterials(): void {
  if (!cachedMaterials) return;
  const { hexTexture, ...mats } = cachedMaterials;
  Object.values(mats).forEach((m) => m.dispose());
  hexTexture?.dispose();
  cachedMaterials = null;
}
