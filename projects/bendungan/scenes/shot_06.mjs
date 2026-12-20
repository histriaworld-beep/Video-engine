import { buildBendunganWorld, addCleanEdges, easeInOutQuint } from './bendungan_world.js';
import { createFlowRibbon } from '/engine/helpers/nprWater.js';

/**
 * Shot 06 (60.2s -> 78.5s | Progres 65% -> 85%):
 * - Hujan ekstrem membuat air naik nyaris meluap
 * - Pintu air otomatis & saluran pelimpah (spillway) bertangga terbuka -> memutar turbin listrik!
 */
export async function buildShot({ scene, camera, THREE, createToonGradient, mode }) {
  const world = buildBendunganWorld({ scene, THREE, createToonGradient, mode });
  world.host.position.set(8.6, 7.05, 4.8);
  world.host.scale.setScalar(1.08);

  // Langit badai hujan lebih dramatis
  scene.background = new THREE.Color(0x88a2bd);
  scene.fog = new THREE.Fog(0x88a2bd, 38, 150);

  // Bendungan lengkung
  const segCount = 9;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const angle = (t - 0.5) * 1.15;
    const x = Math.sin(angle) * 14.8;
    const z = -9.5 + (Math.cos(angle) - 1.0) * 10.5;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(2.35, 8.4, 2.5), world.concreteMat);
    seg.position.set(x, 3.6, z);
    seg.rotation.y = angle;
    addCleanEdges(seg, 24, 0x1b1e28, 0.78);
    scene.add(seg);
  }

  // Spillway bertangga di tengah-kiri bendungan
  const stepMat = new THREE.MeshToonMaterial({ color: 0xb9b4ac, gradientMap: world.grad });
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 2.2), stepMat);
    step.position.set(-2.5, 5.4 - s * 1.25, -7.2 + s * 1.5);
    addCleanEdges(step, 24, 0x1b1e28, 0.7);
    scene.add(step);
  }

  // Pintu air kuning otomatis di puncak spillway
  const gate = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 1.8, 0.45),
    new THREE.MeshToonMaterial({ color: 0xf4b400, gradientMap: world.grad })
  );
  gate.position.set(-2.5, 6.9, -7.8);
  addCleanEdges(gate, 24, 0x1b1e28, 0.8);
  scene.add(gate);

  // Ribbon air pelimpah mengalir menuruni spillway bertangga
  const spillRibbon = createFlowRibbon(
    [
      new THREE.Vector3(-2.5, 6.4, -8.0),
      new THREE.Vector3(-2.5, 4.9, -5.6),
      new THREE.Vector3(-2.5, 3.1, -3.6),
      new THREE.Vector3(-2.5, 1.1, -1.5),
      new THREE.Vector3(-2.5, 0.25, 4.0),
    ],
    { width: 3.4, speed: 2.3, opacity: 0.92 }
  );
  spillRibbon.visible = false;
  scene.add(spillRibbon);

  // Turbin listrik berputar di kaki spillway
  const turbine = new THREE.Group();
  const hubMat = new THREE.MeshToonMaterial({ color: 0x22d3ee, gradientMap: world.grad });
  const bladeMat = new THREE.MeshToonMaterial({ color: 0xf4b400, gradientMap: world.grad });
  turbine.add(new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.7, 14), hubMat));
  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 2.2), bladeMat);
    const ang = (b / 6) * Math.PI * 2;
    blade.position.set(Math.cos(ang) * 1.15, 0, Math.sin(ang) * 1.15);
    blade.rotation.y = -ang;
    addCleanEdges(blade, 24, 0x1b1e28, 0.7);
    turbine.add(blade);
  }
  turbine.rotation.z = Math.PI / 2;
  turbine.position.set(-2.5, 1.3, 0.2);
  scene.add(turbine);

  // Hujan miring InstancedMesh (ringan CPU)
  const rainCount = mode === 'final' ? 140 : 80;
  const rainGeo = new THREE.BoxGeometry(0.06, 1.4, 0.06);
  const rainMat = new THREE.MeshBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.65 });
  const rain = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  const dummy = new THREE.Object3D();
  const seeds = Array.from({ length: rainCount }, (_, i) => ({
    x: ((i * 37) % 34) - 17,
    y: (i * 19) % 24,
    z: ((i * 53) % 30) - 14,
  }));
  scene.add(rain);

  return (tSec, progress) => {
    world.updateAmbient(tSec);
    spillRibbon.userData.update(tSec);

    // Animasikan hujan miring
    for (let i = 0; i < rainCount; i++) {
      const s = seeds[i];
      const y = ((s.y - tSec * 18) % 24 + 24) % 24;
      dummy.position.set(s.x - y * 0.08, y, s.z);
      dummy.rotation.z = -0.14;
      dummy.updateMatrix();
      rain.setMatrixAt(i, dummy.matrix);
    }
    rain.instanceMatrix.needsUpdate = true;

    const localT = tSec - 60.2;
    const openT = easeInOutQuint(Math.max(0, Math.min(1, (localT - 6.8) / 1.8)));
    gate.position.y = 6.9 + openT * 1.9;
    spillRibbon.visible = openT > 0.1;

    // Turbin mulai berputar cepat saat air keluar
    turbine.rotation.x += 0.03 + openT * 0.35;
    world.host.userData.setMood(openT > 0.3 ? 'happy' : 'worried');

    const e = easeInOutQuint(progress);
    camera.position.set(2.8 - e * 5.2, 10.2 - e * 1.8, 19.5 - e * 3.5);
    camera.lookAt(-1.8, 3.6, -5.5);
    world.host.lookAt(camera.position.x, world.host.position.y, camera.position.z);
  };
}