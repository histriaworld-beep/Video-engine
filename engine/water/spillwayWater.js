import * as THREE from 'three';
import { createFlowRibbon } from '/engine/helpers/nprWater.js';

/**
 * engine/water/spillwayWater.js (V7 — Sistem Air 3: Aliran Spillway & Plunge Pool)
 * Air putih berkecepatan tinggi dengan cincin turbulensi busa di kolam peredam.
 */

export function createSpillwayWater(curvePoints, poolOrigin, options = {}) {
  const { width = 3.55, speed = 2.6, opacity = 0.95 } = options;

  const chuteRibbon = createFlowRibbon(curvePoints, {
    width,
    speed,
    opacity,
    baseColor: 0x4fd1ea,
    foamColor: 0xffffff,
  });

  // Cincin busa turbulensi di kaki spillway / plunge pool
  const poolGeo = new THREE.CircleGeometry(3.2, 24);
  poolGeo.rotateX(-Math.PI / 2);
  const poolUniforms = { uTime: { value: 0 } };
  const poolMat = new THREE.ShaderMaterial({
    uniforms: poolUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 d = vUv - 0.5;
        float dist = length(d) * 2.0;
        float ring = sin(dist * 16.0 - uTime * 7.5);
        float alpha = smoothstep(1.0, 0.25, dist) * (0.45 + 0.35 * smoothstep(-0.2, 0.8, ring));
        gl_FragColor = vec4(vec3(0.95, 0.99, 1.0), alpha * 0.82);
      }
    `,
  });

  const poolFoam = new THREE.Mesh(poolGeo, poolMat);
  poolFoam.position.copy(poolOrigin);

  const group = new THREE.Group();
  group.add(chuteRibbon, poolFoam);

  group.userData.update = (tSec, active = true) => {
    group.visible = active;
    if (!active) return;
    chuteRibbon.userData.update(tSec);
    poolUniforms.uTime.value = tSec;
  };
  return group;
}
