import * as THREE from 'three';

/**
 * engine/helpers/nprWater.js (v6)
 * Stylized NPR Water dengan:
 * - 4 lapis gelombang silang (cross-directional)
 * - Gradasi dalam/dangkal + riak caustics bergerak
 * - Buih tepian kiri/kanan (shoreline foam) + kilau matahari stylized (specular glint)
 * - Horizon fog blend lembut
 */
export function createNprWater(options = {}) {
  const {
    width = 240,
    depth = 240,
    segments = 96,
    shallowColor = 0x39c4d6,
    deepColor = 0x1762a6,
    foamColor = 0xf4fbff,
    waveHeight = 0.22,
    waveSpeed = 1.0,
    fogColor = 0xbde0fe,
    fogNear = 48,
    fogFar = 175,
    shoreFoam = true,
  } = options;

  const geo = new THREE.PlaneGeometry(width, depth, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uShallow: { value: new THREE.Color(shallowColor) },
    uDeep: { value: new THREE.Color(deepColor) },
    uFoam: { value: new THREE.Color(foamColor) },
    uWaveHeight: { value: waveHeight },
    uWaveSpeed: { value: waveSpeed },
    uFogColor: { value: new THREE.Color(fogColor) },
    uFogNear: { value: fogNear },
    uFogFar: { value: fogFar },
    uShoreFoam: { value: shoreFoam ? 1.0 : 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveHeight;
      uniform float uWaveSpeed;
      varying float vElev;
      varying vec2 vUv;
      varying float vFogDepth;

      void main() {
        vUv = uv;
        vec3 p = position;
        float t = uTime * uWaveSpeed;

        float w1 = sin(dot(p.xz, vec2(0.28, 0.14)) + t * 1.45) * 0.45;
        float w2 = sin(dot(p.xz, vec2(-0.19, 0.31)) + t * 1.15) * 0.30;
        float w3 = sin(dot(p.xz, vec2(0.47, -0.38)) + t * 2.10) * 0.15;
        float w4 = sin(dot(p.xz, vec2(-0.63, -0.22)) + t * 2.65) * 0.10;

        float elev = (w1 + w2 + w3 + w4) * uWaveHeight;
        p.y += elev;
        vElev = elev;

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        vFogDepth = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform float uShoreFoam;
      varying float vElev;
      varying vec2 vUv;
      varying float vFogDepth;

      void main() {
        float h = smoothstep(-0.20, 0.20, vElev);
        vec3 col = mix(uDeep, uShallow, h);

        // Caustics & riak stylized
        float c1 = sin((vUv.x * 52.0 + uTime * 0.35) + sin(vUv.y * 42.0 - uTime * 0.25));
        float c2 = cos((vUv.y * 54.0 - uTime * 0.30) + cos(vUv.x * 36.0 + uTime * 0.20));
        float ripple = smoothstep(0.70, 0.96, c1 * c2);
        col = mix(col, uFoam, ripple * 0.24);

        // Stylized sun glint strip di puncak gelombang
        float glint = smoothstep(0.14, 0.21, vElev) * smoothstep(0.3, 0.9, sin(vUv.y * 48.0 - uTime * 1.4));
        col = mix(col, vec3(1.0), glint * 0.42);

        // Buih tepian sungai kiri/kanan
        if (uShoreFoam > 0.5) {
          float edgeDist = min(vUv.x, 1.0 - vUv.x);
          float shoreWave = 0.05 + 0.015 * sin(vUv.y * 68.0 - uTime * 2.2);
          float shore = smoothstep(shoreWave + 0.04, shoreWave * 0.5, edgeDist);
          col = mix(col, uFoam, shore * 0.72);
        }

        // Crest foam puncak
        float crestFoam = smoothstep(0.14, 0.21, vElev);
        col = mix(col, uFoam, crestFoam * 0.48);

        float fogFactor = smoothstep(uFogNear, uFogFar, vFogDepth);
        col = mix(col, uFogColor, fogFactor);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.userData.update = (timeSec) => {
    uniforms.uTime.value = timeSec;
  };
  return mesh;
}

export function createFlowRibbon(curvePoints, options = {}) {
  const {
    width = 1.6,
    segments = 64,
    baseColor = 0x3ec5e0,
    foamColor = 0xffffff,
    speed = 1.2,
    opacity = 0.88,
  } = options;

  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const pts = curve.getPoints(segments);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = pts[i];
    const tangent = curve.getTangent(t).normalize();
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);

    const halfW = width * 0.5;
    const left = p.clone().addScaledVector(side, -halfW);
    const right = p.clone().addScaledVector(side, halfW);

    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    uvs.push(0, t * 4.0, 1, t * 4.0);

    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(baseColor) },
    uFoam: { value: new THREE.Color(foamColor) },
    uSpeed: { value: speed },
    uOpacity: { value: opacity },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uFoam;
      uniform float uSpeed;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float edgeFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float warp = sin(vUv.x * 13.0 + vUv.y * 4.0) * 1.3 + cos(vUv.x * 23.0 - uTime * 1.1) * 0.55;
        float stream = sin((vUv.y - uTime * uSpeed) * 11.5 + warp) * 0.65 + sin((vUv.y - uTime * uSpeed * 0.7) * 21.0 - warp * 0.7) * 0.35;
        float streak = smoothstep(0.42, 0.90, stream);
        float edgeFoam = smoothstep(0.18, 0.08, min(vUv.x, 1.0 - vUv.x));

        vec3 col = mix(uColor, uFoam, max(streak * 0.48, edgeFoam * 0.68));
        float alpha = edgeFade * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.update = (timeSec) => {
    uniforms.uTime.value = timeSec;
  };
  return mesh;
}