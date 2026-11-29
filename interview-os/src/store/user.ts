import { useSyncExternalStore } from "react";
import type {
  BossResult,
  ProjectStory,
  Rating,
  Settings,
  TopicProgress,
  UserState,
  XpKind,
} from "@/types/progress";
import { storage } from "./storage";
import { dayKey } from "@/lib/date";
import { bus } from "@/lib/bus";
import { DEFAULT_XP, levelFromXp } from "@/engine/progress/levels";
import { DEFAULT_SRS, ratingToConfidence, review, scoreToRating } from "@/engine/revision/srs";
import { DEFAULT_SCORING } from "@/engine/scoring/mastery";
import { SEED_PROJECTS } from "@/content/projects.seed";

export const SCHEMA_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  playerName: "Khubaib",
  headline: "Java Backend Engineer → Product-Based / FAANG Backend + AI Engineer",
  theme: "dark",
  animations: true,
  sound: false,
  dailyGoalXp: 300,
  dailyGoalMinutes: 45,
  studyMode: "balanced",
  showStarterPack: true,
  xp: DEFAULT_XP,
  srs: DEFAULT_SRS,
  scoring: DEFAULT_SCORING,
  ai: { provider: "none" },
};

export function freshState(): UserState {
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    xp: 0,
    xpLog: [],
    topics: {},
    questions: {},
    scenarios: {},
    flashcards: {},
    days: {},
    quests: {},
    bosses: [],
    projects: SEED_PROJECTS,
    achievements: {},
    settings: DEFAULT_SETTINGS,
  };
}

/** Forward-compatible load: missing fields get defaults; nothing is dropped. */
function migrate(s: Partial<UserState> | null): UserState {
  const base = freshState();
  if (!s) return base;
  return {
    ...base,
    ...s,
    settings: {
      ...base.settings,
      ...s.settings,
      xp: { ...base.settings.xp, ...s.settings?.xp },
      srs: { ...base.settings.srs, ...s.settings?.srs },
      scoring: { ...base.settings.scoring, ...s.settings?.scoring },
      ai: { ...base.settings.ai, ...s.settings?.ai },
    },
    schemaVersion: SCHEMA_VERSION,
  };
}

let state: UserState = migrate(storage.loadUser());
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function commit(next: UserState) {
  state = next;
  listeners.forEach((l) => l());
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => storage.saveUser(state), 150);
}
if (typeof window !== "undefined") window.addEventListener("beforeunload", () => storage.saveUser(state));

export const getUser = () => state;
export function useUser<T = UserState>(sel?: (s: UserState) => T): T {
  const s = useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => state,
  );
  return sel ? sel(s) : (s as unknown as T);
}

type Draft = UserState;
function update(fn: (d: Draft) => void) {
  const d: Draft = structuredClone(state);
  fn(d);
  commit(d);
}

const touchDay = (d: Draft, patch: { xp?: number; minutes?: number; session?: boolean }) => {
  const k = dayKey();
  const day = (d.days[k] ??= { xp: 0, minutes: 0, sessions: 0, actions: 0 });
  day.xp += patch.xp ?? 0;
  day.minutes += patch.minutes ?? 0;
  day.sessions += patch.session ? 1 : 0;
  day.actions += 1;
};

const topicP = (d: Draft, id: string): TopicProgress =>
  (d.topics[id] ??= { confidence: 0, revisions: 0, sectionsViewed: [], mistakeCount: 0, minutes: 0 });

/** Central XP grant. Fires level-up events and the once-a-day streak bonus. */
function grant(d: Draft, amount: number, kind: XpKind, reason: string, ref?: string, category?: string) {
  if (amount <= 0) return;
  const today = dayKey();
  const firstActionToday = !(d.days[today]?.actions);
  const before = levelFromXp(d.xp).level;
  d.xp += amount;
  d.xpLog.push({ at: new Date().toISOString(), amount, kind, reason, ref, category });
  if (d.xpLog.length > 3000) d.xpLog = d.xpLog.slice(-3000);
  touchDay(d, { xp: amount, session: firstActionToday });
  if (firstActionToday && Object.keys(d.days).length > 1) {
    const b = d.settings.xp.dailyStreak;
    d.xp += b;
    d.xpLog.push({ at: new Date().toISOString(), amount: b, kind: "streak", reason: "Daily streak bonus" });
    d.days[today].xp += b;
  }
  const after = levelFromXp(d.xp).level;
  queueMicrotask(() => {
    bus.emit({ type: "xp", amount, reason });
    if (after > before) bus.emit({ type: "level-up", level: after });
  });
}

export const actions = {
  /** Opening a revision tab. First open of a topic grants "read" XP. */
  viewSection(topicId: string, tab: string, category?: string) {
    update((d) => {
      const tp = topicP(d, topicId);
      if (!tp.firstOpened) {
        tp.firstOpened = new Date().toISOString();
        grant(d, d.settings.xp.readTopic, "read", "Opened topic", topicId, category);
      }
      if (!tp.sectionsViewed.includes(tab)) tp.sectionsViewed.push(tab);
    });
  },

  /** Rate a whole-topic revision (Again/Hard/Good/Easy/Mastered). */
  reviseTopic(topicId: string, rating: Rating, category?: string) {
    update((d) => {
      const tp = topicP(d, topicId);
      tp.srs = review(tp.srs, rating, d.settings.srs);
      tp.revisions += 1;
      tp.lastRevised = new Date().toISOString();
      tp.confidence = Math.round((tp.confidence ? tp.confidence * 0.4 + ratingToConfidence[rating] * 0.6 : ratingToConfidence[rating]) * 10) / 10;
      if (rating === "again") tp.mistakeCount += 1;
      grant(d, d.settings.xp.completeRevision, "revision", "Completed revision", topicId, category);
      if (rating === "easy" || rating === "mastered") grant(d, d.settings.xp.perfectRevision, "perfect", "Perfect revision", topicId, category);
    });
  },

  answerQuestion(qid: string, topicId: string, score: number, answer: string, category?: string) {
    update((d) => {
      const q = (d.questions[qid] ??= { attempts: 0, bestScore: 0, lastScore: 0, failures: 0 });
      q.attempts += 1;
      q.lastScore = score;
      q.bestScore = Math.max(q.bestScore, score);
      q.lastAttempt = new Date().toISOString();
      q.lastAnswer = answer.slice(0, 4000);
      if (score < 5) q.failures += 1;
      q.srs = review(q.srs, scoreToRating(score), d.settings.srs);
      const tp = topicP(d, topicId);
      if (score < 5) tp.mistakeCount += 1;
      tp.lastRevised = new Date().toISOString();
      grant(d, Math.round(d.settings.xp.answerQuestion * (0.4 + 0.6 * (score / 10))), "question", "Answered question", qid, category);
    });
  },

  completeScenario(sid: string, topicId: string, selfScore: number, xp: number, category?: string) {
    update((d) => {
      const sc = (d.scenarios[sid] ??= { attempts: 0, completed: false });
      const first = !sc.completed;
      sc.attempts += 1;
      sc.completed = true;
      sc.selfScore = Math.max(sc.selfScore ?? 0, selfScore);
      sc.lastAt = new Date().toISOString();
      topicP(d, topicId).lastRevised = new Date().toISOString();
      grant(d, first ? xp || d.settings.xp.productionScenario : Math.round((xp || d.settings.xp.productionScenario) / 4), "scenario", "Production scenario", sid, category);
    });
  },

  rateFlashcard(cardId: string, topicId: string, rating: Rating, category?: string) {
    update((d) => {
      const f = (d.flashcards[cardId] ??= { srs: { interval: 0, due: dayKey(), reps: 0, lapses: 0 }, history: [] });
      f.srs = review(f.history.length ? f.srs : undefined, rating, d.settings.srs);
      f.history.push(rating);
      if (f.history.length > 30) f.history = f.history.slice(-30);
      const tp = topicP(d, topicId);
      // Flashcards nudge topic confidence slightly.
      tp.confidence = Math.round((tp.confidence * 0.9 + ratingToConfidence[rating] * 0.1) * 10) / 10;
      if (rating === "again") tp.mistakeCount += 1;
      grant(d, d.settings.xp.flashcard, "flashcard", "Flashcard", cardId, category);
    });
  },

  setConfidence(topicId: string, c: number) {
    update((d) => void (topicP(d, topicId).confidence = c));
  },

  addMinutes(topicId: string | undefined, minutes: number) {
    if (minutes <= 0) return;
    update((d) => {
      touchDay(d, { minutes });
      d.days[dayKey()].actions -= 1; // time alone doesn't count as an action
      if (topicId) topicP(d, topicId).minutes += minutes;
    });
  },

  completeQuest(questId: string, label: string, xp: number) {
    update((d) => {
      const k = dayKey();
      const done = (d.quests[k] ??= []);
      if (done.includes(questId)) return;
      done.push(questId);
      grant(d, xp, "quest", `Quest: ${label}`, questId);
    });
    bus.emit({ type: "quest-complete", label });
  },

  recordBoss(r: BossResult) {
    update((d) => {
      d.bosses.push(r);
      grant(d, Math.round(d.settings.xp.bossInterview * (0.5 + r.score / 200)), "boss", "Boss battle", r.bossId);
    });
    bus.emit({ type: "boss-defeated", score: r.score });
  },

  unlockAchievement(id: string, label: string) {
    if (state.achievements[id]) return;
    update((d) => void (d.achievements[id] = new Date().toISOString()));
    bus.emit({ type: "achievement", label });
  },

  saveProject(p: ProjectStory) {
    update((d) => {
      const i = d.projects.findIndex((x) => x.id === p.id);
      const next = { ...p, updatedAt: new Date().toISOString() };
      if (i >= 0) d.projects[i] = next;
      else d.projects.push(next);
    });
  },
  deleteProject(id: string) {
    update((d) => void (d.projects = d.projects.filter((p) => p.id !== id)));
  },

  updateSettings(patch: Partial<Settings>) {
    update((d) => void (d.settings = { ...d.settings, ...patch }));
  },

  exportJson(): string {
    return JSON.stringify({ kind: "interview-os-progress", exportedAt: new Date().toISOString(), state }, null, 2);
  },
  importJson(text: string) {
    const parsed = JSON.parse(text);
    const s = parsed?.kind === "interview-os-progress" ? parsed.state : parsed;
    if (!s || typeof s !== "object" || !("xp" in s)) throw new Error("Not an Interview OS progress file");
    commit(migrate(s));
  },
  resetProgress(keepSettings = true) {
    const fresh = freshState();
    if (keepSettings) fresh.settings = state.settings;
    fresh.projects = state.projects; // own stories are content, not progress
    commit(fresh);
  },
};
