# Roadmap: from demo to pilot (Jan to Apr 2027)

| Phase | When | Goal | Done when |
|---|---|---|---|
| 0. Demo | Dec 2026 | Sign, co-sign, anchor on Stellar testnet, five-point verifier, Tamper lab | ✅ This repo |
| 1. Public & live | Jan 2027 | Run a real testnet anchor end to end; publish the static site on Vercel so the talk's QR opens a working demo; have an expert review the threat model | A stranger can scan the QR, anchor and verify · 🚧 e2e test on real testnet and Vercel deploy added |
| 2. Field-ready capture | Feb 2027 | Offline-first PWA for the fisher's phone (queue records at sea, sync at port); device key in secure hardware (WebAuthn/passkey); record fields aligned with GDST key data elements. (Spanish and Portuguese UI: ✅ done early) | A record can be signed with no signal and anchored later |
| 3. Scale & registry | Mar 2027 | Batch many records into one Merkle root per transaction; move the vessel/inspector key register to a Soroban contract on testnet; a per-record public verify page reachable by QR (✅ done early: Share for checking) | 1,000 records anchored in one transaction; verifier reads keys from the contract |
| 4. Pilot ready | Apr 2027 | Rehearse the 5-minute talk with the live demo; if an artisanal fishers' association agrees, log a handful of real (non-personal) trips; write the pilot proposal for 2027 | Talk in Rio, pilot partner named |

**Network note (Dec 2026):** Stellar testnet and mainnet run Protocol 30, which lets a Soroban contract verify ML-DSA-65 signatures ([CAP-87](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0087.md)). Phase 3 can use this to check the post-quantum vessel signature on-chain. The anchoring account itself still signs with Ed25519.

Out of scope until a partner asks for it: mainnet, payments or tokens, any personal data on-chain.
