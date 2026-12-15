---
name: scenario-walkthrough-video
description: Turn the passing Playwright run of a feature (plus its red run on the old build) into a short captioned 16:9 video that walks through its scenarios, BEFORE then NOW, using only ffmpeg and Playwright. Use when a PR, a release note or a team update needs a video proof, after the feature's end-to-end tests have passed.
metadata:
  version: 1.0.0
---

# Scenario walkthrough video

Builds a 1920x1080 video from: the raw browser recording of the passing test run, the measured events of that run, the
verdict file, the feature's Gherkin scenarios, and (for BEFORE) a short piece of the red run. No paid video library:
ffmpeg cuts and encodes, one HTML page draws each frame, Playwright screenshots the page.

Fixed shape:

1. **Outcome card (at least 5 s).** Ticket id, feature name, one plain-language sentence naming the user problem, and
   `N of M scenarios pass`. The verdict still appears first, but never without context.
2. **Ticket story card (at least 7 s).** Three large panels: **BEFORE · THE BUG**, **WHAT CHANGED**, and
   **NOW · USER OUTCOME**. Text comes from the approved ticket and reviewed implementation diff.
3. **Scenario overview (at least 5 s).** The scenarios this video shows, in the order a reviewer will see them.
4. **One chapter per scenario:** a 3 s **CHAPTER BREAK** names the next scenario, says what it proves, and counts down
   so viewers can pause or reorient. Then an optional **BEFORE**
   (at least 3 s of the red run, red frame, `FAIL · observed: ...`) immediately before **NOW** (the real recording,
   green tag). NOW holds the measured result for at least 3 s.
5. **Closing card (at least 7 s).** Each scenario with pass or FAIL and its measured value, plus one sentence saying what
   is recorded and what is drawn.

Two cuts from the same plan: **short team cut ~45 s** (3-5 scenarios, BEFORE optional: `--before off`), **PR cut** (every
filmable scenario, BEFORE kept: `--before on`; scenarios that cannot be filmed are named on the closing card with the
reason, never silently dropped).

## Version gate

Before recording or rendering anything, run:

```bash
python3 <skill-directory>/scripts/check_version.py
```

It compares this `SKILL.md`'s `metadata.version` with the same skill on
`nghiahsgs/skills` `main`. Handle its JSON `status`:

- `current` or `local_newer`: continue.
- `unavailable`: warn that the check could not run, then continue. A network
  outage must not block the work.
- `update_available`: stop before recording or rendering. Report both versions and ask the user to update
  with `npx skills add nghiahsgs/skills --skill scenario-walkthrough-video` (same agent and scope
  flags as the original install), then start a new session.
- `invalid_local`: stop; the installed skill cannot be versioned safely.

Only read the remote version. Never run remote content or overwrite the
installed skill.

## Hard rules

- **No personal data: test data only.** Use test accounts and synthetic names on screen; never a real customer, patient,
  employee, phone number or email. Crop or cut anything else out.
- **Every drawn number comes from the run.** Timer end values, signal on/off times, `measured:` lines are copied from the
  run's measurement file / verdict. Never type a number by hand. No measurement, no drawing.
- **`result.pass` and `result.total` come from the verdict file,** never from the ticket text and never typed
  (`gen-script.mjs` computes them: a scenario passes when every verdict row naming its id is ok).
- **A failed scenario is shown as failed** (`"status": "fail"`). Never render a clean video for a run that failed.
- **BEFORE comes from the red run of the same scenario** (old build, `beforeVerdict` rows must be `ok: false`; the generator
  warns if they are not). If the old build can no longer be replayed, use a captioned card and say so on the closing card.
- **Source is the passing test run of this feature.** Never write a separate browser script for the video.
- **Tell the ticket's story before showing test mechanics.** A viewer with no ticket context must understand who had
  the problem, what the old behavior was, what changed, and what the user gets now.
- **Every scenario says why it exists.** Precede its recording with a plain-language `This proves:` statement sourced
  from its AC/AS. Do not make viewers infer the purpose from a test title.
- **Use human language.** Verdict details shown on screen describe observable product behavior. Raw locator errors,
  stack traces and phrases such as `element(s) not found` belong in logs, not the primary caption.
- **Readable pacing is a correctness requirement.** Do not optimize the PR cut for minimum duration. Context cards,
  proof cards and measured results must remain long enough to read at normal speed.
- **Say what is drawn.** Keep the `footnote` sentence on the closing card.
- **Do not commit** recordings, frames or rendered videos. Work in a scratch directory.

## Inputs

1. **The passing run's recording**: one browser, 1280x720 for desktop screens; record mobile-first screens in a mobile
   viewport (e.g. 390x844) and place the phone frame centred in the 16:9 card. Use `recordVideo`, `slowMo` 50-100 ms and
   a 0.5-1.5 s pause after each result. Copy `overlay.mjs` next to your tests (`installOverlay(page)`: red cursor dot +
   click ring) and use `moveAndClick(page, locator)`; **do not call `caption()` and do not put cards inside the
   recording**: the frame page draws captions and cards, and a caption burned into the recording only forces a crop.
   Import with `import { installOverlay, moveAndClick } from './overlay.mjs'` (adjust the path).
2. **The measurement file** of the same run (JSON): event times in **recording seconds**. The video clock and the test's
   own clock agree (verified: an event seen at 44.70 s in the video was logged at 44.72 s by the test), so use meta seconds
   as recording seconds. Do NOT add `video duration - meta total`: the extra length is at the END of the recording.
3. **The verdict file**: `[{ "s": "S2.1", "name": "...", "ok": true, "detail": "play at +30.0 s" }]` (your e2e JSON
   report reduced to rows). One or more files; `s` carries the scenario id.
4. **The Gherkin** (a ```gherkin block in a markdown file with `Scenario: S2.1 name` lines: titles and default captions
   come from it).
5. **The red run** (optional, for BEFORE): its recording, meta and verdict.

## Steps

1. **Plan.** Write `plan.json` (reference at the top of `scripts/gen-script.mjs`; working example in `example/plan.json`).
   Add a required `story` object with `problem`, `before`, `change`, and `after`. Ground the first, second and fourth
   fields in the ticket's AS IS / TO BE language; ground `change` in the reviewed diff, then phrase it for a product
   reviewer rather than as a code snippet. Add a `proof` sentence to each scenario.
   One entry per scenario: which recording, which meta path is the event (`"at": {"path": "events.saveToast"}`),
   optional timer start, optional BEFORE window. Short cut: one happy scenario per acceptance criterion first, then the
   edge a viewer would ask about. Propose the list and get it approved before rendering.
2. **Generate `script.json` (never type it):**
   ```bash
   node scripts/gen-script.mjs --plan <plan.json> --out <work>/script.json --before on   # or off for the short cut
   ```
   It prints `result X of Y scenarios pass (from <verdict files>)` and fails when the required ticket story is absent.
   It also WARNs about derived timer starts, truncated captions and BEFORE rows that are not red.
3. **Prepare clips and frames** (always `python3 -I`):
   ```bash
   python3 -I scripts/prepare.py --script <script.json> --work <work dir>
   ```
   Done when every line prints a frame count with no `MISMATCH`. The check allows ±1 frame: trim/setpts/fps rounding
   at segment joins makes `got` land one frame either side of `expected` (e.g. 73-76 for 75).
4. **Check a few frames before the full render.**
   ```bash
   cd <work dir> && npm i playwright-core
   node <skill>/scripts/render.mjs --script <script.json> --work <work dir> --stills 60,200,400,900
   ```
   Open the PNGs in `<work dir>/out/png/`. Look for: caption wrapping to three lines, a click ring that misses its target,
   screen, a timer that does not reach its end value, a signal that is on while the recording shows it off, a burned-in
   card or caption from the recording leaking into a window.
5. **Render.** `node <skill>/scripts/render.mjs --script <script.json> --work <work dir>` -> `<work>/out/<ticket>-scenario-video.mp4`.
   Reference timing: about 1,500 frames in under a minute with 4 workers on an Apple silicon laptop.
   **Chromium:** set `CHROME_PATH` to a Chrome/Chromium binary; otherwise a cached Playwright headless shell or Google
   Chrome in `/Applications` is tried.
6. **Verify the result, then review it against the scenarios.**
   - Duration equals `total frames / fps`.
   - Audio (only when `music` is set): loudness inside and outside each printed music range:
     `ffmpeg -ss <t> -t 1 -i <video> -af volumedetect -vn -f null - 2>&1 | grep mean_volume`; inside audible, outside silent.
   - Contact sheet: `ffmpeg -i <video> -vf "fps=1/5,scale=640:-1,tile=4x3" -frames:v 1 sheet.jpg`, read it.
   - **Review checklist** (a person, or a second agent that sees ONLY the ticket story, acceptance criteria, scenarios and sampled
     frames every 2-3 s plus, for audio, the waveform and a `silencedetect` map). Per scenario: shown / not shown /
     contradicted (frame + timestamp). Flag: verdict not first, two screens at once, captions too small, a drawn element
     without its meaning, personal data of a real person, a BEFORE that is not red, sound where the scenario says silence,
     and **seed data that looks fake**: "Unknown", an empty column, `undefined`, `N/A` or placeholder text in any frame.
     Fix the seed, not the frame: data on screen must look real (fabricated names, real-looking codes, every linked record
     present). Also flag **visible UI defects** in the product itself (a control misaligned with its label, text cut off
     or overlapping, a button half hidden, broken layout at the recorded size): file each one in your tracker and name it
     in the post. Check **pacing**: every click slowed with a ring on it, loading over 3 s fast-forwarded, no still
     frame over 2 s, captions readable at phone size. Fix and review again (at most 2 rounds).
   - **Comprehension gate (required):** give a fresh-context reviewer only the rendered video as ordered frames and
     captions. Do not give them the implementation transcript. Ask: (1) who had what problem before, (2) what behavior
     changed, (3) what the user gets now, (4) what each scenario group proves, and (5) what remains unclear. Pass only
     when answers 1-3 match the approved ticket, every scenario is accounted for, and nothing material is unclear.
     Technical checks, a green suite and a readable contact sheet do not substitute for this gate. Re-caption,
     re-pace or re-render and test again, at most 2 rounds.
   - Report what you checked and what you did not (for example: not listened to by a person).

## Focus mode (the default; `--focus off` gives the old segments)

Easier to watch: slow each action and mark clicks without changing the viewer's spatial context, hold each result, and skip loading without making the interaction look
unnaturally frantic. Per scene:

- **Action** (click or typing): ~2.5 s around it at 0.65x. Keep the full screen visible and draw a short amber ring at
   each click. Clicks closer than 2 s share one action window.
- **Result:** 3 s at 1x right after. Keep the full screen visible so the viewer does not have to reorient.
- **Zoom is exceptional, not the default.** Use `focusOpts.zoom` only when the target is genuinely unreadable at 1x;
  prefer a click ring because repeated zooming and panning makes browser walkthroughs harder to follow.
- **Wait:** 8x with a speed badge; a wait over 3 s is cut to 1.5 s and labelled `⏩ loading N s`.

Record with `overlay.mjs`: `installOverlay(page)` right after `newPage()` (starts the action clock), then `moveAndClick`,
`typeInto(page, locator, text)` and `markResult(page, locator)`, and `saveActions(page, metaFile)` at the end (adds
`actions` to the run's meta JSON). Generate with `node scripts/gen-script.mjs --plan plan.json --out script.json` (focus is
on by default; `--focus off` for the old segments); plan keys `window` [from, to] (source seconds, default 20 s before
`at` to `tail` after), `focusLead`, `actionsPath`. A scene whose meta has no actions in its window warns and keeps the old
segments, so old plans render unchanged.

**Still check** (run it on every video; a render fails it):
`python3 -I scripts/still_check.py <video.mp4> --script <script.json>` exits 1 and names the time of any still stretch over
2 s (title, list and closing cards skipped). Tests: `node --test scripts/test/*.test.mjs` and
`python3 -I scripts/test/test_still_check.py`. Math lives in `scripts/focus-plan.mjs`.

## `script.json` fields (generated; edit `plan.json` instead)

| Field | Meaning |
|---|---|
| `fps` | Output frame rate. 30. |
| `ticket`, `title` | Result card; `ticket` also names the output file. |
| `story` | Required `{problem,before,change,after}` ticket narrative rendered before the scenario list. |
| `result` | `{pass, total, where}`. From the verdict. The number turns red when `pass < total`. |
| `cards` | Frame counts for `intro`, `story`, `list`, `sceneIntro`, and `outro`. Defaults enforce readable holds. |
| `showBefore` | `true`: each scene's `before` part is cut and played before NOW. |
| `cards` | Length in frames of `intro`, `list`, `outro`. |
| `source` | Raw recording, path relative to `script.json`. A scene or a `before` may set its own `source`. |
| `crop` | Optional `[w, h, x, y]` in source pixels. **Must have the 1640x636 aspect (2.58:1)**, e.g. `[1280, 496, 0, 0]` of a 1280x720 recording; per-scene `crop` moves the window (`y` offset) onto the changed area. |
| `signal` | `{on, off}` labels of the on/off indicator (`MUSIC ON` / `SILENT`). **Omit for a feature with no such state: no panel is drawn.** |
| `music` | Optional `{file, volume, intervals}`; `intervals` are `[start, end]` in source seconds from the measurement file. A scene may carry its own `musicIntervals` (its recording differs). Omit for a silent video. |
| `footnote` | Closing-card sentence: what is recorded, what is drawn. |
| `scenes[].id`, `.title` | Scenario id and name (from the Gherkin). |
| `scenes[].chapter`, `.setup`, `.proof` | Human-readable scenario introduction; `proof` explains why the AS matters. |
| `scenes[].clip` | Name of the cut clip and its frames folder. |
| `scenes[].segs` | `[[source start, source end, speed], ...]`. Waiting runs at 8, events at 1; the generator starts the event segment 3 s before the event. |
| `scenes[].timer0`, `.timerTarget`, `.timerLabel` | Optional counted wait: source second it begins (default target 30, label `seconds<br>alone`). |
| `scenes[].caps` | `[{from, text}]`, `from` in source seconds, each text under 45 characters. |
| `scenes[].measuredAt`, `.measured`, `.status` | Event second; verdict `detail` text; `pass`/`fail` from the verdict `ok`. |
| `scenes[].clickRings`, `.zoomKeys`, `.labels` | Focus mode: click positions, optional eased zoom keys, and cut-wait labels, all in source seconds. |
| `scenes[].zoom` | `[t0, t1, scale, originX%, originY%]` (origin optional, default top centre `50, 4`). |
| `scenes[].before` | `{clip, source, segs, text, measured, crop?, zoom?}`: 2-3 s from the red run; `measured` is the red verdict's `detail`. |

All times inside a part are **source seconds** (time in that part's own recording). The page converts frame numbers back to
source seconds through `segs`, so timer, signal, captions and audio stay aligned when a segment is sped up.

## Files

- `scripts/gen-script.mjs`: plan + Gherkin + meta + verdicts -> `script.json` (computes `result`).
- `scripts/prepare.py`: cuts and speeds up clips (NOW and BEFORE), splits into frames, checks counts (±1).
- `scripts/frame.html`: `init(script, base)` then `setFrame(n)` draws frame `n`. No clock, no library. Change the look here.
- `scripts/render.mjs`: screenshots every frame with Playwright, ffmpeg joins frames and audio.
- `overlay.mjs`: cursor dot + click ring and the action log for the recording (the `caption()` bar is legacy; do not use it).
- `example/`: a fabricated plan (`plan.json`), Gherkin (`ticket.md`), verdict and meta files. The recordings it points to
  (`./recordings/now.webm`, `./recordings/before.webm`) are not included: record your own.

**Music (optional):** set `music` in the plan to lay an audio track over the measured intervals where a sound is playing
on screen. Use only audio you have the right to use.

## Limits

- **Gherkin required:** scenarios must be in a ```gherkin block; the generator needs it.
- **No standard measurement/verdict output from recorders.** Your tests must log `{event, t}` in recording seconds and
  write the verdict rows.
- **Cards and captions burned into old recordings** force hand-picked windows and a bottom crop; record clean (see Inputs).
- **Fixed 2.58:1 video panel** wastes a 16:9 recording (496 of 720 px rows visible); a `crop` per scene is the workaround.
- **No annotation primitive:** no highlight box or arrow on the element that changed. A click is visible only if the
  recording shows the ring; an auto-scrolled page hides it. Candidate: `scenes[].mark` `{x, y, w, h, from, to}`.
- **Default captions are the Gherkin When/Then lines.** Give `caps` and `proof` in the plan when those lines do not
  explain the behavior clearly to somebody who has not read the ticket.
- A scene has one NOW window; scenarios whose proof is two moments far apart need two scenes.
- One recording per scene; the on/off signal fits a state that switches (audio, banner, status).
