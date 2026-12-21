import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

/**
 * engine/validate_project.mjs
 * Auditor statis otomatis sebelum batch preview / final render.
 * Mengecek: sintaks JS/MJS, import path, MeshToonMaterial tanpa gradientMap,
 * penggunaan THREE.Line mentah, serta konsistensi timeline.json vs file shot.
 */

const project = process.argv[2] || 'bendungan';
const rootDir = process.cwd();
const errors = [];
const warnings = [];

function walk(dir) {
  let out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(walk(p));
    else if (/\.(js|mjs)$/.test(ent.name)) out.push(p);
  }
  return out;
}

const files = [
  ...walk(path.join(rootDir, 'engine')),
  ...walk(path.join(rootDir, 'projects', project, 'scenes')),
];

for (const file of files) {
  const rel = path.relative(rootDir, file);
  const src = fs.readFileSync(file, 'utf-8');

  // 1. Cek sintaks Node
  try {
    execSync(`node --check "${file}"`, { stdio: 'pipe' });
  } catch (e) {
    errors.push(`SYNTAX ${rel}: ${e.stderr.toString().trim()}`);
  }

  // 2. Cek import /engine/... dan ./ relatif
  const importRe = /(?:from|import)\s+['"]([^'"]+)['"]/g;
  let m;
  while ((m = importRe.exec(src)) !== null) {
    const spec = m[1];
    if (spec.startsWith('/engine/')) {
      const target = path.join(rootDir, spec.slice(1));
      if (!fs.existsSync(target)) errors.push(`MISSING_IMPORT ${rel} -> ${spec}`);
    } else if (spec.startsWith('./') || spec.startsWith('../')) {
      const target = path.resolve(path.dirname(file), spec);
      if (!fs.existsSync(target)) errors.push(`MISSING_IMPORT ${rel} -> ${spec}`);
    }
  }

  // 3. Cek MeshToonMaterial tanpa gradientMap
  const lines = src.split('\n');
  lines.forEach((line, idx) => {
    if (line.includes('new THREE.MeshToonMaterial(') && !line.includes('gradientMap') && !line.trim().endsWith('({')) {
      warnings.push(`TOON_NO_GRAD ${rel}:${idx + 1}: ${line.trim()}`);
    }
    if (!rel.endsWith('validate_project.mjs') && line.includes('new THREE.Line(')) {
      warnings.push(`RAW_LINE ${rel}:${idx + 1}: gunakan TubeGeometry agar terlihat di 1080p`);
    }
  });
}

// 4. Cek timeline.json vs file shot
const tlPath = path.join(rootDir, 'projects', project, 'timeline.json');
if (!fs.existsSync(tlPath)) {
  errors.push(`MISSING_TIMELINE ${tlPath}`);
} else {
  const tl = JSON.parse(fs.readFileSync(tlPath, 'utf-8'));
  for (const s of tl.shots || []) {
    const shotFile = path.join(rootDir, 'projects', project, 'scenes', `shot_${s.id}.mjs`);
    if (!fs.existsSync(shotFile)) errors.push(`MISSING_SHOT shot_${s.id}.mjs`);
  }
}

console.log(`=== STATIC VALIDATION: ${project} (${files.length} files) ===`);
if (warnings.length) {
  console.log(`WARNINGS (${warnings.length}):`);
  warnings.forEach((w) => console.log(`  [!] ${w}`));
}
if (errors.length) {
  console.log(`ERRORS (${errors.length}):`);
  errors.forEach((e) => console.log(`  [X] ${e}`));
  process.exit(1);
}
console.log('✅ Static validation PASSED (0 errors).');
