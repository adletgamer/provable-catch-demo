# Threat model: five points where a catch record can be falsified

| # | Point | Who can alter it | Typical attack | Control in this demo | What a real pilot still needs |
|---|---|---|---|---|---|
| 1 | Vessel identity | Boat owner, broker | Unlicensed or suspended boat uses a licensed boat's ID; cloned device | Record must be signed by the device key registered for that vessel; licence must be active; signature suite must match the register | Keys issued by the authority into secure hardware; revocation when a phone is lost |
| 2 | Position | Skipper | Transponder switched off; catch declared in a legal zone when it was made elsewhere | Position must be signed at capture and fall inside the authorised zone | Cross-check with VMS/AIS tracks (e.g. SISESAT, Global Fishing Watch); GPS spoofing remains possible |
| 3 | Logbook | Anyone with database access | Species, weight or time edited after the trip | Fisher's signature over the canonical record | Signing must happen on the device at capture, not later at a desk |
| 4 | Landing / transshipment | Dock staff, buyer | Fish from another boat mixed in; landed weight differs from declared | Registered inspector co-signs the record plus the weighed amount; ±10% tolerance | Calibrated scales; inspector key custody; rules for transshipment at sea |
| 5 | Export certificate | Exporter, processor | Certificate claims more than was landed; certificate edited after issue; same catch used twice | Signed by a registered exporter key; export weight must not exceed landed weight; SHA-256 fingerprint of the whole bundle anchored on a public ledger | Link to the official EU CATCH reference; a registry of consumed records to stop double use |

**What the ledger does and does not do.** A public ledger only proves that a record has not changed since it was anchored, and when it was anchored. It does not prove the record was true when it was entered. That is why the design signs at the point of capture and co-signs at landing: the ledger protects the evidence, the signatures make the evidence attributable.

**Privacy.** Only a 32-byte hash goes on-chain. Fisher names, vessel names and exact positions stay off-chain with the parties who hold the bundle.
