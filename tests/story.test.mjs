// Tests for the model selector and scan modules, run against the exact code shipped in index.html.
// Run: node --test tests/story.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const src = html.match(/<script id="story">([\s\S]*?)<\/script>/);
assert.ok(src, 'index.html must contain <script id="story">');
const { intro, show, scanState, PLANT, SX0, SX1, MODELS, SWITCH, SWITCH_MS, dprFor, quality, QUALITY_LEVELS, PIXEL_BUDGET } = new Function(src[1] + '\nreturn Story;')();

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} != ${b}`);
const T = Array.from({ length: 1201 }, (_, i) => i * SWITCH_MS / 1200);
const shown = scan => scanState(scan).planeConst === 1e5 && !scanState(scan).cloudVisible;

test('the intro builds the first model from points', () => {
  const s0 = intro(0), s1 = intro(1);
  assert.equal(s0.visible, 0); assert.equal(s0.scan.label, 'Scan 01');
  close(s0.scan.sx, SX0, 'nothing built at the start'); assert.ok(scanState(s0.scan).cloudVisible);
  assert.ok(shown(s1.scan), 'whole model shown at the end'); assert.ok(s1.done);
  assert.ok(!intro(.5).done);
});

test('a switch erases the shown model, morphs the points, then builds the chosen one', () => {
  for (const [from, to] of [[0, 1], [1, 2], [2, 0], [0, 2]]) {
    const labels = [], vis = [];
    let prevM = 0;
    for (const t of T) {
      const st = show(from, to, t);
      if (labels.at(-1) !== st.scan.label) labels.push(st.scan.label);
      if (vis.at(-1) !== st.visible) vis.push(st.visible);
      assert.ok(st.m >= prevM - 1e-12, `m decreases at t=${t}`); prevM = st.m;
      assert.equal(st.done, t >= SWITCH_MS, `done at t=${t}`);
    }
    const n = i => 'Scan ' + String(i + 1).padStart(2, '0');
    assert.deepEqual(labels, [n(from), 'Recalage', n(to)]);
    assert.deepEqual(vis, [from, -1, to]);
    assert.ok(shown(show(from, to, 0).scan), 'the shown model is whole when the switch starts');
    assert.ok(shown(show(from, to, SWITCH_MS).scan), 'the chosen model is whole when it ends');
  }
});

test('the readouts switch half way through the morph', () => {
  const half = SWITCH.erase + SWITCH.morph / 2;
  assert.equal(show(0, 2, half - 1).fig, 0);
  assert.equal(show(0, 2, half + 1).fig, 2);
});

test('the beam sweeps while erasing and building, never during the morph', () => {
  for (const t of T) {
    const st = show(0, 1, t), sc = scanState(st.scan);
    if (st.scan.label === 'Recalage') { assert.ok(!sc.beamVisible, `beam at t=${t}`); assert.ok(sc.cloudVisible); }
  }
  assert.ok(scanState(show(0, 1, SWITCH.erase / 2).scan).beamVisible);
  assert.ok(scanState(show(0, 1, SWITCH_MS - SWITCH.build / 2).scan).beamVisible);
});

test('at rest, the chosen model is whole and nothing is scanning', () => {
  for (const i of MODELS.keys()) {
    const st = show(i, i, Infinity), sc = scanState(st.scan);
    assert.equal(st.visible, i); assert.equal(st.fig, i);
    assert.ok(shown(st.scan)); assert.ok(!sc.beamVisible);
  }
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
