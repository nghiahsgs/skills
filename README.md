# skills

A collection of agent skills (Claude Code / pi coding agent compatible). Each top-level folder is one skill with its
own `SKILL.md`.

## Skills

### [scenario-walkthrough-video](scenario-walkthrough-video/)

Turns a passing Playwright run (plus its red run on the old build) into a short captioned 1920x1080 walkthrough video:
result card, scenario list, then for each scenario an optional BEFORE clip (red, with the measured failure) followed by
NOW (the real recording, green). Every number on screen comes from your run's measurement and verdict JSON files, never
from typing.

Features: focus mode (slow and zoom on each click, hold each result, fast-forward loading), a still-frame check,
on/off signal and timer overlays, optional audio, two cuts (short team cut, full PR cut).

See [`scenario-walkthrough-video/SKILL.md`](scenario-walkthrough-video/SKILL.md) for the full method and
[`scenario-walkthrough-video/example/`](scenario-walkthrough-video/example/) for a fabricated example.

## Install a skill

Copy the skill's folder into `~/.claude/skills/` (all projects) or `<project>/.claude/skills/` (one project). For pi,
copy into `~/.pi/agent/skills/` or the project's `.agents/skills/`.

```bash
git clone https://github.com/nghiahsgs/skills
cp -R skills/scenario-walkthrough-video ~/.claude/skills/
```

## Requirements (scenario-walkthrough-video)

- Node.js 18+ and `playwright-core` (installed in your work directory)
- Playwright recordings (`recordVideo`) of your own e2e run, plus Chrome/Chromium
- ffmpeg and ffprobe on the PATH
- Python 3

## License

MIT, see [LICENSE](LICENSE).
