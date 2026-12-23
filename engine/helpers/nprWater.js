import * as THREE from 'three';

/**
 * Stylized NPR Water — Anti "ulat bergelinding", anti ujung kotak, tanpa outline hitam.
 * Menggunakan 4 lapis gelombang silang (cross-directional) + gradasi dangkal/dalam + busa puncak.
 */
export function createNprWater(options = {}) {
  const {
    width = 240,
    depth = 240,
    segments = 96,
    shallowColor = 0x3cc5d8,
    deepColor = 0x1d70b8,
    foamColor = 0xf4fbff,
    waveHeight = 0.22,
    waveSpeed = 1.0,
    fogColor = 0xbde0fe,
    fogNear = 45,
    fogFar = 165,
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

        // Gelombang dominan mengalir ke hilir (+Z): fase bergerak searah arus sungai,
        // variasi menyamping kecil saja agar arah aliran terbaca satu jalur.
        float w1 = sin(p.z * 0.42 - t * 2.2 + sin(p.x * 0.35) * 0.6) * 0.5;
        float w2 = sin(p.z * 0.85 - t * 3.1 + p.x * 0.22) * 0.28;
        float w3 = sin(p.z * 1.7 - t * 4.4 - p.x * 0.5) * 0.14;
        float w4 = sin(p.x * 0.9 + p.z * 0.3 - t * 1.4) * 0.08;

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
      varying float vElev;
      varying vec2 vUv;
      varying float vFogDepth;

      void main() {
        // Gradasi warna stylized (band halus khas NPR)
        float h = smoothstep(-0.20, 0.20, vElev);
        vec3 col = mix(uDeep, uShallow, h);

        // Pola riak / caustics tipis bergerak
        // Riak memanjang searah arus (vUv.y menurun = ke hilir pada bidang sungai)
        float c1 = sin((vUv.y * 150.0 + uTime * 2.4) + sin(vUv.x * 40.0) * 1.2);
        float c2 = cos((vUv.y * 110.0 + uTime * 1.8) + cos(vUv.x * 28.0) * 1.0);
        float ripple = smoothstep(0.72, 0.96, c1 * c2);
        col = mix(col, uFoam, ripple * 0.13);

        // Garis busa putih tipis di puncak gelombang
        float crestFoam = smoothstep(0.13, 0.20, vElev);
        col = mix(col, uFoam, crestFoam * 0.32);

        // Blend lembut ke fog cakrawala (menghilangkan ujung kotak di kejauhan)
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

/**
 * Ribbon aliran air berbelok (saluran bendungan / spillway / arus)
 * Menggunakan CatmullRomCurve3 + UV-scrolling + alpha fade kiri/kanan (anti coretan spidol).
 */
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
        // Memudar lembut di tepi kiri & kanan (tidak seperti garis spidol)
        float edgeFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);

        // Garis arus mengalir sepanjang kurva
        float stream = sin((vUv.y - uTime * uSpeed) * 14.0 + sin(vUv.x * 10.0) * 1.6);
        float streak = smoothstep(0.45, 0.90, stream);

        // Garis buih putih tipis di tepi aliran
        float edgeFoam = smoothstep(0.18, 0.08, min(vUv.x, 1.0 - vUv.x));

        vec3 col = mix(uColor, uFoam, max(streak * 0.45, edgeFoam * 0.65));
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