import * as THREE from 'three';

/**
 * engine/water/reservoirWater.js (V7 — Sistem Air 1: Waduk / Reservoir)
 * Permukaan danau tenang & dalam dengan:
 * - Refleksi Fresnel langit-air stylized
 * - Riak kapiler halus (berbeda dari arus sungai yang deras!)
 * - Garis busa tipis di tepi pertemuan waduk & dinding beton
 */

export function createReservoirWater(options = {}) {
  const {
    width = 22,
    depth = 38,
    segments = 64,
    deepColor = 0x104c80,
    shallowColor = 0x1f89b8,
    skyReflect = 0xcbe8ff,
    foamColor = 0xeaf6ff,
    fogColor = 0xbde0fe,
    fogNear = 48,
    fogFar = 180,
  } = options;

  const geo = new THREE.PlaneGeometry(width, depth, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(deepColor) },
    uShallow: { value: new THREE.Color(shallowColor) },
    uSky: { value: new THREE.Color(skyReflect) },
    uFoam: { value: new THREE.Color(foamColor) },
    uFogColor: { value: new THREE.Color(fogColor) },
    uFogNear: { value: fogNear },
    uFogFar: { value: fogFar },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vFogDepth;
      varying float vElev;

      void main() {
        vUv = uv;
        vec3 p = position;
        float w1 = sin(p.x * 0.45 + uTime * 0.65) * cos(p.z * 0.35 - uTime * 0.5) * 0.055;
        float w2 = sin(p.x * 0.9 - p.z * 0.7 + uTime * 0.95) * 0.03;
        p.y += w1 + w2;
        vElev = w1 + w2;

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSky;
      uniform vec3 uFoam;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vFogDepth;
      varying float vElev;

      void main() {
        // Depth gradasi lebih dalam menjauh dari dinding waduk
        float edgeX = min(vUv.x, 1.0 - vUv.x);
        float edgeZ = min(vUv.y, 1.0 - vUv.y);
        float shore = min(edgeX, edgeZ);

        vec3 base = mix(uShallow, uDeep, smoothstep(0.0, 0.35, shore));

        // Fresnel approximation untuk refleksi langit tenang
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, vec3(0.0, 1.0, 0.0)), 0.0), 3.0);
        vec3 col = mix(base, uSky, fresnel * 0.55);

        // Kilau matahari tipis
        float glint = smoothstep(0.05, 0.085, vElev) * smoothstep(0.3, 0.9, sin(vUv.y * 42.0 - uTime * 0.9));
        col = mix(col, vec3(1.0), glint * 0.35);

        // Meniscus foam halus di tepi beton/tebing
        float foamEdge = smoothstep(0.06, 0.015, shore);
        col = mix(col, uFoam, foamEdge * 0.52);

        float fogFactor = smoothstep(uFogNear, uFogFar, vFogDepth);
        col = mix(col, uFogColor, fogFactor);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.update = (tSec) => {
    uniforms.uTime.value = tSec;
  };
  return mesh;
}
