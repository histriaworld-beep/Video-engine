import * as THREE from 'three';

/**
 * Hitung dan tempelkan titik paling bawah objek (Box3.min.y) tepat di permukaan penyangga.
 * Opsional menambahkan soft contact shadow / AO disc tipis agar objek terasa menapak kuat.
 */
export function snapToSurface(obj, surface, options = {}) {
  const {
    offset = 0,
    contactShadow = true,
    shadowOpacity = 0.28,
    shadowParent = null,
    rayOriginY = 120,
  } = options;

  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let targetY = 0;

  if (typeof surface === 'number') {
    targetY = surface;
  } else if (surface && surface.isObject3D) {
    surface.updateMatrixWorld(true);
    const raycaster = new THREE.Raycaster(
      new THREE.Vector3(center.x, rayOriginY, center.z),
      new THREE.Vector3(0, -1, 0)
    );
    const hits = raycaster.intersectObject(surface, true);
    if (hits.length > 0) {
      targetY = hits[0].point.y;
    } else {
      const sBox = new THREE.Box3().setFromObject(surface);
      targetY = sBox.max.y;
    }
  }

  const deltaY = (targetY + offset) - box.min.y;
  obj.position.y += deltaY;
  obj.updateMatrixWorld(true);

  if (contactShadow && shadowParent) {
    const ao = createContactShadow(
      Math.max(size.x, 0.4) * 1.15,
      Math.max(size.z, 0.4) * 1.15,
      shadowOpacity
    );
    ao.position.set(center.x, targetY + 0.015, center.z);
    shadowParent.add(ao);
  }

  return obj;
}

/**
 * Buat bayangan kontak / Ambient Occlusion oval lembut (tidak hitam pekat).
 */
export function createContactShadow(width = 1.2, depth = 1.2, opacity = 0.28) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, `rgba(22, 32, 62, ${opacity})`);
  grad.addColorStop(0.6, `rgba(22, 32, 62, ${opacity * 0.45})`);
  grad.addColorStop(1, 'rgba(22, 32, 62, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 2;
  return mesh;
}

const VALID_ZONES = {
  land_machine: ['LAND_DRY', 'ROAD', 'EMBANKMENT', 'COFFERDAM', 'STRUCTURE_TOP'],
  character: ['LAND_DRY', 'ROAD', 'EMBANKMENT', 'COFFERDAM', 'STRUCTURE_TOP'],
  vessel: ['WATER_DEEP', 'WATER_SHALLOW'],
  structure: ['LAND_DRY', 'EMBANKMENT', 'COFFERDAM', 'STRUCTURE_TOP'],
};

/**
 * Validasi logika penempatan sesuai Placement Matrix SKILL.md v2.
 * Mencegah ekskavator / truk / pekerja berdiri langsung di atas air tanpa barge/trestle.
 */
export function checkPlacement(assetName, assetType, surfaceZone, flags = {}) {
  const allowed = VALID_ZONES[assetType];
  if (!allowed) return true;

  const isWater = surfaceZone === 'WATER_DEEP' || surfaceZone === 'WATER_SHALLOW';

  if ((assetType === 'land_machine' || assetType === 'character') && isWater) {
    if (flags.onBarge || flags.onTrestle) {
      return true;
    }
    throw new Error(
      `[PlacementError] "${assetName}" (${assetType}) tidak boleh diletakkan langsung di atas ${surfaceZone}. ` +
      `Tambahkan tongkang kerja (onBarge: true) atau jembatan kerja (onTrestle: true).`
    );
  }

  if (assetType === 'structure' && isWater && !flags.hasPiles) {
    throw new Error(
      `[PlacementError] "${assetName}" (structure) di atas ${surfaceZone} wajib memiliki tiang pancang (hasPiles: true).`
    );
  }

  return allowed.includes(surfaceZone);
}