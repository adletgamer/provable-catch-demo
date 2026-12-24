// The verifier: checks a catch bundle against the five points where a fishing
// record can be falsified, from the boat's identity to the export certificate.

import { verifyBytes, keyId } from './crypto.js';
import { fisherMessage, inspectorMessage, fingerprint } from './bundle.js';
import { ZONES, pointInPolygon } from './registry.js';

export const POINTS = [
  { id: 1, key: 'vessel', title: 'Vessel identity', threat: 'A boat without a licence, or a cloned ID, passes its catch off as legal.' },
  { id: 2, key: 'position', title: 'Position', threat: 'The transponder is switched off, or the catch is declared in a zone where it was not made.' },
  { id: 3, key: 'logbook', title: 'Logbook', threat: 'Species, weight or time are edited after the trip.' },
  { id: 4, key: 'landing', title: 'Landing / transshipment', threat: 'Fish from another boat is mixed in at the dock, or the landed weight does not match.' },
  { id: 5, key: 'certificate', title: 'Export certificate', threat: 'The export certificate claims more fish than was landed, or is edited after issue.' },
];

const PASS = 'pass', FAIL = 'fail', WARN = 'warn';
const WEIGHT_TOLERANCE = 0.10; // ±10% between declared at sea and weighed at landing
const MAX_TRIP_HOURS = 72;
const CLOCK_SKEW_MS = 10 * 60 * 1000;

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
  const vessel = registry.vessels[rec.vesselId];
  const v = out.vessel;
  if (!vessel) {
    add(v, FAIL, `Vessel "${rec.vesselId}" is not in the licence register.`);
  } else {
    add(v, PASS, `${vessel.id} is registered in ${vessel.port}.`);
    if (vessel.licence !== 'active') add(v, FAIL, `Its licence is ${vessel.licence}.`);
    const sig = bundle.fisherSig;
    if (!sig) add(v, FAIL, 'The record carries no device signature.');
    else {
      if (sig.keyId !== keyId(vessel.publicKey)) {
        add(v, FAIL, `Signed with key ${sig.keyId}, which is not the device key registered for this vessel (${keyId(vessel.publicKey)}).`);
      } else add(v, PASS, `Signed by the vessel's registered device key ${sig.keyId}.`);
      if (sig.suite !== vessel.suite) add(v, FAIL, `Signature suite "${sig.suite}" does not match the registered suite "${vessel.suite}" (possible downgrade).`);
    }
  }

  // 3. Logbook (checked before position, which depends on it)
  const l = out.logbook;
  let logbookOk = false;
  if (!vessel) add(l, FAIL, 'Cannot check the signature: the vessel has no registered key.');
  else if (!bundle.fisherSig) add(l, FAIL, 'No signature from the boat.');
  else if (bundle.fisherSig.suite !== vessel.suite || bundle.fisherSig.keyId !== keyId(vessel.publicKey)) {
    add(l, FAIL, 'The record is not signed by this vessel\'s registered key.');
  } else if (!verifyBytes('fisher', bundle.fisherSig, vessel.publicKey, fisherMessage(bundle))) {
    add(l, FAIL, 'Signature does not match: the record was changed after the fisher signed it at sea.');
  } else {
    logbookOk = true;
    add(l, PASS, `Signature valid (${bundle.fisherSig.suite}): ${rec.species?.asfis} ${rec.declaredWeightKg} kg, caught ${rec.catchTime}.`);
  }
  const catchMs = Date.parse(rec.catchTime);
  if (Number.isNaN(catchMs)) add(l, FAIL, 'Catch time is missing or invalid.');
  else if (catchMs > now + CLOCK_SKEW_MS) add(l, FAIL, 'Catch time is in the future.');
  if (!(rec.declaredWeightKg > 0)) add(l, FAIL, 'Declared weight is missing or not positive.');

  // 2. Position
  const p = out.position;
  if (!rec.position) {
    add(p, FAIL, 'No position was signed at capture, like a transponder switched off.');
  } else {
    const zone = ZONES[vessel?.zone ?? 'PERU_SEA_DEMO'];
    const { lat, lon } = rec.position;
    if (pointInPolygon(lat, lon, zone)) add(p, PASS, `Position ${lat.toFixed(4)}, ${lon.toFixed(4)} is inside the vessel's authorised zone.`);
    else add(p, FAIL, `Position ${lat.toFixed(4)}, ${lon.toFixed(4)} is outside the vessel's authorised zone.`);
    if (!logbookOk) add(p, WARN, 'The position cannot be proven, because the logbook signature is broken.');
  }

  // 4. Landing / transshipment
  const d = out.landing;
  const landing = bundle.landing;
  const insp = landing ? registry.inspectors[landing.inspectorId] : null;
  if (!landing || !bundle.inspectorSig) add(d, FAIL, 'No landing co-signature from an inspector.');
  else if (!insp) add(d, FAIL, `Inspector "${landing.inspectorId}" is not registered.`);
  else {
    const s = bundle.inspectorSig;
    if (s.keyId !== keyId(insp.publicKey) || s.suite !== insp.suite) add(d, FAIL, 'Co-signed with a key that is not registered for this inspector.');
    else if (!verifyBytes('inspector', s, insp.publicKey, inspectorMessage(bundle))) {
      add(d, FAIL, 'Co-signature does not match: the record or the landing data changed after the inspector signed.');
    } else add(d, PASS, `Co-signed by ${insp.id} at ${landing.port} (${s.suite}).`);

    const declared = rec.declaredWeightKg, landed = landing.landedWeightKg;
    if (declared > 0 && landed > 0) {
      const diff = (landed - declared) / declared;
      const pct = `${diff >= 0 ? '+' : ''}${(diff * 100).toFixed(0)}%`;
      if (Math.abs(diff) > WEIGHT_TOLERANCE) {
        add(d, FAIL, `Declared ${declared} kg at sea but ${landed} kg landed (${pct}): fish may have been added or removed between sea and dock.`);
      } else add(d, PASS, `Landed ${landed} kg vs ${declared} kg declared (${pct}, within ±${WEIGHT_TOLERANCE * 100}%).`);
    }
    const landMs = Date.parse(landing.landingTime);
    if (!Number.isNaN(landMs) && !Number.isNaN(catchMs)) {
      if (landMs < catchMs) add(d, FAIL, 'Landing time is before catch time.');
      else if (landMs - catchMs > MAX_TRIP_HOURS * 3600e3) add(d, WARN, `More than ${MAX_TRIP_HOURS} h between catch and landing.`);
    }
  }

  // 5. Export certificate + public anchor
  const c = out.certificate;
  const cert = bundle.certificate;
  if (!cert) add(c, WARN, 'No export certificate attached yet.');
  else if (landing && cert.exportWeightKg > landing.landedWeightKg) {
    add(c, FAIL, `Certificate claims ${cert.exportWeightKg} kg for export but only ${landing.landedWeightKg} kg were landed.`);
  } else add(c, PASS, `Certificate for ${cert.exportWeightKg} kg to ${cert.destination}, covered by the landed weight.`);

  const anchor = bundle.anchor;
  if (!anchor?.txHash) add(c, WARN, 'Not anchored on a public ledger yet.');
  else {
    const fp = fingerprint(bundle);
    if (fp !== anchor.fingerprint) add(c, FAIL, 'The bundle was changed after it was anchored: its fingerprint no longer matches.');
    if (!anchorLookup) add(c, WARN, 'On-chain anchor not checked yet.');
    else if (anchorLookup.error) add(c, WARN, `Could not reach ${anchorLookup.network ?? 'the ledger'}: ${anchorLookup.error}`);
    else if (!anchorLookup.found) add(c, FAIL, 'The anchor transaction was not found on the ledger.');
    else if (anchorLookup.memoHex !== fp) add(c, FAIL, 'The fingerprint on the ledger does not match this bundle.');
    else add(c, PASS, `Fingerprint found on Stellar testnet, ledger ${anchorLookup.ledger}, ${anchorLookup.createdAt}.`);
  }

  const points = POINTS.map((pt) => out[pt.key]);
  const verdict = points.some((x) => x.status === FAIL) ? 'tampered' : points.some((x) => x.status === WARN) ? 'incomplete' : 'verified';
  return { verdict, points, fingerprint: fingerprint(bundle) };
}
