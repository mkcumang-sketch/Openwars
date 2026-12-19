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
    envScene.background = new THREE.Color('#090A0C');

    const topPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFFFFF').multiplyScalar(2.4), side: THREE.DoubleSide })
    );
    topPanel.position.set(0, 7, 0);
    topPanel.rotation.x = Math.PI / 2;
    envScene.add(topPanel);

    const sideKey = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#E8ECEF').multiplyScalar(1.9), side: THREE.DoubleSide })
    );
    sideKey.position.set(7, 2.5, 4);
    sideKey.lookAt(0, 0, 0);
    envScene.add(sideKey);

    const sideRim = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 5),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#BCC2CA').multiplyScalar(1.4), side: THREE.DoubleSide })
    );
    sideRim.position.set(-7.5, 2.0, -5);
    sideRim.lookAt(0, 0, 0);
    envScene.add(sideRim);

    const groundBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ color: '#1B1D21', side: THREE.DoubleSide })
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
      color: '#17191D',
      metalness: 0.78,
      roughness: 0.36,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0025,
    }),
    hullTitanium: new THREE.MeshStandardMaterial({
      color: '#343840',
      metalness: 0.86,
      roughness: 0.28,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.002,
    }),
    hullCrimsonArmor: new THREE.MeshStandardMaterial({
      color: '#2A1619',
      metalness: 0.74,
      roughness: 0.32,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.002,
    }),
    opticGlass: new THREE.MeshBasicMaterial({
      color: '#DCE4EA',
      transparent: true,
      opacity: 0.26,
    }),
    glowCyan: new THREE.MeshBasicMaterial({ color: '#E2E8EE' }),
    glowEmerald: new THREE.MeshBasicMaterial({ color: '#10B981' }),
    glowOrange: new THREE.MeshBasicMaterial({ color: '#F59E0B' }),
    glowRed: new THREE.MeshBasicMaterial({ color: '#EF4444' }),
    glowAmber: new THREE.MeshBasicMaterial({ color: '#F59E0B' }),
    glowWhite: new THREE.MeshBasicMaterial({ color: '#FFF8EB' }),
    teamCyan: new THREE.MeshStandardMaterial({
      color: '#D4D8DE',
      emissive: '#30343B',
      metalness: 0.72,
      roughness: 0.28,
    }),
    teamCrimson: new THREE.MeshStandardMaterial({
      color: '#C8283A',
      emissive: '#470A12',
      metalness: 0.72,
      roughness: 0.28,
    }),
    teamNeutral: new THREE.MeshStandardMaterial({
      color: '#B8893A',
      emissive: '#45300F',
      metalness: 0.72,
      roughness: 0.28,
    }),
    shieldHex: new THREE.MeshBasicMaterial({
      color: '#E5E7EB',
      map: hexTexture ?? undefined,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    shieldHexRed: new THREE.MeshBasicMaterial({
      color: '#EF4444',
      map: hexTexture ?? undefined,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    shockwaveRing: new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.65,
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

    // --- AAA Weapon Materials ---
    weaponAnodized: new THREE.MeshStandardMaterial({
      color: '#22262C',
      metalness: 0.72,
      roughness: 0.38,
      roughnessMap: brushedTexture ?? undefined,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0018,
    }),
    weaponGunmetal: new THREE.MeshStandardMaterial({
      color: '#3A404A',
      metalness: 0.84,
      roughness: 0.28,
      roughnessMap: brushedTexture ?? undefined,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0022,
    }),
    weaponSteel: new THREE.MeshStandardMaterial({
      color: '#464B54',
      metalness: 0.92,
      roughness: 0.24,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0015,
    }),
    weaponChromeBolt: new THREE.MeshStandardMaterial({
      color: '#888E98',
      metalness: 0.96,
      roughness: 0.16,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.001,
    }),
    weaponPolymer: new THREE.MeshStandardMaterial({
      color: '#141517',
      metalness: 0.08,
      roughness: 0.78,
      bumpMap: stippleTexture ?? undefined,
      bumpScale: 0.0012,
    }),
    weaponGrip: new THREE.MeshStandardMaterial({
      color: '#101113',
      metalness: 0.04,
      roughness: 0.88,
      bumpMap: stippleTexture ?? undefined,
      bumpScale: 0.0042,
    }),
    weaponRubber: new THREE.MeshStandardMaterial({
      color: '#0B0C0E',
      metalness: 0.02,
      roughness: 0.95,
    }),
    weaponTitaniumWarm: new THREE.MeshStandardMaterial({
      color: '#5C574F',
      metalness: 0.88,
      roughness: 0.28,
      bumpMap: brushedTexture ?? undefined,
      bumpScale: 0.0016,
    }),
    weaponBrass: new THREE.MeshStandardMaterial({
      color: '#A98A4F',
      metalness: 0.9,
      roughness: 0.26,
    }),
    weaponShellHull: new THREE.MeshStandardMaterial({
      color: '#5A1B1E',
      metalness: 0.12,
      roughness: 0.56,
    }),
    weaponScopeGlass: new THREE.MeshPhysicalMaterial({
      color: '#121B1F',
      metalness: 0.18,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 0.95,
      transparent: true,
      opacity: 0.68,
    }),
    weaponReticleCrisp: new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.88,
    }),
    weaponFiberRed: new THREE.MeshBasicMaterial({
      color: '#DC2626',
    }),
    weaponEnergyCell: new THREE.MeshStandardMaterial({
      color: '#D98A36',
      emissive: '#B85D14',
      emissiveIntensity: 0.95,
      metalness: 0.3,
      roughness: 0.25,
    }),
    weaponMuzzleFlash: new THREE.MeshBasicMaterial({
      color: '#FFF1D0',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    gloveCloth: new THREE.MeshStandardMaterial({
      color: '#191B1E',
      metalness: 0.04,
      roughness: 0.9,
      bumpMap: stippleTexture ?? undefined,
      bumpScale: 0.0028,
    }),
    gloveLeather: new THREE.MeshStandardMaterial({
      color: '#111214',
      metalness: 0.08,
      roughness: 0.72,
    }),
    gloveArmor: new THREE.MeshStandardMaterial({
      color: '#26292E',
      metalness: 0.25,
      roughness: 0.55,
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
