import type {
  CategoryDef,
  Content,
  Flashcard,
  Keyword,
  Provenance,
  Question,
  RawContent,
  RawTopic,
  Scenario,
  SectionKey,
  Topic,
} from "@/types/content";

/**
 * Turns sparse authored content into the complete model the UI consumes.
 *
 * Gap-filling policy (requirement: "never silently invent technical claims"):
 *  - We only RE-ORGANISE the user's own text (first sentences, bullet compression,
 *    keyword → flashcard). That is marked `derived`.
 *  - Anything we cannot derive stays empty and is marked `missing` (UI: NEEDS CONTENT).
 *  - `ai-generated` is reserved for output of a connected AI provider.
 */

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "item";

export function hashString(s: string): string {
  // FNV-1a 32-bit — enough to detect content changes.
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

const firstSentences = (text: string, n: number) => {
  const parts = text.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) ?? [];
  return parts.slice(0, n).join("").trim();
};

/** "Array of buckets backed by a Node[] table" → "Array of buckets" (keeps ≤ 6 words). */
const compress = (point: string) => {
  const cleaned = point.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  const head = cleaned.split(/\s[—–-]\s|:\s|\.\s|;\s|,\s(?=which|that|so)/)[0];
  const words = head.split(" ");
  return words.length > 7 ? words.slice(0, 7).join(" ") + "…" : head;
};

export function parseKeyword(k: Keyword | string): Keyword {
  if (typeof k !== "string") return { term: k.term.trim(), definition: k.definition?.trim() || undefined };
  const m = k.match(/^\s*\**([^*:—–]+?)\**\s*(?::|—|–|\s-\s)\s*(.+)$/);
  return m ? { term: m[1].trim(), definition: m[2].trim() } : { term: k.trim() };
}

export const DEFAULT_CATEGORIES: CategoryDef[] = [
  { id: "Java", label: "Java Core", domain: "JAVA", weight: 1.2 },
  { id: "Concurrency", label: "Concurrency", domain: "JAVA", weight: 1.1 },
  { id: "JVM", label: "JVM", domain: "JAVA", weight: 1 },
  { id: "Spring Boot", label: "Spring Boot", domain: "FRAMEWORKS", weight: 1.1 },
  { id: "Database", label: "Databases", domain: "DATA", weight: 1.1 },
  { id: "Caching", label: "Caching", domain: "DATA", weight: 0.9 },
  { id: "Kafka", label: "Kafka", domain: "DISTRIBUTED", weight: 1 },
  { id: "Distributed Systems", label: "Distributed Systems", domain: "DISTRIBUTED", weight: 1 },
  { id: "Microservices", label: "Microservices", domain: "DISTRIBUTED", weight: 1 },
  { id: "System Design", label: "System Design", domain: "DESIGN", weight: 1.3 },
  { id: "Security", label: "Security", domain: "PLATFORM", weight: 0.8 },
  { id: "Cloud", label: "Cloud", domain: "PLATFORM", weight: 0.8 },
  { id: "DevOps", label: "DevOps", domain: "PLATFORM", weight: 0.7 },
  { id: "Observability", label: "Observability", domain: "PLATFORM", weight: 0.8 },
  { id: "Testing", label: "Testing", domain: "PLATFORM", weight: 0.7 },
  { id: "AI/GenAI", label: "AI / GenAI", domain: "AI", weight: 0.9 },
];

/** Guess a category from the title when the author didn't give one. Order matters. */
const CATEGORY_RULES: [RegExp, string][] = [
  [/kafka/i, "Kafka"],
  [/jvm|garbage|\bgc\b|classload|jit\b|metaspace/i, "JVM"],
  [/concurren|thread|async|completablefuture|executor|lock|virtual thread/i, "Concurrency"],
  [/spring|hibernate|jpa/i, "Spring Boot"],
  [/redis|cach/i, "Caching"],
  [/sql|database|transaction|index|postgres|mysql|mongo/i, "Database"],
  [/microservice|saga|event[- ]driven/i, "Microservices"],
  [/system design|design (a|an)\b/i, "System Design"],
  [/distributed|consensus|raft|replication/i, "Distributed Systems"],
  [/security|auth|jwt|oauth|owasp/i, "Security"],
  [/docker|kubernetes|k8s|ci\/cd|devops|jenkins/i, "DevOps"],
  [/aws|azure|gcp|cloud/i, "Cloud"],
  [/observab|monitor|tracing|logging|metrics/i, "Observability"],
  [/test|junit|mockito/i, "Testing"],
  [/\bai\b|genai|llm|rag|embedding|prompt/i, "AI/GenAI"],
];
export const inferCategory = (title: string) => CATEGORY_RULES.find(([re]) => re.test(title))?.[1] ?? "Java";

const XP_BY_DIFFICULTY: Record<string, number> = { Easy: 60, Medium: 100, Hard: 150, Advanced: 175, S: 250, Boss: 400 };

function normalizeTopic(raw: RawTopic, order: number, usedIds: Set<string>, docDefault: Provenance = "source"): Topic {
  const SRC: Provenance = raw.defaultProvenance ?? docDefault;
  let id = raw.id?.trim() || slugify(raw.title.replace(/^topic\s*\d+\s*[—:–-]\s*/i, ""));
  while (usedIds.has(id)) id = id + "-x";
  usedIds.add(id);

  const prov = {} as Record<SectionKey, Provenance>;
  const mark = (k: SectionKey, has: boolean, derivedOk = false) =>
    (prov[k] = raw.provenance?.[k] ?? (has ? SRC : derivedOk ? "derived" : "missing"));

  const mainPoints = (raw.mainPoints ?? []).map((s) => s.trim()).filter(Boolean);
  mark("mainPoints", mainPoints.length > 0);

  let overview = raw.overview?.trim() ?? "";
  if (overview) mark("overview", true);
  else if (mainPoints.length) {
    overview = mainPoints.slice(0, 2).map((p) => p.replace(/\*\*/g, "")).join(" ");
    mark("overview", false, true);
  } else mark("overview", false);

  let keywords = (raw.keywords ?? []).map(parseKeyword).filter((k) => k.term);
  if (keywords.length) mark("keywords", true);
  else if (mainPoints.length) {
    // Technical terms pulled from your main points; the definition is the point they came from.
    const seenTerms = new Set<string>();
    keywords = mainPoints.flatMap((p) => {
      const terms = p.match(/\b(?:[A-Z][a-z]+(?:[A-Z][a-z]+)+|[a-z]+[A-Z]\w*\(?\)?|[A-Z]{2,}\w*|@\w+|\w+\(\))|\b[A-Z][a-z]+ (?:Pool|Model|Loader|Handling|Exception|Error)\b/g) ?? [];
      return terms.filter((term) => !seenTerms.has(term.toLowerCase()) && seenTerms.add(term.toLowerCase())).map((term) => ({ term, definition: p }));
    }).slice(0, 16);
    mark("keywords", false, keywords.length > 0);
  } else mark("keywords", false);

  // 10-second revision
  let quickRevision = (raw.quickRevision ?? []).filter(Boolean);
  if (quickRevision.length) mark("quickRevision", true);
  else if (mainPoints.length) {
    quickRevision = mainPoints.slice(0, 7).map(compress);
    mark("quickRevision", false, true);
  } else if (keywords.length) {
    quickRevision = keywords.slice(0, 7).map((k) => k.term);
    mark("quickRevision", false, true);
  } else mark("quickRevision", false);

  // Interview answers
  const ia = { ...(raw.interviewAnswers ?? {}) };
  const hasAnyIa = !!(ia.s15 || ia.s30 || ia.s60 || ia.deep);
  let iaDerived = false;
  const longest = ia.deep || ia.s60 || ia.s30 || ia.s15;
  if (!ia.s15 && longest) (ia.s15 = firstSentences(longest, 1)), (iaDerived = true);
  if (!ia.s30 && (ia.s60 || ia.deep)) (ia.s30 = firstSentences((ia.s60 || ia.deep)!, 3)), (iaDerived = true);
  if (!hasAnyIa && overview) {
    ia.s15 = firstSentences(overview, 1);
    ia.s30 = firstSentences(overview, 3);
    if (mainPoints.length) ia.s60 = `${firstSentences(overview, 2)} The key ideas are: ${mainPoints.slice(0, 6).map(compress).join("; ")}.`;
    iaDerived = true;
  }
  // If the author wrote any answer length, the section is theirs (shorter lengths are trimmed from it).
  prov.interviewAnswers = raw.provenance?.interviewAnswers ?? (hasAnyIa ? SRC : iaDerived ? "derived" : "missing");

  const flowcharts = (raw.flowcharts ?? []).map((f, i) => ({ ...f, id: f.id || `${id}:flow:${slugify(f.title || String(i))}` }));
  mark("flowcharts", flowcharts.length > 0);

  const examples = (raw.examples ?? []).map((e, i) => ({ ...e, id: e.id || `${id}:ex:${slugify(e.title || String(i))}` }));
  mark("examples", examples.length > 0);

  const traps = (raw.traps ?? []).filter(Boolean);
  mark("traps", traps.length > 0);

  // Questions
  let questions: Question[] = (raw.questions ?? []).map((q) => ({
    ...q,
    id: q.id || `${id}:q:${slugify(q.prompt).slice(0, 48)}`,
    type: q.type || "conceptual",
    provenance: q.provenance ?? SRC,
  }));
  const hadQuestions = questions.length > 0;
  if (ia.s30 || ia.s60) {
    const qid = `${id}:q:explain`;
    if (!questions.some((q) => q.id === qid || q.type === "conceptual"))
      questions = [
        {
          id: qid,
          type: "conceptual",
          prompt: `Explain ${raw.title.replace(/^topic\s*\d+\s*[—:–-]\s*/i, "")} as you would in an interview.`,
          answer: ia.s60 || ia.s30,
          keywords: keywords.slice(0, 8).map((k) => k.term),
          keyPoints: mainPoints.slice(0, 6).map(compress),
          difficulty: "Medium",
          provenance: "derived",
        },
        ...questions,
      ];
  }
  mark("questions", hadQuestions, questions.length > 0);

  const scenarios: Scenario[] = (raw.scenarios ?? []).map((s) => ({
    ...s,
    id: s.id || `${id}:sc:${slugify(s.title)}`,
    category: s.category || raw.category || inferCategory(raw.title),
    difficulty: s.difficulty || "Hard",
    xp: s.xp ?? XP_BY_DIFFICULTY[s.difficulty || "Hard"],
    provenance: s.provenance ?? SRC,
  }));
  mark("scenarios", scenarios.length > 0);

  // Flashcards — authored first, then derived from the user's own keywords/traps/questions.
  const flashcards: Flashcard[] = (raw.flashcards ?? []).map((f) => ({
    ...f,
    id: f.id || `${id}:fc:${slugify(f.front).slice(0, 48)}`,
    provenance: f.provenance ?? SRC,
  }));
  const hadCards = flashcards.length > 0;
  const seen = new Set(flashcards.map((f) => f.id));
  const push = (f: Flashcard) => !seen.has(f.id) && (seen.add(f.id), flashcards.push(f));
  keywords.filter((k) => k.definition).forEach((k) =>
    push({ id: `${id}:fc:kw:${slugify(k.term)}`, front: `${k.term}?`, back: k.definition!, provenance: "derived" }),
  );
  questions
    .filter((q) => q.answer && q.provenance !== "derived")
    .forEach((q) => push({ id: `${id}:fc:q:${slugify(q.id)}`, front: q.prompt, back: firstSentences(q.answer!, 3), provenance: "derived" }));
  traps.forEach((t, i) => push({ id: `${id}:fc:trap:${i}`, front: `Common trap #${i + 1} in ${raw.title}?`, back: t, provenance: "derived" }));
  mark("flashcards", hadCards, flashcards.length > 0);

  const hash = hashString(JSON.stringify(raw));

  return {
    id,
    title: raw.title.replace(/^topic\s*\d+\s*[—:–-]\s*/i, "").trim(),
    category: raw.category?.trim() || inferCategory(raw.title),
    categoryInferred: !raw.category?.trim(),
    origin: SRC,
    parent: raw.parent,
    tags: raw.tags ?? [],
    difficulty: raw.difficulty ?? "Medium",
    importance: Math.max(1, Math.min(5, raw.importance ?? 3)),
    interviewCritical: raw.interviewCritical ?? (raw.importance ?? 3) >= 5,
    overview,
    mainPoints,
    quickRevision,
    interviewAnswers: ia,
    keywords,
    flowcharts,
    examples,
    traps,
    questions,
    scenarios,
    flashcards,
    relatedTopics: raw.relatedTopics ?? [],
    estimatedMinutes: raw.estimatedMinutes ?? Math.max(10, Math.round(10 + (questions.length * 3 + keywords.length + mainPoints.length * 1.5) / 2)),
    provenance: prov,
    hash,
    order,
    extra: raw.extra,
  };
}

export function normalizeContent(raw: RawContent): Content {
  const used = new Set<string>();
  const topics = raw.topics.map((t, i) => normalizeTopic(t, i, used, raw.meta?.defaultProvenance ?? "source"));
  const cats = new Map<string, CategoryDef>();
  for (const c of [...DEFAULT_CATEGORIES, ...(raw.categories ?? [])]) cats.set(c.id, { ...cats.get(c.id), ...c });
  // Any category used by a topic but not declared is auto-registered — no code change needed.
  for (const t of topics) if (!cats.has(t.category)) cats.set(t.category, { id: t.category, label: t.category, domain: t.category.toUpperCase(), weight: 1 });
  return { meta: raw.meta, categories: [...cats.values()], topics };
}

/** Section completeness 0..1 — used in content-health UI. */
export function contentCompleteness(t: Topic) {
  const keys = Object.keys(t.provenance) as SectionKey[];
  return keys.filter((k) => t.provenance[k] !== "missing").length / keys.length;
}
