// gen-script.mjs - build script.json for scenario-walkthrough-video from the ticket's Gherkin scenarios, the test
// run's measurement file(s) and the verdict file(s). Nothing a viewer reads as a result is typed by hand:
//   result.pass / result.total  <- the verdict file (a scenario passes when EVERY verdict row naming its id is ok)
//   scene title, default captions <- the ticket's Gherkin (Scenario name, When / Then lines)
//   measuredAt, timer0, music intervals <- the measurement file (dotted path into the meta JSON)
//   measured text, status        <- the verdict rows' `detail` / `ok`
//   BEFORE measured text         <- the red run's verdict rows
// What stays editorial (and lives in plan.json): which scenarios, which recording, which meta path is the event.
//
//   node gen-script.mjs --plan plan.json --out script.json [--before on|off] [--focus on|off]
//   --focus on|off: per scene, plays ~2 s around each recorded action at 0.5x with a 1.6x zoom centred on
//   the element, holds each result 1.5 s at 1x, waits at 16x, waits over 3 s cut to a "⏩ loading N s" label. Reads the
//   action log the recorder saved into the meta (`actions`, overlay.mjs saveActions); a scene without it keeps the old
//   segments. Plan keys (all optional): `actionsPath` (default "actions"), per scene `window` [from, to] source seconds
//   (default: 20 s before `at` to `tail` after) and `focusLead`.
//
// plan.json (every path relative to plan.json; a `spec` is a number of source seconds, or {"path":"intervals.therapist.0.a",
// "plus":-30} = the value at that dotted path of the scene's meta file, plus an optional offset, or {"fromEvent":-30}):
// {
//   "ticket": "DEMO-1", "title": "Hold music in the waiting room", "ticketFile": "./ticket.md",
//   "story": {
//     "problem": "Callers heard silence and could not tell whether the call was connected.",
//     "before": "The old build played no hold music while the caller waited.",
//     "change": "The waiting room now starts measured hold music after connection.",
//     "after": "Callers hear a clear waiting signal until the therapist joins."
//   },
//   "verdict": ["now-verdict.json"],            // [{s, name, ok, detail}] rows from the verify run (several files are merged)
//   "beforeVerdict": ["before-verdict.json"],   // the red run's rows (needed only for BEFORE parts)
//   "where": "scenarios pass on the test environment", "fps": 30,
//   "cards": {"intro":150,"story":240,"list":180,"sceneIntro":75,"outro":240},
//   "source": "now-run1-therapist.webm", "meta": "now-run1-meta.json", "crop": [960,372,0,0],
//   "signal": {"on":"MUSIC ON","off":"SILENT"},                // omit for a feature with no on/off state
//   "music": {"file":"music.mp3","volume":0.7},                // omit for a silent video
//   "footnote": "...",
//   "scenes": [{
//     "id": "S2.1", "clip": "s21", "proof": "The caller hears music while waiting.",
//     "at": {"path":"intervals.therapist.0.a"},               // the event (measuredAt)
//     "timer0": {"path":"intervals.therapist.0.a","plus":-30},// optional, see warning below
//     "musicIntervals": "intervals.therapist",                // optional: array of {a,b} (or [a,b]) in this scene's meta
//     "rows": [["S2.1/S2.5"],["S2.1","volume"]],              // optional: verdict rows [s, name substring]; default = rows naming the id
//     "caps": [{"from":0,"text":"..."}],                      // optional: default = Gherkin When / Then lines
//     "lead": 3, "tail": 4, "wait": 8, "segs": [[a,b,speed]], "zoom": [t0,t1,scale,ox,oy], "source": "...", "meta": "...",
//     "before": {"source":"before-run1-therapist.webm","meta":"before-run1-meta.json","at":44.7,"len":2.5,"rows":[["S2.1/S2.5"]],"text":"..."}
//   }]
// }
import fs from 'fs';
import path from 'path';
import { buildFocus, toPicture, outSeconds } from './focus-plan.mjs';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i > -1 ? args[i + 1] : d; };
const planPath = path.resolve(arg('--plan', 'plan.json'));
const outPath = path.resolve(arg('--out', 'script.json'));
const showBefore = arg('--before', 'off') === 'on';
const focusOn = arg('--focus', 'on') !== 'off';// slow + zoom on each action, hold on results, skip loading (needs `actions` in the meta)
const dir = path.dirname(planPath);
const rel = (p) => path.resolve(dir, p);
const out = (p) => path.relative(path.dirname(outPath), rel(p)); // paths inside script.json are relative to script.json
const readJson = (p) => JSON.parse(fs.readFileSync(rel(p), 'utf8'));
const plan = readJson(planPath);
const warn = (m) => console.warn('WARN ' + m);
const die = (m) => { console.error('ERROR ' + m); process.exit(1); };
const storyKeys = ['problem', 'before', 'change', 'after'];
if (!plan.story || storyKeys.some((key) => typeof plan.story[key] !== 'string' || !plan.story[key].trim())) {
  die(`plan.story must contain plain-language ${storyKeys.join(', ')} text sourced from the approved ticket and implemented change`);
}

// ---- ticket Gherkin ----
const md = fs.readFileSync(rel(plan.ticketFile), 'utf8');
const gherkin = [...md.matchAll(/```gherkin\n([\s\S]*?)```/g)].map((m) => m[1]).join('\n');
const scen = {};
{
  let cur = null;
  for (const raw of gherkin.split('\n')) {
    const l = raw.trim(); const m = l.match(/^Scenario:\s+(\S+)\s+(.*)$/);
    if (m) { cur = scen[m[1]] = { id: m[1], name: m[2], steps: [] }; continue; }
    if (cur && /^(Given|When|Then|And|But) /.test(l)) cur.steps.push(l);
  }
}

// ---- verdicts ----
const rows = (files) => (files || []).flatMap((f) => readJson(f));
const vrows = rows(plan.verdict); const brows = rows(plan.beforeVerdict);
if (!vrows.length) die('plan.verdict is empty: the video needs the verdict file of the passing run');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const scenarioIds = (plan.scenes || []).map((scene) => scene.id).sort((a, b) => b.length - a.length);
const idPatterns = scenarioIds.map((id) => [id, new RegExp(`(?:^|[^\\w.-])${escapeRe(id)}(?=$|[^\\w.-])`)]);
const idsOf = (s) => idPatterns.filter(([, pattern]) => pattern.test(String(s))).map(([id]) => id);
const byId = {};
for (const r of vrows) for (const id of idsOf(r.s)) (byId[id] ||= []).push(r);
const total = Object.keys(byId).length;
const pass = Object.values(byId).filter((rs) => rs.every((r) => r.ok)).length;
const noId = vrows.filter((r) => !idsOf(r.s).length).map((r) => r.s);
if (noId.length) warn(`verdict rows with no scenario id are not counted: ${noId.join(', ')}`);
const pick = (list, sel, id) => {
  if (!sel) return list.filter((r) => idsOf(r.s).includes(id));
  return sel.map(([s, sub]) => { const r = list.find((x) => x.s === s && (!sub || x.name.includes(sub))); if (!r) die(`no verdict row ${s} ${sub || ''}`); return r; });
};

// ---- specs ----
const metas = {}; const meta = (p) => (metas[p] ||= readJson(p));
const dig = (o, dotted) => dotted.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const num = (spec, metaFile, ctx = {}) => {
  if (typeof spec === 'number') return spec;
  if (spec && spec.fromEvent !== undefined) return ctx.at + spec.fromEvent;
  if (spec && spec.path) { const v = dig(meta(metaFile), spec.path); if (typeof v !== 'number') die(`meta path ${spec.path} in ${metaFile} is not a number`); return v + (spec.plus || 0); }
  die('bad spec ' + JSON.stringify(spec));
};
const r3 = (x) => Math.round(x * 1000) / 1000;
const short = (t, id) => { // captions stay under 45 characters
  let s = t.replace(/^(Given|When|Then|And|But) /, ''); s = s[0].toUpperCase() + s.slice(1);
  if (s.length <= 45) return s;
  const cut = s.split(/ and |, /)[0]; if (cut.length <= 45) return cut;
  warn(`${id}: caption truncated: "${s}"`); return s.slice(0, 44).replace(/\s+\S*$/, '') + '…';
};

const scenes = plan.scenes.map((sc) => {
  const g = scen[sc.id]; if (!g) die(`scenario ${sc.id} not found in ${plan.ticketFile}`);
  const mf = sc.meta || plan.meta; const source = sc.source || plan.source;
  const at = r3(num(sc.at, mf));
  const t0 = sc.timer0 === undefined ? undefined : r3(num(sc.timer0, mf, { at }));
  if (t0 !== undefined && sc.timer0.fromEvent !== undefined) warn(`${sc.id}: timer0 is derived from the scenario's threshold, not measured; log the real wait start in the test run`);
  const lead = sc.lead ?? 3, tail = sc.tail ?? 4, wait = sc.wait ?? 8;
  const segs = sc.segs || (t0 !== undefined
    ? [[t0, r3(Math.max(t0, at - lead)), wait], [r3(Math.max(t0, at - lead)), r3(at + tail), 1]].filter(([a, b]) => b > a)
    : [[r3(Math.max(0, at - lead)), r3(at + tail), 1]]);
  let focus = null;
  if (focusOn && !sc.segs) { // focus mode: segments, zoom and labels from the recorder's action log; no log -> the old segs below
    const log = dig(meta(mf), sc.actionsPath || plan.actionsPath || 'actions');
    const crop = sc.crop || plan.crop;
    const win = sc.window || [r3(Math.max(0, at - (sc.focusLead ?? 20))), r3(at + tail)];
    const acts = Array.isArray(log) ? log.map((e) => ({ kind: e.kind, t: e.t, ...(e.tEnd ? { tEnd: e.tEnd } : {}), ...toPicture(e.box, { vw: e.vw, vh: e.vh, crop }) })) : [];
    focus = buildFocus(acts, win, { ...(plan.focusOpts || {}), ...(sc.focusOpts || {}) }); // optional: {around, hold, zoom, ...} from plan.json
    if (!focus) warn(`${sc.id}: focus mode but no recorded actions in ${win[0]}-${win[1]} s of ${mf}: old segments used`);
  }
  const vr = pick(vrows, sc.rows, sc.id); if (!vr.length) die(`no verdict row for ${sc.id}`);
  const measured = vr.map((r) => r.detail).join(' · ');
  const status = vr.every((r) => r.ok) ? 'pass' : 'fail';
  const when = g.steps.find((l) => /^When /.test(l)) || g.steps.find((l) => /^Given /.test(l)) || g.steps[0]; const then = g.steps.find((l) => /^Then /.test(l)) || g.steps[g.steps.length - 1];
  const caps = (sc.caps || [{ from: 0, text: short(when, sc.id) }, { from: at, text: short(then, sc.id) }]).map((c) => ({ from: r3(num(c.from, mf, { at })), text: c.text }));
  const setupStep = g.steps.find((l) => /^Given /.test(l)) || g.steps[0];
  const proofStep = then || g.steps[g.steps.length - 1];
  const plainStep = (text) => text.replace(/^(Given|When|Then|And|But) /, '').replace(/\s+/g, ' ').trim();
  const d = {
    id: sc.id,
    title: g.name,
    chapter: sc.chapter || 'ACCEPTANCE PROOF',
    setup: sc.setup || plainStep(setupStep),
    proof: sc.proof || plainStep(proofStep),
    clip: sc.clip,
    segs: focus ? focus.segs : segs,
    caps,
    measuredAt: at,
    measured,
    status,
    resultHold: sc.resultHold ?? plan.resultHold ?? 3,
  };
  if (sc.rec) d.recNow = sc.rec; // per-scene header text over the panel (e.g. a drawn page)
  if (sc.source) d.source = out(sc.source);
  if (sc.crop) d.crop = sc.crop;
  if (t0 !== undefined) { d.timer0 = t0; if (sc.timerTarget) d.timerTarget = sc.timerTarget; if (sc.timerLabel) d.timerLabel = sc.timerLabel; }
  if (sc.zoom) d.zoom = sc.zoom;
  if (focus) {
    d.zoomKeys = focus.zoomKeys;
    d.clickRings = focus.clickRings;
    d.labels = focus.labels;
    console.log(`${sc.id}: focus ${focus.groups} action window(s), ${focus.clickRings.length} click ring(s), ${focus.labels.length} cut load(s), ${outSeconds(focus.segs).toFixed(1)} s`);
  }
  if (sc.musicIntervals) {
    const arr = dig(meta(mf), sc.musicIntervals) || [];
    d.musicIntervals = arr.map((i) => (Array.isArray(i) ? i : [r3(i.a), r3(i.b)]));
  }
  if (sc.before) {
    const b = sc.before; const bm = b.meta || mf; const bat = r3(num(b.at, bm)); const len = b.len ?? 2.5;
    const br = pick(brows, b.rows, sc.id);
    if (!br.length) die(`no BEFORE verdict row for ${sc.id}: give before.rows or beforeVerdict`);
    if (br.every((r) => r.ok)) warn(`${sc.id}: the BEFORE rows all pass: that is not a red run`);
    const bmeasured = b.observed || br.map((r) => r.detail).join(' · ');
    d.before = { clip: sc.clip + '_before', source: out(b.source || source), segs: [[r3(Math.max(0, bat - len * 0.6)), r3(bat + len * 0.4), 1]],
      text: b.text || 'Old build: ' + short(then, sc.id), measured: bmeasured };
    if (b.rec) d.recBefore = b.rec;
    if (b.crop) d.before.crop = b.crop;
    if (b.zoom) d.before.zoom = b.zoom;
  }
  return d;
});

const defaultCards = { intro: 150, story: 240, list: 180, sceneIntro: 90, outro: 240 };
const script = {
  fps: plan.fps || 30,
  ticket: plan.ticket,
  title: plan.title,
  story: Object.fromEntries(storyKeys.map((key) => [key, plan.story[key].trim()])),
  result: { pass, total, where: plan.where || 'scenarios pass on the test environment' },
  cards: { ...defaultCards, ...(plan.cards || {}) },
  showBefore,
};
if (plan.music) script.music = { file: out(plan.music.file), volume: plan.music.volume ?? 0.7, intervals: [] };
script.footnote = plan.footnote;
if (plan.recNow) script.recNow = plan.recNow; // optional header text over the panel (default "real recording · test environment")
if (plan.recBefore) script.recBefore = plan.recBefore;
if (plan.listLabel) script.listLabel = plan.listLabel; // list-card heading (default "N OF THEM, ON THE REAL SCREEN")
script.scenes = scenes;
script.source = out(plan.source);
if (plan.crop) script.crop = plan.crop;
if (plan.signal) script.signal = plan.signal;
if (plan.music && !scenes.some((s) => s.musicIntervals)) { // single-recording shape: global intervals from the plan's meta
  const arr = plan.musicIntervals ? dig(meta(plan.meta), plan.musicIntervals) : null;
  if (arr) script.music.intervals = arr.map((i) => (Array.isArray(i) ? i : [r3(i.a), r3(i.b)]));
}
fs.writeFileSync(outPath, JSON.stringify(script, null, 2));
console.log(`script.json: ${scenes.length} scenes, result ${pass} of ${total} scenarios pass (from ${plan.verdict.join(', ')}), before ${showBefore ? 'on' : 'off'} -> ${outPath}`);
