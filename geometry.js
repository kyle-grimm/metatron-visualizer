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

  const links = []; // every centre joined to every other: 78 lines
  for (let i = 0; i < 13; i++) for (let j = i + 1; j < 13; j++) links.push([i, j]);

  // Closed loops and single strokes between named centres. Every pair of
  // centres is one of the 78 lines, so these always lie on the cube.
  const seg = (a, b) => [...at[a], ...at[b]];
  const loop = s => { const n = s.split(' '); return n.map((a, i) => seg(a, n[(i + 1) % n.length])); };
  const strokes = s => s.split(' ').map(p => seg(...p.split('-')));
  const HEX = loop('O0 O1 O2 O3 O4 O5'), hex = loop('I0 I1 I2 I3 I4 I5');
  const UP = loop('O0 O2 O4'), DOWN = loop('O1 O3 O5'), up = loop('I0 I2 I4'), down = loop('I1 I3 I5');

  // The dodecahedron's outline joins the midpoints of the outer hexagon's
  // sides. Those are not lines of the cube; only its three centre spokes are.
  const mid = k => polar(2 * Math.sqrt(3), 120 + 60 * k);
  const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const dodeca = strokes('C-I0 C-I2 C-I4');
  for (let k = 0; k < 6; k++) dodeca.push([...mid(k), ...mid(k + 1)]);
  for (let k = 0; k < 6; k += 2) {
    dodeca.push([...at['I' + k], ...between(mid(k), mid(k + 1), 0.22)]);
    dodeca.push([...at['I' + (k + 2) % 6], ...between(mid(k), mid(k + 1), 0.78)]);
  }

  // front: full strength. back: hidden edges, drawn faintly.
  const solids = {
    tetra:  { name: 'Star tetra', faces: 4, front: [...UP, ...DOWN, ...up, ...strokes('O0-C O2-C O4-C')], back: [] },
    cube:   { name: 'Cube', faces: 6, front: [...HEX, ...strokes('O1-C O3-C O5-C')], back: [...hex, ...strokes('O0-C O2-C O4-C')] },
    octa:   { name: 'Octahedron', faces: 8, front: [...HEX, ...UP, ...hex, ...up], back: [...DOWN, ...down] },
    dodeca: { name: 'Dodecahedron', faces: 12, front: dodeca, back: [] },
    icosa:  { name: 'Icosahedron', faces: 20, front: [...HEX, ...UP, ...down, ...strokes('O1-I1 O3-I3 O5-I5')], back: [] },
  };
  return { RING, nodes, links, solids };
})();
