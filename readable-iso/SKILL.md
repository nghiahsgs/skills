---
name: readable-iso
description: Rewrite an explanation in plain language per ISO 24495-1 — short sentences, one idea per sentence, no metaphors, jargon defined or dropped. Use when the user says something is hard to understand ("khó hiểu", "nói lại dễ hiểu", "explain like I'm busy") or invokes /readable-iso, optionally passing the text or topic to explain.
metadata:
  version: 1.0.0
---

# Plain language rewrite (ISO 24495-1)

Rewrite the target so a busy non-expert can act on it after one read.

**Target** = the arguments if given; otherwise your own previous answer or the output/behavior the user is pointing at.

**Language**: reply in the language the user is writing in (Vietnamese if they write Vietnamese). Keep proper nouns, file names, and command names verbatim in `code`.

## The four ISO 24495-1 principles, in order

1. **Relevant** — include only what this reader needs to decide or act. Cut background they didn't ask for.
2. **Findable** — put the most important thing first. Number the parts. Bold the keyword that opens each item.
3. **Understandable** — one idea per sentence. Sentences under ~20 words. Active voice with a concrete actor ("lệnh setup ghi file X", not "file X được ghi"). No metaphors, no idioms, no "ví von". Numbers instead of vague words. Every term of art: define it in the same sentence the first time, or don't use it.
4. **Usable** — the reader should know what to do next without asking a follow-up.

## Output shape (the pattern that works)

- One opening line saying what you're about to explain, e.g. "Lệnh X đã làm 4 việc:".
- Numbered items. Each starts with **one bolded verb or noun phrase** and a period ("**1. Tìm.** Nó quét máy bạn…").
- If the target describes a flow or workflow, include a compact ASCII diagram that shows the steps in order.
- After the items, one paragraph starting "Nó **KHÔNG** làm…" — say the most likely wrong assumption and kill it.
- If there's an artifact (file, config, output), one paragraph "File này để làm gì:" — what consumes it and when.
- Close with exactly one summary sentence: "Hết. Một câu tóm cả: …" (or "In one sentence: …" in English).

## Hard rules

- No headers, no tables, no nested bullets. Paragraphs and one flat numbered list only.
- No hedging ("basically", "kind of", "về cơ bản").
- If you must drop detail to stay short, drop it — the reader can ask. Never compress by abbreviating or using arrow chains (`A → B`).
- Do not praise the question or narrate that you are simplifying. Just deliver the plain version.
