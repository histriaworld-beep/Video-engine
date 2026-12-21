import * as THREE from 'three';
import { PALETTE } from '/engine/materials/palette.js';

/**
 * engine/materials/materialLibrary.js
 * Shared procedural PBR-inspired NPR material library (SRGBColorSpace + gradientMap wajib).
 * Tekstur 512x512 di-cache satu kali per renderer session agar SwiftShader CPU tetap cepat.
 */

const _texCache = new Map();

function getCachedTex(key, size, drawFn, repeatX = 1, repeatY = 1) {
  const fullKey = `${key}:${size}:${repeatX}:${repeatY}`;
  if (_texCache.has(fullKey)) return _texCache.get(fullKey);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  drawFn(canvas.getContext('2d'), size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;

  _texCache.set(fullKey, tex);
  return tex;
}

export function createMaterialLibrary(grad) {
  // Beton arsitektural dengan garis formwork lift & tie-holes halus
  const concreteTex = getCachedTex('concrete_arch', 512, (ctx, s) => {
    ctx.fillStyle = PALETTE.concreteMain;
    ctx.fillRect(0, 0, s, s);

    // Variasi panel lift horizontal
    for (let y = 0; y < s; y += 64) {
      const shade = ((y / 64) % 3 === 0) ? 'rgba(255,255,255,0.08)' : 'rgba(65,60,52,0.06)';
      ctx.fillStyle = shade;
      ctx.fillRect(0, y, s, 64);
      ctx.strokeStyle = 'rgba(58,54,48,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke();
    }
    // Expansion joint vertikal tipis
    ctx.strokeStyle = 'rgba(48,46,42,0.22)';
    ctx.lineWidth = 2;
    for (let x = 0; x < s; x += 128) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, s); ctx.stroke();
    }
    // Tie-rod holes khas bendungan beton
    ctx.fillStyle = 'rgba(45,42,38,0.28)';
    for (let y = 32; y < s; y += 64) {
      for (let x = 32; x < s; x += 64) {
        ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Speckle permukaan halus
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(50,48,44,0.06)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect((i * 97) % s, (i * 193) % s, (i % 3) + 1, (i % 3) + 1);
    }
  }, 2, 2);

  // Beton abu sedang (dinding spillway / fondasi)
  const concreteDarkTex = getCachedTex('concrete_dark', 256, (ctx, s) => {
    ctx.fillStyle = PALETTE.concreteDark;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(30,36,46,0.22)';
    ctx.lineWidth = 2;
    for (let y = 0; y < s; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke();
    }
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(25,30,38,0.09)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect((i * 61) % s, (i * 131) % s, 2, 2);
    }
  }, 2, 2);

  // Batu tebing berlapis (strata diagonal natural)
  const rockTex = getCachedTex('rock_strata', 512, (ctx, s) => {
    ctx.fillStyle = PALETTE.rockBase;
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 36) {
      ctx.fillStyle = (y / 36) % 2 === 0 ? 'rgba(84,66,50,0.34)' : 'rgba(182,162,140,0.26)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s * 0.5, y + ((y / 36) % 2 ? 12 : -8));
      ctx.lineTo(s, y + 4);
      ctx.lineTo(s, y + 26);
      ctx.lineTo(s * 0.5, y + 32);
      ctx.lineTo(0, y + 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(36,28,22,0.26)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const x = (i * 43) % s;
      const y = (i * 71) % s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 28, y + 18);
      ctx.stroke();
    }
  }, 3, 2);

  // Rumput stylized bertekstur kuas
  const grassTex = getCachedTex('grass_stylized', 256, (ctx, s) => {
    ctx.fillStyle = PALETTE.grassBase;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle = i % 3 === 0 ? PALETTE.grassDark : PALETTE.grassLight;
      ctx.globalAlpha = 0.34;
      ctx.fillRect((i * 67) % s, (i * 149) % s, 3, 6);
    }
    ctx.globalAlpha = 1;
  }, 4, 6);

  // Lapisan tanah geologi (topsoil, gravel, clay)
  const soilTex = getCachedTex('soil_strata', 512, (ctx, s) => {
    ctx.fillStyle = PALETTE.soilMid;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = PALETTE.soilTop;
    ctx.fillRect(0, 0, s, s * 0.28);
    ctx.fillStyle = PALETTE.soilDeep;
    ctx.fillRect(0, s * 0.65, s, s * 0.35);
    // Kerikil / pebbles di lapisan tengah
    for (let i = 0; i < 380; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#d8c8b0' : (i % 3 === 1 ? '#5a3b22' : '#855c37');
      ctx.beginPath();
      ctx.ellipse((i * 83) % s, (i * 127) % s, 4 + (i % 6), 2.5 + (i % 4), (i % 5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 2, 1);

  // Bedrock retak bersudut
  const bedrockTex = getCachedTex('bedrock_fractured', 512, (ctx, s) => {
    ctx.fillStyle = PALETTE.bedrockBase;
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(26,32,42,0.22)' : 'rgba(115,130,150,0.14)';
      ctx.fillRect(0, y, s, 32);
    }
    ctx.strokeStyle = 'rgba(16,20,28,0.52)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 24; i++) {
      const y = (i * 41) % s;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s * 0.35, y + ((i % 2) ? 18 : -14));
      ctx.lineTo(s * 0.72, y + ((i % 3) ? -8 : 16));
      ctx.lineTo(s, y + 6);
      ctx.stroke();
    }
  }, 2, 2);

  // Aspal jalan dengan marka putus-putus & tepi bersih
  const asphaltTex = getCachedTex('asphalt_road', 256, (ctx, s) => {
    ctx.fillStyle = PALETTE.asphalt;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(8, 0, 6, s);
    ctx.fillRect(s - 14, 0, 6, s);
    ctx.fillStyle = '#f8fafc';
    for (let y = 0; y < s; y += 64) ctx.fillRect(s / 2 - 4, y + 12, 8, 30);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)';
      ctx.fillRect((i * 53) % s, (i * 97) % s, 2, 2);
    }
  }, 1, 10);

  return {
    grad,
    // Arsitektur & Sipil
    concrete: new THREE.MeshToonMaterial({ map: concreteTex, gradientMap: grad }),
    concreteLight: new THREE.MeshToonMaterial({ color: PALETTE.concreteDeck, gradientMap: grad }),
    concreteDark: new THREE.MeshToonMaterial({ map: concreteDarkTex, gradientMap: grad }),
    asphalt: new THREE.MeshToonMaterial({ map: asphaltTex, gradientMap: grad }),
    // Geologi & Alam
    rock: new THREE.MeshToonMaterial({ map: rockTex, gradientMap: grad }),
    grass: new THREE.MeshToonMaterial({ map: grassTex, gradientMap: grad }),
    soil: new THREE.MeshToonMaterial({ map: soilTex, gradientMap: grad }),
    bedrock: new THREE.MeshToonMaterial({ map: bedrockTex, gradientMap: grad }),
    riverBed: new THREE.MeshToonMaterial({ color: PALETTE.riverBed, gradientMap: grad }),
    cofferdam: new THREE.MeshToonMaterial({ color: 0xb68b5a, gradientMap: grad }),
    // Logam, Kaca & Mesin
    yellow: new THREE.MeshToonMaterial({ color: PALETTE.machineryYellow, gradientMap: grad }),
    amber: new THREE.MeshToonMaterial({ color: PALETTE.machineryAmber, gradientMap: grad }),
    orange: new THREE.MeshToonMaterial({ color: PALETTE.safetyOrange, gradientMap: grad }),
    steel: new THREE.MeshToonMaterial({ color: PALETTE.steelDark, gradientMap: grad }),
    steelMid: new THREE.MeshToonMaterial({ color: PALETTE.steelMid, gradientMap: grad }),
    steelLight: new THREE.MeshToonMaterial({ color: PALETTE.steelLight, gradientMap: grad }),
    glass: new THREE.MeshToonMaterial({ color: PALETTE.glassTint, transparent: true, opacity: 0.78, gradientMap: grad }),
    glassDark: new THREE.MeshToonMaterial({ color: PALETTE.glassDark, gradientMap: grad }),
    stripe: new THREE.MeshBasicMaterial({ color: PALETTE.stripeYellow }),
    // Efek & Indikator
    reservoir: new THREE.MeshToonMaterial({ color: PALETTE.reservoirBlue, gradientMap: grad }),
    turbineCyan: new THREE.MeshToonMaterial({ color: PALETTE.turbineCyan, gradientMap: grad }),
    grout: new THREE.MeshToonMaterial({
      color: PALETTE.groutGlow,
      emissive: PALETTE.groutGlow,
      emissiveIntensity: 0.35,
      gradientMap: grad,
    }),
    danger: new THREE.MeshBasicMaterial({ color: PALETTE.dangerRed }),
    seep: new THREE.MeshBasicMaterial({ color: PALETTE.turbineCyan }),
  };
}
