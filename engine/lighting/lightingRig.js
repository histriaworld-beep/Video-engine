import * as THREE from 'three';
import { PALETTE } from '/engine/materials/palette.js';

/**
 * engine/lighting/lightingRig.js
 * Preset pencahayaan 3-titik konsisten untuk seluruh 7 scene.
 * Mengatur warna langit, fog, hemisphere fill, directional sun key (shadow terkunci), dan rim light.
 */

export const LIGHTING_PRESETS = {
  day_clear: {
    skyColor: PALETTE.skyClear,
    groundColor: 0x738867,
    hemiIntensity: 0.94,
    sunColor: 0xfff3dc,
    sunIntensity: 1.42,
    sunPos: [22, 34, 18],
    rimColor: 0x99d6ff,
    rimIntensity: 0.48,
    rimPos: [-18, 16, -26],
    fogNear: 48,
    fogFar: 175,
  },
  storm: {
    skyColor: PALETTE.skyStorm,
    groundColor: 0x52616e,
    hemiIntensity: 0.86,
    sunColor: 0xdbeafe,
    sunIntensity: 1.05,
    sunPos: [16, 28, 16],
    rimColor: 0x7dd3fc,
    rimIntensity: 0.52,
    rimPos: [-20, 18, -22],
    fogNear: 36,
    fogFar: 148,
  },
  golden_finale: {
    skyColor: PALETTE.skyGolden,
    groundColor: 0x7d8462,
    hemiIntensity: 0.92,
    sunColor: 0xffdfad,
    sunIntensity: 1.52,
    sunPos: [26, 24, 22],
    rimColor: 0xbae6fd,
    rimIntensity: 0.5,
    rimPos: [-20, 16, -24],
    fogNear: 50,
    fogFar: 185,
  },
};

export function applyLightingRig(scene, mode = 'draft', presetName = 'day_clear', overrides = {}) {
  const base = LIGHTING_PRESETS[presetName] || LIGHTING_PRESETS.day_clear;
  const cfg = { ...base, ...overrides };
  const shadowBounds = cfg.shadowBounds ?? 30;

  scene.background = new THREE.Color(cfg.skyColor);
  scene.fog = new THREE.Fog(cfg.skyColor, cfg.fogNear, cfg.fogFar);

  const hemi = new THREE.HemisphereLight(cfg.skyColor, cfg.groundColor, cfg.hemiIntensity);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(cfg.sunColor, cfg.sunIntensity);
  sun.position.set(...cfg.sunPos);
  if (mode === 'final') {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.035;
    sun.shadow.camera.left = -shadowBounds;
    sun.shadow.camera.right = shadowBounds;
    sun.shadow.camera.top = shadowBounds;
    sun.shadow.camera.bottom = -shadowBounds;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 115;
  }
  scene.add(sun);

  const rim = new THREE.DirectionalLight(cfg.rimColor, cfg.rimIntensity);
  rim.position.set(...cfg.rimPos);
  scene.add(rim);

  return { hemi, sun, rim, config: cfg };
}
