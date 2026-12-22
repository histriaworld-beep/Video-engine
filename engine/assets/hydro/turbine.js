import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/hydro/turbine.js (V7 — Francis / Vertical Hydro Turbine Cutaway Pod)
 * Mekanisme pembangkit listrik mudah dipahami secara visual:
 * - Scroll case spiral half-shroud
 * - Poros baja chrome + bearing pedestal
 * - Rotor cyan dengan 8 sudu lengkung kuning-amber
 * - Rumah generator biru metalik di sisi kanan
 */

export function createTurbine(mats, grad, isFinal = true) {
  const turbine = new THREE.Group();
  const rotor = new THREE.Group();

  const hubGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.72, 18);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, mats.turbineCyan);
  applyNprMesh(hub, { isFinal, outline: false });
  rotor.add(hub);

  const flangeGeo = new THREE.CylinderGeometry(0.88, 0.88, 0.14, 18);
  flangeGeo.rotateZ(Math.PI / 2);
  [-0.82, 0.82].forEach((fx) => {
    const fl = new THREE.Mesh(flangeGeo, mats.steel);
    fl.position.x = fx;
    rotor.add(fl);
  });

  const shaftGeo = new THREE.CylinderGeometry(0.22, 0.22, 3.0, 14);
  shaftGeo.rotateZ(Math.PI / 2);
  const shaft = new THREE.Mesh(shaftGeo, mats.chrome);
  rotor.add(shaft);

  for (let b = 0; b < 8; b++) {
    const ang = (b / 8) * Math.PI * 2;
    const bladeGrp = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.24, 0.90), mats.yellow);
    stem.position.z = 0.86;
    const cup = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.44, 0.20), mats.amber);
    cup.position.set(0, 0.15, 1.30);
    cup.rotation.x = 0.38;
    bladeGrp.add(stem, cup);
    bladeGrp.rotation.x = -ang;
    rotor.add(bladeGrp);
  }
  turbine.add(rotor);

  // Half-shroud spiral scroll case (bagian belakang/atas agar rotor tetap jelas terlihat!)
  const shroud = new THREE.Mesh(
    new THREE.TorusGeometry(1.48, 0.24, 10, 20, Math.PI * 0.95),
    mats.steelMid
  );
  shroud.rotation.y = Math.PI / 2;
  shroud.rotation.x = -0.35;
  shroud.position.set(0, 0.18, -0.15);
  applyNprMesh(shroud, { isFinal, outline: false });
  turbine.add(shroud);

  // Bearing pedestals statis
  const standGeo = new THREE.BoxGeometry(0.42, 1.55, 0.86);
  [-1.25, 1.25].forEach((sx) => {
    const stand = new THREE.Mesh(standGeo, mats.steelMid);
    stand.position.set(sx, -0.68, 0);
    applyNprMesh(stand, { isFinal, outline: false });
    turbine.add(stand);
  });

  // Generator stator housing + cooling fins
  const genGeo = new THREE.CylinderGeometry(0.80, 0.80, 1.05, 18);
  genGeo.rotateZ(Math.PI / 2);
  const gen = new THREE.Mesh(genGeo, mats.generatorBlue);
  gen.position.set(1.92, 0, 0);
  applyNprMesh(gen, { isFinal, outline: false });
  turbine.add(gen);

  for (let f = 0; f < 6; f++) {
    const a = (f / 6) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.10, 0.22), mats.steelLight);
    fin.position.set(1.92, Math.sin(a) * 0.82, Math.cos(a) * 0.82);
    fin.rotation.x = -a;
    turbine.add(fin);
  }

  turbine.userData.rotor = rotor;
  return turbine;
}
