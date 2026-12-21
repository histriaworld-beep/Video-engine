import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/hydro/powerhouse.js (v6)
 * Powerhouse PLTA bergaya arsitektural:
 * - Deck pondasi beton + tangga pintu servis
 * - Dinding beton terang + atap overhanging miring + ventilator skylight
 * - Jendela recessed (bukan tempelan datar!) dengan toggle nyala kuning hangat
 * - Mini transformer yard + penstock pipe masuk ke belakang gedung
 * - Helper createTransmissionTower() & createCatenaryCable() memakai TubeGeometry (bukan THREE.Line 1px!)
 */

export function createPowerhouse(mats, isFinal = true) {
  const g = new THREE.Group();
  const winMat = new THREE.MeshBasicMaterial({ color: 0x334155 });

  // Pondasi beton
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.0, 4.9), mats.steel);
  deck.position.set(0, -0.25, 0);
  applyNprMesh(deck, { isFinal, outlineThickness: 0.045 });

  // Badan gedung utama
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.75, 3.4), mats.concreteLight);
  body.position.set(0, 2.12, 0);
  applyNprMesh(body, { isFinal, outlineThickness: 0.045 });

  // Band keselamatan kuning
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.06, 0.22, 3.46), mats.yellow);
  stripe.position.set(0, 0.92, 0);

  // Atap overhanging bertingkat
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.42, 4.1), mats.steel);
  roof.position.set(0, 3.68, 0);
  applyNprMesh(roof, { isFinal, outlineThickness: 0.04 });

  const skylight = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 1.15), mats.glass);
  skylight.position.set(0.3, 4.02, 0);

  // Pintu bay servis baja
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.9, 0.16), mats.steelMid);
  door.position.set(-1.15, 1.78, 1.71);

  // Pipa penstock masuk ke bagian belakang gedung
  const penstock = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.6, 12), mats.steelMid);
  penstock.rotation.x = Math.PI * 0.35;
  penstock.position.set(-1.1, 2.4, -2.55);
  applyNprMesh(penstock, { isFinal, outlineThickness: 0.032 });

  // Trafo mini + bushing isolator di atap samping kanan
  const trafo = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), mats.steelMid);
  trafo.position.set(2.85, 1.32, 0.2);
  applyNprMesh(trafo, { isFinal, outlineThickness: 0.032 });
  [-0.28, 0.28].forEach((bx) => {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.62, 8), mats.concreteLight);
    ins.position.set(2.85 + bx, 2.15, 0.2);
    g.add(ins);
  });

  // Jendela recessed dengan bingkai baja
  for (let i = 0; i < 2; i++) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.02, 0.14), mats.steel);
    frame.position.set(0.65 + i * 1.32, 2.52, 1.70);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 0.16), winMat);
    pane.position.set(0.65 + i * 1.32, 2.52, 1.71);
    g.add(frame, pane);
  }

  g.add(deck, body, stripe, roof, skylight, door, penstock, trafo);
  g.userData.setPowerOn = (on) => {
    winMat.color.setHex(on ? 0xffe066 : 0x334155);
  };
  return g;
}

export function createTransmissionTower(mats, isFinal = true) {
  const tower = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.11, 0.16, 8.6, 6);
  [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(legGeo, mats.steel);
    leg.position.set(x * 0.68, 4.3, z * 0.68);
    leg.rotation.z = x * 0.09;
    leg.rotation.x = -z * 0.09;
    applyNprMesh(leg, { isFinal, outline: false });
    tower.add(leg);
  });
  [2.2, 4.4, 6.4, 7.6].forEach((y, idx) => {
    const w = 1.45 - idx * 0.22;
    const band = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, w), mats.steelMid);
    band.position.y = y;
    tower.add(band);
  });
  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 0.2), mats.steel);
  arm1.position.y = 7.45;
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 0.18), mats.steel);
  arm2.position.y = 6.2;
  tower.add(arm1, arm2);
  return tower;
}

export function createCatenaryCable(pStart, pMid, pEnd, mats, radius = 0.075) {
  const curve = new THREE.QuadraticBezierCurve3(pStart, pMid, pEnd);
  const geo = new THREE.TubeGeometry(curve, 20, radius, 6, false);
  return new THREE.Mesh(geo, mats.steel);
}
