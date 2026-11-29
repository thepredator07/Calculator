import type { UserState } from "@/types/progress";
import { currentStreak, lifetimeStats } from "./streak";
import { levelFromXp } from "./levels";

export interface AchievementDef {
  id: string;
  label: string;
  description: string;
  test: (s: UserState) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first-blood", label: "First Gate Cleared", description: "Open your first topic", test: (s) => Object.values(s.topics).some((t) => t.firstOpened) },
  { id: "first-revision", label: "Recall Initiated", description: "Complete your first revision", test: (s) => Object.values(s.topics).some((t) => t.revisions > 0) },
  { id: "ten-questions", label: "Question Hunter", description: "Answer 10 practice questions", test: (s) => lifetimeStats(s).questionsSolved >= 10 },
  { id: "fifty-questions", label: "Question Slayer", description: "Answer 50 practice questions", test: (s) => lifetimeStats(s).questionsSolved >= 50 },
  { id: "first-scenario", label: "Production Survivor", description: "Clear a production scenario", test: (s) => Object.values(s.scenarios).some((x) => x.completed) },
  { id: "first-boss", label: "Boss Challenger", description: "Finish a boss battle", test: (s) => s.bosses.length > 0 },
  { id: "boss-80", label: "Boss Slayer", description: "Score 80+ in a boss battle", test: (s) => s.bosses.some((b) => b.score >= 80) },
  { id: "streak-3", label: "Momentum", description: "3-day streak", test: (s) => currentStreak(s) >= 3 },
  { id: "streak-7", label: "Disciplined", description: "7-day streak", test: (s) => currentStreak(s) >= 7 },
  { id: "streak-30", label: "Relentless", description: "30-day streak", test: (s) => currentStreak(s) >= 30 },
  { id: "level-10", label: "Level 10", description: "Reach level 10", test: (s) => levelFromXp(s.xp).level >= 10 },
  { id: "level-25", label: "Level 25", description: "Reach level 25", test: (s) => levelFromXp(s.xp).level >= 25 },
  { id: "cards-100", label: "Memory Palace", description: "Review 100 flashcards", test: (s) => lifetimeStats(s).flashcards >= 100 },
  { id: "perfect-10", label: "Perfect Recall", description: "Score 9+ on a practice question", test: (s) => Object.values(s.questions).some((q) => q.bestScore >= 9) },
];
