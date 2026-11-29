/**
 * USER STATE — everything the user generates. Persisted locally (localStorage),
 * keyed by stable content IDs, never touched by content imports.
 * The `StorageAdapter` (store/storage.ts) is the seam for a future Supabase/Postgres sync.
 */

export type Rating = "again" | "hard" | "good" | "easy" | "mastered";

export interface SrsState {
  /** Days until next review. */
  interval: number;
  /** ISO date (yyyy-mm-dd) of next review. */
  due: string;
  reps: number;
  lapses: number;
  lastRating?: Rating;
  lastReviewed?: string; // ISO datetime
}

export interface TopicProgress {
  firstOpened?: string;
  lastRevised?: string;
  /** 0..10 self-reported / derived confidence */
  confidence: number;
  revisions: number;
  /** Section keys the user has actually opened. */
  sectionsViewed: string[];
  mistakeCount: number;
  srs?: SrsState;
  minutes: number;
}

export interface QuestionProgress {
  attempts: number;
  bestScore: number; // 0..10
  lastScore: number;
  lastAttempt?: string;
  lastAnswer?: string;
  failures: number;
  srs?: SrsState;
}

export interface ScenarioProgress {
  attempts: number;
  completed: boolean;
  selfScore?: number; // 0..10
  lastAt?: string;
}

export interface FlashcardProgress {
  srs: SrsState;
  history: Rating[];
}

export type XpKind = "read" | "revision" | "question" | "scenario" | "boss" | "perfect" | "streak" | "flashcard" | "quest" | "manual";

export interface XpEvent {
  at: string;
  amount: number;
  kind: XpKind;
  reason: string;
  ref?: string;
  /** Category of the content involved (for quest tracking). */
  category?: string;
}

export interface DayActivity {
  xp: number;
  minutes: number;
  sessions: number;
  actions: number;
}

export interface BossResult {
  id: string;
  bossId: string;
  at: string;
  score: number; // 0..100
  rounds: { label: string; category: string; score: number }[];
  verdict: string;
}

export interface ProjectStory {
  id: string;
  project: string;
  title: string;
  problem: string;
  context: string;
  role: string;
  approach: string;
  architecture: string;
  challenges: string;
  productionIssue: string;
  impact: string;
  metrics: string[];
  interviewStory: string;
  followUps: string[];
  tech: string[];
  updatedAt: string;
}

export interface XpConfig {
  readTopic: number;
  completeRevision: number;
  answerQuestion: number;
  productionScenario: number;
  bossInterview: number;
  perfectRevision: number;
  dailyStreak: number;
  flashcard: number;
  questComplete: number;
}

export interface SrsConfig {
  again: number;
  hard: number;
  good: number;
  easy: number;
  mastered: number;
}

export interface ScoringConfig {
  /** Weights of topic-mastery components; normalised at runtime. */
  coverage: number;
  confidence: number;
  questions: number;
  retention: number;
}

export interface Settings {
  playerName: string;
  headline: string;
  theme: "dark" | "midnight" | "light";
  animations: boolean;
  sound: boolean;
  dailyGoalXp: number;
  dailyGoalMinutes: number;
  studyMode: "balanced" | "interview-critical" | "weak-first" | "new-first";
  /** Show AI-generated supplementary topics (starter pack). */
  showStarterPack: boolean;
  xp: XpConfig;
  srs: SrsConfig;
  scoring: ScoringConfig;
  /** Future: AI provider config. Never required. */
  ai: { provider: "none" | "custom-endpoint"; endpoint?: string };
}

export interface UserState {
  schemaVersion: number;
  createdAt: string;
  xp: number;
  xpLog: XpEvent[];
  topics: Record<string, TopicProgress>;
  questions: Record<string, QuestionProgress>;
  scenarios: Record<string, ScenarioProgress>;
  flashcards: Record<string, FlashcardProgress>;
  days: Record<string, DayActivity>;
  quests: Record<string, string[]>; // date -> completed quest ids
  bosses: BossResult[];
  projects: ProjectStory[];
  achievements: Record<string, string>; // id -> unlockedAt
  settings: Settings;
}
