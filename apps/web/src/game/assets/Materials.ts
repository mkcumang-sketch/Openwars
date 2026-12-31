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
  ctx.strokeStyle = '#FFFFFF';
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

/**
 * Generates seamless directional brushed-metal bump/roughness maps for machined receivers and barrels.
 */
function createBrushedMetalTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random horizontal machining grain + subtle panel variation
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 720; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const w = 24 + rand() * 140;
    const v = Math.floor(96 + rand() * 68);
    ctx.fillStyle = `rgba(${v},${v},${v},0.34)`;
    ctx.fillRect(x, y, w, 1 + (rand() > 0.8 ? 1 : 0));
    if (x + w > size) {
      ctx.fillRect(0, y, x + w - size, 1);
    }
  }

  // Micro wear specks for realistic surface imperfection
  for (let i = 0; i < 180; i++) {
    const v = Math.floor(110 + rand() * 45);
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates diamond checkering / polymer stippling texture for grips and pump forends.
 */
function createStippleBumpTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#606060';
  ctx.fillRect(0, 0, size, size);

  const step = 8;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const offset = (y / step) % 2 === 0 ? 0 : step / 2;
      const px = (x + offset) % size;
      ctx.fillStyle = '#B8B8B8';
      ctx.beginPath();
      ctx.arc(px + 2, y + 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#383838';
      ctx.beginPath();
      ctx.arc(px + 3, y + 3, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Builds a lightweight neutral studio PMREM environment texture so PBR metallic surfaces
 * pick up crisp softbox key/rim reflections without external HDRI assets.
 */
export function createProceduralStudioEnv(renderer: THREE.WebGLRenderer): THREE.Texture | null {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#0B0E14');

    const topPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#F8FAFC').multiplyScalar(2.6), side: THREE.DoubleSide })
    );
    topPanel.position.set(0, 7, 0);
    topPanel.rotation.x = Math.PI / 2;
    envScene.add(topPanel);

    const sideKey = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFF4E4').multiplyScalar(2.2), side: THREE.DoubleSide })
    );
    sideKey.position.set(7, 2.5, 4);
    sideKey.lookAt(0, 0, 0);
    envScene.add(sideKey);

    const sideRim = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 5),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#00E5FF').multiplyScalar(1.65), side: THREE.DoubleSide })
    );
    sideRim.position.set(-7.5, 2.2, -5);
    sideRim.lookAt(0, 0, 0);
    envScene.add(sideRim);

    const warmFill = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 4),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF6B00').multiplyScalar(0.55), side: THREE.DoubleSide })
    );
    warmFill.position.set(6, -1, -6);
    warmFill.lookAt(0, 0, 0);
    envScene.add(warmFill);

    const groundBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ color: '#131A24', side: THREE.DoubleSide })
    );
    groundBounce.position.set(0, -5, 0);
    groundBounce.rotation.x = -Math.PI / 2;
    envScene.add(groundBounce);

    const target = pmrem.fromScene(envScene, 0.035);
    // Dispose temporary env scene geometries & materials immediately
    envScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
    pmrem.dispose();
    return target.texture;
  } catch {
    return null;
  }
}

export interface ProceduralMaterialBank {
  // Drone & Arena Materials (military-industrial neutral + high-contrast target accents)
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

  // AAA Weapon PBR Materials
  weaponAnodized: THREE.MeshStandardMaterial;
  weaponGunmetal: THREE.MeshStandardMaterial;
  weaponSteel: THREE.MeshStandardMaterial;
  weaponChromeBolt: THREE.MeshStandardMaterial;
  weaponPolymer: THREE.MeshStandardMaterial;
  weaponGrip: THREE.MeshStandardMaterial;
  weaponRubber: THREE.MeshStandardMaterial;
  weaponTitaniumWarm: THREE.MeshStandardMaterial;
  weaponBrass: THREE.MeshStandardMaterial;
  weaponShellHull: THREE.MeshStandardMaterial;
  weaponScopeGlass: THREE.MeshPhysicalMaterial;
  weaponReticleCrisp: THREE.MeshBasicMaterial;
  weaponFiberRed: THREE.MeshBasicMaterial;
  weaponAccentGlow: THREE.MeshStandardMaterial;
  weaponEnergyCell: THREE.MeshStandardMaterial;
  weaponMuzzleFlash: THREE.MeshBasicMaterial;
  gloveCloth: THREE.MeshStandardMaterial;
  gloveLeather: THREE.MeshStandardMaterial;
  gloveArmor: THREE.MeshStandardMaterial;

  hexTexture: THREE.CanvasTexture | null;
  brushedTexture: THREE.CanvasTexture | null;
  stippleTexture: THREE.CanvasTexture | null;
}

let cachedMaterials: ProceduralMaterialBank | null = null;

export function getProceduralMaterials(): ProceduralMaterialBank {
  if (cachedMaterials) return cachedMaterials;
  const hexTexture = createHexGridTexture();
  const brushedTexture = createBrushedMetalTexture();
  const stippleTexture = createStippleBumpTexture();

  cachedMaterials = {
    hullCarbon: new THREE.MeshStandardMaterial({
      color: '#131A24',
      metalness: 0.78,
      roughness: 0.34,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0025,
    }),
    hullTitanium: new THREE.MeshStandardMaterial({
      color: '#3A4759',
      metalness: 0.86,
      roughness: 0.26,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.002,
    }),
    hullCrimsonArmor: new THREE.MeshStandardMaterial({
      color: '#3B1B12',
      metalness: 0.76,
      roughness: 0.3,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0022,
    }),
    opticGlass: new THREE.MeshBasicMaterial({
      color: '#7DD3FC',
      transparent: true,
      opacity: 0.28,
    }),
    glowCyan: new THREE.MeshBasicMaterial({ color: '#00E5FF' }),
    glowEmerald: new THREE.MeshBasicMaterial({ color: '#10B981' }),
    glowOrange: new THREE.MeshBasicMaterial({ color: '#FF9A1F' }),
    glowRed: new THREE.MeshBasicMaterial({ color: '#FF2A2A' }),
    glowAmber: new THREE.MeshBasicMaterial({ color: '#FFB020' }),
    glowWhite: new THREE.MeshBasicMaterial({ color: '#FFFDF5' }),
    teamCyan: new THREE.MeshStandardMaterial({
      color: '#00B8D4',
      emissive: '#00566A',
      emissiveIntensity: 0.85,
      metalness: 0.76,
      roughness: 0.26,
    }),
    teamCrimson: new THREE.MeshStandardMaterial({
      color: '#FF6B00',
      emissive: '#7A2A00',
      emissiveIntensity: 0.9,
      metalness: 0.76,
      roughness: 0.26,
    }),
    teamNeutral: new THREE.MeshStandardMaterial({
      color: '#D97706',
      emissive: '#592B00',
      metalness: 0.72,
      roughness: 0.28,
    }),
    shieldHex: new THREE.MeshBasicMaterial({
      color: '#00E5FF',
      map: hexTexture ?? undefined,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    shieldHexRed: new THREE.MeshBasicMaterial({
      color: '#FF6B00',
      map: hexTexture ?? undefined,
      transparent: true,
      opacity: 0.34,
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
      color: '#10B981',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),

    // --- High-Readability Matte-Black Tactical Rifle PBR Materials ---
    weaponAnodized: new THREE.MeshStandardMaterial({
      color: '#2B313A',
      metalness: 0.72,
      roughness: 0.34,
      roughnessMap: brushedTexture ?? undefined,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0022,
    }),
    weaponGunmetal: new THREE.MeshStandardMaterial({
      color: '#4B5563',
      metalness: 0.84,
      roughness: 0.26,
      roughnessMap: brushedTexture ?? undefined,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0024,
    }),
    weaponSteel: new THREE.MeshStandardMaterial({
      color: '#6A7686',
      metalness: 0.9,
      roughness: 0.22,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0016,
    }),
    weaponChromeBolt: new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      metalness: 0.95,
      roughness: 0.14,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.001,
    }),
    weaponPolymer: new THREE.MeshStandardMaterial({
      color: '#20262E',
      metalness: 0.14,
      roughness: 0.62,
      bumpMap: stippleTexture ?? undefined,
      bumpScale: 0.0016,
    }),
    weaponGrip: new THREE.MeshStandardMaterial({
      color: '#191E26',
      metalness: 0.08,
      roughness: 0.78,
      bumpMap: stippleTexture ?? undefined,
      bumpScale: 0.0046,
    }),
    weaponRubber: new THREE.MeshStandardMaterial({
      color: '#0A0D12',
      metalness: 0.04,
      roughness: 0.94,
    }),
    weaponTitaniumWarm: new THREE.MeshStandardMaterial({
      color: '#6C6459',
      metalness: 0.88,
      roughness: 0.25,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0018,
    }),
    weaponBrass: new THREE.MeshStandardMaterial({
      color: '#C59A4A',
      metalness: 0.92,
      roughness: 0.24,
    }),
    weaponShellHull: new THREE.MeshStandardMaterial({
      color: '#9A2B14',
      metalness: 0.14,
      roughness: 0.5,
    }),
    weaponScopeGlass: new THREE.MeshPhysicalMaterial({
      color: '#082633',
      metalness: 0.18,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.96,
      transparent: true,
      opacity: 0.58,
    }),
    weaponReticleCrisp: new THREE.MeshBasicMaterial({
      color: '#FF2A2A',
      transparent: false,
    }),
    weaponFiberRed: new THREE.MeshBasicMaterial({
      color: '#FF5522',
    }),
    weaponAccentGlow: new THREE.MeshStandardMaterial({
      color: '#5B6652',
      emissive: '#3D2A14',
      emissiveIntensity: 0.45,
      metalness: 0.52,
      roughness: 0.42,
    }),
    weaponEnergyCell: new THREE.MeshStandardMaterial({
      color: '#FF8A2B',
      emissive: '#FF6B00',
      emissiveIntensity: 1.35,
      metalness: 0.3,
      roughness: 0.22,
    }),
    weaponMuzzleFlash: new THREE.MeshBasicMaterial({
      color: '#FFD27A',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    gloveCloth: new THREE.MeshStandardMaterial({
      color: '#2A313A',
      metalness: 0.08,
      roughness: 0.78,
      bumpMap: stippleTexture ?? undefined,
      bumpScale: 0.003,
    }),
    gloveLeather: new THREE.MeshStandardMaterial({
      color: '#1E232A',
      metalness: 0.14,
      roughness: 0.58,
    }),
    gloveArmor: new THREE.MeshStandardMaterial({
      color: '#46505E',
      metalness: 0.55,
      roughness: 0.34,
    }),

    hexTexture,
    brushedTexture,
    stippleTexture,
  };

  return cachedMaterials;
}

export function disposeProceduralMaterials(): void {
  if (!cachedMaterials) return;
  const { hexTexture, brushedTexture, stippleTexture, ...mats } = cachedMaterials;
  Object.values(mats).forEach((m) => m.dispose());
  hexTexture?.dispose();
  brushedTexture?.dispose();
  stippleTexture?.dispose();
  cachedMaterials = null;
}
