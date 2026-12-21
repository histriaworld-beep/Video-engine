import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';
import { createFlowRibbon } from '/engine/helpers/nprWater.js';

/**
 * engine/assets/hydro/spillway.js (v6)
 * Stepped spillway dengan dinding samping beton abu sedang, pintu radial baja bertulang,
 * stilling basin peredam energi di kaki, dan flow ribbon berbusa.
 */

export function createSpillway(mats, spillX = -2.4, isFinal = true) {
  const g = new THREE.Group();

  // Tangga spillway bertingkat (stepped chute)
  for (let s = 0; s < 6; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.25, 2.0), mats.concreteLight);
    step.position.set(spillX, 5.5 - s * 1.12, -7.2 + s * 1.32);
    applyNprMesh(step, { isFinal, outline: s === 0 || s === 5, outlineThickness: 0.036 });
    g.add(step);
  }

  // Training walls beton abu sedang agar kontras rapi
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 7.6, 9.4), mats.concreteDark);
  sideL.position.set(spillX - 2.22, 2.9, -4.3);
  sideL.rotation.x = 0.70;
  const sideR = sideL.clone();
  sideR.position.x = spillX + 2.22;
  applyNprMesh(sideL, { isFinal, outlineThickness: 0.04 });
  applyNprMesh(sideR, { isFinal, outlineThickness: 0.04 });

  // Stilling basin baffle blocks di kaki spillway
  const basinFloor = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 3.2), mats.concreteDark);
  basinFloor.position.set(spillX, -0.05, 0.65);
  g.add(basinFloor);
  [-1.2, 0, 1.2].forEach((bx) => {
    const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.65), mats.concreteLight);
    baffle.position.set(spillX + bx, 0.35, 0.9);
    g.add(baffle);
  });

  // Pintu air (radial gate) dengan bingkai tulang baja
  const gate = new THREE.Group();
  gate.position.set(spillX, 6.9, -7.9);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(3.92, 1.85, 0.38), mats.yellow);
  applyNprMesh(panel, { isFinal, outlineThickness: 0.04 });
  const ribTop = new THREE.Mesh(new THREE.BoxGeometry(3.98, 0.16, 0.50), mats.steel);
  ribTop.position.y = 0.65;
  const ribBot = ribTop.clone();
  ribBot.position.y = -0.65;
  gate.add(panel, ribTop, ribBot);

  // Hoist tower frame di atas crest spillway
  [-2.12, 2.12].forEach((hx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.4, 0.44), mats.steelMid);
    post.position.set(spillX + hx, 8.2, -7.9);
    g.add(post);
  });
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.36, 0.54), mats.steel);
  crossBeam.position.set(spillX, 9.85, -7.9);
  g.add(crossBeam);

  // Flow ribbon air deras
  const ribbon = createFlowRibbon(
    [
      new THREE.Vector3(spillX, 6.78, -8.2),
      new THREE.Vector3(spillX, 6.18, -6.4),
      new THREE.Vector3(spillX, 4.92, -4.9),
      new THREE.Vector3(spillX, 3.62, -3.5),
      new THREE.Vector3(spillX, 2.38, -2.0),
      new THREE.Vector3(spillX, 1.15, -0.35),
      new THREE.Vector3(spillX, 0.32, 5.4),
    ],
    { width: 3.48, speed: 2.35, opacity: 0.94 }
  );
  ribbon.visible = false;

  g.add(sideL, sideR, gate, ribbon);
  g.userData = { gate, ribbon };
  return g;
}
