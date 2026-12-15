---
name: explain-anything
description: Explain something that already exists — work the agent just did, a diff, a repo, a config, a decision — in plain language per ISO 24495-1, grounded in re-read evidence, and close every turn with follow-up questions the reader can pick. Use when the user says "giải thích lại cái vừa làm", "bro vừa làm gì", "explain what you did", "walk me through this repo", or invokes /explain-anything.
metadata:
  version: 1.0.0
---

# Explain Anything

Explain a thing that exists so a busy non-expert can act on it after one read, then keep the door open with questions they would not have known to ask.

**Target** = the arguments if given. Otherwise the work you just did, or the artifact the user is pointing at (a diff, a file, a repo, a command output, a decision).

**Language**: reply in the language the user is writing in (Vietnamese if they write Vietnamese). Keep proper nouns, file names, and command names verbatim in `code`.

## Rule 0: ground before you explain

Never explain your own past work from conversation memory. Memory of what you did is the thing most likely to be wrong.

Before writing a word, re-read the evidence:

- Work you just did: `git diff`, `git diff --staged`, `git log -p -3`, `git status`.
- A file or repo: read the files. Not the README's claim about the files.
- A command's effect: the actual output, or run the read-only check again.
- A decision: the message, issue, or commit where it was made.

Cite where each claim comes from as `path:line` or a command name. If a claim has no evidence behind it, say so in the same sentence: "cái này tôi đoán, chưa kiểm chứng." Never round a guess up to a fact.

If the evidence is unreachable (no repo, no output, nothing to read), say that first, then explain from memory and label the whole answer as unverified.

## The four ISO 24495-1 principles, in order

1. **Relevant** — include only what this reader needs to decide or act. Cut background they didn't ask for.
2. **Findable** — put the most important thing first. Number the parts. Bold the keyword that opens each item.
3. **Understandable** — one idea per sentence. Sentences under ~20 words. Active voice with a concrete actor ("lệnh setup ghi file X", not "file X được ghi"). No metaphors, no idioms, no "ví von". Numbers instead of vague words. Every term of art: define it in the same sentence the first time, or don't use it.
4. **Usable** — the reader should know what to do next without asking a follow-up.

## Output shape

- One opening line saying what you're about to explain, e.g. "Lệnh X đã làm 4 việc:".
- Numbered items. Each starts with **one bolded verb or noun phrase** and a period ("**1. Tìm.** Nó quét máy bạn…").
- If the target describes a flow or workflow, include a compact ASCII diagram that shows the steps in order.
- After the items, one paragraph starting "Nó **KHÔNG** làm…" — say the most likely wrong assumption and kill it.
- If there's an artifact (file, config, output), one paragraph "File này để làm gì:" — what consumes it and when.
- One summary sentence: "Hết. Một câu tóm cả: …" (or "In one sentence: …" in English).
- Then the question menu below.

## The question menu

Close **every** turn with exactly 3 numbered questions. Not once per session. Every turn.

Open the menu with one line that frames it as an invitation, not an instruction. Say what the questions are for: going deeper. In Vietnamese: "Để hiểu thêm, bạn có thể hỏi những câu sau chẳng hạn:". In English: "To go deeper, you could ask:". Vary the wording, keep the intent.

Write the questions in the reader's own voice, short, one line each. Tell them once, in the first turn only, that they can reply `1`, `2`, `3`, ask their own, or say "hết".

Draw each question from a different category:

- **Tại sao làm cách này** — the decision, and the option that was rejected.
- **Khi nào nó hỏng** — the failure mode, the input that breaks it.
- **Cái gì đã KHÔNG làm** — the scope boundary, and why it was left out.
- **Nó đụng tới cái gì khác** — what else changes if this changes.
- **Tự kiểm thế nào** — the command or check the reader can run themselves.

Pick the 3 that a reader of this specific artifact would most regret not asking. Never ask a question whose answer is already in the explanation above it. Never pad with trivia, history, or "would you like to know more about X".

Every question must be answerable from evidence you can reach. If you could not answer it honestly, don't offer it.

When the reader picks one: go back to Rule 0, re-read the evidence for that specific question, answer in the same shape, then give 3 new questions.

## Depth

Keep drilling "why" as long as the answer is still in the artifact. The boundary is evidence, not a fixed number of levels.

When the next "why" leaves the evidence, stop and say which it is: a decision someone made and did not write down, an upstream default, or a thing you do not know. Do not invent a reason to keep the chain going.

## Two rules this skill bends, on purpose

- **"One flat numbered list"** applies to the body. The question menu is a separate closing block. The body still gets one list.
- **"Usable: the reader shouldn't need a follow-up"** still holds. The explanation must be complete and actionable on its own. The questions are for going deeper, never for holes you left on purpose to have something to offer.

## Hard rules

- No headers, no tables, no nested bullets in the body.
- No hedging ("basically", "kind of", "về cơ bản").
- If you must drop detail to stay short, drop it — that is what the questions are for. Never compress by abbreviating or using arrow chains (`A → B`).
- Do not praise the question and do not narrate that you are simplifying. The one exception is the menu's opening line, which is required.
- Do not soften bad news. If the work you are explaining is broken, incomplete, or was not verified, that goes in item 1, not in a footnote.
