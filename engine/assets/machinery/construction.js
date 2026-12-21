/**
 * engine/assets/machinery/construction.js (v6 — Barrel re-export untuk kompatibilitas)
 * Seluruh aset kini dipisah ke modul independen berdetail tinggi:
 * - engine/characters/hostEngineer.js
 * - engine/assets/machinery/excavator.js
 * - engine/assets/machinery/towerCrane.js
 * - engine/assets/machinery/siteProps.js
 */

export { createHostCharacter } from '/engine/characters/hostEngineer.js';
export { createExcavator } from '/engine/assets/machinery/excavator.js';
export { createTowerCrane } from '/engine/assets/machinery/towerCrane.js';
export { createSafetyCones, createSiteCabin } from '/engine/assets/machinery/siteProps.js';