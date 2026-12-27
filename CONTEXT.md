# CV site — domain glossary

**Hero**: the first screen (`#hero`, one screen high). It shows one CAD model at a time, chosen with three buttons (`data-pick`); scrolling goes straight to the Projets section. Owned by the `Story` module (`<script id="story">` in `index.html`), which has no DOM or WebGL.

**Models**: `Story.MODELS` = plateforme, portique, convoyeur, in the order of the buttons. Each is loaded from `<name>.json` (light preview) and centred on the plant centre; only the chosen one is visible.

**Intro**: Scan 01 builds the platform from points on load, over `Story.INTRO` ms. `Story.intro(pi)` gives the hero for a timed progress `pi`.

**Switch**: what a button click plays, timed by `Story.SWITCH` (erase, morph, build, in ms): the shown model is scanned back into points, the points swirl onto the chosen model (Recalage) while the camera swings a little and moves to its framing, then the chosen model is built from points. `Story.show(from, to, t)` gives the hero `t` ms after the click. A click during the intro or a switch is kept and played when it ends. Readouts (figure title, parts count) switch half way through the morph.

**CAD model**: a 3D Builds design exported as JSON (delta-encoded shapes and their placed copies), built by `cadModel()`. Thin dense panels are redrawn: gratings as textured boxes, wire-mesh guards as see-through boxes. The camera frames each model with its own box and moves from one to the other during the morph.

**Projets**: the portfolio section, one card per model; each card's "Voir en 3D" goes back up to the hero and switches to its model, and "Détails du projet" opens its project page.

**Project page**: `projet.html?p=plateforme|portique|convoyeur`, a viewer to turn, zoom and pan the model (standard views, panels hidden on demand), then its technical sheet taken from the design: composition, simulated tests, parts list, maintenance, service life. `cad-model.js` builds the model for both pages.

**Detailed model**: `plateforme.hd.bin`, `portique.hd.bin` and `convoyeur.hd.bin`, the full CAD meshes exported with the 3D Builds kernel (`--built`), simplified to about 0.6 mm, gzip-compressed (about 1 MB, 2.5 MB and 0.8 MB). The project page waits for them, with a download progress. The home page starts on the light `*.json` previews, then swaps in the detailed models once downloaded, the shown one first (not when the visitor asks to save data); its point cloud and boxes stay those of the previews. The previews are also the fallback. `CadModel.load` fetches and decodes them. Each shape's points are quantised to 16 bits over its box, with normals split at a 35° crease, so curved parts render smooth. Gratings and wire mesh come as their box alone and are drawn textured; on the gantry, the full guard sheets hide with the wire mesh.

**Plant centre**: `Story.PLANT` `{cx, cz}`. Every model is centred on it; the morph vortex and the camera target are derived from it.

**Scan**: the LiDAR sweep that cuts a model into solid and point cloud. `Story.scanState(scan)` turns a scan `{sx, dir, mir, morph}` into the clip plane, cloud cut and beam, so all three split at the same world x. `sx` runs along x from one end of the model; `mir` (a model turned half a turn) is no longer used by the hero.

| Label | When | What happens |
| --- | --- | --- |
| Scan 01 | intro | The platform is built from points on load |
| Scan NN (shown model) | switch, erase | The shown model is scanned back into points |
| Recalage | switch, morph | Points swirl onto the chosen model |
| Scan NN (chosen model) | switch, build | The chosen model is built from points |

Tests: `node --test tests/story.test.mjs`.
