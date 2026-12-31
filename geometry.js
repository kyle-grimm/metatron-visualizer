// Metatron's Cube and the five Platonic solids traced on its lines.
// Units: circle radius = 1, so the inner ring sits at distance 2 and the outer at 4.
const GEO = (() => {
  const RING = 4;
  const polar = (d, deg) => [d * Math.cos(deg * Math.PI / 180), d * Math.sin(deg * Math.PI / 180)];

  // C = centre, I0-I5 = inner ring, O0-O5 = outer ring, counted
  // counter-clockwise from 12 o'clock.
  const at = { C: [0, 0] };
  for (let k = 0; k < 6; k++) at['I' + k] = polar(2, 90 + 60 * k);
  for (let k = 0; k < 6; k++) at['O' + k] = polar(RING, 90 + 60 * k);
  const nodes = Object.values(at);

  // The same grid of touching circles carried on in every direction, without
  // the 13 above. Nearest first, so drawing can stop at the screen's corner.
  const field = [], N = 34, [ax, ay] = polar(2, 90), [bx, by] = polar(2, 30);
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    const x = i * ax + j * bx, y = i * ay + j * by;
    if (Math.hypot(x, y) < N * Math.sqrt(3) && !nodes.some(n => Math.hypot(n[0] - x, n[1] - y) < 0.01)) field.push([x, y]);
  }
  field.sort((p, q) => Math.hypot(...p) - Math.hypot(...q));

  const links = []; // every centre joined to every other: 78 lines
  for (let i = 0; i < 13; i++) for (let j = i + 1; j < 13; j++) links.push([i, j]);

  // Closed loops and single strokes between named centres. Every pair of
  // centres is one of the 78 lines, so these always lie on the cube.
  const seg = (a, b) => [...at[a], ...at[b]];
  const loop = s => { const n = s.split(' '); return n.map((a, i) => seg(a, n[(i + 1) % n.length])); };
  const strokes = s => s.split(' ').map(p => seg(...p.split('-')));
  const HEX = loop('O0 O1 O2 O3 O4 O5'), hex = loop('I0 I1 I2 I3 I4 I5');
  const UP = loop('O0 O2 O4'), DOWN = loop('O1 O3 O5'), up = loop('I0 I2 I4'), down = loop('I1 I3 I5');

  // The dodecahedron's corners are crossings of the cube's lines. Line O0-I2
  // meets line O1-O5 at an outer corner and spoke C-O1 at an inner one; the
  // rest follow by symmetry. `side` is -1 or 1, either side of 90 + 60k degrees.
  const outer = (k, side) => polar(Math.sqrt(4.48), 90 + 60 * k + side * Math.atan(Math.sqrt(0.12)) * 180 / Math.PI);
  const inner = k => polar(4 / 3, 90 + 60 * k); // k = 1, 3, 5
  const dodeca = [];
  for (let k = 0; k < 6; k++) {
    dodeca.push([...outer(k, -1), ...outer(k, 1)]);     // along the big star's sides
    dodeca.push([...outer(k, 1), ...outer(k + 1, -1)]); // short joins: the only edges not on a line of the cube
  }
  for (const k of [1, 3, 5])
    dodeca.push([...at.C, ...inner(k)], [...inner(k), ...outer(k - 1, 1)], [...inner(k), ...outer(k + 1, -1)]);

  // Visible faces, for frosting and lighting. nz is how directly a face looks
  // at the viewer (from the real solid); it leans outward from the centre.
  const face = (nz, pts) => {
    const poly = pts.map(p => typeof p === 'string' ? at[p] : p);
    const cx = poly.reduce((s, p) => s + p[0], 0), cy = poly.reduce((s, p) => s + p[1], 0);
    const d = Math.hypot(cx, cy), side = nz < 1 && d > 1e-6 ? Math.sqrt(1 - nz * nz) / d : 0;
    return { poly, normal: [cx * side, cy * side, nz] };
  };
  const faces = (nz, s) => s.split(', ').map(f => face(nz, f.split(' ')));
  const TIP = RING / Math.sqrt(3); // where the star's two triangles cross
  const pentagons = [1, 3, 5].flatMap(k => [
    face(0.795, ['C', inner(k), outer(k + 1, -1), outer(k + 1, 1), inner(k + 2)]),
    face(0.188, [inner(k), outer(k - 1, 1), outer(k, -1), outer(k, 1), outer(k + 1, -1)]),
  ]);
  const FACES = {
    tetra: [...[1, 3, 5].map(k => face(1, ['O' + k, polar(TIP, 60 + 60 * k), polar(TIP, 120 + 60 * k)])),
      ...faces(1 / 3, 'C O0 O2, C O2 O4, C O4 O0')],
    tetraS: faces(1 / 3, 'C I0 I2, C I2 I4, C I4 I0'),
    cube: faces(0.577, 'C O5 O0 O1, C O1 O2 O3, C O3 O4 O5'),
    cubeS: faces(0.577, 'C I5 I0 I1, C I1 I2 I3, C I3 I4 I5'),
    octa: [...faces(1, 'O0 O2 O4'), ...faces(1 / 3, 'O0 O1 O2, O2 O3 O4, O4 O5 O0')],
    octaS: [...faces(1, 'I0 I2 I4'), ...faces(1 / 3, 'I0 I1 I2, I2 I3 I4, I4 I5 I0')],
    dodeca: pentagons,
    icosa: [...faces(1, 'I1 I3 I5'), ...faces(0.745, 'I5 O0 I1, I1 O2 I3, I3 O4 I5'),
      ...faces(1 / 3, 'O0 O1 I1, O1 O2 I1, O2 O3 I3, O3 O4 I3, O4 O5 I5, O5 O0 I5')],
  };

  // front: full strength. back: hidden edges, drawn faintly.
  // Listed bottom layer first. Nested copies are shapes of their own.
  const solids = {
    tetra:  { name: 'Star tetra', faces: 4, front: [...UP, ...DOWN, ...strokes('O0-C O2-C O4-C')], back: [] },
    tetraS: { name: 'Small tetra', faces: 4, front: [...up, ...strokes('I0-C I2-C I4-C')], back: [], small: true },
    cube:   { name: 'Cube', faces: 6, front: [...HEX, ...strokes('O1-C O3-C O5-C')], back: strokes('O0-C O2-C O4-C') },
    cubeS:  { name: 'Small cube', faces: 6, front: [...hex, ...strokes('I1-C I3-C I5-C')], back: strokes('I0-C I2-C I4-C'), small: true },
    octa:   { name: 'Octahedron', faces: 8, front: [...HEX, ...UP], back: DOWN },
    octaS:  { name: 'Small octa', faces: 8, front: [...hex, ...up], back: down, small: true },
    dodeca: { name: 'Dodecahedron', faces: 12, front: dodeca, back: [] },
    icosa:  { name: 'Icosahedron', faces: 20, front: [...HEX, ...UP, ...down, ...strokes('O1-I1 O3-I3 O5-I5')], back: [] },
  };
  // apothem: distance from the centre to the outline's nearest side.
  // radius: distance to its furthest corner.
  for (const k in solids) {
    const s = solids[k], half = s.small ? 0.5 : 1;
    s.surfaces = FACES[k];
    s.apothem = k === 'dodeca' ? 2 : Math.sqrt(12) * half;
    s.radius = k === 'dodeca' ? Math.sqrt(4.48) : RING * half;
  }
  return { RING, nodes, field, links, solids };
})();
