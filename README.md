# Metatron Visualizer

Metatron's Cube in the browser. The 13 circles fade in waves, and the five Platonic solids fade in time with their face counts.

- GitHub Pages: https://kyle-grimm.github.io/metatron-visualizer/
- Vercel: https://metatron-visualizer.vercel.app

## Timing

At the default 100 BPM each solid peaks once every N beats, where N is its number of faces: tetrahedron 4, cube 6, octahedron 8, dodecahedron 12, icosahedron 20. All five peak together every 120 beats (72 seconds). "One at a time" gives each solid the stage for N beats instead.

Each solid's body also swings between frosted glass and nearly opaque, 1.5 times per N beats by default (Opacity LFO and Opacity depth).

## Keys

Space: play / pause. T: tap tempo. R: restart. H: hide controls. F: fullscreen. Double-click a slider to reset it.

## Code

Static files with no build step; open `index.html` directly or host the folder anywhere.

- `geometry.js`: circles, lines and solids
- `app.js`: settings (`DEFAULTS`, `CONTROLS`), sidebar, modulation and drawing
- `vendor/ogl.min.js`: the parts of [OGL](https://github.com/oframe/ogl) 1.0.11 used here (Unlicense), bundled with esbuild from `export {Renderer,Program,Mesh,Geometry,RenderTarget} from 'ogl'` as an IIFE named `OGL`

The star tetrahedron, cube, octahedron and icosahedron are picked from the cube's own 78 lines, so they always read as accents of it. The dodecahedron is smaller: its corners are crossings of those lines, and all of its visible edges except the six short outline joins lie on them.

Layers are drawn bottom to top: lit background, lines, circles, then the solids from 4 faces to 20. Each solid blurs everything below it, shades its faces from a light in the upper left, and draws its own edges on top.
