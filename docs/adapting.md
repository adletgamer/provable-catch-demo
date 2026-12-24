# Adapting to your fishery · Adaptar a tu pesquería · Adaptar à sua pesca

The demo is set up for Peru. To try it for another country or fishery, change:

| What | File |
|---|---|
| Vessels, inspectors, exporters and ports (use **fictional** entries in the repo) | `src/core/registry.js` |
| Fishing zone polygon, as `[lat, lon]` pairs | `src/core/registry.js` (`ZONES`, and each vessel's `zone`) |
| Species codes (FAO ASFIS) | `src/core/bundle.js` (`SPECIES`) |
| FAO major fishing area (Peru is 87) | `src/core/bundle.js` (`faoArea`) |
| Weight tolerance and maximum trip length | `src/core/verify.js` |
| Demo position, gear types and the home page example | `src/main.js`, `src/hero.js`, `index.html` |
| Language | `src/i18n/` |

Then run `npm test`. Some tests use the Peruvian examples and need updating with them.

Before any real use, the register must come from the competent authority, keys must live in secure hardware, and zones must be the legal ones.
