import type { Content, SectionKey, Topic } from "@/types/content";
import type { ScoringConfig, UserState } from "@/types/progress";
import { dayKey, diffDays } from "@/lib/date";

/**
 * SCORING — every number in the app is computed here from real activity.
 *
 *   topicMastery = Σ wᵢ·componentᵢ / Σ wᵢ   (only components that apply to the topic)
 *     coverage   = revision tabs opened / tabs that have content
 *     confidence = latest topic confidence / 10 (from revision ratings & flashcards)
 *     questions  = mean(best score / 10) over the topic's questions + scenarios (unattempted = 0)
 *     retention  = 1 if not overdue, decays as 1 / (1 + overdueDays / interval); 0 if never revised
 *
 *   categoryReadiness = Σ(mastery × importance) / Σ importance   over topics in the category
 *   overallReadiness  = Σ(categoryReadiness × categoryWeight) / Σ categoryWeight  over categories with topics
 *
 * Weights are user-configurable in Settings → Scoring.
 */
export const DEFAULT_SCORING: ScoringConfig = { coverage: 0.2, confidence: 0.25, questions: 0.4, retention: 0.15 };

export const REVISION_TABS: { key: string; label: string; sections: SectionKey[] }[] = [
  { key: "overview", label: "Overview", sections: ["overview", "mainPoints", "quickRevision"] },
  { key: "interview", label: "Interview", sections: ["interviewAnswers"] },
  { key: "keywords", label: "Keywords", sections: ["keywords"] },
  { key: "flow", label: "Flow", sections: ["flowcharts"] },
  { key: "deep", label: "Deep Dive", sections: ["examples", "traps"] },
  { key: "production", label: "Production", sections: ["scenarios"] },
  { key: "questions", label: "Questions", sections: ["questions"] },
  { key: "flashcards", label: "Flashcards", sections: ["flashcards"] },
];

export const availableTabs = (t: Topic) =>
  REVISION_TABS.filter((tab) => tab.sections.some((s) => t.provenance[s] !== "missing")).map((t) => t.key);

export interface MasteryBreakdown {
  mastery: number;
  coverage: number;
  confidence: number;
  questions: number;
  retention: number;
  attempted: number;
  total: number;
  started: boolean;
}

export function topicMastery(t: Topic, s: UserState, cfg: ScoringConfig = s.settings.scoring): MasteryBreakdown {
  const tp = s.topics[t.id];
  const tabs = availableTabs(t);
  const coverage = tabs.length ? tabs.filter((k) => tp?.sectionsViewed.includes(k)).length / tabs.length : 0;
  const confidence = (tp?.confidence ?? 0) / 10;

  const items = [
    ...t.questions.map((q) => (s.questions[q.id]?.bestScore ?? 0) / 10),
    ...t.scenarios.map((sc) => (s.scenarios[sc.id]?.selfScore ?? 0) / 10),
  ];
  const attempted = t.questions.filter((q) => s.questions[q.id]?.attempts).length + t.scenarios.filter((sc) => s.scenarios[sc.id]?.attempts).length;
  const questions = items.length ? items.reduce((a, b) => a + b, 0) / items.length : 0;

  let retention = 0;
  if (tp?.srs) {
    const overdue = Math.max(0, diffDays(tp.srs.due, dayKey()));
    retention = 1 / (1 + overdue / Math.max(1, tp.srs.interval));
  } else if (tp?.revisions) retention = 0.5;

  const parts: [number, number][] = [
    [cfg.coverage, coverage],
    [cfg.confidence, confidence],
    [cfg.retention, retention],
  ];
  if (items.length) parts.push([cfg.questions, questions]);
  const wsum = parts.reduce((a, [w]) => a + w, 0) || 1;
  const mastery = parts.reduce((a, [w, v]) => a + w * v, 0) / wsum;
  return { mastery, coverage, confidence, questions, retention, attempted, total: items.length, started: !!tp?.firstOpened };
}

export type NodeState = "locked" | "learning" | "familiar" | "strong" | "mastered";
export const NODE_STATES: { id: NodeState; label: string; color: string }[] = [
  { id: "locked", label: "Locked", color: "rgb(var(--mute))" },
  { id: "learning", label: "Learning", color: "rgb(var(--blue))" },
  { id: "familiar", label: "Familiar", color: "rgb(var(--cyan))" },
  { id: "strong", label: "Strong", color: "rgb(var(--violet))" },
  { id: "mastered", label: "Mastered", color: "rgb(var(--warn))" },
];

export function nodeState(m: MasteryBreakdown): NodeState {
  if (!m.started) return "locked";
  if (m.mastery < 0.4) return "learning";
  if (m.mastery < 0.65) return "familiar";
  if (m.mastery < 0.85) return "strong";
  return "mastered";
}

export interface Readiness {
  overall: number;
  categories: { id: string; label: string; readiness: number; topics: number; weight: number }[];
  topics: Record<string, MasteryBreakdown>;
}

export function computeReadiness(c: Content, s: UserState): Readiness {
  const topics: Record<string, MasteryBreakdown> = {};
  c.topics.forEach((t) => (topics[t.id] = topicMastery(t, s)));
  const categories = c.categories
    .map((cat) => {
      const ts = c.topics.filter((t) => t.category === cat.id);
      const w = ts.reduce((a, t) => a + t.importance, 0);
      return {
        id: cat.id,
        label: cat.label,
        topics: ts.length,
        weight: cat.weight ?? 1,
        readiness: w ? ts.reduce((a, t) => a + topics[t.id].mastery * t.importance, 0) / w : 0,
      };
    })
    .filter((x) => x.topics > 0);
  const W = categories.reduce((a, x) => a + x.weight, 0) || 1;
  const overall = categories.reduce((a, x) => a + x.readiness * x.weight, 0) / W;
  return { overall, categories, topics };
}
