import { describe, it, expect } from 'vitest';
import { buildRegistry } from '../src/core/registry.js';
import { makeRecord, fisherSign, inspectorCosign, attachCertificate, fingerprint } from '../src/core/bundle.js';
import { verifyBundle } from '../src/core/verify.js';
import { encodeShare, decodeShare, shareLink, shareFromHash, QR_MAX_CHARS } from '../src/core/share.js';

const reg = buildRegistry();
function bundleFor(vesselId, inspectorId) {
  const exporter = Object.values(reg.exporters)[0];
  let b = fisherSign(makeRecord({
    recordId: 'REC-SHARE', vesselId, species: 'GIS', weightKg: 120, gear: 'jig (potera)',
    catchTime: '2026-12-24T06:30:00Z', position: { lat: -12.62, lon: -77.05 },
  }), reg.vessels[vesselId]._demoKey);
  b = inspectorCosign(b, { inspectorId, port: 'Pucusana', landedWeightKg: 118, landingTime: '2026-12-24T10:00:00Z' }, reg.inspectors[inspectorId]._demoKey);
  b = attachCertificate(b, { destination: 'EU (Spain)', exporterId: exporter.id, exportWeightKg: 110 }, exporter._demoKey);
  b.anchor = { network: 'stellar-testnet', txHash: 'f'.repeat(64), fingerprint: fingerprint(b), ledger: 1 };
  return b;
}
const here = { origin: 'https://provable-catch-demo.vercel.app', pathname: '/' };

describe('share links', () => {
  it('round-trips a bundle and it still verifies', async () => {
    const b = bundleFor('PU-21843-CM', 'INSP-PUC-01');
    const back = await decodeShare(await encodeShare(b));
    expect(back).toEqual(b);
    const lookup = { found: true, memoHex: b.anchor.fingerprint, ledger: 1, createdAt: 'x' };
    expect(verifyBundle(back, reg, lookup, Date.parse('2026-12-24T12:00:00Z')).verdict).toBe('verified');
  });

  it('keeps an Ed25519 catch short enough for a QR code', async () => {
    const link = await shareLink(bundleFor('PU-21843-CM', 'INSP-PUC-01'), here);
    expect(link.startsWith('https://provable-catch-demo.vercel.app/#check=v1.')).toBe(true);
    expect(link.length).toBeLessThan(QR_MAX_CHARS);
  });

  it('a post-quantum catch still shares as a link, just too long for a QR', async () => {
    const link = await shareLink(bundleFor('PA-10522-BM', 'INSP-PAI-02'), here);
    expect(link.length).toBeGreaterThan(QR_MAX_CHARS);
    expect(await decodeShare(shareFromHash(new URL(link).hash))).toMatchObject({ record: { vesselId: 'PA-10522-BM' } });
  });

  it('an edit made inside a shared link is caught by the checker', async () => {
    const b = bundleFor('PU-21843-CM', 'INSP-PUC-01');
    const edited = await decodeShare(await encodeShare({ ...b, record: { ...b.record, declaredWeightKg: 420 } }));
    const lookup = { found: true, memoHex: b.anchor.fingerprint, ledger: 1, createdAt: 'x' };
    expect(verifyBundle(edited, reg, lookup).verdict).toBe('tampered');
  });

  it('rejects malformed, foreign and oversized links', async () => {
    await expect(decodeShare('v2.abc')).rejects.toThrow();
    await expect(decodeShare('v1.not*base64')).rejects.toThrow();
    await expect(decodeShare('v1.AAAA')).rejects.toThrow();
    const bomb = await encodeShare({ pad: 'x'.repeat(400 * 1024) });
    await expect(decodeShare(bomb)).rejects.toThrow(/too large/);
    expect(shareFromHash('#demo')).toBeNull();
    expect(shareFromHash('#check=v1.abc')).toBe('v1.abc');
  });
});
