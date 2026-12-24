// The animated demo as a pure function of time: render(t) draws second t.
// video/render.mjs steps through it frame by frame, so the output is deterministic.
// Preview in a browser with ?play=1 (and ?lang=es or ?lang=pt).

import { TEXT } from './text.js';

export const DURATION = 34;
const params = new URLSearchParams(location.search);
const L = TEXT[params.get('lang')] ?? TEXT.en;

const C = { night: '#0c2f4a', night2: '#154565', deep: '#08243a', hull: '#0b7a80', foam: '#edf5f5', paper: '#ffffff', lamp: '#ffc531', ok: '#17774b', bad: '#c2261d', squid: '#d8574b', line: '#c5dada', muted: '#45637a', sky: '#a8c3d4' };
const NS = 'http://www.w3.org/2000/svg';
const stage = document.getElementById('stage');

function el(tag, attrs = {}, parent = stage, text) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  parent.appendChild(node);
  return node;
}
const set = (node, attrs) => { for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v); };
const clamp = (x) => Math.max(0, Math.min(1, x));
const p = (t, a, b) => clamp((t - a) / (b - a));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const out = (x) => 1 - (1 - x) ** 3;
const back = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const lerp = (a, b, x) => a + (b - a) * x;
const rand = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
const show = (node, o) => set(node, { opacity: clamp(o).toFixed(3) });

/* ---------- defs ---------- */
const defs = el('defs');
const glow = el('radialGradient', { id: 'glow' }, defs);
el('stop', { offset: '0', 'stop-color': C.lamp, 'stop-opacity': '.75' }, glow);
el('stop', { offset: '1', 'stop-color': C.lamp, 'stop-opacity': '0' }, glow);
const skyGrad = el('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
el('stop', { offset: '0', 'stop-color': C.deep }, skyGrad);
el('stop', { offset: '1', 'stop-color': C.night2 }, skyGrad);

/* ---------- sky, stars, sea ---------- */
el('rect', { width: 1280, height: 720, fill: 'url(#sky)' });
const stars = Array.from({ length: 70 }, (_, i) => el('circle', { cx: rand(i) * 1400, cy: rand(i + 99) * 380 + 10, r: rand(i + 7) * 1.5 + 0.5, fill: '#fff' }));
const world = el('g');
const squids = [];
const waves = [];
function wavePath(y, amp, len, shift) {
  let d = `M${-len * 2 + shift} ${y}`;
  for (let x = -len * 2; x < 5400; x += len) d += `q${len / 4} ${-amp} ${len / 2} 0t${len / 2} 0`;
  return `${d}V760H${-len * 2 + shift}Z`;
}
const seaBack = el('path', { fill: '#0f4a63' }, world);
waves.push([seaBack, 548, 14, 160, 26]);

/* ---------- station 1: the boat ---------- */
const boat = el('g', {}, world);
el('path', { d: 'M150 500h470l-58 72H210z', fill: C.hull }, boat);
el('path', { d: 'M150 500h470l-9 12H160z', fill: C.bad }, boat);
el('path', { d: 'M250 500v-76h86v76', fill: C.night2, stroke: C.sky, 'stroke-width': 4 }, boat);
el('rect', { x: 268, y: 440, width: 22, height: 20, fill: C.lamp }, boat);
el('path', { d: 'M420 500V300M180 365L420 318l215 55', fill: 'none', stroke: C.sky, 'stroke-width': 4, 'stroke-linecap': 'round' }, boat);
el('text', { x: 345, y: 550, fill: '#fff', 'font-size': 30, class: 'd', 'letter-spacing': 2 }, boat, 'PU-21843-CM');
const lamps = [[205, 372], [265, 360], [325, 349], [382, 337], [468, 342], [525, 356], [590, 372]].map(([x, y]) => {
  const g = el('g', {}, boat);
  const halo = el('circle', { cx: x, cy: y, r: 46, fill: 'url(#glow)' }, g);
  el('circle', { cx: x, cy: y, r: 9, fill: C.lamp }, g);
  return { g, halo };
});

/* ---------- station 2: the dock ---------- */
const dock = el('g', { transform: 'translate(1280 0)' }, world);
el('rect', { x: 40, y: 540, width: 700, height: 22, fill: '#6b4a34' }, dock);
for (let x = 70; x < 740; x += 110) el('rect', { x, y: 560, width: 18, height: 170, fill: '#4f3626' }, dock);
el('path', { d: 'M230 540l22-44h236l22 44z', fill: C.sky }, dock);
const crate = el('g', {}, dock);
el('rect', { x: 290, y: 396, width: 160, height: 100, rx: 6, fill: C.hull }, crate);
el('path', { d: 'M290 430h160M290 463h160', stroke: C.night, 'stroke-width': 5 }, crate);
for (const [x, y, r] of [[322, 392, -20], [368, 384, 8], [414, 390, 24]]) {
  el('path', { d: 'M0-34C14-18 16 4 10 16H-10C-16 4-14-18 0-34Z', fill: C.squid, transform: `translate(${x} ${y}) rotate(${r})` }, crate);
}
el('rect', { x: 560, y: 380, width: 170, height: 92, rx: 12, fill: C.paper }, dock);
el('rect', { x: 638, y: 472, width: 14, height: 68, fill: C.sky }, dock);
const scaleText = el('text', { x: 645, y: 442, fill: C.night, 'font-size': 52, 'text-anchor': 'middle', class: 'd' }, dock, '0 kg');

/* ---------- station 3: export ---------- */
const port = el('g', { transform: 'translate(2560 0)' }, world);
el('path', { d: 'M40 510h700l-50 80H100z', fill: '#31506a' }, port);
el('path', { d: 'M40 510h700l-8 12H48z', fill: C.bad }, port);
[[120, 450, C.hull], [222, 450, C.squid], [324, 450, C.lamp], [426, 450, C.hull], [171, 390, C.lamp], [273, 390, C.hull], [375, 390, C.squid]].forEach(([x, y, f]) => {
  el('rect', { x, y, width: 98, height: 58, rx: 4, fill: f }, port);
  el('path', { d: `M${x + 24} ${y + 8}v42M${x + 49} ${y + 8}v42M${x + 74} ${y + 8}v42`, stroke: C.night, 'stroke-width': 4, opacity: 0.35 }, port);
});
el('path', { d: 'M620 510V400h70v110', fill: C.paper }, port);
el('path', { d: 'M638 418h34M638 438h34', stroke: C.night, 'stroke-width': 8 }, port);

/* ---------- station 4: the buyer's shore ---------- */
const shore = el('g', { transform: 'translate(3840 0)' }, world);
for (let i = 0; i < 9; i++) {
  const h = 60 + rand(i + 3) * 90;
  el('rect', { x: 30 + i * 84, y: 556 - h, width: 70, height: h, fill: '#123b58' }, shore);
  for (let j = 0; j < 3; j++) el('rect', { x: 44 + i * 84 + (j % 2) * 26, y: 574 - h + j * 24, width: 12, height: 10, fill: C.lamp, opacity: rand(i * 5 + j) > 0.45 ? 0.8 : 0.1 }, shore);
}

/* ---------- front water and squid ---------- */
const seaFront = el('path', { fill: '#0a3851', opacity: 0.96 }, world);
waves.push([seaFront, 588, 12, 130, -38]);
for (let i = 0; i < 16; i++) {
  const g = el('g', {}, world);
  el('path', { d: 'M38 0C20-13-8-14-22-8V8C-8 14 20 13 38 0Z', fill: C.squid }, g);
  el('path', { d: 'M26-4L44-18 34 0 44 18 26 4Z', fill: C.squid }, g);
  const arms = el('path', { fill: 'none', stroke: C.squid, 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
  el('circle', { cx: -14, cy: -3, r: 3, fill: '#fff' }, g);
  squids.push({ g, arms, x: i * 330 + rand(i) * 140, y: 628 + rand(i + 50) * 60, s: 0.6 + rand(i + 20) * 0.5 });
}

/* ---------- captions ---------- */
function caption(title, sub, y = 92) {
  const g = el('g');
  el('text', { x: 64, y, fill: '#fff', 'font-size': 60, class: 'd' }, g, title);
  el('text', { x: 66, y: y + 46, fill: C.sky, 'font-size': 26 }, g, sub);
  return g;
}
const captions = [
  [caption(L.seaTitle, L.seaSub), 5.8, 10.9],
  [caption(L.dockTitle, L.dockSub), 12.1, 15.5],
  [caption(L.exportTitle, L.exportSub), 16.7, 18.7],
  [caption(L.ledgerTitle, L.ledgerSub), 18.9, 20.5],
  [caption(L.buyerTitle, L.buyerSub), 21.7, 25.2],
  [caption(L.cheatTitle, L.cheatSub), 25.6, 29.6],
];

/* ---------- ledger ---------- */
const ledger = el('g');
const blocks = [0, 1, 2, 3].map((i) => {
  const x = 100 + i * 148;
  const g = el('g', {}, ledger);
  if (i) el('path', { d: `M${x - 34} 268h34`, stroke: C.lamp, 'stroke-width': 5 }, g);
  el('rect', { x, y: 228, width: 114, height: 80, rx: 12, fill: i === 3 ? C.lamp : C.night2, stroke: C.lamp, 'stroke-width': 3 }, g);
  el('text', { x: x + 57, y: 276, 'text-anchor': 'middle', 'font-size': 22, class: 'b', fill: i === 3 ? C.night : C.sky }, g, i === 3 ? 'a4df…9a' : ['7c1e…', 'b209…', 'e5f8…'][i]);
  return g;
});
const bits = 'a4df2fa226db5c633e32913d'.split('').map((ch) => el('text', { 'font-size': 24, class: 'b', fill: C.lamp, 'text-anchor': 'middle' }, stage, ch));
const ledgerLabel = el('text', { x: 601, y: 342, 'text-anchor': 'middle', 'font-size': 20, fill: C.sky }, ledger, L.ledgerName);

/* ---------- five checks ---------- */
const checks = L.checks.map((name, i) => {
  const x = 116 + i * 142;
  const g = el('g');
  if (i) el('path', { d: `M${x - 98} 260h54`, stroke: C.sky, 'stroke-width': 4, opacity: 0.5 }, g);
  const dot = el('g', {}, g);
  const circle = el('circle', { r: 40, fill: C.night2, stroke: C.sky, 'stroke-width': 4 }, dot);
  const mark = el('path', { fill: 'none', stroke: '#fff', 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, dot);
  el('text', { x, y: 336, 'text-anchor': 'middle', 'font-size': 19, class: 'b', fill: '#fff' }, g, name);
  return { g, dot, circle, mark, x };
});
const banner = el('g');
const bannerBox = el('rect', { x: 64, y: 362, width: 650, height: 56, rx: 10 }, banner);
const bannerText = el('text', { x: 389, y: 401, 'text-anchor': 'middle', 'font-size': 34, fill: '#fff', class: 'd', 'letter-spacing': 1 }, banner);

/* ---------- the ticket that travels ---------- */
const ticket = el('g');
el('rect', { x: 0, y: 0, width: 392, height: 500, rx: 20, fill: C.paper }, ticket);
const topBar = el('path', { d: 'M0 20A20 20 0 0 1 20 0H372A20 20 0 0 1 392 20Z', fill: C.ok }, ticket);
el('rect', { x: 26, y: 40, width: 232, height: 56, rx: 8, fill: 'none', stroke: C.night, 'stroke-width': 4 }, ticket);
el('text', { x: 142, y: 80, 'text-anchor': 'middle', 'font-size': 36, class: 'd', fill: C.night, 'letter-spacing': 2 }, ticket, 'PU-21843-CM');
function row(label, value, y) {
  const g = el('g', {}, ticket);
  el('text', { x: 26, y, 'font-size': 20, fill: C.muted }, g, label);
  const v = el('text', { x: 366, y, 'text-anchor': 'end', 'font-size': 22, class: 'b', fill: C.night }, g, value);
  el('path', { d: `M26 ${y + 16}H366`, stroke: C.line, 'stroke-width': 2 }, g);
  return { g, v };
}
const rSpecies = row(L.species, L.squid, 138);
const rPosition = row(L.position, L.place, 188);
const rWeight = row(L.weight, '120 kg', 250);
set(rWeight.v, { class: 'd', 'font-size': 46 });
const rLanded = row(L.landed, '117.6 kg', 308);
const rExport = row(L.exported, '111 kg', 358);
const seals = L.seals.map((name, i) => {
  const x = 76 + i * 120;
  const g = el('g', {}, ticket);
  const circle = el('circle', { r: 36, fill: C.ok }, g);
  el('circle', { r: 28, fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-dasharray': '5 5' }, g);
  const mark = el('path', { fill: 'none', stroke: '#fff', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
  const crack = el('path', { d: 'M-6-42L8-18-8 2 10 20-2 42', fill: 'none', stroke: C.paper, 'stroke-width': 7 }, g);
  const label = el('text', { x, y: 472, 'text-anchor': 'middle', 'font-size': 18, class: 'b', fill: C.night }, ticket, name);
  return { g, circle, mark, crack, label, x };
});

const CHECK = 'M-15 1l10 11 21-22';
const CROSS = 'M-12-12l24 24M12-12l-24 24';
const BANG = 'M0-17v20M0 14v2';

/* ---------- intro: the problem ---------- */
const intro = el('g');
el('rect', { width: 1280, height: 720, fill: C.night }, intro);
const introTitle = el('text', { x: 640, y: 170, 'text-anchor': 'middle', 'font-size': 84, class: 'd', fill: '#fff' }, intro, L.introTitle);
const table = el('g', {}, intro);
el('rect', { x: 190, y: 270, width: 900, height: 190, rx: 18, fill: C.paper }, table);
el('path', { d: 'M190 338H1090', stroke: C.line, 'stroke-width': 3 }, table);
[[230, L.boat], [520, L.species], [890, L.weight]].forEach(([x, s]) => el('text', { x, y: 314, 'font-size': 22, fill: C.muted }, table, s));
el('text', { x: 230, y: 412, 'font-size': 32, class: 'b', fill: C.night }, table, 'PU-21843-CM');
el('text', { x: 520, y: 412, 'font-size': 32, class: 'b', fill: C.night }, table, L.squid);
const cell = el('rect', { x: 872, y: 368, width: 188, height: 66, rx: 8, fill: 'none', stroke: C.hull, 'stroke-width': 4 }, table);
const cellText = el('text', { x: 966, y: 418, 'text-anchor': 'middle', 'font-size': 50, class: 'd', fill: C.night }, table, '120 kg');
const cursor = el('path', { d: 'M0 0V38L10 29L17 45L25 41L18 26H31Z', fill: '#fff', stroke: C.night, 'stroke-width': 3 }, intro);
const ripple = el('circle', { fill: 'none', stroke: C.lamp, 'stroke-width': 5 }, intro);
const toast = el('g', {}, intro);
el('rect', { x: 490, y: 490, width: 300, height: 58, rx: 29, fill: C.ok }, toast);
el('text', { x: 640, y: 528, 'text-anchor': 'middle', 'font-size': 26, class: 'b', fill: '#fff' }, toast, L.saved);
const nobody = el('text', { x: 640, y: 628, 'text-anchor': 'middle', 'font-size': 40, class: 'b', fill: C.lamp }, intro, L.nobody);

/* ---------- end card ---------- */
const end = el('g');
el('rect', { width: 1280, height: 720, fill: C.night }, end);
el('circle', { cx: 640, cy: 130, r: 130, fill: 'url(#glow)' }, end);
el('path', { d: 'M572 150h136l-26 38h-84zM637 66h7v82h-7zM650 76l46 60h-46z', fill: C.lamp }, end);
el('text', { x: 640, y: 322, 'text-anchor': 'middle', 'font-size': 130, class: 'd', fill: '#fff' }, end, 'Provable Catch');
el('text', { x: 640, y: 388, 'text-anchor': 'middle', 'font-size': 32, fill: C.foam }, end, L.tagline);
el('rect', { x: 340, y: 440, width: 600, height: 76, rx: 12, fill: C.lamp }, end);
el('text', { x: 640, y: 490, 'text-anchor': 'middle', 'font-size': 30, class: 'b', fill: C.night }, end, 'provable-catch-demo.vercel.app');
el('text', { x: 640, y: 580, 'text-anchor': 'middle', 'font-size': 26, class: 'b', fill: '#fff' }, end, L.open);
el('text', { x: 640, y: 660, 'text-anchor': 'middle', 'font-size': 20, fill: C.sky }, end, L.fineprint);
const veil = el('rect', { width: 1280, height: 720, fill: C.night });

export function render(t) {
  const camera = 1280 * (ease(p(t, 11, 12.4)) + ease(p(t, 15.6, 17)) + ease(p(t, 20.6, 22)));
  set(world, { transform: `translate(${-camera} 0)` });
  stars.forEach((s, i) => set(s, { opacity: 0.25 + 0.5 * Math.abs(Math.sin(t * (0.5 + rand(i)) + i)), cx: ((rand(i) * 1400 - camera * 0.06) % 1400 + 1400) % 1400 }));
  for (const [node, y, amp, len, speed] of waves) set(node, { d: wavePath(y, amp, len, (t * speed) % len) });
  set(boat, { transform: `translate(0 ${Math.sin(t * 1.9) * 7}) rotate(${Math.sin(t * 1.3) * 1.1} 385 540)` });
  lamps.forEach(({ g, halo }, i) => {
    const on = out(p(t, 5.5 + i * 0.16, 5.9 + i * 0.16));
    show(g, 0.15 + 0.85 * on);
    set(halo, { r: 46 * on + Math.sin(t * 5 + i) * 3 });
  });
  squids.forEach(({ g, arms, x, y, s }, i) => {
    set(g, { transform: `translate(${x + Math.sin(t * 0.7 + i) * 50 - t * 9} ${y + Math.sin(t * 2 + i) * 7}) scale(${s})` });
    const w = Math.sin(t * 7 + i) * 8;
    set(arms, { d: `M-20-6q-14 ${w} -30 ${w / 2}M-20 0q-18 ${-w} -36 0M-20 6q-14 ${w} -30 ${-w / 2}` });
  });
  scaleText.textContent = `${(117.6 * out(p(t, 12.3, 13.4))).toFixed(1)} kg`;
  set(crate, { transform: `translate(0 ${-130 * (1 - out(p(t, 12, 12.7)))})` });

  for (const [g, a, b] of captions) {
    const o = Math.min(p(t, a, a + 0.45), 1 - p(t, b - 0.3, b));
    show(g, o);
    set(g, { transform: `translate(0 ${18 * (1 - out(p(t, a, a + 0.6)))})` });
  }

  const cheating = t >= 25.6;
  const shake = t > 25.6 && t < 26.3 ? Math.sin(t * 90) * 9 * (1 - p(t, 25.6, 26.3)) : 0;

  // ticket
  const arrive = out(p(t, 6.3, 7.1));
  set(ticket, { transform: `translate(${lerp(1320, 824, arrive) + shake} 110)` });
  show(ticket, arrive);
  show(rSpecies.g, p(t, 7, 7.3));
  show(rPosition.g, p(t, 7.3, 7.6));
  show(rWeight.g, p(t, 7.6, 7.9));
  show(rLanded.g, p(t, 13.2, 13.7));
  show(rExport.g, p(t, 17, 17.5));
  const fake = Math.round(lerp(120, 420, out(p(t, 25.6, 26.2))));
  rWeight.v.textContent = `${cheating ? fake : 120} kg`;
  set(rWeight.v, { fill: cheating ? C.bad : C.night });
  set(topBar, { fill: cheating ? C.bad : C.ok });
  [8.6, 14, 17.8].forEach((at, i) => {
    const s = seals[i];
    const k = p(t, at, at + 0.45);
    const broken = t >= 26.1 + i * 0.2;
    const scale = k === 0 ? 0 : lerp(2.6, 1, back(k));
    set(s.g, { transform: `translate(${s.x} 416) scale(${scale}) rotate(${broken ? (i % 2 ? 14 : -14) : -6})` });
    show(s.g, p(t, at, at + 0.15));
    show(s.label, p(t, at + 0.2, at + 0.5));
    set(s.circle, { fill: broken ? C.bad : C.ok });
    set(s.mark, { d: broken ? CROSS : CHECK });
    set(s.label, { fill: broken ? C.bad : C.night });
    show(s.crack, broken ? 1 : 0);
  });

  // ledger and fingerprint
  show(ledger, Math.min(p(t, 17.6, 18.1), 1 - p(t, 20.4, 20.8)));
  show(ledgerLabel, p(t, 19, 19.4));
  set(blocks[3], { transform: `translate(${160 * (1 - out(p(t, 19.3, 19.9)))} 0)` });
  show(blocks[3], p(t, 19.3, 19.6));
  show(blocks[3].querySelector('text'), p(t, 19.75, 20.05));
  bits.forEach((b, i) => {
    const k = ease(p(t, 18.1 + i * 0.035, 19 + i * 0.035));
    set(b, { x: lerp(900 + (i % 12) * 22, 601, k), y: lerp(430 + Math.floor(i / 12) * 26, 272, k) - Math.sin(k * Math.PI) * (90 + rand(i) * 60) });
    show(b, k > 0 && k < 1 ? 1 : 0);
  });

  // the five checks: honest catch first, then the same result the real verifier gives
  const checkIn = Math.min(p(t, 21.8, 22.2), 1 - p(t, 29.6, 29.9));
  checks.forEach((c, i) => {
    show(c.g, checkIn);
    const lit = p(t, 22.4 + i * 0.34, 22.75 + i * 0.34);
    let state = lit > 0 ? 'ok' : 'idle';
    if (t >= 25.9 + i * 0.16) state = i === 0 ? 'ok' : i === 1 ? 'warn' : 'bad';
    const pop = 1 + 0.22 * Math.sin(Math.PI * (t >= 25.9 ? p(t, 25.9 + i * 0.16, 26.3 + i * 0.16) : lit));
    set(c.dot, { transform: `translate(${c.x + (state === 'bad' ? shake : 0)} 260) scale(${pop})` });
    set(c.circle, { fill: { idle: C.night2, ok: C.ok, warn: C.lamp, bad: C.bad }[state], stroke: { idle: C.sky, ok: C.ok, warn: C.lamp, bad: C.bad }[state] });
    set(c.mark, { d: { idle: '', ok: CHECK, warn: BANG, bad: CROSS }[state], stroke: state === 'warn' ? C.night : '#fff' });
  });
  const tampered = t >= 26.6;
  show(banner, (tampered ? p(t, 26.6, 26.9) : Math.min(p(t, 24.2, 24.6), 1 - p(t, 25.6, 25.9))) * (1 - p(t, 29.6, 29.9)));
  set(bannerBox, { fill: tampered ? C.bad : C.ok });
  bannerText.textContent = tampered ? L.tampered : L.verified;

  // intro
  show(intro, 1 - p(t, 5, 5.6));
  set(introTitle, { transform: `translate(0 ${10 * (1 - out(p(t, 0, 0.8)))})` });
  show(table, p(t, 0.6, 1.1));
  set(table, { transform: `translate(0 ${40 * (1 - out(p(t, 0.6, 1.3)))})` });
  const move = ease(p(t, 1.4, 2.4));
  set(cursor, { transform: `translate(${lerp(1140, 992, move)} ${lerp(640, 408, move)}) scale(${t > 2.45 && t < 2.6 ? 0.85 : 1})` });
  show(cursor, Math.min(p(t, 1.3, 1.6), 1 - p(t, 3.9, 4.2)));
  const r = p(t, 2.45, 2.95);
  set(ripple, { cx: 992, cy: 408, r: 8 + 54 * r });
  show(ripple, r > 0 && r < 1 ? 1 - r : 0);
  cellText.textContent = `${Math.round(lerp(120, 420, ease(p(t, 2.6, 3.3))))} kg`;
  set(cell, { stroke: t > 2.45 && t < 3.6 ? C.lamp : C.line });
  show(toast, p(t, 3.5, 3.8));
  set(toast, { transform: `translate(0 ${16 * (1 - back(p(t, 3.5, 4)))})` });
  show(nobody, p(t, 4, 4.4));

  show(end, p(t, 29.7, 30.3));
  show(veil, p(t, 33.5, DURATION));
}

await document.fonts.load('800 40px Display');
await document.fonts.load('400 20px Body');
await document.fonts.load('700 20px Body');
window.DURATION = DURATION;
window.render = render;
render(0);
if (params.has('play')) {
  const start = performance.now();
  const frame = (now) => { render(((now - start) / 1000) % DURATION); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
}
