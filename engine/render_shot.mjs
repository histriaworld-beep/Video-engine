import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

/**
 * engine/render_shot.mjs (v6 — Strict Error Handling + --validate Dry-Run)
 * - ZERO silent fallback: jika import/runtime scene error, proses langsung gagal (exit 1)!
 * - Menggunakan createStudioRenderer() dari visualEngine.js (zero double-renderer).
 * - Mode --validate: uji 3 frame (awal, tengah, akhir) + cek console/WebGL/NaN tanpa render penuh.
 */

function parseArgs(argv) {
  const out = { resume: false, validate: false, mode: 'draft', fps: 15, width: 540, height: 960 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--resume') out.resume = true;
    else if (a === '--validate') out.validate = true;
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
import { createStudioRenderer, createStudioEnvironment, createToonGradient, addNormalHullOutline } from '/engine/core/visualEngine.js';

window.__initEngine = async ({ width, height, mode, project, shot }) => {
  const renderer = createStudioRenderer(width, height, mode);
  const scene = new THREE.Scene();
  createStudioEnvironment(renderer, scene);
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 280);
  camera.position.set(12, 9, 18);
  camera.lookAt(0, 1.5, 0);

  const sceneUrl = \`/projects/\${project}/scenes/shot_\${shot.id}.mjs\`;
  const mod = await import(sceneUrl);
  if (typeof mod.buildShot !== 'function') {
    throw new Error(\`Scene \${sceneUrl} tidak mengekspor fungsi buildShot()\`);
  }

  const updateFn = await mod.buildShot({
    scene,
    camera,
    renderer,
    THREE,
    shot,
    mode,
    createToonGradient,
    addHullOutline: addNormalHullOutline,
  });

  window.__renderFrame = (timeSec, progress) => {
    if (updateFn) updateFn(timeSec, progress);
    if (!Number.isFinite(camera.position.x) || !Number.isFinite(camera.position.y) || !Number.isFinite(camera.position.z)) {
      throw new Error(\`NaN camera position pada t=\${timeSec}\`);
    }
    renderer.render(scene, camera);
    return {
      children: scene.children.length,
      cam: [camera.position.x, camera.position.y, camera.position.z],
    };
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
  if (!args.project || !args.shot || (!args.out && !args.validate)) {
    throw new Error('Argumen wajib: --project, --shot, dan (--out atau --validate)');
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

  if (args.out) fs.mkdirSync(args.out, { recursive: true });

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

  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: args.width, height: args.height } });
    page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`CONSOLE_ERROR: ${msg.text()}`);
    });

    await page.goto(`http://127.0.0.1:${port}/__player.html`, { waitUntil: 'networkidle' });
    await page.evaluate(
      (payload) => window.__initEngine(payload),
      { width: args.width, height: args.height, mode: args.mode, project: args.project, shot }
    );

    if (args.validate) {
      const probes = [0, 0.5, 1.0];
      for (const p of probes) {
        const tSec = startSec + p * duration;
        const info = await page.evaluate(([t, pr]) => window.__renderFrame(t, pr), [tSec, p]);
        if (info.children < 3) {
          throw new Error(`Shot ${args.shot} memiliki terlalu sedikit objek (${info.children})`);
        }
      }
      if (errors.length > 0) {
        throw new Error(`Shot ${args.shot} errors:\n` + errors.join('\n'));
      }
      console.log(`    OK VALIDATE Shot ${args.shot} (${duration.toFixed(2)}s, 3 key frames clean)`);
      return;
    }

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

    if (errors.length > 0) {
      throw new Error(`Shot ${args.shot} render selesai dengan error:\n` + errors.join('\n'));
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