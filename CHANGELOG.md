# Changelog

## 0.5.0

### Added
- **EPCIS 2.0 export:** download a catch as a GS1 EPCIS document and load it back into the checker. A file whose events were edited is refused. It is not GDST-conformant ([details](docs/epcis.md)).
- [Integrations](docs/integrations.md) map and a draft GDST field map.

## 0.4.0

### Added
- **Share for checking:** one button turns a catch into a link and a QR code. Whoever opens it lands on the check screen with that catch and checks it in their own browser. The signed data travels compressed inside the link's `#` fragment, which browsers never send to a server. Malformed or oversized links are refused with a clear message.

## 0.3.0

### Added
- New home page: a signed catch you can try to alter, and an illustrated route from boat to buyer.
- Optional configuration through `.env.local` (see `.env.example`).
- A 34-second animated overview in English, Spanish and Portuguese, rendered from code (`video/`).

### Changed
- Redesigned for phones, with self-hosted open-licence fonts and plainer labels.
- The check screen runs as soon as you open it.

### Fixed
- The check screen could keep showing an older version of the catch.
- Clear message when Friendbot is rate limiting.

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
