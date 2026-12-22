import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/machinery/excavator.js (V7 — Articulated Kinematic Hierarchy)
 * Hierarchy nyata: turntable -> boomPivot -> stickPivot -> bucketPivot
 * dengan chrome hydraulic rods yang terkunci matematis pada titik sambung!
 */

function alignCylinderBetween(p1, p2, radius, mat) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

export function createExcavator(mats, options = {}) {
  const { isFinal = true } = options;
  const g = new THREE.Group();

  // --- Undercarriage & Track Crawler ---
  [-0.78, 0.78].forEach((zOff) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.44, 0.58), mats.steel);
    frame.position.set(0, 0.30, zOff);
    applyNprMesh(frame, { isFinal, outline: false });
    g.add(frame);

    const wheelGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.60, 14);
    wheelGeo.rotateX(Math.PI / 2);
    [-1.26, 1.26].forEach((xOff) => {
      const w = new THREE.Mesh(wheelGeo, mats.steelMid);
      w.position.set(xOff, 0.30, zOff);
      applyNprMesh(w, { isFinal, outline: false });
      g.add(w);
    });

    const rollGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.62, 8);
    rollGeo.rotateX(Math.PI / 2);
    [-0.75, -0.25, 0.25, 0.75].forEach((rx) => {
      const r = new THREE.Mesh(rollGeo, mats.steelLight);
      r.position.set(rx, 0.14, zOff);
      g.add(r);
    });
  });

  const cross = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.30, 1.28), mats.steel);
  cross.position.set(0, 0.36, 0);
  const slew = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.24, 16), mats.steelMid);
  slew.position.set(0, 0.58, 0);
  g.add(cross, slew);

  // --- Rotating Upper House (Turntable Pivot) ---
  const turntable = new THREE.Group();
  g.add(turntable);

  const house = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.88, 1.88), mats.yellow);
  house.position.set(-0.22, 1.12, 0);
  applyNprMesh(house, { isFinal, outline: false });

  const weight = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.84, 1.94), mats.steel);
  weight.position.set(-1.34, 1.10, 0);
  applyNprMesh(weight, { isFinal, outline: false });

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.40, 0.12, 1.92), mats.stripe);
  stripe.position.set(-0.22, 0.82, 0);

  const engineHood = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.42, 1.34), mats.amber);
  engineHood.position.set(-0.62, 1.72, -0.18);
  applyNprMesh(engineHood, { isFinal, outline: false });

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.65, 8), mats.steel);
  exhaust.position.set(-0.88, 2.08, -0.58);
  turntable.add(house, weight, stripe, engineHood, exhaust);

  // Kabin operator + beacon keselamatan
  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 1.06), mats.steel);
  cabBase.position.set(0.36, 1.62, 0.34);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.84, 0.96), mats.glass);
  cabGlass.position.set(0.36, 2.12, 0.34);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 1.14), mats.yellow);
  cabRoof.position.set(0.36, 2.58, 0.34);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.16, 10), mats.orange);
  beacon.position.set(0.1, 2.72, 0.62);
  turntable.add(cabBase, cabGlass, cabRoof, beacon);

  [[-0.18, -0.14], [0.90, -0.14], [-0.18, 0.82], [0.90, 0.82]].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.08), mats.steel);
    pillar.position.set(px, 2.12, pz);
    turntable.add(pillar);
  });

  // --- Articulated Boom -> Stick -> Bucket Pivots ---
  const boomPivot = new THREE.Group();
  boomPivot.position.set(0.86, 1.32, 0);
  turntable.add(boomPivot);

  const boomLen = 2.45;
  const boom = new THREE.Mesh(new THREE.BoxGeometry(boomLen, 0.40, 0.34), mats.yellow);
  boom.position.set(boomLen * 0.5, 0, 0);
  applyNprMesh(boom, { isFinal, outline: false });
  boomPivot.add(boom);

  // Dual boom hydraulic cylinders (chrome rod!)
  const cylOuterL = alignCylinderBetween(new THREE.Vector3(0.12, -0.32, 0.24), new THREE.Vector3(1.18, 0.18, 0.24), 0.085, mats.steel);
  const cylRodL = alignCylinderBetween(new THREE.Vector3(0.85, 0.02, 0.24), new THREE.Vector3(1.45, 0.22, 0.24), 0.052, mats.chrome);
  const cylOuterR = cylOuterL.clone(); cylOuterR.position.z = -0.24;
  const cylRodR = cylRodL.clone(); cylRodR.position.z = -0.24;
  boomPivot.add(cylOuterL, cylRodL, cylOuterR, cylRodR);

  const pinGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.46, 12);
  pinGeo.rotateX(Math.PI / 2);
  boomPivot.add(new THREE.Mesh(pinGeo, mats.steel));

  const stickPivot = new THREE.Group();
  stickPivot.position.set(boomLen, 0, 0);
  boomPivot.add(stickPivot);

  const stickLen = 1.9;
  const stick = new THREE.Mesh(new THREE.BoxGeometry(stickLen, 0.28, 0.26), mats.yellow);
  stick.position.set(stickLen * 0.5, 0, 0);
  applyNprMesh(stick, { isFinal, outline: false });
  stickPivot.add(stick, new THREE.Mesh(pinGeo, mats.steel));

  // Bucket pivot & toothed bucket
  const bucketPivot = new THREE.Group();
  bucketPivot.position.set(stickLen, 0, 0);
  stickPivot.add(bucketPivot);

  const bBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 1.04), mats.steel);
  bBody.position.set(0.32, -0.18, 0);
  applyNprMesh(bBody, { isFinal, outline: false });
  bucketPivot.add(bBody);
  for (let i = 0; i < 4; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 6), mats.steelLight);
    tooth.rotation.z = -Math.PI / 2;
    tooth.position.set(0.84, -0.34, -0.36 + i * 0.24);
    bucketPivot.add(tooth);
  }

  // Pose dasar natural menggali
  boomPivot.rotation.z = 0.68;
  stickPivot.rotation.z = -1.48;
  bucketPivot.rotation.z = -0.35;

  g.userData = {
    turntable,
    armGroup: boomPivot,
    boomPivot,
    stickPivot,
    bucketPivot,
    update(tSec) {
      const cycle = Math.sin(tSec * 1.45);
      boomPivot.rotation.z = 0.68 + cycle * 0.14;
      stickPivot.rotation.z = -1.48 + Math.sin(tSec * 1.45 + 0.6) * 0.20;
      bucketPivot.rotation.z = -0.35 + Math.cos(tSec * 1.45) * 0.34;
    },
  };
  return g;
}
