// Demo authority registry. In a real deployment this is the fishing authority's
// licence and device register (in Peru, PRODUCE's records): which vessel holds a
// licence, which device key may sign for it, and which inspectors may co-sign.
// All names, ids and keys here are fictional and generated for the demo.

import { demoKey } from './crypto.js';

// Very coarse polygon of Peru's maritime area, [lat, lon] pairs.
// For the demo only: NOT a legal boundary.
export const PERU_SEA_DEMO = [
  [-3.40, -80.30], [-3.40, -84.60], [-6.00, -84.80], [-9.00, -83.20],
  [-12.00, -81.60], [-15.00, -79.00], [-18.40, -74.60], [-18.35, -70.40],
  [-17.00, -71.40], [-15.40, -75.20], [-13.70, -76.25], [-12.05, -77.15],
  [-9.07, -78.60], [-7.20, -79.70], [-5.08, -81.15], [-4.58, -81.30],
];

const SPEC = {
  vessels: [
    { id: 'PU-21843-CM', name: 'Don Lucho (demo)', port: 'Pucusana', suite: 'ed25519', licence: 'active', zone: 'PERU_SEA_DEMO' },
    { id: 'PA-10522-BM', name: 'Santa Rosa (demo)', port: 'Paita', suite: 'ml-dsa-65', licence: 'active', zone: 'PERU_SEA_DEMO' },
    { id: 'CH-30077-CM', name: 'Estrella (demo)', port: 'Chimbote', suite: 'ed25519', licence: 'suspended', zone: 'PERU_SEA_DEMO' },
  ],
  inspectors: [
    { id: 'INSP-PUC-01', name: 'Landing inspector, Pucusana (demo)', suite: 'ed25519' },
    { id: 'INSP-PAI-02', name: 'Landing inspector, Paita (demo)', suite: 'ml-dsa-65' },
  ],
  exporters: [
    { id: 'EXP-DEMO-01', name: 'Exportadora Demo SAC', suite: 'ed25519' },
  ],
};

export const ZONES = { PERU_SEA_DEMO };

let cache;
/** Builds the registry with deterministic demo keys (same keys on every machine). */
export function buildRegistry() {
  if (cache) return cache;
  const vessels = {};
  for (const v of SPEC.vessels) {
    const key = demoKey(v.suite, 'vessel/' + v.id);
    vessels[v.id] = { ...v, publicKey: key.publicKey, _demoKey: key };
  }
  const inspectors = {};
  for (const i of SPEC.inspectors) {
    const key = demoKey(i.suite, 'inspector/' + i.id);
    inspectors[i.id] = { ...i, publicKey: key.publicKey, _demoKey: key };
  }
  const exporters = {};
  for (const e of SPEC.exporters) {
    const key = demoKey(e.suite, 'exporter/' + e.id);
    exporters[e.id] = { ...e, publicKey: key.publicKey, _demoKey: key };
  }
  cache = { vessels, inspectors, exporters };
  return cache;
}

/** Ray-casting point-in-polygon on [lat, lon] pairs. */
export function pointInPolygon(lat, lon, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i];
    const [yj, xj] = poly[j];
    const crosses = (yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}
