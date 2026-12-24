// "Tamper lab": attacks the presenter can run live on a verified bundle.
// Each one copies the bundle and changes it the way a real fraudster would.

import { randomKey, signBytes } from './crypto.js';
import { fisherMessage } from './bundle.js';

const clone = (b) => JSON.parse(JSON.stringify(b));

export const ATTACKS = [
  {
    id: 'edit-weight',
    label: 'Edit the logbook: +300 kg after signing',
    point: 3,
    run(b) { const x = clone(b); x.record.declaredWeightKg += 300; return x; },
  },
  {
    id: 'move-position',
    label: 'Move the catch to the high seas (outside the zone)',
    point: 2,
    run(b) { const x = clone(b); x.record.position = { ...x.record.position, lat: -20.5, lon: -83.0 }; return x; },
  },
  {
    id: 'drop-position',
    label: 'Switch the transponder off (remove the position)',
    point: 2,
    run(b) { const x = clone(b); x.record.position = null; return x; },
  },
  {
    id: 'forge-key',
    label: 'Forge: change the weight and re-sign with a stolen phone (unregistered key)',
    point: 1,
    run(b) {
      const x = clone(b);
      x.record.declaredWeightKg += 300;
      x.fisherSig = signBytes('fisher', randomKey(x.fisherSig?.suite ?? 'ed25519'), fisherMessage(x));
      return x;
    },
  },
  {
    id: 'clone-vessel',
    label: 'Claim the catch for an unlicensed boat',
    point: 1,
    run(b) { const x = clone(b); x.record.vesselId = 'XX-99999-ZZ'; return x; },
  },
  {
    id: 'mix-landing',
    label: 'Mix in fish at the dock: landed weight ×3',
    point: 4,
    run(b) { const x = clone(b); x.landing.landedWeightKg = Math.round(x.landing.landedWeightKg * 3); return x; },
  },
  {
    id: 'inflate-certificate',
    label: 'Inflate the export certificate: ×2 kg',
    point: 5,
    run(b) { const x = clone(b); x.certificate.exportWeightKg = Math.round(x.certificate.exportWeightKg * 2); return x; },
  },
];
