import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/environment/terrain.js (v6)
 * Tebing lembah bertingkat (terraced canyon walls) dengan variasi batu & rumput
 * menggantikan kotak datar polos.
 */

export function createCanyonBanks(scene, mats, isFinal = true) {
  function buildBank(side = -1) {
    const bank = new THREE.Group();

    // Lapisan tebing bawah (masuk agak ke arah sungai untuk siluet natural)
    const lowerCliff = new THREE.Mesh(new THREE.BoxGeometry(26, 4.4, 102), mats.rock);
    lowerCliff.position.set(side * 20.6, 0.9, -6);
    applyNprMesh(lowerCliff, { isFinal, outline: false });

    // Lapisan tebing tengah (teras berundak)
    const midCliff = new THREE.Mesh(new THREE.BoxGeometry(25.5, 3.8, 102), mats.rock);
    midCliff.position.set(side * 21.8, 4.5, -6);
    applyNprMesh(midCliff, { isFinal, outline: false });

    // Permukaan rumput atas (plateau lembah)
    const top = new THREE.Mesh(new THREE.BoxGeometry(26.5, 1.25, 102), mats.grass);
    top.position.set(side * 21.6, 6.5, -6);
    applyNprMesh(top, { isFinal, outline: false });

    // Outcrop batu bersudut di sepanjang tepi tebing agar siluet organik
    for (let i = 0; i < 10; i++) {
      const z = -44 + i * 9.2;
      const r = 1.6 + (i % 3) * 0.55;
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mats.rock);
      boulder.position.set(side * (9.2 + (i % 2) * 0.8), 1.4 + (i % 3) * 1.4, z);
      boulder.scale.set(1.2, 0.9, 1.5);
      boulder.rotation.set(i * 0.4, i * 0.9, 0);
      applyNprMesh(boulder, { isFinal, outline: false });
      bank.add(boulder);
    }

    bank.add(lowerCliff, midCliff, top);
    return bank;
  }

  const leftBank = buildBank(-1);
  const rightBank = buildBank(1);
  scene.add(leftBank, rightBank);

  const riverBed = new THREE.Mesh(new THREE.PlaneGeometry(22, 136), mats.riverBed);
  riverBed.rotation.x = -Math.PI / 2;
  riverBed.position.y = -0.9;
  riverBed.receiveShadow = isFinal;
  scene.add(riverBed);

  return { leftBank, rightBank, riverBed };
}
