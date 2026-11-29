/** Tiny typed event bus — drives toasts, sounds and celebration animations. */
export type AppEvent =
  | { type: "xp"; amount: number; reason: string }
  | { type: "level-up"; level: number }
  | { type: "rank-up"; rank: string; title: string }
  | { type: "quest-complete"; label: string }
  | { type: "achievement"; label: string }
  | { type: "boss-defeated"; score: number }
  | { type: "toast"; message: string; tone?: "info" | "ok" | "danger" };

type Fn = (e: AppEvent) => void;
const subs = new Set<Fn>();
export const bus = {
  emit: (e: AppEvent) => subs.forEach((f) => f(e)),
  on: (f: Fn) => (subs.add(f), () => void subs.delete(f)),
};
