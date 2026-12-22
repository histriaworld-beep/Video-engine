import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/hydro/diversionTunnel.js (v6)
 * Portal terowongan pengalih reusable untuk Shot 03 (air mengalir masuk)
 * dan Shot 07 (pintu baja menutup terowongan!).
 */

export function createDiversionTunnel(mats, options = {}) {
  const { isFinal = true, withPlug = false } = typeof options === 'boolean'
    ? { isFinal: options, withPlug: false }
    : options;

  const g = new THREE.Group();
  const basePos = new THREE.Vector3(-7.3, 1.9, -11.5);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.4, 6.8), mats.concreteDark);
  frame.position.copy(basePos);
  applyNprMesh(frame, { isFinal, outlineThickness: 0.045 });

  // Wing walls miring di depan portal
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.8, 0.52), mats.concrete);
    wing.position.set(-6.9, 1.2, -11.5 + side * 3.3);
    wing.rotation.y = side * 0.25;
    g.add(wing);
  });

  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.48, 10, 24, Math.PI), mats.steel);
  arch.position.set(-6.58, 0.25, -11.5);
  arch.rotation.y = Math.PI / 2;
  applyNprMesh(arch, { isFinal, outlineThickness: 0.04 });

  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(2.22, 24, 0, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x0b1220 })
  );
  hole.position.set(-6.55, 0.25, -11.5);
  hole.rotation.y = Math.PI / 2;

  g.add(frame, arch, hole);

  let plug = null;
  if (withPlug) {
    plug = new THREE.Mesh(new THREE.BoxGeometry(0.72, 3.8, 4.4), mats.steelLight);
    plug.position.set(-6.45, 5.2, -11.5);
    applyNprMesh(plug, { isFinal, outlineThickness: 0.04 });
    g.add(plug);
  }

  g.userData = { plug };
  return g;
}
