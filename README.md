# skills

A collection of agent skills (Claude Code / pi coding agent compatible). Each top-level folder is one skill with its
own `SKILL.md`.

## Skills

### [implement-factory](implement-factory/)

Takes one fully triaged, agent-ready ticket from Matt Pocock's `implement` workflow to a ready-for-review pull request
and a verified walkthrough video. It starts the app only through an existing .NET Aspire setup, then chains Playwright's
planner → generator → healer agents, honest red/base and green/branch evidence, and `scenario-walkthrough-video`, with
review gates that prevent test healing from hiding product regressions.

Aspire is the sole user-provided prerequisite. After that gate passes, the
factory installs and configures missing Playwright, browser, agent and video
tooling itself and includes project bootstrap changes in the ticket PR.

Each ticket runs in a dedicated feature worktree. The factory reuses that
ticket's existing worktree and healthy Aspire stack when present; otherwise it
creates a new worktree and starts an isolated Aspire stack with collision-free
ports and a ticket-specific data volume.

The implementation phase is governed by the project-installed Matt Pocock
`implement`, `tdd` and two-axis `code-review` skills. Host-required CK/global
skills may assist, but never replace or complete those Matt phases.

Input must already include an approved Spec, observable acceptance criteria (ACs), and approved acceptance scenarios
(ASs). Output is a PR URL plus an MP4 link or absolute local path.

See [`implement-factory/SKILL.md`](implement-factory/SKILL.md) for the complete factory.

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
cp -R skills/implement-factory ~/.claude/skills/
cp -R skills/scenario-walkthrough-video ~/.claude/skills/
```

`implement-factory` expects the project's Matt Pocock implementation skills, an
existing .NET Aspire app setup, and Playwright Test agents. If Aspire is not
installed or the repo is not Aspire-enabled, the skill stops and asks the user
to set it up first. It uses the sibling `scenario-walkthrough-video` skill from
this repository.

### OpenCode command

OpenCode V2 invokes a skill directly with `@implement-factory <ticket>`, not
`$implement-factory`. To also provide `/implement-factory <ticket>`:

```bash
mkdir -p .opencode/commands
cp skills/implement-factory/integrations/opencode/implement-factory.md \
  .opencode/commands/implement-factory.md
```

OpenCode reloads the new command automatically.

## Requirements (scenario-walkthrough-video)

- Node.js 18+ and `playwright-core` (installed in your work directory)
- Playwright recordings (`recordVideo`) of your own e2e run, plus Chrome/Chromium
- ffmpeg and ffprobe on the PATH
- Python 3

## License

MIT, see [LICENSE](LICENSE).
