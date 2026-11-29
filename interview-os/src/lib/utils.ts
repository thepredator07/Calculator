import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...i: ClassValue[]) => twMerge(clsx(i));
export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const pick = <T,>(arr: T[], r = Math.random) => arr[Math.floor(r() * arr.length)];
export function shuffle<T>(arr: T[], r = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const fmt = (n: number) => n.toLocaleString("en-US");
