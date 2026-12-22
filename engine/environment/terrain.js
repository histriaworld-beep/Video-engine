import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/environment/terrain.js (V7 — Sculpted Continuous Canyon Terrain)
 * Menggantikan kotak tebing datar V6 dengan heightfield lembah berkontur alami
 * (slope halus di tepi sungai -> dinding batu berteras -> plateau rumput highland).
 */

export function createCanyonBanks(scene, mats, isFinal = true) {
  function buildSculptedBank(side = -1) {
    const geo = new THREE.PlaneGeometry(34, 108, 18, 28);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i); // -17 .. +17
      const lz = pos.getZ(i); // -54 .. +54

      // Jarak ke tengah sungai (tepi dekat sungai berada di lx * side = -17)
      const distFromRiver = side === 1 ? (lx + 17) : (17 - lx);
      const t = Math.max(0, Math.min(1, distFromRiver / 10.5));
      // Kurva S-slope tebing + sedikit undulasi organik
      const smooth = t * t * (3 - 2 * t);
      const ridgeNoise = Math.sin(lz * 0.14 + side * 1.7) * 0.55 + Math.cos(distFromRiver * 0.45 + lz * 0.08) * 0.32;
      const y = -0.8 + smooth * 7.85 + (distFromRiver > 12 ? 0.05 : ridgeNoise * (0.4 + 0.6 * smooth));
      pos.setY(i, y);
    }
    geo.computeVertexNormals();

    const bankMesh = new THREE.Mesh(geo, mats.rock);
    bankMesh.position.set(side * 24.5, 0, -6);
    applyNprMesh(bankMesh, { isFinal, outline: false });

    // Top plateau grass pad (rata untuk jalan, site cabin, pohon, dan host!)
    const plateau = new THREE.Mesh(new THREE.BoxGeometry(24, 0.8, 104), mats.grass);
    plateau.position.set(side * 23.0, 6.72, -6);
    applyNprMesh(plateau, { isFinal, outline: false });

    const bank = new THREE.Group();
    bank.add(bankMesh, plateau);

    // Outcrop batu bersudut di sepanjang tepi sungai
    for (let i = 0; i < 10; i++) {
      const z = -44 + i * 9.2;
      const r = 1.45 + (i % 3) * 0.48;
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mats.rock);
      boulder.position.set(side * (9.4 + (i % 2) * 0.9), 0.7 + (i % 3) * 0.85, z);
      boulder.scale.set(1.25, 0.85, 1.45);
      boulder.rotation.set(i * 0.4, i * 0.9, 0);
      applyNprMesh(boulder, { isFinal, outline: false });
      bank.add(boulder);
    }
    return bank;
  }

  const leftBank = buildSculptedBank(-1);
  const rightBank = buildSculptedBank(1);
  scene.add(leftBank, rightBank);

  const riverBed = new THREE.Mesh(new THREE.PlaneGeometry(24, 140), mats.riverBed);
  riverBed.rotation.x = -Math.PI / 2;
  riverBed.position.y = -0.95;
  riverBed.receiveShadow = isFinal;
  scene.add(riverBed);

  return { leftBank, rightBank, riverBed };
}
