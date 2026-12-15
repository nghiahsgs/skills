---
name: fresh-eyes-review
description: Review an outbound message from the recipient's perspective in a fresh context before it is sent. Use when drafting or checking a Slack post, email, announcement, request, decision note, status update, or other message where the reader must understand, decide, or act without hidden context. Detect ambiguity, missing actions, unclear deadlines, and shape problems; revise for at most two rounds and stop rather than send an unresolved draft.
metadata:
  version: 1.0.0
---

# Fresh-eyes review

Test an outbound message against what its recipient can actually understand from the message and visible thread.

This skill reviews and revises wording. It does not authorize or send a message. A parent workflow may send only after
the review passes and its own approval rules allow it.

## Inputs

Collect these four inputs:

1. **Recipient** — role and a short persona describing what they know, care about, and need from messages.
2. **Visible context** — only the thread or conversation the recipient can see.
3. **Message contract** — the message type and the expected shape, or `none`.
4. **Draft** — the exact text that would be sent.

Use values supplied by the user first. Otherwise read `.agents/fresh-eyes.yml` when it exists. If neither source defines
a value, infer only from visible context and label the assumption.

Do not pass private reasoning, unrelated files, tickets, logs, or facts that are absent from the recipient's visible
context. Hidden context defeats the test.

## Review loop

### 1. Create a fresh reader

Use the host's fresh-context subagent mechanism. Give it the four inputs and the prompt below, and nothing from the
current task's reasoning.

If the host has no isolated subagent or fresh-context mechanism, say that the review is a same-context fallback. Perform
the check, but do not describe it as independent.

```text
You are <recipient>, <persona>.

Below is the complete conversation you can see and a new message addressed to you.
You know nothing else about this topic. Use no tools and answer only from the text.

VISIBLE CONTEXT:
<visible context, or "(new message; no earlier thread)">

MESSAGE CONTRACT:
Type: <type>
Expected shape: <shape, or "none">

DRAFT:
<draft exactly as it would be sent>

Do not write a reply to the sender. Report:
A. Meaning — What is the message telling you? One sentence.
B. Action — What must you do, by when, and what happens if you do nothing? Write "nothing" if no action is required.
C. Friction — List only questions that must be answered to understand, decide, or act. Also identify a contract
   violation or a line that needs rereading. Write "nothing" if there is no blocking friction.
```

### 2. Compare

The draft passes when:

- **A** matches the sender's intended meaning;
- **B** matches the intended action, deadline, and default;
- **C** is `nothing`.

A different meaning, action, or default is friction even when the reader did not put it in C.

### 3. Revise

Fix friction in the draft, not in the reader prompt. Prefer adding the missing fact, decision, action, owner, deadline,
default, consequence, or evidence over explaining the sender's hidden reasoning.

Run one more fresh reader on the complete revised draft. Use a new subagent when the host supports it. Stop after two
rounds unless `.agents/fresh-eyes.yml` sets a lower limit.

If blocking friction remains, return `BLOCKED` with the unresolved questions. Do not claim the draft is ready to send.

## Result

Return:

```text
Fresh-eyes: PASS | REVISED | BLOCKED | FALLBACK
Rounds: <number>

A. Meaning: <reader result>
B. Action: <reader result>
C. Friction: <reader result>

Final draft:
<exact final draft, or the blocked draft>
```

- `PASS`: the first draft passed an independent review.
- `REVISED`: a revised draft passed an independent review.
- `BLOCKED`: friction remains after the allowed rounds.
- `FALLBACK`: no independent context was available; include the same-context result.

Keep optional improvements separate from blocking friction. Do not fail a clear message because the reader could ask an
interesting but unnecessary question.

## Project configuration

The skill works without configuration. For repeat recipients, message contracts, or a lower round limit, copy
[`references/fresh-eyes.example.yml`](references/fresh-eyes.example.yml) to `.agents/fresh-eyes.yml` and replace the
examples with project values.
