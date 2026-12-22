import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';
import { createSpillwayWater } from '/engine/water/spillwayWater.js';

/**
 * engine/assets/hydro/spillway.js (V7)
 * Ogee-stepped spillway dengan training walls bevel, twin hoist piers,
 * radial steel gate bertulang, baffle blocks, dan V7 spillwayWater (chute + plunge-pool foam ring!).
 */

export function createSpillway(mats, spillX = -2.4, isFinal = true) {
  const g = new THREE.Group();

  // Tangga spillway bertingkat (stepped energy dissipator)
  for (let s = 0; s < 6; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.15, 1.25, 2.05), mats.concreteLight);
    step.position.set(spillX, 5.5 - s * 1.12, -7.2 + s * 1.32);
    applyNprMesh(step, { isFinal, outline: false });
    g.add(step);
  }

  // Training walls beton abu sedang
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 7.8, 9.6), mats.concreteDark);
  sideL.position.set(spillX - 2.26, 2.9, -4.3);
  sideL.rotation.x = 0.70;
  const sideR = sideL.clone();
  sideR.position.x = spillX + 2.26;
  applyNprMesh(sideL, { isFinal, outline: false });
  applyNprMesh(sideR, { isFinal, outline: false });

  // Stilling basin & baffle blocks
  const basinFloor = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.45, 3.6), mats.concreteDark);
  basinFloor.position.set(spillX, -0.05, 0.75);
  g.add(basinFloor);
  [-1.25, 0, 1.25].forEach((bx) => {
    const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.65), mats.concreteLight);
    baffle.position.set(spillX + bx, 0.36, 0.95);
    g.add(baffle);
  });

  // Pintu air (radial gate) dengan rangka tulang baja
  const gate = new THREE.Group();
  gate.position.set(spillX, 6.9, -7.9);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(3.96, 1.88, 0.40), mats.yellow);
  applyNprMesh(panel, { isFinal, outline: false });
  const ribTop = new THREE.Mesh(new THREE.BoxGeometry(4.02, 0.16, 0.52), mats.steel);
  ribTop.position.y = 0.65;
  const ribBot = ribTop.clone();
  ribBot.position.y = -0.65;
  gate.add(panel, ribTop, ribBot);

  // Twin concrete hoist piers + gantry crossbeam
  [-2.2, 2.2].forEach((hx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.6, 0.62), mats.concreteDark);
    post.position.set(spillX + hx, 8.2, -7.9);
    g.add(post);
  });
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.42, 0.66), mats.steel);
  crossBeam.position.set(spillX, 9.95, -7.9);
  g.add(crossBeam);

  // V7 Spillway Water: aerated chute + plunge pool turbulence foam ring!
  const waterSys = createSpillwayWater(
    [
      new THREE.Vector3(spillX, 6.78, -8.2),
      new THREE.Vector3(spillX, 6.18, -6.4),
      new THREE.Vector3(spillX, 4.92, -4.9),
      new THREE.Vector3(spillX, 3.62, -3.5),
      new THREE.Vector3(spillX, 2.38, -2.0),
      new THREE.Vector3(spillX, 1.15, -0.35),
      new THREE.Vector3(spillX, 0.34, 5.4),
    ],
    new THREE.Vector3(spillX, 0.27, 2.2),
    { width: 3.55, speed: 2.6, opacity: 0.95 }
  );
  waterSys.visible = false;

  g.add(sideL, sideR, gate, waterSys);
  g.userData = { gate, ribbon: waterSys, waterSys };
  return g;
}
