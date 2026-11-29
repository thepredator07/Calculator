import { useSyncExternalStore } from "react";
import type { Content, FlashcardRef, QuestionRef, RawContent, ScenarioRef, Topic } from "@/types/content";
import { normalizeContent } from "@/engine/content-parser/normalize";
import { diffContent, type ContentDiff } from "@/engine/content-parser/diff";
import { storage, type ContentVersion } from "./storage";
import bundled from "@/content/revision-master.json";

/**
 * CONTENT STORE
 *
 * Active content = the last imported document (IndexedDB) or, if none, the bundled
 * `src/content/revision-master.json`. When the bundled file changes (you edit it and
 * redeploy), the app detects the new version and offers a reviewed update — same flow
 * as a manual import. Progress is never touched (it lives in the user store, keyed by id).
 */

export interface ContentIndex {
  content: Content;
  raw: RawContent;
  source: "bundled" | "imported";
  byId: Map<string, Topic>;
  questions: QuestionRef[];
  scenarios: ScenarioRef[];
  flashcards: FlashcardRef[];
  history: ContentVersion[];
  /** Set when the bundled file is newer than what's active. */
  pendingBundled?: { raw: RawContent; diff: ContentDiff };
}

let includeAi = true;

function index(raw: RawContent, source: ContentIndex["source"], history: ContentVersion[]): ContentIndex {
  const full = normalizeContent(raw);
  const content = includeAi ? full : { ...full, topics: full.topics.filter((t) => t.origin !== "ai-generated") };
  const questions: QuestionRef[] = [];
  const scenarios: ScenarioRef[] = [];
  const flashcards: FlashcardRef[] = [];
  for (const t of content.topics) {
    t.questions.forEach((q) => questions.push({ ...q, topicId: t.id, topicTitle: t.title, category: t.category }));
    t.scenarios.forEach((s) => scenarios.push({ ...s, topicId: t.id, topicTitle: t.title }));
    t.flashcards.forEach((f) => flashcards.push({ ...f, topicId: t.id, topicTitle: t.title }));
  }
  return { content, raw, source, byId: new Map(content.topics.map((t) => [t.id, t])), questions, scenarios, flashcards, history };
}

const BUNDLED = bundled as unknown as RawContent;
let current: ContentIndex = index(BUNDLED, "bundled", []);
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const getContent = () => current;
export function useContent(): ContentIndex {
  return useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => current);
}

const versionEntry = (raw: RawContent, diff: ContentDiff, source: string): ContentVersion => ({
  version: raw.meta.version,
  updatedAt: raw.meta.updatedAt,
  importedAt: new Date().toISOString(),
  source,
  topics: raw.topics.length,
  newTopics: diff.changes.filter((c) => c.kind === "new").map((c) => c.title),
  updatedTopics: diff.changes.filter((c) => c.kind === "updated").map((c) => c.title),
  removedTopics: diff.changes.filter((c) => c.kind === "removed").map((c) => c.title),
});

/** Called once on startup. */
export async function initContent() {
  const [imported, history] = await Promise.all([storage.loadContent(), storage.loadHistory()]);
  const seenBundled = storage.getFlag("bundled-version");
  let h = history;
  if (!h.length) {
    h = [versionEntry(BUNDLED, diffContent(null, normalizeContent(BUNDLED)), "bundled")];
    storage.saveHistory(h);
  }
  if (imported) {
    current = index(imported, "imported", h);
    // A bundled file newer than the one we last saw → offer it.
    if (seenBundled && seenBundled !== BUNDLED.meta.version + "|" + BUNDLED.meta.updatedAt) {
      current.pendingBundled = { raw: BUNDLED, diff: diffContent(current.content, normalizeContent(BUNDLED)) };
    }
  } else {
    current = index(BUNDLED, "bundled", h);
    if (seenBundled && seenBundled !== BUNDLED.meta.version + "|" + BUNDLED.meta.updatedAt) {
      const prev = h[h.length - 1];
      if (prev?.version !== BUNDLED.meta.version) {
        const entry = versionEntry(BUNDLED, diffContent(null, current.content), "bundled");
        h = [...h, entry];
        storage.saveHistory(h);
        current.history = h;
      }
    }
  }
  storage.setFlag("bundled-version", BUNDLED.meta.version + "|" + BUNDLED.meta.updatedAt);
  emit();
}

export function previewImport(raw: RawContent): { diff: ContentDiff; next: Content } {
  const next = normalizeContent(raw);
  return { diff: diffContent(current.content, next), next };
}

/** Accept an import. Optionally only apply a subset of topic changes. */
export async function applyImport(raw: RawContent, source: string, accepted?: Set<string>) {
  let finalRaw = raw;
  if (accepted) {
    // Merge: start from current raw, then apply accepted new/updated/removed topics by id.
    const nextNorm = normalizeContent(raw);
    const nextById = new Map(nextNorm.topics.map((t, i) => [t.id, raw.topics[i]]));
    const curNorm = current.content.topics;
    const out = curNorm
      .map((t, i) => {
        if (!accepted.has(t.id)) return current.raw.topics[i];
        return nextById.get(t.id) ?? null; // removed if accepted & absent
      })
      .filter(Boolean) as RawContent["topics"];
    for (const [id, rt] of nextById) if (accepted.has(id) && !curNorm.some((t) => t.id === id)) out.push(rt);
    // Pin ids so partial merges stay stable.
    finalRaw = { ...raw, topics: out.map((t) => ({ ...t, id: t.id ?? normalizeContent({ meta: raw.meta, topics: [t] }).topics[0].id })) };
  }
  const diff = diffContent(current.content, normalizeContent(finalRaw));
  const h = [...current.history, versionEntry(finalRaw, diff, source)];
  await Promise.all([storage.saveContent(finalRaw), storage.saveHistory(h)]);
  current = index(finalRaw, "imported", h);
  emit();
  return diff;
}

export async function revertToBundled() {
  const diff = diffContent(current.content, normalizeContent(BUNDLED));
  const h = [...current.history, versionEntry(BUNDLED, diff, "bundled (reverted)")];
  await Promise.all([storage.saveContent(null), storage.saveHistory(h)]);
  current = index(BUNDLED, "bundled", h);
  emit();
}

/** Settings → "Show AI starter pack". Re-indexes without touching stored content or progress. */
export function setIncludeAi(on: boolean) {
  if (on === includeAi) return;
  includeAi = on;
  current = { ...index(current.raw, current.source, current.history), pendingBundled: current.pendingBundled };
  emit();
}

export function dismissPendingBundled() {
  current = { ...current, pendingBundled: undefined };
  emit();
}

/** Starter-pack (AI) topics from the bundled file — kept alongside your imports unless you cover them. */
export const bundledStarterTopics = () => BUNDLED.topics.filter((t) => t.defaultProvenance === "ai-generated");
export const bundledRaw = () => BUNDLED;
