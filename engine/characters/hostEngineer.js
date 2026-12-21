import * as THREE from 'three';
import { applyNprMesh } from '/engine/core/visualEngine.js';
import { PALETTE } from '/engine/materials/palette.js';

/**
 * engine/characters/hostEngineer.js (v6.2)
 * - Proper shoulder-pivot hierarchy (armLPivot / armRPivot) sehingga lengan berayun alami dari bahu!
 * - Cache CanvasTexture mood { happy, worried } -> ZERO memory leak per frame.
 */

const _faceTexCache = new Map();

function getFaceTexture(mood = 'happy') {
  const key = mood === 'worried' ? 'worried' : 'happy';
  if (_faceTexCache.has(key)) return _faceTexCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = '#141720';
  ctx.fillStyle = '#141720';
  ctx.lineCap = 'round';
  ctx.lineWidth = 14;

  ctx.beginPath();
  ctx.ellipse(88, 114, 15, 22, 0, 0, Math.PI * 2);
  ctx.ellipse(168, 114, 15, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(93, 106, 5, 0, Math.PI * 2);
  ctx.arc(173, 106, 5, 0, Math.PI * 2);
  ctx.fill();

  if (key === 'worried') {
    ctx.beginPath();
    ctx.moveTo(56, 78); ctx.lineTo(108, 60);
    ctx.moveTo(200, 78); ctx.lineTo(148, 60);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 194, 28, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(128, 148, 38, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _faceTexCache.set(key, tex);
  return tex;
}

export function createHostCharacter(mats, grad, options = {}) {
  const { mood = 'happy', isFinal = true } = options;
  const g = grad || mats.grad;
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshToonMaterial({ color: PALETTE.hostSuit, gradientMap: g });
  const limbMat = new THREE.MeshToonMaterial({ color: PALETTE.hostLimb, gradientMap: g });
  const headMat = new THREE.MeshToonMaterial({ color: PALETTE.hostSkin, gradientMap: g });
  const faceMat = new THREE.MeshBasicMaterial({ map: getFaceTexture(mood), transparent: true, depthWrite: false });

  // Kaki & sepatu safety
  const legGeo = new THREE.CylinderGeometry(0.115, 0.11, 0.78, 10);
  const legL = new THREE.Mesh(legGeo, limbMat); legL.position.set(-0.22, 0.48, 0);
  const legR = new THREE.Mesh(legGeo, limbMat); legR.position.set(0.22, 0.48, 0);
  const bootGeo = new THREE.BoxGeometry(0.24, 0.18, 0.36);
  const bootL = new THREE.Mesh(bootGeo, mats.steel); bootL.position.set(-0.22, 0.09, 0.07);
  const bootR = new THREE.Mesh(bootGeo, mats.steel); bootR.position.set(0.22, 0.09, 0.07);
  [legL, legR, bootL, bootR].forEach((m) => applyNprMesh(m, { isFinal, outlineThickness: 0.03 }));

  // Torso + rompi keselamatan reflektif
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.56, 8, 16), bodyMat);
  torso.position.y = 1.28;
  applyNprMesh(torso, { isFinal, outlineThickness: 0.042 });

  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.45, 0.56, 16), mats.orange);
  vest.position.y = 1.24;
  applyNprMesh(vest, { isFinal, outlineThickness: 0.035 });

  const reflBand = new THREE.Mesh(new THREE.CylinderGeometry(0.472, 0.468, 0.11, 16), mats.stripe);
  reflBand.position.y = 1.18;

  // Lengan dengan PIVOT BAHU sebenarnya (tidak mengambang kaku!)
  const makeArmPivot = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.48, 1.56, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), limbMat);
    const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.08, 0.62, 10), limbMat);
    armMesh.position.set(0, -0.31, 0);
    applyNprMesh(armMesh, { isFinal, outlineThickness: 0.026 });

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), headMat);
    hand.position.set(0, -0.64, 0);
    applyNprMesh(hand, { isFinal, outlineThickness: 0.022 });

    pivot.add(shoulder, armMesh, hand);
    pivot.rotation.z = side * -0.18;
    return pivot;
  };

  const armL = makeArmPivot(-1);
  const armR = makeArmPivot(1);

  // Kepala & wajah transparan (zero clipping)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 18), headMat);
  head.position.y = 2.16;
  applyNprMesh(head, { isFinal, outlineThickness: 0.04 });

  const faceDisc = new THREE.Mesh(new THREE.CircleGeometry(0.38, 24), faceMat);
  faceDisc.position.set(0, 2.13, 0.485);
  faceDisc.renderOrder = 3;

  // Helm proyek dengan visor + lampu depan
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.53, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.orange);
  helmet.position.y = 2.31;
  applyNprMesh(helmet, { isFinal, outlineThickness: 0.04 });

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.075, 20), mats.orange);
  brim.position.set(0, 2.31, 0.06);
  applyNprMesh(brim, { isFinal, outlineThickness: 0.03 });

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.12), mats.steel);
  lamp.position.set(0, 2.60, 0.45);
  const lampGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), mats.stripe);
  lampGlow.rotation.x = Math.PI / 2;
  lampGlow.position.set(0, 2.60, 0.52);

  group.add(legL, legR, bootL, bootR, torso, vest, reflBand, armL, armR, head, faceDisc, helmet, brim, lamp, lampGlow);

  let currentMood = mood === 'worried' ? 'worried' : 'happy';
  group.userData = { armL, armR, head, faceMat };
  group.userData.setMood = (nextMood) => {
    const normalized = nextMood === 'worried' ? 'worried' : 'happy';
    if (normalized === currentMood) return;
    currentMood = normalized;
    faceMat.map = getFaceTexture(normalized);
    faceMat.needsUpdate = true;
  };
  return group;
}
