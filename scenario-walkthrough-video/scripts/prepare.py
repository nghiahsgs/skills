#!/usr/bin/env python3
"""Cut the source recordings into one clip per scene (and one per BEFORE part), then split each clip into frames.

usage: python3 -I prepare.py --script script.json --work <work dir>        (always `-I`: isolated mode, no stray imports)

Reads from script.json:
  source        path of the raw recording, relative to script.json (a scene or a before part may override it)
  crop          optional [w, h, x, y] applied to the source before scaling
  fps           output frame rate
  showBefore    true: also cut each scene's `before` part (the red run); false/absent: skip them
  scenes[].clip name of the clip
  scenes[].segs [[source start s, source end s, speed], ...]
  scenes[].before  optional {clip, source?, crop?, segs, ...}: a 2-3 s cut of the red run, played right before NOW

Writes <work>/clips/<clip>.mp4 and <work>/frames/<clip>/00001.jpg ...
Frame-count check: the number of frames must equal round(sum((end - start) / speed) * fps), give or take ONE frame
(+-1 tolerance). ffmpeg's trim + setpts + fps chain can land one frame either side of the arithmetic because of
rounding at each segment join; more than one frame off means a bad segment (end before start, a source shorter than
the segment, a speed of 0) and the line is flagged MISMATCH with exit code 1.
"""
import argparse
import json
import pathlib
import shutil
import subprocess
import sys

ap = argparse.ArgumentParser()
ap.add_argument("--script", required=True)
ap.add_argument("--work", required=True)
a = ap.parse_args()

script_path = pathlib.Path(a.script).resolve()
work = pathlib.Path(a.work).resolve()
s = json.loads(script_path.read_text())
fps = s["fps"]
bad = 0


def cut(label, part, default_source, default_crop):
    """Cut one part (a scene's NOW, or its BEFORE) into a clip and frames; returns 1 when the frame count is off."""
    src = (script_path.parent / part.get("source", default_source)).resolve()
    if not src.exists():
        sys.exit(f"source recording not found: {src}")
    crop = part.get("crop", default_crop)
    pre = f"crop={crop[0]}:{crop[1]}:{crop[2]}:{crop[3]}," if crop else ""
    parts, fc = [], ""
    for i, (t0, t1, speed) in enumerate(part["segs"]):
        fc += f"[0:v]trim={t0}:{t1},setpts=(PTS-STARTPTS)/{speed},{pre}scale=1920:-2:flags=lanczos,fps={fps}[v{i}];"
        parts.append(f"[v{i}]")
    fc += "".join(parts) + f"concat=n={len(parts)}:v=1:a=0[o]"
    clip = work / "clips" / f"{part['clip']}.mp4"
    frames = work / "frames" / part["clip"]
    clip.parent.mkdir(parents=True, exist_ok=True)
    frames.mkdir(parents=True, exist_ok=True)
    for old in frames.glob("*.jpg"):
        old.unlink()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-filter_complex", fc, "-map", "[o]",
                    "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-an", str(clip)], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(clip), "-q:v", "3", str(frames / "%05d.jpg")], check=True)
    files = sorted(frames.glob("*.jpg"))
    raw_got = len(files)
    want = round(sum((t1 - t0) / sp for t0, t1, sp in part["segs"]) * fps)
    tolerance = max(1, len(part["segs"]))
    flag = "" if abs(raw_got - want) <= tolerance else "  <-- MISMATCH"
    if not flag and raw_got > want:
        for extra in files[want:]:
            extra.unlink()
    elif not flag and raw_got < want and files:
        for index in range(raw_got + 1, want + 1):
            shutil.copyfile(files[-1], frames / f"{index:05d}.jpg")
    got = len(list(frames.glob("*.jpg")))
    note = f", normalized from {raw_got}" if raw_got != got else ""
    print(f"{label:14} {part['clip']:12} frames {got} (expected {want}{note}){flag}")
    return 1 if flag else 0


for d in s["scenes"]:
    bad += cut(d["id"], d, s["source"], s.get("crop"))
    if s.get("showBefore") and d.get("before"):
        bad += cut(d["id"] + " BEFORE", d["before"], s["source"], s.get("crop"))

sys.exit(1 if bad else 0)
