# Changelog

## 0.2.0

### Changed
- **Breaking:** bundle format is now `provable-catch/2`. The export certificate is signed by a registered exporter. Before, an edited certificate could be re-anchored and still pass.

### Added
- Interface in English, Spanish and Portuguese (`?lang=es`, `?lang=pt`).
- Vercel deployment with a Content-Security-Policy and other security headers.
- Contributing guide, code of conduct, security policy, issue and pull request templates.
- Guide to adapting the demo to another fishery, and a Digital Public Good self-assessment.

### Fixed
- A loaded bundle with unexpected ids or positions could crash the verifier.
- `axios` updated to clear two high-severity advisories.

## 0.1.0
- First demo: sign at capture, co-sign at landing, anchor on Stellar testnet, five-point verifier, Tamper lab.
