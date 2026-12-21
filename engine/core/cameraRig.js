/**
 * engine/core/cameraRig.js
 * Preset gerakan kamera sinematik + timeline multi-cut (tiap 2-4 detik)
 * supaya video terasa dinamis, edukatif, dan tidak monoton.
 */

export function easeInOutQuint(x) {
  const c = Math.max(0, Math.min(1, x));
  return c < 0.5 ? 16 * c * c * c * c * c : 1 - Math.pow(-2 * c + 2, 5) / 2;
}

export function easeOutCubic(x) {
  const c = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - c, 3);
}

export function easeOutBack(x) {
  const c = Math.max(0, Math.min(1, x));
  const c1 = 1.70158;
  return 1 + (c1 + 1) * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

/** Mengorbit objek utama dengan halus */
export function orbitCamera(camera, target, t, opts = {}) {
  const { radius = 18, heightStart = 9, heightEnd = 11, startAngle = -0.35, endAngle = 0.45 } = opts;
  const e = easeInOutQuint(t);
  const ang = startAngle + (endAngle - startAngle) * e;
  const h = heightStart + (heightEnd - heightStart) * e;
  camera.position.set(
    target[0] + Math.sin(ang) * radius,
    h,
    target[2] + Math.cos(ang) * radius
  );
  camera.lookAt(target[0], target[1], target[2]);
}

/** Dolly-in fokus ke detail konstruksi */
export function dollyCamera(camera, fromPos, toPos, target, t) {
  const e = easeInOutQuint(t);
  camera.position.set(
    fromPos[0] + (toPos[0] - fromPos[0]) * e,
    fromPos[1] + (toPos[1] - fromPos[1]) * e,
    fromPos[2] + (toPos[2] - fromPos[2]) * e
  );
  camera.lookAt(target[0], target[1], target[2]);
}

/** Sudut atas / top-down untuk memperlihatkan struktur busur / aliran */
export function topDownCamera(camera, target, t, opts = {}) {
  const { heightStart = 18, heightEnd = 26, zOffset = 9 } = opts;
  const e = easeInOutQuint(t);
  camera.position.set(
    target[0],
    heightStart + (heightEnd - heightStart) * e,
    target[2] + zOffset * (1 - e * 0.35)
  );
  camera.lookAt(target[0], target[1], target[2]);
}

/** Tracking mulus mengikuti posisi & target yang sama-sama bergerak */
export function trackingCamera(camera, fromPos, toPos, fromTarget, toTarget, t) {
  const e = easeInOutQuint(t);
  camera.position.set(
    fromPos[0] + (toPos[0] - fromPos[0]) * e,
    fromPos[1] + (toPos[1] - fromPos[1]) * e,
    fromPos[2] + (toPos[2] - fromPos[2]) * e
  );
  camera.lookAt(
    fromTarget[0] + (toTarget[0] - fromTarget[0]) * e,
    fromTarget[1] + (toTarget[1] - fromTarget[1]) * e,
    fromTarget[2] + (toTarget[2] - fromTarget[2]) * e
  );
}

/**
 * Jalankan daftar segmen kamera berurutan (tiap 2-4 detik) di dalam 1 shot!
 * segments: [{ start, end, apply(localProgress) }, ...]
 */
export function playCameraTimeline(segments, localT) {
  if (!segments || segments.length === 0) return;
  for (const seg of segments) {
    if (localT >= seg.start && localT <= seg.end) {
      const p = (localT - seg.start) / Math.max(0.001, seg.end - seg.start);
      seg.apply(p);
      return;
    }
  }
  const last = segments[segments.length - 1];
  last.apply(1.0);
}