#!/usr/bin/env python3
"""Fail when a rendered walkthrough video has a still stretch longer than 2 s.

usage: python3 -I still_check.py <video.mp4> [--script script.json] [--max 2.0] [--fps 10] [--thr 6]

The video is decoded by ffmpeg to 320x180 gray frames at --fps; the number of pixels that differ by more than LEVEL
(24 of 255) between neighbouring frames, below --thr pixels = still. Counting pixels (not a mean) keeps a typed letter
or a small cursor move visible, while compression noise and a blinking caret stay under the default of 6. A run of still frames longer than --max seconds fails and its start/end time
is printed. --script: the title / list / closing cards are still on purpose and are skipped (their frame ranges are
computed from script.json `cards` and the scene lengths, the same way frame.html lays them out).
Exit 0 pass, 1 still stretch found.
"""
import argparse
import json
import subprocess
import sys

W, H = 320, 180
LEVEL = 24


def still_runs(diffs, fps, thr, min_len, skip=()):
    """diffs[i] = difference between frame i and i+1. Returns [(start_s, end_s)] of still runs longer than min_len.
    skip = [(start_s, end_s)] ranges where stillness is allowed (cards)."""
    runs, start = [], None

    def close(end_i):
        nonlocal start
        if start is not None:
            s, e = start / fps, (end_i + 1) / fps
            if e - s > min_len:
                runs.append((round(s, 2), round(e, 2)))
        start = None

    skipped = lambda i: any(a * fps <= i < b * fps for a, b in skip)
    for i, d in enumerate(diffs):
        if d < thr and not skipped(i):
            if start is None:
                start = i
        else:
            close(i - 1)
    close(len(diffs) - 1)
    return runs


def card_ranges(script, framerate):
    """Card ranges from script.json, including the narrative and per-scenario explanation cards."""
    fps = script["fps"]
    cards = script["cards"]

    def frames(segs):
        return round(sum((e - s) / sp for s, e, sp in segs) * fps)

    ranges = []
    cursor = cards.get("intro", 0) + cards.get("story", 0) + cards.get("list", 0)
    if cursor:
        ranges.append((0, cursor / fps))
    for d in script["scenes"]:
        intro = cards.get("sceneIntro", 0)
        if intro:
            ranges.append((cursor / fps, (cursor + intro) / fps))
            cursor += intro
        n = frames(d["segs"])
        if script.get("showBefore") and d.get("before"):
            n += frames(d["before"]["segs"])
        cursor += n
        hold = round(d.get("resultHold", 0) * fps)
        if hold:
            ranges.append((cursor / fps, (cursor + hold) / fps))
            cursor += hold
    outro = cards.get("outro", 0)
    if outro:
        ranges.append((cursor / fps, (cursor + outro) / fps))
    return ranges


def read_diffs(video, fps):
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-vf", f"fps={fps},scale={W}:{H},format=gray",
                        "-f", "rawvideo", "-"], check=True, capture_output=True)
    raw = p.stdout
    n = len(raw) // (W * H)
    diffs = []
    prev = None
    for i in range(n):
        fr = raw[i * W * H:(i + 1) * W * H]
        if prev is not None:
            diffs.append(sum(1 for x, y in zip(fr, prev) if abs(x - y) > LEVEL))
        prev = fr
    return diffs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--script")
    ap.add_argument("--max", type=float, default=2.0)
    ap.add_argument("--fps", type=int, default=10)
    ap.add_argument("--thr", type=float, default=6)
    a = ap.parse_args()
    skip = []
    if a.script:
        skip = card_ranges(json.load(open(a.script)), a.fps)
    diffs = read_diffs(a.video, a.fps)
    runs = still_runs(diffs, a.fps, a.thr, a.max, skip)
    if runs:
        for s, e in runs:
            print(f"STILL {s:.1f}s-{e:.1f}s ({e - s:.1f} s, limit {a.max} s)")
        sys.exit(1)
    print(f"still check ok: {len(diffs) + 1} frames at {a.fps} fps, no still stretch over {a.max} s (cards skipped: {skip})")


if __name__ == "__main__":
    main()
