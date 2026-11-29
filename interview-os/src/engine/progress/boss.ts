import type { QuestionRef, QuestionType } from "@/types/content";
import { shuffle } from "@/lib/utils";
import { seeded } from "@/lib/date";

export interface BossRoundSpec {
  label: string;
  categories?: string[];
  types?: QuestionType[];
  count: number;
}
export interface BossSpec {
  id: string;
  title: string;
  subtitle: string;
  difficulty: string;
  rounds: BossRoundSpec[];
}

/** Boss battles are pure config: rounds pull questions from content by category/type. */
export const BOSSES: BossSpec[] = [
  {
    id: "java-backend-3-5",
    title: "JAVA BACKEND ENGINEER",
    subtitle: "3–5 YOE · Product company loop",
    difficulty: "S",
    rounds: [
      { label: "Java Core", categories: ["Java", "JVM"], count: 2 },
      { label: "Concurrency", categories: ["Concurrency"], count: 2 },
      { label: "Spring Boot", categories: ["Spring Boot"], count: 2 },
      { label: "Database", categories: ["Database", "Caching"], count: 2 },
      { label: "Kafka", categories: ["Kafka"], count: 2 },
      { label: "System Design", types: ["system-design"], categories: ["System Design", "Distributed Systems", "Microservices"], count: 1 },
      { label: "Production Debugging", types: ["production", "debugging"], count: 2 },
    ],
  },
  {
    id: "java-core-gauntlet",
    title: "JAVA CORE GAUNTLET",
    subtitle: "Language + JVM + concurrency deep dive",
    difficulty: "Hard",
    rounds: [
      { label: "Collections", categories: ["Java"], count: 3 },
      { label: "JVM Internals", categories: ["JVM"], count: 2 },
      { label: "Concurrency", categories: ["Concurrency"], count: 3 },
      { label: "Deep Dive", types: ["deep-dive"], count: 2 },
    ],
  },
  {
    id: "faang-backend",
    title: "FAANG BACKEND LOOP",
    subtitle: "Design + depth + production judgement",
    difficulty: "Boss",
    rounds: [
      { label: "Deep Dive", types: ["deep-dive"], count: 3 },
      { label: "Coding", types: ["coding"], count: 1 },
      { label: "System Design", types: ["system-design"], count: 2 },
      { label: "Production", types: ["production", "debugging"], count: 2 },
      { label: "Behavioral", types: ["behavioral"], count: 1 },
    ],
  },
];

export function buildRounds(spec: BossSpec, pool: QuestionRef[], seed = String(Date.now())) {
  const r = seeded(seed);
  const used = new Set<string>();
  return spec.rounds.map((round) => {
    const match = pool.filter(
      (q) =>
        !used.has(q.id) &&
        ((round.types?.includes(q.type) ?? false) || (round.categories?.includes(q.category) ?? false)),
    );
    // Prefer typed matches, then category matches; non-derived questions first.
    const ranked = shuffle(match, r).sort((a, b) => Number(a.provenance === "derived") - Number(b.provenance === "derived"));
    const qs = ranked.slice(0, round.count);
    qs.forEach((q) => used.add(q.id));
    return { ...round, questions: qs };
  });
}

export function verdict(score: number, weak: string[]) {
  const w = weak.length ? ` — BUT ${weak.slice(0, 2).join(" & ").toUpperCase()} NEED${weak.length > 1 ? "" : "S"} WORK` : "";
  if (score >= 85) return `OFFER LIKELY${w}`;
  if (score >= 70) return `INTERVIEW READY${w}`;
  if (score >= 55) return `BORDERLINE${w}`;
  return `NOT READY YET — FOCUS ON ${(weak.length ? weak : ["FUNDAMENTALS"]).slice(0, 3).join(", ").toUpperCase()}`;
}
