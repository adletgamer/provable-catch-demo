# Provable Catch · MVP demo

**From the Andes to the Ocean: Making Latin America's Catch Data Provable**
Working demo for a Lightning Talk proposal at the UN Ocean Decade Conference 2027 (Rio de Janeiro).

[![test](https://github.com/adletgamer/provable-catch-demo/actions/workflows/test.yml/badge.svg)](https://github.com/adletgamer/provable-catch-demo/actions/workflows/test.yml)
[![e2e-testnet](https://github.com/adletgamer/provable-catch-demo/actions/workflows/e2e-testnet.yml/badge.svg)](https://github.com/adletgamer/provable-catch-demo/actions/workflows/e2e-testnet.yml)

**Live demo:** https://provable-catch-demo.vercel.app ([español](https://provable-catch-demo.vercel.app/?lang=es), [português](https://provable-catch-demo.vercel.app/?lang=pt)) · QR codes for slides: [live demo](docs/qr-live-demo.png), [repository](docs/qr-repo.png)

[![Animated overview: a catch is signed at sea, at the dock and before export, then a single changed number breaks the signatures](docs/media/demo-en.webp)](docs/media/demo-en.mp4)

34-second overview, no sound. MP4 for slides: [English](docs/media/demo-en.mp4), [español](docs/media/demo-es.mp4), [português](docs/media/demo-pt.mp4).

[English](#english) · [Español](#español) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Adapt it](docs/adapting.md) · [Integrations](docs/integrations.md)

---

## English

### What it shows

A digital catch record is not proof. Anyone who controls the database can edit it later. The home page shows it with one signed catch you can try to alter; then you can follow a catch through four screens:

| Step | Who | What happens |
|---|---|---|
| 1. Capture at sea | Fisher's phone | The record (vessel, species, weight, GPS, time, gear) is signed by the vessel's registered device key. |
| 2. Landing | Dock inspector | The inspector weighs the catch and co-signs the fisher's record together with the landed weight. |
| 3. Certify & anchor | Exporter | The exporter signs an export certificate (simulating the EU's digital CATCH certificate). The SHA-256 fingerprint of the whole bundle is written to the **Stellar testnet**. Only those 32 bytes go on-chain: no names, no personal data. |
| 4. Verify | Buyer, inspector, anyone | The verifier checks the **five points where a fishing record can be falsified** and turns each one green or red. |

The five points (the threat model in the talk):

1. **Vessel identity**: is the boat licensed, and was the record signed by the device key registered for that boat?
2. **Position**: was a GPS position signed at capture, and is it inside the vessel's authorised zone? (No position = "transponder off".)
3. **Logbook**: does the fisher's signature still match species, weight and time?
4. **Landing / transshipment**: did a registered inspector co-sign, and does the landed weight match the declared weight (±10%)?
5. **Export certificate**: is it signed by a registered exporter, does it claim no more than was landed, and does the fingerprint on the public ledger match?

The **Tamper lab** on the verify screen runs seven attacks live (edit the weight, move the catch to the high seas, switch the transponder off, forge with a stolen phone, claim it for an unlicensed boat, mix fish in at the dock, inflate the certificate) so the audience can watch each point catch its attack.

**Crypto-agility.** Every signature names its suite. The demo vessel from Paita and its inspector sign with **ML-DSA-65**, the post-quantum standard (NIST FIPS 204); the Pucusana vessel uses Ed25519. The verifier refuses a signature whose suite differs from the one registered for that key, so an attacker cannot downgrade it.

### Why Stellar testnet

It is free (Friendbot hands out test lumens), fast (a few seconds per anchor), needs no smart contract and no wallet install, and a record can be checked by anyone on a public explorer. Each anchor is one transaction with a no-op `BUMP_SEQUENCE` operation and a `MEMO_HASH` holding the fingerprint. **Testnet only: no real money is used, and the testnet is reset from time to time, so anchors are not permanent.** A pilot would move to mainnet, where an anchor costs a fraction of a cent, or batch many records into one Merkle root.

### Run it

Requirements: Node.js 20.19 or later.

```bash
npm install
npm run dev          # open http://localhost:5173
npm test             # 50 tests: crypto, the five checks, every attack, the UI flow
npm run e2e          # real round trip on Stellar testnet (needs internet)
```

`npm run e2e` anchors two records (one Ed25519, one post-quantum) on the real testnet, reads them back, checks that all five points pass, checks that a tampered certificate is caught, and checks that Horizon and Friendbot accept calls from a web page. GitHub runs it on every push and every Monday (the e2e-testnet badge above).

To open it on a phone on the same Wi-Fi: `npm run dev -- --host` and open the "Network" address it prints. Phones only share their GPS with `https` or `localhost` pages, so on the phone use **"Demo: off Pucusana"** for the position.

To build a static site: `npm run build` (output in `dist/`, works from any folder or static host). `npm run preview` serves it locally.

Internet is needed only for step 3 (anchoring) and for the on-chain part of check 5. Everything else, including all signatures and checks 1 to 4, works offline.

### Live demo script (about 60 seconds)

1. On the home page, press **Change the weight to 420 kg**. Say: *"A plain database just saves it. Here the boat's signature breaks."* Press **Put the real weight back**.
2. Press **Follow a catch in one click**. It signs a 120 kg jumbo squid record from the vessel PU-21843-CM off Pucusana, co-signs a 117.6 kg landing and signs a 111 kg EU certificate.
3. Press **Publish fingerprint on Stellar testnet**. Show the QR: the audience can scan it and see the transaction on Stellar Expert.
4. Open **4. Check**. It checks straight away: five green points, "VERIFIED".
5. Under *Now try to cheat*, press **Forge … re-sign with a stolen phone**. Say: *"They re-sign it so the signature looks valid."* Point 1 goes red: the key is not the boat's.
6. Press **Inflate the export certificate**. Point 5 goes red.
7. Press **Undo the trick**: green again. Close with: *"The chain doesn't make data true. Signing at the point of capture does. The chain makes it impossible to change quietly afterwards."*

Optional, if the room has time: press **Share for checking**. A QR appears; anyone who scans it opens the same catch on their own phone and sees it checked there, in their own browser. The catch travels inside the link (after the `#`), so it never reaches a server. Post-quantum catches are too large for a QR and share as a link only.

Backup if the venue has no internet: anchor once beforehand, open **The signed data (JSON)**, press **Download**, and use **Load file** on stage. Points 1 to 4 and the fingerprint check still work offline; the on-chain lookup shows as a warning instead of a failure.

### What is real and what is simulated

- **Real:** Ed25519 and ML-DSA-65 signatures, SHA-256 fingerprints, canonical JSON, Stellar testnet transactions and lookups, all five checks.
- **Simulated:** the licence, inspector and exporter register (three fictional vessels, two inspectors and one exporter, with keys derived from fixed seeds so the demo works the same on every machine), the authorised zone (a coarse polygon of Peru's sea, **not a legal boundary**), and the EU CATCH certificate (a few fields, not the real system).
- **Not production:** keys live in the browser. A real deployment keeps the vessel key in the phone's secure hardware, issues it through the fishing authority (in Peru, PRODUCE), and would integrate with existing systems such as TrazApp and SITRAPESCA instead of replacing them.

### Configuration (optional)

The demo runs with no configuration and needs no secrets: each browser creates its own testnet anchoring account. To change the endpoints, copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

`VITE_*` values are public in the built site, so never put secrets in them. If you change the Horizon or Friendbot URL in a deployment, also update `connect-src` in `vercel.json`.

### Animated overview

The video in this README is drawn by code in `video/`, so it can be corrected or translated like any other file. Edit the text in `video/text.js`, then render it again (needs ffmpeg and Playwright):

```bash
npm i --no-save playwright && npx playwright install chromium
```

```bash
npm run video
```

To preview it while editing, run `npm run dev` and open `/video/scene.html?play=1`.

### Project layout

```
src/core/encoding.js   canonical JSON, hex/base64
src/core/crypto.js     crypto-agile signatures (Ed25519, ML-DSA-65), domain separation
src/core/registry.js   demo licence and inspector register, zone polygon
src/core/bundle.js     the catch bundle: record, landing, certificate, fingerprint
src/core/epcis.js      GS1 EPCIS 2.0 export and import
src/core/verify.js     the five-point verifier
src/core/tamper.js     the Tamper lab attacks
src/core/stellar.js    anchoring and lookup on Stellar testnet
scripts/e2e-testnet.mjs  real round trip on Stellar testnet
src/main.js            the four-screen UI
src/hero.js            the alterable example on the home page
src/i18n/              English, Spanish and Portuguese text
video/                 source of the animated overview (docs/media/)
docs/threat-model.md   the five points in more detail
docs/roadmap.md        realistic steps to the talk, Jan to Apr 2027
```

---

## Español

[![Resumen animado: una captura se firma en el mar, en el muelle y antes de exportar; al cambiar un número las firmas se rompen](docs/media/demo-es.webp)](docs/media/demo-es.mp4)

### Qué muestra

Un registro de pesca digital no es una prueba: quien controla la base de datos puede editarlo después. La portada lo muestra con una captura firmada que puedes intentar alterar; después puedes seguir una captura por cuatro pantallas:

| Paso | Quién | Qué pasa |
|---|---|---|
| 1. Captura en el mar | Celular del pescador | El registro (embarcación, especie, peso, GPS, hora, arte de pesca) se firma con la llave del dispositivo registrada para esa embarcación. |
| 2. Desembarque | Inspector en el muelle | El inspector pesa la captura y co-firma el registro del pescador junto con el peso desembarcado. |
| 3. Certificar y anclar | Exportador | El exportador firma un certificado de exportación (simula el certificado digital CATCH de la UE). La huella SHA-256 de todo el paquete se escribe en la **testnet de Stellar**. Solo esos 32 bytes van a la cadena: ni nombres ni datos personales. |
| 4. Verificar | Comprador, inspector, cualquiera | El verificador revisa los **cinco puntos donde se puede falsificar un registro de pesca** y marca cada uno en verde o rojo. |

Los cinco puntos (el modelo de amenazas de la charla):

1. **Identidad de la embarcación:** ¿tiene licencia y el registro lo firmó la llave registrada para ese barco?
2. **Posición:** ¿se firmó una posición GPS al capturar y está dentro de la zona autorizada? (Sin posición = "transpondedor apagado".)
3. **Bitácora:** ¿la firma del pescador sigue coincidiendo con especie, peso y hora?
4. **Desembarque / trasbordo:** ¿co-firmó un inspector registrado y el peso desembarcado coincide con el declarado (±10%)?
5. **Certificado de exportación:** ¿lo firmó un exportador registrado, no declara más de lo desembarcado y la huella en la cadena pública coincide?

El **Tamper lab** de la pantalla de verificación ejecuta siete ataques en vivo (editar el peso, mover la captura a alta mar, apagar el transpondedor, falsificar con un celular robado, atribuirla a un barco sin licencia, mezclar pescado en el muelle, inflar el certificado) para que el público vea qué punto detecta cada ataque.

**Cripto-agilidad.** Cada firma dice qué esquema usa. La embarcación de Paita y su inspector firman con **ML-DSA-65**, el estándar post-cuántico (NIST FIPS 204); la de Pucusana usa Ed25519. El verificador rechaza una firma cuyo esquema no sea el registrado para esa llave, así que nadie puede forzar un esquema más débil.

### Por qué la testnet de Stellar

Es gratis (Friendbot regala lumens de prueba), rápida (unos segundos por anclaje), no necesita contrato inteligente ni instalar una billetera, y cualquiera puede revisar un registro en un explorador público. Cada anclaje es una transacción con una operación `BUMP_SEQUENCE` que no cambia nada y un `MEMO_HASH` con la huella. **Solo testnet: no se usa dinero real, y la testnet se reinicia cada cierto tiempo, así que los anclajes no son permanentes.** Un piloto pasaría a mainnet, donde un anclaje cuesta una fracción de centavo, o agruparía muchos registros en una sola raíz de Merkle.

### Cómo correrla

Necesitas Node.js 20.19 o más reciente.

```bash
npm install
npm run dev          # abre http://localhost:5173
npm test             # 50 pruebas: criptografía, los cinco chequeos, cada ataque, el flujo de la interfaz
npm run e2e          # ida y vuelta real en la testnet de Stellar (necesita internet)
```

`npm run e2e` ancla dos registros (uno Ed25519 y uno post-cuántico) en la testnet real, los vuelve a leer, comprueba que los cinco puntos pasan, que un certificado alterado se detecta y que Horizon y Friendbot aceptan llamadas desde una página web. GitHub lo corre en cada push y cada lunes (la insignia e2e-testnet de arriba).

Para abrirla en un celular en la misma red Wi-Fi: `npm run dev -- --host` y abre la dirección "Network" que aparece. Los celulares solo comparten su GPS con páginas `https` o `localhost`, así que en el celular usa **"Demo: off Pucusana"** para la posición.

Para generar un sitio estático: `npm run build` (queda en `dist/` y funciona desde cualquier carpeta o hosting estático). `npm run preview` lo sirve localmente.

Solo necesitas internet en el paso 3 (anclar) y en la parte en cadena del chequeo 5. Todo lo demás, incluidas las firmas y los chequeos 1 a 4, funciona sin conexión.

### Guion de la demo en vivo (unos 60 segundos)

Abre la página con `?lang=es`.

1. En la portada, presiona **Cambiar el peso a 420 kg**. Di: *"Una base de datos común simplemente lo guarda. Aquí la firma del barco se rompe."* Presiona **Devolver el peso real**.
2. Presiona **Seguir una captura con un clic**. Firma 120 kg de pota del barco PU-21843-CM frente a Pucusana, co-firma un desembarque de 117.6 kg y firma un certificado de 111 kg para la UE.
3. Presiona **Publicar la huella en Stellar testnet**. Muestra el QR: el público puede escanearlo y ver la transacción en Stellar Expert.
4. Abre **4. Comprobar**. Revisa de inmediato: cinco puntos verdes, "VERIFICADO".
5. En *Ahora intenta hacer trampa*, presiona **Falsificar … con un celular robado**. Di: *"Lo vuelven a firmar para que la firma parezca válida."* El punto 1 se pone rojo: la llave no es la del barco.
6. Presiona **Inflar el certificado de exportación**. El punto 5 se pone rojo.
7. Presiona **Deshacer la trampa**: todo verde otra vez. Cierra con: *"La cadena no hace que el dato sea verdad. Firmar en el punto de captura sí. La cadena hace imposible cambiarlo en silencio después."*

Opcional, si hay tiempo: presiona **Compartir para verificar**. Aparece un QR; quien lo escanee abre la misma captura en su celular y la ve verificada ahí, en su propio navegador. La captura viaja dentro del enlace (después del `#`), así que nunca llega a un servidor. Las capturas con firmas post-cuánticas son demasiado grandes para un QR y se comparten solo como enlace.

Plan B si no hay internet en la sala: ancla una vez antes, abre **Los datos firmados (JSON)**, presiona **Descargar** y usa **Cargar archivo** en el escenario. Los puntos 1 a 4 y la comparación de huella siguen funcionando sin conexión; la consulta en cadena aparece como advertencia, no como falla.

### Qué es real y qué es simulado

- **Real:** firmas Ed25519 y ML-DSA-65, huellas SHA-256, JSON canónico, transacciones y consultas en la testnet de Stellar, y los cinco chequeos.
- **Simulado:** el registro de licencias, inspectores y exportadores (tres embarcaciones, dos inspectores y un exportador ficticios, con llaves derivadas de semillas fijas para que la demo funcione igual en cualquier computadora), la zona autorizada (un polígono aproximado del mar peruano, **no es un límite legal**) y el certificado CATCH de la UE (unos pocos campos, no el sistema real).
- **Plan de desarrollo:** ver [docs/roadmap.md](docs/roadmap.md).
- **No es producción:** las llaves viven en el navegador. En un despliegue real la llave de la embarcación estaría en el hardware seguro del celular, la emitiría la autoridad pesquera (en Perú, PRODUCE) y la solución se integraría con sistemas que ya existen, como TrazApp y SITRAPESCA, en lugar de reemplazarlos.

---

MIT License (see LICENSE). Fonts: Atkinson Hyperlegible and Big Shoulders, under the SIL Open Font License. Vessels, inspectors, exporter and keys are fictional. Testnet only.
