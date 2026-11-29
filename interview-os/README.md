# Interview OS — Java + AI Interview Preparation

A personal, content-driven interview-prep "operating system": RPG-style progression (XP, levels, ranks E → SSS),
skill tree, spaced revision, practice with scoring, production boss fights, mock interview boss battles,
project-story generator, and an Interview Tomorrow crash mode.

**Content drives the UI.** Every page is generated from one knowledge base compiled from your revision document.
Add “Topic 7 — Redis” to the document, re-ingest, and it appears in the topic list, skill tree, quests, search,
flashcards, practice, readiness and statistics. No UI code changes.

- React 18 + TypeScript + Vite, Tailwind, Framer Motion, Recharts, Mermaid (lazy-loaded), Lucide
- Local-first: progress in `localStorage`, imported content + version history in IndexedDB
- Offline: PWA service worker precaches the whole app (incl. diagrams) after the first visit
- Responsive: phone (bottom nav), tablet, laptop/desktop (sidebar)

## Run

```bash
cd interview-os
npm install
npm run dev        # http://localhost:5173
npm run build      # production build → dist/
npm run preview    # serve the build (service worker active)
```

## Deploy on Vercel

Either works:

1. **Import the repo as-is.** The repo-root `vercel.json` builds `interview-os/` and serves `interview-os/dist`. No settings needed.
2. Or set **Root Directory = `interview-os`** in the Vercel project settings (uses `interview-os/vercel.json`, framework Vite).

Routing uses hash URLs (`/#/topics`), so no rewrites are required. Your progress lives in the browser of each
device — use **Settings → Export progress JSON** to back up or move between phone and laptop.

## Updating your content

Your document: `content/source.docx`. Starter (AI-generated, badged) topics: `content/starter-pack.md`.
Topic metadata (category, importance, difficulty, parent for the skill tree): `content/topic-overrides.json`.

```bash
cp ~/Downloads/revision-master.docx content/source.docx
npm run ingest            # parse → diff → bump version → write src/content/revision-master.json
npm run ingest -- --dry   # report only
npm run ingest -- --dump  # also write content/.parsed/*.md (what the parser read)
npm run validate-content
```

Then commit + push → Vercel redeploys → the app shows “Content update available · review changes”.

You can also import a DOCX / Markdown / JSON **in the app** (Content Ingestion page). You review every
new/updated/removed topic before accepting. **Progress is never overwritten** — it's keyed by stable topic /
question ids, and removed topics keep their progress in case they return.

See [`docs/CONTENT_FORMAT.md`](docs/CONTENT_FORMAT.md) for what the parser understands.

## Provenance — no silent invention

Every section carries a badge:

| Badge | Meaning |
|---|---|
| **Your notes** | Written in your revision document |
| **Derived** | Re-organised from your own text (e.g. first sentence of a section → main point, keyword → flashcard). No new claims. |
| **AI generated** | Starter-pack content written by AI — verify it. Hide it in Settings. |
| **Needs content** | Nothing in your document for this section yet |

## Architecture

```
src/
├── types/            content model (Topic, Question, Scenario…) + user state
├── content/          compiled revision-master.json, project seed
├── engine/
│   ├── content-parser/  DOCX→MD, Markdown parser (2 dialects), normaliser, flow→Mermaid, diff, overrides
│   ├── scoring/         mastery + readiness (formula visible in the app)
│   ├── revision/        spaced repetition (configurable intervals)
│   ├── progress/        levels/ranks, streaks, achievements, boss battles, story generator
│   ├── quests/          deterministic daily quests
│   ├── search/          global search index
│   ├── ai/              AI-ready interfaces + rule-based evaluator + HTTP endpoint adapter
│   └── sound/           WebAudio cues (off by default)
├── store/            content store, user store, StorageAdapter (seam for Supabase/Postgres later)
├── components/       UI primitives, layout, command palette, Mermaid, flashcards, scenario cards
└── pages/            one file per dashboard / page
scripts/              ingest.ts, validate-content.ts
content/              source.docx, starter-pack.md, topic-overrides.json, ingest.config.json
```

### Readiness formula

`topicMastery = w₁·coverage + w₂·confidence + w₃·questions + w₄·retention` (weights in Settings),
`categoryReadiness = Σ(mastery × importance) / Σ importance`,
`overall = Σ(categoryReadiness × categoryWeight) / Σ categoryWeight`. Shown on the Readiness page.

### Connecting an AI evaluator later

Settings → AI → *Custom endpoint*. The app POSTs `{question, answer}` and expects
`{score, covered[], missing[], matchedKeywords[], missedKeywords[], betterAnswer?, followUp?}`.
Interfaces for interviewer / question generator / scenario generator / summariser / weakness analyser are in
`src/engine/ai/types.ts`.

## Keyboard

`Ctrl/⌘ K` or `/` command palette & search · flashcards: `Space` flip, `1–4` rate · practice: `Ctrl ↵` submit
