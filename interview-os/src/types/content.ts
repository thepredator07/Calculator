/**
 * CONTENT MODEL — the single source of truth for preparation material.
 *
 * Content is authored in `src/content/revision-master.json` (or imported at runtime
 * from DOCX / Markdown / JSON). Every UI surface is derived from this model; there is
 * no topic-specific logic anywhere in the UI.
 *
 * Design rules:
 *  - Every entity that carries user progress has a STABLE `id`. Progress is keyed by id,
 *    so updating content never wipes progress (see engine/content-parser/diff.ts).
 *  - Raw content may be sparse. `normalizeContent()` fills gaps and records the origin of
 *    every section in `provenance`, so derived/missing material is never passed off as notes.
 *  - Unknown extra fields are preserved (`extra`) for forward compatibility.
 */

export type Difficulty = "Easy" | "Medium" | "Hard" | "Advanced" | "S" | "Boss";
export const DIFFICULTIES: Difficulty[] = ["Easy", "Medium", "Hard", "Advanced", "S", "Boss"];

export type QuestionType =
  | "conceptual"
  | "deep-dive"
  | "coding"
  | "production"
  | "system-design"
  | "debugging"
  | "behavioral";

export const QUESTION_TYPES: { id: QuestionType; label: string; hint: string }[] = [
  { id: "conceptual", label: "Conceptual", hint: "What is X?" },
  { id: "deep-dive", label: "Deep Dive", hint: "Why does X behave like that?" },
  { id: "coding", label: "Coding", hint: "Implement it." },
  { id: "production", label: "Production", hint: "It broke in prod. What happens?" },
  { id: "system-design", label: "System Design", hint: "Design a system." },
  { id: "debugging", label: "Debugging", hint: "Diagnose the symptom." },
  { id: "behavioral", label: "Behavioral / Project", hint: "Tell me about a time…" },
];

/** Where a piece of content came from. Shown as a badge in the UI. */
export type Provenance =
  | "source" // written in the user's revision document
  | "derived" // mechanically re-organised from the user's own notes (no new claims)
  | "ai-generated" // produced by an AI provider — must be reviewed
  | "missing"; // nothing available — UI shows NEEDS CONTENT

export type SectionKey =
  | "overview"
  | "mainPoints"
  | "quickRevision"
  | "interviewAnswers"
  | "keywords"
  | "flowcharts"
  | "examples"
  | "traps"
  | "questions"
  | "scenarios"
  | "flashcards";

export interface Keyword {
  term: string;
  definition?: string;
}

export interface Flowchart {
  id: string;
  title: string;
  /** Raw Mermaid source. If absent, generated from `steps`. */
  mermaid?: string;
  /** Simple linear/branching steps: "A", "B", "Empty? -> YES: Insert | NO: Compare". */
  steps?: string[];
  description?: string;
}

export interface Example {
  id: string;
  title: string;
  language?: string;
  code?: string;
  explanation?: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  /** Model / strong answer. */
  answer?: string;
  /** Points a good answer must cover — used by the rule-based evaluator. */
  keyPoints?: string[];
  /** Terms the evaluator looks for. */
  keywords?: string[];
  difficulty?: Difficulty;
  followUps?: string[];
  tags?: string[];
  provenance?: Provenance;
}

export interface Scenario {
  id: string;
  title: string;
  category?: string;
  difficulty?: Difficulty;
  xp?: number;
  /** The setup the interviewer gives you. */
  situation: string;
  /** The actual question. */
  prompt?: string;
  /** Expected thought process / investigation steps. */
  thoughtProcess?: string[];
  /** Solution architecture as a flow. */
  solutionFlow?: Flowchart;
  solution?: string;
  concepts?: string[];
  provenance?: Provenance;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  provenance?: Provenance;
}

export interface InterviewAnswers {
  s15?: string;
  s30?: string;
  s60?: string;
  deep?: string;
}

/** Raw topic as authored. Almost everything is optional. */
export interface RawTopic {
  id?: string;
  title: string;
  category?: string;
  /** Parent topic id (for the skill tree: GC → JVM). */
  parent?: string;
  tags?: string[];
  difficulty?: Difficulty;
  importance?: number; // 1..5
  interviewCritical?: boolean;
  overview?: string;
  mainPoints?: string[];
  quickRevision?: string[];
  interviewAnswers?: InterviewAnswers;
  keywords?: (Keyword | string)[];
  flowcharts?: Flowchart[];
  examples?: Example[];
  traps?: string[];
  questions?: Question[];
  scenarios?: Scenario[];
  flashcards?: Flashcard[];
  relatedTopics?: string[];
  estimatedMinutes?: number;
  /** Explicit provenance overrides from the authoring tool. */
  provenance?: Partial<Record<SectionKey, Provenance>>;
  /** Default provenance for this topic's authored sections (else the document default). */
  defaultProvenance?: Provenance;
  extra?: Record<string, unknown>;
}

/** Topic after normalisation — every collection is present, provenance is complete. */
export interface Topic extends Required<Omit<RawTopic, "parent" | "extra" | "provenance" | "keywords" | "defaultProvenance">> {
  parent?: string;
  /** "source" = your notes; "ai-generated" = starter/supplement content. */
  origin: Provenance;
  /** True when the category was guessed from the title (no `category:` given). */
  categoryInferred: boolean;
  keywords: Keyword[];
  provenance: Record<SectionKey, Provenance>;
  /** Content hash — used to detect "updated" topics on import. */
  hash: string;
  /** Position in source document (keeps authoring order). */
  order: number;
  extra?: Record<string, unknown>;
}

export interface CategoryDef {
  id: string;
  label: string;
  /** Domain grouping for the skill tree (JAVA / DATABASE / DISTRIBUTED / …). */
  domain?: string;
  /** Weight in the overall readiness score. */
  weight?: number;
}

export interface ContentMeta {
  version: string;
  updatedAt: string;
  title?: string;
  owner?: string;
  changelog?: string;
  /**
   * Provenance applied to every authored section of this document. Your own revision
   * document = "source" (default). Starter content written by an AI = "ai-generated".
   */
  defaultProvenance?: Provenance;
}

export interface RawContent {
  meta: ContentMeta;
  categories?: CategoryDef[];
  topics: RawTopic[];
}

export interface Content {
  meta: ContentMeta;
  categories: CategoryDef[];
  topics: Topic[];
}

/** Flattened index entries used by arenas, practice, search. */
export interface QuestionRef extends Question {
  topicId: string;
  topicTitle: string;
  category: string;
}
export interface ScenarioRef extends Scenario {
  topicId: string;
  topicTitle: string;
}
export interface FlashcardRef extends Flashcard {
  topicId: string;
  topicTitle: string;
}
