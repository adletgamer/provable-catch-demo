// End-to-end check against the real Stellar testnet:
// sign -> co-sign -> certify -> anchor -> look up -> verify (all five points green),
// then tamper and confirm the on-chain check catches it.
// Also checks that Horizon and Friendbot allow calls from a web page (CORS),
// which the browser demo depends on.
//
//   node scripts/e2e-testnet.mjs
//
// Reads .env.local if it exists (see .env.example); shell variables take precedence.

import { buildRegistry } from '../src/core/registry.js';
import { makeRecord, fisherSign, inspectorCosign, attachCertificate, fingerprint } from '../src/core/bundle.js';
import { verifyBundle } from '../src/core/verify.js';
import { Keypair } from '@stellar/stellar-sdk';
import { fileURLToPath } from 'node:url';

try {
  process.loadEnvFile(fileURLToPath(new URL('../.env.local', import.meta.url)));
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
// Imported after the env file is loaded: stellar.js reads the variables when it is evaluated.
const { anchorFingerprint, lookupAnchor, explorerTxUrl, HORIZON_URL, FRIENDBOT_URL } =
  await import('../src/core/stellar.js');

const ORIGIN = process.env.DEMO_ORIGIN || 'https://provable-catch-demo.vercel.app';
const LIVE_URL = process.env.LIVE_URL; // the address the talk's QR opens
let failed = false;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failed = true; };

async function cors(url) {
  const r = await fetch(url, { headers: { Origin: ORIGIN } });
  return { status: r.status, allow: r.headers.get('access-control-allow-origin') };
}

const reg = buildRegistry();
for (const [vesselId, inspectorId, port] of [['PU-21843-CM', 'INSP-PUC-01', 'Pucusana'], ['PA-10522-BM', 'INSP-PAI-02', 'Paita']]) {
  const now = Date.now();
  let b = fisherSign(makeRecord({
    vesselId, species: 'GIS', weightKg: 120, gear: 'jig (potera)',
    catchTime: new Date(now - 4 * 3600e3).toISOString(), position: { lat: -12.62, lon: -77.05 },
  }), reg.vessels[vesselId]._demoKey);
  b = inspectorCosign(b, { inspectorId, port, landedWeightKg: 117.6, landingTime: new Date(now).toISOString() }, reg.inspectors[inspectorId]._demoKey);
  b = attachCertificate(b, { destination: 'EU (Spain)', exportWeightKg: 111, exporterId: 'EXP-DEMO-01' }, reg.exporters['EXP-DEMO-01']._demoKey);

  const kp = Keypair.random();
  const t0 = Date.now();
  b.anchor = await anchorFingerprint(fingerprint(b), kp);
  console.log(`\n${vesselId} (${b.fisherSig.suite}) anchored in ${Date.now() - t0} ms: ${explorerTxUrl(b.anchor.txHash)}`);

  let lookup;
  for (let i = 0; i < 5; i++) { // Horizon can take a moment to index
    lookup = await lookupAnchor(b.anchor.txHash);
    if (lookup.found) break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  check(lookup.found && lookup.memoHex === b.anchor.fingerprint, 'on-chain MEMO_HASH matches the bundle fingerprint');
  const r = verifyBundle(b, reg, lookup);
  check(r.verdict === 'verified', `verifier says ${r.verdict}: ${r.points.map((p) => p.id + p.status[0]).join(' ')}`);

  const tampered = { ...b, certificate: { ...b.certificate, exportWeightKg: 222 } };
  const r2 = verifyBundle(tampered, reg, lookup);
  check(r2.points[4].status === 'fail', 'tampered certificate is caught at point 5');

  if (vesselId === 'PU-21843-CM') {
    const h = await cors(`${HORIZON_URL}/transactions/${b.anchor.txHash}`);
    check(h.allow === '*' || h.allow === ORIGIN, `Horizon CORS for web pages: ${h.allow}`);
    const f = await cors(`${FRIENDBOT_URL}?addr=${Keypair.random().publicKey()}`);
    check(f.allow === '*' || f.allow === ORIGIN, `Friendbot CORS for web pages: ${f.allow} (HTTP ${f.status})`);
  }
}
// The talk's QR points at the live site: a stranger must be able to open it
// without a Vercel login, with the app's script and its security headers.
if (LIVE_URL) {
  const r = await fetch(LIVE_URL, { redirect: 'manual' });
  const html = r.status === 200 ? await r.text() : '';
  check(r.status === 200, `live site opens without login (HTTP ${r.status}${r.headers.get('location') ? ' -> ' + r.headers.get('location') : ''})`);
  check(html.includes('<title>Provable Catch'), 'live site serves the demo page');
  const script = html.match(/<script[^>]+src="([^"]+\.js)"/)?.[1];
  const js = script ? await fetch(new URL(script, LIVE_URL)) : null;
  check(js?.status === 200, `live site serves its app script (${script ?? 'none found'})`);
  check(/connect-src[^;]*horizon-testnet\.stellar\.org/.test(r.headers.get('content-security-policy') ?? ''), 'live site sends its Content-Security-Policy');
}
if (failed) { console.error('\nE2E FAILED'); process.exit(1); }
console.log('\nE2E OK: real anchors on Stellar testnet verified end to end.');
