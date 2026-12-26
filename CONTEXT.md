# CV site — domain glossary

**Scroll story**: the sequence the hero plays as the visitor scrolls through `#hero` (800vh). Owned by the `Story` module (`<script id="story">` in `index.html`): `Story.story(rs, introPi)` returns everything the hero shows for a smoothed scroll progress `rs` in [0, 1].

**Phase**: one segment of the scroll story, stored as `[start, length]` in `Story.PHASES`:
tilt (top view → isometric), erase1, morph, build2, descend, erase2. Change timings there and nowhere else.

**Line 1**: the two-level steel platform, loaded from `plateforme.json`. Shown while the morph has not started.

**Line 2**: the stainless palletising gantry, loaded from `portique.json`. Shown once the morph is complete. It is turned half a turn about the plant centre, so the camera faces it after its 180° orbit.

**CAD model**: a 3D Builds design exported as JSON (delta-encoded shapes and their placed copies), built by `cadModel()`. Thin dense panels are redrawn: gratings as textured boxes, wire-mesh guards as see-through boxes. The camera frames each model with its own box and moves from one to the other during the morph.

**Projets**: the portfolio section; each card's "Voir en 3D" scrolls back into the hero at the progress that shows its model (`VIEW_RS`), and "Détails du projet" opens its project page.

**Project page**: `projet.html?p=plateforme|portique`, a viewer to turn, zoom and pan the model (standard views, panels hidden on demand), then its technical sheet taken from the design: composition, simulated tests, parts list, maintenance, service life. `cad-model.js` builds the model for both pages.

**Detailed model**: `plateforme.hd.bin` and `portique.hd.bin`, the full CAD meshes exported with the 3D Builds kernel (`--built`), simplified to about 0.6 mm, gzip-compressed (about 1 MB and 2.5 MB). The project page waits for them, with a download progress. The home page starts on the light `*.json` previews, then swaps in the detailed models once downloaded (not when the visitor asks to save data); its point cloud and boxes stay those of the previews. The previews are also the fallback. `CadModel.load` fetches and decodes them. Each shape's points are quantised to 16 bits over its box, with normals split at a 35° crease, so curved parts render smooth. Gratings and wire mesh come as their box alone and are drawn textured; on the gantry, the full guard sheets hide with the wire mesh.

**Plant centre**: `Story.PLANT` `{cx, cz}`. Line 2's placement, the morph vortex and the camera target are all derived from it.

**Scan**: the LiDAR sweep that cuts a line into solid and point cloud. `Story.scanState(scan)` turns a scan `{sx, dir, mir, morph}` into the clip plane, cloud cut and beam, so all three split at the same world x. `sx` runs along a line from its start; `mir` marks line 2.

| Label | Phase | What happens |
| --- | --- | --- |
| Scan 01 | intro (timed, `introPi`) | Line 1 is built from points on load |
| Scan 02 | erase1 | Line 1 is scanned back into points |
| Recalage | morph | Points swirl from line 1 to line 2, camera orbits 180° |
| Scan 03 | build2 | Line 2 is built from points |
| Scan 04 | erase2 | Line 2 is scanned back into points as the camera descends |

Tests: `node --test tests/story.test.mjs`.
