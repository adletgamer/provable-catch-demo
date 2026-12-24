// The verifier: checks a catch bundle against the five points where a fishing
// record can be falsified, from the boat's identity to the export certificate.

import { verifyBytes, keyId } from './crypto.js';
import { fisherMessage, inspectorMessage, exporterMessage, fingerprint } from './bundle.js';
import { ZONES, pointInPolygon } from './registry.js';
import { t } from '../i18n/index.js';

export const POINTS = ['vessel', 'position', 'logbook', 'landing', 'certificate'].map((key, i) => ({
  id: i + 1,
  key,
  get title() { return t(`p${i + 1}.title`); },
  get threat() { return t(`p${i + 1}.threat`); },
}));

const PASS = 'pass', FAIL = 'fail', WARN = 'warn';
const WEIGHT_TOLERANCE = 0.10; // ±10% between declared at sea and weighed at landing
const MAX_TRIP_HOURS = 72;
const CLOCK_SKEW_MS = 10 * 60 * 1000;

// Own properties only: an id such as "constructor" must not resolve to anything.
const entry = (table, id) => (Object.hasOwn(table, id) ? table[id] : null);

function result(point) {
  const meta = POINTS.find((p) => p.key === point);
  return { ...meta, status: PASS, findings: [] };
}
function add(r, status, text) {
  r.findings.push({ status, text });
  if (status === FAIL || (status === WARN && r.status === PASS)) r.status = status;
}

/**
 * Verifies everything that can be checked without a network.
 * `anchorLookup` (optional) is the result of looking up the anchor on-chain.
 */
export function verifyBundle(bundle, registry, anchorLookup, now = Date.now()) {
  const rec = bundle?.record ?? {};
  const out = Object.fromEntries(POINTS.map((p) => [p.key, result(p.key)]));

  // 1. Vessel identity
  const vessel = entry(registry.vessels, rec.vesselId);
  const v = out.vessel;
  if (!vessel) {
    add(v, FAIL, t('v.vesselUnknown', { id: rec.vesselId }));
  } else {
    add(v, PASS, t('v.vesselRegistered', vessel));
    if (vessel.licence !== 'active') add(v, FAIL, t('v.licenceBad', { status: vessel.licence }));
    const sig = bundle.fisherSig;
    if (!sig) add(v, FAIL, t('v.noDeviceSig'));
    else {
      if (sig.keyId !== keyId(vessel.publicKey)) {
        add(v, FAIL, t('v.wrongKey', { key: sig.keyId, expected: keyId(vessel.publicKey) }));
      } else add(v, PASS, t('v.rightKey', { key: sig.keyId }));
      if (sig.suite !== vessel.suite) add(v, FAIL, t('v.downgrade', { got: sig.suite, want: vessel.suite }));
    }
  }

  // 3. Logbook (checked before position, which depends on it)
  const l = out.logbook;
  let logbookOk = false;
  if (!vessel) add(l, FAIL, t('v.noKey'));
  else if (!bundle.fisherSig) add(l, FAIL, t('v.noBoatSig'));
  else if (bundle.fisherSig.suite !== vessel.suite || bundle.fisherSig.keyId !== keyId(vessel.publicKey)) {
    add(l, FAIL, t('v.notVesselKey'));
  } else if (!verifyBytes('fisher', bundle.fisherSig, vessel.publicKey, fisherMessage(bundle))) {
    add(l, FAIL, t('v.logbookChanged'));
  } else {
    logbookOk = true;
    add(l, PASS, t('v.logbookOk', { suite: bundle.fisherSig.suite, species: rec.species?.asfis, kg: rec.declaredWeightKg, time: rec.catchTime }));
  }
  const catchMs = Date.parse(rec.catchTime);
  if (Number.isNaN(catchMs)) add(l, FAIL, t('v.catchTimeBad'));
  else if (catchMs > now + CLOCK_SKEW_MS) add(l, FAIL, t('v.catchTimeFuture'));
  if (!(rec.declaredWeightKg > 0)) add(l, FAIL, t('v.weightBad'));

  // 2. Position
  const p = out.position;
  if (!Number.isFinite(rec.position?.lat) || !Number.isFinite(rec.position?.lon)) {
    add(p, FAIL, t('v.noPosition'));
  } else {
    const zone = ZONES[vessel?.zone ?? 'PERU_SEA_DEMO'];
    const { lat, lon } = rec.position;
    const pos = `${Number(lat).toFixed(4)}, ${Number(lon).toFixed(4)}`;
    if (pointInPolygon(lat, lon, zone)) add(p, PASS, t('v.positionIn', { pos }));
    else add(p, FAIL, t('v.positionOut', { pos }));
    if (!logbookOk) add(p, WARN, t('v.positionUnproven'));
  }

  // 4. Landing / transshipment
  const d = out.landing;
  const landing = bundle.landing;
  const insp = landing ? entry(registry.inspectors, landing.inspectorId) : null;
  if (!landing || !bundle.inspectorSig) add(d, FAIL, t('v.noCosign'));
  else if (!insp) add(d, FAIL, t('v.inspectorUnknown', { id: landing.inspectorId }));
  else {
    const s = bundle.inspectorSig;
    if (s.keyId !== keyId(insp.publicKey) || s.suite !== insp.suite) add(d, FAIL, t('v.inspectorWrongKey'));
    else if (!verifyBytes('inspector', s, insp.publicKey, inspectorMessage(bundle))) {
      add(d, FAIL, t('v.cosignChanged'));
    } else add(d, PASS, t('v.cosigned', { id: insp.id, port: landing.port, suite: s.suite }));

    const declared = rec.declaredWeightKg, landed = landing.landedWeightKg;
    if (declared > 0 && landed > 0) {
      const diff = (landed - declared) / declared;
      const pct = `${diff >= 0 ? '+' : ''}${(diff * 100).toFixed(0)}%`;
      if (Math.abs(diff) > WEIGHT_TOLERANCE) {
        add(d, FAIL, t('v.weightMismatch', { declared, landed, pct }));
      } else add(d, PASS, t('v.weightOk', { declared, landed, pct, tol: WEIGHT_TOLERANCE * 100 }));
    }
    const landMs = Date.parse(landing.landingTime);
    if (!Number.isNaN(landMs) && !Number.isNaN(catchMs)) {
      if (landMs < catchMs) add(d, FAIL, t('v.landingBeforeCatch'));
      else if (landMs - catchMs > MAX_TRIP_HOURS * 3600e3) add(d, WARN, t('v.tripLong', { hours: MAX_TRIP_HOURS }));
    }
  }

  // 5. Export certificate + public anchor
  const c = out.certificate;
  const cert = bundle.certificate;
  if (!cert) add(c, WARN, t('v.noCert'));
  else {
    const exporter = entry(registry.exporters, cert.exporterId);
    const s = bundle.exporterSig;
    if (!exporter) add(c, FAIL, t('v.exporterUnknown', { id: cert.exporterId }));
    else if (!s || s.keyId !== keyId(exporter.publicKey) || s.suite !== exporter.suite) add(c, FAIL, t('v.certUnsigned'));
    else if (!verifyBytes('exporter', s, exporter.publicKey, exporterMessage(bundle))) add(c, FAIL, t('v.certChanged'));
    else add(c, PASS, t('v.certSigned', { id: exporter.id, suite: s.suite }));

    if (landing && cert.exportWeightKg > landing.landedWeightKg) {
      add(c, FAIL, t('v.certOver', { claimed: cert.exportWeightKg, landed: landing.landedWeightKg }));
    } else add(c, PASS, t('v.certOk', { kg: cert.exportWeightKg, destination: cert.destination }));
  }

  const anchor = bundle.anchor;
  if (!anchor?.txHash) add(c, WARN, t('v.notAnchored'));
  else {
    const fp = fingerprint(bundle);
    if (fp !== anchor.fingerprint) add(c, FAIL, t('v.fpChanged'));
    if (!anchorLookup) add(c, WARN, t('v.notChecked'));
    else if (anchorLookup.error) add(c, WARN, t('v.unreachable', { network: anchorLookup.network ?? 'Stellar', error: anchorLookup.error }));
    else if (!anchorLookup.found) add(c, FAIL, t('v.txMissing'));
    else if (anchorLookup.memoHex !== fp) add(c, FAIL, t('v.memoMismatch'));
    else add(c, PASS, t('v.onChain', { ledger: anchorLookup.ledger, time: anchorLookup.createdAt }));
  }

  const points = POINTS.map((pt) => out[pt.key]);
  const verdict = points.some((x) => x.status === FAIL) ? 'tampered' : points.some((x) => x.status === WARN) ? 'incomplete' : 'verified';
  return { verdict, points, fingerprint: fingerprint(bundle) };
}
