import * as THREE from 'three';
import { createToonGradient } from '/engine/core/visualEngine.js';
import { createMaterialLibrary } from '/engine/materials/materialLibrary.js';
import { applyLightingRig } from '/engine/lighting/lightingRig.js';
import { createCanyonBanks } from '/engine/environment/terrain.js';
import { createLayeredMountains } from '/engine/environment/mountains.js';
import { createInspectionRoadAndTruck } from '/engine/environment/roadsAndProps.js';
import { createHostCharacter } from '/engine/characters/hostEngineer.js';
import { createRiverWater, createFlowRibbon } from '/engine/water/riverWater.js';
import { snapToSurface, checkPlacement } from '/engine/helpers/snapToSurface.js';

export { easeInOutQuint, easeOutCubic, easeOutBack, orbitCamera, dollyCamera, topDownCamera, trackingCamera, playCameraTimeline } from '/engine/core/cameraRig.js';
export { createArchDam, createPremiumArchDam } from '/engine/assets/dam/archDam.js';
export { createDamCrackAsset } from '/engine/assets/dam/damCrack.js';
export { createHostCharacter } from '/engine/characters/hostEngineer.js';
export { createExcavator } from '/engine/assets/machinery/excavator.js';
export { createTowerCrane } from '/engine/assets/machinery/towerCrane.js';
export { createSafetyCones, createSiteCabin } from '/engine/assets/machinery/siteProps.js';
export { createThickArrow } from '/engine/assets/hydro/hydroWorks.js';
export { createSignboard, faceCameraYawOnly } from '/engine/helpers/signboard.js';
export { createDiversionTunnel } from '/engine/assets/hydro/diversionTunnel.js';
export { createSpillway } from '/engine/assets/hydro/spillway.js';
export { createTurbine } from '/engine/assets/hydro/turbine.js';
export { createPowerhouse, createTransmissionTower, createCatenaryCable } from '/engine/assets/hydro/powerhouse.js';
export { createGeologicalCutaway } from '/engine/assets/geological/foundation.js';
export { createReservoirWater } from '/engine/water/reservoirWater.js';
export { createSplashSystem, createDebrisBurst } from '/engine/core/splashVfx.js';

/**
 * projects/bendungan/scenes/bendungan_world.js (v6 — Unified Asset-First World)
 * - Satu sumber material (materialLibrary), pencahayaan (lightingRig), & lingkungan terintegrasi
 * - Zero double-lighting: render_shot.mjs v6 tidak lagi menambahkan lampu default
 * - Animasi 100% berbasis waktu absolut (tSec)
 */
export function buildBendunganWorld({ scene, mode, preset = 'day_clear', lightOverrides = {} }) {
  const isFinal = mode === 'final';
  const grad = createToonGradient();
  const mats = createMaterialLibrary(grad);

  const lighting = applyLightingRig(scene, mode, preset, {
    shadowBounds: 30,
    ...lightOverrides,
  });

  // Tebing ngarai bertingkat + outcrop batu + dasar sungai
  const { riverBed } = createCanyonBanks(scene, mats, isFinal);

  // Air sungai NPR (gelombang silang 4-arah + shoreline foam + sun glint)
  const water = createRiverWater({
    width: 21,
    depth: 136,
    segments: isFinal ? 88 : 48,
    waveHeight: 0.2,
    fogColor: lighting.config.skyColor,
    fogNear: lighting.config.fogNear,
    fogFar: lighting.config.fogFar,
    shoreFoam: true,
  });
  water.position.y = 0.0;
  scene.add(water);

  const mainFlow = createFlowRibbon(
    [
      new THREE.Vector3(0, 0.23, -46),
      new THREE.Vector3(0.75, 0.23, -18),
      new THREE.Vector3(-0.55, 0.23, 6),
      new THREE.Vector3(0.25, 0.23, 35),
    ],
    { width: 6.4, speed: 1.65, opacity: 0.54 }
  );
  scene.add(mainFlow);

  // Pegunungan multi-ridge + jalan inspeksi + guardrail + site cabins + truk + pohon + awan
  createLayeredMountains(scene, grad);
  const envAnim = createInspectionRoadAndTruck(scene, mats, grad, isFinal);

  // Karakter Host utama (cache mood texture -> zero leak!)
  const host = createHostCharacter(mats, grad, { mood: 'happy', isFinal });
  host.position.set(9.2, 7.12, 5.2);
  host.scale.setScalar(1.12);
  scene.add(host);
  snapToSurface(host, 7.12, { shadowParent: scene, shadowOpacity: 0.30 });
  checkPlacement('HostEngineer', 'character', 'LAND_DRY');

  return {
    grad,
    mats,
    isFinal,
    water,
    mainFlow,
    riverBed,
    host,
    lighting,
    updateAmbient(tSec) {
      water.userData.update(tSec);
      mainFlow.userData.update(tSec);
      envAnim.update(tSec);
      host.userData.head.position.y = 2.16 + Math.sin(tSec * 2.8) * 0.035;
    },
  };
}