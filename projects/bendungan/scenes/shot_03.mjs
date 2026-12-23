import { buildBendunganWorld, addCleanEdges, createExcavator, easeInOutQuint } from './bendungan_world.js';
import { createFlowRibbon } from '/engine/helpers/nprWater.js';
import { snapToSurface, checkPlacement } from '/engine/helpers/snapToSurface.js';
import { ThreeMaterialFactory } from '/premium-library/core/materialManager/threeMaterialFactory.js';
import { buildExcavator20t } from '/premium-library/assets/construction/excavator_20t.js';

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

  // Tabung terowongan masuk ke tebing + cincin portal beton + dinding sayap,
  // agar aliran terlihat masuk mulus, bukan berhenti di petak datar.
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(2.62, 2.62, 7.5, 22, 1, true, 0, Math.PI),
    new THREE.MeshToonMaterial({ color: 0x454e5c, gradientMap: world.grad, side: THREE.DoubleSide })
  );
  tube.rotation.z = Math.PI / 2;
  tube.rotation.y = Math.PI / 2;
  tube.position.set(-10.6, 0.15, -9.5);
  scene.add(tube);
  const ringMat = new THREE.MeshToonMaterial({ color: 0xb9c2cc, gradientMap: world.grad });
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.86 - i * 0.1, 0.3, 8, 24, Math.PI), ringMat);
    ring.position.set(-7.3 - i * 0.55, 0.15, -9.5);
    ring.rotation.y = Math.PI / 2;
    scene.add(ring);
  }
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.4, 0.7), ringMat);
    wing.position.set(-7.8, 1.2, -9.5 + side * 4.1);
    wing.rotation.y = side * 0.5;
    addCleanEdges(wing, 30, 0x1b1e28, 0.5);
    scene.add(wing);
  }
  // Buih di mulut terowongan
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 9; i++) {
    const foam = new THREE.Mesh(new THREE.SphereGeometry(0.17 + (i % 3) * 0.07, 10, 8), foamMat);
    foam.position.set(-6.9 + (i % 3) * 0.4, 0.16, -11.1 + i * 0.36);
    foam.scale.y = 0.45;
    scene.add(foam);
  }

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
  const excavatorBuilt = buildExcavator20t(THREE, new ThreeMaterialFactory(THREE));
  const excavator = excavatorBuilt.root || excavatorBuilt.group || excavatorBuilt;
  excavator.scale.setScalar(0.85);
  excavator.position.set(-0.6, 0.5, -1.2);
  excavator.rotation.y = -0.9;
  scene.add(excavator);
  snapToSurface(excavator, 0.35, { shadowParent: scene, shadowOpacity: 0.34 });
  checkPlacement('ExcavatorKuning', 'land_machine', 'COFFERDAM');

  // Pindahkan host ke atas tanggul kering sebelah ekskavator (100% logis & jelas terlihat!)
  world.host.position.set(3.8, 0.5, 0.2);
  world.host.scale.setScalar(0.62);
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
    const boomPremium = excavator.getObjectByName('boom');
    if (boomPremium) boomPremium.rotation.x = Math.sin(tSec * 2.4) * 0.1;

    // Host merayakan "Progres 10%!"
    world.host.userData.armR.rotation.z = -2.35 + Math.sin(tSec * 5.2) * 0.18;

    // Kamera terbuka lebar menampilkan terowongan + ribbon + ekskavator + host
    const e = easeInOutQuint(progress);
    if (tSec < 13.4) { camera.position.set(7, 7.5, 10); camera.lookAt(-6.5, 1.2, -8); }
    else if (tSec < 14.6) { camera.position.set(-1.5, 4.2, -1); camera.lookAt(-7.2, 1.3, -9.5); }
    else if (tSec < 15.8) { camera.position.set(8, 8.5, 14); camera.lookAt(-1, 1.2, -2); }
    else if (tSec < 16.8) { camera.position.set(5.5, 5.5, 7); camera.lookAt(-0.6, 1.6, -1.2); }
    else { camera.position.set(6, 6.5, 9); camera.lookAt(2.8, 1.4, -0.5); }
    world.host.lookAt(camera.position.x, world.host.position.y, camera.position.z);
  };
}