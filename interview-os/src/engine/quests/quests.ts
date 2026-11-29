import type { Content, Topic } from "@/types/content";
import type { UserState } from "@/types/progress";
import type { Readiness } from "@/engine/scoring/mastery";
import { dayKey, diffDays, seeded } from "@/lib/date";
import { overdueDays } from "@/engine/revision/srs";

export interface Quest {
  id: string;
  label: string;
  detail?: string;
  xp: number;
  target: number;
  progress: number;
  done: boolean;
  claimed: boolean;
  link: string;
}

export interface MainQuest {
  topic: Topic;
  focus: string;
  reason: string;
  xp: number;
}

/** Priority of a topic for today's revision, by study mode. Higher = more urgent. */
export function topicPriority(t: Topic, s: UserState, r: Readiness, rand: () => number) {
  const tp = s.topics[t.id];
  const m = r.topics[t.id];
  const overdue = overdueDays(tp?.srs);
  const due = tp?.srs ? diffDays(tp.srs.due, dayKey()) >= 0 : false;
  const mode = s.settings.studyMode;
  let p = (1 - m.mastery) * 3 + t.importance * 0.4 + (due ? 2 + Math.min(overdue, 7) * 0.3 : 0) + rand() * 0.6;
  // Your own notes come before AI starter-pack topics.
  if (t.origin !== "ai-generated") p += 1.5;
  if (t.interviewCritical) p += mode === "interview-critical" ? 2.5 : 0.6;
  if (!m.started) p += mode === "new-first" ? 3 : 0.4;
  if (mode === "weak-first") p += (1 - m.mastery) * 3;
  if (tp?.lastRevised && dayKey() === tp.lastRevised.slice(0, 10)) p -= 4; // already done today
  return p;
}

export function rankTopics(c: Content, s: UserState, r: Readiness, date = dayKey()) {
  const rand = seeded(date);
  return [...c.topics].map((t) => ({ t, p: topicPriority(t, s, r, rand) })).sort((a, b) => b.p - a.p).map((x) => x.t);
}

function focusFor(t: Topic, rand: () => number) {
  const opts = [
    ...t.flowcharts.map((f) => `Trace the flow: ${f.title}`),
    ...t.mainPoints.slice(0, 6).map((p) => `Review: ${p.replace(/\*\*/g, "").split(/\s[—–-]\s|:\s/)[0]}`.slice(0, 90)),
    ...(t.interviewAnswers.s60 ? ["Rehearse your 60-second answer"] : []),
  ];
  return opts.length ? opts[Math.floor(rand() * opts.length)] : "Core concepts";
}

export function generateQuests(c: Content, s: UserState, r: Readiness, date = dayKey()): { main?: MainQuest; quests: Quest[]; xpAvailable: number } {
  const rand = seeded("quests:" + date);
  const today = s.xpLog.filter((e) => e.at.slice(0, 10) === date || dayKey(new Date(e.at)) === date);
  const claimed = new Set(s.quests[date] ?? []);
  const cfg = s.settings.xp;
  const quests: Quest[] = [];

  const add = (q: Omit<Quest, "done" | "claimed">) => quests.push({ ...q, done: q.progress >= q.target, claimed: claimed.has(q.id) });

  // NOTE: quest identity must be stable for the day even after progress changes,
  // so topic quests are chosen from a ranking that ignores today's activity.
  const stableRank = rankTopics(c, { ...s, topics: Object.fromEntries(Object.entries(s.topics).map(([k, v]) => [k, v.lastRevised?.slice(0, 10) === date ? { ...v, lastRevised: undefined } : v])) }, r, date);
  const main = stableRank[0];
  if (main) {
    const done = today.some((e) => e.kind === "revision" && e.ref === main.id);
    add({ id: `revise:${main.id}`, label: `Revise ${main.title}`, detail: "Main quest", xp: cfg.questComplete + cfg.completeRevision, target: 1, progress: done ? 1 : 0, link: `/topic/${main.id}` });
  }
  const second = stableRank[1];
  if (second) {
    const done = today.some((e) => e.kind === "revision" && e.ref === second.id);
    add({ id: `revise:${second.id}`, label: `Review ${second.title}`, xp: cfg.questComplete, target: 1, progress: done ? 1 : 0, link: `/topic/${second.id}` });
  }

  // Questions in the weakest category that actually has questions.
  const catsWithQ = r.categories.filter((cat) => c.topics.some((t) => t.category === cat.id && t.questions.length)).sort((a, b) => a.readiness - b.readiness);
  const weakCat = catsWithQ[0];
  if (weakCat) {
    const n = today.filter((e) => e.kind === "question" && e.category === weakCat.id).length;
    add({ id: `questions:${weakCat.id}`, label: `Solve 3 ${weakCat.label} questions`, detail: "Weakest category", xp: cfg.questComplete * 2, target: 3, progress: Math.min(3, n), link: `/practice?category=${encodeURIComponent(weakCat.id)}` });
  }
  if (c.topics.some((t) => t.scenarios.length)) {
    const n = today.filter((e) => e.kind === "scenario").length;
    add({ id: "scenario", label: "Complete 1 production scenario", xp: cfg.questComplete * 2, target: 1, progress: Math.min(1, n), link: "/production" });
  }
  const hasDesign = c.topics.some((t) => t.questions.some((q) => q.type === "system-design"));
  if (hasDesign) {
    const ids = new Set(c.topics.flatMap((t) => t.questions.filter((q) => q.type === "system-design").map((q) => q.id)));
    const n = today.filter((e) => e.kind === "question" && e.ref && ids.has(e.ref)).length;
    add({ id: "design", label: "Complete 1 system design question", xp: cfg.questComplete * 2, target: 1, progress: Math.min(1, n), link: "/interview?type=system-design" });
  }
  if (c.topics.some((t) => t.flashcards.length)) {
    const n = today.filter((e) => e.kind === "flashcard").length;
    add({ id: "flashcards", label: "Review 15 flashcards", xp: cfg.questComplete, target: 15, progress: Math.min(15, n), link: "/flashcards" });
  }
  const xpAvailable = quests.filter((q) => !q.claimed).reduce((a, q) => a + q.xp, 0);
  return {
    main: main ? { topic: main, focus: focusFor(main, rand), reason: reasonFor(main, s, r), xp: cfg.questComplete + cfg.completeRevision + cfg.readTopic } : undefined,
    quests,
    xpAvailable,
  };
}

function reasonFor(t: Topic, s: UserState, r: Readiness) {
  const tp = s.topics[t.id];
  const m = r.topics[t.id];
  if (tp?.srs && overdueDays(tp.srs) > 0) return `Overdue by ${overdueDays(tp.srs)} day(s)`;
  if (tp?.srs && diffDays(tp.srs.due, dayKey()) === 0) return "Due for revision today";
  if (!m.started) return t.interviewCritical ? "Interview-critical · not started" : "Not started yet";
  if (m.mastery < 0.5) return `Weak area · ${Math.round(m.mastery * 100)}% mastery`;
  return "Keep it sharp";
}
