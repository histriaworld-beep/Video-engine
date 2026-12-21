import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/hydro/turbine.js (v6)
 * Turbin kincir hidro vertikal yang mudah dikenali dalam gaya dokumenter arsitektural:
 * - Hub silinder ber-flange + 8 sudu runner melengkung (berujung bevel)
 * - Poros baja kanan-kiri dengan bearing pedestal
 * - Pelindung percikan / half-shroud + generator pod mini
 */

export function createTurbine(mats, grad, isFinal = true) {
  const turbine = new THREE.Group();
  const rotor = new THREE.Group();

  const hubGeo = new THREE.CylinderGeometry(0.66, 0.66, 1.72, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, mats.turbineCyan);
  applyNprMesh(hub, { isFinal, outlineThickness: 0.036 });
  rotor.add(hub);

  // Flange rings di kedua sisi hub
  const flangeGeo = new THREE.CylinderGeometry(0.84, 0.84, 0.14, 16);
  flangeGeo.rotateZ(Math.PI / 2);
  [-0.82, 0.82].forEach((fx) => {
    const fl = new THREE.Mesh(flangeGeo, mats.steel);
    fl.position.x = fx;
    rotor.add(fl);
  });

  // Poros utama (shaft)
  const shaftGeo = new THREE.CylinderGeometry(0.22, 0.22, 2.8, 12);
  shaftGeo.rotateZ(Math.PI / 2);
  const shaft = new THREE.Mesh(shaftGeo, mats.steelLight);
  rotor.add(shaft);

  // 8 sudu bucket/paddle melengkung Stylized
  for (let b = 0; b < 8; b++) {
    const ang = (b / 8) * Math.PI * 2;
    const bladeGrp = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.26, 0.92), mats.yellow);
    stem.position.z = 0.88;
    const cup = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.42, 0.22), mats.amber);
    cup.position.set(0, 0.14, 1.32);
    cup.rotation.x = 0.35;
    applyNprMesh(stem, { isFinal, outline: b % 2 === 0, outlineThickness: 0.028 });
    bladeGrp.add(stem, cup);
    bladeGrp.rotation.x = -ang;
    rotor.add(bladeGrp);
  }

  turbine.add(rotor);

  // Generator pod statis + bearing pedestal (tidak ikut berputar!)
  const standGeo = new THREE.BoxGeometry(0.42, 1.5, 0.82);
  [-1.25, 1.25].forEach((sx) => {
    const stand = new THREE.Mesh(standGeo, mats.steelMid);
    stand.position.set(sx, -0.65, 0);
    applyNprMesh(stand, { isFinal, outlineThickness: 0.032 });
    turbine.add(stand);
  });

  // Generator housing bulat di sisi kanan
  const genGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.9, 14);
  genGeo.rotateZ(Math.PI / 2);
  const gen = new THREE.Mesh(genGeo, mats.steel);
  gen.position.set(1.85, 0, 0);
  applyNprMesh(gen, { isFinal, outlineThickness: 0.036 });
  turbine.add(gen);

  turbine.userData.rotor = rotor;
  return turbine;
}
