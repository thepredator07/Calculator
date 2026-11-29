/** Local-date helpers. All day keys are local yyyy-mm-dd. */
export const dayKey = (d: Date = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};
export const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n));
};
export const diffDays = (a: string, b: string) => {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86400000);
};
export function relativeDay(iso?: string): string {
  if (!iso) return "Never";
  const n = diffDays(iso.slice(0, 10), dayKey());
  if (n <= 0) return n < 0 ? `in ${-n}d` : "Today";
  if (n === 1) return "Yesterday";
  if (n < 30) return `${n} days ago`;
  return `${Math.round(n / 30)} mo ago`;
}
export function dueLabel(due?: string): string {
  if (!due) return "Not scheduled";
  const n = diffDays(dayKey(), due);
  if (n < 0) return `Overdue ${-n}d`;
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  return `In ${n} days`;
}
/** Deterministic PRNG so "today's quests" are stable for the whole day. */
export function seeded(seedStr: string) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
