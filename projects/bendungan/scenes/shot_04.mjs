import { buildBendunganWorld, addCleanEdges, easeInOutQuint, easeOutBack } from './bendungan_world.js';

/**
 * Shot 04 (21.8s -> 42.5s | Progres 10% -> 35%):
 * - Paruh 1: Dinding lurus tipis terdorong naik oleh air, retak merah & bergetar
 * - Paruh 2: Berganti jadi dinding lengkung (busur panah) bagian bawah tebal,
 *            panah gaya biru/kuning menyalurkan tekanan ke dinding batu kiri & kanan!
 */
export async function buildShot({ scene, camera, THREE, createToonGradient, mode }) {
  const world = buildBendunganWorld({ scene, THREE, createToonGradient, mode });
  world.host.position.set(8.6, 7.05, 4.8);
  world.host.scale.setScalar(1.1);

  // 1. Dinding lurus tipis (bermasalah)
  const thinMat = world.concreteMat.clone();
  const thinWall = new THREE.Mesh(new THREE.BoxGeometry(15.2, 8.0, 0.9), thinMat);
  thinWall.position.set(0, 3.6, -8.5);
  addCleanEdges(thinWall, 24, 0x1b1e28, 0.78);
  scene.add(thinWall);

  // Retak merah pada dinding tipis
  const crackGroup = new THREE.Group();
  const crackMat = new THREE.MeshBasicMaterial({ color: 0xf04438 });
  [
    [0.0, 6.2, 0.5, 0.24, 1.8, 0.25],
    [-0.25, 4.6, 0.5, 0.24, 1.8, -0.28],
    [0.15, 2.9, 0.5, 0.24, 1.8, 0.22],
  ].forEach(([x, y, z, w, h, rz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), crackMat);
    p.position.set(x, y, z);
    p.rotation.z = rz;
    crackGroup.add(p);
  });
  crackGroup.visible = false;
  thinWall.add(crackGroup);

  // 2. Dinding lengkung busur panah + bagian bawah jauh lebih tebal (solusi!)
  const archGroup = new THREE.Group();
  const segCount = 9;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const angle = (t - 0.5) * 1.18;
    const x = Math.sin(angle) * 14.8;
    const z = -9.6 + (Math.cos(angle) - 1.0) * 10.5;

    // Bawah tebal (4.2m) menyempit ke atas (1.6m)
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.4, 4.0), world.concreteMat);
    lower.position.set(x, 1.5, z + 0.5);
    lower.rotation.y = angle;
    addCleanEdges(lower, 24, 0x1b1e28, 0.78);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.35, 4.3, 1.8), world.concreteMat);
    upper.position.set(x, 5.7, z - 0.1);
    upper.rotation.y = angle;
    addCleanEdges(upper, 24, 0x1b1e28, 0.78);

    archGroup.add(lower, upper);
  }
  archGroup.visible = false;
  scene.add(archGroup);

  // Panah gaya dorong air (merah) & penyaluran gaya ke tebing kiri/kanan (kuning)
  const redArrows = [];
  for (let i = 0; i < 3; i++) {
    const a = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-4 + i * 4, 4.2, -13.5), 4.0, 0xf04438, 1.0, 0.7);
    scene.add(a);
    redArrows.push(a);
  }

  const sideArrows = [
    new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0.25).normalize(), new THREE.Vector3(-1.5, 4.8, -8.2), 6.2, 0xffd43b, 1.1, 0.75),
    new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0.25).normalize(), new THREE.Vector3(1.5, 4.8, -8.2), 6.2, 0xffd43b, 1.1, 0.75),
  ];
  sideArrows.forEach((a) => {
    a.visible = false;
    scene.add(a);
  });

  return (tSec, progress) => {
    world.updateAmbient(tSec);
    const localT = tSec - 21.8; // durasi ~20.7s

    if (localT < 8.6) {
      // Paruh 1: tembok lurus tipis terdorong & retak
      thinWall.visible = true;
      archGroup.visible = false;
      sideArrows.forEach((a) => (a.visible = false));
      redArrows.forEach((a) => (a.visible = true));

      const push = easeInOutQuint(Math.min(1, localT / 6.5));
      thinWall.position.z = -8.5 + push * 0.9;
      thinWall.rotation.x = push * 0.08;
      crackGroup.visible = localT > 4.2;
      thinMat.color.setHex(crackGroup.visible && Math.floor(tSec * 10) % 2 === 0 ? 0xffb3ad : 0xffffff);
      world.host.userData.setMood('worried');
    } else {
      // Paruh 2: ganti jadi dinding lengkung tebal bawah + gaya dialirkan ke tebing
      thinWall.visible = false;
      archGroup.visible = true;
      const pop = easeOutBack(Math.min(1, (localT - 8.6) / 1.4));
      archGroup.scale.set(1, Math.max(0.1, pop), 1);

      const showForce = localT > 12.2;
      sideArrows.forEach((a) => (a.visible = showForce));
      redArrows.forEach((a) => (a.visible = !showForce));
      world.host.userData.setMood('happy');
      world.host.userData.armR.rotation.z = -2.2 + Math.sin(tSec * 5) * 0.16;
    }

    // Kamera di koridor lembah (bebas halangan tebing!)
    const e = easeInOutQuint(progress);
    camera.position.set(3.2 - e * 6.4, 10.6 - e * 1.4, 21.5 - e * 4.5);
    camera.lookAt(0, 3.8, -8.5);
    world.host.lookAt(camera.position.x, world.host.position.y, camera.position.z);
  };
}