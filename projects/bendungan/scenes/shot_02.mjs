import { buildBendunganWorld, addCleanEdges, easeInOutQuint } from './bendungan_world.js';

export async function buildShot({ scene, camera, THREE, createToonGradient, mode }) {
  const world = buildBendunganWorld({ scene, THREE, createToonGradient, mode });
  world.host.userData.setMood('worried');
  world.host.position.set(8.6, 7.05, 4.2);
  world.host.scale.setScalar(1.15);

  // Tower crane lattice realistis: mast bersilang, jib, counter-jib,
  // kabel, bucket beton, dan aliran beton basah ke sungai.
  const craneMat = new THREE.MeshToonMaterial({ color: 0xf4b400, gradientMap: world.grad });
  const darkMat = new THREE.MeshToonMaterial({ color: 0x2b303a, gradientMap: world.grad });
  const crane = new THREE.Group();
  crane.position.set(7.6, 0.2, -9.0);
  const mastH = 11.5;
  for (const [mx, mz] of [[-0.55,-0.55],[0.55,-0.55],[-0.55,0.55],[0.55,0.55]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, mastH, 0.22), craneMat);
    leg.position.set(mx, mastH / 2, mz);
    crane.add(leg);
  }
  for (let i = 0; i < 7; i++) {
    const y = 0.8 + i * 1.55;
    for (const rz of [0, Math.PI / 2]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 0.14), craneMat);
      brace.position.set(0, y, rz === 0 ? -0.55 : 0);
      if (rz !== 0) { brace.rotation.y = Math.PI / 2; brace.position.set(-0.55, y, 0); }
      brace.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.62;
      crane.add(brace);
    }
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 2.6), darkMat);
  base.position.y = 0.35; crane.add(base);
  const jib = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.42, 0.42), craneMat);
  jib.position.set(-4.6, mastH + 0.4, 0); crane.add(jib);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 1.2), darkMat);
  counter.position.set(2.6, mastH - 0.2, 0); crane.add(counter);
  const apex = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), craneMat);
  apex.position.set(0, mastH + 1.5, 0); crane.add(apex);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 5.6, 6), darkMat);
  cable.position.set(-8.6, mastH - 2.4, 0); crane.add(cable);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 1.25, 12), darkMat);
  bucket.position.set(-8.6, mastH - 5.7, 0); crane.add(bucket);
  const wetConcrete = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.52, 5.2, 10),
    new THREE.MeshToonMaterial({ color: 0xa8a29a, gradientMap: world.grad, transparent: true, opacity: 0.92 })
  );
  wetConcrete.position.set(-8.6, mastH - 8.9, 0); crane.add(wetConcrete);
  scene.add(crane);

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
      b.position.x = -1.0 + Math.sin(i * 2.4 + tSec * 2.5) * 1.7;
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