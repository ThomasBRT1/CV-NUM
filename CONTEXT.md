# CV site — domain glossary

**Scroll story**: the sequence the hero plays as the visitor scrolls through `#hero` (800vh). Owned by the `Story` module (`<script id="story">` in `index.html`): `Story.story(rs, introPi)` returns everything the hero shows for a smoothed scroll progress `rs` in [0, 1].

**Phase**: one segment of the scroll story, stored as `[start, length]` in `Story.PHASES`:
tilt (top view → isometric), erase1, morph, build2, descend, erase2. Change timings there and nowhere else.

**Line 1**: the two-level steel platform, a static CAD model loaded from `plateforme.json` (delta-encoded shapes and their placed copies, exported from the 3D Builds design). Gratings are drawn as textured panels. Shown while the morph has not started; the camera frames it with its own box, then moves to line 2's box during the morph.

**Line 2**: the frozen-croissant line (dough → cartons). Shown once the morph is complete. It is turned half a turn about the plant centre, so it reads left to right after the camera's 180° orbit.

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
