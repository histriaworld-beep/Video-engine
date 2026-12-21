import * as THREE from 'three';

/**
 * engine/helpers/signboard.js
 * Papan infografis 3D diegetik dengan bingkai tebal & sudut membulat (bukan plane tipis!),
 * serta helper yaw-only billboard agar tidak miring aneh saat kamera top-down.
 */

export function createSignboard(title, subtitle = '', options = {}) {
  const {
    bg = '#162133',
    accent = '#ffd43b',
    textColor = '#ffffff',
    width = 4.4,
    height = 1.75,
    depth = 0.16,
  } = options;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 204;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 204);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 184);

  // Highlight bar tipis di atas
  ctx.fillStyle = accent;
  ctx.fillRect(10, 10, 492, 18);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = 'bold 78px sans-serif';
  ctx.fillText(title, 256, subtitle ? 92 : 108);

  if (subtitle) {
    ctx.fillStyle = textColor;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(subtitle, 256, 158);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const frameMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const faceMat = new THREE.MeshBasicMaterial({ map: tex });

  const group = new THREE.Group();
  const backing = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, height + 0.18, depth), frameMat);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  front.position.z = depth * 0.5 + 0.01;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  back.rotation.y = Math.PI;
  back.position.z = -depth * 0.5 - 0.01;

  group.add(backing, front, back);
  return group;
}

/** Putar papan hanya di sumbu Y menghadap kamera agar tetap tegak rapi di sudut tinggi/top-down */
export function faceCameraYawOnly(obj, camera) {
  obj.lookAt(camera.position.x, obj.position.y, camera.position.z);
}
