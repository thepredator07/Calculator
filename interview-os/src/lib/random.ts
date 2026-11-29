import type { ContentIndex } from "@/store/content";
import { pick } from "./utils";

/** 🎲 Random revision: picks a topic, keyword, question, scenario or flashcard. */
export function randomRevision(ci: ContentIndex): string {
  const kinds = [
    () => { const t = pick(ci.content.topics); return t && `/topic/${t.id}`; },
    () => { const t = pick(ci.content.topics.filter((x) => x.keywords.length)); const k = t && pick(t.keywords); return t && k && `/topic/${t.id}?tab=keywords&k=${encodeURIComponent(k.term)}`; },
    () => { const q = pick(ci.questions); return q && `/practice?q=${encodeURIComponent(q.id)}`; },
    () => { const s = pick(ci.scenarios); return s && `/production?s=${encodeURIComponent(s.id)}`; },
    () => { const t = pick(ci.content.topics.filter((x) => x.flashcards.length)); return t && `/topic/${t.id}?tab=flashcards`; },
  ];
  for (let i = 0; i < 10; i++) {
    const r = pick(kinds)();
    if (r) return r;
  }
  return "/topics";
}
