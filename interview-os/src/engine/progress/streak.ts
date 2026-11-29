import type { UserState } from "@/types/progress";
import { addDays, dayKey } from "@/lib/date";

export const isActiveDay = (s: UserState, k: string) => (s.days[k]?.actions ?? 0) > 0;

export function currentStreak(s: UserState, today = dayKey()) {
  // A streak survives until the end of today even if today has no activity yet.
  let d = isActiveDay(s, today) ? today : addDays(today, -1);
  let n = 0;
  while (isActiveDay(s, d)) n++, (d = addDays(d, -1));
  return n;
}

export function longestStreak(s: UserState) {
  const days = Object.keys(s.days).filter((k) => isActiveDay(s, k)).sort();
  let best = 0, run = 0, prev = "";
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function lastNDays(n: number, today = dayKey()) {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
}

export function lifetimeStats(s: UserState) {
  const days = Object.values(s.days);
  return {
    sessions: days.reduce((a, d) => a + d.sessions, 0),
    minutes: days.reduce((a, d) => a + d.minutes, 0),
    questionsSolved: Object.values(s.questions).reduce((a, q) => a + q.attempts, 0),
    scenarios: Object.values(s.scenarios).filter((x) => x.attempts > 0).length,
    flashcards: Object.values(s.flashcards).reduce((a, f) => a + f.history.length, 0),
    bosses: s.bosses.length,
  };
}
