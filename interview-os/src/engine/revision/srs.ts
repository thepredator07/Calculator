import type { Rating, SrsConfig, SrsState } from "@/types/progress";
import { addDays, dayKey, diffDays } from "@/lib/date";

/**
 * Spaced revision engine. Base intervals come from settings (Again 1d / Hard 2d / Good 5d /
 * Easy 14d / Mastered 30d by default). Successive successful reviews grow the interval
 * (×1.6 per consecutive Good/Easy), lapses reset it — a simplified SM-2.
 */
export const DEFAULT_SRS: SrsConfig = { again: 1, hard: 2, good: 5, easy: 14, mastered: 30 };

export function review(prev: SrsState | undefined, rating: Rating, cfg: SrsConfig, today = dayKey()): SrsState {
  const base = cfg[rating];
  const reps = rating === "again" ? 0 : (prev?.reps ?? 0) + 1;
  let interval = base;
  if ((rating === "good" || rating === "easy") && prev && prev.reps > 0 && prev.lastRating !== "again") {
    interval = Math.max(base, Math.round(prev.interval * (rating === "easy" ? 2.2 : 1.6)));
  }
  if (rating === "mastered") interval = Math.max(cfg.mastered, Math.round((prev?.interval ?? 0) * 2));
  interval = Math.min(interval, 180);
  return {
    interval,
    due: addDays(today, interval),
    reps,
    lapses: (prev?.lapses ?? 0) + (rating === "again" ? 1 : 0),
    lastRating: rating,
    lastReviewed: new Date().toISOString(),
  };
}

export const isDue = (s?: SrsState, today = dayKey()) => !!s && diffDays(s.due, today) >= 0;
export const overdueDays = (s?: SrsState, today = dayKey()) => (s ? Math.max(0, diffDays(s.due, today)) : 0);

/** Map a 0..10 practice score onto a rating (used when answering questions). */
export const scoreToRating = (score: number): Rating => (score < 4 ? "again" : score < 6 ? "hard" : score < 8.5 ? "good" : "easy");
/** Map a rating to confidence 0..10. */
export const ratingToConfidence: Record<Rating, number> = { again: 2, hard: 5, good: 7.5, easy: 9, mastered: 10 };
