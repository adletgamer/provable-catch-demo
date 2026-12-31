# Integrations and expansion

What Provable Catch could connect to, and how far each one is. Checked on 31 December 2026. **Only the first row is built, and none of the organizations below has agreed to anything.**

| Project | What the connection would do | Status | Next step |
|---|---|---|---|
| [GS1 EPCIS 2.0](https://www.gs1.org/standards/epcis) | Lets other traceability systems read a catch | **Built** ([details](epcis.md)) | Try the file in a real EPCIS system |
| [GDST](https://thegdst.org) | The standard seafood buyers' systems share | Draft field map only | Read the 1.2 standard; follow its [small-scale fisheries dialogue](https://thegdst.org/small-scale-fisheries-dialogue-and-call-for-stakeholder-participation/) |
| [TrazApp](https://www.trazapp.org/) (WWF-Peru) | It already records artisanal catches in Peru; signatures could be added to its records | Needs a partner. Its current use and any API are unconfirmed | Write to WWF-Peru and ask how records leave the app |
| [ABALOBI](https://thegdst.org/nonprofit-abalobis-technology-suite-helping-south-africas-small-scale-fishers-gain-elusive-market-access/) (South Africa) | Learn how an app for small-scale fishers works offline and reaches buyers | Not started | Ask what they would have done differently |
| SITRAPESCA and SISESAT (PRODUCE) | Official register for vessels and licences; satellite positions to compare with the signed one | Needs the authority | Include in the conversations of the roadmap |
| [Global Fishing Watch](https://globalfishingwatch.org/our-apis/documentation) | A second source on where a vessel was | Not checked. Small boats may not appear in vessel tracking data | Read the API terms and coverage |
| [Stellar Soroban](https://developers.stellar.org/docs/build/smart-contracts/overview) | Keep the key register on-chain and verify signatures in a contract | Later, if a partner asks | See the [roadmap](roadmap.md) |

## Improvements that matter before a real pilot

1. **Real keys.** The demo derives its keys from public text so that everyone sees the same result. A pilot needs keys created on each person's phone, and a register someone is accountable for.
2. **Working without signal.** Sign at sea, publish on return.
3. **GDST fields.** Close the gaps in the [field map](epcis.md#towards-gdst-draft-field-map), starting with gear code and trip dates.
4. **Less data when sharing.** A share link and an EPCIS file carry the exact position. A buyer may only need the catch area.

## Adding an integration

Read from the signed bundle and write the other format, as `src/core/epcis.js` does. Keep names and positions off the public ledger, and say clearly what the other side can and cannot verify.
