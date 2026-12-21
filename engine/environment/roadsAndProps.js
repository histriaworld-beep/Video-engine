import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';
import { PALETTE } from '/engine/materials/palette.js';
import { createSiteCabin } from '/engine/assets/machinery/siteProps.js';
import { createClouds } from '/engine/environment/atmosphere.js';

/**
 * engine/environment/roadsAndProps.js (v6)
 * Jalan inspeksi aspal menyatu ke tebing kanan + guardrail + dump truck bergerak (tSec)
 * + bangunan kantor proyek + pepohonan instanced bervariasi.
 */

export function createInspectionRoadAndTruck(scene, mats, grad, isFinal = true) {
  // Jalan aspal inspeksi di atas plateau tebing kanan
  const road = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 100), mats.asphalt);
  road.position.set(13.6, 7.12, -6);
  road.receiveShadow = isFinal;
  scene.add(road);

  // Guardrail tepi kiri jalan menghadap ngarai
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 98), mats.steelLight);
  railBar.position.set(11.3, 7.72, -6);
  scene.add(railBar);
  for (let z = -48; z <= 38; z += 6) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.12), mats.steel);
    post.position.set(11.3, 7.42, z);
    scene.add(post);
  }

  // Kantor proyek di pinggir kanan jalan agar dunia terasa hidup di berbagai angle
  const cabin1 = createSiteCabin(mats, isFinal);
  cabin1.position.set(19.2, 7.12, -16);
  cabin1.rotation.y = -Math.PI * 0.5;
  scene.add(cabin1);

  const cabin2 = createSiteCabin(mats, isFinal);
  cabin2.position.set(-14.2, 7.12, -22);
  cabin2.rotation.y = Math.PI * 0.35;
  scene.add(cabin2);

  // Truk dump proyek berdetail (bergerak berbasis waktu absolut tSec)
  const truck = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.28, 3.6), mats.steel);
  chassis.position.set(0, 0.42, -0.1);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.12, 1.38), mats.orange);
  cab.position.set(0, 1.02, 0.92);
  applyNprMesh(cab, { isFinal, outlineThickness: 0.04 });
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.52, 0.12), mats.glass);
  windshield.position.set(0, 1.18, 1.58);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.94, 2.15), mats.yellow);
  bed.position.set(0, 0.98, -0.78);
  applyNprMesh(bed, { isFinal, outlineThickness: 0.04 });

  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.26, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [[-0.80, 0.32, 1.02], [0.80, 0.32, 1.02], [-0.80, 0.32, -0.98], [0.80, 0.32, -0.98]].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wheelGeo, mats.steel);
    w.position.set(x, y, z);
    w.castShadow = isFinal;
    truck.add(w);
  });
  truck.add(chassis, cab, windshield, bed);
  truck.position.set(13.6, 7.20, -32);
  scene.add(truck);

  // Pepohonan Instanced bervariasi (cemara + bulat) di kedua plateau
  const trunkMat = new THREE.MeshToonMaterial({ color: PALETTE.trunkWood, gradientMap: grad });
  const leafMat1 = new THREE.MeshToonMaterial({ color: PALETTE.foliagePine, gradientMap: grad });
  const leafMat2 = new THREE.MeshToonMaterial({ color: PALETTE.foliageBroad, gradientMap: grad });
  const treeCount = 30;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.20, 0.28, 1.85, 6), trunkMat, treeCount);
  const cones = new THREE.InstancedMesh(new THREE.ConeGeometry(1.42, 3.65, 7), leafMat1, treeCount / 2);
  const puffs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.48, 1), leafMat2, treeCount / 2);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < treeCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = -44 + (i % 15) * 6.0;
    const x = side === 1 ? 18.2 + (i % 3) * 3.1 : -(11.6 + (i % 4) * 3.0);
    // Hindari tumpang tindih dengan kantor proyek
    const finalX = (side === 1 && Math.abs(z + 16) < 4) ? x + 4.8 : x;
    dummy.position.set(finalX, 8.0, z);
    dummy.scale.setScalar(0.84 + (i % 3) * 0.22);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 10.25;
    dummy.updateMatrix();
    if (i < treeCount / 2) cones.setMatrixAt(i, dummy.matrix);
    else puffs.setMatrixAt(i - treeCount / 2, dummy.matrix);
  }
  scene.add(trunks, cones, puffs);

  const cloudAnim = createClouds(scene, 7);

  return {
    truck,
    clouds: cloudAnim.clouds,
    update(tSec) {
      const z = -44 + ((tSec * 5.2) % 90);
      truck.position.z = z;
      cloudAnim.update(tSec);
    },
  };
}
