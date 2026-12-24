import { describe, it, expect } from 'vitest';
import { buildRegistry } from '../src/core/registry.js';
import { makeRecord, fisherSign, inspectorCosign, attachCertificate, fingerprint } from '../src/core/bundle.js';
import { verifyBundle } from '../src/core/verify.js';
import { ATTACKS } from '../src/core/tamper.js';
import { canonicalize } from '../src/core/encoding.js';
import { lookupAnchor } from '../src/core/stellar.js';

const reg = buildRegistry();
const NOW = Date.parse('2026-12-24T12:00:00Z');

function makeBundle(vesselId = 'PU-21843-CM', inspectorId = 'INSP-PUC-01', opts = {}) {
  const rec = makeRecord({
    recordId: 'REC-TEST', vesselId, species: 'GIS', weightKg: 120, gear: 'jig (potera)',
    catchTime: '2026-12-24T06:30:00Z', position: { lat: -12.62, lon: -77.05 }, ...opts.record,
  });
  let b = fisherSign(rec, reg.vessels[vesselId]._demoKey);
  b = inspectorCosign(b, { inspectorId, port: 'Pucusana', landedWeightKg: 118, landingTime: '2026-12-24T10:00:00Z', ...opts.landing }, reg.inspectors[inspectorId]._demoKey);
  b = attachCertificate(b, { destination: 'EU (Spain)', exportWeightKg: 110, exporterId: 'EXP-DEMO-01', ...opts.cert }, reg.exporters['EXP-DEMO-01']._demoKey);
  const fp = fingerprint(b);
  b.anchor = { network: 'stellar-testnet', txHash: 'f'.repeat(64), fingerprint: fp };
  return { b, lookup: { found: true, memoHex: fp, ledger: 123, createdAt: '2026-12-24T10:05:00Z' } };
}

const status = (r) => Object.fromEntries(r.points.map((p) => [p.id, p.status]));

describe('canonical JSON', () => {
  it('ignores key order', () => {
    expect(canonicalize({ b: 1, a: [2, { d: 3, c: 4 }] })).toBe(canonicalize({ a: [2, { c: 4, d: 3 }], b: 1 }));
  });
});

describe('honest bundles verify', () => {
  it('Ed25519 vessel', () => {
    const { b, lookup } = makeBundle();
    const r = verifyBundle(b, reg, lookup, NOW);
    expect(r.verdict).toBe('verified');
  });
  it('post-quantum ML-DSA-65 vessel and inspector', () => {
    const { b, lookup } = makeBundle('PA-10522-BM', 'INSP-PAI-02', { landing: { port: 'Paita' } });
    expect(b.fisherSig.suite).toBe('ml-dsa-65');
    expect(verifyBundle(b, reg, lookup, NOW).verdict).toBe('verified');
  });
  it('is incomplete, not tampered, when the anchor cannot be checked', () => {
    const { b } = makeBundle();
    const r = verifyBundle(b, reg, { error: 'offline' }, NOW);
    expect(r.verdict).toBe('incomplete');
    expect(status(r)[5]).toBe('warn');
  });
});

describe('every attack in the tamper lab is caught at its point', () => {
  for (const a of ATTACKS) {
    it(a.label, () => {
      const { b, lookup } = makeBundle();
      const r = verifyBundle(a.run(b), reg, lookup, NOW);
      expect(r.verdict).toBe('tampered');
      expect(status(r)[a.point]).toBe('fail');
    });
  }
});

describe('dishonest at creation (all signatures valid)', () => {
  it('suspended licence fails point 1 only', () => {
    const { b, lookup } = makeBundle('CH-30077-CM');
    const s = status(verifyBundle(b, reg, lookup, NOW));
    expect(s).toEqual({ 1: 'fail', 2: 'pass', 3: 'pass', 4: 'pass', 5: 'pass' });
  });
  it('signed position outside the zone fails point 2 only', () => {
    const { b, lookup } = makeBundle(undefined, undefined, { record: { position: { lat: -25, lon: -80 } } });
    expect(status(verifyBundle(b, reg, lookup, NOW))).toEqual({ 1: 'pass', 2: 'fail', 3: 'pass', 4: 'pass', 5: 'pass' });
  });
  it('landed weight far above declared fails point 4 only', () => {
    const { b, lookup } = makeBundle(undefined, undefined, { landing: { landedWeightKg: 400 } });
    expect(status(verifyBundle(b, reg, lookup, NOW))).toEqual({ 1: 'pass', 2: 'pass', 3: 'pass', 4: 'fail', 5: 'pass' });
  });
  it('certificate above landed weight fails point 5 only', () => {
    const { b, lookup } = makeBundle(undefined, undefined, { cert: { exportWeightKg: 500 } });
    expect(status(verifyBundle(b, reg, lookup, NOW))).toEqual({ 1: 'pass', 2: 'pass', 3: 'pass', 4: 'pass', 5: 'fail' });
  });
  it('a fingerprint on-chain that differs fails point 5', () => {
    const { b, lookup } = makeBundle();
    expect(status(verifyBundle(b, reg, { ...lookup, memoHex: '0'.repeat(64) }, NOW))[5]).toBe('fail');
  });
  it('a certificate edited and re-anchored is still caught (exporter signature)', () => {
    const { b, lookup } = makeBundle();
    b.certificate.destination = 'Elsewhere';
    const fp = fingerprint(b);
    b.anchor.fingerprint = fp;
    const r = verifyBundle(b, reg, { ...lookup, memoHex: fp }, NOW);
    expect(status(r)).toEqual({ 1: 'pass', 2: 'pass', 3: 'pass', 4: 'pass', 5: 'fail' });
  });
  it('ids that collide with object prototype names are rejected, not crashed on', () => {
    const { b, lookup } = makeBundle();
    b.record.vesselId = 'constructor';
    b.landing.inspectorId = '__proto__';
    b.certificate.exporterId = 'toString';
    expect(verifyBundle(b, reg, lookup, NOW).verdict).toBe('tampered');
  });
  it('a suite downgrade is caught', () => {
    const { b, lookup } = makeBundle('PA-10522-BM', 'INSP-PAI-02');
    b.fisherSig = { ...b.fisherSig, suite: 'ed25519' };
    expect(status(verifyBundle(b, reg, lookup, NOW))[1]).toBe('fail');
  });
});

describe('Horizon lookup parsing', () => {
  it('decodes a hash memo', async () => {
    const memo = Buffer.from('ab'.repeat(32), 'hex').toString('base64');
    const fake = async () => ({ ok: true, status: 200, json: async () => ({ successful: true, memo_type: 'hash', memo, ledger: 7, created_at: 'x' }) });
    const r = await lookupAnchor('a'.repeat(64), fake);
    expect(r).toMatchObject({ found: true, memoHex: 'ab'.repeat(32), ledger: 7 });
  });
  it('reports 404 as not found and network errors as error', async () => {
    expect((await lookupAnchor('x', async () => ({ ok: false, status: 404 }))).found).toBe(false);
    expect((await lookupAnchor('x', async () => { throw new Error('offline'); })).error).toBe('offline');
  });
});
