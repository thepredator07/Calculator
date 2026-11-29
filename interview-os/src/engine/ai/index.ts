import type { Settings } from "@/types/progress";
import { httpEvaluator, ruleEvaluator } from "./ruleEvaluator";
import type { AnswerEvaluator } from "./types";
export * from "./types";
export { ruleEvaluator, covers, salientTerms } from "./ruleEvaluator";

export function getEvaluator(s: Settings): AnswerEvaluator {
  if (s.ai.provider === "custom-endpoint" && s.ai.endpoint) return httpEvaluator(s.ai.endpoint);
  return ruleEvaluator;
}

/** Roadmap of AI features — rendered in Settings so it's clear what's wired vs planned. */
export const AI_FEATURES = [
  { id: "evaluator", label: "AI Answer Evaluator", status: "interface + endpoint adapter" },
  { id: "interviewer", label: "AI Interviewer / Mock Interview", status: "interface" },
  { id: "question-gen", label: "AI Question Generator", status: "interface" },
  { id: "scenario-gen", label: "AI Production Scenario Generator", status: "interface" },
  { id: "summarizer", label: "AI Revision Summarizer", status: "interface" },
  { id: "weakness", label: "AI Weakness Analyzer", status: "interface" },
];
