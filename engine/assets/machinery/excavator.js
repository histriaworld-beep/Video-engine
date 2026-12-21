import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/machinery/excavator.js (v6.2)
 * - Silinder hidrolik dikunci presisi dengan alignCylinderBetween(p1, p2) sehingga
 *   TIDAK pernah melayang atau terlepas dari sambungan boom/stick saat beranimasi!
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
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.44, 0.56), mats.steel);
    frame.position.set(0, 0.30, zOff);
    applyNprMesh(frame, { isFinal, outlineThickness: 0.036 });
    g.add(frame);

    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.58, 12);
    wheelGeo.rotateX(Math.PI / 2);
    [-1.24, 1.24].forEach((xOff) => {
      const w = new THREE.Mesh(wheelGeo, mats.steelMid);
      w.position.set(xOff, 0.30, zOff);
      applyNprMesh(w, { isFinal, outlineThickness: 0.03 });
      g.add(w);
    });

    const rollGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.60, 8);
    rollGeo.rotateX(Math.PI / 2);
    [-0.75, -0.25, 0.25, 0.75].forEach((rx) => {
      const r = new THREE.Mesh(rollGeo, mats.steelLight);
      r.position.set(rx, 0.14, zOff);
      g.add(r);
    });
  });

  const cross = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.30, 1.25), mats.steel);
  cross.position.set(0, 0.36, 0);
  const slew = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.24, 14), mats.steelMid);
  slew.position.set(0, 0.58, 0);
  g.add(cross, slew);

  // --- Upper House / Body ---
  const house = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.88, 1.88), mats.yellow);
  house.position.set(-0.22, 1.12, 0);
  applyNprMesh(house, { isFinal, outlineThickness: 0.044 });

  const weight = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.82, 1.92), mats.steel);
  weight.position.set(-1.32, 1.10, 0);
  applyNprMesh(weight, { isFinal, outlineThickness: 0.04 });

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.12, 1.91), mats.stripe);
  stripe.position.set(-0.22, 0.82, 0);

  const engineHood = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 1.32), mats.amber);
  engineHood.position.set(-0.62, 1.72, -0.18);
  applyNprMesh(engineHood, { isFinal, outlineThickness: 0.032 });

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.62, 8), mats.steel);
  exhaust.position.set(-0.88, 2.08, -0.58);
  g.add(house, weight, stripe, engineHood, exhaust);

  // Kabin operator dengan rangka pilar & kaca
  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 1.06), mats.steel);
  cabBase.position.set(0.36, 1.62, 0.34);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.84, 0.96), mats.glass);
  cabGlass.position.set(0.36, 2.12, 0.34);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 1.14), mats.yellow);
  cabRoof.position.set(0.36, 2.58, 0.34);
  applyNprMesh(cabRoof, { isFinal, outlineThickness: 0.03 });
  g.add(cabBase, cabGlass, cabRoof);

  [[-0.18, -0.14], [0.90, -0.14], [-0.18, 0.82], [0.90, 0.82]].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.08), mats.steel);
    pillar.position.set(px, 2.12, pz);
    g.add(pillar);
  });

  // --- Articulated Boom, Stick, Aligned Hydraulics & Toothed Bucket ---
  const armGroup = new THREE.Group();
  armGroup.position.set(0.86, 1.32, 0);

  const pBase = new THREE.Vector3(0, 0, 0);
  const pKnee = new THREE.Vector3(1.86, 1.62, 0);
  const pTip = new THREE.Vector3(3.05, 0.25, 0);

  const boomVec = new THREE.Vector3().subVectors(pKnee, pBase);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(boomVec.length(), 0.40, 0.34), mats.yellow);
  boom.position.copy(pBase).addScaledVector(boomVec, 0.5);
  boom.rotation.z = Math.atan2(boomVec.y, boomVec.x);
  applyNprMesh(boom, { isFinal, outlineThickness: 0.036 });

  const stickVec = new THREE.Vector3().subVectors(pTip, pKnee);
  const stick = new THREE.Mesh(new THREE.BoxGeometry(stickVec.length(), 0.28, 0.26), mats.yellow);
  stick.position.copy(pKnee).addScaledVector(stickVec, 0.5);
  stick.rotation.z = Math.atan2(stickVec.y, stickVec.x);
  applyNprMesh(stick, { isFinal, outlineThickness: 0.032 });

  // Silinder hidrolik dikunci presisi ke titik sambung nyata!
  const hydL = alignCylinderBetween(
    new THREE.Vector3(0.05, -0.32, 0.24),
    new THREE.Vector3(1.18, 0.92, 0.24),
    0.072,
    mats.steelLight
  );
  const hydR = alignCylinderBetween(
    new THREE.Vector3(0.05, -0.32, -0.24),
    new THREE.Vector3(1.18, 0.92, -0.24),
    0.072,
    mats.steelLight
  );
  const hydStick = alignCylinderBetween(
    new THREE.Vector3(0.92, 1.18, 0),
    new THREE.Vector3(1.98, 1.88, 0),
    0.064,
    mats.steelLight
  );

  // Pivot pin bulat
  const pinGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.44, 10);
  pinGeo.rotateX(Math.PI / 2);
  const pinBase = new THREE.Mesh(pinGeo, mats.steel);
  pinBase.position.copy(pBase);
  const pinMid = new THREE.Mesh(pinGeo, mats.steel);
  pinMid.position.copy(pKnee);

  // Bucket melengkung sederhana + gigi besi
  const bucket = new THREE.Group();
  bucket.position.copy(pTip);
  bucket.rotation.z = -0.28;
  const bBody = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.62, 1.02), mats.steel);
  applyNprMesh(bBody, { isFinal, outlineThickness: 0.032 });
  bucket.add(bBody);
  for (let i = 0; i < 4; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 6), mats.steelLight);
    tooth.rotation.z = Math.PI / 2;
    tooth.position.set(-0.52, -0.22, -0.36 + i * 0.24);
    bucket.add(tooth);
  }

  armGroup.add(boom, stick, hydL, hydR, hydStick, pinBase, pinMid, bucket);
  g.add(armGroup);

  g.userData.armGroup = armGroup;
  return g;
}
