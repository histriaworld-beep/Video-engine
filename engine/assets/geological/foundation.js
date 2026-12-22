import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';

/**
 * engine/assets/geological/foundation.js (V7 — Valley-Integrated Geological Cutaway)
 * - Undulating geological strata (topsoil -> alluvial gravel -> deep fractured bedrock)
 * - Embedded natural rock boulders
 * - Flush concrete key trench + dual-ring grout curtain columns
 * - Curved laminar seepage stream tubes tracing beneath the dam heel
 */

export function createGeologicalCutaway(mats, options = {}) {
  const { isFinal = true, damZCenter = -8.8 } = options;
  const g = new THREE.Group();
  const frontZ = damZCenter + 5.3;

  // Lapisan tanah atas berkontur (subtle beveled profile)
  const soilShape = new THREE.Shape();
  soilShape.moveTo(-9.0, -3.6);
  soilShape.lineTo(9.0, -3.6);
  soilShape.lineTo(9.0, -0.15);
  for (let x = 9; x >= -9; x -= 2) {
    soilShape.lineTo(x, Math.sin(x * 0.45) * 0.16);
  }
  soilShape.closePath();

  const soilGeo = new THREE.ExtrudeGeometry(soilShape, { depth: 8.6, bevelEnabled: false });
  const soilLayer = new THREE.Mesh(soilGeo, mats.soil);
  soilLayer.position.set(0, 0, damZCenter - 3.3);
  applyNprMesh(soilLayer, { isFinal, outline: false });

  // Bedrock dalam retak yang tidak pernah mengambang di langit
  const bedrock = new THREE.Mesh(new THREE.BoxGeometry(19.0, 11.8, 9.2), mats.bedrock);
  bedrock.position.set(0, -9.45, damZCenter + 1.0);
  applyNprMesh(bedrock, { isFinal, outline: false });

  // Embedded boulders pada perbatasan soil-bedrock
  [-7.2, -3.6, 0.2, 3.8, 7.2].forEach((rx, i) => {
    const out = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + (i % 2) * 0.20, 1), mats.rock);
    out.position.set(rx, -3.85 + (i % 2) * 0.20, frontZ - 0.12);
    out.scale.set(1.25, 0.65, 0.65);
    g.add(out);
  });

  // Key trench beton mengunci langsung di bawah bendungan
  const keyTrench = new THREE.Mesh(new THREE.BoxGeometry(13.8, 4.5, 1.4), mats.concrete);
  keyTrench.position.set(0, -2.05, frontZ - 0.12);
  applyNprMesh(keyTrench, { isFinal, outline: false });
  keyTrench.visible = false;

  // Tirai grouting (grout curtain) dengan pressure collar rings
  const groutCols = Array.from({ length: 7 }, (_, i) => {
    const x = -5.1 + i * 1.7;
    const colGrp = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.9, 12), mats.grout);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 12), mats.steelLight);
    ring.position.y = 1.65;
    colGrp.add(shaft, ring);
    colGrp.position.set(x, -6.05, frontZ + 0.32);
    colGrp.visible = false;
    g.add(colGrp);
    return colGrp;
  });

  // Curved seepage path tubes di bawah tumit bendungan
  const seepTubes = [-4.5, -1.5, 1.5, 4.5].map((sx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, -0.4, frontZ + 0.36),
      new THREE.Vector3(sx + 0.4, -2.2, frontZ + 0.42),
      new THREE.Vector3(sx - 0.2, -3.1, frontZ + 0.42),
      new THREE.Vector3(sx + 0.2, -1.4, frontZ + 0.36),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.11, 6, false), mats.seep);
    tube.visible = false;
    g.add(tube);
    return tube;
  });

  g.add(soilLayer, bedrock, keyTrench);
  g.userData = { soilLayer, bedrock, keyTrench, groutCols, seepTubes, frontZ };
  return g;
}
