// The catch bundle: one record as it moves from the boat to the export certificate.
//
//   record        what the fisher declares at sea      -> signed by the vessel's device key
//   landing       what the inspector sees at the dock  -> co-signed by the inspector
//   certificate   what the exporter claims (EU CATCH)  -> signed by the exporter
//   anchor        SHA-256 fingerprint of all of the above, written to a public ledger
//
// Only the 32-byte fingerprint goes on-chain. No names or personal data do.

import { canonicalBytes, toHex } from './encoding.js';
import { signBytes, sha256 } from './crypto.js';

export const FORMAT = 'provable-catch/2';

export const SPECIES = {
  GIS: 'Jumbo flying squid (Dosidicus gigas)',
  DOL: 'Common dolphinfish / perico (Coryphaena hippurus)',
  BEP: 'Eastern Pacific bonito (Sarda chiliensis)',
  VET: 'Peruvian anchoveta (Engraulis ringens)',
};

export function newRecordId() {
  const r = crypto.getRandomValues(new Uint8Array(6));
  return 'REC-' + toHex(r).toUpperCase();
}

/** Builds the fisher's record. Field names follow GDST key data elements in spirit. */
export function makeRecord(f) {
  return {
    recordId: f.recordId ?? newRecordId(),
    eventType: 'fishing',
    vesselId: f.vesselId,
    species: { asfis: f.species, name: SPECIES[f.species] ?? f.species },
    declaredWeightKg: Number(f.weightKg),
    gear: f.gear,
    catchTime: f.catchTime,
    position: f.position ? { lat: Number(f.position.lat), lon: Number(f.position.lon), source: f.position.source ?? 'device-gps' } : null,
    faoArea: '87',
  };
}

export const fisherMessage = (b) => canonicalBytes({ format: FORMAT, record: b.record });
export const inspectorMessage = (b) =>
  canonicalBytes({ format: FORMAT, record: b.record, fisherSig: b.fisherSig, landing: b.landing });
export const exporterMessage = (b) => canonicalBytes({
  format: FORMAT, record: b.record, fisherSig: b.fisherSig, landing: b.landing,
  inspectorSig: b.inspectorSig, certificate: b.certificate,
});
/** Everything except the anchor itself. */
export const anchoredContent = (b) => ({
  format: FORMAT, record: b.record, fisherSig: b.fisherSig, landing: b.landing,
  inspectorSig: b.inspectorSig, certificate: b.certificate, exporterSig: b.exporterSig,
});

export function fingerprint(b) {
  return toHex(sha256(canonicalBytes(anchoredContent(b))));
}

export function fisherSign(record, vesselKey) {
  const b = { format: FORMAT, record };
  b.fisherSig = signBytes('fisher', vesselKey, fisherMessage(b));
  return b;
}

export function inspectorCosign(bundle, landing, inspectorKey) {
  const b = { ...bundle, landing: { ...landing, landedWeightKg: Number(landing.landedWeightKg) } };
  b.inspectorSig = signBytes('inspector', inspectorKey, inspectorMessage(b));
  return b;
}

export function attachCertificate(bundle, cert, exporterKey) {
  const b = {
    ...bundle,
    certificate: {
      scheme: 'EU CATCH (simulated)',
      destination: cert.destination,
      exportWeightKg: Number(cert.exportWeightKg),
      exporterId: cert.exporterId,
    },
  };
  b.exporterSig = signBytes('exporter', exporterKey, exporterMessage(b));
  return b;
}
