import type { XpConfig } from "@/types/progress";

export const DEFAULT_XP: XpConfig = {
  readTopic: 10,
  completeRevision: 20,
  answerQuestion: 50,
  productionScenario: 100,
  bossInterview: 200,
  perfectRevision: 75,
  dailyStreak: 25,
  flashcard: 5,
  questComplete: 30,
};

/** XP needed to go from level n to n+1. Gentle curve: 120, 160, 200 … */
export const xpForLevel = (n: number) => 80 + n * 40;

export function levelFromXp(xp: number) {
  let level = 1;
  let remaining = xp;
  while (remaining >= xpForLevel(level)) remaining -= xpForLevel(level++);
  return { level, into: remaining, needed: xpForLevel(level), progress: remaining / xpForLevel(level) };
}

/**
 * Ranks are gated by BOTH level and interview readiness — XP alone can't make you
 * "FAANG Ready"; you must actually perform.
 */
export const RANKS = [
  { id: "E", title: "Beginner", minLevel: 1, minReadiness: 0, color: "#71717a" },
  { id: "D", title: "Foundation", minLevel: 4, minReadiness: 0.15, color: "#a1a1aa" },
  { id: "C", title: "Developer", minLevel: 8, minReadiness: 0.3, color: "#60a5fa" },
  { id: "B", title: "Strong Engineer", minLevel: 13, minReadiness: 0.45, color: "#22d3ee" },
  { id: "A", title: "Advanced Engineer", minLevel: 19, minReadiness: 0.6, color: "#a78bfa" },
  { id: "S", title: "Backend Beast", minLevel: 26, minReadiness: 0.72, color: "#8b5cf6" },
  { id: "SS", title: "Product Company Ready", minLevel: 34, minReadiness: 0.82, color: "#f472b6" },
  { id: "SSS", title: "FAANG Ready", minLevel: 42, minReadiness: 0.9, color: "#fb923c" },
] as const;
export type Rank = (typeof RANKS)[number];

export function rankFor(level: number, readiness: number) {
  let idx = 0;
  RANKS.forEach((r, i) => level >= r.minLevel && readiness >= r.minReadiness && (idx = i));
  const rank = RANKS[idx];
  const next = RANKS[idx + 1];
  return { rank, next, idx };
}

/** Title shown in the hero: "SDE → SENIOR-READY" style tier from readiness. */
export function tierLabel(readiness: number) {
  if (readiness < 0.3) return "SDE · BUILDING FOUNDATIONS";
  if (readiness < 0.55) return "SDE → SDE II";
  if (readiness < 0.75) return "SDE → SENIOR-READY";
  if (readiness < 0.9) return "SENIOR → PRODUCT-COMPANY READY";
  return "FAANG-READY";
}
