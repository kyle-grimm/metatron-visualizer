(() => {
'use strict';
const TAU = Math.PI * 2, $ = s => document.querySelector(s);
const SOLIDS = Object.entries(GEO.solids);
const BEATS_TOTAL = SOLIDS.reduce((n, [, s]) => n + s.faces, 0);

/* ---------- parameters ---------- */
const DEFAULTS = {
  bpm: 100, solidMode: 'poly', solidSharp: 1.5, solidDepth: 1, swing3d: 0,
  circleSpeed: 0.2, circleSync: 'free', wave: 'out', shape: 'sine', spread: 0.6, circleDepth: 0.95, fill: 0.08,
  lineSpeed: 0.07, lineDepth: 0.7,
  accent: 0.6, kick: 0.25, width: 1.6, glow: 0.2, spin: 0, zoom: 1,
  elements: {
    circles: { on: true, accent: false, color: '#e6e8f5' },
    lines:   { on: true, accent: false, color: '#7c82a0' },
    tetra:   { on: true, accent: true, color: '#ff4d6a' },
    cube:    { on: true, accent: true, color: '#2fe08a' },
    octa:    { on: true, accent: true, color: '#2fb8ff' },
    dodeca:  { on: true, accent: true, color: '#a45cff' },
    icosa:   { on: true, accent: true, color: '#ffc928' },
  },
};
const KEY = 'metatron-visualizer-v1';
const clone = o => JSON.parse(JSON.stringify(o));
const P = clone(DEFAULTS);

const pct = v => Math.round(v * 100) + '%';
const CONTROLS = [
  { title: 'Tempo', items: [['bpm', 'BPM', 30, 220, 1, v => v]], tempo: true },
  { title: 'Elements', elements: true },
  { title: 'Platonic solids', items: [
    ['solidMode', 'Timing', { poly: 'Together (polyrhythm)', seq: 'One at a time' }],
    ['solidSharp', 'Fade shape', 0.3, 6, 0.1, v => v.toFixed(1)],
    ['solidDepth', 'Fade depth', 0, 1, 0.01, pct],
    ['swing3d', '3D swing', 0, 180, 1, v => v + '°'] ] },
  { title: 'Circle waves', items: [
    ['wave', 'Direction', { out: 'Outward', in: 'Inward', sweep: 'Sweep across', spiral: 'Spiral', scatter: 'Scatter' }],
    ['shape', 'LFO shape', { sine: 'Sine', tri: 'Triangle', pulse: 'Pulse and decay' }],
    ['circleSync', 'LFO sync', { free: 'Free (use speed)', 1: 'Every beat', 2: 'Every 2 beats', 4: 'Every 4 beats', 8: 'Every 8 beats', 16: 'Every 16 beats' }],
    ['circleSpeed', 'LFO speed', 0, 3, 0.01, v => v.toFixed(2) + ' Hz'],
    ['spread', 'Wave spread', 0, 2, 0.01, v => v.toFixed(2)],
    ['circleDepth', 'Fade depth', 0, 1, 0.01, pct],
    ['fill', 'Fill', 0, 0.5, 0.01, pct] ] },
  { title: 'Connecting lines', items: [
    ['lineSpeed', 'LFO speed', 0, 2, 0.01, v => v.toFixed(2) + ' Hz'],
    ['lineDepth', 'Fade depth', 0, 1, 0.01, pct] ] },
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
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => {
  try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* storage blocked */ } }, 200); };

/* ---------- clock: phases accumulate, so changing a speed never jumps ---------- */
const clock = { beat: 0, circle: 0, line: 0, angle: 0, playing: true };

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
  const row = h('div', { className: 'el' }, color,
    h('div', {}, h('div', { className: 'name' }, name, h('small', { textContent: s ? s.faces + ' beats' : '' })),
      h('div', { className: 'meter' }, bar)), acc, on);
  refresh.push(() => {
    color.value = e().color; bar.style.background = e().color;
    acc.ariaPressed = String(e().accent); on.ariaPressed = String(e().on);
    row.classList.toggle('off', !e().on);
  });
  return row;
}
let playBtn;
function setPlaying(v) {
  clock.playing = v; playBtn.textContent = v ? 'Pause' : 'Play';
}
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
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
  const full = h('button', { textContent: 'Fullscreen', title: 'F' }); full.onclick = toggleFullscreen;
  const reset = h('button', { textContent: 'Reset settings' });
  reset.onclick = () => { Object.assign(P, clone(DEFAULTS)); sync(); };
  $('#panel').append(h('div', { className: 'bar' }, full, reset));
}
function rewind() { clock.beat = clock.circle = clock.line = clock.angle = 0; }
function sync() { refresh.forEach(f => f()); save(); }
refresh.forEach(f => f());

function togglePanel(closed = !document.body.classList.contains('closed')) {
  document.body.classList.toggle('closed', closed);
  $('#toggle').textContent = closed ? 'Show controls' : 'Hide controls';
  $('#toggle').ariaExpanded = String(!closed);
}
$('#toggle').onclick = () => togglePanel();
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
gl.clearColor(0x0d / 255, 0x0e / 255, 0x12 / 255, 1);

const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
const HEAD = '#version 300 es\nprecision highp float;\n';
const INK = `
  uniform float uGlow, uPx;
  float ink(float d, float w) { // d: distance from the stroke centre, px
    float core = smoothstep(w * .5 + .6, w * .5 - .6, d) * min(w, 1.);
    return max(core, uGlow * .55 * exp(-max(d - w * .5, 0.) / (7. * uPx)));
  }`;

// One instanced draw call per kind of shape.
function batch(count, attrs, vertex, fragment) {
  const data = {}, geometry = { position: { size: 2, data: QUAD } };
  for (const [name, size] of Object.entries(attrs)) {
    data[name] = new Float32Array(count * size);
    geometry[name] = { instanced: 1, size, data: data[name], usage: gl.DYNAMIC_DRAW };
  }
  const g = new OGL.Geometry(gl, geometry);
  const program = new OGL.Program(gl, {
    vertex: HEAD + vertex, fragment: HEAD + INK + fragment, transparent: true, depthTest: false, depthWrite: false, cullFace: false,
    uniforms: { uRes: { value: [1, 1] }, uGlow: { value: 0 }, uPx: { value: 1 }, uFill: { value: 0 } },
  });
  // MAX blending: the many overlapping lines never add up to a white blob.
  program.setBlendFunc(gl.ONE, gl.ONE);
  program.setBlendEquation(gl.MAX, gl.MAX);
  const mesh = new OGL.Mesh(gl, { mode: gl.TRIANGLE_STRIP, geometry: g, program, frustumCulled: false });
  return { data, mesh, program, flush() { for (const n in attrs) g.attributes[n].needsUpdate = true; } };
}

const lineCount = GEO.links.length + SOLIDS.reduce((n, [, s]) => n + s.edges.length, 0);
const strokes = batch(lineCount, { iEnds: 4, iStyle: 3, iColor: 3 }, `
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

const rings = batch(GEO.nodes.length, { iRing: 3, iStyle: 2, iColor: 3 }, `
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
    o = vec4(vColor * a * vStyle.y, 1);
  }`);

function resize() {
  renderer.dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setSize(Math.max(1, stage.clientWidth), Math.max(1, stage.clientHeight));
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

// Fade level (0..1) and position in the cycle (-.5...5, peak at 0) of each solid.
// Together: a solid with N faces peaks every N beats. One at a time: each holds
// the stage for N beats, 50 beats in all.
function solidLevels() {
  const out = {};
  let start = 0; const pos = ((clock.beat % BEATS_TOTAL) + BEATS_TOTAL) % BEATS_TOTAL;
  for (const [key, s] of SOLIDS) {
    let p, active = true;
    if (P.solidMode === 'seq') { p = (pos - start) / s.faces - 0.5; active = p >= -0.5 && p < 0.5; start += s.faces; }
    else p = fract(clock.beat / s.faces + 0.5) - 0.5;
    const env = active ? Math.pow(0.5 + 0.5 * Math.cos(TAU * p), P.solidSharp) : 0;
    out[key] = { level: 1 - P.solidDepth + P.solidDepth * env, p: active ? p : 0 };
  }
  return out;
}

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
  const { iEnds, iStyle, iColor } = strokes.data;
  const level = { circles: 0, lines: 0 };
  let n = 0;
  const put = (x1, y1, x2, y2, st, a1, a2) => {
    iEnds.set([X(x1, y1), Y(x1, y1), X(x2, y2), Y(x2, y2)], n * 4);
    iStyle.set([st.w, st.on ? a1 * st.a : 0, st.on ? a2 * st.a : 0], n * 3);
    iColor.set(st.rgb, n * 3); n++;
  };

  const ls = style('lines', px);
  for (const [i, j] of GEO.links) {
    const [x1, y1] = GEO.nodes[i], [x2, y2] = GEO.nodes[j];
    const a = wave(clock.line, x1 / GEO.RING, y1 / GEO.RING, P.lineDepth), b = wave(clock.line, x2 / GEO.RING, y2 / GEO.RING, P.lineDepth);
    put(x1, y1, x2, y2, ls, a, b); level.lines += (a + b) / 2 / GEO.links.length;
  }

  const levels = solidLevels();
  for (const [key, s] of SOLIDS) {
    const { level: l, p } = levels[key], st = style(key, px);
    level[key] = l;
    // Optional 3D swing between peaks (off by default); always aligned at each peak.
    const ang = P.swing3d * Math.PI / 180 * Math.pow(Math.sin(TAU * p), 3), c = Math.cos(ang), q = Math.sin(ang);
    const ux = 0.8, uy = 0.6; // swing axis, in the screen plane
    const v = s.pts.map(([x, y, z]) => {
      const d = (ux * x + uy * y) * (1 - c);
      return [x * c + uy * z * q + ux * d, y * c - ux * z * q + uy * d, z * c + (ux * y - uy * x) * q];
    });
    const shade = z => l * (0.72 + 0.28 * z / s.depth); // far edges are dimmer
    for (const [i, j] of s.edges) put(v[i][0], v[i][1], v[j][0], v[j][1], st, shade(v[i][2]), shade(v[j][2]));
  }

  const cs = style('circles', px), R = rings.data;
  GEO.nodes.forEach(([x, y], i) => {
    const a = wave(clock.circle, x / GEO.RING, y / GEO.RING, P.circleDepth);
    level.circles += a / GEO.nodes.length;
    R.iRing.set([X(x, y), Y(x, y), S], i * 3);
    R.iStyle.set([cs.w, cs.on ? a * cs.a : 0], i * 2);
    R.iColor.set(cs.rgb, i * 3);
  });

  gl.clear(gl.COLOR_BUFFER_BIT);
  for (const b of [strokes, rings]) {
    const u = b.program.uniforms;
    u.uRes.value = [W, H]; u.uGlow.value = P.glow; u.uPx.value = px; u.uFill.value = P.fill;
    b.flush();
    renderer.render({ scene: b.mesh, clear: false });
  }
  if (!document.body.classList.contains('closed'))
    for (const k in meters) meters[k].style.transform = `scaleX(${P.elements[k].on ? level[k].toFixed(3) : 0})`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now;
  if (clock.playing) {
    const beats = dt * P.bpm / 60;
    clock.beat += beats;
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
