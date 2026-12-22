import { createNprWater, createFlowRibbon } from '/engine/helpers/nprWater.js';

/**
 * engine/water/riverWater.js (V7 — Sistem Air 2: Sungai Mengalir)
 * Menggunakan gelombang silang + streak aliran searah arus hilir + buih tepian tebing.
 */

export function createRiverWater(options = {}) {
  return createNprWater({
    width: options.width ?? 22,
    depth: options.depth ?? 138,
    segments: options.segments ?? 72,
    shallowColor: options.shallowColor ?? 0x30aec7,
    deepColor: options.deepColor ?? 0x155794,
    foamColor: options.foamColor ?? 0xf0f9ff,
    waveHeight: options.waveHeight ?? 0.21,
    waveSpeed: options.waveSpeed ?? 1.25,
    fogColor: options.fogColor ?? 0xbde0fe,
    fogNear: options.fogNear ?? 48,
    fogFar: options.fogFar ?? 180,
    shoreFoam: true,
  });
}

export { createFlowRibbon };
