import { buildBendunganWorld, addCleanEdges, easeInOutQuint, easeOutBack } from './bendungan_world.js';

export async function buildShot({ scene, camera, THREE, createToonGradient, mode }) {
  const world = buildBendunganWorld({ scene, THREE, createToonGradient, mode });
  world.host.userData.setMood('worried');

  // Posisikan karakter host di bibir tebing kanan agar wajah & helm terlihat jelas
  world.host.position.set(8.6, 7.05, 5.2);
  world.host.scale.setScalar(1.15);

  // Bendungan lengkung solid tebal melintang tepat di celah lembah (-7.8 s/d +7.8)
  const damGroup = new THREE.Group();
  const segCount = 9;
  const wallMat = world.concreteMat.clone();
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const angle = (t - 0.5) * 1.15; // melengkung melawan arus (-Z)
    const x = Math.sin(angle) * 14.8;
    const z = -9.5 + (Math.cos(angle) - 1.0) * 10.5;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(2.35, 8.4, 2.2), wallMat);
    seg.position.set(x, 3.6, z);
    seg.rotation.y = angle;
    addCleanEdges(seg, 24, 0x1b1e28, 0.78);
    damGroup.add(seg);
  }

  // Jalan crest mengikuti lengkung bendungan: aspal mulus satu jalur,
  // garis tepi kuning + marka putus-putus putih, tanpa petak-petak.
  const asphaltMat = new THREE.MeshToonMaterial({ color: 0x3d4450, gradientMap: world.grad });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xf4b400 });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const railMat = new THREE.MeshToonMaterial({ color: 0x9fb4c4, gradientMap: world.grad });
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const angle = (t - 0.5) * 1.15;
    const x = Math.sin(angle) * 14.8;
    const z = -9.5 + (Math.cos(angle) - 1.0) * 10.5;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.42, 3.1), asphaltMat);
    slab.position.set(x, 7.95, z);
    slab.rotation.y = angle;
    damGroup.add(slab);
    for (const off of [-1.32, 1.32]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.08, 0.18), edgeMat);
      line.position.set(x + Math.sin(angle) * off, 8.2, z + Math.cos(angle) * off);
      line.rotation.y = angle;
      damGroup.add(line);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.14, 0.14), railMat);
      rail.position.set(x + Math.sin(angle) * (off * 1.08), 8.78, z + Math.cos(angle) * (off * 1.08));
      rail.rotation.y = angle;
      damGroup.add(rail);
    }
    if (i % 2 === 0) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.22), dashMat);
      dash.position.set(x, 8.2, z);
      dash.rotation.y = angle;
      damGroup.add(dash);
    }
  }

  // Garis retak zig-zag menempel langsung di permukaan depan dinding bendungan
  const crackGroup = new THREE.Group();
  const crackMat = new THREE.MeshBasicMaterial({ color: 0xf04438 });
  const pts = [
    [0.0, 7.6, -8.32, 0.25, 1.5, 0.22],
    [-0.22, 6.2, -8.32, 0.25, 1.7, -0.30],
    [0.12, 4.7, -8.32, 0.25, 1.8, 0.26],
    [-0.18, 3.1, -8.32, 0.25, 1.9, -0.22],
    [0.08, 1.4, -8.32, 0.25, 1.7, 0.18],
  ];
  for (const [x, y, z, w, h, rz] of pts) {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), crackMat);
    piece.position.set(x, y, z);
    piece.rotation.z = rz;
    crackGroup.add(piece);
  }
  crackGroup.visible = false;
  damGroup.add(crackGroup);

  scene.add(damGroup);

  return (tSec, progress) => {
    world.updateAmbient(tSec);

    // Pop-in bendungan di 2 detik pertama
    const pop = Math.min(1, progress * 2.8);
    damGroup.scale.y = Math.max(0.08, easeOutBack(pop));

    // Momen bahaya saat kata "jebol!" (~5.0s+)
    const danger = tSec >= 5.0;
    crackGroup.visible = danger;
    const shake = danger ? Math.sin(tSec * 52) * 0.22 * Math.max(0, 1 - (tSec - 5.0) * 0.5) : 0;
    wallMat.color.setHex(danger && Math.floor(tSec * 12) % 2 === 0 ? 0xffb3ad : 0xffffff);

    // Kamera di koridor tengah lembah (bebas halangan tebing!)
    const e = easeInOutQuint(progress);
    camera.position.set(
      3.6 - e * 5.2 + shake,
      10.2 - e * 2.0 + shake * 0.4,
      21.5 - e * 5.0
    );
    camera.lookAt(0.4, 3.6, -8.5);
    world.host.lookAt(camera.position.x, world.host.position.y, camera.position.z);
  };
}