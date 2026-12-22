import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/dam/archDam.js (V7 — Continuous Double-Curved Arch Dam)
 * - Geometri loft kontinu resolusi tinggi (segments=36, verticalSteps=10)
 * - Hapus rusuk vertikal menonjol V6 yang menimbulkan bayangan "pagar piket" diagonal
 * - Ganti dengan expansion joint flush (castShadow=false)
 * - Tambah mid-height curved inspection walkway + pagar pengaman
 * - Tambah crest road aspal, parapet ganda, dan flared abutment menyatu ke tebing
 */

export function createArchDam(mats, options = {}) {
  const {
    segments = 36,
    verticalSteps = 10,
    height = 8.6,
    baseThick = 4.4,
    topThick = 1.65,
    zCenter = -9.6,
    arcSpan = 1.18,
    radius = 14.8,
    isFinal = true,
  } = options;

  const group = new THREE.Group();

  const arcPoint = (u, v) => {
    const angle = (u - 0.5) * arcSpan;
    const x = Math.sin(angle) * radius;
    const zBase = zCenter + (Math.cos(angle) - 1.0) * (radius * 0.72);
    const archBelly = Math.sin(v * Math.PI) * 0.42;
    const y = v * height - 0.45;
    const thick = baseThick * (1 - v) + topThick * v;
    const centerShift = (1 - v) * 0.72 - archBelly * 0.28;
    const nx = Math.sin(angle);
    const nz = Math.cos(angle);
    return { x, y, z: zBase + centerShift, angle, thick, nx, nz };
  };

  const positions = [];
  const uvs = [];
  const indices = [];
  const rowStride = verticalSteps + 1;
  const frontStart = 0;
  const backStart = (segments + 1) * rowStride;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    for (let j = 0; j <= verticalSteps; j++) {
      const v = j / verticalSteps;
      const p = arcPoint(u, v);
      const half = p.thick * 0.5;
      positions.push(p.x + p.nx * half, p.y, p.z + p.nz * half);
      uvs.push(u * 3.0, v * 1.5);
    }
  }
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    for (let j = 0; j <= verticalSteps; j++) {
      const v = j / verticalSteps;
      const p = arcPoint(u, v);
      const half = p.thick * 0.5;
      positions.push(p.x - p.nx * half, p.y, p.z - p.nz * half);
      uvs.push(u * 3.0, v * 1.5);
    }
  }

  const fIdx = (i, j) => frontStart + i * rowStride + j;
  const bIdx = (i, j) => backStart + i * rowStride + j;

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < verticalSteps; j++) {
      indices.push(fIdx(i, j), fIdx(i + 1, j), fIdx(i + 1, j + 1));
      indices.push(fIdx(i, j), fIdx(i + 1, j + 1), fIdx(i, j + 1));
      indices.push(bIdx(i, j), bIdx(i + 1, j + 1), bIdx(i + 1, j));
      indices.push(bIdx(i, j), bIdx(i, j + 1), bIdx(i + 1, j + 1));
    }
    indices.push(fIdx(i, verticalSteps), fIdx(i + 1, verticalSteps), bIdx(i + 1, verticalSteps));
    indices.push(fIdx(i, verticalSteps), bIdx(i + 1, verticalSteps), bIdx(i, verticalSteps));
    indices.push(fIdx(i, 0), bIdx(i + 1, 0), fIdx(i + 1, 0));
    indices.push(fIdx(i, 0), bIdx(i, 0), bIdx(i + 1, 0));
  }
  for (let j = 0; j < verticalSteps; j++) {
    indices.push(bIdx(0, j), fIdx(0, j + 1), fIdx(0, j));
    indices.push(bIdx(0, j), bIdx(0, j + 1), fIdx(0, j + 1));
    const last = segments;
    indices.push(fIdx(last, j), bIdx(last, j + 1), bIdx(last, j));
    indices.push(fIdx(last, j), fIdx(last, j + 1), bIdx(last, j + 1));
  }

  const damGeo = new THREE.BufferGeometry();
  damGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  damGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  damGeo.setIndex(indices);
  damGeo.computeVertexNormals();

  const damMesh = new THREE.Mesh(damGeo, mats.concrete);
  applyNprMesh(damMesh, { isFinal, outline: false });
  group.add(damMesh);

  // Flush expansion joint seams (zero harsh diagonal shadows!)
  const jointMat = new THREE.MeshStandardMaterial({ color: 0xbcb5a8, roughness: 0.94, metalness: 0.0 });
  const jointCount = 8;
  for (let r = 1; r < jointCount; r++) {
    const u = r / jointCount;
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const p = arcPoint(u, j / 6);
      pts.push(new THREE.Vector3(p.x + p.nx * (p.thick * 0.5 + 0.02), p.y, p.z + p.nz * (p.thick * 0.5 + 0.02)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const seam = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.045, 5, false), jointMat);
    seam.castShadow = false;
    seam.receiveShadow = true;
    group.add(seam);
  }

  // Mid-height inspection gallery walkway (berkontinu mengikuti lengkungan bendungan)
  const walkPts = [];
  for (let i = 0; i <= 24; i++) {
    const p = arcPoint(i / 24, 0.56);
    walkPts.push(new THREE.Vector3(p.x + p.nx * (p.thick * 0.5 + 0.36), p.y, p.z + p.nz * (p.thick * 0.5 + 0.36)));
  }
  const walkCurve = new THREE.CatmullRomCurve3(walkPts);
  const walkway = new THREE.Mesh(new THREE.TubeGeometry(walkCurve, 28, 0.24, 6, false), mats.concreteLight);
  walkway.scale.y = 0.45;
  walkway.position.y = walkPts[0].y * (1 - 0.45);
  applyNprMesh(walkway, { isFinal, outline: false });
  group.add(walkway);

  // Crest asphalt road, marka kuning, dan parapet ganda
  const deckSegs = 22;
  for (let i = 0; i < deckSegs; i++) {
    const u = (i + 0.5) / deckSegs;
    const p = arcPoint(u, 1.0);
    const segW = (radius * arcSpan) / deckSegs + 0.16;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.38, topThick + 1.15), mats.concreteLight);
    deck.position.set(p.x, height - 0.28, p.z);
    deck.rotation.y = p.angle;
    applyNprMesh(deck, { isFinal, outline: false });
    group.add(deck);

    const roadStrip = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.08, topThick + 0.42), mats.asphalt);
    roadStrip.position.set(p.x, height - 0.06, p.z);
    roadStrip.rotation.y = p.angle;
    group.add(roadStrip);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(segW * 0.62, 0.04, 0.12), mats.stripe);
    stripe.position.set(p.x, height - 0.01, p.z);
    stripe.rotation.y = p.angle;
    group.add(stripe);

    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.52, 0.24), mats.concreteLight);
    frontRail.position.set(p.x + p.nx * (topThick * 0.5 + 0.46), height + 0.12, p.z + p.nz * (topThick * 0.5 + 0.46));
    frontRail.rotation.y = p.angle;
    applyNprMesh(frontRail, { isFinal, outline: false });
    group.add(frontRail);

    const backRail = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.42, 0.20), mats.concreteLight);
    backRail.position.set(p.x - p.nx * (topThick * 0.5 + 0.45), height + 0.07, p.z - p.nz * (topThick * 0.5 + 0.45));
    backRail.rotation.y = p.angle;
    group.add(backRail);
  }

  // Flared wing abutments keyed smoothly into both valley walls
  [-1, 1].forEach((side) => {
    const p = arcPoint(side < 0 ? 0.0 : 1.0, 0.5);
    const abut = new THREE.Mesh(new THREE.BoxGeometry(3.2, height + 1.0, baseThick + 1.6), mats.concreteDark);
    abut.position.set(p.x + side * 1.1, height * 0.44 - 0.35, p.z - 0.45);
    abut.rotation.y = p.angle * 0.72;
    applyNprMesh(abut, { isFinal, outline: false });
    group.add(abut);
  });

  group.userData = { arcPoint, height, zCenter, radius, arcSpan, damMesh };
  return group;
}

export const createPremiumArchDam = createArchDam;