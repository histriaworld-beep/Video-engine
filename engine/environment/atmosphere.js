import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';
import { PALETTE } from '/engine/materials/palette.js';

/**
 * engine/environment/atmosphere.js (v6)
 * Awan stylized ber-outline halus yang bergerak konsisten berbasis waktu absolut (tSec).
 */

export function createClouds(scene, count = 7) {
  const cloudMat = new THREE.MeshBasicMaterial({ color: PALETTE.cloudWhite });
  const clouds = [];

  for (let i = 0; i < count; i++) {
    const cg = new THREE.Group();
    const parts = [
      [0, 0, 0, 3.0],
      [2.6, -0.45, 0, 2.25],
      [-2.5, -0.55, 0, 2.05],
    ];
    parts.forEach(([x, y, z, rad]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), cloudMat);
      m.position.set(x, y, z);
      applyNprMesh(m, {
        isFinal: false,
        castShadow: false,
        receiveShadow: false,
        outline: true,
        outlineThickness: 0.13,
        outlineColor: PALETTE.cloudOutline,
      });
      cg.add(m);
    });
    cg.position.set(-32 + i * 13, 22 + (i % 3) * 2.8, -50 - i * 4.5);
    scene.add(cg);
    clouds.push(cg);
  }

  return {
    clouds,
    update(tSec) {
      clouds.forEach((c, i) => {
        c.position.x = ((-32 + i * 15 + tSec * 0.7) % 80) - 40;
      });
    },
  };
}
