import type { Question, Scenario, Topic } from "@/types/content";

/**
 * AI-READY INTERFACES. v1 ships only the rule-based evaluator; every AI feature plugs in
 * behind these contracts so the UI never changes when a provider is connected.
 * Anything an AI produces must be stored with provenance "ai-generated".
 */
export interface Evaluation {
  score: number; // 0..10
  covered: string[];
  missing: string[];
  missedKeywords: string[];
  matchedKeywords: string[];
  betterAnswer?: string;
  followUp?: string;
  engine: string;
  notes?: string[];
}

export interface AnswerEvaluator {
  readonly name: string;
  evaluate(q: Question, answer: string, ctx?: { topic?: Topic }): Promise<Evaluation>;
}

export interface QuestionGenerator {
  generate(topic: Topic, opts: { count: number; type?: Question["type"] }): Promise<Question[]>;
}
export interface ScenarioGenerator {
  generate(topic: Topic, opts: { difficulty?: string }): Promise<Scenario[]>;
}
export interface Interviewer {
  /** Ask the next question given the transcript so far. */
  next(transcript: { role: "interviewer" | "candidate"; text: string }[], topic?: Topic): Promise<{ question: string; done?: boolean }>;
}
export interface RevisionSummarizer {
  summarize(topic: Topic): Promise<string[]>;
}
export interface WeaknessAnalyzer {
  analyze(input: { topic: string; mastery: number; mistakes: number }[]): Promise<{ insights: string[]; plan: string[] }>;
}

export interface AiProvider {
  evaluator: AnswerEvaluator;
  questionGenerator?: QuestionGenerator;
  scenarioGenerator?: ScenarioGenerator;
  interviewer?: Interviewer;
  summarizer?: RevisionSummarizer;
  weaknessAnalyzer?: WeaknessAnalyzer;
}
