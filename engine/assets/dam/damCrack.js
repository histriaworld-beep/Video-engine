import * as THREE from 'three';

/**
 * engine/assets/dam/damCrack.js — Dam_Crack_Asset (V7.3 Refinement)
 * - Garis retakan utama jauh lebih tipis, organik, & tidak simetris (tanpa kesan akar/petir)
 * - Cabang sekunder sangat pendek, jarang, tidak berpasangan kiri-kanan, & meruncing halus
 * - Rembesan air HANYA berupa jalur lembap/discoloration di 2 kantong bawah (tanpa bola biru melayang!)
 * - Sensor crack gauge realistis: 2 pelat baja berbaut + skala milimeter CanvasTexture + crosshair merah
 */

function rand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawTaperedCrack(ctx, points, maxWidth, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < points.length - 1; i++) {
    const t = i / Math.max(1, points.length - 2);
    const envelope = Math.pow(Math.sin(t * Math.PI), 0.75);
    const jitter = 0.7 + rand(i * 17 + maxWidth * 3) * 0.55;
    ctx.lineWidth = Math.max(0.8, maxWidth * envelope * jitter);
    ctx.beginPath();
    ctx.moveTo(points[i][0], points[i][1]);
    ctx.lineTo(points[i + 1][0], points[i + 1][1]);
    ctx.stroke();
  }
  ctx.restore();
}

function buildGaugeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ece9e2';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 92);

  // Skala milimeter vertikal (tell-tale gauge)
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  for (let x = 40; x <= 216; x += 16) {
    const tall = (x - 40) % 32 === 0;
    ctx.beginPath();
    ctx.moveTo(x, tall ? 18 : 30);
    ctx.lineTo(x, tall ? 78 : 66);
    ctx.stroke();
  }
  // Garis nol / crosshair merah tengah
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(128, 10); ctx.lineTo(128, 86); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(28, 48); ctx.lineTo(228, 48); ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCrackTextures(seed = 1, enableSeepage = true) {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size; colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size; bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size; roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e0e0e0'; rctx.fillRect(0, 0, size, size);

  // Lintasan retakan utama tipis & cenderung vertikal alami dengan deviasi kecil
  const mainPts = [];
  let cx = size * 0.50 + (rand(seed + 1) - 0.5) * 18;
  let cy = size * 0.14;
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    mainPts.push([cx, cy]);
    cx += (rand(seed * 23 + i * 5) - 0.5) * 20;
    cy += (size * 0.72) / steps + (rand(seed * 11 + i * 3) - 0.5) * 6;
  }

  // Hanya 3 cabang sekunder pendek & asimetris (menghindari pola akar pohon/petir!)
  const branches = [];
  const branchSpecs = [
    { idx: 6, dir: -1, steps: 3, baseW: 2.2 },
    { idx: 11, dir: 1, steps: 2, baseW: 1.9 },
    { idx: 16, dir: -1, steps: 3, baseW: 1.7 },
  ];
  branchSpecs.forEach((sp, bi) => {
    const start = mainPts[Math.min(sp.idx, mainPts.length - 1)];
    const pts = [start];
    let bx = start[0];
    let by = start[1];
    for (let k = 0; k < sp.steps; k++) {
      bx += sp.dir * (9 + rand(seed + bi * 19 + k * 7) * 14);
      by += 10 + rand(seed + bi * 29 + k * 11) * 16;
      pts.push([bx, by]);
    }
    branches.push({ pts, width: sp.baseW });
  });

  // Jalur lembap & discoloration mineral HANYA keluar dari 2 kantong bawah yang relevan
  if (enableSeepage) {
    [13, 17].forEach((idx, si) => {
      const [px, py] = mainPts[Math.min(idx, mainPts.length - 1)];
      const stainH = 68 + si * 28;
      const g = ctx.createLinearGradient(px, py, px, py + stainH);
      g.addColorStop(0, 'rgba(62, 68, 66, 0.34)');
      g.addColorStop(0.45, 'rgba(84, 88, 82, 0.18)');
      g.addColorStop(1, 'rgba(84, 88, 82, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(px + (si === 0 ? -3 : 4), py + stainH * 0.42, 16 + si * 4, stainH * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      // Roughness lebih licin tipis pada area basah
      rctx.fillStyle = 'rgba(95, 95, 95, 0.48)';
      rctx.beginPath();
      rctx.ellipse(px, py + stainH * 0.36, 13, stainH * 0.44, 0, 0, Math.PI * 2);
      rctx.fill();
    });
  }

  // Subtle spalled warm-grey concrete lip (menyatu dengan beton warm grey)
  drawTaperedCrack(ctx, mainPts, 10.5, '#8f8779', 0.42);
  drawTaperedCrack(ctx, mainPts, 6.2, '#544f47', 0.62);

  // Interior retakan tipis & gelap
  drawTaperedCrack(ctx, mainPts, 3.6, '#232426', 0.96);
  drawTaperedCrack(ctx, mainPts, 1.8, '#0f1012', 0.98);

  branches.forEach((b) => {
    drawTaperedCrack(ctx, b.pts, b.width + 1.8, '#7a7266', 0.35);
    drawTaperedCrack(ctx, b.pts, b.width, '#2a2b2e', 0.86);
  });

  // Bump map tipis realistis
  drawTaperedCrack(bctx, mainPts, 10, '#9c9c9c', 0.48);
  drawTaperedCrack(bctx, mainPts, 4.2, '#1c1c1c', 0.95);
  branches.forEach((b) => drawTaperedCrack(bctx, b.pts, b.width, '#303030', 0.80));

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  return { map, bumpMap, roughnessMap };
}

export function createDamCrackAsset(options = {}) {
  const {
    width = 3.2,
    height = 6.8,
    seed = 7,
    enableSeepage = true,
    showSensor = true,
    curveRadius = 0,
  } = options;

  const group = new THREE.Group();
  group.name = 'Dam_Crack_Asset';

  const { map, bumpMap, roughnessMap } = buildCrackTextures(seed, enableSeepage);
  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.10,
    roughnessMap,
    roughness: 0.93,
    metalness: 0.02,
    transparent: true,
    alphaTest: 0.03,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const geo = new THREE.PlaneGeometry(width, height, curveRadius > 0 ? 12 : 1, 1);
  if (curveRadius > 0) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const dz = Math.cos(lx / curveRadius) * curveRadius - curveRadius;
      pos.setZ(i, dz * 0.72);
    }
    geo.computeVertexNormals();
  }
  const decal = new THREE.Mesh(geo, mat);
  decal.receiveShadow = true;
  decal.renderOrder = 1;
  group.add(decal);

  // Dual-anchor tell-tale crack gauge berbaut menempel langsung di beton
  let ledMat = null;
  if (showSensor) {
    const sensor = new THREE.Group();
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.48, metalness: 0.42 });
    const boltMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.40, metalness: 0.55 });
    const gaugeMat = new THREE.MeshStandardMaterial({ map: buildGaugeTexture(), roughness: 0.65, metalness: 0.05 });
    ledMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    // Pelat kiri & kanan yang dibaut ke beton
    [-0.56, 0.56].forEach((px) => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.05), plateMat);
      plate.position.set(px, 0.45, 0.025);
      sensor.add(plate);
      // 2 baut per pelat
      [-0.10, 0.10].forEach((by) => {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 6), boltMat);
        bolt.rotation.x = Math.PI / 2;
        bolt.position.set(px, 0.45 + by, 0.035);
        sensor.add(bolt);
      });
    });

    // Pelat skala milimeter tell-tale di tengah melintasi retakan
    const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.06), gaugeMat);
    gauge.position.set(0, 0.45, 0.05);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), ledMat);
    led.position.set(0.38, 0.54, 0.085);

    sensor.add(gauge, led);
    group.add(sensor);
  }

  group.userData.update = (tSec, active = true) => {
    group.visible = active;
    if (!active) return;
    if (ledMat) {
      ledMat.color.setHex(Math.sin(tSec * 4.5) > 0 ? 0xf59e0b : 0x78350f);
    }
  };

  return group;
}
