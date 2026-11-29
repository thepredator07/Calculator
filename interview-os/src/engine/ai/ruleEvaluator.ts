import type { Question } from "@/types/content";
import type { AnswerEvaluator, Evaluation } from "./types";

const STOP = new Set("the a an and or of to in is are be it that this for on with as by at from into its can not no does do when which what how why your you we they their there".split(" "));
const stem = (w: string) => w.replace(/(ies|ing|ed|es|s)$/, "");
const tokens = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9<>@#+.]+/g, " ")
    .split(" ")
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);

/** Does the answer cover a phrase? Exact substring, or ≥ threshold of its significant tokens. */
export function covers(answer: string, phrase: string, threshold = 0.6) {
  const a = answer.toLowerCase();
  const p = phrase.toLowerCase().replace(/[`*]/g, "");
  if (a.includes(p)) return true;
  const at = new Set(tokens(answer));
  const pt = tokens(phrase);
  if (!pt.length) return false;
  return pt.filter((t) => at.has(t)).length / pt.length >= threshold;
}

/** Salient terms from a model answer — used when the author gave no keywords. */
export function salientTerms(text: string, n = 8) {
  const freq = new Map<string, number>();
  const re = /\b([A-Z][a-zA-Z]+(?:[A-Z][a-z]+)+|[a-z]+\(\)|[A-Z]{2,}|[a-zA-Z]{8,})\b/g;
  for (const m of text.matchAll(re)) freq.set(m[1], (freq.get(m[1]) ?? 0) + 1);
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([w]) => w);
}

export const ruleEvaluator: AnswerEvaluator = {
  name: "rule-based v1",
  async evaluate(q: Question, answer: string): Promise<Evaluation> {
    const words = answer.trim().split(/\s+/).filter(Boolean).length;
    const keywords = q.keywords?.length ? q.keywords : q.answer ? salientTerms(q.answer) : [];
    const keyPoints = q.keyPoints ?? [];
    const matchedKeywords = keywords.filter((k) => covers(answer, k, 0.75));
    const missedKeywords = keywords.filter((k) => !matchedKeywords.includes(k));
    const covered = keyPoints.filter((k) => covers(answer, k, 0.5));
    const missing = keyPoints.filter((k) => !covered.includes(k));

    const kw = keywords.length ? matchedKeywords.length / keywords.length : 0;
    const kp = keyPoints.length ? covered.length / keyPoints.length : 0;
    const len = Math.min(1, words / 60);
    let score =
      keyPoints.length && keywords.length ? 0.45 * kp + 0.4 * kw + 0.15 * len
      : keyPoints.length ? 0.8 * kp + 0.2 * len
      : keywords.length ? 0.8 * kw + 0.2 * len
      : len * 0.6;
    if (words < 8) score *= 0.4;
    score = Math.round(score * 100) / 10;

    const notes: string[] = [];
    if (words < 25) notes.push("Answer is short — interviewers expect a structured explanation, not a one-liner.");
    if (!/\b(for example|e\.g\.|example|in production|we )/i.test(answer)) notes.push("Add a concrete example or production context.");
    if (!keywords.length && !keyPoints.length) notes.push("This question has no key points defined — score is length-based only. Add 'Key points:' in your notes.");
    return {
      score,
      covered,
      missing,
      matchedKeywords,
      missedKeywords,
      betterAnswer: q.answer,
      followUp: q.followUps?.[0],
      engine: "rule-based",
      notes,
    };
  },
};

/** Adapter for a future AI endpoint: POST {question, answer} → Evaluation. Falls back to rules. */
export function httpEvaluator(endpoint: string): AnswerEvaluator {
  return {
    name: `endpoint: ${endpoint}`,
    async evaluate(q, answer) {
      try {
        const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: q, answer }) });
        if (!res.ok) throw new Error(String(res.status));
        return { ...(await res.json()), engine: "ai" } as Evaluation;
      } catch {
        const r = await ruleEvaluator.evaluate(q, answer);
        return { ...r, notes: [...(r.notes ?? []), "AI endpoint unavailable — used rule-based scoring."] };
      }
    },
  };
}
