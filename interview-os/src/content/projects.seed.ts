import type { ProjectStory } from "@/types/progress";

/**
 * Seeded ONLY with what you provided. Everything else is blank for you to fill in —
 * the story generator never invents project facts.
 */
const blank = (id: string, title: string, extra: Partial<ProjectStory> = {}): ProjectStory => ({
  id,
  project: "CloudXP / DRaaS",
  title,
  problem: "",
  context: "",
  role: "",
  approach: "",
  architecture: "",
  challenges: "",
  productionIssue: "",
  impact: "",
  metrics: [],
  interviewStory: "",
  followUps: [],
  tech: [],
  updatedAt: "2026-11-29T00:00:00.000Z",
  ...extra,
});

export const SEED_PROJECTS: ProjectStory[] = [
  blank("cloudxp-async-validation", "Async Validation Framework", {
    metrics: ["25% reduction in processing errors", "~90% validation latency improvement", "12.8x throughput"],
    followUps: [
      "Why asynchronous?",
      "Why Kafka?",
      "Why parallel execution?",
      "How did you ensure thread safety?",
      "How did you measure 12.8x?",
      "What happened when one validation failed?",
      "How did you handle retries?",
    ],
  }),
  blank("cloudxp-mongodb-sync", "MongoDB Cluster Sync"),
  blank("cloudxp-kafka-cdc", "Kafka CDC"),
  blank("cloudxp-dr-build", "DR Build"),
  blank("cloudxp-failover", "Failover / Failback"),
  blank("cloudxp-bff", "BFF / Core APIs"),
  blank("cloudxp-elasticsearch", "Elasticsearch"),
  blank("cloudxp-prod-issues", "Production Issues"),
];
