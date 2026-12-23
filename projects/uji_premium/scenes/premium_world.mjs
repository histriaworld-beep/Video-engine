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

  const radius = Math.max(size.x, size.z) * 1.55 + 9;
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 64),
    new THREE.MeshStandardMaterial({ color: groundColor, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(center.x, -0.05, center.z);
  ground.receiveShadow = true;
  scene.add(ground);

  // Lapisan tanah: bercak warna agar foreground tidak polos.
  const patchColors = ['#cbb083', '#e4d3a8', '#bfa06f', '#dcc491'];
  const patchSeed = [[-0.42, 0.3, 0.34], [0.38, 0.42, 0.4], [0.05, 0.62, 0.46], [-0.6, -0.05, 0.3], [0.62, 0.02, 0.32], [-0.15, 0.18, 0.26]];
  patchSeed.forEach(([px, pz, pr], i) => {
    const patch = new THREE.Mesh(
      new THREE.CircleGeometry(radius * pr, 28),
      new THREE.MeshStandardMaterial({ color: patchColors[i % patchColors.length], roughness: 1 }),
    );
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(center.x + px * radius, -0.03 + i * 0.004, center.z + pz * radius);
    patch.receiveShadow = true;
    scene.add(patch);
  });

  // Jalan tanah diagonal di foreground dengan strip tepi.
  const road = new THREE.Group();
  const roadMat = new THREE.MeshStandardMaterial({ color: '#a98a5f', roughness: 1 });
  const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.7, 0.06, Math.max(size.z * 0.9, 3.2)), roadMat);
  roadMesh.receiveShadow = true;
  road.add(roadMesh);
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#f4e3b2', roughness: 0.9 });
  for (const side of [-1, 1]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.7, 0.09, 0.22), edgeMat);
    edge.position.z = side * Math.max(size.z * 0.45, 1.6);
    road.add(edge);
  }
  road.position.set(center.x + radius * 0.08, 0.01, center.z + radius * 0.52);
  road.rotation.y = -0.32;
  scene.add(road);

  // Gundukan tanah dan batu foreground (di sisi frame, tidak menutup subjek).
  const moundMat = new THREE.MeshStandardMaterial({ color: '#b98d57', roughness: 1 });
  const rockMat = new THREE.MeshStandardMaterial({ color: '#8d9299', roughness: 0.95, flatShading: true });
  for (const [mx, mz, ms] of [[-0.58, 0.38, 1], [0.66, 0.3, 0.8], [-0.72, 0.08, 0.7]]) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(Math.max(size.x, size.z) * 0.16 * ms, 18, 12), moundMat);
    mound.scale.y = 0.38;
    mound.position.set(center.x + mx * radius, 0, center.z + mz * radius);
    mound.castShadow = true; mound.receiveShadow = true;
    scene.add(mound);
  }
  for (const [rx, rz, rs] of [[-0.5, 0.55, 0.5], [0.55, 0.58, 0.65], [0.78, 0.12, 0.45], [-0.8, 0.3, 0.4]]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(Math.max(size.y, 1) * 0.22 * rs, 0), rockMat);
    rock.position.set(center.x + rx * radius, Math.max(size.y, 1) * 0.1 * rs, center.z + rz * radius);
    rock.rotation.set(rx * 3, rz * 5, rs * 2);
    rock.castShadow = true;
    scene.add(rock);
  }

  // Cone lalu lintas original di tepi jalan foreground.
  const coneMat = new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: 0.8 });
  const coneWhite = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });
  const coneH = Math.max(size.y * 0.34, 0.7);
  for (const cx of [-0.52, -0.3, 0.34, 0.56]) {
    const cone = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(coneH * 0.32, coneH, 20), coneMat);
    body.position.y = coneH / 2; body.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(coneH * 0.2, coneH * 0.24, coneH * 0.22, 20), coneWhite);
    band.position.y = coneH * 0.48;
    const base = new THREE.Mesh(new THREE.BoxGeometry(coneH * 0.85, coneH * 0.08, coneH * 0.85), coneMat);
    base.position.y = coneH * 0.04;
    cone.add(body, band, base);
    cone.position.set(center.x + cx * radius, 0, center.z + radius * (0.4 + Math.abs(cx) * 0.18));
    scene.add(cone);
  }

  // Bukit berlapis dua baris, warna dan skala bervariasi.
  const hillRows = [
    { color: '#8fd07a', z: -0.95, h: 0.5, n: 6 },
    { color: '#57a854', z: -0.68, h: 0.36, n: 5 },
  ];
  for (const row of hillRows) {
    const mat = new THREE.MeshStandardMaterial({ color: row.color, roughness: 1, flatShading: true });
    for (let i = 0; i < row.n; i++) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(radius * (0.34 + (i % 3) * 0.07), radius * row.h * (0.8 + (i % 2) * 0.35), 7), mat);
      hill.scale.y = 0.62;
      hill.position.set(center.x + (i - (row.n - 1) / 2) * radius * 0.42, radius * row.h * 0.2, center.z + row.z * radius - (i % 2) * radius * 0.08);
      scene.add(hill);
    }
  }

  // Pohon jauh di sisi frame, tidak menempel siluet subjek.
  for (const [x, z, sc] of [[-radius * 0.88, -radius * 0.42, 0.9], [radius * 0.9, -radius * 0.46, 1.05], [-radius * 0.72, -radius * 0.62, 0.7]]) {
    const tree = buildTropicalTree(THREE, factory).group;
    tree.position.set(center.x + x, 0, center.z + z);
    tree.scale.setScalar(sc);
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
  const framed = frameObject(THREE, camera, object, { shot, direction, aspect: 9 / 16 });
  return { factory, object, box, center, size, framed };
}

function addLabel(scene, THREE, text, subtext, color, center, box, size) {
  // Label 3D sengaja tidak dipakai: subtitle sudah cukup dan sprite menutup subjek saat kamera dekat.
  return null;
}

export async function buildPremiumShot(kind, { scene, camera, THREE }) {
  const factory = new ThreeMaterialFactory(THREE);

  if (kind === 'excavator') {
    const built = buildExcavator20t(THREE, factory);
    const ctx = prepare({ scene, camera, THREE, built, shot: 'medium', direction: [1, 0.26, 1.15], rotY: -0.45 });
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
      frameObject(THREE, camera, ctx.object, { shot: 'medium', direction: [1 - e * 0.18, 0.24, 1.15], aspect: 9 / 16 });
    };
  }

  if (kind === 'bulldozer') {
    const built = buildBulldozer(THREE, factory);
    const ctx = prepare({ scene, camera, THREE, built, shot: 'wide', direction: [1, 0.24, 1.1], rotY: -0.3, groundColor: '#c9a86a' });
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
      frameObject(THREE, camera, ctx.object, { shot: 'wide', direction: [1, 0.22 + progress * 0.05, 1.1], aspect: 9 / 16 });
    };
  }

  if (kind === 'dump_truck') {
    const built = buildDumpTruck(THREE, factory, { bedRotation: -0.35 });
    const ctx = prepare({ scene, camera, THREE, built, shot: 'medium', direction: [1, 0.25, 1.1], rotY: -0.35, groundColor: '#d9c49a' });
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
      frameObject(THREE, camera, ctx.object, { shot: 'medium', direction: [1, 0.23, 1.1], aspect: 9 / 16 });
    };
  }

  const built = buildBridgeSpan(THREE, factory);
  const ctx = prepare({ scene, camera, THREE, built, shot: 'wide', direction: [0.72, 0.22, 1], rotY: -0.38, groundColor: '#69b65c' });
  addLabel(scene, THREE, 'JEMBATAN', 'WIDE + GARIS UKUR', '#1687d9', ctx.center, ctx.box, ctx.size);
  scene.add(createMeasurementLine(THREE, {
    from: [ctx.box.min.x, ctx.box.max.y + ctx.size.y * 0.16, ctx.box.max.z],
    to: [ctx.box.max.x, ctx.box.max.y + ctx.size.y * 0.16, ctx.box.max.z],
    color: '#1687d9',
    tickSize: Math.max(ctx.size.y * 0.18, 0.6),
  }));
  return (_t, progress) => {
    const e = ease(progress);
frameObject(THREE, camera, ctx.object, { shot: progress < 0.55 ? 'wide' : 'medium', direction: [0.72 + e * 0.22, 0.22 - e * 0.04, 1], aspect: 9 / 16 });
  };
}
