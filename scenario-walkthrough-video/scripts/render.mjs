// Free renderer: script.json + frame.html -> PNG frames (Playwright) -> mp4 (ffmpeg).
// usage: node render.mjs --script <script.json> --work <work dir> [--stills 100,300,900] [--workers 4]
// <work dir> holds frames/<clip>/00001.jpg (made by prepare.py) and receives out/.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

// playwright-core (or playwright) is installed in the directory you run this from, not next to this file
const req = createRequire(path.join(process.cwd(), 'noop.js'));
let chromium;
try { ({ chromium } = req('playwright-core')); } catch { ({ chromium } = req('playwright')); }

const dir = path.dirname(new URL(import.meta.url).pathname);
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const scriptPath = path.resolve(arg('--script', 'script.json'));
const work = path.resolve(arg('--work', '.'));
const script = JSON.parse(fs.readFileSync(scriptPath, 'utf8'));
const workers = +arg('--workers', 4);
const stills = arg('--stills', '');
const out = path.join(work, 'out'); fs.mkdirSync(path.join(out, 'png'), { recursive: true });

// any Chromium works. Order: CHROME_PATH, a cached Playwright headless shell, then Google Chrome in /Applications.
// Example (macOS): CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome".
const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const shell = process.env.CHROME_PATH || (fs.existsSync(cache) ? fs.readdirSync(cache) : []).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse()
  .map((d) => path.join(cache, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell')).find((p) => fs.existsSync(p)) || (fs.existsSync(MAC_CHROME) ? MAC_CHROME : undefined);
if (!shell) { console.error('no Chromium found: set CHROME_PATH'); process.exit(2); }

const browser = await chromium.launch({ executablePath: shell });
const open = async () => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(dir, 'frame.html')).href);
  const info = await page.evaluate(([s, b]) => window.init(s, b), [script, pathToFileURL(work).href + '/']);
  return { page, info };
};
const first = await open();
const { total, fps, music } = first.info;
const frames = stills ? stills.split(',').map(Number) : [...Array(total).keys()];
const t0 = Date.now();
let next = 0;
const run = async ({ page }) => {
  while (next < frames.length) {
    const g = frames[next++];
    await page.evaluate((n) => window.setFrame(n), g);
    await page.screenshot({ path: path.join(out, 'png', String(g).padStart(5, '0') + '.png') });
  }
};
const pages = [first]; for (let i = 1; i < (stills ? 1 : workers); i++) pages.push(await open());
await Promise.all(pages.map(run));
await browser.close();
console.log(`frames: ${frames.length} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (stills) process.exit(0);

const outFile = path.join(out, `${script.ticket}-scenario-video.mp4`);
// audio: the real track, placed where the measured intervals say it played
if (!script.music || !music.length) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', path.join(out, 'png', '%05d.png'), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', outFile], { stdio: 'inherit' });
  console.log('wrote', outFile, '(no audio)'); process.exit(0);
}
const vol = script.music.volume;
const ins = [], fc = [];
music.forEach(([a, b], i) => {
  const len = b - a;
  ins.push('-i', path.resolve(path.dirname(scriptPath), script.music.file));
  fc.push(`[${i + 1}:a]atrim=0:${len},afade=t=in:d=0.25,afade=t=out:st=${Math.max(0, len - 0.1)}:d=0.1,volume=${vol},adelay=${Math.round(a * 1000)}:all=1[a${i}]`);
});
fc.push(`${music.map((_, i) => `[a${i}]`).join('')}amix=inputs=${music.length}:normalize=0,apad[aout]`);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', path.join(out, 'png', '%05d.png'), ...ins,
  '-filter_complex', fc.join(';'), '-map', '0:v', '-map', '[aout]', '-t', String(total / fps),
  '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', outFile], { stdio: 'inherit' });
console.log('music ranges (s):', JSON.stringify(music), '\nwrote', outFile);
