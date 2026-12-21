import {
  buildBendunganWorld, createDiversionTunnel, createExcavator, createSafetyCones,
  createSplashSystem, createSignboard, faceCameraYawOnly, playCameraTimeline, orbitCamera, dollyCamera, easeInOutQuint,
} from './bendungan_world.js';
import { applyNprMesh } from '/engine/core/visualEngine.js';
import { createFlowRibbon } from '/engine/helpers/nprWater.js';
import { snapToSurface, checkPlacement } from '/engine/helpers/snapToSurface.js';

/**
 * Shot 03 v6 (14.0 -> 21.8s | Progres 10%):
 * Reusable diversion tunnel + detailed hydraulic excavator + host terpisah aman
 */
export async function buildShot({ scene, camera, THREE, mode }) {
  const world = buildBendunganWorld({ scene, mode, preset: 'day_clear' });
  world.host.userData.setMood('happy');

  const tunnel = createDiversionTunnel(world.mats, { isFinal: world.isFinal });
  scene.add(tunnel);

  const divertRibbon = createFlowRibbon(
    [
      new THREE.Vector3(0.4, 0.25, -28),
      new THREE.Vector3(-2.0, 0.25, -20),
      new THREE.Vector3(-5.0, 0.25, -14.2),
      new THREE.Vector3(-6.9, 0.25, -11.5),
    ],
    { width: 3.5, speed: 1.55, opacity: 0.92 }
  );
  scene.add(divertRibbon);

  const splash = createSplashSystem(28, { origin: new THREE.Vector3(-6.4, 0.45, -11.5), spreadX: 1.6, height: 1.4 });
  scene.add(splash);

  const cofferdam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.35, 7.6), world.mats.cofferdam);
  cofferdam.position.set(0, -0.32, -1.2);
  applyNprMesh(cofferdam, { isFinal: world.isFinal, outline: false });
  scene.add(cofferdam);

  createSafetyCones(scene, world.mats, [[-5.2, 0.68, 2.0], [-1.8, 0.68, 2.0], [1.6, 0.68, 2.0], [5.0, 0.68, 2.0]], world.isFinal);

  const excavator = createExcavator(world.mats, { isFinal: world.isFinal });
  excavator.position.set(-2.6, 0.5, -1.4);
  excavator.rotation.y = -0.55;
  scene.add(excavator);
  snapToSurface(excavator, 0.35, { shadowParent: scene, shadowOpacity: 0.32 });
  checkPlacement('ExcavatorKuning', 'land_machine', 'COFFERDAM');

  world.host.position.set(4.8, 0.5, 0.4);
  world.host.scale.setScalar(1.02);
  snapToSurface(world.host, 0.35, { shadowParent: scene, shadowOpacity: 0.30 });
  checkPlacement('HostEngineer', 'character', 'COFFERDAM');

  const sign10 = createSignboard('10%', 'PROGRES', { bg: '#132a1c', accent: '#4ad36f', width: 2.8, height: 1.25 });
  sign10.position.set(4.8, 4.15, 0.2);
  sign10.visible = false;
  scene.add(sign10);

  return (tSec) => {
    world.updateAmbient(tSec);
    divertRibbon.userData.update(tSec);
    splash.userData.update(tSec, true);

    const localT = tSec - 14.0;
    const dryT = easeInOutQuint(Math.min(1, localT / 6.0));
    world.water.position.y = -dryT * 1.3;
    world.mainFlow.position.y = -dryT * 1.3;
    world.mainFlow.visible = dryT < 0.85;
    sign10.visible = localT >= 5.2;

    excavator.userData.armGroup.rotation.z = Math.sin(tSec * 2.3) * 0.14;
    world.host.userData.armR.rotation.z = 2.25 + Math.sin(tSec * 5.2) * 0.20;

    playCameraTimeline([
      {
        start: 0.0, end: 3.4,
        apply: (p) => orbitCamera(camera, [-2.5, 2.0, -9.5], p, { radius: 22, heightStart: 10.2, heightEnd: 8.2, startAngle: 0.28, endAngle: -0.05 }),
      },
      {
        start: 3.4, end: 5.5,
        apply: (p) => dollyCamera(camera, [1.5, 6.2, 12.2], [-0.4, 4.8, 9.6], [-1.0, 1.8, -1.2], p),
      },
      {
        start: 5.5, end: 7.8,
        apply: (p) => dollyCamera(camera, [2.4, 4.7, 11.4], [2.8, 4.5, 10.2], [4.8, 2.6, 0.3], p),
      },
    ], localT);

    faceCameraYawOnly(world.host, camera);
    faceCameraYawOnly(sign10, camera);
  };
}