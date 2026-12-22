import {
  buildBendunganWorld, createArchDam, createDiversionTunnel, createPowerhouse, createReservoirWater,
  createTransmissionTower, createCatenaryCable, createSignboard, faceCameraYawOnly,
  playCameraTimeline, dollyCamera, orbitCamera, easeInOutQuint,
} from './bendungan_world.js';

/**
 * Shot 07 v6 (78.5 -> 99.24s | Progres 85% -> 100% + Finale):
 * Golden finale preset + reusable diversion tunnel w/ sliding plug + catenary TubeGeometry cables
 * + true wide grand pull-back (radius 36)!
 */
export async function buildShot({ scene, camera, THREE, mode }) {
  const world = buildBendunganWorld({ scene, mode, preset: 'golden_finale' });
  world.host.userData.setMood('happy');

  const damGroup = createArchDam(world.mats, { isFinal: world.isFinal });
  scene.add(damGroup);

  // Reuse diversionTunnel resmi (bukan kotak duplikat!) dengan sliding plug gate
  const tunnel = createDiversionTunnel(world.mats, { isFinal: world.isFinal, withPlug: true });
  tunnel.position.set(-1.5, 0, 3.0);
  scene.add(tunnel);
  const { plug } = tunnel.userData;

  const reservoir = new THREE.Group();
  const resBody = new THREE.Mesh(new THREE.BoxGeometry(19.0, 7.4, 34), world.mats.reservoir);
  resBody.position.set(0, -3.72, 0);
  const resSurface = createReservoirWater({
    width: 19.2,
    depth: 34.2,
    segments: world.isFinal ? 56 : 36,
    fogColor: world.lighting.config.skyColor,
    fogNear: world.lighting.config.fogNear,
    fogFar: world.lighting.config.fogFar,
  });
  reservoir.add(resBody, resSurface);
  reservoir.position.set(0, 2.2, -26.8);
  scene.add(reservoir);

  const ph = createPowerhouse(world.mats, world.isFinal);
  ph.position.set(2.2, 0.3, -4.4);
  ph.userData.setPowerOn(false);
  scene.add(ph);

  // Lampu penerangan di sepanjang puncak bendungan
  const poleMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
  for (let i = 0; i < 6; i++) {
    const x = -6.0 + i * 2.4;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.35, 8), poleMat);
    pole.position.set(x, 8.95, -9.8);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), glowMat);
    bulb.position.set(x, 9.68, -9.8);
    scene.add(pole, bulb);
  }

  // Menara transmisi lattice + kabel catenary TubeGeometry (bukan THREE.Line 1px!)
  const tower = createTransmissionTower(world.mats, world.isFinal);
  tower.position.set(11.6, 7.12, -8.5);
  scene.add(tower);

  const cable1 = createCatenaryCable(
    new THREE.Vector3(5.65, 2.45, -4.2),
    new THREE.Vector3(8.5, 8.8, -6.4),
    new THREE.Vector3(11.6, 13.3, -8.5),
    world.mats,
    0.08
  );
  const cable2 = createCatenaryCable(
    new THREE.Vector3(5.65, 2.45, -4.6),
    new THREE.Vector3(8.8, 9.5, -6.6),
    new THREE.Vector3(11.6, 14.55, -8.5),
    world.mats,
    0.08
  );
  scene.add(cable1, cable2);

  const sign100 = createSignboard('100%', 'BENDUNGAN JADI!', { bg: '#132a1c', accent: '#4ad36f', width: 5.4, height: 2.0 });
  sign100.position.set(0, 12.6, -9.8);
  sign100.visible = false;
  scene.add(sign100);

  return (tSec) => {
    world.updateAmbient(tSec);
    const localT = tSec - 78.5;

    if (plug) {
      plug.position.y = 5.2 - easeInOutQuint(Math.min(1, localT / 3.2)) * 3.55;
    }
    const fillT = easeInOutQuint(Math.min(1, Math.max(0, (localT - 1.5) / 7.2)));
    reservoir.position.y = 2.0 + fillT * 4.85;
    resSurface.userData.update(tSec);

    const on = localT >= 8.8;
    glowMat.color.setHex(on ? 0xffe066 : 0x475569);
    ph.userData.setPowerOn(on);
    sign100.visible = localT >= 10.6;

    world.host.userData.armR.rotation.z = 2.25 + Math.sin(tSec * 5.0) * 0.20;
    world.host.userData.armL.rotation.z = -2.25 - Math.sin(tSec * 5.0) * 0.20;

    playCameraTimeline([
      {
        start: 0.0, end: 4.0,
        apply: (p) => dollyCamera(camera, [1.5, 6.6, 10.6], [-1.0, 5.8, 6.8], [-7.6, 2.2, -8.5], p),
      },
      {
        start: 4.0, end: 9.8,
        apply: (p) => dollyCamera(camera, [1.8, 8.8, 17.5], [2.4, 6.8, 13.5], [1.2, 3.8, -6.5], p),
      },
      {
        start: 9.8, end: 13.2,
        apply: (p) => dollyCamera(camera, [6.4, 9.3, 9.8], [7.2, 9.4, 8.8], [9.2, 9.2, 5.2], p),
      },
      {
        start: 13.2, end: 20.74,
        apply: (p) => orbitCamera(camera, [0, 4.5, -9.5], p, { radius: 38, heightStart: 17.5, heightEnd: 23.0, startAngle: 0.28, endAngle: -0.25 }),
      },
    ], localT);

    faceCameraYawOnly(world.host, camera);
    faceCameraYawOnly(sign100, camera);
  };
}