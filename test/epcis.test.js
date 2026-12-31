import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { buildRegistry } from '../src/core/registry.js';
import { makeRecord, fisherSign, inspectorCosign, attachCertificate } from '../src/core/bundle.js';
import { verifyBundle } from '../src/core/verify.js';
import { toEpcis, fromEpcis, isEpcis } from '../src/core/epcis.js';

const schema = JSON.parse(readFileSync(new URL('./fixtures/epcis/EPCISDocument.schema.json', import.meta.url)));
const ajv = addFormats(new Ajv({ strict: false, allErrors: true }));
const validate = ajv.compile(schema);
const errors = (doc) => (validate(doc) ? [] : validate.errors.map((e) => `${e.instancePath} ${e.message}`));

const reg = buildRegistry();
const catchTime = new Date(Date.now() - 6 * 3600e3).toISOString();
const landingTime = new Date(Date.now() - 3600e3).toISOString();

function catches(vesselId = 'PU-21843-CM') {
  const declared = fisherSign(makeRecord({
    vesselId, species: 'GIS', weightKg: 120, gear: 'jig', catchTime, position: { lat: -12.62, lon: -77.05 },
  }), reg.vessels[vesselId]._demoKey);
  const landed = inspectorCosign(declared, { inspectorId: 'INSP-PUC-01', port: 'Pucusana', landedWeightKg: 117.6, landingTime },
    reg.inspectors['INSP-PUC-01']._demoKey);
  const certified = attachCertificate(landed, { destination: 'EU (Spain)', exportWeightKg: 111, exporterId: 'EXP-DEMO-01' },
    reg.exporters['EXP-DEMO-01']._demoKey);
  return { declared, landed, certified };
}

describe('EPCIS 2.0 export', () => {
  it('is valid against the GS1 schema at every stage, with both signature suites', () => {
    for (const vessel of ['PU-21843-CM', 'PA-10522-BM']) {
      for (const bundle of Object.values(catches(vessel))) expect(errors(toEpcis(bundle))).toEqual([]);
    }
  });

  it('is checked by a schema that does reject broken documents', () => {
    const noAction = toEpcis(catches().certified);
    delete noAction.epcisBody.eventList[0].action;
    expect(errors(noAction)).not.toEqual([]);
    const badUnit = toEpcis(catches().certified);
    badUnit.epcisBody.eventList[0].quantityList[0].uom = 'kilograms';
    expect(errors(badUnit)).not.toEqual([]);
  });

  it('gives a fishing event and a landing event with the weights in kilograms', () => {
    const doc = toEpcis(catches().certified);
    expect(isEpcis(doc)).toBe(true);
    expect(doc.epcisBody.eventList.map((e) => [e.bizStep, e.quantityList[0].quantity, e.quantityList[0].uom]))
      .toEqual([['commissioning', 120, 'KGM'], ['unloading', 117.6, 'KGM']]);
    expect(toEpcis(catches().declared).epcisBody.eventList).toHaveLength(1);
  });

  it('reads back to a record that still verifies', () => {
    const { certified } = catches();
    const back = fromEpcis(JSON.parse(JSON.stringify(toEpcis(certified))));
    expect(back).toEqual(certified);
    expect(verifyBundle(back, reg).points.filter((p) => p.status === 'fail')).toEqual([]);
  });

  it('refuses a file whose events were edited, or that has no signed record', () => {
    const doc = toEpcis(catches().certified);
    doc.epcisBody.eventList[0].quantityList[0].quantity = 420;
    expect(() => fromEpcis(doc)).toThrow(/do not match/);
    delete doc['pc:signedBundle'];
    expect(() => fromEpcis(doc)).toThrow(/no signed/);
  });
});
