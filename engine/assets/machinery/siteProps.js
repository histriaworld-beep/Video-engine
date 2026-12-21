import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/machinery/siteProps.js
 * Properti keselamatan proyek (safety cones, road barriers, site office cabin).
 */

export function createSafetyCones(scene, mats, positions, isFinal = true) {
  positions.forEach(([x, y, z]) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.52), mats.steel);
    base.position.y = 0.04;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 10), mats.orange);
    cone.position.y = 0.35;
    applyNprMesh(cone, { isFinal, outlineThickness: 0.025 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 0.12, 10), mats.concreteLight);
    band.position.y = 0.38;
    g.add(base, cone, band);
    g.position.set(x, y - 0.32, z);
    scene.add(g);
  });
}

export function createSiteCabin(mats, isFinal = true) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.3, 2.8), mats.concreteLight);
  body.position.y = 1.15;
  applyNprMesh(body, { isFinal, outlineThickness: 0.04 });

  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.28, 3.3), mats.steelMid);
  roof.position.y = 2.42;
  applyNprMesh(roof, { isFinal, outlineThickness: 0.032 });

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.44, 0.22, 2.84), mats.orange);
  stripe.position.y = 0.45;

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.55, 0.12), mats.steel);
  door.position.set(-1.1, 0.9, 1.41);

  const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 0.12), mats.glass);
  win.position.set(0.85, 1.35, 1.41);

  g.add(body, roof, stripe, door, win);
  return g;
}
