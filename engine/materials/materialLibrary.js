import * as THREE from 'three';
import { PALETTE } from '/engine/materials/palette.js';

/**
 * engine/materials/materialLibrary.js (V7 — Premium Stylized Architectural PBR)
 * - Mengganti garis kotak beton tempelan V6 dengan variasi tonal organik & aggregate halus
 * - Konsistensi roughness/metalness lintas seluruh aset (matte beton/batu/tanah, satin logam, glossy kaca)
 * - Tekstur 512x512 di-cache sekali per sesi browser untuk kecepatan SwiftShader CPU
 */

const _texCache = new Map();

function getCachedTex(key, size, drawFn, repeatX = 1, repeatY = 1, isSRGB = true) {
  const fullKey = `${key}:${size}:${repeatX}:${repeatY}:${isSRGB}`;
  if (_texCache.has(fullKey)) return _texCache.get(fullKey);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  drawFn(canvas.getContext('2d'), size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;

  _texCache.set(fullKey, tex);
  return tex;
}

// Hash deterministik ringan untuk variasi organik tanpa Math.random()
function hash2(i, j) {
  const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createMaterialLibrary(grad) {
  // 1. Beton arsitektural organik (halus, weathered subtle blotches, zero dark grid lines!)
  const concreteTex = getCachedTex('v7_concrete_arch', 512, (ctx, s) => {
    ctx.fillStyle = '#c8bfb0';
    ctx.fillRect(0, 0, s, s);

    // Variasi tonal lembut (blotches ala architectural concrete)
    for (let i = 0; i < 65; i++) {
      const x = hash2(i, 1) * s;
      const y = hash2(i, 2) * s;
      const r = 36 + hash2(i, 3) * 85;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      const tone = i % 2 === 0 ? 'rgba(248,244,236,0.13)' : 'rgba(138,132,120,0.10)';
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(218,212,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Seam horizontal SANGAT tipis (alpha 0.08 — bukan garis tempelan gelap!)
    ctx.strokeStyle = 'rgba(72,66,58,0.13)';
    ctx.lineWidth = 2;
    for (let y = 128; y < s; y += 128) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke();
    }
    // Fine mineral aggregate speckle
    for (let i = 0; i < 2400; i++) {
      const x = hash2(i, 7) * s;
      const y = hash2(i, 9) * s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(70,66,60,0.05)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, y, 2, 2);
    }
  }, 2, 2);

  // 2. Beton abu gelap untuk abutment, training wall & struktur sekunder
  const concreteDarkTex = getCachedTex('v7_concrete_dark', 256, (ctx, s) => {
    ctx.fillStyle = '#8b95a3';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 36; i++) {
      const x = hash2(i, 4) * s;
      const y = hash2(i, 5) * s;
      const r = 24 + hash2(i, 6) * 52;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(210,218,228,0.12)' : 'rgba(42,48,58,0.13)');
      g.addColorStop(1, 'rgba(139,149,163,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }, 2, 2);

  // 3. Batu tebing berlapis alami (warm sedimentary strata)
  const rockTex = getCachedTex('v7_rock_strata', 512, (ctx, s) => {
    ctx.fillStyle = PALETTE.rockBase;
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      const amp = 8 + hash2(y, 1) * 14;
      ctx.fillStyle = (y / 32) % 2 === 0 ? 'rgba(78,60,46,0.28)' : 'rgba(186,166,142,0.24)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= s; x += 64) {
        ctx.lineTo(x, y + Math.sin(x * 0.018 + y * 0.04) * amp);
      }
      ctx.lineTo(s, y + 26);
      ctx.lineTo(0, y + 26);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(35,28,22,0.08)' : 'rgba(235,220,200,0.06)';
      ctx.fillRect(hash2(i, 11) * s, hash2(i, 12) * s, 3 + (i % 4), 2);
    }
  }, 3, 2);

  // 4. Rumput highland stylized
  const grassTex = getCachedTex('v7_grass', 256, (ctx, s) => {
    ctx.fillStyle = '#6da652';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 80; i++) {
      const x = hash2(i, 2) * s;
      const y = hash2(i, 3) * s;
      const r = 18 + hash2(i, 5) * 34;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(136,196,98,0.26)' : 'rgba(74,126,52,0.22)');
      g.addColorStop(1, 'rgba(109,166,82,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }, 5, 5);

  // 5. Lapisan tanah geologi (topsoil, gravel, clay)
  const soilTex = getCachedTex('v7_soil', 512, (ctx, s) => {
    ctx.fillStyle = PALETTE.soilMid;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = PALETTE.soilTop;
    ctx.fillRect(0, 0, s, s * 0.25);
    ctx.fillStyle = PALETTE.soilDeep;
    ctx.fillRect(0, s * 0.62, s, s * 0.38);
    for (let i = 0; i < 420; i++) {
      const x = hash2(i, 13) * s;
      const y = hash2(i, 14) * s;
      ctx.fillStyle = i % 3 === 0 ? '#d8c4a6' : (i % 3 === 1 ? '#573a22' : '#7d5532');
      ctx.beginPath();
      ctx.ellipse(x, y, 3.5 + (i % 6), 2 + (i % 4), (i % 5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 2, 1);

  // 6. Bedrock vulkanik/granit retak
  const bedrockTex = getCachedTex('v7_bedrock', 512, (ctx, s) => {
    ctx.fillStyle = '#536073';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 42; i++) {
      const x = hash2(i, 17) * s;
      const y = hash2(i, 18) * s;
      const r = 34 + hash2(i, 19) * 70;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(96,112,136,0.22)' : 'rgba(22,28,38,0.28)');
      g.addColorStop(1, 'rgba(60,69,83,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(14,18,26,0.42)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 20; i++) {
      const y = (i * 41) % s;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s * 0.35, y + ((i % 2) ? 18 : -14));
      ctx.lineTo(s * 0.72, y + ((i % 3) ? -8 : 16));
      ctx.lineTo(s, y + 6);
      ctx.stroke();
    }
  }, 2, 2);

  // 7. Aspal halus bermarka
  const asphaltTex = getCachedTex('v7_asphalt', 256, (ctx, s) => {
    ctx.fillStyle = '#3d4551';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(8, 0, 6, s);
    ctx.fillRect(s - 14, 0, 6, s);
    ctx.fillStyle = '#f8fafc';
    for (let y = 0; y < s; y += 64) ctx.fillRect(s / 2 - 4, y + 12, 8, 30);
  }, 1, 10);

  return {
    grad,
    // Arsitektur & Sipil (matte PBR)
    concrete: new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.90, metalness: 0.02 }),
    concreteLight: new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.86, metalness: 0.02 }),
    concreteDark: new THREE.MeshStandardMaterial({ map: concreteDarkTex, roughness: 0.88, metalness: 0.05 }),
    asphalt: new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.94, metalness: 0.0 }),

    // Geologi & Alam
    rock: new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.95, metalness: 0.0 }),
    grass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 }),
    soil: new THREE.MeshStandardMaterial({ map: soilTex, roughness: 0.97, metalness: 0.0 }),
    bedrock: new THREE.MeshStandardMaterial({ map: bedrockTex, roughness: 0.92, metalness: 0.04 }),
    riverBed: new THREE.MeshStandardMaterial({ color: 0xb9966c, roughness: 0.96, metalness: 0.0 }),
    cofferdam: new THREE.MeshStandardMaterial({ color: 0xad8254, roughness: 0.96, metalness: 0.0 }),

    // Logam, Kaca & Mesin Konstruksi
    yellow: new THREE.MeshStandardMaterial({ color: PALETTE.machineryYellow, roughness: 0.36, metalness: 0.18 }),
    amber: new THREE.MeshStandardMaterial({ color: PALETTE.machineryAmber, roughness: 0.40, metalness: 0.22 }),
    orange: new THREE.MeshStandardMaterial({ color: PALETTE.safetyOrange, roughness: 0.42, metalness: 0.12 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x455061, roughness: 0.52, metalness: 0.34 }),
    steelMid: new THREE.MeshStandardMaterial({ color: 0x627082, roughness: 0.46, metalness: 0.38 }),
    steelLight: new THREE.MeshStandardMaterial({ color: PALETTE.steelLight, roughness: 0.28, metalness: 0.78 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.18, metalness: 0.90 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x7ec8e8,
      roughness: 0.10,
      metalness: 0.25,
      transparent: true,
      opacity: 0.68,
    }),
    glassDark: new THREE.MeshStandardMaterial({ color: PALETTE.glassDark, roughness: 0.16, metalness: 0.30 }),
    stripe: new THREE.MeshStandardMaterial({ color: PALETTE.stripeYellow, roughness: 0.55, metalness: 0.05 }),

    // Air, Energi & Infografis
    reservoir: new THREE.MeshStandardMaterial({ color: PALETTE.reservoirBlue, roughness: 0.14, metalness: 0.18 }),
    turbineCyan: new THREE.MeshStandardMaterial({ color: 0x1cb5d4, roughness: 0.30, metalness: 0.55 }),
    generatorBlue: new THREE.MeshStandardMaterial({ color: 0x255a8a, roughness: 0.34, metalness: 0.62 }),
    grout: new THREE.MeshStandardMaterial({
      color: PALETTE.groutGlow,
      emissive: PALETTE.groutGlow,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.10,
    }),
    danger: new THREE.MeshBasicMaterial({ color: PALETTE.dangerRed }),
    seep: new THREE.MeshStandardMaterial({
      color: 0x2dd4f2,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.10,
    }),
  };
}
