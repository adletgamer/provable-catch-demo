# Security policy

This is a demo. **Do not use it for real catch certification**: keys live in the browser and the register is fictional.

## Reporting a vulnerability

Use [private vulnerability reporting](https://github.com/adletgamer/provable-catch-demo/security/advisories/new). Please do not open a public issue. We aim to answer within 7 days.

In scope: forging or altering a bundle so that the verifier still says VERIFIED, signature or canonicalisation flaws, script injection through a loaded bundle, and any path that puts personal data on-chain.

## Known limits (no need to report)

- Demo keys come from public seeds, so anyone can sign as a demo vessel, inspector or exporter.
- The ledger proves when a fingerprint was written, not that the data was true.
- Anyone can anchor any fingerprint; trust comes from the three signatures.
- Nothing stops the same catch being certified twice. A pilot needs a registry of used records.
- GPS can be spoofed.
