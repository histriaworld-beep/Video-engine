import {
  buildBendunganWorld, createTowerCrane, createSplashSystem, faceCameraYawOnly,
  playCameraTimeline, dollyCamera, trackingCamera,
} from './bendungan_world.js';
import { applyNprMesh } from '/engine/core/visualEngine.js';
import { snapToSurface, checkPlacement } from '/engine/helpers/snapToSurface.js';

/**
 * Shot 02 v6 (7.0 -> 14.0s): Lattice tower crane penuh + arus deras + percikan air
 */
export async function buildShot({ scene, camera, THREE, mode }) {
  const world = buildBendunganWorld({ scene, mode, preset: 'day_clear' });
  world.host.userData.setMood('worried');

  const crane = createTowerCrane(world.mats, { isFinal: world.isFinal });
  crane.position.set(8.6, 7.12, -8.0);
  scene.add(crane);
  snapToSurface(crane, 7.12, { shadowParent: scene, shadowOpacity: 0.30 });
  checkPlacement('TowerCrane', 'structure', 'LAND_DRY');

  const splash = createSplashSystem(42, { origin: new THREE.Vector3(0.2, 0.25, -7.8), spreadX: 5.2, height: 2.5 });
  scene.add(splash);

  const blobs = [];
  for (let i = 0; i < 10; i++) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62 + (i % 3) * 0.18, 0), world.mats.concrete);
    applyNprMesh(b, { isFinal: world.isFinal, outlineThickness: 0.04 });
    scene.add(b);
    blobs.push(b);
  }

  return (tSec) => {
    world.updateAmbient(tSec);
    splash.userData.update(tSec, true);

    const localT = tSec - 7.0;
    blobs.forEach((b, i) => {
      const cycle = (localT * 0.85 + i * 0.2) % 2.0;
      b.position.x = 0.2 + Math.sin(i * 2.3 + tSec * 3.0) * 2.4;
      b.position.y = Math.max(0.28, 4.4 - cycle * 8.0) + Math.sin(tSec * 7 + i) * 0.1;
      b.position.z = -8.0 + cycle * 15.0;
      b.rotation.set(tSec * 1.4 + i, tSec * 1.1 + i * 0.5, 0);
    });

    world.host.userData.armL.rotation.z = -2.15 + Math.sin(tSec * 6.5) * 0.22;
    world.host.userData.armR.rotation.z = 2.15 - Math.sin(tSec * 6.5) * 0.22;

    playCameraTimeline([
      {
        start: 0.0, end: 3.6,
        apply: (p) => trackingCamera(camera, [-2.8, 14.2, 26.0], [1.0, 12.6, 22.0], [2.4, 8.0, -7.8], [1.2, 4.8, -5.0], p),
      },
      {
        start: 3.6, end: 7.0,
        apply: (p) => dollyCamera(camera, [1.8, 7.4, 15.5], [0.4, 5.2, 11.8], [0.2, 1.4, -2.0], p),
      },
    ], localT);

    faceCameraYawOnly(world.host, camera);
  };
}