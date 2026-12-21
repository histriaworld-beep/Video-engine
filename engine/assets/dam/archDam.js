import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/dam/archDam.js (v6)
 * Hero Arch Dam dibangun sebagai TRUE LOFTED CURVED BUFFERGEOMETRY (bukan kotak bertingkat!).
 * Detail arsitektural:
 * - Penampang trapesium miring (dasar tebal 4.2m -> puncak ramping 1.55m)
 * - Lengkungan busur halus (double-curved silhouette)
 * - Abutment / buttress beton yang mengunci ke kedua tebing
 * - Expansion joint ribs vertikal tiap blok beton
 * - Crest road + marka tengah + parapet dinding ganda + tiang pagar baja
 */

export function createArchDam(mats, options = {}) {
  const {
    segments = 24,
    verticalSteps = 6,
    height = 8.6,
    baseThick = 4.2,
    topThick = 1.55,
    zCenter = -9.6,
    arcSpan = 1.18,
    radius = 14.8,
    isFinal = true,
  } = options;

  const group = new THREE.Group();

  // Helper: posisi titik pada busur dasar dan profil ketebalan
  const arcPoint = (u, v) => {
    const angle = (u - 0.5) * arcSpan;
    const x = Math.sin(angle) * radius;
    const zBase = zCenter + (Math.cos(angle) - 1.0) * (radius * 0.72);
    // Double curvature halus: bagian tengah sedikit melengkung ke depan di bawah
    const archBelly = Math.sin(v * Math.PI) * 0.35;
    const y = v * height - 0.45;
    const thick = baseThick * (1 - v) + topThick * v;
    const centerShift = (1 - v) * 0.65 - archBelly * 0.25;
    const nx = Math.sin(angle);
    const nz = Math.cos(angle);
    return { x, y, z: zBase + centerShift, angle, thick, nx, nz };
  };

  // Build closed lofted curved shell geometry (front, back, top, bottom, left/right caps)
  const positions = [];
  const uvs = [];
  const indices = [];

  const rowStride = verticalSteps + 1;
  // Front (downstream) ring: 0..N, Back (upstream) ring: offset
  const frontStart = 0;
  const backStart = (segments + 1) * rowStride;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    for (let j = 0; j <= verticalSteps; j++) {
      const v = j / verticalSteps;
      const p = arcPoint(u, v);
      const half = p.thick * 0.5;
      // Front (+n)
      positions.push(p.x + p.nx * half, p.y, p.z + p.nz * half);
      uvs.push(u * 4.0, v * 2.0);
    }
  }
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    for (let j = 0; j <= verticalSteps; j++) {
      const v = j / verticalSteps;
      const p = arcPoint(u, v);
      const half = p.thick * 0.5;
      // Back (-n)
      positions.push(p.x - p.nx * half, p.y, p.z - p.nz * half);
      uvs.push(u * 4.0, v * 2.0);
    }
  }

  const fIdx = (i, j) => frontStart + i * rowStride + j;
  const bIdx = (i, j) => backStart + i * rowStride + j;

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < verticalSteps; j++) {
      // Front face (downstream)
      indices.push(fIdx(i, j), fIdx(i + 1, j), fIdx(i + 1, j + 1));
      indices.push(fIdx(i, j), fIdx(i + 1, j + 1), fIdx(i, j + 1));
      // Back face (upstream)
      indices.push(bIdx(i, j), bIdx(i + 1, j + 1), bIdx(i + 1, j));
      indices.push(bIdx(i, j), bIdx(i, j + 1), bIdx(i + 1, j + 1));
    }
    // Top cap
    indices.push(fIdx(i, verticalSteps), fIdx(i + 1, verticalSteps), bIdx(i + 1, verticalSteps));
    indices.push(fIdx(i, verticalSteps), bIdx(i + 1, verticalSteps), bIdx(i, verticalSteps));
    // Bottom cap
    indices.push(fIdx(i, 0), bIdx(i + 1, 0), fIdx(i + 1, 0));
    indices.push(fIdx(i, 0), bIdx(i, 0), bIdx(i + 1, 0));
  }
  // Left & Right side caps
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
  applyNprMesh(damMesh, { isFinal, outline: true, outlineThickness: 0.055 });
  group.add(damMesh);

  // Expansion joint ribs vertikal halus di sisi hilir (detail arsitektural)
  const ribCount = 9;
  for (let r = 1; r < ribCount; r++) {
    const u = r / ribCount;
    const pMid = arcPoint(u, 0.5);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, height * 0.94, 0.22), mats.concreteDark);
    rib.position.set(pMid.x + pMid.nx * (pMid.thick * 0.5 + 0.02), height * 0.44, pMid.z + pMid.nz * (pMid.thick * 0.5 + 0.02));
    rib.rotation.y = pMid.angle;
    rib.rotation.x = 0.14;
    rib.castShadow = isFinal;
    group.add(rib);
  }

  // Crest road deck, marka kuning, parapet dinding ganda & tiang pagar
  const deckSegs = 18;
  for (let i = 0; i < deckSegs; i++) {
    const u = (i + 0.5) / deckSegs;
    const p = arcPoint(u, 1.0);
    const segW = (radius * arcSpan) / deckSegs + 0.18;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.34, topThick + 1.05), mats.concreteLight);
    deck.position.set(p.x, height - 0.30, p.z);
    deck.rotation.y = p.angle;
    applyNprMesh(deck, { isFinal, outline: i === 0 || i === deckSegs - 1, outlineThickness: 0.03 });
    group.add(deck);

    // Marka tengah kuning
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(segW * 0.65, 0.05, 0.16), mats.stripe);
    stripe.position.set(p.x, height - 0.11, p.z);
    stripe.rotation.y = p.angle;
    group.add(stripe);

    // Parapet dinding beton depan & belakang
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.48, 0.22), mats.concreteLight);
    frontRail.position.set(p.x + p.nx * (topThick * 0.5 + 0.42), height + 0.08, p.z + p.nz * (topThick * 0.5 + 0.42));
    frontRail.rotation.y = p.angle;
    applyNprMesh(frontRail, { isFinal, outline: false });
    group.add(frontRail);

    const backRail = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.38, 0.18), mats.steel);
    backRail.position.set(p.x - p.nx * (topThick * 0.5 + 0.40), height + 0.04, p.z - p.nz * (topThick * 0.5 + 0.40));
    backRail.rotation.y = p.angle;
    group.add(backRail);
  }

  // Abutment / kunci sayap di kedua tebing agar bendungan tampak tertanam kokoh
  [-1, 1].forEach((side) => {
    const p = arcPoint(side < 0 ? 0.0 : 1.0, 0.5);
    const abut = new THREE.Mesh(new THREE.BoxGeometry(2.6, height + 0.6, baseThick + 1.2), mats.concreteDark);
    abut.position.set(p.x + side * 0.85, height * 0.45 - 0.3, p.z - 0.4);
    abut.rotation.y = p.angle * 0.8;
    applyNprMesh(abut, { isFinal, outline: true, outlineThickness: 0.045 });
    group.add(abut);
  });

  group.userData = { arcPoint, height, zCenter, radius, arcSpan, damMesh };
  return group;
}

/** Re-export nama v5 untuk kompatibilitas backward */
export const createPremiumArchDam = createArchDam;