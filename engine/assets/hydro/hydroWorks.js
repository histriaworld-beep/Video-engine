import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/hydro/hydroWorks.js (v6 — Barrel re-export + createThickArrow)
 */

export { createSignboard, faceCameraYawOnly } from '/engine/helpers/signboard.js';
export { createDiversionTunnel } from '/engine/assets/hydro/diversionTunnel.js';
export { createSpillway } from '/engine/assets/hydro/spillway.js';
export { createTurbine } from '/engine/assets/hydro/turbine.js';
export { createPowerhouse, createTransmissionTower, createCatenaryCable } from '/engine/assets/hydro/powerhouse.js';

export function createThickArrow(dir, origin, length, color = 0xffd43b, shaftR = 0.24, headR = 0.56, headLen = 1.15, grad = null) {
  const g = new THREE.Group();
  const mat = new THREE.MeshToonMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.22,
    ...(grad ? { gradientMap: grad } : {}),
  });
  const sLen = Math.max(0.4, length - headLen);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftR, shaftR, sLen, 12), mat);
  shaft.position.y = sLen * 0.5;
  applyNprMesh(shaft, { isFinal: false, castShadow: false, receiveShadow: false, outlineThickness: 0.032 });

  const head = new THREE.Mesh(new THREE.ConeGeometry(headR, headLen, 14), mat);
  head.position.y = sLen + headLen * 0.5;
  applyNprMesh(head, { isFinal: false, castShadow: false, receiveShadow: false, outlineThickness: 0.038 });

  g.add(shaft, head);
  g.position.copy(origin);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return g;
}