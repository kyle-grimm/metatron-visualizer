// Metatron's Cube and the five Platonic solids.
// Units: circle radius = 1, so ring one sits at distance 2 and ring two at 4.
// All solids are viewed down a 3-fold axis and scaled to reach the outer ring.
const GEO = (() => {
  const RING = 4, PHI = (1 + Math.sqrt(5)) / 2;

  const nodes = [[0, 0]];
  for (const d of [2, RING])
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 2 + k * Math.PI / 3;
      nodes.push([d * Math.cos(a), d * Math.sin(a)]);
    }

  const links = []; // every centre joined to every other: 78 lines
  for (let i = 0; i < 13; i++) for (let j = i + 1; j < 13; j++) links.push([i, j]);

  const signs = [-1, 1];
  const cube = signs.flatMap(x => signs.flatMap(y => signs.map(z => [x, y, z])));
  const rects = (a, b) => signs.flatMap(s => signs.flatMap(t =>
    [[0, s * a, t * b], [s * a, t * b, 0], [t * b, 0, s * a]]));

  // Edges are the vertex pairs at the smallest distance. `roll` picks the
  // vertex to turn to 12 o'clock so the solid lines up with the circles.
  function solid(name, faces, verts, roll) {
    const v = verts.map(([x, y, z]) => [(x - y) / Math.SQRT2, (x + y - 2 * z) / Math.sqrt(6), (x + y + z) / Math.sqrt(3)]);
    const rad = v.map(p => Math.hypot(p[0], p[1]));
    const max = Math.max(...rad), want = roll === 'inner' ? Math.min(...rad.filter(r => r > 1e-6)) : max;
    const ref = v[rad.findIndex(r => Math.abs(r - want) < 1e-6)];
    const a = Math.PI / 2 - Math.atan2(ref[1], ref[0]), c = Math.cos(a), s = Math.sin(a), k = RING / max;
    const pts = v.map(([x, y, z]) => [k * (x * c - y * s), k * (x * s + y * c), k * z]);
    const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    let min = Infinity;
    pts.forEach((p, i) => pts.slice(i + 1).forEach(q => { min = Math.min(min, dist(p, q)); }));
    const edges = [];
    pts.forEach((p, i) => pts.forEach((q, j) => { if (j > i && dist(p, q) < min * 1.001) edges.push([i, j]); }));
    return { name, faces, pts, edges, depth: Math.hypot(...pts[0]) };
  }

  const solids = {
    tetra:  solid('Tetrahedron', 4, [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]),
    cube:   solid('Cube', 6, cube),
    octa:   solid('Octahedron', 8, [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]),
    dodeca: solid('Dodecahedron', 12, [...cube, ...rects(1 / PHI, PHI)], 'inner'),
    icosa:  solid('Icosahedron', 20, rects(1, PHI)),
  };
  return { RING, nodes, links, solids };
})();
