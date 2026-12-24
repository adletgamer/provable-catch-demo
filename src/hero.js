// The home page example: one signed catch that visitors can try to alter.
// The signature check is real; only the "ordinary database" side is illustrative.

import { buildRegistry } from './core/registry.js';
import { makeRecord, fisherSign, fisherMessage } from './core/bundle.js';
import { verifyBytes } from './core/crypto.js';
import { t } from './i18n/index.js';

const HONEST_KG = 120;
const FAKE_KG = 420;

export function initHero(doc) {
  const slip = doc.querySelector('#hero-slip');
  const button = doc.querySelector('#hero-tamper');
  const vessel = buildRegistry().vessels['PU-21843-CM'];
  const signed = fisherSign(makeRecord({
    recordId: 'REC-HOME', vesselId: vessel.id, species: 'GIS', weightKg: HONEST_KG, gear: 'jig (potera)',
    catchTime: '2027-04-07T09:30:00.000Z', position: { lat: -12.62, lon: -77.05 },
  }), vessel._demoKey);

  let cheated = false;
  function render() {
    const kg = cheated ? FAKE_KG : HONEST_KG;
    const current = { ...signed, record: { ...signed.record, declaredWeightKg: kg } };
    const ok = verifyBytes('fisher', signed.fisherSig, vessel.publicKey, fisherMessage(current));
    slip.classList.toggle('broken', !ok);
    button.setAttribute('aria-pressed', String(cheated));
    button.textContent = cheated ? t('hero.undo') : t('hero.cheat', { kg: FAKE_KG });
    doc.querySelector('#hero-weight').textContent = kg;
    doc.querySelector('#hero-plain').textContent = t(cheated ? 'hero.plainAfter' : 'hero.plainBefore', { kg });
    doc.querySelector('#hero-proof').textContent = t(ok ? 'hero.proofOk' : 'hero.proofBroken');
  }
  button.addEventListener('click', () => { cheated = !cheated; render(); });
  render();
}
