import { ThreeMaterialFactory } from '/premium-library/core/materialManager/threeMaterialFactory.js';
import {
  frameObject,
  createLabelSprite,
  createArrow,
  createProgressBar3D,
  createMeasurementLine,
  planTransition,
  evaluateTransition,
} from '/premium-library/core/premiumCamera.js';
import { buildExcavator20t } from '/premium-library/assets/construction/excavator_20t.js';
import { buildBulldozer } from '/premium-library/assets/construction/bulldozer.js';
import { buildDumpTruck } from '/premium-library/assets/construction/dump_truck.js';
import { buildBridgeSpan } from '/premium-library/assets/infrastructure/bridge_span.js';
import { buildTropicalTree } from '/premium-library/assets/nature/tropical_tree.js';

const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function addEnvironment({ scene, THREE, factory, center, size, groundColor = '#d9c49a' }) {
  scene.background = new THREE.Color('#bfe9ff');
  scene.fog = new THREE.Fog('#bfe9ff', 180, 520);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a6a4a, 2.5));
  const sun = new THREE.DirectionalLight(0xffffff, 3.2);
  sun.position.set(18, 30, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  const radius = Math.max(size.x, size.z) * 2.4 + 14;
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 64),
    new THREE.MeshStandardMaterial({ color: groundColor, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(center.x, -0.05, center.z);
  ground.receiveShadow = true;
  scene.add(ground);

  const hillMat = new THREE.MeshStandardMaterial({ color: '#69b65c', roughness: 1 });
  for (let i = 0; i < 5; i++) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(10 + i * 2, 9 + i * 1.5, 7), hillMat);
    hill.position.set(center.x - 34 + i * 17, 3.5, center.z - 34 - (i % 2) * 7);
    scene.add(hill);
  }

  for (const [x, z, s] of [[-radius * 0.42, -radius * 0.24, 0.8], [radius * 0.42, -radius * 0.28, 1], [radius * 0.34, radius * 0.16, 0.65]]) {
    const tree = buildTropicalTree(THREE, factory).group;
    tree.position.set(center.x + x, 0, center.z + z);
    tree.scale.setScalar(s);
    scene.add(tree);
  }

  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });
  for (const [x, y, z] of [[-22, 17, -28], [18, 20, -34], [2, 24, -42]]) {
    const cloud = new THREE.Group();
    for (const [ox, oy, r] of [[-2.4, 0, 2.2], [0, 0.7, 3], [2.6, 0, 2.3]]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), cloudMat);
      puff.position.set(ox, oy, 0);
      puff.scale.y = 0.58;
      cloud.add(puff);
    }
    cloud.position.set(center.x + x, y, center.z + z);
    scene.add(cloud);
  }
}

function framePremium(THREE, camera, object, center, size, shot, direction, zoom = 1.28) {
  const framed = framePremium(THREE, camera, object, center, size, shot, direction);
  camera.position.lerp(center, 1 - 1 / zoom);
  camera.lookAt(center.x, center.y + size.y * 0.62, center.z);
  camera.updateMatrixWorld(true);
  return framed;
}

function prepare({ scene, camera, THREE, built, shot, direction, rotY = -0.38, groundColor }) {
  const factory = new ThreeMaterialFactory(THREE);
  const object = built.group || built;
  object.rotation.y = rotY;
  scene.add(object);
  object.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(object);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  addEnvironment({ scene, THREE, factory, center, size, groundColor });
  const framed = framePremium(THREE, camera, object, center, size, shot, direction);
  return { factory, object, box, center, size, framed };
}

function addLabel(scene, THREE, text, subtext, color, center, box, size) {
  const label = createLabelSprite(THREE, {
    text,
    subtext,
    color,
    scale: Math.max(size.x, size.y, size.z) / 4.6,
  });
  label.position.set(center.x, box.max.y + size.y * 0.36, center.z);
  scene.add(label);
  return label;
}

export async function buildPremiumShot(kind, { scene, camera, THREE }) {
  const factory = new ThreeMaterialFactory(THREE);

  if (kind === 'excavator') {
    const built = buildExcavator20t(THREE, factory);
    const ctx = prepare({ scene, camera, THREE, built, shot: 'medium', direction: [1, 0.42, 1.15], rotY: -0.45 });
    addLabel(scene, THREE, 'EXCAVATOR', 'ASET PREMIUM ASLI', '#1687d9', ctx.center, ctx.box, ctx.size);
    scene.add(createArrow(THREE, {
      from: [ctx.center.x - ctx.size.x * 0.46, ctx.box.max.y + ctx.size.y * 0.18, ctx.center.z],
      to: [ctx.center.x - ctx.size.x * 0.4, ctx.center.y, ctx.center.z],
      color: '#ff5a3c',
      radius: Math.max(ctx.size.x, ctx.size.y) * 0.04,
    }));
    const upper = ctx.object.getObjectByName('upper_structure');
    const boom = ctx.object.getObjectByName('boom');
    return (_t, progress) => {
      const e = ease(progress);
      if (upper) upper.rotation.y = -0.28 + e * 0.56;
      if (boom) boom.rotation.z = Math.sin(progress * Math.PI) * 0.08;
      framePremium(THREE, camera, ctx.object, ctx.center, ctx.size, 'medium', [1 - e * 0.18, 0.34, 1.15], 1.34);
    };
  }

  if (kind === 'bulldozer') {
    const built = buildBulldozer(THREE, factory);
    const ctx = prepare({ scene, camera, THREE, built, shot: 'wide', direction: [1, 0.38, 1.1], rotY: -0.3, groundColor: '#c9a86a' });
    addLabel(scene, THREE, 'PROGRES 65%', 'TANAH DIPADATKAN', '#20b26b', ctx.center, ctx.box, ctx.size);
    const progressBar = createProgressBar3D(THREE, { width: ctx.size.x * 0.82, height: ctx.size.y * 0.16, value: 65 });
    const towardCamera = camera.position.clone().sub(ctx.center).setY(0).normalize();
    progressBar.position.copy(ctx.center).addScaledVector(towardCamera, Math.max(ctx.size.x, ctx.size.z) * 0.62);
    progressBar.position.y = ctx.size.y * 0.18;
    progressBar.lookAt(camera.position);
    scene.add(progressBar);
    const startX = ctx.object.position.x;
    return (_t, progress) => {
      ctx.object.position.x = startX - 0.8 + ease(progress) * 1.6;
      framePremium(THREE, camera, ctx.object, ctx.center, ctx.size, 'wide', [1, 0.32 + progress * 0.06, 1.1], 1.38);
    };
  }

  if (kind === 'dump_truck') {
    const built = buildDumpTruck(THREE, factory, { bedRotation: -0.35 });
    const ctx = prepare({ scene, camera, THREE, built, shot: 'medium', direction: [1, 0.4, 1.1], rotY: -0.35, groundColor: '#d9c49a' });
    addLabel(scene, THREE, 'WHIP PAN', 'TRANSISI PREMIUM', '#ff5a3c', ctx.center, ctx.box, ctx.size);
    const ghosts = [];
    for (const offset of [-0.62, -0.34]) {
      const ghost = ctx.object.clone(true);
      ghost.position.x += offset * ctx.size.x;
      ghost.traverse((child) => {
        if (child.isMesh) {
          child.material = child.material.clone();
          child.material.transparent = true;
          child.material.opacity = 0;
        }
      });
      scene.add(ghost);
      ghosts.push({ ghost, offset });
    }
    const startX = ctx.object.position.x;
    return (_t, progress) => {
      const local = clamp01(progress / 0.42);
      const state = evaluateTransition(planTransition('whip_pan', { direction: 'right' }), local);
      ctx.object.position.x = startX + state.incomingOffsetX * ctx.size.x * 0.28 + ease(progress) * 0.7;
      for (const { ghost, offset } of ghosts) {
        ghost.position.x = ctx.object.position.x + offset * ctx.size.x;
        const opacity = Math.sin(local * Math.PI) * (offset === -0.34 ? 0.34 : 0.16);
        ghost.traverse((child) => { if (child.isMesh) child.material.opacity = opacity; });
      }
      framePremium(THREE, camera, ctx.object, ctx.center, ctx.size, 'medium', [1, 0.34, 1.1], 1.3);
    };
  }

  const built = buildBridgeSpan(THREE, factory);
  const ctx = prepare({ scene, camera, THREE, built, shot: 'wide', direction: [0.72, 0.34, 1], rotY: -0.38, groundColor: '#69b65c' });
  addLabel(scene, THREE, 'JEMBATAN', 'WIDE + GARIS UKUR', '#1687d9', ctx.center, ctx.box, ctx.size);
  scene.add(createMeasurementLine(THREE, {
    from: [ctx.box.min.x, ctx.box.max.y + ctx.size.y * 0.16, ctx.box.max.z],
    to: [ctx.box.max.x, ctx.box.max.y + ctx.size.y * 0.16, ctx.box.max.z],
    color: '#1687d9',
    tickSize: Math.max(ctx.size.y * 0.18, 0.6),
  }));
  return (_t, progress) => {
    const e = ease(progress);
framePremium(THREE, camera, ctx.object, ctx.center, ctx.size, progress < 0.55 ? 'wide' : 'medium', [0.72 + e * 0.22, 0.34 - e * 0.06, 1], 1.22);
  };
}
