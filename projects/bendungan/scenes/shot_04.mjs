import {
  buildBendunganWorld, createArchDam, createDamCrackAsset, createThickArrow, createSignboard, faceCameraYawOnly,
  playCameraTimeline, dollyCamera, topDownCamera, orbitCamera, easeInOutQuint, easeOutBack,
} from './bendungan_world.js';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * Shot 04 v6 (21.8 -> 42.5s | Progres 10% -> 35%):
 * Tembok lurus retak -> lofted arch dam -> panah gaya ber-gradientMap -> wide top-down
 */
export async function buildShot({ scene, camera, THREE, mode }) {
  const world = buildBendunganWorld({ scene, mode, preset: 'day_clear' });
  world.host.position.set(8.6, 7.12, 5.2);

  const thinMat = world.mats.concrete.clone();
  const thinWall = new THREE.Mesh(new THREE.BoxGeometry(15.2, 8.0, 0.9), thinMat);
  thinWall.position.set(0, 3.6, -8.8);
  applyNprMesh(thinWall, { isFinal: world.isFinal, outlineThickness: 0.045 });
  scene.add(thinWall);

  const crackAsset = createDamCrackAsset({
    width: 3.6,
    height: 7.4,
    seed: 11,
    enableSeepage: true,
    showSensor: true,
    curveRadius: 0,
  });
  crackAsset.position.set(0, 0.1, 0.47);
  crackAsset.visible = false;
  thinWall.add(crackAsset);

  const archGroup = createArchDam(world.mats, { isFinal: world.isFinal });
  archGroup.visible = false;
  scene.add(archGroup);

  const redArrows = [-4.0, 0.0, 4.0].map((x) => {
    const a = createThickArrow(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x, 5.2, -14.5), 5.0, 0xf04438, 0.26, 0.6, 1.15, world.grad);
    scene.add(a);
    return a;
  });

  const sideArrows = [
    createThickArrow(new THREE.Vector3(-0.92, 0, 0.36), new THREE.Vector3(-0.8, 9.6, -10.0), 4.1, 0xffd43b, 0.28, 0.62, 1.15, world.grad),
    createThickArrow(new THREE.Vector3(0.92, 0, 0.36), new THREE.Vector3(0.8, 9.6, -10.0), 4.1, 0xffd43b, 0.28, 0.62, 1.15, world.grad),
    createThickArrow(new THREE.Vector3(-0.94, 0, 0.30), new THREE.Vector3(-1.4, 5.4, -7.2), 3.8, 0x22d3ee, 0.26, 0.58, 1.10, world.grad),
    createThickArrow(new THREE.Vector3(0.94, 0, 0.30), new THREE.Vector3(1.4, 5.4, -7.2), 3.8, 0x22d3ee, 0.26, 0.58, 1.10, world.grad),
  ];
  sideArrows.forEach((a) => { a.visible = false; scene.add(a); });

  const sign35 = createSignboard('35%', 'BUSUR PANAH', { bg: '#132a1c', accent: '#ffd43b', width: 4.4, height: 1.7 });
  sign35.position.set(0, 12.2, -9.8);
  sign35.visible = false;
  scene.add(sign35);

  return (tSec) => {
    world.updateAmbient(tSec);
    const localT = tSec - 21.8;

    if (localT < 8.6) {
      thinWall.visible = true;
      archGroup.visible = false;
      sideArrows.forEach((a) => (a.visible = false));
      redArrows.forEach((a) => (a.visible = true));
      sign35.visible = false;

      const push = easeInOutQuint(Math.min(1, localT / 6.2));
      thinWall.position.z = -8.8 + push * 0.85;
      thinWall.rotation.x = push * 0.08;
      const showCrack = localT > 4.0;
      crackAsset.userData.update(tSec, showCrack);
      thinMat.color.setHex(0xffffff);
      world.host.userData.setMood('worried');
    } else {
      thinWall.visible = false;
      archGroup.visible = true;
      archGroup.scale.set(1, Math.max(0.1, easeOutBack(Math.min(1, (localT - 8.6) / 1.3))), 1);
      const showForce = localT > 11.4;
      sideArrows.forEach((a) => (a.visible = showForce));
      redArrows.forEach((a) => (a.visible = !showForce));
      sign35.visible = localT >= 18.2;
      world.host.userData.setMood('happy');
    }

    playCameraTimeline([
      {
        start: 0.0, end: 4.2,
        apply: (p) => dollyCamera(camera, [3.2, 10.6, 22.0], [0.8, 8.2, 14.5], [0, 3.8, -9.0], p),
      },
      {
        // Close-up detail Dam_Crack_Asset, rembesan & sensor pemantau retakan
        start: 4.2, end: 8.6,
        apply: (p) => dollyCamera(camera, [2.6, 6.0, 9.2], [1.2, 4.8, 5.6], [0, 3.8, -8.3], p),
      },
      {
        start: 8.6, end: 13.4,
        apply: (p) => orbitCamera(camera, [0, 4.2, -9.4], p, { radius: 21, heightStart: 7.4, heightEnd: 11.2, startAngle: 0.42, endAngle: -0.18 }),
      },
      {
        start: 13.4, end: 20.7,
        apply: (p) => topDownCamera(camera, [0, 4.8, -9.8], p, { heightStart: 31.0, heightEnd: 35.0, zOffset: 10.5 }),
      },
    ], localT);

    faceCameraYawOnly(world.host, camera);
    faceCameraYawOnly(sign35, camera);
  };
}