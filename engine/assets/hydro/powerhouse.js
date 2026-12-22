import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/hydro/powerhouse.js (V7.1 — Industrial Hydroelectric Station)
 * Menggantikan bentuk rumah sederhana menjadi fasilitas industri PLTA bertingkat:
 * - Main Turbine Hall (3 bay ber-pilaster beton vertikal + glazing vertikal recessed)
 * - Lower Control Wing asimetris di sisi kanan
 * - Overhead Yellow Gantry Crane di dek tailrace
 * - Twin angled flanged penstock pipes + concrete tailrace outfall
 * - Substation transformer yard dengan sirip pendingin & porcelain bushings
 */

export function createPowerhouse(mats, isFinal = true) {
  const g = new THREE.Group();
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x3b4e63,
    emissive: 0x000000,
    emissiveIntensity: 0.0,
    roughness: 0.22,
    metalness: 0.15,
  });

  // Pondasi beton bertingkat & tailrace outfall
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.9, 5.4), mats.concreteDark);
  deck.position.set(0.2, -0.22, 0);
  applyNprMesh(deck, { isFinal, outline: false });

  const outfall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.42), mats.steelMid);
  outfall.position.set(-0.4, 0.20, 2.55);

  // Main Turbine Hall (volume tinggi kiri-tengah)
  const hall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.65, 3.6), mats.concreteLight);
  hall.position.set(-0.65, 2.52, -0.1);
  applyNprMesh(hall, { isFinal, outline: false });

  // Structural concrete pilasters (4 kolom vertikal membentuk 3 bay industri)
  [-2.72, -1.35, 0.05, 1.42].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.72, 3.76), mats.concreteDark);
    pil.position.set(px, 2.52, -0.1);
    g.add(pil);
  });

  // Parapet atap beton & monitor skylight metal
  const hallRoof = new THREE.Mesh(new THREE.BoxGeometry(4.78, 0.34, 4.02), mats.steelMid);
  hallRoof.position.set(-0.65, 4.46, -0.1);
  applyNprMesh(hallRoof, { isFinal, outline: false });
  const monitor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.46, 1.35), mats.steelLight);
  monitor.position.set(-0.65, 4.82, -0.1);
  const skylight = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.26, 1.42), mats.glass);
  skylight.position.set(-0.65, 4.86, -0.1);

  // Lower Control Wing (sisi kanan, ketinggian berbeda agar massing arsitektural)
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.35, 2.9), mats.concreteLight);
  wing.position.set(2.45, 1.88, 0.15);
  applyNprMesh(wing, { isFinal, outline: false });
  const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.28, 3.22), mats.steelMid);
  wingRoof.position.set(2.45, 3.16, 0.15);

  // Yellow Overhead Industrial Gantry Crane di sisi depan hall
  [-2.6, 1.3].forEach((gx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.15, 0.20), mats.yellow);
    leg.position.set(gx, 1.25, 2.15);
    g.add(leg);
  });
  const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.24, 0.32), mats.yellow);
  gantryBeam.position.set(-0.65, 1.88, 2.15);

  // Band keselamatan kuning di pinggir bawah hall
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.46, 0.18, 3.66), mats.yellow);
  stripe.position.set(-0.65, 0.92, -0.1);

  // Pintu roll-up bay servis di bay kiri
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.85, 0.16), mats.steelLight);
  door.position.set(-2.02, 1.68, 1.72);

  // Jendela vertikal recessed di bay tengah & kanan + control wing
  [-0.65, 0.72].forEach((wx) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.92, 0.14), mats.steel);
    frame.position.set(wx, 2.68, 1.70);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.70, 0.17), winMat);
    pane.position.set(wx, 2.68, 1.71);
    g.add(frame, pane);
  });
  const wingWin = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.78, 0.17), winMat);
  wingWin.position.set(2.45, 2.18, 1.61);

  // Twin flanged steel penstock conduits menghubungkan intake bendungan ke hall
  [-1.55, 0.10].forEach((px) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 4.2, 14), mats.steelLight);
    pipe.rotation.x = Math.PI * 0.34;
    pipe.position.set(px, 2.75, -2.75);
    applyNprMesh(pipe, { isFinal, outline: false });
    g.add(pipe);

    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.14, 14), mats.steelMid);
    flange.rotation.x = Math.PI * 0.34;
    flange.position.set(px, 2.30, -2.25);
    g.add(flange);
  });

  // Mini substation transformer yard di atap control wing
  const trafo = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.05), mats.steelMid);
  trafo.position.set(2.45, 3.74, 0.15);
  [-0.3, 0, 0.3].forEach((bx) => {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.65, 8), mats.concreteLight);
    ins.position.set(2.45 + bx, 4.50, 0.15);
    g.add(ins);
  });

  g.add(deck, outfall, hall, hallRoof, monitor, skylight, wing, wingRoof, gantryBeam, stripe, door, wingWin, trafo);
  g.userData.setPowerOn = (on) => {
    winMat.color.setHex(on ? 0xffe480 : 0x3b4e63);
    winMat.emissive.setHex(on ? 0xffc83b : 0x000000);
    winMat.emissiveIntensity = on ? 1.15 : 0.0;
  };
  return g;
}

export function createTransmissionTower(mats, isFinal = true) {
  const tower = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.11, 0.16, 8.6, 6);
  [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(legGeo, mats.steelLight);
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
  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 0.2), mats.steelLight);
  arm1.position.y = 7.45;
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 0.18), mats.steelLight);
  arm2.position.y = 6.2;
  tower.add(arm1, arm2);
  return tower;
}

export function createCatenaryCable(pStart, pMid, pEnd, mats, radius = 0.075) {
  const curve = new THREE.QuadraticBezierCurve3(pStart, pMid, pEnd);
  const geo = new THREE.TubeGeometry(curve, 22, radius, 6, false);
  return new THREE.Mesh(geo, mats.steel);
}
