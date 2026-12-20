import { buildBendunganWorld, addCleanEdges, easeInOutQuint, easeOutBack } from './bendungan_world.js';

/**
 * Shot 05 (42.5s -> 60.2s | Progres 35% -> 65%):
 * - Paruh 1: Air merembes lewat celah tanah di bawah fondasi dan mengangkat bendungan (uplift)
 * - Paruh 2: Fondasi digali dalam mengunci ke batu dasar (bedrock) + suntikan semen kedap air
 */
export async function buildShot({ scene, camera, THREE, createToonGradient, mode }) {
  const world = buildBendunganWorld({ scene, THREE, createToonGradient, mode });
  world.host.position.set(8.6, 7.05, 4.5);
  world.host.scale.setScalar(1.08);

  // Lapisan cutaway tanah & bedrock tepat di depan bendungan
  const soilMat = new THREE.MeshToonMaterial({ color: 0xa87c4f, gradientMap: world.grad });
  const soilLayer = new THREE.Mesh(new THREE.BoxGeometry(15.0, 3.0, 5.2), soilMat);
  soilLayer.position.set(0, -1.6, -6.5);
  addCleanEdges(soilLayer, 28, 0x2b2d34, 0.55);
  scene.add(soilLayer);

  const bedrockMat = new THREE.MeshToonMaterial({ color: 0x525866, gradientMap: world.grad });
  const bedrock = new THREE.Mesh(new THREE.BoxGeometry(16.0, 2.8, 5.8), bedrockMat);
  bedrock.position.set(0, -4.5, -6.5);
  addCleanEdges(bedrock, 28, 0x1b1e28, 0.7);
  scene.add(bedrock);

  // Bendungan lengkung di atas fondasi
  const damGroup = new THREE.Group();
  const segCount = 7;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const angle = (t - 0.5) * 1.1;
    const x = Math.sin(angle) * 14.5;
    const z = -9.5 + (Math.cos(angle) - 1.0) * 9.5;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(2.6, 7.4, 2.8), world.concreteMat);
    seg.position.set(x, 3.6, z);
    seg.rotation.y = angle;
    addCleanEdges(seg, 24, 0x1b1e28, 0.75);
    damGroup.add(seg);
  }
  scene.add(damGroup);

  // Air rembesan & panah angkat ke atas (uplift)
  const seepMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 });
  const seepDrops = [];
  for (let i = 0; i < 10; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), seepMat);
    scene.add(d);
    seepDrops.push(d);
  }
  const upliftArrows = [
    new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-3.2, -2.5, -4.2), 2.8, 0xf04438, 0.8, 0.55),
    new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.0, -2.5, -4.2), 2.8, 0xf04438, 0.8, 0.55),
    new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(3.2, -2.5, -4.2), 2.8, 0xf04438, 0.8, 0.55),
  ];
  upliftArrows.forEach((a) => scene.add(a));

  // Paruh 2: Kunci fondasi dalam (key trench) & kolom suntikan semen (grouting)
  const keyTrench = new THREE.Mesh(new THREE.BoxGeometry(14.2, 4.2, 2.2), world.concreteMat);
  keyTrench.position.set(0, -1.8, -6.4);
  addCleanEdges(keyTrench, 24, 0x1b1e28, 0.75);
  keyTrench.visible = false;
  scene.add(keyTrench);

  const groutMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const groutCols = [];
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3.6, 10), groutMat);
    c.position.set(-5.0 + i * 2.0, -3.5, -4.0);
    c.visible = false;
    scene.add(c);
    groutCols.push(c);
  }

  return (tSec, progress) => {
    world.updateAmbient(tSec);
    const localT = tSec - 42.5;

    if (localT < 8.2) {
      // Paruh 1: rembesan merayap di bawah fondasi & mengangkat bendungan
      const lift = easeInOutQuint(Math.min(1, localT / 5.5)) * 0.85;
      damGroup.position.y = lift;
      keyTrench.visible = false;
      groutCols.forEach((c) => (c.visible = false));
      upliftArrows.forEach((a) => (a.visible = true));

      seepDrops.forEach((d, i) => {
        d.visible = true;
        const p = ((localT * 0.7 + i * 0.1) % 1);
        d.position.set(-6 + i * 1.3, -1.8 + Math.sin(p * Math.PI) * 0.5, -8.5 + p * 6.0);
      });
      world.host.userData.setMood('worried');
    } else {
      // Paruh 2: gali ke bedrock & suntik semen kedap air
      damGroup.position.y = 0;
      seepDrops.forEach((d) => (d.visible = false));
      upliftArrows.forEach((a) => (a.visible = false));

      keyTrench.visible = true;
      const gPop = easeOutBack(Math.min(1, (localT - 8.2) / 1.4));
      keyTrench.scale.y = Math.max(0.1, gPop);

      groutCols.forEach((c, i) => {
        c.visible = localT > 9.6 + i * 0.25;
      });
      world.host.userData.setMood('happy');
      world.host.userData.armR.rotation.z = -2.2 + Math.sin(tSec * 5) * 0.16;
    }

    const e = easeInOutQuint(progress);
    camera.position.set(-2.5 + e * 5.0, 5.2 - e * 0.8, 17.5 - e * 2.5);
    camera.lookAt(0, 0.2, -6.5);
    world.host.lookAt(camera.position.x, world.host.position.y, camera.position.z);
  };
}