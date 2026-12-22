import {
  buildBendunganWorld, createArchDam, createGeologicalCutaway, createThickArrow,
  createSignboard, faceCameraYawOnly, playCameraTimeline, dollyCamera, easeInOutQuint, easeOutBack,
} from './bendungan_world.js';

/**
 * Shot 05 v6 (42.5 -> 60.2s | Progres 35% -> 65%):
 * Cutaway geologi aligned persis di bawah tumit arch dam (z=-8.8) + bedrock dalam
 */
export async function buildShot({ scene, camera, THREE, mode }) {
  const world = buildBendunganWorld({ scene, mode, preset: 'day_clear' });
  world.water.position.set(0, 0.2, -74);
  world.mainFlow.visible = false;
  world.riverBed.visible = false;

  const damZ = -8.8;
  const geoCut = createGeologicalCutaway(world.mats, { isFinal: world.isFinal, damZCenter: damZ });
  scene.add(geoCut);
  const { keyTrench, groutCols, seepTubes } = geoCut.userData;

  const damGroup = createArchDam(world.mats, { height: 7.4, zCenter: damZ, isFinal: world.isFinal });
  damGroup.position.y = 0.2;
  scene.add(damGroup);

  const seepDrops = Array.from({ length: 12 }, () => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), world.mats.seep);
    scene.add(d);
    return d;
  });

  const upliftArrows = [-4.0, 0.0, 4.0].map((x) => {
    const a = createThickArrow(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, -3.2, damZ + 5.6), 3.4, 0xf04438, 0.24, 0.56, 1.0, world.grad);
    scene.add(a);
    return a;
  });

  const lblSoil = createSignboard('TANAH', '', { bg: '#5a3b22', accent: '#f5d0a9', width: 2.8, height: 1.0 });
  lblSoil.position.set(0.0, -0.45, damZ + 6.15);
  const lblRock = createSignboard('BEDROCK', '', { bg: '#222834', accent: '#94a3b8', width: 3.1, height: 1.0 });
  lblRock.position.set(0.0, -7.85, damZ + 6.15);
  const sign65 = createSignboard('65%', 'KEDAP AIR', { bg: '#132a1c', accent: '#22d3ee', width: 4.0, height: 1.6 });
  sign65.position.set(0, 10.6, damZ);
  sign65.visible = false;
  scene.add(lblSoil, lblRock, sign65);

  return (tSec) => {
    world.updateAmbient(tSec);
    const localT = tSec - 42.5;

    if (localT < 8.4) {
      damGroup.position.y = 0.2 + easeInOutQuint(Math.min(1, localT / 5.5)) * 1.05;
      keyTrench.visible = false;
      groutCols.forEach((c) => (c.visible = false));
      upliftArrows.forEach((a) => (a.visible = true));
      seepTubes.forEach((t) => (t.visible = true));
      sign65.visible = false;
      seepDrops.forEach((d, i) => {
        d.visible = true;
        const p = (localT * 0.75 + i * 0.08) % 1;
        d.position.set(-6.0 + i * 1.1, -2.1 + Math.sin(p * Math.PI) * 1.2, damZ + 5.6);
      });
      world.host.userData.setMood('worried');
    } else {
      damGroup.position.y = 0.2;
      seepDrops.forEach((d) => (d.visible = false));
      upliftArrows.forEach((a) => (a.visible = false));
      seepTubes.forEach((t) => (t.visible = false));
      keyTrench.visible = true;
      keyTrench.scale.y = Math.max(0.1, easeOutBack(Math.min(1, (localT - 8.4) / 1.8)));
      groutCols.forEach((c, i) => { c.visible = localT > 9.9 + i * 0.25; });
      sign65.visible = localT >= 15.2;
      world.host.userData.setMood('happy');
    }

    playCameraTimeline([
      {
        start: 0.0, end: 6.0,
        apply: (p) => dollyCamera(camera, [-1.8, 1.8, 26.8], [0.6, 1.2, 24.4], [0, -2.0, damZ + 4.8], p),
      },
      {
        start: 6.0, end: 7.8,
        apply: (p) => dollyCamera(camera, [6.4, 9.3, 9.6], [7.1, 9.4, 8.8], [9.2, 9.2, 5.2], p),
      },
      {
        start: 7.8, end: 17.7,
        apply: (p) => dollyCamera(camera, [1.6, 1.8, 26.2], [-0.4, 1.0, 24.0], [0, -2.2, damZ + 4.8], p),
      },
    ], localT);

    faceCameraYawOnly(world.host, camera);
    [lblSoil, lblRock, sign65].forEach((b) => faceCameraYawOnly(b, camera));
  };
}