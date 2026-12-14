// Demo-video overlay for Playwright recordings (demo-video skill).
// installOverlay(page) once per page: a visible cursor dot that follows the mouse, a click ring
// (two expanding rings) on every click, and a caption bar. Uses addInitScript, so it survives every
// navigation without re-injecting. Pattern from digitalsamba/claude-code-video-toolkit (MIT).
//
//   import { installOverlay, caption, moveAndClick } from '<skill dir>/overlay.mjs';
//   await installOverlay(page);
//   await caption(page, 'S1.1 Therapist opens the signed plan');
//   await moveAndClick(page, page.getByRole('button', { name: 'Reschedule' }));

import fs from 'node:fs';

const INIT = () => {
  // Everything lives in a CLOSED shadow root: Playwright locators (getByText, getByRole) cannot see the
  // caption or cursor, so they never collide with the app's own text.
  const css = `
    #cursor { position: fixed; width: 18px; height: 18px; margin: -9px 0 0 -9px; left: -100px; top: -100px;
      border-radius: 50%; background: rgba(255,59,48,.85); border: 2px solid #fff;
      box-shadow: 0 0 6px rgba(0,0,0,.45); transition: transform .08s; }
    #cursor.down { transform: scale(.7); }
    .ring { position: fixed; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%;
      border: 3px solid rgba(255,59,48,.95); animation: ring .7s ease-out forwards; }
    .ring.second { animation-delay: .15s; opacity: 0; }
    @keyframes ring { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(4.5); opacity: 0; } }
    #caption { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); max-width: 88vw;
      padding: 12px 22px; border-radius: 12px; background: rgba(17,17,17,.86); color: #fff;
      font: 600 min(24px, 4.4vw)/1.3 -apple-system, system-ui, sans-serif; text-align: center; }
    #caption:empty { display: none; }`;
  const ui = () => window.__demoUi;
  const add = () => {
    if (window.__demoUi || !document.body) return;
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>${css}</style><div id="cursor"></div><div id="caption"></div>`;
    document.documentElement.appendChild(host);
    const pg = document.createElement('style'); pg.textContent = 'html, body, * { cursor: none !important; }';
    document.head.appendChild(pg);
    window.__demoUi = { root, cursor: root.getElementById('cursor'), caption: root.getElementById('caption') };
    try { window.__demoUi.caption.textContent = sessionStorage.getItem('__demo_caption') || ''; } catch {}
    try {
      const pos = JSON.parse(sessionStorage.getItem('__demo_pos') || 'null');
      if (pos) { ui().cursor.style.left = pos.x + 'px'; ui().cursor.style.top = pos.y + 'px'; }
    } catch {}
  };
  const ring = (x, y) => {
    for (const second of [false, true]) {
      const r = document.createElement('div'); r.className = 'ring' + (second ? ' second' : '');
      r.style.left = x + 'px'; r.style.top = y + 'px'; ui().root.appendChild(r);
      setTimeout(() => r.remove(), 1100);
    }
  };
  document.addEventListener('mousemove', e => {
    if (!ui()) return;
    ui().cursor.style.left = e.clientX + 'px'; ui().cursor.style.top = e.clientY + 'px';
    try { sessionStorage.setItem('__demo_pos', JSON.stringify({ x: e.clientX, y: e.clientY })); } catch {}
  }, true);
  document.addEventListener('mousedown', e => { if (!ui()) return; ui().cursor.classList.add('down'); ring(e.clientX, e.clientY); }, true);
  document.addEventListener('mouseup', () => ui()?.cursor.classList.remove('down'), true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
};

// ---- action log: what the focus renderer needs to slow down and zoom on each action ----
// installOverlay(page) starts the clock; call it right after the page is created (the recording starts there too:
// measured once: video clock and test clock agree). Entries are in RECORDING seconds, boxes in viewport pixels.
//   {kind:'click'|'type'|'result', t, tEnd?, box:{x,y,w,h}, vw, vh, label?}
const LOGS = new WeakMap();
const logOf = (page) => {
  let l = LOGS.get(page);
  if (!l) { l = { t0: Date.now(), entries: [] }; LOGS.set(page, l); }
  return l;
};
const secs = (page) => Math.round((Date.now() - logOf(page).t0)) / 1000;
const record = (page, entry) => {
  const vp = page.viewportSize() || { width: 1280, height: 720 };
  logOf(page).entries.push({ ...entry, vw: vp.width, vh: vp.height });
};
export const actionLog = (page) => logOf(page).entries;
// Merge the log into a run's meta JSON file (key `actions`): gen-script.mjs (focus mode, the default) reads it from there.
export function saveActions(page, metaFile) {
  let meta = {};
  try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch {}
  meta.actions = actionLog(page);
  fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2));
}
// Mark what changed after an action (the form that opened, the chip that appeared): the hold zooms on this box.
// `locator` null = no box (the hold falls back to the click area).
export async function markResult(page, locator, label = '') {
  const box = locator ? await locator.boundingBox().catch(() => null) : null;
  if (box) record(page, { kind: 'result', t: secs(page), box, label });
}

export async function installOverlay(page) {
  logOf(page); // start the action clock
  await page.addInitScript(INIT);
  await page.evaluate(INIT).catch(() => {}); // the page already open
}

// Caption bar text ('' hides it). Kept across navigations in sessionStorage.
export async function caption(page, text) {
  await page.evaluate(t => {
    try { sessionStorage.setItem('__demo_caption', t); } catch {}
    if (window.__demoUi) window.__demoUi.caption.textContent = t;
  }, text);
}

// Glide the cursor to the element's centre (so the viewer sees where it goes), pause, click: the ring fires.
export async function moveAndClick(page, locator, { steps = 25, pauseMs = 250, afterMs = 700 } = {}) {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  if (!b) throw new Error('moveAndClick: element has no box');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps });
  await page.waitForTimeout(pauseMs);
  record(page, { kind: 'click', t: secs(page), box: b });
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(afterMs);
}

// Click the field, type like a person (delay per key), logging the typing run [t, tEnd] and the field's box.
export async function typeInto(page, locator, text, { delay = 90, afterMs = 500 } = {}) {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  if (!b) throw new Error('typeInto: element has no box');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 });
  await page.mouse.down(); await page.mouse.up();
  const t = secs(page);
  await locator.pressSequentially(text, { delay });
  record(page, { kind: 'type', t, tEnd: secs(page), box: b });
  await page.waitForTimeout(afterMs);
}
