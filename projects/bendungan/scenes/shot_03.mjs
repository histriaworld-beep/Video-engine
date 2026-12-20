import { buildBendunganWorld, addCleanEdges, createExcavator, easeInOutQuint } from './bendungan_world.js';
import { createFlowRibbon } from '/engine/helpers/nprWater.js';
import { snapToSurface, checkPlacement } from '/engine/helpers/snapToSurface.js';

export async function buildShot({ scene, camera, THREE, createToonGradient, mode }) {
  const world = buildBendunganWorld({ scene, THREE, createToonGradient, mode });
  world.host.userData.setMood('happy');

  // Portal terowongan pengalih di sisi tebing kiri
  const portalMat = new THREE.MeshToonMaterial({ color: 0x5c626d, gradientMap: world.grad });
  const portal = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.6, 8, 22, Math.PI), portalMat);
  portal.position.set(-7.3, 0.15, -9.5);
  portal.rotation.y = Math.PI / 2;
  addCleanEdges(portal, 30, 0x1b1e28, 0.78);
  scene.add(portal);

  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 22, 0, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x0f1724 })
  );
  hole.position.set(-7.22, 0.15, -9.5);
  hole.rotation.y = Math.PI / 2;
  scene.add(hole);

  // Ribbon air berbelok masuk terowongan pengalih
  const divertRibbon = createFlowRibbon(
    [
      new THREE.Vector3(0.5, 0.25, -28),
      new THREE.Vector3(-2.4, 0.25, -19),
      new THREE.Vector3(-5.8, 0.25, -13),
      new THREE.Vector3(-7.6, 0.25, -9.5),
    ],
    { width: 3.8, speed: 1.55, opacity: 0.92 }
  );
  scene.add(divertRibbon);

  // Tanggul cofferdam tanah kering sementara
  const cofferMat = new THREE.MeshToonMaterial({ color: 0xb38b5d, gradientMap: world.grad });
  const cofferdam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.35, 7.2), cofferMat);
  cofferdam.position.set(0, -0.32, -1.2);
  addCleanEdges(cofferdam, 30, 0x2b2d34, 0.5);
  scene.add(cofferdam);

  // Ekskavator kuning menapak aman di atas cofferdam
  const excavator = createExcavator(world.grad);
  excavator.position.set(-0.6, 0.5, -1.2);
  excavator.rotation.y = -0.35;
  scene.add(excavator);
  snapToSurface(excavator, 0.35, { shadowParent: scene, shadowOpacity: 0.34 });
  checkPlacement('ExcavatorKuning', 'land_machine', 'COFFERDAM');

  // Pindahkan host ke atas tanggul kering sebelah ekskavator (100% logis & jelas terlihat!)
  world.host.position.set(3.8, 0.5, 0.2);
  world.host.scale.setScalar(1.05);
  snapToSurface(world.host, 0.35, { shadowParent: scene, shadowOpacity: 0.30 });
  checkPlacement('HostEngineer', 'character', 'COFFERDAM');

  return (tSec, progress) => {
    world.updateAmbient(tSec);
    divertRibbon.userData.update(tSec);

    // Perlahan surutkan air tengah sampai dasar sungai kering total
    const dryT = easeInOutQuint(Math.min(1, progress * 1.1));
    world.water.position.y = -dryT * 1.15;
    world.mainFlow.position.y = -dryT * 1.15;

    // Ekskavator menggali halus
    excavator.userData.armGroup.rotation.z = Math.sin(tSec * 2.4) * 0.14;

    // Host merayakan "Progres 10%!"
    world.host.userData.armR.rotation.z = -2.35 + Math.sin(tSec * 5.2) * 0.18;

    // Kamera terbuka lebar menampilkan terowongan + ribbon + ekskavator + host
    const e = easeInOutQuint(progress);
    camera.position.set(3.8 - e * 4.5, 8.8 - e * 1.4, 18.8 - e * 4.2);
    camera.lookAt(-0.8, 1.8, -4.2);
    world.host.lookAt(camera.position.x, world.host.position.y, camera.position.z);
  };
}