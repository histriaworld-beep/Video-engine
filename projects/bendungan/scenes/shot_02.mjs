import { buildBendunganWorld, addCleanEdges, easeInOutQuint } from './bendungan_world.js';
import { ThreeMaterialFactory } from '/premium-library/core/materialManager/threeMaterialFactory.js';
import { buildTowerCrane } from '/premium-library/assets/construction/tower_crane.js';

export async function buildShot({ scene, camera, THREE, createToonGradient, mode }) {
  const world = buildBendunganWorld({ scene, THREE, createToonGradient, mode });
  world.host.userData.setMood('worried');
  world.host.position.set(5.6, 5.4, 1.5);
  world.host.scale.setScalar(0.62);

  // Tower crane aset premium asli (library), diskala ke dunia bendungan
  const craneBuilt = buildTowerCrane(THREE, new ThreeMaterialFactory(THREE), { trolleyX: 15, cableLength: 17, swing: Math.PI });
  const crane = craneBuilt.root || craneBuilt.group || craneBuilt;
  crane.scale.setScalar(0.34);
  crane.position.set(6.6, 0.1, -9.0);
  scene.add(crane);
  // Bucket + aliran beton basah di bawah trolley crane premium
  const darkMat = new THREE.MeshToonMaterial({ color: 0x2b303a, gradientMap: world.grad });
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 1.25, 12), darkMat);
  bucket.position.set(1.5, 5.6, -9.0);
  scene.add(bucket);
  const wetConcrete = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.52, 5.0, 10),
    new THREE.MeshToonMaterial({ color: 0xa8a29a, gradientMap: world.grad, transparent: true, opacity: 0.92 })
  );
  wetConcrete.position.set(1.5, 2.6, -9.0);
  scene.add(wetConcrete);

  // Adukan beton basah jatuh ke sungai deras lalu hanyut
  const blobs = [];
  const blobMat = new THREE.MeshToonMaterial({ color: 0xb0aba3, gradientMap: world.grad });
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.26 + (i % 3) * 0.08, 10, 8), blobMat);
    b.scale.y = 1.7;
    addCleanEdges(b, 28, 0x1b1e28, 0.55);
    scene.add(b);
    blobs.push(b);
  }

  return (tSec, progress) => {
    world.updateAmbient(tSec);

    blobs.forEach((b, i) => {
      const cycle = ((tSec - 7.0) * 0.75 + i * 0.22) % 1.9;
      if (cycle < 0) return;
      b.position.x = 1.5 + Math.sin(i * 2.4 + tSec * 2.5) * 1.4;
      b.position.y = Math.max(0.28, 5.4 - cycle * 9.0) + Math.sin(tSec * 7 + i) * 0.1;
      b.position.z = -9.0 + cycle * 15.5;
      b.rotation.x += 0.05;
      b.rotation.y += 0.04;
    });

    world.host.userData.armL.rotation.z = 0.75 + Math.sin(tSec * 6.5) * 0.22;
    world.host.userData.armR.rotation.z = -0.75 - Math.sin(tSec * 6.5) * 0.22;

    // Kamera di dalam koridor lembah (tanpa terhalang tebing)
    const e = easeInOutQuint(progress);
    if (tSec < 9.6) { camera.position.set(-7, 10, 14); camera.lookAt(3.5, 5, -9); }
    else { camera.position.set(-5, 8.5, 12); camera.lookAt(2, 3.5, -8); }
    world.host.lookAt(camera.position.x, world.host.position.y, camera.position.z);
  };
}