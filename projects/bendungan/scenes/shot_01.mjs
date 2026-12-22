import {
  buildBendunganWorld, createArchDam, createDamCrackAsset, createDebrisBurst, createSignboard, faceCameraYawOnly,
  playCameraTimeline, orbitCamera, dollyCamera, easeOutBack,
} from './bendungan_world.js';

/**
 * Shot 01 v6 (0.0 -> 7.0s):
 * Wide establishing opening -> clean host reaction close-up -> dramatic crack & debris punch-in
 */
export async function buildShot({ scene, camera, THREE, mode }) {
  const world = buildBendunganWorld({ scene, mode, preset: 'day_clear' });
  world.host.userData.setMood('worried');

  const damGroup = createArchDam(world.mats, { isFinal: world.isFinal });
  scene.add(damGroup);

  const scaleSign = createSignboard('120 m', 'TINGGI BENDUNGAN', { bg: '#162133', accent: '#22d3ee', width: 4.4, height: 1.7 });
  scaleSign.position.set(-4.6, 10.6, -9.2);
  scene.add(scaleSign);

  const crackAsset = createDamCrackAsset({
    width: 3.4,
    height: 7.4,
    seed: 3,
    enableSeepage: true,
    showSensor: true,
    curveRadius: 14.8,
  });
  crackAsset.position.set(0, 4.15, -7.30);
  crackAsset.rotation.x = -0.15;
  crackAsset.visible = false;
  damGroup.add(crackAsset);

  const debris = createDebrisBurst(14, world.mats.concrete, new THREE.Vector3(0, 5.0, -6.9));
  scene.add(debris);

  return (tSec) => {
    world.updateAmbient(tSec);

    const pop = Math.min(1, tSec / 1.4);
    damGroup.scale.y = Math.max(0.15, easeOutBack(pop));

    const danger = tSec >= 5.0;
    crackAsset.userData.update(tSec, danger);
    const dt = danger ? tSec - 5.0 : -1;
    debris.userData.update(dt, danger);
    const shake = danger ? Math.sin(tSec * 54) * 0.22 * Math.max(0, 1 - dt * 0.45) : 0;

    playCameraTimeline([
      {
        start: 0.0, end: 3.1,
        apply: (p) => orbitCamera(camera, [0, 4.5, -8.5], p, { radius: 34, heightStart: 18.5, heightEnd: 15.0, startAngle: -0.30, endAngle: 0.22 }),
      },
      {
        start: 3.1, end: 4.6,
        apply: (p) => dollyCamera(camera, [6.4, 9.3, 9.6], [7.2, 9.4, 8.6], [9.2, 9.2, 5.2], p),
      },
      {
        start: 4.6, end: 7.0,
        apply: (p) => dollyCamera(camera, [-0.8 + shake, 6.2 + shake * 0.4, 15.8], [0.4 + shake, 5.6 + shake * 0.4, 13.4], [0, 4.6, -8.8], p),
      },
    ], tSec);

    faceCameraYawOnly(world.host, camera);
    faceCameraYawOnly(scaleSign, camera);
  };
}