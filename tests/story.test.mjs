// Tests for the scroll-story and scan modules, run against the exact code shipped in index.html.
// Run: node --test tests/story.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const src = html.match(/<script id="story">([\s\S]*?)<\/script>/);
assert.ok(src, 'index.html must contain <script id="story">');
const { story, scanState, PLANT, SX0, SX1, dprFor, quality, QUALITY_LEVELS, PIXEL_BUDGET } = new Function(src[1] + '\nreturn Story;')();

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} != ${b}`);
const RS = Array.from({ length: 1001 }, (_, i) => i / 1000);

/* Oracle: the frame() phase logic and setScan() formulas as they were before the refactor (v27). */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function oracle(rs, pi) {
  const k = ease(clamp((rs - .01) / .15));
  const pe1 = clamp((rs - .19) / .11);
  const m = clamp((rs - .31) / .17);
  const pb = clamp((rs - .5) / .12);
  const q = ease(clamp((rs - .75) / .23));
  const pe2 = clamp((q - .08) / .8);
  const line2 = m >= 1;
  let set, scanTxt, pct, uM;
  const setScan = (sx, dir, morph, mir = false) => {
    const on = !morph && sx > SX0 && sx < SX1, g = mir ? -1 : 1;
    set = {
      planeNx: -g, planeConst: sx >= SX1 ? 1e5 : mir ? sx - 1 : sx, uSg: morph ? 1 : g,
      uSx: morph ? -1e5 : mir ? sx - 1 : sx, cloudVisible: morph || sx < SX1, beamVisible: on,
      beamX: on ? (mir ? 1 - sx : sx) : null, beamScaleX: on ? dir * g : null,
    };
  };
  if (m <= 0) {
    uM = 0;
    const sxI = lerp(SX0, SX1, ease(pi)), sxE = lerp(SX1, SX0, ease(pe1));
    if (sxE < sxI) setScan(sxE, -1, false); else setScan(sxI, 1, false);
    scanTxt = pe1 > 0 ? 'Scan 02' : 'Scan 01'; pct = pe1 > 0 ? pe1 : pi;
  } else if (!line2 || pb <= 0) {
    uM = m; setScan(SX0, 1, true);
    scanTxt = 'Recalage'; pct = m;
  } else {
    uM = 1;
    const sxB = lerp(SX0, SX1, ease(pb)), sxE = lerp(SX1, SX0, ease(pe2));
    if (sxE < sxB) setScan(sxE, -1, false, true); else setScan(sxB, 1, false, true);
    scanTxt = pe2 > 0 ? 'Scan 04' : 'Scan 03'; pct = pe2 > 0 ? pe2 : pb;
  }
  return {
    k, q, m, uM, l1Visible: m <= 0, l2Visible: line2, set, scanTxt, pct, fig: m < .5 ? 1 : 2,
    stageOpacity: Math.round((1 - .5 * q) * 100) / 100, hudOpacity: clamp(1 - q * 2),
  };
}

test('story + scanState reproduce the previous scroll story exactly', () => {
  for (const pi of [0, .4, 1]) for (const rs of RS) {
    const o = oracle(rs, pi), st = story(rs, pi), sc = scanState(st.scan), at = `rs=${rs} pi=${pi}`;
    close(st.k, o.k, `k ${at}`); close(st.q, o.q, `q ${at}`); close(st.m, o.m, `m ${at}`);
    close(st.m, o.uM, `uM ${at}`);
    assert.equal(st.l1Visible, o.l1Visible, `l1 ${at}`);
    assert.equal(st.l2Visible, o.l2Visible, `l2 ${at}`);
    assert.equal(st.scan.label, o.scanTxt, `label ${at}`);
    close(st.scan.pct, o.pct, `pct ${at}`);
    assert.equal(st.fig, o.fig, `fig ${at}`);
    close(st.stageOpacity, o.stageOpacity, `stage ${at}`);
    close(st.hudOpacity, o.hudOpacity, `hud ${at}`);
    for (const key of ['planeNx', 'planeConst', 'uSg', 'uSx']) close(sc[key], o.set[key], `${key} ${at}`);
    assert.equal(sc.cloudVisible, o.set.cloudVisible, `cloud ${at}`);
    assert.equal(sc.beamVisible, o.set.beamVisible, `beam ${at}`);
    if (sc.beamVisible) { close(sc.beamX, o.set.beamX, `beamX ${at}`); close(sc.beamScaleX, o.set.beamScaleX, `beamScale ${at}`); }
  }
});

test('phases grow monotonically with scroll', () => {
  let prev = story(0, 1);
  for (const rs of RS) {
    const st = story(rs, 1);
    for (const key of ['k', 'q', 'm']) assert.ok(st[key] >= prev[key] - 1e-12, `${key} decreases at rs=${rs}`);
    prev = st;
  }
});

test('scan labels follow Scan 01 → 02 → Recalage → 03 → 04, and the line switches once', () => {
  const labels = [], lines = [];
  for (const rs of RS) {
    const st = story(rs, 1);
    if (labels.at(-1) !== st.scan.label) labels.push(st.scan.label);
    if (lines.at(-1) !== st.line) lines.push(st.line);
  }
  assert.deepEqual(labels, ['Scan 01', 'Scan 02', 'Recalage', 'Scan 03', 'Scan 04']);
  assert.deepEqual(lines, [1, 'morph', 2]);
});

test('on the mirrored line, solid clip, cloud cut and beam share one world x', () => {
  for (const sx of [-30, -5, 0, 12.5, 30]) for (const dir of [1, -1]) for (const mir of [false, true]) {
    const sc = scanState({ sx, dir, mir, morph: false }), g = mir ? -1 : 1;
    const wx = mir ? 2 * PLANT.cx - sx : sx;
    close(sc.beamX, wx, 'beam');
    close(sc.planeConst / g, wx, 'clip plane');
    close(sc.uSx / g, wx, 'cloud cut');
    assert.equal(sc.uSg, g);
  }
});

/* ---------- render quality: pixel budget and two-way ladder ---------- */
const run = (st, ms, n) => { for (let i = 0; i < n; i++) st = quality(st, ms); return st; };

test('pixel budget: phones render near native, desktops share the same budget', () => {
  assert.ok(dprFor(390, 844, 3) >= 2.8, `phone got ${dprFor(390, 844, 3)}`);
  assert.ok(dprFor(1440, 900, 2) > 1.4 && dprFor(1440, 900, 2) < 1.5, `laptop got ${dprFor(1440, 900, 2)}`);
  assert.equal(dprFor(1920, 1080, 1), 1);
});

// desktop screens were drawing 1.4 to 2.3 times the phone's pixels (plus MSAA and soft shadows), so the
// computer version ran less smoothly than the phone: no screen may draw more than the budget, except at 1x
test('no screen draws more than the pixel budget (1x is the floor)', () => {
  for (const [w, h, d] of [[390, 844, 3], [430, 932, 3], [1280, 760, 2], [1440, 900, 2], [1536, 864, 1.25], [1920, 1080, 1.5], [1920, 1080, 2], [2560, 1440, 1]]) {
    const r = dprFor(w, h, d), px = w * h * r * r;
    assert.ok(r >= 1 && r <= d, `${w}x${h}@${d}: dpr ${r}`);
    assert.ok(px <= Math.max(PIXEL_BUDGET * 1.001, w * h), `${w}x${h}@${d} draws ${(px / 1e6).toFixed(2)} Mpx`);
  }
});

test('sustained slow frames step down one level at a time and stop at the last level', () => {
  let st = quality(undefined, 16), seen = [st.level];
  for (let i = 0; i < 400; i++) { st = quality(st, 30); if (seen.at(-1) !== st.level) seen.push(st.level); }
  assert.deepEqual(seen, QUALITY_LEVELS.map((_, i) => i));
});

test('sustained fast frames recover full quality', () => {
  let st = run(quality(undefined, 16), 30, 400);
  assert.equal(st.level, QUALITY_LEVELS.length - 1);
  st = run(st, 10, 2000);
  assert.equal(st.level, 0);
});

test('a short burst of slow frames does not change quality', () => {
  let st = run(quality(undefined, 12), 12, 120), worst = 0;
  for (const ms of [...Array(4).fill(60), ...Array(120).fill(12)]) { st = quality(st, ms); worst = Math.max(worst, st.level); }
  assert.equal(worst, 0, 'quality dropped during a short burst');
});

test('frames hovering between the thresholds never flap', () => {
  let st = quality(undefined, 18), changes = 0, lv = st.level;
  for (let i = 0; i < 3000; i++) { st = quality(st, i % 2 ? 16 : 20); if (st.level !== lv) { changes++; lv = st.level; } }
  assert.equal(changes, 0);
});

test('the phone floor keeps resolution at 2x or more at every level', () => {
  for (const q of QUALITY_LEVELS) assert.ok(Math.max(2, dprFor(390, 844, 3) * q.res) >= 2);
  assert.ok(QUALITY_LEVELS.at(-1).res < 1, 'last level must trade resolution');
  assert.ok(QUALITY_LEVELS.findIndex(q => q.res < 1) > QUALITY_LEVELS.findIndex(q => q.shadowMap < QUALITY_LEVELS[0].shadowMap), 'shadows are cheapened before resolution');
});

// a level change must never touch what shaders are compiled from (shadow filter type, env map...):
// recompiling every material froze the page for whole seconds on each step of the ladder
test('changing quality level never forces a shader recompile', () => {
  const SHADER_KEYS = ['soft', 'shadowType', 'env'];
  for (const q of QUALITY_LEVELS) for (const k of SHADER_KEYS) assert.equal(q[k], QUALITY_LEVELS[0][k], `level ${QUALITY_LEVELS.indexOf(q)} changes "${k}"`);
});
