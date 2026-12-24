// "Tamper lab": attacks the presenter can run live on a verified bundle.
// Each one copies the bundle and changes it the way a real fraudster would.

import { randomKey, signBytes } from './crypto.js';
import { fisherMessage } from './bundle.js';
import { t } from '../i18n/index.js';

const clone = (b) => JSON.parse(JSON.stringify(b));

export const ATTACKS = [
  {
    id: 'edit-weight',
    get label() { return t('a.edit-weight'); },
    point: 3,
    run(b) { const x = clone(b); x.record.declaredWeightKg += 300; return x; },
  },
  {
    id: 'move-position',
    get label() { return t('a.move-position'); },
    point: 2,
    run(b) { const x = clone(b); x.record.position = { ...x.record.position, lat: -20.5, lon: -83.0 }; return x; },
  },
  {
    id: 'drop-position',
    get label() { return t('a.drop-position'); },
    point: 2,
    run(b) { const x = clone(b); x.record.position = null; return x; },
  },
  {
    id: 'forge-key',
    get label() { return t('a.forge-key'); },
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
    get label() { return t('a.clone-vessel'); },
    point: 1,
    run(b) { const x = clone(b); x.record.vesselId = 'XX-99999-ZZ'; return x; },
  },
  {
    id: 'mix-landing',
    get label() { return t('a.mix-landing'); },
    point: 4,
    run(b) { const x = clone(b); x.landing.landedWeightKg = Math.round(x.landing.landedWeightKg * 3); return x; },
  },
  {
    id: 'inflate-certificate',
    get label() { return t('a.inflate-certificate'); },
    point: 5,
    run(b) { const x = clone(b); x.certificate.exportWeightKg = Math.round(x.certificate.exportWeightKg * 2); return x; },
  },
];
