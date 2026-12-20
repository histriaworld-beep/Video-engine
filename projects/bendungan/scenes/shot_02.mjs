import { buildBendunganWorld, addCleanEdges, easeInOutQuint } from './bendungan_world.js';

export async function buildShot({ scene, camera, THREE, createToonGradient, mode }) {
  const world = buildBendunganWorld({ scene, THREE, createToonGradient, mode });
  world.host.userData.setMood('worried');
  world.host.position.set(8.6, 7.05, 4.2);
  world.host.scale.setScalar(1.15);

  // Palang/corong pengecoran sementara di atas sungai supaya asal beton jatuh jelas
  const chuteMat = new THREE.MeshToonMaterial({ color: 0xf4b400, gradientMap: world.grad });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.55, 0.55), chuteMat);
  beam.position.set(2.5, 6.2, -9.0);
  addCleanEdges(beam, 24, 0x1b1e28, 0.75);
  scene.add(beam);

  // Adukan beton basah jatuh ke sungai deras lalu hanyut
  const blobs = [];
  const blobMat = new THREE.MeshToonMaterial({ color: 0xb0aba3, gradientMap: world.grad });
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 + (i % 3) * 0.22, 0), blobMat);
    addCleanEdges(b, 28, 0x1b1e28, 0.55);
    scene.add(b);
    blobs.push(b);
  }

  return (tSec, progress) => {
    world.updateAmbient(tSec);

    blobs.forEach((b, i) => {
      const cycle = ((tSec - 7.0) * 0.75 + i * 0.22) % 1.9;
      if (cycle < 0) return;
      b.position.x = Math.sin(i * 2.4 + tSec * 2.5) * 2.4;
      b.position.y = Math.max(0.28, 5.4 - cycle * 9.0) + Math.sin(tSec * 7 + i) * 0.1;
      b.position.z = -9.0 + cycle * 15.5;
      b.rotation.x += 0.05;
      b.rotation.y += 0.04;
    });

    world.host.userData.armL.rotation.z = 0.75 + Math.sin(tSec * 6.5) * 0.22;
    world.host.userData.armR.rotation.z = -0.75 - Math.sin(tSec * 6.5) * 0.22;

    // Kamera di dalam koridor lembah (tanpa terhalang tebing)
    const e = easeInOutQuint(progress);
    camera.position.set(-2.6 + e * 5.0, 9.0 - e * 1.4, 18.5 - e * 4.0);
    camera.lookAt(0.5, 2.2, -3.5);
    world.host.lookAt(camera.position.x, world.host.position.y, camera.position.z);
  };
}