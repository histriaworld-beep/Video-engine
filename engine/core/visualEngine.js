import * as THREE from 'three';
import { PALETTE } from '/engine/materials/palette.js';
import { createMaterialLibrary } from '/engine/materials/materialLibrary.js';
import { applyLightingRig } from '/engine/lighting/lightingRig.js';

/**
 * engine/core/visualEngine.js (V7.1)
 * - Tambah createStudioEnvironment(renderer, scene): PMREM procedural sky/ground ibl!
 *   MEMPERBAIKI bidang hitam pada material metallic/steel/glass/roof/road di Three.js PBR.
 * - ACESFilmicToneMapping + exposure 1.12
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

export function createStudioEnvironment(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  // Gradasi langit lembut atas + ground bounce hangat bawah agar logam/kaca tidak pernah hitam pekat!
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 16, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 ground = vec3(0.46, 0.44, 0.39);
          vec3 horizon = vec3(0.84, 0.90, 0.96);
          vec3 zenith = vec3(0.58, 0.78, 0.98);
          vec3 col = h < 0.5 ? mix(ground, horizon, h * 2.0) : mix(horizon, zenith, (h - 0.5) * 2.0);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  envScene.add(skyDome);

  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();
  return envRT;
}

export function createStudioRenderer(width, height, mode = 'draft') {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = mode === 'final';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  return renderer;
}

export function createStudioLighting(scene, mode = 'draft', options = {}) {
  const preset = options.preset || 'day_clear';
  return applyLightingRig(scene, mode, preset, options);
}

export function addNormalHullOutline(mesh, thickness = 0.032, color = 0x263244) {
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
    outline = false,
    outlineThickness = 0.03,
    outlineColor = 0x263244,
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