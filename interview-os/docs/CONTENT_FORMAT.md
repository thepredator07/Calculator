# Content format

The parser accepts **DOCX, Markdown or JSON** and understands two styles, which can be mixed.

## 1. Revision-sheet style (what your current DOCX uses)

| You write | Becomes |
|---|---|
| `Topic 7 — Redis` (any paragraph, or a Heading) | a new topic (id from the title: `redis`) |
| Numbered headings `1. Bucket Index` inside a topic | sections of that topic |
| Heading containing *Overview / Mental Model* | Overview |
| *30-Second Interview Answer*, *How to Articulate*, *What to Say*, *Interview Articulation*, *Strong Interview Answer* | Interview answers (15/30/60/deep slot chosen from the number in the heading, else from length) |
| *Keywords* / *Must-Remember Keywords* | Keywords (`Term: definition` gives a definition) |
| *Common Traps* / *Things NOT to Say* / *Avoid the Trap* | Traps |
| *Things to Remember* / *Memory Anchors* / *10-Second Revision* | 10-second revision card |
| *Practice / Interview Questions* with `Q: … A: …` lines or bullets | Practice questions (type inferred from wording) |
| *Follow-up Ladder* `A? → B? → C?` | flowchart + questions |
| *Decision Framework* bullets `situation → choice` | decision diagram |
| Any line `a → b → c` (3+ steps) | flowchart |
| *Core Concepts* bullets | Main points |
| Any other heading | Concept note (Deep Dive) + summarised into Main points/Keywords as *Derived* |
| Tables / code (Shift+Enter lines) | Rendered tables / code blocks |

A topic that appears twice (e.g. a combined sheet) is **merged**, nothing dropped.

## 2. Explicit authoring style (Markdown)

```markdown
# Topic 7 — Redis
id: redis | category: Caching | difficulty: Hard | importance: 5 | critical: yes | parent: caching

Overview paragraph…

## Main Points
- **Single-threaded** — commands execute atomically

## Interview Answer
### 15 sec
…
### 60 sec
…

## Keywords
- **TTL**: time to live

## Flowchart: Cache-aside read
- Request
- In cache? -> YES: Return | NO: Load from DB
- Write to cache

## Interview Questions
### [production, Hard] Your Redis cluster is down. What happens?
Answer paragraph…
Key points:
- fall through to DB
Keywords: circuit breaker, timeout
Follow-ups:
- How do you warm the cache?

## Production Scenarios
### Cache stampede
difficulty: S | category: Caching | xp: 250
Situation…
Question: What do you do?
Thought process:
1. …
Flow:
- Hot key expires
- Many misses? -> YES: Lock + single loader | NO: Normal load
Concepts: stampede, jitter

## Flashcards
- Front :: Back
```

Question types: `conceptual, deep-dive, coding, production, system-design, debugging, behavioral`.
Difficulties: `Easy, Medium, Hard, Advanced, S, Boss`.

## Metadata without editing the DOCX

`content/topic-overrides.json` — keyed by topic id or title:

```json
{ "redis": { "category": "Caching", "importance": 5, "difficulty": "Hard", "interviewCritical": true, "parent": "caching" } }
```

## Stable ids = safe progress

Progress is keyed by topic id (from title or `id:`) and question id (from the question text). Renaming a topic
title changes its id — add `id: old-id` to keep progress. Run `npm run ingest -- --dry` to preview changes.
