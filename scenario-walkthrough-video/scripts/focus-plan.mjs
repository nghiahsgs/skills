// focus-plan.mjs - the timing / segment / zoom math of the "focus" mode. Pure functions, no I/O: tested by
// scripts/test/focus-plan.test.mjs (node --test).
//
// Input: the actions the recorder logged (overlay.mjs: moveAndClick, typeInto, markResult) in RECORDING seconds,
// already reduced to the centre of the element as fractions of the displayed picture (u, v in 0..1) plus its size (w, h
// in 0..1), and a source window [a, b] of the scene.
// Output: segs [[start, end, speed]] (source seconds), clickRings, zoomKeys and labels, all in SOURCE seconds.
//
//   action window   [t - around, tEnd + around] at actionSpeed (0.65x), full-screen with a ring at each click
//   result hold     3 s at 1x right after the window
//   wait            every gap between the above: <= cutOver s plays at fastSpeed (8x); longer is cut to cutLen s and
//                   labelled "⏩ loading N s"
export const DEFAULTS = { around: 1.25, actionSpeed: 0.65, zoom: 1, hold: 3, fastSpeed: 8, cutOver: 3, cutLen: 1.5, ease: 0.3, minGap: 0.04 };
const r3 = (x) => Math.round(x * 1000) / 1000;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// Zoom that keeps a box of size w x h (fractions) inside the view: never more than `zoom`, never less than 1.
export function fitScale(zoom, w = 0, h = 0) {
  const big = Math.max(w, h);
  return big > 0 ? clamp(Math.min(zoom, 0.9 / big), 1, zoom) : zoom;
}

// actions: [{kind:'click'|'type'|'result', t, tEnd?, u, v, w?, h?}] sorted or not; win: [a, b]
export function buildFocus(actions, win, opt = {}) {
  const o = { ...DEFAULTS, ...opt };
  const [a, b] = win;
  const acts = actions.filter((x) => x.kind !== 'result' && x.t >= a && x.t <= b).sort((p, q) => p.t - q.t);
  const results = actions.filter((x) => x.kind === 'result' && x.t >= a && x.t <= b).sort((p, q) => p.t - q.t);
  if (!acts.length) return null;

  // 1. action windows, merged when they overlap (two clicks < 2*around apart share one window, one zoom, no zoom-out)
  const groups = [];
  for (const x of acts) {
    const w0 = Math.max(a, x.t - o.around), w1 = Math.min(b, Math.max(x.t, x.tEnd ?? x.t) + o.around);
    const g = groups[groups.length - 1];
    if (g && w0 <= g.w1) { g.w1 = Math.max(g.w1, w1); g.acts.push(x); } else groups.push({ w0, w1, acts: [x] });
  }

  // 2. result holds: the result is the first logged result after the group's last action (before the next group's first
  //    action); no result logged -> the last action's own box. The hold starts when the window ends, runs `hold` s at 1x.
  const holds = [];
  groups.forEach((g, i) => {
    const last = g.acts[g.acts.length - 1], nextT = i + 1 < groups.length ? groups[i + 1].acts[0].t : Infinity;
    const res = results.find((r) => r.t >= last.t && r.t < nextT);
    const box = res || last;
    const h0 = g.w1;
    const h1 = Math.min(b, h0 + o.hold, i + 1 < groups.length ? groups[i + 1].w0 : Infinity);
    holds.push({ h0, h1: Math.max(h0, h1), box, fromResult: !!res });
  });

  // 3. timeline of hot intervals and the waits between them
  const segs = [], labels = [];
  const wait = (s, e) => {
    const g = e - s;
    if (g < o.minGap) return;
    if (g <= o.cutOver) segs.push([r3(s), r3(e), o.fastSpeed]);
    else { segs.push([r3(s), r3(e), r3(g / o.cutLen)]); labels.push({ from: r3(s), to: r3(e), text: `⏩ loading ${Math.round(g)} s` }); }
  };
  let cur = a;
  groups.forEach((g, i) => {
    wait(cur, g.w0);
    segs.push([r3(g.w0), r3(g.w1), o.actionSpeed]);
    const h = holds[i];
    if (h.h1 - h.h0 >= o.minGap) segs.push([r3(h.h0), r3(h.h1), 1]);
    cur = Math.max(g.w1, h.h1);
  });
  wait(cur, b);

  // 4. zoom keys [{t, s, u, v}] in source seconds; consecutive keys are eased, so a hold that follows its window never
  //    zooms out in between, and a second click inside one window pans instead of zooming out.
  const keys = [];
  groups.forEach((g, i) => {
    const first = g.acts[0], last = g.acts[g.acts.length - 1], h = holds[i];
    const zs = (x) => fitScale(o.zoom, x.w, x.h);
    keys.push({ t: g.w0, s: 1, u: first.u, v: first.v });
    for (const x of g.acts) {
      keys.push({ t: Math.max(g.w0 + o.ease * o.actionSpeed, x.t), s: zs(x), u: x.u, v: x.v });
      if (x.tEnd && x.tEnd > x.t) keys.push({ t: x.tEnd, s: zs(x), u: x.u, v: x.v });
    }
    const hs = fitScale(o.zoom, h.box.w, h.box.h);
    if (h.h1 > h.h0) {
      keys.push({ t: h.h0, s: zs(last), u: last.u, v: last.v });
      keys.push({ t: Math.min(h.h0 + o.ease, h.h1), s: hs, u: h.box.u, v: h.box.v });
      keys.push({ t: Math.max(h.h0 + o.ease, h.h1 - o.ease), s: hs, u: h.box.u, v: h.box.v });
      keys.push({ t: h.h1, s: 1, u: h.box.u, v: h.box.v });
    } else keys.push({ t: g.w1, s: 1, u: last.u, v: last.v });
  });
  keys.sort((p, q) => p.t - q.t);
  const zoomKeys = keys.map((k) => ({ t: r3(k.t), s: r3(k.s), u: r3(k.u), v: r3(k.v) }));
  const clickRings = acts.filter((x) => x.kind === 'click').map(({ t, u, v }) => ({ t: r3(t), u: r3(u), v: r3(v) }));
  return { segs, zoomKeys, clickRings, labels, groups: groups.length };
}

// Output duration in seconds of a segs list.
export const outSeconds = (segs) => segs.reduce((acc, [s, e, sp]) => acc + (e - s) / sp, 0);

// Zoom state at source time t: {s, u, v}; mirrors frame.html (kept in sync by the test on the same keys).
export function zoomAt(keys, t, ease = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3)) {
  if (!keys || !keys.length) return { s: 1, u: 0.5, v: 0.5 };
  if (t <= keys[0].t) return { s: keys[0].s, u: keys[0].u, v: keys[0].v };
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i].t) {
      const p = keys[i - 1], q = keys[i], k = q.t > p.t ? ease((t - p.t) / (q.t - p.t)) : 1;
      return { s: p.s + (q.s - p.s) * k, u: p.u + (q.u - p.u) * k, v: p.v + (q.v - p.v) * k };
    }
  }
  const l = keys[keys.length - 1]; return { s: l.s, u: l.u, v: l.v };
}

// Recorder entry (source pixels) -> picture fractions, through the crop [w, h, x, y] and viewport. Clamped to the picture.
export function toPicture(box, { vw = 1280, vh = 720, crop } = {}) {
  const [cw, ch, cx, cy] = crop || [vw, vh, 0, 0];
  const bw = box.width ?? box.w, bh = box.height ?? box.h; // Playwright boundingBox() says width/height
  if (![box.x, box.y, bw, bh].every(Number.isFinite)) throw new Error('toPicture: bad box ' + JSON.stringify(box));
  const ux = (box.x + bw / 2 - cx) / cw, uy = (box.y + bh / 2 - cy) / ch;
  return { u: clamp(ux, 0.03, 0.97), v: clamp(uy, 0.03, 0.97), w: clamp(bw / cw, 0, 1), h: clamp(bh / ch, 0, 1) };
}
