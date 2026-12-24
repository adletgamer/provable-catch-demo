# Contributing · Cómo contribuir · Como contribuir

Provable Catch is built for small-scale fisheries in Latin America. You can write issues and pull requests in **English, Español or Português**.

## Ways to help

| You are | What helps most |
|---|---|
| Fisher, association or inspector | Tell us where the flow does not match your landing site ([issue](https://github.com/adletgamer/provable-catch-demo/issues/new/choose)). |
| Researcher or authority | Review the [threat model](docs/threat-model.md). |
| Security person | Try to break the verifier. Report privately, see [SECURITY.md](SECURITY.md). |
| Developer | Pick a phase in the [roadmap](docs/roadmap.md). |
| Translator | Fix or add a language in `src/i18n/`. |
| From another country | Follow [adapting to your fishery](docs/adapting.md). |

## Development

Node.js 20.19 or later.

```bash
npm ci
npm run dev
npm test
npm run build
```

## Pull requests

- One change per pull request, with a test when behaviour changes.
- User-facing text goes in all three files in `src/i18n/`; tests fail if a key is missing.
- Never commit real personal data, real vessel registrations, secret keys or catch data.
- Do not describe simulated parts as real.
- Contributions are licensed under [MIT](LICENSE).

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md).
