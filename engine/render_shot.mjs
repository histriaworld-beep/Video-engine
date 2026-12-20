import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

/**
 * engine/render_shot.mjs
 * Merender 1 sesi (shot) Three.js NPR menggunakan Playwright headless Chromium (SwiftShader CPU).
 * Dipanggil otomatis oleh render.sh:
 *   node engine/render_shot.mjs --project <name> --shot <id> --width <W> --height <H> --fps <F> --mode <draft|final> --out <dir> [--resume]
 */

function parseArgs(argv) {
  const out = { resume: false, mode: 'draft', fps: 15, width: 540, height: 960 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--resume') out.resume = true;
    else if (a.startsWith('--')) out[a.slice(2)] = argv[++i];
  }
  out.width = Number(out.width);
  out.height = Number(out.height);
  out.fps = Number(out.fps);
  return out;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      if (cleanUrl === '/__player.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>html,body,canvas{margin:0;padding:0;overflow:hidden;background:#bde0fe;}</style>
  <script type="importmap">
  {
    "imports": {
      "three": "/node_modules/three/build/three.module.js",
      "three/addons/": "/node_modules/three/examples/jsm/"
    }
  }
  </script>
</head>
<body>
<script type="module">
import * as THREE from 'three';
import { createNprWater } from '/engine/helpers/nprWater.js';
import { snapToSurface, checkPlacement } from '/engine/helpers/snapToSurface.js';

function easeInOutQuint(x) {
  return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2;
}

function createToonGradient() {
  const data = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function addHullOutline(mesh, thickness = 1.035, color = 0x181a20) {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  const hull = new THREE.Mesh(mesh.geometry, mat);
  hull.scale.setScalar(thickness);
  mesh.add(hull);
}

window.__initEngine = async ({ width, height, mode, project, shot }) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = mode === 'final';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const skyColor = 0xbde0fe;
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.Fog(skyColor, 40, 155);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 250);
  camera.position.set(12, 9, 18);
  camera.lookAt(0, 1.5, 0);

  // Lighting NPR (bayangan kebiruan hidup, frustum ketat anti flickering)
  const hemi = new THREE.HemisphereLight(0xd9efff, 0x7c8a6e, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff5e4, 1.25);
  sun.position.set(18, 28, 14);
  if (mode === 'final') {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 22;
    sun.shadow.camera.bottom = -22;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 90;
  }
  scene.add(sun);

  // Coba muat adegan kustom: /projects/<project>/scenes/shot_<id>.mjs
  const sceneUrl = \`/projects/\${project}/scenes/shot_\${shot.id}.mjs\`;
  let updateFn = null;

  try {
    const mod = await import(sceneUrl);
    if (typeof mod.buildShot === 'function') {
      updateFn = await mod.buildShot({ scene, camera, renderer, THREE, shot, mode, createToonGradient, addHullOutline });
    }
  } catch (err) {
    // Fallback scene demo NPR (3-layer world + air gelombang silang + snapToSurface)
    const grad = createToonGradient();
    const water = createNprWater({ fogColor: skyColor, fogNear: 40, fogFar: 155, segments: mode === 'final' ? 96 : 48 });
    water.position.y = 0;
    scene.add(water);

    // Pulau / tanggul (Midground)
    const landMat = new THREE.MeshToonMaterial({ color: 0x8abf69, gradientMap: grad });
    const land = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 9.2, 2.2, 24), landMat);
    land.position.y = 0.3;
    land.receiveShadow = mode === 'final';
    scene.add(land);

    // Struktur utama beton
    const concreteMat = new THREE.MeshToonMaterial({ color: 0xcfcbc4, gradientMap: grad });
    const block = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 3.2), concreteMat);
    block.castShadow = mode === 'final';
    block.receiveShadow = mode === 'final';
    addHullOutline(block, 1.03);
    scene.add(block);
    snapToSurface(block, land, { shadowParent: scene, shadowOpacity: 0.28 });

    // Penanda logika penempatan
    checkPlacement('HeroConcreteBlock', 'structure', 'LAND_DRY');

    // Bukit jauh (Background/Horizon — castShadow: false untuk hemat CPU)
    const hillMat = new THREE.MeshToonMaterial({ color: 0x8da9b8, gradientMap: grad });
    for (let i = 0; i < 6; i++) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(16 + i * 2, 12 + (i % 3) * 4, 8), hillMat);
      const ang = (i / 6) * Math.PI * 2;
      hill.position.set(Math.cos(ang) * 75, 4, Math.sin(ang) * 75 - 15);
      hill.castShadow = false;
      scene.add(hill);
    }

    updateFn = (tSec, progress) => {
      water.userData.update(tSec);
      const e = easeInOutQuint(progress);
      camera.position.set(12 - e * 5, 8.5 - e * 1.5, 19 - e * 4);
      camera.lookAt(0, 1.8, 0);
    };
  }

  window.__renderFrame = (timeSec, progress) => {
    if (updateFn) updateFn(timeSec, progress);
    renderer.render(scene, camera);
  };
};
</script>
</body>
</html>`);
        return;
      }

      const filePath = path.join(rootDir, decodeURIComponent(cleanUrl));
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.project || !args.shot || !args.out) {
    throw new Error('Argumen wajib: --project, --shot, --out');
  }

  const rootDir = process.cwd();
  const timelinePath = path.join(rootDir, 'projects', args.project, 'timeline.json');
  const timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf-8'));
  const shot = (timeline.shots || []).find((s) => String(s.id) === String(args.shot));
  if (!shot) {
    throw new Error(`Shot "${args.shot}" tidak ditemukan di ${timelinePath}`);
  }

  const startSec = shot.start ?? (shot.frame_start_30 != null ? shot.frame_start_30 / 30 : 0);
  const endSec = shot.end ?? (shot.frame_end_30 != null ? shot.frame_end_30 / 30 : startSec + 3);
  const duration = Math.max(0.1, endSec - startSec);
  const totalFrames = Math.max(1, Math.round(duration * args.fps));

  fs.mkdirSync(args.out, { recursive: true });

  const { server, port } = await startStaticServer(rootDir);
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });

  try {
    const page = await browser.newPage({ viewport: { width: args.width, height: args.height } });
    await page.goto(`http://127.0.0.1:${port}/__player.html`, { waitUntil: 'networkidle' });
    await page.evaluate(
      (payload) => window.__initEngine(payload),
      { width: args.width, height: args.height, mode: args.mode, project: args.project, shot }
    );

    let skipped = 0;
    let rendered = 0;

    for (let i = 0; i < totalFrames; i++) {
      const frameFile = path.join(args.out, `${String(i + 1).padStart(5, '0')}.png`);
      if (args.resume && fs.existsSync(frameFile)) {
        skipped++;
        continue;
      }

      const progress = totalFrames > 1 ? i / (totalFrames - 1) : 0;
      const tSec = startSec + i / args.fps;

      await page.evaluate(([t, p]) => window.__renderFrame(t, p), [tSec, progress]);
      await page.screenshot({ path: frameFile, type: 'png' });
      rendered++;
    }

    console.log(`    Shot ${args.shot}: rendered=${rendered}, skipped=${skipped}, total=${totalFrames}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});