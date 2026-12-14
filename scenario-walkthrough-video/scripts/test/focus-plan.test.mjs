// node --test scripts/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFocus, outSeconds, zoomAt, toPicture, fitScale } from '../focus-plan.mjs';

const click = (t, u = 0.3, v = 0.4, extra = {}) => ({ kind: 'click', t, u, v, w: 0.05, h: 0.05, ...extra });

test('S1.1 a click gets a readable window and a ring without zooming the screen', () => {
  const r = buildFocus([click(12.4)], [10, 20]);
  const win = r.segs.find((s) => s[2] === 0.65);
  assert.deepEqual(win, [11.15, 13.65, 0.65]);
  const z = zoomAt(r.zoomKeys, 12.4);
  assert.equal(z.s, 1); assert.equal(z.u, 0.3); assert.equal(z.v, 0.4);
  assert.deepEqual(r.clickRings, [{ t: 12.4, u: 0.3, v: 0.4 }]);
  assert.equal(zoomAt(r.zoomKeys, 11.15).s, 1); // eased in from 1x
});

test('S1.2 clicks 0.7 s apart share one window and each gets a ring', () => {
  const r = buildFocus([click(20.1, 0.3), click(20.8, 0.6)], [15, 30]);
  assert.equal(r.groups, 1);
  assert.equal(r.segs.filter((s) => s[2] === 0.65).length, 1);
  for (let t = 20.1; t <= 20.8; t += 0.05) assert.equal(zoomAt(r.zoomKeys, t).s, 1);
  assert.ok(zoomAt(r.zoomKeys, 20.45).u > 0.3 && zoomAt(r.zoomKeys, 20.45).u < 0.6); // pans
  assert.equal(r.clickRings.length, 2);
});

test('S2.1 the result holds 3 s at 1x without zoom', () => {
  const r = buildFocus([click(12.4), { kind: 'result', t: 12.9, u: 0.7, v: 0.6, w: 0.2, h: 0.3 }], [10, 20]);
  const hold = r.segs.find((s) => s[2] === 1);
  assert.deepEqual(hold, [13.65, 16.65, 1]);
  const z = zoomAt(r.zoomKeys, 15);
  assert.equal(z.u, 0.7); assert.equal(z.v, 0.6); assert.equal(z.s, 1);
  assert.ok(Math.abs(outSeconds([hold]) - 3) < 1e-9);
});

test('S2.2 no result logged: the hold remains full-screen', () => {
  const r = buildFocus([click(12.4, 0.2, 0.8)], [10, 20]);
  const z = zoomAt(r.zoomKeys, 15);
  assert.equal(z.u, 0.2); assert.equal(z.v, 0.8); assert.equal(z.s, 1);
});

test('S3.1 a long wait is cut to 1.5 s and labelled', () => {
  const r = buildFocus([click(5), click(20)], [0, 25]);
  const cut = r.labels.find((l) => l.text === '⏩ loading 10 s');
  assert.ok(cut, JSON.stringify(r.labels));
  const seg = r.segs.find((s) => s[0] === cut.from && s[1] === cut.to);
  assert.ok(Math.abs(outSeconds([seg]) - 1.5) < 0.001);
});

test('S3.2 a short wait plays at 8x, no label', () => {
  const r = buildFocus([click(5), click(12)], [3, 16]);
  const w = r.segs.find((s) => s[2] === 8 && s[0] >= 9.25 && s[1] <= 10.75);
  assert.ok(w, JSON.stringify(r.segs));
  assert.equal(r.labels.length, 0);
});

test('typing covers its whole run plus the margins', () => {
  const r = buildFocus([{ kind: 'type', t: 5, tEnd: 7, u: 0.5, v: 0.5, w: 0.3, h: 0.05 }], [0, 12]);
  assert.deepEqual(r.segs.find((s) => s[2] === 0.65), [3.75, 8.25, 0.65]);
});

test('segments never overlap and cover the whole window', () => {
  const r = buildFocus([click(3), click(9), click(9.5), click(30)], [0, 40]);
  let cur = 0;
  for (const [s, e] of r.segs) { assert.ok(s >= cur - 1e-9, `overlap at ${s}`); cur = e; }
  assert.ok(Math.abs(cur - 40) < 0.05);
});

test('no actions in the window: null (the generator falls back to the old segs, S5.2)', () => {
  assert.equal(buildFocus([click(50)], [0, 10]), null);
  assert.equal(buildFocus([], [0, 10]), null);
});

test('a big result box limits the zoom so it stays in view', () => {
  assert.equal(fitScale(1.6, 0.9, 0.4), 1);
  assert.equal(fitScale(1.6, 0.1, 0.1), 1.6);
});

test('toPicture maps a source box through the crop', () => {
  const p = toPicture({ x: 100, y: 100, w: 100, h: 50 }, { crop: [1280, 496, 0, 0] });
  assert.ok(Math.abs(p.u - 150 / 1280) < 1e-9 && Math.abs(p.v - 125 / 496) < 1e-9);
});

test('toPicture accepts a Playwright boundingBox (width/height) and rejects a broken box', () => {
  const p = toPicture({ x: 640, y: 471, width: 205, height: 44 }, { crop: [1280, 496, 0, 224] });
  assert.ok(Math.abs(p.u - 742.5 / 1280) < 1e-9 && Math.abs(p.v - (493 - 224) / 496) < 1e-9);
  assert.throws(() => toPicture({ x: 1, y: 2 }, {}));
});
