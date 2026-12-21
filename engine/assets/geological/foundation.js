import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/geological/foundation.js (v6.1)
 * Cutaway geologi: keyTrench & groutCols diposisikan tepat di bidang depan cutaway
 * (front face soil/bedrock = damZCenter + 5.3) agar terlihat jelas saat cross-section!
 */

export function createGeologicalCutaway(mats, options = {}) {
  const { isFinal = true, damZCenter = -8.8 } = options;
  const g = new THREE.Group();
  const frontZ = damZCenter + 5.3;

  // Lapisan tanah berlapis (topsoil + gravel/clay)
  const soilLayer = new THREE.Mesh(new THREE.BoxGeometry(17.2, 3.6, 8.6), mats.soil);
  soilLayer.position.set(0, -1.8, damZCenter + 1.0);
  applyNprMesh(soilLayer, { isFinal, outlineThickness: 0.045 });

  // Bedrock dalam (tidak pernah mengambang di atas langit!)
  const bedrock = new THREE.Mesh(new THREE.BoxGeometry(18.2, 11.5, 9.2), mats.bedrock);
  bedrock.position.set(0, -9.35, damZCenter + 1.0);
  applyNprMesh(bedrock, { isFinal, outlineThickness: 0.05 });

  // Outcrop batu dekoratif kecil di tepi cutaway
  [-6.8, -3.2, 3.5, 6.9].forEach((rx, i) => {
    const out = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 + (i % 2) * 0.25, 0), mats.rock);
    out.position.set(rx, -0.35, frontZ + 0.05);
    out.scale.set(1.3, 0.7, 0.8);
    g.add(out);
  });

  // Key trench beton terlihat jelas di bidang depan cutaway tepat di bawah tumit bendungan
  const keyTrench = new THREE.Mesh(new THREE.BoxGeometry(13.6, 4.4, 1.35), mats.concrete);
  keyTrench.position.set(0, -2.05, frontZ - 0.15);
  applyNprMesh(keyTrench, { isFinal, outlineThickness: 0.045 });
  keyTrench.visible = false;

  // Tirai grouting (grout curtain) menembus ke bedrock dan terbaca jelas di cutaway
  const groutCols = Array.from({ length: 7 }, (_, i) => {
    const x = -5.1 + i * 1.7;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.36, 4.9, 12), mats.grout);
    c.position.set(x, -5.05, frontZ + 0.28);
    applyNprMesh(c, { isFinal: false, outlineThickness: 0.03 });
    c.visible = false;
    g.add(c);
    return c;
  });

  g.add(soilLayer, bedrock, keyTrench);
  g.userData = { soilLayer, bedrock, keyTrench, groutCols, frontZ };
  return g;
}
