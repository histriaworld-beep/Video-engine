import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/machinery/towerCrane.js (v6)
 * Tower crane berdetail arsitektural:
 * - Lattice truss mast (4 sudut + palang diagonal ringan)
 * - Counter-jib dengan blok beton penyeimbang
 * - Slewing cab operator berkaca + A-frame apex + tie-back cables
 * - Lattice jib + trolley + kabel ganda + hook block + ember beton cor
 */

function makeLatticeSegment(len, w, mat, isVertical = true) {
  const g = new THREE.Group();
  const half = w * 0.5;
  const chordGeo = isVertical
    ? new THREE.BoxGeometry(0.11, len, 0.11)
    : new THREE.BoxGeometry(len, 0.10, 0.10);

  const offsets = [[-half, -half], [half, -half], [-half, half], [half, half]];
  offsets.forEach(([a, b]) => {
    const m = new THREE.Mesh(chordGeo, mat);
    if (isVertical) m.position.set(a, len * 0.5, b);
    else m.position.set(len * 0.5, a, b);
    g.add(m);
  });

  const bays = Math.max(3, Math.round(len / 1.15));
  const step = len / bays;
  for (let i = 0; i <= bays; i++) {
    const ring = new THREE.Mesh(
      isVertical ? new THREE.BoxGeometry(w, 0.08, w) : new THREE.BoxGeometry(0.08, w, w),
      mat
    );
    if (isVertical) ring.position.set(0, i * step, 0);
    else ring.position.set(i * step, 0, 0);
    g.add(ring);
  }
  return g;
}

export function createTowerCrane(mats, options = {}) {
  const { isFinal = true } = options;
  const crane = new THREE.Group();

  // Base ballast concrete pad + steel cross base
  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 3.2), mats.concreteDark);
  pad.position.y = 0.275;
  applyNprMesh(pad, { isFinal, outlineThickness: 0.045 });
  crane.add(pad);

  // Lattice Mast (8.2m)
  const mast = makeLatticeSegment(8.2, 0.92, mats.yellow, true);
  mast.position.y = 0.55;
  crane.add(mast);

  // Slewing ring & operator cab
  const slew = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 0.42, 12), mats.steel);
  slew.position.y = 8.92;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.05, 0.98), mats.yellow);
  cab.position.set(-0.22, 9.05, 0.78);
  applyNprMesh(cab, { isFinal, outlineThickness: 0.032 });
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.14), mats.glass);
  cabGlass.position.set(-0.22, 9.10, 1.24);
  crane.add(slew, cab, cabGlass);

  // Main Jib (menjulang ke kiri X-)
  const jibLen = 10.6;
  const jib = makeLatticeSegment(jibLen, 0.62, mats.yellow, false);
  jib.position.set(-jibLen, 9.15, 0);
  crane.add(jib);

  // Counter-jib + blok beton penyeimbang (kanan X+)
  const cJib = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.42, 0.76), mats.yellow);
  cJib.position.set(2.1, 9.18, 0);
  applyNprMesh(cJib, { isFinal, outlineThickness: 0.035 });
  const cw1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.15), mats.concreteDark);
  cw1.position.set(3.4, 9.45, 0);
  applyNprMesh(cw1, { isFinal, outlineThickness: 0.038 });
  crane.add(cJib, cw1);

  // A-Frame Apex di atas mast + tie-back cables
  const apex = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.3, 4), mats.yellow);
  apex.position.y = 10.55;
  apex.rotation.y = Math.PI / 4;
  applyNprMesh(apex, { isFinal, outlineThickness: 0.032 });
  crane.add(apex);

  const cableGeo = (p1, p2, r = 0.045) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mats.steel);
    m.position.copy(p1).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
  };
  crane.add(
    cableGeo(new THREE.Vector3(0, 11.55, 0), new THREE.Vector3(-8.2, 9.4, 0)),
    cableGeo(new THREE.Vector3(0, 11.55, 0), new THREE.Vector3(3.6, 9.5, 0))
  );

  // Trolley, hoist cables, hook block & ember beton cor
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.85), mats.steel);
  trolley.position.set(-8.2, 8.75, 0);
  const cL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.6, 6), mats.steel);
  cL.position.set(-8.36, 6.85, 0);
  const cR = cL.clone();
  cR.position.x = -8.04;
  const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.36), mats.orange);
  hookBlock.position.set(-8.2, 5.05, 0);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.52, 1.38, 12), mats.steelMid);
  bucket.position.set(-8.2, 4.10, 0);
  applyNprMesh(bucket, { isFinal, outlineThickness: 0.04 });

  crane.add(trolley, cL, cR, hookBlock, bucket);
  crane.userData = { trolley, bucket, hookBlock };
  return crane;
}
