import './style.css';
import QRCode from 'qrcode';
import { buildRegistry } from './core/registry.js';
import { SPECIES, makeRecord, fisherSign, inspectorCosign, attachCertificate, fingerprint } from './core/bundle.js';
import { SUITES } from './core/crypto.js';
import { verifyBundle, POINTS } from './core/verify.js';
import { ATTACKS } from './core/tamper.js';

const $ = (s) => document.querySelector(s);
const reg = buildRegistry();
const STORE = 'pcd.currentBundle';

let bundle = load();          // the bundle being built in steps 1-3
let original = null;          // the last bundle loaded into the verifier, before any attack

// ---------- helpers ----------
function load() { try { return JSON.parse(localStorage.getItem(STORE)) ?? null; } catch { return null; } }
function save() { localStorage.setItem(STORE, JSON.stringify(bundle)); }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const short = (s, n = 18) => (s && s.length > n ? s.slice(0, n) + '…' : s);
const localNow = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const toIso = (local) => new Date(local).toISOString();
const ms = (t0) => `${(performance.now() - t0).toFixed(0)} ms`;

function showTab(name) {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + name));
  if (name === 'landing') renderLandingSummary();
  if (name === 'anchor') renderAnchorState();
  if (name === 'verify' && bundle && !$('#bundle-json').value) loadIntoVerifier(bundle);
}
$('#tabs').addEventListener('click', (e) => { if (e.target.dataset.tab) showTab(e.target.dataset.tab); });

// ---------- selects ----------
for (const v of Object.values(reg.vessels)) {
  $('#vessel-select').insertAdjacentHTML('beforeend',
    `<option value="${v.id}">${v.id} · ${esc(v.name)} · ${SUITES[v.suite].label}${v.licence !== 'active' ? ' · licence ' + v.licence : ''}</option>`);
}
for (const [code, name] of Object.entries(SPECIES)) {
  $('#species-select').insertAdjacentHTML('beforeend', `<option value="${code}">${code} · ${esc(name)}</option>`);
}
for (const i of Object.values(reg.inspectors)) {
  $('#inspector-select').insertAdjacentHTML('beforeend', `<option value="${i.id}">${i.id} · ${esc(i.name)} · ${SUITES[i.suite].label}</option>`);
}
$('#capture-form').catchTime.value = localNow();

// ---------- 1. capture ----------
function setDemoPosition() {
  const f = $('#capture-form');
  f.lat.value = '-12.6200'; f.lon.value = '-77.0500';
  $('#gps-status').textContent = 'Demo position: about 15 km off Pucusana, Lima.';
}
$('#use-demo-pos').addEventListener('click', setDemoPosition);
$('#use-gps').addEventListener('click', () => {
  const st = $('#gps-status');
  if (!navigator.geolocation) { st.textContent = 'This browser has no GPS access. Use the demo position.'; return; }
  st.textContent = 'Asking the phone for its position…';
  navigator.geolocation.getCurrentPosition(
    (p) => {
      const f = $('#capture-form');
      f.lat.value = p.coords.latitude.toFixed(4); f.lon.value = p.coords.longitude.toFixed(4);
      st.textContent = `GPS fix, accuracy ±${Math.round(p.coords.accuracy)} m. On land this will be outside the fishing zone, which the verifier will flag.`;
    },
    (err) => { st.textContent = `No GPS fix (${err.message}). Use the demo position.`; },
    { enableHighAccuracy: true, timeout: 8000 },
  );
});

function capture() {
  const f = $('#capture-form');
  const vessel = reg.vessels[f.vesselId.value];
  const lat = f.lat.value, lon = f.lon.value;
  const record = makeRecord({
    vesselId: vessel.id, species: f.species.value, weightKg: f.weightKg.value, gear: f.gear.value,
    catchTime: toIso(f.catchTime.value),
    position: lat !== '' && lon !== '' ? { lat, lon } : null,
  });
  const t0 = performance.now();
  bundle = fisherSign(record, vessel._demoKey);
  const took = ms(t0);
  save();
  original = null; $('#bundle-json').value = '';
  $('#landing-form').landedWeightKg.value = ''; $('#landing-form').landingTime.value = '';
  $('#cert-form').exportWeightKg.value = '';
  $('#landing-out').innerHTML = ''; $('#anchor-out').innerHTML = '';
  $('#capture-out').innerHTML = `
    <div class="card ok">
      <b>Signed at capture</b> by ${vessel.id} with ${SUITES[vessel.suite].label} in ${took}.
      <dl>
        <dt>Record</dt><dd>${record.recordId} · ${record.species.asfis} · ${record.declaredWeightKg} kg</dd>
        <dt>Device key</dt><dd><code>${bundle.fisherSig.keyId}</code></dd>
        <dt>Signature</dt><dd><code>${short(bundle.fisherSig.sig, 48)}</code> (${atob(bundle.fisherSig.sig).length} bytes)</dd>
      </dl>
      <button class="primary" data-go="landing">Next: landing →</button>
    </div>`;
}
$('#capture-form').addEventListener('submit', (e) => { e.preventDefault(); capture(); });

// ---------- 2. landing ----------
function renderLandingSummary() {
  const box = $('#landing-summary');
  if (!bundle) { box.textContent = 'Sign a record in step 1 first.'; box.className = 'card muted'; return; }
  const r = bundle.record;
  box.className = 'card';
  box.innerHTML = `Record <b>${r.recordId}</b>: ${r.vesselId}, ${esc(r.species.name)}, <b>${r.declaredWeightKg} kg</b> declared at sea.`;
  const f = $('#landing-form');
  if (!f.landedWeightKg.value) f.landedWeightKg.value = Math.round(r.declaredWeightKg * 0.98 * 10) / 10;
  if (!f.landingTime.value) f.landingTime.value = localNow();
  const port = reg.vessels[r.vesselId]?.port;
  if (port) {
    f.port.value = port;
    const insp = Object.values(reg.inspectors).find((i) => i.name.includes(port));
    if (insp) f.inspectorId.value = insp.id;
  }
}
function cosign() {
  if (!bundle?.fisherSig) { alert('Sign a record in step 1 first.'); return; }
  const f = $('#landing-form');
  const insp = reg.inspectors[f.inspectorId.value];
  const t0 = performance.now();
  bundle = inspectorCosign({ format: bundle.format, record: bundle.record, fisherSig: bundle.fisherSig },
    { inspectorId: insp.id, port: f.port.value, landedWeightKg: f.landedWeightKg.value, landingTime: toIso(f.landingTime.value) },
    insp._demoKey);
  const took = ms(t0);
  save();
  $('#landing-out').innerHTML = `
    <div class="card ok"><b>Co-signed</b> by ${insp.id} (${SUITES[insp.suite].label}) in ${took}:
      ${bundle.landing.landedWeightKg} kg weighed at ${esc(bundle.landing.port)}.
      <br><button class="primary" data-go="anchor">Next: certify &amp; anchor →</button></div>`;
}
$('#landing-form').addEventListener('submit', (e) => { e.preventDefault(); cosign(); });

// ---------- 3. certificate + anchor ----------
function renderAnchorState() {
  const f = $('#cert-form');
  if (bundle?.landing && !f.exportWeightKg.value) f.exportWeightKg.value = Math.floor(bundle.landing.landedWeightKg * 0.95);
  $('#anchor-btn').disabled = !bundle?.certificate || !!bundle?.anchor;
  if (bundle?.anchor) renderAnchored();
}
function certify() {
  if (!bundle?.inspectorSig) { alert('Co-sign the landing in step 2 first.'); return; }
  const f = $('#cert-form');
  const { anchor, ...rest } = bundle;
  bundle = attachCertificate(rest, { destination: f.destination.value, exporter: f.exporter.value, exportWeightKg: f.exportWeightKg.value });
  save();
  $('#anchor-out').innerHTML = `<div class="card">Certificate attached. Fingerprint to anchor:<br><code class="wrap">${fingerprint(bundle)}</code></div>`;
  $('#anchor-btn').disabled = false;
}
$('#cert-form').addEventListener('submit', (e) => { e.preventDefault(); certify(); });

async function anchor() {
  const btn = $('#anchor-btn');
  btn.disabled = true;
  const fp = fingerprint(bundle);
  $('#anchor-out').innerHTML = `<div class="card">Sending fingerprint <code>${short(fp, 20)}</code> to Stellar testnet… (the first time, Friendbot funds a free test account)</div>`;
  try {
    const { anchorFingerprint } = await import('./core/stellar.js');
    const t0 = performance.now();
    bundle.anchor = await anchorFingerprint(fp);
    bundle.anchor.anchoredIn = ms(t0);
    save();
    await renderAnchored();
  } catch (e) {
    console.error(e);
    const detail = e?.response?.data?.extras?.result_codes ? JSON.stringify(e.response.data.extras.result_codes) : (e?.message ?? e);
    $('#anchor-out').innerHTML = `<div class="card bad"><b>Could not anchor.</b> ${esc(detail)}<br>
      Check the internet connection and try again. You can still verify points 1 to 4 offline.</div>`;
    btn.disabled = false;
  }
}
$('#anchor-btn').addEventListener('click', anchor);

async function renderAnchored() {
  const { explorerTxUrl } = await import('./core/stellar.js');
  const url = explorerTxUrl(bundle.anchor.txHash);
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 220 });
  $('#anchor-out').innerHTML = `
    <div class="card ok anchored">
      <div>
        <b>Anchored on Stellar testnet</b>${bundle.anchor.anchoredIn ? ' in ' + bundle.anchor.anchoredIn : ''}.
        <dl>
          <dt>Fingerprint</dt><dd><code class="wrap">${bundle.anchor.fingerprint}</code></dd>
          <dt>Transaction</dt><dd><a href="${url}" target="_blank" rel="noopener"><code>${short(bundle.anchor.txHash, 24)}</code></a> · ledger ${bundle.anchor.ledger}</dd>
        </dl>
        <button class="primary" data-go="verify">Next: verify →</button>
      </div>
      <figure><img src="${qr}" alt="QR code to the transaction on Stellar Expert" /><figcaption>Scan to see it on-chain</figcaption></figure>
    </div>`;
  $('#anchor-btn').disabled = true;
}

// ---------- 4. verify ----------
function drawLine(points) {
  $('#threat-line').innerHTML = POINTS.map((p) => {
    const st = points?.find((x) => x.id === p.id)?.status ?? 'idle';
    const icon = { pass: '✓', fail: '✕', warn: '!', idle: p.id }[st];
    return `<div class="node ${st}" title="${esc(p.threat)}"><span class="dot">${icon}</span><span class="lbl">${p.id}. ${esc(p.title)}</span></div>`;
  }).join('<div class="link"></div>');
}
drawLine(null);

function loadIntoVerifier(b) {
  original = JSON.parse(JSON.stringify(b));
  $('#bundle-json').value = JSON.stringify(b, null, 2);
  $('#verdict').innerHTML = ''; $('#findings').innerHTML = ''; drawLine(null);
}

let lastLookup = { hash: null, result: null };
async function runVerify() {
  let b;
  try { b = JSON.parse($('#bundle-json').value); } catch (e) { alert('The bundle is not valid JSON: ' + e.message); return; }
  if (!original) original = JSON.parse(JSON.stringify(b));
  $('#verdict').innerHTML = '<div class="banner idle">Verifying…</div>';
  let lookup;
  if (b.anchor?.txHash) {
    if (lastLookup.hash === b.anchor.txHash) lookup = lastLookup.result;
    else {
      const { lookupAnchor } = await import('./core/stellar.js');
      lookup = await lookupAnchor(b.anchor.txHash);
      if (!lookup.error) lastLookup = { hash: b.anchor.txHash, result: lookup };
    }
  }
  const t0 = performance.now();
  const r = verifyBundle(b, reg, lookup);
  const took = ms(t0);
  drawLine(r.points);
  const text = {
    verified: '✅ VERIFIED: all five points check out.',
    incomplete: '⚠️ NOT FULLY PROVEN: nothing is forged, but something is missing.',
    tampered: '🚩 TAMPERING DETECTED',
  }[r.verdict];
  $('#verdict').innerHTML = `<div class="banner ${r.verdict}">${text}<small>checked in ${took}${lookup ? ' + on-chain lookup' : ''}</small></div>`;
  $('#findings').innerHTML = r.points.map((p) => `
    <div class="finding ${p.status}">
      <h4>${p.id}. ${esc(p.title)} <span class="tag ${p.status}">${p.status}</span></h4>
      <p class="muted">${esc(p.threat)}</p>
      <ul>${p.findings.map((f) => `<li class="${f.status}">${esc(f.text)}</li>`).join('')}</ul>
    </div>`).join('');
}
$('#verify-btn').addEventListener('click', runVerify);
$('#load-current').addEventListener('click', () => { if (bundle) loadIntoVerifier(bundle); else alert('No bundle yet: start at step 1.'); });
$('#reset-btn').addEventListener('click', () => { if (original) { $('#bundle-json').value = JSON.stringify(original, null, 2); runVerify(); } });
$('#file-in').addEventListener('change', async (e) => {
  const file = e.target.files[0]; if (!file) return;
  try { loadIntoVerifier(JSON.parse(await file.text())); runVerify(); } catch (err) { alert('Could not read that file: ' + err.message); }
});
$('#download-btn').addEventListener('click', () => {
  const text = $('#bundle-json').value || JSON.stringify(bundle, null, 2);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = `catch-${(bundle?.record?.recordId ?? 'bundle').toLowerCase()}.json`;
  a.click();
});

$('#attacks').innerHTML = ATTACKS.map((a) =>
  `<button class="attack" data-attack="${a.id}"><span class="pt">${a.point}</span>${esc(a.label)}</button>`).join('');
$('#attacks').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-attack]'); if (!btn) return;
  if (!original) { alert('Load and verify a bundle first.'); return; }
  const atk = ATTACKS.find((a) => a.id === btn.dataset.attack);
  try {
    $('#bundle-json').value = JSON.stringify(atk.run(original), null, 2);
  } catch (err) { alert('This attack needs a complete bundle (landing and certificate): ' + err.message); return; }
  runVerify();
});

// ---------- navigation buttons inside cards ----------
document.addEventListener('click', (e) => { const go = e.target.closest('[data-go]'); if (go) showTab(go.dataset.go); });

// ---------- quick demo ----------
$('#quick-demo').addEventListener('click', async () => {
  const f = $('#capture-form');
  f.vesselId.value = 'PU-21843-CM'; f.species.value = 'GIS'; f.weightKg.value = 120; f.gear.value = 'jig (potera)';
  const t = new Date(Date.now() - 4 * 3600e3); t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
  f.catchTime.value = t.toISOString().slice(0, 16);
  setDemoPosition();
  capture();
  const l = $('#landing-form'); l.landedWeightKg.value = ''; l.landingTime.value = '';
  renderLandingSummary(); cosign();
  const c = $('#cert-form'); c.exportWeightKg.value = ''; renderAnchorState(); certify();
  showTab('anchor');
});

// restore state after a reload
if (bundle?.record) {
  $('#capture-out').innerHTML = `<div class="card">Restored record <b>${bundle.record.recordId}</b> from this browser. Sign a new one to start over.</div>`;
}
