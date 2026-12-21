import * as THREE from 'three';
import { PALETTE } from '/engine/materials/palette.js';
import { createMaterialLibrary } from '/engine/materials/materialLibrary.js';
import { applyLightingRig } from '/engine/lighting/lightingRig.js';

/**
 * engine/core/visualEngine.js (v6)
 * - Satu-satunya pembuat renderer NPR (SRGBColorSpace, NoToneMapping, PCFSoftShadowMap)
 * - Guard aman zero-length normal pada Inverted Hull Outline
 * - Re-export materialLibrary & lightingRig untuk kompatibilitas backward
 */

export function createToonGradient(bands = [92, 180, 255]) {
  const data = new Uint8Array(bands.flatMap((v) => [v, v, v, 255]));
  const tex = new THREE.DataTexture(data, bands.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createStudioRenderer(width, height, mode = 'draft') {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = mode === 'final';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  return renderer;
}

export function createStudioLighting(scene, mode = 'draft', options = {}) {
  const preset = options.preset || 'day_clear';
  return applyLightingRig(scene, mode, preset, options);
}

export function addNormalHullOutline(mesh, thickness = 0.045, color = PALETTE.outlineInk) {
  const outlineMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uThickness: { value: thickness },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */ `
      uniform float uThickness;
      void main() {
        float nLen = length(normal);
        vec3 n = nLen > 1e-5 ? normal / nLen : vec3(0.0, 1.0, 0.0);
        vec3 extruded = position + n * uThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
  });

  const hull = new THREE.Mesh(mesh.geometry, outlineMat);
  hull.castShadow = false;
  hull.receiveShadow = false;
  hull.userData.isOutlineHull = true;
  mesh.add(hull);
  return hull;
}

export function applyNprMesh(mesh, options = {}) {
  const {
    isFinal = true,
    castShadow = true,
    receiveShadow = true,
    outline = true,
    outlineThickness = 0.045,
    outlineColor = PALETTE.outlineInk,
  } = options;

  mesh.castShadow = isFinal && castShadow;
  mesh.receiveShadow = isFinal && receiveShadow;

  if (outline && mesh.geometry) {
    addNormalHullOutline(mesh, outlineThickness, outlineColor);
  }
  return mesh;
}

export function createRichMaterials(grad) {
  return createMaterialLibrary(grad);
}