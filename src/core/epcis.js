// Export a catch as a GS1 EPCIS 2.0 document, the event format that supply-chain
// systems exchange and that the GDST seafood standard builds on. This is plain
// EPCIS: it is NOT a GDST-conformant file. See docs/epcis.md.
//
// The signatures cover the catch bundle, not the EPCIS events. So the document
// carries the whole signed bundle, and reading it back rebuilds the events from
// that bundle: an event edited by hand no longer matches and is refused.

import { canonicalize } from './encoding.js';

export const PC_NS = 'https://github.com/adletgamer/provable-catch-demo/blob/main/docs/epcis.md#';
const EPCIS_CONTEXT = 'https://ref.gs1.org/standards/epcis/2.0.0/epcis-context.jsonld';

const part = (s) => encodeURIComponent(String(s));
const isTime = (s) => typeof s === 'string' && !Number.isNaN(Date.parse(s));

function baseEvent(time, bundle) {
  if (!isTime(time)) throw new Error('the catch has no valid time');
  return {
    type: 'ObjectEvent',
    eventTime: new Date(time).toISOString(),
    eventTimeZoneOffset: '+00:00',
  };
}

function lot(bundle, kg) {
  return [{ epcClass: `${PC_NS}lot-${part(bundle.record.recordId)}`, quantity: Number(kg), uom: 'KGM' }];
}

const signature = (signer, s) => ({ 'pc:signer': signer, 'pc:suite': s.suite, 'pc:keyId': s.keyId, 'pc:value': s.sig });

export function toEpcis(bundle, now = new Date()) {
  const r = bundle?.record;
  if (!r?.recordId) throw new Error('there is no catch record to export');

  const fishing = {
    ...baseEvent(r.catchTime, bundle),
    action: 'ADD',
    bizStep: 'commissioning',
    disposition: 'active',
    quantityList: lot(bundle, r.declaredWeightKg),
    ...(r.position && { readPoint: { id: `geo:${Number(r.position.lat)},${Number(r.position.lon)}` } }),
    ilmd: {
      'pc:vesselId': r.vesselId,
      'pc:speciesAsfis': r.species?.asfis,
      'pc:speciesName': r.species?.name,
      'pc:gear': r.gear,
      'pc:faoArea': r.faoArea,
    },
    ...(bundle.fisherSig && { 'pc:signature': signature(r.vesselId, bundle.fisherSig) }),
  };
  const events = [fishing];

  const l = bundle.landing;
  if (l) {
    const c = bundle.certificate;
    events.push({
      ...baseEvent(l.landingTime, bundle),
      action: 'OBSERVE',
      bizStep: 'unloading',
      quantityList: lot(bundle, l.landedWeightKg),
      readPoint: { id: `${PC_NS}port-${part(l.port)}` },
      ...(bundle.inspectorSig && { 'pc:signature': signature(l.inspectorId, bundle.inspectorSig) }),
      // The certificate has no time of its own, so it travels with the landing
      // instead of becoming an event with an invented time.
      ...(c && {
        'pc:exportCertificate': {
          'pc:scheme': c.scheme,
          'pc:destination': c.destination,
          'pc:exportWeightKg': c.exportWeightKg,
          'pc:exporterId': c.exporterId,
          ...(bundle.exporterSig && { 'pc:signature': signature(c.exporterId, bundle.exporterSig) }),
        },
      }),
    });
  }

  return {
    '@context': [EPCIS_CONTEXT, { pc: PC_NS }],
    type: 'EPCISDocument',
    schemaVersion: '2.0',
    creationDate: now.toISOString(),
    epcisBody: { eventList: events },
    'pc:signedBundle': canonicalize(bundle),
  };
}

export const isEpcis = (doc) => doc?.type === 'EPCISDocument';

/** EPCIS document -> signed bundle. Throws if the events were changed or there is no bundle. */
export function fromEpcis(doc) {
  const text = doc?.['pc:signedBundle'];
  const refuse = (code, message) => Object.assign(new Error(message), { code });
  if (typeof text !== 'string') throw refuse('epcisMissing', 'this EPCIS file has no signed Provable Catch record inside');
  const bundle = JSON.parse(text);
  const rebuilt = toEpcis(bundle, new Date(doc.creationDate));
  if (canonicalize(rebuilt) !== canonicalize(doc)) {
    throw refuse('epcisMismatch', 'the EPCIS events do not match the signed record inside the file');
  }
  return bundle;
}
