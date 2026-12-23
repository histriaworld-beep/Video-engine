import * as THREE from 'three';
import { createNprWater, createFlowRibbon } from '/engine/helpers/nprWater.js';
import { snapToSurface, checkPlacement } from '/engine/helpers/snapToSurface.js';

export function easeInOutQuint(x) {
  const c = Math.max(0, Math.min(1, x));
  return c < 0.5 ? 16 * c * c * c * c * c : 1 - Math.pow(-2 * c + 2, 5) / 2;
}

export function easeOutBack(x) {
  const c = Math.max(0, Math.min(1, x));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

export function addCleanEdges(mesh, threshold = 22, color = 0x1b1e28, opacity = 0.85) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity })
  );
  mesh.add(line);
  return line;
}

function makeGrainTexture(baseHex, dotHex, size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = dotHex;
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const r = (i % 3) + 1;
    ctx.globalAlpha = 0.08 + (i % 5) * 0.025;
    ctx.fillRect(x, y, r, r);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeFaceTexture(mood = 'happy') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8f5ef';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#1b1e28';
  ctx.fillStyle = '#1b1e28';
  ctx.lineCap = 'round';
  ctx.lineWidth = 13;

  // Mata besar dengan highlight agar ekspresi terbaca dari jauh
  ctx.beginPath();
  ctx.ellipse(90, 116, 15, 19, 0, 0, Math.PI * 2);
  ctx.ellipse(166, 116, 15, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(96, 108, 5, 0, Math.PI * 2);
  ctx.arc(172, 108, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1e28';
  // Pipi
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#ff9d76';
  ctx.beginPath();
  ctx.ellipse(58, 152, 16, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(198, 152, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#1b1e28';

  if (mood === 'worried') {
    // Alis cemas
    ctx.beginPath();
    ctx.moveTo(68, 92); ctx.lineTo(108, 78);
    ctx.moveTo(188, 92); ctx.lineTo(148, 78);
    ctx.stroke();
    // Mulut cemas terbuka (jelas terbaca: khawatir)
    ctx.beginPath();
    ctx.ellipse(128, 182, 17, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e26d5c';
    ctx.beginPath();
    ctx.ellipse(128, 192, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1e28';
  } else if (mood === 'determined') {
    ctx.beginPath();
    ctx.moveTo(70, 86); ctx.lineTo(110, 96);
    ctx.moveTo(186, 86); ctx.lineTo(146, 96);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(98, 168); ctx.quadraticCurveTo(128, 180, 158, 166);
    ctx.stroke();
  } else {
    // Happy
    ctx.beginPath();
    ctx.arc(128, 148, 36, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(66, 88); ctx.quadraticCurveTo(90, 76, 112, 86);
    ctx.moveTo(190, 88); ctx.quadraticCurveTo(166, 76, 144, 86);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHostCharacter(grad, mood = 'happy') {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshToonMaterial({ color: 0x2b6cb0, gradientMap: grad });
  const limbMat = new THREE.MeshToonMaterial({ color: 0x1e2430, gradientMap: grad });
  const helmetMat = new THREE.MeshToonMaterial({ color: 0xff7a1a, gradientMap: grad });
  const faceMat = new THREE.MeshToonMaterial({ map: makeFaceTexture(mood), gradientMap: grad });
  const headMat = new THREE.MeshToonMaterial({ color: 0xf8f5ef, gradientMap: grad });

  // Kaki
  const legGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.85, 8);
  const legL = new THREE.Mesh(legGeo, limbMat); legL.position.set(-0.22, 0.42, 0);
  const legR = new THREE.Mesh(legGeo, limbMat); legR.position.set(0.22, 0.42, 0);
  group.add(legL, legR);

  // Badan
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 6, 14), bodyMat);
  torso.position.y = 1.25;
  addCleanEdges(torso, 35, 0x1b1e28, 0.4);
  group.add(torso);
  // Rompi oranye + garis reflektif (identitas pekerja langsung terbaca)
  const vestMat = new THREE.MeshToonMaterial({ color: 0xff7a1a, gradientMap: grad });
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.47, 0.62, 16, 1, true), vestMat);
  vest.position.y = 1.22;
  group.add(vest);
  const stripeMat = new THREE.MeshToonMaterial({ color: 0xffe66d, gradientMap: grad });
  for (const sy of [1.08, 1.36]) {
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.465, 0.475, 0.09, 16, 1, true), stripeMat);
    stripe.position.y = sy;
    group.add(stripe);
  }

  // Lengan
  const armGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.72, 8);
  const armL = new THREE.Mesh(armGeo, limbMat); armL.position.set(-0.56, 1.32, 0); armL.rotation.z = 0.4;
  const armR = new THREE.Mesh(armGeo, limbMat); armR.position.set(0.56, 1.32, 0); armR.rotation.z = -0.4;
  group.add(armL, armR);

  // Kepala + wajah
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 16), headMat);
  head.position.y = 2.15;
  group.add(head);

  const facePlane = new THREE.Mesh(new THREE.CircleGeometry(0.37, 24), faceMat);
  facePlane.position.set(0, 2.02, 0.47);
  group.add(facePlane);

  // Helm proyek oranye
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.51, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), helmetMat);
  helmet.position.y = 2.36;
  addCleanEdges(helmet, 40, 0x1b1e28, 0.45);
  group.add(helmet);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.07, 18), helmetMat);
  brim.position.set(0, 2.34, 0.05);
  group.add(brim);
  // Lampu helm
  const lampBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.1), limbMat);
  lampBase.position.set(0, 2.58, 0.44);
  group.add(lampBase);
  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.07, 14),
    new THREE.MeshBasicMaterial({ color: 0xffe66d }));
  lampLens.position.set(0, 2.58, 0.495);
  group.add(lampLens);

  group.userData = { armL, armR, head, faceMat };
  group.userData.setMood = (nextMood) => {
    faceMat.map = makeFaceTexture(nextMood);
    faceMat.needsUpdate = true;
  };
  return group;
}

export function createExcavator(grad) {
  const g = new THREE.Group();
  const yellow = new THREE.MeshToonMaterial({ color: 0xf4b400, gradientMap: grad });
  const dark = new THREE.MeshToonMaterial({ color: 0x2b303a, gradientMap: grad });
  const glass = new THREE.MeshToonMaterial({ color: 0x90cdf4, gradientMap: grad });

  // Rantai track
  const trackGeo = new THREE.BoxGeometry(2.6, 0.55, 0.55);
  const tL = new THREE.Mesh(trackGeo, dark); tL.position.set(0, 0.27, 0.72); addCleanEdges(tL);
  const tR = new THREE.Mesh(trackGeo, dark); tR.position.set(0, 0.27, -0.72); addCleanEdges(tR);
  g.add(tL, tR);

  // Bodi putar
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 1.85), yellow);
  body.position.set(-0.2, 1.0, 0);
  addCleanEdges(body);
  g.add(body);

  // Kabin
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.1, 1.1), glass);
  cab.position.set(0.35, 1.85, 0.28);
  addCleanEdges(cab);
  g.add(cab);

  // Lengan boom + bucket
  const armGroup = new THREE.Group();
  armGroup.position.set(0.85, 1.25, 0);
  const boom1 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.36, 0.36), yellow);
  boom1.position.set(0.95, 0.9, 0);
  boom1.rotation.z = 0.72;
  addCleanEdges(boom1);
  const boom2 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 0.28), yellow);
  boom2.position.set(2.2, 0.95, 0);
  boom2.rotation.z = -0.82;
  addCleanEdges(boom2);
  const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.55, 0.95), dark);
  bucket.position.set(2.9, 0.12, 0);
  addCleanEdges(bucket);
  armGroup.add(boom1, boom2, bucket);
  g.add(armGroup);

  for (const tz of [0.72, -0.72]) {
    for (let i = 0; i < 5; i++) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.6, 12), yellow);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(-1.05 + i * 0.52, 0.27, tz);
      g.add(wheel);
    }
  }
  const hydro = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.7, 8),
    new THREE.MeshToonMaterial({ color: 0xd7dde5, gradientMap: grad }));
  hydro.position.set(1.35, 1.85, 0.24);
  hydro.rotation.z = -0.7;
  armGroup.add(hydro);
  for (let i = 0; i < 4; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), dark);
    tooth.position.set(3.28, -0.12, -0.36 + i * 0.24);
    tooth.rotation.z = Math.PI;
    armGroup.add(tooth);
  }
  g.userData.armGroup = armGroup;
  return g;
}

export function buildBendunganWorld({ scene, THREE, createToonGradient, mode }) {
  const grad = createToonGradient();
  const isFinal = mode === 'final';
  const skyColor = 0xbde0fe;
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.Fog(skyColor, 45, 165);

  const rockTex = makeGrainTexture('#9e8e7e', '#6f6254');
  const grassTex = makeGrainTexture('#78b55b', '#55873f');
  const concreteTex = makeGrainTexture('#cfcbc4', '#9e9a92');

  const rockMat = new THREE.MeshToonMaterial({ map: rockTex, gradientMap: grad });
  const grassMat = new THREE.MeshToonMaterial({ map: grassTex, gradientMap: grad });
  const sandMat = new THREE.MeshToonMaterial({ color: 0xc8a97e, gradientMap: grad });
  const concreteMat = new THREE.MeshToonMaterial({ map: concreteTex, gradientMap: grad });

  // Dasar sungai (dry riverbed untuk efek pengeringan di shot 03)
  const riverBed = new THREE.Mesh(new THREE.PlaneGeometry(18, 120), sandMat);
  riverBed.rotation.x = -Math.PI / 2;
  riverBed.position.y = -0.9;
  riverBed.receiveShadow = isFinal;
  scene.add(riverBed);

  // Air sungai utama (tanpa outline hitam, gelombang silang 4 arah)
  const water = createNprWater({
    width: 18,
    depth: 130,
    segments: isFinal ? 80 : 40,
    shallowColor: 0x3ec5d8,
    deepColor: 0x1a6db3,
    waveHeight: 0.18,
    fogColor: skyColor,
    fogNear: 45,
    fogFar: 165,
  });
  water.position.y = 0.0;
  scene.add(water);

  // Ribbon arus deras di tengah sungai
  const mainFlow = createFlowRibbon(
    [
      new THREE.Vector3(0, 0.22, -45),
      new THREE.Vector3(0.8, 0.22, -18),
      new THREE.Vector3(-0.6, 0.22, 6),
      new THREE.Vector3(0.2, 0.22, 32),
    ],
    { width: 6.2, speed: 1.6, opacity: 0.55 }
  );
  scene.add(mainFlow);

  // Dua tebing lembah kiri & kanan (Midground)
  function buildBank(side = -1) {
    // Terrain terpahat satu mesh: lereng sungai -> tebing batu -> rumput,
    // warna menyatu per ketinggian (vertex color), tanpa sambungan kotak.
    const geo = new THREE.PlaneGeometry(30, 110, 36, 72);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = [];
    const cSand = new THREE.Color(0xc8a97e);
    const cRock = new THREE.Color(0x7e8a94);
    const cRockDark = new THREE.Color(0x5d6a74);
    const cGrass = new THREE.Color(0x6db35c);
    const cGrassLight = new THREE.Color(0x8fce72);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);           // -15..15, tepi sungai di lx=-15 (sebelum mirror)
      const lz = pos.getZ(i);
      const t = (lx + 15) / 30;         // 0 tepi sungai, 1 daratan tinggi
      const rise = Math.pow(Math.max(0, t - 0.03) / 0.97, 1.12) * 9.0;
      const noise = Math.sin(lz * 0.32 + lx * 0.9) * 0.55 + Math.sin(lz * 0.11 - lx * 0.4) * 0.8;
      const y = -1.1 + rise + noise * Math.min(1, t * 2.2);
      pos.setY(i, y);
      if (y < 0.4) tmp.copy(cSand).lerp(cRock, Math.max(0, (y + 1.1) / 1.5));
      else if (y < 2.7) tmp.copy(cRock).lerp(cRockDark, 0.5 + 0.5 * Math.sin(lz * 0.7 + lx));
      else if (y < 4.3) tmp.copy(cRock).lerp(cGrass, (y - 2.7) / 1.6);
      else tmp.copy(cGrass).lerp(cGrassLight, 0.5 + 0.5 * Math.sin(lz * 0.23 + lx * 0.6));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad, side: THREE.DoubleSide }));
    terrain.scale.x = side;
    terrain.position.set(side * 22.5, 0, -5);
    terrain.receiveShadow = isFinal;
    const bank = new THREE.Group();
    bank.add(terrain);
    return bank;
  }
  const leftBank = buildBank(-1);
  const rightBank = buildBank(1);
  scene.add(leftBank, rightBank);

  // Batu-batu sungai tertanam separuh di air & lereng (menyatu, tidak melayang)
  const riverRockMat = new THREE.MeshToonMaterial({ color: 0x8d99a6, gradientMap: grad });
  const rockCount = 46;
  const riverRocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), riverRockMat, rockCount);
  {
    const d = new THREE.Object3D();
    for (let i = 0; i < rockCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -46 + (i * 2.13) % 92;
      const edge = 7.6 + ((i * 37) % 10) / 10 * 2.2;
      const sc = 0.34 + ((i * 53) % 10) / 10 * 0.62;
      d.position.set(side * edge, -0.42 + ((i * 29) % 10) / 10 * 0.5, z);
      d.rotation.set(i * 1.3, i * 2.1, i * 0.7);
      d.scale.set(sc, sc * 0.72, sc);
      d.updateMatrix();
      riverRocks.setMatrixAt(i, d.matrix);
    }
  }
  scene.add(riverRocks);

  // Pepohonan Instanced di atas kedua tebing (hemat CPU, 3-layer world dressing)
  const trunkMat = new THREE.MeshToonMaterial({ color: 0x7c5a3c, gradientMap: grad });
  const leafMat = new THREE.MeshToonMaterial({ color: 0x4f9a45, gradientMap: grad });
  const treeCount = 24;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 1.8, 6), trunkMat, treeCount);
  const leaves = new THREE.InstancedMesh(new THREE.ConeGeometry(1.45, 3.6, 7), leafMat, treeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = -38 + (i % 12) * 6.5;
    const x = side * (15.5 + (i % 4) * 3.4);
    const tt = Math.min(1, (Math.abs(x) - 7.5) / 30);
    const groundY = -1.1 + Math.pow(Math.max(0, tt - 0.03) / 0.97, 1.12) * 9.0;
    dummy.position.set(x, groundY + 0.85, z);
    dummy.scale.setScalar(0.85 + (i % 3) * 0.22);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.y = groundY + 3.0;
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
  }
  trunks.castShadow = false;
  leaves.castShadow = false;
  scene.add(trunks, leaves);

  // Bukit/Gunung jauh (Background/Horizon — castShadow: false untuk LOD hemat CPU)
  const hillMat = new THREE.MeshToonMaterial({ color: 0x7fa8a0, gradientMap: grad });
  for (let i = 0; i < 7; i++) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(26 + (i % 3) * 7, 13 + (i % 4) * 3, 9), hillMat);
    hill.position.set(-52 + i * 17, 4.5, -86 - (i % 2) * 14);
    hill.castShadow = false;
    scene.add(hill);
  }

  // Awan kartun bergerak pelan
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  const clouds = [];
  for (let i = 0; i < 5; i++) {
    const cg = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), cloudMat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 8), cloudMat); p2.position.set(2.8, -0.5, 0);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), cloudMat); p3.position.set(-2.6, -0.6, 0);
    cg.add(p1, p2, p3);
    cg.position.set(-26 + i * 13, 21 + (i % 2) * 3, -48 - i * 4);
    scene.add(cg);
    clouds.push(cg);
  }

  // Karakter Host di atas tebing kanan (LAND_DRY)
  const host = createHostCharacter(grad, 'happy');
  host.position.set(10.8, 7.1, 4.5);
  host.rotation.y = -0.65;
  scene.add(host);
  snapToSurface(host, 7.05, { shadowParent: scene, shadowOpacity: 0.30 });
  checkPlacement('HostEngineer', 'character', 'LAND_DRY');

  return {
    grad,
    water,
    mainFlow,
    riverBed,
    clouds,
    host,
    concreteMat,
    rockMat,
    sandMat,
    updateAmbient(tSec) {
      water.userData.update(tSec);
      mainFlow.userData.update(tSec);
      clouds.forEach((c, i) => {
        c.position.x = ((-32 + i * 15 + tSec * 0.65) % 72) - 36;
      });
      // Gerak napas halus karakter (anti kaku/robotik)
      host.userData.head.position.y = 2.15 + Math.sin(tSec * 2.6) * 0.03;
    },
  };
}