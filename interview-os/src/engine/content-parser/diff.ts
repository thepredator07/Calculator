import type { Content, Topic } from "@/types/content";

export interface TopicChange {
  id: string;
  title: string;
  kind: "new" | "updated" | "removed" | "unchanged";
  details: string[];
}

export interface ContentDiff {
  changes: TopicChange[];
  counts: { new: number; updated: number; removed: number; unchanged: number };
  delta: { topics: number; questions: number; scenarios: number; keywords: number; flashcards: number; flowcharts: number };
}

const totals = (c: Content | null) => ({
  topics: c?.topics.length ?? 0,
  questions: c?.topics.reduce((a, t) => a + t.questions.length, 0) ?? 0,
  scenarios: c?.topics.reduce((a, t) => a + t.scenarios.length, 0) ?? 0,
  keywords: c?.topics.reduce((a, t) => a + t.keywords.length, 0) ?? 0,
  flashcards: c?.topics.reduce((a, t) => a + t.flashcards.length, 0) ?? 0,
  flowcharts: c?.topics.reduce((a, t) => a + t.flowcharts.length, 0) ?? 0,
});

function describe(a: Topic, b: Topic): string[] {
  const d: string[] = [];
  const cmp = (label: string, x: number, y: number) => x !== y && d.push(`${label}: ${x} → ${y}`);
  cmp("Questions", a.questions.length, b.questions.length);
  cmp("Scenarios", a.scenarios.length, b.scenarios.length);
  cmp("Keywords", a.keywords.length, b.keywords.length);
  cmp("Main points", a.mainPoints.length, b.mainPoints.length);
  cmp("Flowcharts", a.flowcharts.length, b.flowcharts.length);
  if (a.overview !== b.overview) d.push("Overview text changed");
  if (JSON.stringify(a.interviewAnswers) !== JSON.stringify(b.interviewAnswers)) d.push("Interview answers changed");
  if (a.category !== b.category) d.push(`Category: ${a.category} → ${b.category}`);
  return d.length ? d : ["Minor wording changes"];
}

/**
 * Topic-level diff. Progress is keyed by stable ids, so accepting a diff never touches
 * progress — removed topics keep their progress in storage (restored if the topic returns).
 */
export function diffContent(prev: Content | null, next: Content): ContentDiff {
  const before = new Map(prev?.topics.map((t) => [t.id, t]) ?? []);
  const changes: TopicChange[] = [];
  for (const t of next.topics) {
    const old = before.get(t.id);
    if (!old) changes.push({ id: t.id, title: t.title, kind: "new", details: [`${t.questions.length} questions · ${t.scenarios.length} scenarios · ${t.keywords.length} keywords`] });
    else if (old.hash !== t.hash) changes.push({ id: t.id, title: t.title, kind: "updated", details: describe(old, t) });
    else changes.push({ id: t.id, title: t.title, kind: "unchanged", details: [] });
    before.delete(t.id);
  }
  for (const t of before.values()) changes.push({ id: t.id, title: t.title, kind: "removed", details: ["Progress is kept and restored if this topic returns."] });
  const counts = { new: 0, updated: 0, removed: 0, unchanged: 0 };
  changes.forEach((c) => counts[c.kind]++);
  const a = totals(prev);
  const b = totals(next);
  return {
    changes,
    counts,
    delta: {
      topics: b.topics - a.topics,
      questions: b.questions - a.questions,
      scenarios: b.scenarios - a.scenarios,
      keywords: b.keywords - a.keywords,
      flashcards: b.flashcards - a.flashcards,
      flowcharts: b.flowcharts - a.flowcharts,
    },
  };
}

/** Bumps a semver-ish "v1.4" → "v1.5". */
export function bumpVersion(v: string): string {
  const m = v.match(/^v?(\d+)\.(\d+)/);
  return m ? `v${m[1]}.${Number(m[2]) + 1}` : "v1.0";
}
