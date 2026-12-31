# EPCIS 2.0 export

In the check screen, open **The signed data (JSON)** and press **Download as EPCIS 2.0**. The file is a [GS1 EPCIS 2.0](https://www.gs1.org/standards/epcis) document in JSON-LD, the event format supply-chain systems use to exchange traceability data. The tests validate it against the GS1 JSON Schema.

**It is not GDST-conformant.** [GDST](https://thegdst.org), the seafood traceability standard, builds on EPCIS and requires its own fields, identifiers and vocabulary. This export is a first step towards it.

## What is inside

| In the catch bundle | In the EPCIS file |
|---|---|
| Catch at sea | `ObjectEvent`, `action: ADD`, `bizStep: commissioning` |
| Catch time, weight | `eventTime`, `quantityList` in `KGM` |
| Position | `readPoint` as a `geo:` URI |
| Vessel, species, gear, FAO area | `ilmd`, with `pc:` terms |
| Landing | `ObjectEvent`, `action: OBSERVE`, `bizStep: unloading` |
| Export certificate | `pc:exportCertificate` on the landing event (it has no time of its own) |
| Signatures | `pc:signature` on each event |
| The whole signed bundle | `pc:signedBundle` |

The signatures cover the bundle, not the EPCIS events. When you load an EPCIS file back into the checker, it rebuilds the events from `pc:signedBundle` and refuses the file if they differ, then checks the signatures as usual. Another system that reads only the events is **not** verifying anything.

The file holds the full record, including position. Share it as carefully as the record itself.

## Terms (`pc:`)

`pc:` stands for the address of this page. `vesselId`, `speciesAsfis` (FAO ASFIS code), `speciesName`, `gear`, `faoArea`, `signature` (`signer`, `suite`, `keyId`, `value`), `exportCertificate` (`scheme`, `destination`, `exportWeightKg`, `exporterId`), `signedBundle` (the bundle as canonical JSON text). Lots are `pc:lot-<record id>` and ports `pc:port-<name>`.

## Towards GDST: draft field map

A working draft to check against the [GDST 1.2 Core Normative Standards](https://thegdst.org/wp-content/uploads/2025/02/GDST-1.2-Core-Normative-Standards.pdf). It was compiled from search summaries of GDST material, not from reading the standard, so it does not say which fields are required or what their exact names are.

| GDST concept | Here today | Gap |
|---|---|---|
| Species | ASFIS code and name | Code exists; GDST identifiers for product and lot are missing |
| Catch area (FAO) | `faoArea` 87 and a position | Mostly covered |
| Fishing gear type | Free text such as `potera` | Needs the FAO ISSCFG code |
| Vessel identity and flag | National plate | Flag, registry and IMO or unique vessel number where one exists |
| Fishing authorization | Licence status in the demo register | Not exported |
| Landing location | Port name | A global location identifier |
| Trip dates | Catch time only | Start and end of the trip |
| Product owner, information provider | None | Needed for every event |
