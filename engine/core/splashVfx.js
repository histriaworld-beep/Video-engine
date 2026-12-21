import * as THREE from 'three';

/**
 * engine/core/splashVfx.js
 * Sistem partikel InstancedMesh ringan untuk percikan air putih, busa spillway,
 * dan debu/serpihan beton saat konstruksi atau retak.
 */

export function createSplashSystem(count = 40, options = {}) {
  const {
    origin = new THREE.Vector3(0, 0.5, 0),
    spreadX = 2.6,
    height = 2.2,
    color = 0xf4fbff,
    size = 0.24,
  } = options;

  const geo = new THREE.SphereGeometry(size, 7, 6);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const seeds = Array.from({ length: count }, (_, i) => ({
    phase: (i * 0.137) % 1,
    vx: ((Math.sin(i * 12.9898) * 43758.5453) % 1 - 0.5) * spreadX,
    vz: ((Math.sin(i * 78.233) * 19341.123) % 1 - 0.5) * 1.8,
    scale: 0.6 + (i % 5) * 0.18,
  }));

  const dummy = new THREE.Object3D();

  mesh.userData.update = (tSec, active = true) => {
    mesh.visible = active;
    if (!active) return;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const p = (tSec * 1.35 + s.phase) % 1;
      const y = origin.y + Math.sin(p * Math.PI) * height;
      dummy.position.set(origin.x + s.vx * p, y, origin.z + s.vz * p);
      dummy.scale.setScalar(s.scale * (1.0 - p * 0.65));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}

export function createDebrisBurst(count = 16, material, origin = new THREE.Vector3(0, 4.5, -7.2)) {
  const geo = new THREE.DodecahedronGeometry(0.28, 0);
  const mesh = new THREE.InstancedMesh(geo, material, count);
  const seeds = Array.from({ length: count }, (_, i) => ({
    vx: ((i % 7) - 3) * 1.25,
    vy: 1.5 + (i % 4) * 0.9,
    vz: 1.2 + (i % 5) * 0.65,
    rot: 0.8 + (i % 4) * 0.4,
    scale: 0.65 + (i % 3) * 0.35,
  }));
  const dummy = new THREE.Object3D();

  mesh.userData.update = (dt, active = false) => {
    mesh.visible = active && dt >= 0;
    if (!mesh.visible) return;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      dummy.position.set(
        origin.x + s.vx * dt,
        Math.max(0.15, origin.y + s.vy * dt - 4.9 * dt * dt),
        origin.z + s.vz * dt
      );
      dummy.rotation.set(dt * s.rot * 3, dt * s.rot * 2, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  return mesh;
}