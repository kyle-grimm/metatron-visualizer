# Metatron Visualizer

Metatron's Cube in the browser. The 13 circles fade in waves, and the five Platonic solids fade in time with their face counts.

- GitHub Pages: https://kyle-grimm.github.io/metatron-visualizer/
- Vercel: https://metatron-visualizer.vercel.app

## Timing

The step sequencer has rows of up to 16 quarter notes (four bars of 4/4). By default each shape plays once per loop: small tetrahedron every 4 beats, small cube 6, small octahedron 8, dodecahedron 12, icosahedron 16. The large copies take one beat more: star tetrahedron 5, cube 7, octahedron 9. Each shape has its own row, and nested copies count as separate shapes: star tetrahedron, small tetrahedron, cube, small cube, octahedron, small octahedron, dodecahedron and icosahedron. A lit step fades the shape in on that beat, then out (Fade in and Fade out, in beats). Click or drag to paint steps.

Double-click a step to end its row there: that step and the ones after it show × and the row loops early, so rows of different lengths make polyrhythms. Double-click an × to bring steps back up to it. With the keyboard, use the arrow keys and Delete.

Timing can also follow face counts instead. "Together" peaks each solid every N beats, where N is its number of faces: 4, 6, 8, 12, 20. "One at a time" gives each solid the stage for N beats.

Each solid's body also swings between frosted glass and nearly opaque, 1.5 times per N beats by default (Opacity LFO and Opacity depth).

## Keys

Space: play / pause. T: tap tempo. R: restart. F: fullscreen, visuals only. H: show or hide the controls. Double-click a slider to reset it.

## Code

Static files with no build step; open `index.html` directly or host the folder anywhere.

- `geometry.js`: circles, lines and solids
- `app.js`: settings (`DEFAULTS`, `CONTROLS`), sidebar, modulation and drawing
- `vendor/ogl.min.js`: the parts of [OGL](https://github.com/oframe/ogl) 1.0.11 used here (Unlicense), bundled with esbuild from `export {Renderer,Program,Mesh,Geometry,RenderTarget} from 'ogl'` as an IIFE named `OGL`

The star tetrahedron, cube, octahedron and icosahedron are picked from the cube's own 78 lines, so they always read as accents of it. The dodecahedron is smaller: its corners are crossings of those lines, and all of its visible edges except the six short outline joins lie on them.

Layers are drawn bottom to top: lit background, dim background circles, lines, circles, then the solids from 4 faces to 20. Each solid blurs everything below it, shades its faces from a light in the upper left, and draws its own edges on top.
