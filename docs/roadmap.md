# Roadmap: realistic steps to the talk (Jan to Apr 2027)

One student builds this alongside classes, and reaching fishers and authorities takes time. So each step is small, and the goal before April is honest feedback, not a signed pilot.

| Phase | When | Goal | Done when |
|---|---|---|---|
| 0. Demo | Dec 2026 | Sign, co-sign, anchor on Stellar testnet, five-point verifier, Tamper lab, live site, Share for checking, English, Spanish and Portuguese | ✅ Done |
| 1. Review | Jan 2027 | Ask one person with security or fisheries experience, for example a university professor, to review the [threat model](threat-model.md), then fix what they find | One written review, and the fixes merged |
| 2. Fit real data | Feb 2027 | Map the record fields to the GDST key data elements in a short table in `docs/`, keeping any code change small. A [first draft](epcis.md#towards-gdst-draft-field-map) exists, still unchecked against the standard | The table is published and all tests still pass |
| 3. Listen | Feb to Mar 2027 | Write to a few organizations that already work on fishing traceability in Peru, such as an artisanal fishers' association, WWF-Peru or the SITRAPESCA team, and ask whether the five points match what they see | At least one conversation, with notes in an issue |
| 4. Talk ready | Apr 2027 | Rehearse the 5-minute talk with the live demo and the offline backup; slides with the QR codes | The talk runs in 5 minutes, with and without internet |

**After the conference:** if an organization wants to try it, write a small pilot proposal together with them.

**Later, only if a partner asks for it:** an offline app for use at sea, device keys in secure hardware, many records in one Merkle root, the key register in a Soroban contract, mainnet, and real trips. Stellar's Protocol 30 already lets a Soroban contract verify ML-DSA-65 signatures ([CAP-87](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0087.md)), so that step would not need new cryptography.

**Out of scope:** payments or tokens, and any personal data on-chain.
