import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource-variable/big-shoulders';
import './style.css';
import { initHero } from './hero.js';
import QRCode from 'qrcode';
import { buildRegistry } from './core/registry.js';
import { SPECIES, makeRecord, fisherSign, inspectorCosign, attachCertificate, fingerprint } from './core/bundle.js';
import { SUITES } from './core/crypto.js';
import { verifyBundle, POINTS } from './core/verify.js';
import { ATTACKS } from './core/tamper.js';
import { FORMAT } from './core/bundle.js';
import { toEpcis, fromEpcis, isEpcis } from './core/epcis.js';
import { shareLink, shareFromHash, decodeShare, QR_MAX_CHARS } from './core/share.js';
import { LANGS, t, setLang, getLang, detectLang, translateDom } from './i18n/index.js';

const $ = (s) => document.querySelector(s);
const reg = buildRegistry();
const STORE = 'pcd.currentBundle';
const LANG_STORE = 'pcd.lang';

setLang(detectLang(location.search, localStorage.getItem(LANG_STORE), navigator.languages ?? []));
document.documentElement.lang = getLang();
translateDom(document);
initHero(document);
for (const [code, name] of Object.entries(LANGS)) {
  $('#lang').insertAdjacentHTML('beforeend', `<option value="${code}"${code === getLang() ? ' selected' : ''}>${name}</option>`);
}
$('#lang').addEventListener('change', (e) => {
  localStorage.setItem(LANG_STORE, e.target.value);
  const url = new URL(location.href);
  url.searchParams.set('lang', e.target.value);
  location.assign(url);
});

let bundle = load();          // the bundle being built in steps 1-3
let original = null;          // the last bundle loaded into the verifier, before any attack
let loadedFrom = null;        // which version of `bundle` the verifier last picked up

// ---------- helpers ----------
// Bundles saved by an older format version are dropped rather than shown as forged.
function load() { try { const b = JSON.parse(localStorage.getItem(STORE)); return b?.format === FORMAT ? b : null; } catch { return null; } }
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
  // Entering the check screen shows the latest catch and checks it straight away.
  if (name === 'verify' && bundle && JSON.stringify(bundle) !== loadedFrom) {
    loadedFrom = JSON.stringify(bundle);
    loadIntoVerifier(bundle);
    if (bundle.inspectorSig) runVerify();
  }
}
$('#tabs').addEventListener('click', (e) => { if (e.target.dataset.tab) showTab(e.target.dataset.tab); });

// ---------- selects ----------
for (const v of Object.values(reg.vessels)) {
  $('#vessel-select').insertAdjacentHTML('beforeend',
    `<option value="${v.id}">${v.id} · ${esc(v.name)} · ${SUITES[v.suite].label}${v.licence !== 'active' ? ' · ' + t('ui.licence', { status: v.licence }) : ''}</option>`);
}
for (const [code, name] of Object.entries(SPECIES)) {
  $('#species-select').insertAdjacentHTML('beforeend', `<option value="${code}">${code} · ${esc(name)}</option>`);
}
for (const i of Object.values(reg.inspectors)) {
  $('#inspector-select').insertAdjacentHTML('beforeend', `<option value="${i.id}">${i.id} · ${esc(i.name)} · ${SUITES[i.suite].label}</option>`);
}
for (const x of Object.values(reg.exporters)) {
  $('#exporter-select').insertAdjacentHTML('beforeend', `<option value="${x.id}">${x.id} · ${esc(x.name)}</option>`);
}
$('#capture-form').catchTime.value = localNow();

// ---------- 1. capture ----------
function setDemoPosition() {
  const f = $('#capture-form');
  f.lat.value = '-12.6200'; f.lon.value = '-77.0500';
  $('#gps-status').textContent = t('ui.demoPos');
}
$('#use-demo-pos').addEventListener('click', setDemoPosition);
$('#use-gps').addEventListener('click', () => {
  const st = $('#gps-status');
  if (!navigator.geolocation) { st.textContent = t('ui.noGpsSupport'); return; }
  st.textContent = t('ui.asking');
  navigator.geolocation.getCurrentPosition(
    (p) => {
      const f = $('#capture-form');
      f.lat.value = p.coords.latitude.toFixed(4); f.lon.value = p.coords.longitude.toFixed(4);
      st.textContent = t('ui.gpsFix', { m: Math.round(p.coords.accuracy) });
    },
    (err) => { st.textContent = t('ui.noFix', { error: err.message }); },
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
  original = null; loadedFrom = null; $('#bundle-json').value = '';
  $('#landing-form').landedWeightKg.value = ''; $('#landing-form').landingTime.value = '';
  $('#cert-form').exportWeightKg.value = '';
  $('#landing-out').innerHTML = ''; $('#anchor-out').innerHTML = '';
  $('#capture-out').innerHTML = `
    <div class="card ok">
      ${t('ui.signed', { id: vessel.id, suite: SUITES[vessel.suite].label, took })}
      <dl>
        <dt>${t('ui.record')}</dt><dd>${record.recordId} · ${record.species.asfis} · ${record.declaredWeightKg} kg</dd>
        <dt>${t('ui.deviceKey')}</dt><dd><code>${bundle.fisherSig.keyId}</code></dd>
        <dt>${t('ui.signature')}</dt><dd><code>${short(bundle.fisherSig.sig, 48)}</code> (${atob(bundle.fisherSig.sig).length} bytes)</dd>
      </dl>
      <button class="primary" data-go="landing">${t('ui.nextLanding')}</button>
    </div>`;
}
$('#capture-form').addEventListener('submit', (e) => { e.preventDefault(); capture(); });

// ---------- 2. landing ----------
function renderLandingSummary() {
  const box = $('#landing-summary');
  if (!bundle) { box.textContent = t('ui.signFirst'); box.className = 'card muted'; return; }
  const r = bundle.record;
  box.className = 'card';
  box.innerHTML = t('ui.summary', { id: esc(r.recordId), vessel: esc(r.vesselId), species: esc(r.species.name), kg: esc(r.declaredWeightKg) });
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
  if (!bundle?.fisherSig) { alert(t('ui.signFirst')); return; }
  const f = $('#landing-form');
  const insp = reg.inspectors[f.inspectorId.value];
  const t0 = performance.now();
  bundle = inspectorCosign({ format: bundle.format, record: bundle.record, fisherSig: bundle.fisherSig },
    { inspectorId: insp.id, port: f.port.value, landedWeightKg: f.landedWeightKg.value, landingTime: toIso(f.landingTime.value) },
    insp._demoKey);
  const took = ms(t0);
  save();
  $('#landing-out').innerHTML = `
    <div class="card ok">${t('ui.cosigned', { id: insp.id, suite: SUITES[insp.suite].label, took, kg: bundle.landing.landedWeightKg, port: esc(bundle.landing.port) })}
      <br><button class="primary" data-go="anchor">${t('ui.nextAnchor')}</button></div>`;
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
  if (!bundle?.inspectorSig) { alert(t('ui.cosignFirst')); return; }
  const f = $('#cert-form');
  const { anchor, exporterSig, ...rest } = bundle;
  const exporter = reg.exporters[f.exporterId.value];
  bundle = attachCertificate(rest, { destination: f.destination.value, exporterId: exporter.id, exportWeightKg: f.exportWeightKg.value }, exporter._demoKey);
  save();
  $('#anchor-out').innerHTML = `<div class="card">${t('ui.certAttached')}<br><code class="wrap">${fingerprint(bundle)}</code></div>`;
  $('#anchor-btn').disabled = false;
}
$('#cert-form').addEventListener('submit', (e) => { e.preventDefault(); certify(); });

async function anchor() {
  const btn = $('#anchor-btn');
  btn.disabled = true;
  const fp = fingerprint(bundle);
  $('#anchor-out').innerHTML = `<div class="card">${t('ui.sending', { fp: short(fp, 20) })}</div>`;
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
    $('#anchor-out').innerHTML = `<div class="card bad">${t('ui.anchorFailed', { detail: esc(detail) })}</div>`;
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
        ${t('ui.anchored', { took: esc(bundle.anchor.anchoredIn ?? '') })}
        <dl>
          <dt>${t('ui.fingerprint')}</dt><dd><code class="wrap">${bundle.anchor.fingerprint}</code></dd>
          <dt>${t('ui.transaction')}</dt><dd><a href="${url}" target="_blank" rel="noopener"><code>${short(bundle.anchor.txHash, 24)}</code></a> · ledger ${bundle.anchor.ledger}</dd>
        </dl>
        <button class="primary" data-go="verify">${t('ui.nextVerify')}</button>
      </div>
      <figure><img src="${qr}" alt="QR code to the transaction on Stellar Expert" /><figcaption>${t('ui.scan')}</figcaption></figure>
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
  try { b = JSON.parse($('#bundle-json').value); } catch (e) { alert(t('ui.badJson', { error: e.message })); return; }
  if (!original) original = JSON.parse(JSON.stringify(b));
  $('#verdict').innerHTML = `<div class="banner idle">${t('ui.verifying')}</div>`;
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
  let r;
  try { r = verifyBundle(b, reg, lookup); } catch { $('#verdict').innerHTML = ''; alert(t('ui.badBundle')); return; }
  const took = ms(t0);
  drawLine(r.points);
  const text = t(`ui.${r.verdict}`);
  $('#verdict').innerHTML = `<div class="banner ${r.verdict}">${text}<small>${t('ui.checkedIn', { took })} ${lookup ? t('ui.withLookup') : ''}</small></div>`;
  $('#findings').innerHTML = r.points.map((p) => `
    <div class="finding ${p.status}">
      <h4>${p.id}. ${esc(p.title)} <span class="tag ${p.status}">${t(`ui.${p.status}`)}</span></h4>
      <p class="muted">${esc(p.threat)}</p>
      <ul>${p.findings.map((f) => `<li class="${f.status}">${esc(f.text)}</li>`).join('')}</ul>
    </div>`).join('');
}
$('#verify-btn').addEventListener('click', runVerify);
$('#load-current').addEventListener('click', () => { if (bundle) loadIntoVerifier(bundle); else alert(t('ui.noBundle')); });
$('#reset-btn').addEventListener('click', () => { if (original) { $('#bundle-json').value = JSON.stringify(original, null, 2); runVerify(); } });
$('#file-in').addEventListener('change', async (e) => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    loadIntoVerifier(isEpcis(data) ? fromEpcis(data) : data);
    runVerify();
  } catch (err) { alert(err.code ? t(`ui.${err.code}`) : t('ui.badFile', { error: err.message })); }
});
function download(data, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = name;
  a.click();
}
const fileName = () => `catch-${(bundle?.record?.recordId ?? 'bundle').toLowerCase()}`;
$('#download-btn').addEventListener('click', () => {
  download($('#bundle-json').value || JSON.stringify(bundle, null, 2), `${fileName()}.json`);
});
$('#epcis-btn').addEventListener('click', () => {
  let doc;
  try {
    const text = $('#bundle-json').value;
    doc = toEpcis(text ? JSON.parse(text) : bundle);
  } catch { alert(t('ui.nothingToExport')); return; }
  download(JSON.stringify(doc, null, 2), `${fileName()}.epcis.json`);
});

$('#attacks').innerHTML = ATTACKS.map((a) =>
  `<button class="attack" data-attack="${a.id}"><span class="pt">${a.point}</span>${esc(a.label)}</button>`).join('');
$('#attacks').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-attack]'); if (!btn) return;
  if (!original) { alert(t('ui.verifyFirst')); return; }
  const atk = ATTACKS.find((a) => a.id === btn.dataset.attack);
  try {
    $('#bundle-json').value = JSON.stringify(atk.run(original), null, 2);
  } catch (err) { alert(t('ui.incompleteAttack', { error: err.message })); return; }
  runVerify();
});

// ---------- share for checking ----------
async function share() {
  let b;
  const text = $('#bundle-json').value;
  try { b = text ? JSON.parse(text) : bundle; } catch (e) { alert(t('ui.badJson', { error: e.message })); return; }
  if (!b?.record) { alert(t('ui.nothingToShare')); return; }
  const link = await shareLink(b, location);
  const qr = link.length <= QR_MAX_CHARS
    ? `<figure><img src="${await QRCode.toDataURL(link, { margin: 1, width: 260, errorCorrectionLevel: 'L' })}" alt="${esc(t('ui.shareQr'))}" /><figcaption>${t('ui.shareQr')}</figcaption></figure>`
    : `<p class="muted">${t('ui.shareTooLong')}</p>`;
  $('#share-out').innerHTML = `
    <div class="card share">
      <p>${t('ui.shareTitle')}</p>
      ${qr}
      <input id="share-link" readonly value="${esc(link)}" aria-label="${esc(t('h.share'))}" />
      <button id="copy-share" class="ghost">${t('ui.copy')}</button> <span id="copy-status" class="muted"></span>
    </div>`;
  $('#copy-share').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(link); $('#copy-status').textContent = t('ui.copied'); }
    catch { $('#share-link').select(); $('#copy-status').textContent = t('ui.copyFailed'); }
  });
}
$('#share-btn').addEventListener('click', share);

/** Opening a shared link goes straight to the check screen with that catch. */
async function openShared() {
  const payload = shareFromHash(location.hash);
  if (!payload) return;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'verify'));
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x.id === 'tab-verify'));
  try {
    const shared = await decodeShare(payload);
    loadedFrom = JSON.stringify(bundle); // keep the visitor's own catch from replacing the shared one
    loadIntoVerifier(shared);
    $('#share-out').innerHTML = `<div class="card">${t('ui.sharedOpened')}</div>`;
    await runVerify();
  } catch (e) {
    $('#share-out').innerHTML = `<div class="card bad">${t('ui.badShare', { error: esc(e.message) })}</div>`;
  }
  $('#demo')?.scrollIntoView?.();
}
window.addEventListener('hashchange', openShared);
openShared();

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
  $('#demo').scrollIntoView?.();
});

// restore state after a reload
if (bundle?.record) {
  $('#capture-out').innerHTML = `<div class="card">${t('ui.restored', { id: esc(bundle.record.recordId) })}</div>`;
}
