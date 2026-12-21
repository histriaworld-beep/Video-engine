import * as THREE from 'three';
import { PALETTE } from '/engine/materials/palette.js';

/**
 * engine/environment/mountains.js (v6)
 * Pegunungan multi-ridge stylized (BUKAN kerucut polos!).
 * Menggunakan profil ExtrudeGeometry asimetris + 3 lapis perspektif atmosfer.
 */

export function createLayeredMountains(scene, grad) {
  const layers = [
    { z: -60, color: PALETTE.mountainNear, baseY: 2.0, width: 130, maxH: 22, seed: 1.1 },
    { z: -86, color: PALETTE.mountainMid,  baseY: 2.5, width: 162, maxH: 32, seed: 2.7 },
    { z: -116, color: PALETTE.mountainFar, baseY: 3.0, width: 196, maxH: 42, seed: 4.3 },
  ];

  layers.forEach((L, li) => {
    const mat = new THREE.MeshToonMaterial({ color: L.color, gradientMap: grad });
    const shape = new THREE.Shape();
    const halfW = L.width * 0.5;
    shape.moveTo(-halfW, -6);

    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = -halfW + t * L.width;
      const n1 = Math.abs(Math.sin(t * Math.PI * 3.0 + L.seed));
      const n2 = Math.abs(Math.cos(t * Math.PI * 5.2 + li * 1.4)) * 0.45;
      // Cekungan sedikit di tengah lembah agar bendungan jadi focal point dramatis
      const valleyDip = 0.58 + 0.42 * Math.abs(t - 0.5) * 2.0;
      const y = (0.28 + n1 * 0.62 + n2 * 0.35) * L.maxH * valleyDip;
      shape.lineTo(x, y);
    }

    shape.lineTo(halfW, -6);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 10 + li * 4,
      bevelEnabled: false,
      curveSegments: 2,
    });
    const ridge = new THREE.Mesh(geo, mat);
    ridge.position.set(0, L.baseY, L.z);
    ridge.castShadow = false;
    ridge.receiveShadow = false;
    scene.add(ridge);
  });
}

export { createInspectionRoadAndTruck } from '/engine/environment/roadsAndProps.js';