import { buildBendunganWorld, addCleanEdges, easeInOutQuint } from './bendungan_world.js';

/**
 * Shot 07 (78.5s -> 99.24s | Progres 85% -> 100% + CTA):
 * - Terowongan pengalih ditutup
 * - Waduk terisi penuh air biru tenang
 * - Lampu puncak bendungan & rumah pembangkit menyala
 * - Wide heroic vista + host merayakan 100%!
 */
export async function buildShot({ scene, camera, THREE, createToonGradient, mode }) {
  const world = buildBendunganWorld({ scene, THREE, createToonGradient, mode });
  world.host.userData.setMood('happy');
  world.host.position.set(8.6, 7.05, 4.8);
  world.host.scale.setScalar(1.1);

  // Bendungan lengkung final + crest
  const segCount = 9;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const angle = (t - 0.5) * 1.15;
    const x = Math.sin(angle) * 14.8;
    const z = -9.5 + (Math.cos(angle) - 1.0) * 10.5;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(2.35, 8.4, 2.6), world.concreteMat);
    seg.position.set(x, 3.6, z);
    seg.rotation.y = angle;
    addCleanEdges(seg, 24, 0x1b1e28, 0.78);
    scene.add(seg);
  }

  // Terowongan pengalih ditutup pelat baja
  const plug = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 3.4, 4.0),
    new THREE.MeshToonMaterial({ color: 0x475569, gradientMap: world.grad })
  );
  plug.position.set(-7.3, 4.2, -9.5);
  addCleanEdges(plug, 24, 0x1b1e28, 0.8);
  scene.add(plug);

  // Air waduk belakang bendungan perlahan naik tenang
  const reservoirMat = new THREE.MeshToonMaterial({ color: 0x2ca8d8, gradientMap: world.grad });
  const reservoir = new THREE.Mesh(new THREE.BoxGeometry(15.2, 7.2, 26), reservoirMat);
  reservoir.position.set(0, -1.5, -23.0);
  scene.add(reservoir);

  // Rumah pembangkit listrik + lampu di puncak bendungan
  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 2.6, 3.2),
    new THREE.MeshToonMaterial({ color: 0xe2dfd8, gradientMap: world.grad })
  );
  ph.position.set(3.2, 1.3, -4.8);
  addCleanEdges(ph, 24, 0x1b1e28, 0.75);
  scene.add(ph);

  const glowMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const lamps = [];
  for (let i = 0; i < 5; i++) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.6, 8), new THREE.MeshBasicMaterial({ color: 0x1e293b }));
    pole.position.set(-5.6 + i * 2.8, 8.6, -9.4);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), glowMat);
    bulb.position.set(-5.6 + i * 2.8, 9.5, -9.4);
    scene.add(pole, bulb);
    lamps.push(bulb);
  }

  return (tSec, progress) => {
    world.updateAmbient(tSec);
    const localT = tSec - 78.5;

    // Pintu terowongan turun menutup
    const closeT = easeInOutQuint(Math.min(1, localT / 3.0));
    plug.position.y = 4.2 - closeT * 3.1;

    // Air waduk terisi naik perlahan
    const fillT = easeInOutQuint(Math.min(1, Math.max(0, (localT - 1.5) / 7.5)));
    reservoir.position.y = -1.5 + fillT * 4.4;

    // Lampu pembangkit menyala saat mendekati 100% (~10s+)
    glowMat.color.setHex(localT >= 9.0 ? 0xffeb3b : 0x334155);

    // Host merayakan 100%
    world.host.userData.armR.rotation.z = -2.35 + Math.sin(tSec * 5.2) * 0.2;
    world.host.userData.armL.rotation.z = 2.35 - Math.sin(tSec * 5.2) * 0.2;

    // Wide heroic pull-back
    const e = easeInOutQuint(progress);
    camera.position.set(1.5 + e * 3.2, 8.8 + e * 4.2, 16.5 + e * 9.5);
    camera.lookAt(0, 3.8, -8.5);
    world.host.lookAt(camera.position.x, world.host.position.y, camera.position.z);
  };
}