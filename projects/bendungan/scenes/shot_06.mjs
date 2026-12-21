import {
  buildBendunganWorld, createArchDam, createSpillway, createTurbine,
  createPowerhouse, createSplashSystem, createSignboard, faceCameraYawOnly,
  playCameraTimeline, dollyCamera, orbitCamera, easeInOutQuint,
} from './bendungan_world.js';
import { PALETTE } from '/engine/materials/palette.js';

/**
 * Shot 06 v6 (60.2 -> 78.5s | Progres 65% -> 85%):
 * Storm lighting preset + stepped spillway + vertical hydro turbine (generator statis!) + powerhouse
 */
export async function buildShot({ scene, camera, THREE, mode }) {
  const world = buildBendunganWorld({ scene, mode, preset: 'storm' });

  const damGroup = createArchDam(world.mats, { isFinal: world.isFinal });
  scene.add(damGroup);

  const spillway = createSpillway(world.mats, -2.4, world.isFinal);
  scene.add(spillway);

  const turbine = createTurbine(world.mats, world.grad, world.isFinal);
  turbine.position.set(-2.4, 1.38, 1.65);
  scene.add(turbine);

  const splash = createSplashSystem(44, { origin: new THREE.Vector3(-2.4, 0.5, 1.75), spreadX: 3.8, height: 2.5 });
  scene.add(splash);

  const ph = createPowerhouse(world.mats, world.isFinal);
  ph.position.set(3.4, 0.3, -4.2);
  ph.userData.setPowerOn(false);
  scene.add(ph);

  const sign85 = createSignboard('85%', 'TURBIN AKTIF', { bg: '#132a1c', accent: '#4ad36f', width: 4.2, height: 1.6 });
  sign85.position.set(0.4, 11.4, -8.5);
  sign85.visible = false;
  scene.add(sign85);

  const rainCount = world.isFinal ? 160 : 80;
  const rain = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.06, 1.4, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.62 }),
    rainCount
  );
  const dummy = new THREE.Object3D();
  const seeds = Array.from({ length: rainCount }, (_, i) => ({
    x: ((i * 37) % 34) - 17,
    y: (i * 19) % 24,
    z: ((i * 53) % 30) - 14,
  }));
  scene.add(rain);

  return (tSec) => {
    world.updateAmbient(tSec);
    spillway.userData.ribbon.userData.update(tSec);

    for (let i = 0; i < rainCount; i++) {
      const s = seeds[i];
      const y = ((s.y - tSec * 19) % 24 + 24) % 24;
      dummy.position.set(s.x - y * 0.08, y, s.z);
      dummy.rotation.z = -0.14;
      dummy.updateMatrix();
      rain.setMatrixAt(i, dummy.matrix);
    }
    rain.instanceMatrix.needsUpdate = true;

    const localT = tSec - 60.2;
    const openT = easeInOutQuint(Math.max(0, Math.min(1, (localT - 6.8) / 1.8)));
    spillway.userData.gate.position.y = 6.9 + openT * 1.9;
    spillway.userData.ribbon.visible = openT > 0.1;
    splash.userData.update(tSec, openT > 0.25);
    sign85.visible = localT >= 15.8;

    const spinSpeed = openT > 0.1 ? 4.8 * openT : 0.35;
    turbine.userData.rotor.rotation.x = tSec * spinSpeed;
    ph.userData.setPowerOn(openT > 0.45);
    world.host.userData.setMood(openT > 0.3 ? 'happy' : 'worried');

    const lightning = localT > 3.2 && localT < 3.45;
    scene.background.setHex(lightning ? PALETTE.skyLightning : PALETTE.skyStorm);

    playCameraTimeline([
      {
        start: 0.0, end: 7.0,
        apply: (p) => orbitCamera(camera, [-0.5, 4.0, -5.0], p, { radius: 24, heightStart: 12.2, heightEnd: 10.0, startAngle: 0.28, endAngle: -0.18 }),
      },
      {
        start: 7.0, end: 18.3,
        apply: (p) => dollyCamera(camera, [1.6, 9.2, 21.8], [-0.2, 6.8, 18.0], [0.2, 2.8, -2.5], p),
      },
    ], localT);

    faceCameraYawOnly(world.host, camera);
    faceCameraYawOnly(sign85, camera);
  };
}