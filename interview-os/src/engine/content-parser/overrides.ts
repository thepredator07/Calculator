import type { RawContent, RawTopic } from "@/types/content";
import { slugify } from "./normalize";

/**
 * Topic metadata overrides, keyed by topic id (or title). Lets you keep your DOCX free of
 * metadata lines: category / importance / difficulty / parent / critical live in
 * content/topic-overrides.json and are applied on every ingest (CLI and in-app import).
 */
export type TopicOverride = Partial<Pick<RawTopic, "id" | "category" | "importance" | "difficulty" | "parent" | "interviewCritical" | "tags" | "relatedTopics" | "estimatedMinutes">>;
export type Overrides = Record<string, TopicOverride>;

export function applyOverrides(raw: RawContent, overrides: Overrides): RawContent {
  const norm = Object.fromEntries(Object.entries(overrides).filter(([k]) => !k.startsWith("$")).map(([k, v]) => [slugify(k), v]));
  return {
    ...raw,
    topics: raw.topics.map((t) => {
      const o = norm[slugify(t.id ?? "")] ?? norm[slugify(t.title)];
      if (!o) return t;
      // The authored document wins over overrides where it sets a value explicitly.
      return {
        ...o,
        ...Object.fromEntries(Object.entries(t).filter(([, v]) => v !== undefined)),
        id: t.id ?? o.id,
        category: t.category ?? o.category,
        importance: t.importance ?? o.importance,
        difficulty: t.difficulty ?? o.difficulty,
        parent: t.parent ?? o.parent,
        interviewCritical: t.interviewCritical ?? o.interviewCritical,
        relatedTopics: t.relatedTopics?.length ? t.relatedTopics : o.relatedTopics,
      } as RawTopic;
    }),
  };
}

/** Combine several documents (your notes + optional starter pack). Earlier docs win on id clashes. */
export function combine(docs: RawContent[]): RawContent {
  const [primary] = docs;
  const seen = new Set<string>();
  const topics: RawTopic[] = [];
  for (const d of docs)
    for (const t of d.topics) {
      const id = t.id ?? slugify(t.title.replace(/^topic\s*\d+\s*[—:–-]\s*/i, ""));
      if (seen.has(id)) continue;
      seen.add(id);
      topics.push({ ...t, id, defaultProvenance: t.defaultProvenance ?? d.meta.defaultProvenance ?? "source" });
    }
  return { meta: { ...primary.meta, defaultProvenance: undefined }, categories: docs.flatMap((d) => d.categories ?? []), topics };
}
