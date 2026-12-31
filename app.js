(() => {
'use strict';
const TAU = Math.PI * 2, $ = s => document.querySelector(s);
const SOLIDS = Object.entries(GEO.solids);
const FACE_COUNTS = [...new Set(SOLIDS.map(([, s]) => s.faces))]; // 4, 6, 8, 12, 20
const BEATS_TOTAL = FACE_COUNTS.reduce((a, b) => a + b);
const BAR = 16;   // quarter notes in a normal row
const STEPS = 17; // longest row: one more, to drift against the others

/* ---------- parameters ---------- */
const DEFAULTS = {
  rev: 3, // version of saved settings, see load()
  bpm: 100, timing: 'step', fadeIn: 0.15, fadeOut: 1.5, solidSharp: 1.5, solidDepth: 1, opacitySpeed: 1.5, opacityDepth: 0.85,
  circleSpeed: 0.2, circleSync: 'free', wave: 'out', shape: 'sine', spread: 0.6, circleDepth: 0.95, fill: 0.08, backdrop: 0.06,
  lineSpeed: 0.07, lineDepth: 0.7,
  haze: 0.85, blur: 0.5, shade: 0.6, light: 0.5,
  accent: 0.6, kick: 0.25, width: 1.6, glow: 0.2, spin: 0, zoom: 1,
  steps: {
    tetra:  '0010001000100010',
    tetraS: '0010001000100010',
    cube:   '0010000010000010',
    cubeS:  '0001000001000001',
    octa:   '0000100000001000',
    octaS:  '1000000010000000',
    dodeca: '0010000000000010',
    icosa:  '0000000010000000',
  },
  // Steps each row plays before looping; shorter rows drift against the others.
  lengths: { tetra: 17, tetraS: BAR, cube: 17, cubeS: BAR, octa: 17, octaS: BAR, dodeca: BAR, icosa: BAR },
  elements: {
    circles: { on: true, accent: false, color: '#e6e8f5' },
    lines:   { on: true, accent: false, color: '#7c82a0' },
    tetra:   { on: true, accent: true, color: '#ff4d6a' },
    tetraS:  { on: true, accent: true, color: '#ff8a3d' },
    cube:    { on: true, accent: true, color: '#2fe08a' },
    cubeS:   { on: true, accent: true, color: '#b4f03c' },
    octa:    { on: true, accent: true, color: '#2fb8ff' },
    octaS:   { on: true, accent: true, color: '#3df0e6' },
    dodeca:  { on: true, accent: true, color: '#a45cff' },
    icosa:   { on: true, accent: true, color: '#ffc928' },
  },
};
const KEY = 'metatron-visualizer-v1';
const clone = o => JSON.parse(JSON.stringify(o));
for (const k in DEFAULTS.steps) DEFAULTS.steps[k] = DEFAULTS.steps[k].padEnd(STEPS, '0');
const P = clone(DEFAULTS);

const pct = v => Math.round(v * 100) + '%';
const CONTROLS = [
  { title: 'Tempo', items: [['bpm', 'BPM', 30, 220, 1, v => v]], tempo: true },
  { title: 'Sequencer', sequencer: true, items: [
    ['fadeIn', 'Fade in', 0, 2, 0.05, v => v.toFixed(2) + ' b'],
    ['fadeOut', 'Fade out', 0.1, 8, 0.1, v => v.toFixed(1) + ' b'] ] },
  { title: 'Elements', elements: true },
  { title: 'Platonic solids', items: [
    ['timing', 'Timing', { step: 'Step sequencer', poly: 'By face count, together', seq: 'By face count, one at a time' }],
    ['solidSharp', 'Fade shape', 0.3, 6, 0.1, v => v.toFixed(1)],
    ['solidDepth', 'Fade depth', 0, 1, 0.01, pct],
    ['opacitySpeed', 'Opacity LFO', 0, 6, 0.05, v => v.toFixed(2) + '×'],
    ['opacityDepth', 'Opacity depth', 0, 1, 0.01, pct] ] },
  { title: 'Circle waves', items: [
    ['wave', 'Direction', { out: 'Outward', in: 'Inward', sweep: 'Sweep across', spiral: 'Spiral', scatter: 'Scatter' }],
    ['shape', 'LFO shape', { sine: 'Sine', tri: 'Triangle', pulse: 'Pulse and decay' }],
    ['circleSync', 'LFO sync', { free: 'Free (use speed)', 1: 'Every beat', 2: 'Every 2 beats', 4: 'Every 4 beats', 8: 'Every 8 beats', 16: 'Every 16 beats' }],
    ['circleSpeed', 'LFO speed', 0, 3, 0.01, v => v.toFixed(2) + ' Hz'],
    ['spread', 'Wave spread', 0, 2, 0.01, v => v.toFixed(2)],
    ['circleDepth', 'Fade depth', 0, 1, 0.01, pct],
    ['fill', 'Fill', 0, 0.5, 0.01, pct],
    ['backdrop', 'Background', 0, 0.5, 0.01, pct] ] },
  { title: 'Connecting lines', items: [
    ['lineSpeed', 'LFO speed', 0, 2, 0.01, v => v.toFixed(2) + ' Hz'],
    ['lineDepth', 'Fade depth', 0, 1, 0.01, pct] ] },
  { title: 'Depth and light', items: [
    ['haze', 'Haze', 0, 1, 0.01, pct],
    ['blur', 'Blur', 0, 1, 0.01, pct],
    ['shade', 'Face shading', 0, 1, 0.01, pct],
    ['light', 'Light', 0, 1, 0.01, pct] ] },
  { title: 'Look', items: [
    ['accent', 'Accent', 0, 1, 0.01, pct],
    ['kick', 'Beat pulse', 0, 1, 0.01, pct],
    ['width', 'Line width', 0.5, 6, 0.1, v => v.toFixed(1)],
    ['glow', 'Glow', 0, 1, 0.01, pct],
    ['spin', 'Rotation', -60, 60, 1, v => v + '°/s'],
    ['zoom', 'Zoom', 0.4, 2.5, 0.01, pct] ] },
];

// Copy only known keys with valid values, so stale saves can't break the app.
const SPECS = Object.fromEntries(CONTROLS.flatMap(s => s.items || []).map(i => [i[0], i]));
function load(src) {
  for (const k in SPECS) {
    const v = src[k], [, , a, b] = SPECS[k];
    if (typeof a === 'object') { if (Object.hasOwn(a, v)) P[k] = String(v); }
    else if (Number.isFinite(v)) P[k] = Math.min(b, Math.max(a, v));
  }
  for (const k in P.steps)
    if (src.steps && /^[01]{16,17}$/.test(src.steps[k])) P.steps[k] = src.steps[k].padEnd(STEPS, '0');
  for (const k in P.lengths) {
    const n = src.lengths && src.lengths[k];
    if (Number.isInteger(n) && n >= 1 && n <= STEPS) P.lengths[k] = n;
    else if (src.steps) P.lengths[k] = BAR; // saved before rows had lengths
  }
  // Patterns saved before rev 2: move Star tetra and Cube two beats later, once.
  if (src.steps && !(src.rev >= 2))
    for (const k of ['tetra', 'cube']) {
      if (!/^[01]{16,17}$/.test(src.steps[k])) continue; // not from the save
      const n = P.lengths[k], loop = P.steps[k].slice(0, n), cut = n - 2 % n;
      P.steps[k] = loop.slice(cut) + loop.slice(0, cut) + P.steps[k].slice(n);
    }
  // Before rev 3: these three rows gain a silent beat, and Icosahedron plays all 16.
  if (src.steps && !(src.rev >= 3)) {
    for (const k of ['tetra', 'cube', 'octa']) {
      const n = P.lengths[k];
      if (n >= STEPS) continue;
      P.steps[k] = P.steps[k].slice(0, n) + '0' + P.steps[k].slice(n + 1);
      P.lengths[k] = n + 1;
    }
    P.lengths.icosa = BAR;
  }
  for (const k in P.elements) {
    const e = src.elements && src.elements[k];
    if (!e) continue;
    if (typeof e.on === 'boolean') P.elements[k].on = e.on;
    if (typeof e.accent === 'boolean') P.elements[k].accent = e.accent;
    if (/^#[0-9a-f]{6}$/i.test(e.color)) P.elements[k].color = e.color;
  }
}
try { load(JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* no saved settings */ }
let saveTimer;
function saveNow() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* storage blocked */ }
}
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { saveTimer = 0; saveNow(); }, 200); };
addEventListener('pagehide', () => { if (saveTimer) saveNow(); });

/* ---------- clock: phases accumulate, so changing a speed never jumps ---------- */
const clock = { beat: 0, opacity: 0, circle: 0, line: 0, angle: 0, playing: true };

/* ---------- sidebar ---------- */
const refresh = [], meters = {};
function h(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids); return e;
}
function control([key, label, a, b, step, fmt]) {
  const id = 'c-' + key, isSelect = typeof a === 'object';
  const lab = h('label', { htmlFor: id, textContent: label });
  if (isSelect) {
    const s = h('select', { id }, ...Object.entries(a).map(([value, t]) => h('option', { value, textContent: t })));
    s.onchange = () => { P[key] = s.value; sync(); };
    refresh.push(() => { s.value = P[key]; });
    return h('div', { className: 'row sel' }, lab, s);
  }
  const r = h('input', { id, type: 'range', min: a, max: b, step }), out = h('output', { htmlFor: id });
  r.oninput = () => { P[key] = +r.value; sync(); };
  r.ondblclick = () => { P[key] = DEFAULTS[key]; sync(); };
  r.title = 'Double-click to reset';
  refresh.push(() => {
    r.value = P[key]; out.textContent = fmt(P[key]);
    if (key === 'circleSpeed') r.disabled = P.circleSync !== 'free';
  });
  return h('div', { className: 'row' }, lab, r, out);
}
function elementRow(key) {
  const e = () => P.elements[key], s = GEO.solids[key];
  const name = s ? s.name : key === 'circles' ? 'Circles' : 'Lines';
  const color = h('input', { type: 'color', ariaLabel: name + ' color' });
  color.oninput = () => { e().color = color.value; sync(); };
  const acc = h('button', { textContent: 'Accent', ariaLabel: 'Accent ' + name });
  acc.onclick = () => { e().accent = !e().accent; sync(); };
  const on = h('button', { textContent: 'Show', ariaLabel: 'Show ' + name });
  on.onclick = () => { e().on = !e().on; sync(); };
  const bar = meters[key] = h('i');
  const note = h('small');
  const row = h('div', { className: 'el' }, color,
    h('div', {}, h('div', { className: 'name' }, name, note),
      h('div', { className: 'meter' }, bar)), acc, on);
  refresh.push(() => {
    color.value = e().color; bar.style.background = e().color;
    acc.ariaPressed = String(e().accent); on.ariaPressed = String(e().on);
    row.classList.toggle('off', !e().on);
    if (s) note.textContent = P.timing === 'step' ? P.steps[key].slice(0, P.lengths[key]).replaceAll('0', '').length + ' of ' + P.lengths[key] : s.faces + ' beats';
  });
  return row;
}
/* ---------- step sequencer: a row per shape, a column per quarter note ---------- */
const rows = {}; // step buttons of each shape
function setStep(key, i, on) {
  P.steps[key] = P.steps[key].slice(0, i) + (on ? '1' : '0') + P.steps[key].slice(i + 1);
  P.timing = 'step'; // editing the pattern switches the sequencer on
  sync();
}
// Cut the loop at step i, or if i is already cut, bring steps back up to it.
function cutAt(key, i) {
  const n = i < P.lengths[key] ? i : i + 1;
  if (n < 1) return; // a row keeps at least one step
  P.lengths[key] = n;
  P.timing = 'step';
  sync();
}
function sequencer() {
  const grid = h('div', { className: 'seq' });
  let last = { time: 0 }; // previous press, to spot double-clicks and double-taps
  let paint = null; // while dragging: the value being painted, and its row
  for (const [key, s] of SOLIDS) {
    const dot = h('i'), cells = rows[key] = [];
    const row = h('div', { className: 'steps', role: 'group', ariaLabel: s.name + ' steps' });
    for (let i = 0; i < STEPS; i++) {
      const c = h('button', { className: 'step', tabIndex: i ? -1 : 0 });
      const flip = () => { if (i < P.lengths[key]) setStep(key, i, P.steps[key][i] !== '1'); };
      const press = () => { // true if it was a single press
        const now = performance.now();
        if (last.cell === c && now - last.time < 400) {
          P.steps[key] = last.steps; // undo the first press
          last = { time: 0 };
          cutAt(key, i);
          return false;
        }
        last = { cell: c, time: now, steps: P.steps[key] };
        flip();
        return true;
      };
      c.onpointerdown = e => {
        if (e.pointerType === 'touch' || e.button) return; // touch taps arrive as clicks, so swipes still scroll
        e.preventDefault();
        paint = press() && i < P.lengths[key] ? { key, on: P.steps[key][i] === '1' } : null;
      };
      c.onpointerenter = e => {
        if (paint && !(e.buttons & 1)) paint = null;
        if (paint && paint.key === key && i < P.lengths[key] && (P.steps[key][i] === '1') !== paint.on) setStep(key, i, paint.on);
      };
      c.onclick = e => { if (e.pointerType === 'touch') press(); else if (!e.detail) flip(); };
      c.onkeydown = e => {
        if (e.key === 'Delete' || e.key === 'x') cutAt(key, i);
        const to = { ArrowLeft: i - 1, ArrowRight: i + 1 }[e.key];
        if (cells[to]) { e.preventDefault(); cells[to].focus(); }
      };
      cells.push(c);
    }
    row.append(...cells);
    grid.append(h('div', { className: 'track' }, h('span', {}, dot, s.name), row));
    refresh.push(() => {
      const color = P.elements[key].color;
      dot.style.background = color; row.style.setProperty('--c', color);
      row.parentNode.classList.toggle('off', !P.elements[key].on);
      cells.forEach((c, i) => {
        const cut = i >= P.lengths[key];
        c.classList.toggle('cut', cut);
        c.ariaPressed = String(!cut && P.steps[key][i] === '1');
        c.ariaLabel = s.name + ', step ' + (i + 1) + (cut ? ', removed' : '');
      });
    });
  }
  addEventListener('pointerup', () => { paint = null; });
  const power = h('button', { textContent: 'On' });
  power.onclick = () => { P.timing = P.timing === 'step' ? 'poly' : 'step'; sync(); };
  const all = (f, length) => {
    for (const k in P.steps) { P.steps[k] = f(k); if (length) P.lengths[k] = length(k); }
    P.timing = 'step'; sync();
  };
  const clear = h('button', { textContent: 'Clear' }); clear.onclick = () => all(() => '0'.repeat(STEPS), () => BAR);
  const random = h('button', { textContent: 'Random' });
  random.onclick = () => all(() => Array.from({ length: STEPS }, () => Math.random() < 0.2 ? '1' : '0').join(''));
  const preset = h('button', { textContent: 'Default' }); preset.onclick = () => all(k => DEFAULTS.steps[k], k => DEFAULTS.lengths[k]);
  refresh.push(() => {
    const on = P.timing === 'step';
    power.ariaPressed = String(on); power.textContent = on ? 'On' : 'Off'; grid.classList.toggle('idle', !on);
  });
  const hint = h('p', { className: 'hint', textContent: 'Double-click a step to end that row there (×), so it loops sooner. Double-click an × to bring it back.' });
  return [hint, grid, h('div', { className: 'bar' }, power, preset, random, clear)];
}
const shown = {};
function showStep() {
  for (const key in rows) {
    const now = P.timing === 'step' ? Math.floor(clock.beat) % P.lengths[key] : -1;
    if (now === shown[key]) continue;
    rows[key][shown[key]]?.classList.remove('now');
    rows[key][now]?.classList.add('now');
    shown[key] = now;
  }
}

let playBtn;
function setPlaying(v) {
  clock.playing = v; playBtn.textContent = v ? 'Pause' : 'Play';
}
// Fullscreen shows the visuals alone. Where the browser has no fullscreen for
// pages (iPhone), or refuses it, the visuals fill the window instead.
let full = false;
function setFull(on) {
  full = on;
  togglePanel(on);
  $('#fullscreen').textContent = on ? 'Exit fullscreen' : 'Fullscreen';
}
function toggleFullscreen() {
  if (full) {
    if (document.fullscreenElement) document.exitFullscreen(); // the event below does the rest
    else setFull(false);
  } else {
    setFull(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  }
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setFull(false); }); // also Esc
let taps = [];
function tap() {
  const now = performance.now();
  if (taps.length && now - taps.at(-1) > 2000) taps = [];
  taps = [...taps, now].slice(-8);
  if (taps.length > 2) {
    P.bpm = Math.min(220, Math.max(30, Math.round(60000 * (taps.length - 1) / (now - taps[0]))));
    sync();
  }
}
for (const s of CONTROLS) {
  const sec = h('section', {}, h('h2', { textContent: s.title }));
  if (s.elements) sec.append(...Object.keys(P.elements).map(elementRow));
  if (s.sequencer) sec.append(...sequencer());
  if (s.items) sec.append(...s.items.map(control));
  if (s.tempo) {
    playBtn = h('button', { textContent: 'Pause', title: 'Space' });
    playBtn.onclick = () => setPlaying(!clock.playing);
    const tapBtn = h('button', { textContent: 'Tap', title: 'Tap along to set the BPM (T)' }); tapBtn.onclick = tap;
    const restart = h('button', { textContent: 'Restart', title: 'Back to beat one (R)' }); restart.onclick = rewind;
    sec.append(h('div', { className: 'bar' }, playBtn, tapBtn, restart));
  }
  $('#panel').append(sec);
}
{
  const reset = h('button', { textContent: 'Reset settings' });
  reset.onclick = () => { Object.assign(P, clone(DEFAULTS)); sync(); };
  $('#panel').append(h('div', { className: 'bar' }, reset));
}
function rewind() { clock.beat = clock.opacity = clock.circle = clock.line = clock.angle = 0; }
function sync() { refresh.forEach(f => f()); save(); }
refresh.forEach(f => f());

function togglePanel(closed = !document.body.classList.contains('closed')) {
  document.body.classList.toggle('closed', closed);
}
$('#fullscreen').onclick = toggleFullscreen;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.matches('select')) return;
  const k = e.key.toLowerCase();
  if (k === ' ') { if (e.target.matches('button')) return; e.preventDefault(); setPlaying(!clock.playing); }
  else if (k === 'h') togglePanel();
  else if (k === 'f') toggleFullscreen();
  else if (k === 't') tap();
  else if (k === 'r') rewind();
});
let idle;
function wake() { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 2500); }
addEventListener('pointermove', wake); addEventListener('pointerdown', wake); wake();

/* ---------- WebGL (OGL) ---------- */
const canvas = $('#view'), stage = $('#stage');
let renderer;
try { renderer = new OGL.Renderer({ canvas, dpr: Math.min(devicePixelRatio || 1, 2), alpha: false, depth: false, webgl: 2 }); } catch { /* handled below */ }
if (!renderer || !renderer.gl || !renderer.isWebgl2) {
  $('#error').textContent = 'This visualizer needs WebGL 2, which this browser has turned off or does not support.';
  $('#error').hidden = false;
  return;
}
const gl = renderer.gl;

const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
const HEAD = '#version 300 es\nprecision highp float;\n';
const INK = `
  uniform float uGlow, uPx;
  float ink(float d, float w) { // d: distance from the stroke centre, px
    float core = smoothstep(w * .5 + .6, w * .5 - .6, d) * min(w, 1.);
    return max(core, uGlow * .55 * exp(-max(d - w * .5, 0.) / (7. * uPx)));
  }`;

function program(vertex, fragment, uniforms) {
  return new OGL.Program(gl, { vertex: HEAD + vertex, fragment: HEAD + fragment, depthTest: false, depthWrite: false, cullFace: false,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])) });
}
function inkProgram(vertex, fragment) {
  const p = program(vertex, INK + fragment, { uRes: [1, 1], uGlow: 0, uPx: 1, uFill: 0 });
  // MAX blending: the many overlapping lines never add up to a white blob.
  p.setBlendFunc(gl.ONE, gl.ONE);
  p.setBlendEquation(gl.MAX, gl.MAX);
  return p;
}

// A set of instanced shapes drawn in one call.
function batch(count, attrs, prog) {
  const data = {}, geometry = { position: { size: 2, data: QUAD } };
  for (const [name, size] of Object.entries(attrs)) {
    data[name] = new Float32Array(count * size);
    geometry[name] = { instanced: 1, size, data: data[name], usage: gl.DYNAMIC_DRAW };
  }
  const g = new OGL.Geometry(gl, geometry);
  const mesh = new OGL.Mesh(gl, { mode: gl.TRIANGLE_STRIP, geometry: g, program: prog, frustumCulled: false });
  return { data, mesh, n: 0, flush() { for (const n in attrs) g.attributes[n].needsUpdate = true; } };
}

const strokeProgram = inkProgram(`
  in vec2 position; in vec4 iEnds; in vec3 iStyle, iColor;
  uniform vec2 uRes; uniform float uGlow, uPx;
  out vec2 vP; flat out vec4 vEnds; flat out vec3 vStyle, vColor;
  void main() {
    vec2 a = iEnds.xy, b = iEnds.zw, d = b - a; float len = length(d);
    vec2 t = len > 1e-3 ? d / len : vec2(1, 0), n = vec2(-t.y, t.x);
    float pad = iStyle.x * .5 + 2. + (uGlow > 0. ? 34. * uPx : 0.);
    vP = (a + b) * .5 + t * position.x * (len * .5 + pad) + n * position.y * pad;
    vEnds = iEnds; vStyle = iStyle; vColor = iColor;
    gl_Position = vec4(vP / uRes * 2., 0, 1);
  }`, `
  in vec2 vP; flat in vec4 vEnds; flat in vec3 vStyle, vColor; out vec4 o;
  void main() {
    vec2 d = vEnds.zw - vEnds.xy, p = vP - vEnds.xy;
    float t = clamp(dot(p, d) / max(dot(d, d), 1e-3), 0., 1.);
    o = vec4(vColor * ink(length(p - d * t), vStyle.x) * mix(vStyle.y, vStyle.z, t), 1);
  }`);

const strokeBatch = count => batch(count, { iEnds: 4, iStyle: 3, iColor: 3 }, strokeProgram);
const web = strokeBatch(GEO.links.length);
const edges = Object.fromEntries(SOLIDS.map(([k, s]) => [k, strokeBatch(s.front.length + s.back.length)]));

const ringProgram = inkProgram(`
  in vec2 position; in vec3 iRing, iColor; in vec2 iStyle;
  uniform vec2 uRes; uniform float uGlow, uPx;
  out vec2 vP; flat out float vR; flat out vec2 vStyle; flat out vec3 vColor;
  void main() {
    vP = position * (iRing.z + iStyle.x + 2. + (uGlow > 0. ? 34. * uPx : 0.));
    vR = iRing.z; vStyle = iStyle; vColor = iColor;
    gl_Position = vec4((iRing.xy + vP) / uRes * 2., 0, 1);
  }`, `
  in vec2 vP; flat in float vR; flat in vec2 vStyle; flat in vec3 vColor; uniform float uFill; out vec4 o;
  void main() {
    float d = length(vP) - vR;
    float a = max(ink(abs(d), vStyle.x), uFill * smoothstep(.6, -.6, d));
    o = vec4(vColor, 1) * a * vStyle.y;
  }`);

ringProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // so the faint fill sits evenly on the gradient
ringProgram.setBlendEquation(gl.FUNC_ADD, gl.FUNC_ADD);
const ringBatch = count => batch(count, { iRing: 3, iStyle: 2, iColor: 3 }, ringProgram);
const rings = ringBatch(GEO.nodes.length), field = ringBatch(GEO.field.length);

/* Light comes from the upper left, in front of the figure. */
const LIGHT = `
  const vec3 L = vec3(-.52, .63, .577);
  uniform float uLight;
  float falloff(vec2 uv, float aspect) { // 1 beside the light, fading with distance
    vec2 d = (uv - vec2(-.05, 1.08)) * vec2(aspect, 1.) / max(aspect, 1.) * 1.7;
    return 1. / (1. + 1.5 * dot(d, d));
  }`;

// Full-screen passes
const screen = new OGL.Geometry(gl, { position: { size: 2, data: new Float32Array([-1, -1, 3, -1, -1, 3]) } });
const pass = (fragment, uniforms) => new OGL.Mesh(gl, { geometry: screen, frustumCulled: false, program: program(`
  in vec2 position; out vec2 vUv; void main() { vUv = position * .5 + .5; gl_Position = vec4(position, 0, 1); }`,
  'in vec2 vUv; out vec4 o;' + fragment, uniforms) });
const backdrop = pass(LIGHT + `uniform vec2 uRes;
  void main() {
    float f = falloff(vUv, uRes.x / uRes.y);
    o = vec4(vec3(.051, .055, .071) * mix(1., .55 + f, uLight) + vec3(.135, .145, .18) * uLight * f * f, 1);
  }`, { uRes: [1, 1], uLight: 0 });
const shrink = pass(`uniform sampler2D tMap; uniform vec2 uStep; // 4x4 average
  void main() { o = .25 * (texture(tMap, vUv + uStep) + texture(tMap, vUv - uStep)
    + texture(tMap, vUv + uStep * vec2(1, -1)) + texture(tMap, vUv - uStep * vec2(1, -1))); }`, { tMap: null, uStep: [0, 0] });
const smear = pass(`uniform sampler2D tMap; uniform vec2 uStep; // Gaussian, one direction
  void main() {
    vec4 sum = vec4(0); float total = 0.;
    for (int i = -4; i <= 4; i++) { float x = float(i), w = exp(-x * x / 5.); sum += w * texture(tMap, vUv + uStep * x); total += w; }
    o = sum / total;
  }`, { tMap: null, uStep: [0, 0] });
const present = pass(`uniform sampler2D tMap;
  void main() { // a little noise keeps the dark gradient from banding
    float r = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    o = vec4(texture(tMap, vUv).rgb + (r - .5) / 255., 1);
  }`, { tMap: null });

// Frosted, lit faces of a solid. Reads the blurred picture of what is below.
const glass = program(LIGHT + `
  in vec2 position; in vec3 normal; uniform vec2 uRes, uTurn;
  out float vLit; out vec2 vUv;
  void main() {
    mat2 m = mat2(uTurn.x, uTurn.y, -uTurn.y, uTurn.x);
    vec2 p = m * position / uRes * 2.;
    vLit = dot(vec3(m * normal.xy / length(uTurn), normal.z), L);
    vUv = p * .5 + .5; gl_Position = vec4(p, 0, 1);
  }`, LIGHT + `
  in float vLit; in vec2 vUv; uniform sampler2D tBlur; uniform vec2 uRes;
  uniform vec3 uColor; uniform float uLevel, uHaze, uShade, uOpacity; out vec4 o;
  void main() {
    float near = falloff(vUv, uRes.x / uRes.y), lit = max(vLit, 0.);
    float dark = 1. - uShade * .8 * smoothstep(.55, -.35, vLit);   // faces turned away from the light
    vec3 tint = mix(uColor, vec3(1), .25) * uShade * lit * lit * (.08 + .5 * near * uLight);
    vec3 frost = texture(tBlur, vUv).rgb * uHaze * dark + tint;
    vec3 body = uColor * dark * mix(.4, .07 + .8 * lit * mix(.5, 1., near), uShade);
    o = mix(vec4(frost, 1. - (1. - uHaze) * dark), vec4(body, 1), uOpacity) * uLevel;
  }`, { tBlur: null, uRes: [1, 1], uTurn: [1, 0], uColor: [1, 1, 1], uLevel: 0, uHaze: 0, uShade: 0, uOpacity: 0, uLight: 0 });
glass.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
glass.setBlendEquation(gl.FUNC_ADD, gl.FUNC_ADD);
const panes = Object.fromEntries(SOLIDS.map(([key, s]) => {
  const pos = [], nor = [];
  for (const { poly, normal } of s.surfaces)
    for (let i = 1; i < poly.length - 1; i++)
      for (const v of [poly[0], poly[i], poly[i + 1]]) { pos.push(...v); nor.push(...normal); }
  const geometry = new OGL.Geometry(gl, { position: { size: 2, data: new Float32Array(pos) }, normal: { size: 3, data: new Float32Array(nor) } });
  return [key, new OGL.Mesh(gl, { geometry, program: glass, frustumCulled: false })];
}));

// Offscreen pictures: the scene, and two quarter-size ones for blurring.
// More than 8 bits per channel, so the dark gradient stays smooth. The packed
// format is as small as plain RGBA and much quicker than 16-bit floats.
const packed = gl.getExtension('EXT_color_buffer_float'), half = !packed && gl.getExtension('EXT_color_buffer_half_float');
const target = () => new OGL.RenderTarget(gl, { width: 4, height: 4, depth: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR,
  ...(packed && { type: gl.UNSIGNED_INT_10F_11F_11F_REV, format: gl.RGB, internalFormat: gl.R11F_G11F_B10F }),
  ...(half && { type: gl.HALF_FLOAT, format: gl.RGBA, internalFormat: gl.RGBA16F }) });
const sceneT = target(), blurA = target(), blurB = target();
const render = (mesh, to) => renderer.render({ scene: mesh, target: to, clear: false });
function runPass(mesh, to, uniforms) {
  for (const k in uniforms) mesh.program.uniforms[k].value = uniforms[k];
  render(mesh, to);
}
// Only the square of half-width `reach` (px) around the centre is needed.
function blurScene(px, reach) {
  const w = blurA.width, h = blurA.height, r = P.blur * 2 * px; // sample spacing, quarter-size px
  const m = Math.ceil(reach / 4 + 4 * r + 3), x = Math.max(0, Math.floor(w / 2 - m)), y = Math.max(0, Math.floor(h / 2 - m));
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(x, y, Math.min(w - x, 2 * m + 2), Math.min(h - y, 2 * m + 2));
  runPass(shrink, blurA, { tMap: sceneT.texture, uStep: [1 / sceneT.width, 1 / sceneT.height] });
  runPass(smear, blurB, { tMap: blurA.texture, uStep: [r / w, 0] });
  runPass(smear, blurA, { tMap: blurB.texture, uStep: [0, r / h] });
  gl.disable(gl.SCISSOR_TEST);
}

function resize() {
  renderer.dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setSize(Math.max(1, stage.clientWidth), Math.max(1, stage.clientHeight));
  const w = canvas.width, h = canvas.height;
  sceneT.setSize(w, h);
  for (const t of [blurA, blurB]) t.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
}
new ResizeObserver(() => { resize(); draw(); }).observe(stage);

/* ---------- modulation ---------- */
const fract = x => x - Math.floor(x);
const SHAPES = {
  sine: p => 0.5 + 0.5 * Math.cos(TAU * p),
  tri: p => Math.abs(1 - 2 * p),
  pulse: p => p > 0.92 ? (p - 0.92) / 0.08 : Math.pow(1 - p / 0.92, 2),
};
const FIELDS = { // how late the wave reaches a point (x, y in units of the outer ring)
  out: (x, y) => Math.hypot(x, y),
  in: (x, y) => 1 - Math.hypot(x, y),
  sweep: (x, y) => (x + 0.35 * y + 1) / 2,
  spiral: (x, y) => Math.hypot(x, y) * 0.5 + (Math.hypot(x, y) < 0.01 ? 0 : fract(Math.atan2(y, x) / TAU)),
  scatter: (x, y) => fract(Math.sin(x * 127.1 + y * 311.7 + 4.2) * 43758.5453) * 2,
};
const wave = (phase, x, y, depth) =>
  1 - depth + depth * SHAPES[P.shape](fract(phase - P.spread * FIELDS[P.wave](x, y)));

// Sequencer envelope: a step starts on its beat, fades in, then fades out.
// Tails run on under later steps; the loudest one wins.
function stepLevel(key) {
  const now = Math.floor(clock.beat);
  let level = 0;
  for (let at = now; at >= 0 && clock.beat - at < P.fadeIn + P.fadeOut; at--) {
    if (P.steps[key][at % P.lengths[key]] !== '1') continue;
    const t = clock.beat - at;
    level = Math.max(level, t < P.fadeIn ? 0.5 - 0.5 * Math.cos(Math.PI * t / P.fadeIn)
      : Math.pow(0.5 + 0.5 * Math.cos(Math.PI * (t - P.fadeIn) / P.fadeOut), P.solidSharp));
  }
  return level;
}

// Fade level (0..1) of each solid.
// Step sequencer: see above. Together: a solid with N faces peaks every N beats. One at a time: each holds
// the stage for N beats, 50 beats in all.
function solidLevels() {
  const out = {}, pos = ((clock.beat % BEATS_TOTAL) + BEATS_TOTAL) % BEATS_TOTAL;
  for (const [key, s] of SOLIDS) {
    let env;
    if (P.timing === 'step') env = stepLevel(key);
    else {
      let p = clock.beat / s.faces, active = true;
      if (P.timing === 'seq') {
        const start = FACE_COUNTS.filter(n => n < s.faces).reduce((a, b) => a + b, 0);
        p = (pos - start) / s.faces - 0.5; active = p >= -0.5 && p < 0.5;
      }
      env = active ? Math.pow(0.5 + 0.5 * Math.cos(TAU * p), P.solidSharp) : 0;
    }
    out[key] = { level: 1 - P.solidDepth + P.solidDepth * env };
  }
  return out;
}

// How solid each body is: 0 = frosted glass, 1 = opaque. One swing lasts the
// solid's own N beats, divided by the Opacity LFO speed.
const opacity = s => P.opacityDepth * (0.5 - 0.5 * Math.cos(TAU * clock.opacity / s.faces));

const BACK = 0.3; // strength of a solid's hidden edges
const rgbCache = {};
const rgb = hex => rgbCache[hex] ||= [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

function style(key, px) {
  const e = P.elements[key], beat = Math.exp(-4 * fract(clock.beat));
  // Accented: thicker, full brightness, pulses on the beat. Others step back.
  return e.accent
    ? { on: e.on, rgb: rgb(e.color), w: P.width * px * (1 + 1.6 * P.accent) * (1 + P.kick * beat), a: 1 }
    : { on: e.on, rgb: rgb(e.color), w: P.width * px, a: 1 - 0.25 * P.accent };
}

function draw() {
  const W = gl.canvas.width, H = gl.canvas.height, px = renderer.dpr;
  const S = Math.min(W, H) * 0.47 / (GEO.RING + 1) * P.zoom;
  const ca = Math.cos(clock.angle) * S, sa = Math.sin(clock.angle) * S;
  const X = (x, y) => x * ca - y * sa, Y = (x, y) => x * sa + y * ca;
  const level = { circles: 0, lines: 0 };
  const put = (batch, x1, y1, x2, y2, st, a1, a2) => {
    const { iEnds, iStyle, iColor } = batch.data, n = batch.n++;
    iEnds.set([X(x1, y1), Y(x1, y1), X(x2, y2), Y(x2, y2)], n * 4);
    iStyle.set([st.w, st.on ? a1 * st.a : 0, st.on ? a2 * st.a : 0], n * 3);
    iColor.set(st.rgb, n * 3);
  };

  const ls = style('lines', px);
  for (const [i, j] of GEO.links) {
    const [x1, y1] = GEO.nodes[i], [x2, y2] = GEO.nodes[j];
    const a = wave(clock.line, x1 / GEO.RING, y1 / GEO.RING, P.lineDepth), b = wave(clock.line, x2 / GEO.RING, y2 / GEO.RING, P.lineDepth);
    put(web, x1, y1, x2, y2, ls, a, b); level.lines += (a + b) / 2 / GEO.links.length;
  }

  const levels = solidLevels();
  for (const [key, s] of SOLIDS) {
    const l = level[key] = levels[key].level, st = style(key, px), hidden = l * BACK * (1 - opacity(s));
    for (const e of s.front) put(edges[key], ...e, st, l, l);
    for (const e of s.back) put(edges[key], ...e, st, hidden, hidden);
  }

  const cs = style('circles', px);
  const ring = (batch, x, y, w, alpha) => {
    const { iRing, iStyle, iColor } = batch.data, n = batch.n++;
    iRing.set([X(x, y), Y(x, y), S], n * 3);
    iStyle.set([w, alpha], n * 2);
    iColor.set(cs.rgb, n * 3);
  };
  GEO.nodes.forEach(([x, y]) => {
    const a = wave(clock.circle, x / GEO.RING, y / GEO.RING, P.circleDepth);
    level.circles += a / GEO.nodes.length;
    ring(rings, x, y, cs.w, cs.on ? a * cs.a : 0);
  });
  // Background circles: the same wave, carried on past the figure.
  if (cs.on && P.backdrop) {
    const reach = Math.hypot(W, H) / 2 / S + 1, edge = S + cs.w;
    for (const [x, y] of GEO.field) {
      if (Math.hypot(x, y) > reach) break;
      if (Math.abs(X(x, y)) > W / 2 + edge || Math.abs(Y(x, y)) > H / 2 + edge) continue;
      ring(field, x, y, P.width * px, P.backdrop * wave(clock.circle, x / GEO.RING, y / GEO.RING, P.circleDepth));
    }
  }

  for (const p of [strokeProgram, ringProgram]) {
    const u = p.uniforms;
    u.uRes.value = [W, H]; u.uGlow.value = P.glow; u.uPx.value = px; u.uFill.value = P.fill;
  }
  const show = b => {
    if (b.n) { b.mesh.geometry.instancedCount = b.n; b.flush(); render(b.mesh, sceneT); }
    b.n = 0;
  };
  runPass(backdrop, sceneT, { uRes: [W, H], uLight: P.light });
  show(field); show(web); show(rings);
  // Solids stack from 4 faces up to 20, each frosting everything below it.
  for (const [key, s] of SOLIDS) {
    if (P.elements[key].on && level[key] > 0.004 && (P.haze || P.shade || P.opacityDepth)) {
      // Reach the outside of the stroke, so shared edges below are frosted too.
      const grow = 1 + (style(key, px).w / 2 + px) / (s.apothem * S);
      if (P.haze) blurScene(px, s.radius * S * grow);
      runPass(panes[key], sceneT, { tBlur: blurA.texture, uRes: [W, H], uTurn: [ca * grow, sa * grow], uColor: rgb(P.elements[key].color),
        uLevel: level[key], uHaze: P.haze, uShade: P.shade, uOpacity: opacity(s), uLight: P.light });
    }
    show(edges[key]);
  }
  runPass(present, undefined, { tMap: sceneT.texture });
  if (!document.body.classList.contains('closed')) {
    showStep();
    for (const k in meters) meters[k].style.transform = `scaleX(${P.elements[k].on ? level[k].toFixed(3) : 0})`;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now;
  if (clock.playing) {
    const beats = dt * P.bpm / 60;
    clock.beat += beats;
    clock.opacity += beats * P.opacitySpeed;
    clock.circle += P.circleSync === 'free' ? dt * P.circleSpeed : beats / +P.circleSync;
    clock.line += dt * P.lineSpeed;
    clock.angle += dt * P.spin * Math.PI / 180;
  }
  draw();
  requestAnimationFrame(frame);
}
resize();
requestAnimationFrame(frame);
window.metatron = { params: P, clock, solidLevels, sync }; // handy in the console
})();
