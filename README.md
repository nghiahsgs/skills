# skills

A collection of agent skills for any agent that reads `SKILL.md` (Claude Code, Codex, OpenCode, pi and others). Each top-level folder is one skill with its
own `SKILL.md`.

## Quick install

Run this from your project root. It needs Node.js 18+.

```bash
npx skills add nghiahsgs/skills
```

Pick the skills and agents from the list. To install or update the factory without prompts:

```bash
npx skills add nghiahsgs/skills \
  --skill start-factory --skill implement-factory --skill scenario-walkthrough-video \
  -a claude-code -a codex -a opencode -a pi -y
```

Run the same command again to get a newer version. Then start a new agent session, so it loads the new skill. More options
are in [Install a skill](#install-a-skill).

`implement-factory` also uses Microsoft's official Aspire skills. This repository does not copy them. The factory installs
them on its first run; to install them yourself, use the Aspire CLI:

```bash
aspire agent init --workspace-root . --skill-locations standard,claudecode \
  --skills aspire,aspire-init,aspireify,aspire-orchestration,aspire-monitoring,aspire-deployment \
  --non-interactive
```

## Versions

Every skill has a `metadata.version` in its `SKILL.md` frontmatter. Skills with scripts (`implement-factory`,
`start-factory`, `scenario-walkthrough-video`) compare it with the version on `main` each time they run, using
`scripts/check_version.py`. When `main` is newer, they stop and ask you to update with `npx skills add`. If GitHub
cannot be reached, they warn and continue.

When you change a skill, raise its version in the same PR. CI (`.github/workflows/skill-versions.yml`) fails a PR that
changes a skill without raising its version, and checks that every copy of `check_version.py` is identical.

## Skills

### [fresh-eyes-review](fresh-eyes-review/)

Reviews an outbound message from the recipient's perspective in a fresh context before it is sent. The reader sees only
the recipient persona, visible conversation, expected message shape, and exact draft. It reports what the message means,
what action it requires, and what remains unclear. The writer may revise once; unresolved drafts stop as `BLOCKED`.

The skill has no organization-specific names or workflow. Projects can optionally define repeat recipient personas and
message contracts in `.agents/fresh-eyes.yml`.

See [`fresh-eyes-review/SKILL.md`](fresh-eyes-review/SKILL.md) for the workflow and
[`fresh-eyes-review/references/fresh-eyes.example.yml`](fresh-eyes-review/references/fresh-eyes.example.yml) for optional
configuration.

### [start-factory](start-factory/)

Runs `implement-factory` on its own. Every 10 minutes it asks the ticket tracker for tickets that have the
`ready-for-agent` label and are in the ready state. For each one, it moves the ticket to the started state and starts `claude --model sonnet --dangerously-skip-permissions '/implement-factory <ticket-url>'` in a new tmux
session named `implement-factory-<TICKET-ID>`. Because the claimed ticket is no longer ready, later checks skip it. A manual `/implement-factory` run makes the same move when it starts. Neither skill changes the ticket in any other way. At
most three runs work at once by default.

Each check also reports one line per running `implement-factory-*` session: how long it has run, which phase it is
in, whether it is working, idle, ended or waiting for you (with the question quoted), and the `tmux attach` command to
jump in. `scripts/status.sh` reads the sessions for this and never types into them.

It reads the tracker, project, labels and states from `docs/agents/`, which Matt Pocock's `setup-matt-pocock-skills`
creates. If those docs are missing, it asks you to run that setup first. It needs `tmux`, Claude Code, and tracker access in the shell that starts it. To keep it running after
the terminal closes, start it inside tmux:

```bash
tmux new-session -d -s factory 'claude --model sonnet --dangerously-skip-permissions "/start-factory"'
```

See [`start-factory/SKILL.md`](start-factory/SKILL.md).

### [implement-factory](implement-factory/)

Takes one fully triaged, agent-ready ticket from Matt Pocock's `implement` workflow to a ready-for-review pull request
and a verified walkthrough video. It starts the app only through an existing .NET Aspire setup, then chains Playwright's
planner → generator → healer agents, honest red/base and green/branch evidence, and `scenario-walkthrough-video`, with
review gates that prevent test healing from hiding product regressions.

Its only prerequisites are an Aspire-enabled repository and a running Docker
daemon. The factory installs the Aspire CLI with the official installer and the
official Aspire agent skills with `aspire agent init` when they are missing. It
then installs and configures missing Playwright, browser, agent and video
tooling itself and includes project bootstrap changes in the ticket PR.

Each ticket runs in a dedicated feature worktree. The factory reuses that
ticket's existing worktree and healthy Aspire stack when present; otherwise it
creates a new worktree and starts an isolated Aspire stack with collision-free
ports and a ticket-specific data volume.

Durable recordings and video evidence live outside the worktree. The factory
uses an explicit evidence directory when supplied, otherwise it uses an
existing `~/Desktop/factory` directory. If neither is available, it asks before
creating or choosing one. The final MP4 is stored under a ticket-named
directory and uses the ticket ID and title as its filename.

Before touching a ticket, the factory compares its local
`SKILL.md` `metadata.version` with the version on this repository's `main`
branch. A newer remote version stops the run and requests an explicit full
skill sync; network failures warn and continue with the installed copy.

The implementation phase is governed by the project-installed Matt Pocock
`implement`, `tdd` and two-axis `code-review` skills. Host-required CK/global
skills may assist, but never replace or complete those Matt phases.
The Standards and Spec review axes run in separate fresh-context sub-agents and
prefer two distinct high-capability models selected dynamically from the
current host's available model catalog.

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

### [readable-iso](readable-iso/)

Rewrites an explanation in plain language per ISO 24495-1 — short sentences, one idea per sentence, no metaphors,
jargon defined in the same sentence or dropped. Use when the user says something is hard to understand ("khó hiểu",
"nói lại dễ hiểu", "explain like I'm busy"). Target is the agent's own previous answer or any text/output the user
points at. Reply in the language the user writes in.

See [`readable-iso/SKILL.md`](readable-iso/SKILL.md) for the four ISO 24495-1 principles in order.

### [explain-anything](explain-anything/)

Explains something that already exists — work the agent just did, a diff, a repo, a config, a decision — in plain
language per ISO 24495-1, grounded in re-read evidence, and closes every turn with three follow-up questions the
reader can pick. Rule 0: never explain past work from conversation memory — re-run `git diff`, `git log -p`, re-open
the files, and cite every claim as `path:line`.

Complements `readable-iso`: readable-iso rewrites text you already have; explain-anything re-reads the evidence first,
then explains, then opens a question menu (5 Whys in miniature) so the reader can keep digging.

See [`explain-anything/SKILL.md`](explain-anything/SKILL.md) for the full method.

### [uml-terminal](uml-terminal/)

Draws a flow (who calls whom, in what order, which branch) as a PlantUML sequence diagram rendered to unicode
box-drawing text in the terminal (`plantuml -tutxt`) and pastes it into the reply in a fenced code block — no HTML
page, no Artifact, no PNG. Use when the user needs to SEE a flow instead of reading prose: "vẽ luồng", "vẽ sơ đồ",
"draw the flow", "sequence diagram", "minh họa".

The skill keeps diagrams terminal-readable: at most 6 participants, at most ~40 lines, width at most 100 columns, one
diagram per branch. Needs `plantuml` on the machine (`brew install plantuml`); without it the skill stops and asks
for the install first.

See [`uml-terminal/SKILL.md`](uml-terminal/SKILL.md) for the template and the width rules.

## Install a skill

Install with the [`skills`](https://github.com/vercel-labs/skills) CLI. It works for every agent that reads
`SKILL.md` skills (Claude Code, Codex, OpenCode, pi, Cursor, GitHub Copilot and more). It keeps one copy in
`.agents/skills/` and links it into each agent's own skills folder, for example `.claude/skills/` for Claude Code.

Run it from the project root:

```bash
# Pick skills and agents interactively
npx skills add nghiahsgs/skills

# implement-factory and its sibling video skill, for the common coding agents
npx skills add nghiahsgs/skills \
  --skill start-factory --skill implement-factory --skill scenario-walkthrough-video \
  -a claude-code -a codex -a opencode -a pi -y

# Every skill in this repository, for every supported agent
npx skills add nghiahsgs/skills --all
```

Add `-g` to install for your user instead of the current project. Run the same command again to update.

### Manual install

If you cannot use `npx`, copy the folder into `.agents/skills/` and link it for agents that do not read that folder.
Claude Code reads only `.claude/skills/`, so it needs the link:

```bash
git clone https://github.com/nghiahsgs/skills /tmp/nghiahsgs-skills
mkdir -p .agents/skills .claude/skills
for s in implement-factory scenario-walkthrough-video; do
  cp -R "/tmp/nghiahsgs-skills/$s" .agents/skills/
  ln -sfn "../../.agents/skills/$s" ".claude/skills/$s"
done
```

For a user-wide install, use `~/.claude/skills/` for Claude Code and `~/.pi/agent/skills/` for pi.

`fresh-eyes-review`, `readable-iso`, and `explain-anything` have no scripts or runtime dependencies.

`uml-terminal` has one render script and needs `plantuml` on the machine (`brew install plantuml`); the skill stops
and says so when it is missing.

`implement-factory` expects the project's Matt Pocock implementation skills, an
Aspire-enabled repository and a running Docker daemon. It installs a missing
Aspire CLI and the official Aspire skills itself. If the repository is not
Aspire-enabled or Docker is not running, the skill stops and asks the user to
set it up first. It uses the sibling `scenario-walkthrough-video` skill from
this repository.

### OpenCode command

OpenCode V2 invokes a skill directly with `@implement-factory <ticket>`, not
`$implement-factory`. To also provide `/implement-factory <ticket>`:

```bash
mkdir -p .opencode/commands
cp .agents/skills/implement-factory/integrations/opencode/implement-factory.md \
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
