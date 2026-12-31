// @vitest-environment happy-dom
// Smoke test of the whole UI flow, with the Stellar network calls stubbed out.
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const anchors = new Map();
vi.mock('../src/core/stellar.js', () => ({
  explorerTxUrl: (h) => `https://stellar.expert/explorer/testnet/tx/${h}`,
  anchorFingerprint: async (fp) => { const txHash = 'ab'.repeat(32); anchors.set(txHash, fp); return { network: 'stellar-testnet', txHash, ledger: 42, fingerprint: fp }; },
  lookupAnchor: async (h) => (anchors.has(h) ? { found: true, memoHex: anchors.get(h), ledger: 42, createdAt: 'now' } : { found: false }),
}));
vi.mock('qrcode', () => ({ default: { toDataURL: async () => 'data:image/png;base64,' } }));

const flush = () => new Promise((r) => setTimeout(r, 50));
const $ = (s) => document.querySelector(s);

beforeAll(async () => {
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.split('<body>')[1].split('<script')[0];
  window.alert = (m) => { throw new Error('alert: ' + m); };
  await import('../src/main.js');
});

describe('UI flow', () => {
  it('the home page example breaks the real signature when the weight is changed', () => {
    expect($('#hero-proof').textContent).toContain('matches');
    $('#hero-tamper').click();
    expect($('#hero-weight').textContent).toBe('420');
    expect($('#hero-slip').classList.contains('broken')).toBe(true);
    $('#hero-tamper').click();
    expect($('#hero-slip').classList.contains('broken')).toBe(false);
  });
  it('quick demo signs, co-signs and certifies', async () => {
    $('#quick-demo').click();
    await flush();
    expect($('#capture-out').textContent).toContain('Signed at capture');
    expect($('#landing-out').textContent).toContain('Co-signed');
    expect($('#anchor-btn').disabled).toBe(false);
  });
  it('anchors and verifies all five points', async () => {
    $('#anchor-btn').click();
    await flush();
    expect($('#anchor-out').textContent).toContain('Anchored on Stellar testnet');
    document.querySelector('[data-tab="verify"]').click();
    $('#verify-btn').click();
    await flush();
    expect($('#verdict').textContent).toContain('VERIFIED');
    expect(document.querySelectorAll('.node.pass').length).toBe(5);
  });
  it('each tamper-lab attack turns its own point red, and reset restores green', async () => {
    const buttons = [...document.querySelectorAll('[data-attack]')];
    expect(buttons.length).toBe(7);
    for (const b of buttons) {
      b.click(); await flush();
      const point = b.querySelector('.pt').textContent;
      expect($('#verdict').textContent).toContain('TAMPERING');
      expect(document.querySelectorAll('.node')[Number(point) - 1].classList.contains('fail')).toBe(true);
    }
    $('#reset-btn').click(); await flush();
    expect($('#verdict').textContent).toContain('VERIFIED');
  });
  it('shares the checked catch as a link that opens straight into a passing check', async () => {
    $('#share-btn').click(); await flush();
    const link = $('#share-link').value;
    expect(link).toContain('#check=v1.');
    expect($('#share-out img')).not.toBeNull(); // Ed25519 catch fits in a QR
    $('#bundle-json').value = '';
    window.location.hash = new URL(link).hash;
    window.dispatchEvent(new Event('hashchange')); await flush(); await flush();
    expect($('#share-out').textContent).toContain('shared catch');
    expect($('#verdict').textContent).toContain('VERIFIED');
  });
  it('a link built from edited data opens as tampered', async () => {
    const b = JSON.parse($('#bundle-json').value);
    b.record.declaredWeightKg += 300;
    $('#bundle-json').value = JSON.stringify(b);
    $('#share-btn').click(); await flush();
    window.location.hash = new URL($('#share-link').value).hash;
    window.dispatchEvent(new Event('hashchange')); await flush(); await flush();
    expect($('#verdict').textContent).toContain('TAMPERING');
  });
  it('a broken link says so instead of crashing', async () => {
    window.location.hash = '#check=v1.%%%';
    window.dispatchEvent(new Event('hashchange')); await flush();
    expect($('#share-out .bad')).not.toBeNull();
    window.location.hash = '';
  });
  it('exports the catch as EPCIS 2.0, loads it back, and refuses an edited file', async () => {
    const blobs = [];
    const url = vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { blobs.push(b); return 'blob:test'; });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    $('#load-current').click();
    $('#epcis-btn').click();
    const doc = JSON.parse(await blobs[0].text());
    expect(doc.type).toBe('EPCISDocument');
    const load = async (data) => {
      const input = $('#file-in');
      Object.defineProperty(input, 'files', { value: [{ text: async () => JSON.stringify(data) }], configurable: true });
      input.dispatchEvent(new Event('change')); await flush(); await flush();
    };
    $('#bundle-json').value = '';
    await load(doc);
    expect(JSON.parse($('#bundle-json').value).record).toBeDefined();
    expect($('#verdict').textContent).not.toContain('TAMPERING');
    doc.epcisBody.eventList[0].quantityList[0].quantity = 420;
    const alerts = [];
    window.alert = (m) => alerts.push(m);
    await load(doc);
    expect(alerts.join()).toContain('do not match');
    url.mockRestore(); click.mockRestore();
  });
});
