import type { Difficulty, Flowchart, Keyword, Question, QuestionType, RawContent, RawTopic, Scenario } from "@/types/content";
import { DIFFICULTIES } from "@/types/content";

/**
 * MARKDOWN → RawContent
 *
 * Two dialects are understood, and can be mixed:
 *
 * 1. AUTHORING FORMAT (see docs/CONTENT_FORMAT.md)
 *      # Topic 7 — Redis
 *      id: redis | category: Caching | difficulty: Hard | importance: 5
 *      ## Overview / ## Main Points / ## Interview Answer (### 15 sec …) / ## Keywords
 *      ## Flowchart: X / ## Questions (### [type, difficulty] Prompt) / ## Production Scenarios …
 *
 * 2. REVISION-SHEET STYLE (what Word revision documents naturally look like)
 *      "3+ YOE — Topic 1: HashMap Internals"   ← plain paragraph marks a topic
 *      # 1. How to Articulate HashMap           ← numbered H1s are SECTIONS of that topic
 *      # 11. 30-Second Interview Answer
 *      Q: …  /  A: …                            ← Q/A lines become practice questions
 *      key → hashCode() → bucket → equals()     ← arrow chains become flowcharts
 *      - situation → choice                     ← decision lists become decision flowcharts
 *    A topic appearing twice (e.g. a combined sheet) is MERGED, never dropped.
 *
 * Sections whose heading isn't a known kind are "concept sections": kept verbatim for
 * DEEP DIVE, and summarised (first sentence) into Main Points / Keywords marked `derived`.
 */

interface Block {
  heading: string;
  level: number;
  lines: string[];
  children: Block[];
}

const META_RE = /^([a-zA-Z][\w ]{1,24}):\s*(.+)$/;
const META_KEYS = new Set(["id", "category", "difficulty", "importance", "parent", "tags", "critical", "interview critical", "minutes", "estimated minutes", "type", "xp", "related"]);

export const slug = (s: string, n = 60) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, n).replace(/-+$/, "") || "item";

function parseMetaLine(line: string): Record<string, string> | null {
  const parts = line.replace(/^>\s*/, "").split(/\s*\|\s*/);
  const out: Record<string, string> = {};
  for (const p of parts) {
    const m = p.match(META_RE);
    if (!m || !META_KEYS.has(m[1].toLowerCase().trim())) return null;
    out[m[1].toLowerCase().trim()] = m[2].trim();
  }
  return Object.keys(out).length ? out : null;
}

const toDifficulty = (s?: string): Difficulty | undefined =>
  s ? DIFFICULTIES.find((d) => d.toLowerCase() === s.trim().toLowerCase()) ?? (/adv/i.test(s) ? "Advanced" : undefined) : undefined;

const QTYPE_ALIASES: Record<string, QuestionType> = {
  conceptual: "conceptual", concept: "conceptual",
  "deep-dive": "deep-dive", "deep dive": "deep-dive", deep: "deep-dive",
  coding: "coding", code: "coding",
  production: "production", prod: "production",
  "system-design": "system-design", "system design": "system-design", design: "system-design",
  debugging: "debugging", debug: "debugging",
  behavioral: "behavioral", behavioural: "behavioral", project: "behavioral",
};

/** Heuristic question type for untagged questions. */
export function inferType(prompt: string): QuestionType {
  const p = prompt.toLowerCase();
  if (/^tell me about|describe a time|your (project|experience)/.test(p)) return "behavioral";
  if (/\bdesign (a|an|the)\b|design an api|architecture for/.test(p)) return "system-design";
  if (/\b(implement|write (a|the) (code|program|method|class))\b/.test(p)) return "coding";
  if (/diagnose|debug|troubleshoot|investigate/.test(p)) return "debugging";
  if (/production|microservice|in prod|outage|latency|timeout|spring boot|fails|failure|incident/.test(p)) return "production";
  if (/^why\b|what happens (if|when)|how does .* (guarantee|work internally)|difference between/.test(p)) return "deep-dive";
  return "conceptual";
}

function splitBlocks(lines: string[], level: number): { pre: string[]; blocks: Block[] } {
  const pre: string[] = [];
  const blocks: Block[] = [];
  let cur: Block | null = null;
  let inFence = false;
  const re = new RegExp(`^#{${level}}\\s+(.+?)\\s*#*$`);
  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    const m = !inFence && line.match(re);
    if (m) {
      cur = { heading: m[1].trim(), level, lines: [], children: [] };
      blocks.push(cur);
    } else (cur ? cur.lines : pre).push(line);
  }
  for (const b of blocks) {
    if (level < 4) {
      const sub = splitBlocks(b.lines, level + 1);
      if (sub.blocks.length) {
        b.children = sub.blocks;
        b.lines = sub.pre;
      }
    }
  }
  return { pre, blocks };
}

const isBullet = (l: string) => /^\s*(?:[-*•+]|\d+[.)])\s+/.test(l);
const stripBullet = (l: string) => l.replace(/^\s*(?:[-*•+]|\d+[.)])\s+/, "").trim();
const unquote = (s: string) => s.trim().replace(/^["“'‘]+|["”'’]+$/g, "").trim();
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const firstSentence = (s: string) => (s.replace(/\s+/g, " ").match(/^.*?[.!?](\s|$)/)?.[0] ?? s).trim();

/** Lines outside code fences. */
function prose(lines: string[]): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const l of lines) {
    if (/^\s*```/.test(l)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) out.push(l);
  }
  return out;
}

function paragraphs(lines: string[]): string {
  return prose(lines).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Verbatim text including fences and tables (for DEEP DIVE notes). */
const verbatim = (lines: string[]) => lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();

function bullets(lines: string[]): string[] {
  const out: string[] = [];
  for (const l of prose(lines)) {
    if (/^\s*\|/.test(l)) continue; // tables are not list items
    if (isBullet(l)) out.push(stripBullet(l));
    else if (l.trim() && out.length && /^\s{2,}/.test(l)) out[out.length - 1] += " " + l.trim();
    else if (l.trim()) out.push(l.trim());
  }
  return out.filter(Boolean);
}

function fences(lines: string[]): { lang: string; code: string }[] {
  const out: { lang: string; code: string }[] = [];
  let cur: { lang: string; code: string[] } | null = null;
  for (const l of lines) {
    const m = l.match(/^\s*```\s*([\w+-]*)/);
    if (m) {
      if (cur) out.push({ lang: cur.lang, code: cur.code.join("\n") }), (cur = null);
      else cur = { lang: m[1] || "text", code: [] };
    } else if (cur) cur.code.push(l);
  }
  return out;
}

/** Pulls "Label: value" groups out of a block (value may continue with bullets). */
function labelled(lines: string[], labels: RegExp): { body: string[]; groups: Record<string, string[]> } {
  const body: string[] = [];
  const groups: Record<string, string[]> = {};
  let current: string | null = null;
  let inFence = false;
  for (const l of lines) {
    const fenceLine = /^\s*```/.test(l);
    if (fenceLine) inFence = !inFence;
    const m = !inFence && !fenceLine && l.match(/^\s*\**([A-Za-z][A-Za-z -]{1,30}?)\**\s*:\s*\**\s*(.*)$/);
    if (m && labels.test(m[1].trim())) {
      current = m[1].trim().toLowerCase();
      groups[current] = m[2].trim() ? [m[2].trim()] : [];
      continue;
    }
    if (current && (isBullet(l) || inFence || fenceLine || (l.trim() && groups[current].length === 0))) {
      groups[current].push(l);
      continue;
    }
    if (current && !l.trim()) continue;
    current = null;
    body.push(l);
  }
  return { body, groups };
}

const listish = (vals?: string[]) =>
  (vals ?? []).flatMap((v) => (isBullet(v) ? [stripBullet(v)] : v.split(/\s*[,;]\s*/))).map((s) => s.trim()).filter(Boolean);

/** "11. 30-Second Interview Answer" → "30-Second Interview Answer" */
const cleanHeading = (h: string) => h.replace(/^\s*(?:\d+(?:\.\d+)*[.)]?|[ivx]+\.)\s+/i, "").replace(/\*\*/g, "").trim();

type Kind = "overview" | "keywords" | "interview" | "quick" | "traps" | "flow" | "ladder" | "decision" | "questions" | "scenarios" | "examples" | "flashcards" | "related" | "main" | "other";

export function sectionKind(heading: string): Kind {
  const s = cleanHeading(heading).toLowerCase();
  if (/^(overview|what is it|summary|introduction|intro)\b|\boverview$|mental model/.test(s)) return "overview";
  if (/key ?words?|terminology|glossary|key terms/.test(s)) return "keywords";
  if (/trap|pitfall|mistake|gotcha|misconception|not to say|avoid/.test(s)) return "traps";
  if (/follow[- ]?up ladder|question ladder/.test(s)) return "ladder";
  if (/decision framework|when to use (which|what)|decision guide/.test(s)) return "decision";
  if (/interview (answer|explanation|articulation)|how to (say|articulate)|articulat|what to say|say it|strong .*answers?|\d+[- ]?sec(ond)?s? .*answer|elevator pitch/.test(s)) return "interview";
  if (/(10|ten)[- ]?sec|quick revision|cheat ?sheet|tl;?dr|things to remember|memory anchors|last[- ]minute/.test(s) && !/rapid revision/.test(s)) return "quick";
  if (/^flow ?chart|^flow\b|\bdiagram\b|^lifecycle|sequence diagram/.test(s)) return "flow";
  if (/production (scenario|question|incident)s?|real[- ]world|scenarios?$|incident|boss fight/.test(s)) return "scenarios";
  if (/question|practice|q ?& ?a/.test(s)) return "questions";
  if (/^(code )?examples?$|^code\b/.test(s)) return "examples";
  if (/flash ?cards?/.test(s)) return "flashcards";
  if (/^related/.test(s)) return "related";
  if (/main (points|ideas)|key (points|ideas|concepts)|core concepts|^concepts$/.test(s)) return "main";
  return "other";
}

// ── Interview answers ────────────────────────────────────────────────────────

type IA = NonNullable<RawTopic["interviewAnswers"]>;
interface IaCandidate {
  slot?: keyof IA;
  text: string;
}

function slotFromLabel(h: string): keyof IA | undefined {
  const m = h.match(/(\d+)\s*[- ]?\s*(s|sec|second|min)/i);
  if (m) {
    const n = Number(m[1]) * (/min/i.test(m[2]) ? 60 : 1);
    return n <= 20 ? "s15" : n <= 35 ? "s30" : n <= 90 ? "s60" : "deep";
  }
  if (/deep|long|detailed|full/i.test(h)) return "deep";
  return undefined;
}

function assignIa(cands: IaCandidate[]): IA {
  const ia: IA = {};
  for (const c of cands) if (c.slot && c.text && !ia[c.slot]) ia[c.slot] = c.text;
  for (const c of cands) {
    if (c.slot || !c.text) continue;
    // Speaking pace ≈ 150 wpm: ≤50 words ≈ 15–20 s, ≤100 ≈ 30–40 s, longer ≈ 60 s+.
    const n = words(c.text);
    const order: (keyof IA)[] = n <= 50 ? ["s15", "s30", "s60", "deep"] : n <= 100 ? ["s30", "s60", "s15", "deep"] : ["s60", "deep", "s30"];
    const free = order.find((k) => !ia[k]);
    if (free) ia[free] = c.text;
  }
  return ia;
}

/** The quoted part of "A strong opening is: “…”" — or the whole prose. */
function answerText(lines: string[]): string {
  const text = prose(lines).filter((l) => !isBullet(l) && !/^\s*\|/.test(l)).join(" ").replace(/\s+/g, " ").trim();
  const quoted = text.match(/["“]([^"”]{40,})["”]/);
  return unquote(quoted && quoted[1].length > text.length * 0.5 ? quoted[1] : text);
}

// ── Questions ────────────────────────────────────────────────────────────────

const qid = (topicId: string, prompt: string, explicit?: string) => `${topicId}:q:${explicit ?? slug(prompt.replace(/^(q\d*[:.)]|question\s*\d*[:.)])\s*/i, ""), 64)}`;

function parseQuestionBlock(c: Block, topicId: string): Question {
  let heading = cleanHeading(c.heading).replace(/^(q\d*[:.)]|question\s*\d*[:.)])\s*/i, "");
  let type: QuestionType | undefined;
  let difficulty: Difficulty | undefined;
  let id: string | undefined;
  const tag = heading.match(/^\[([^\]]+)\]\s*/);
  if (tag) {
    for (const p of tag[1].split(/[,|/]/).map((x) => x.trim())) {
      if (QTYPE_ALIASES[p.toLowerCase()]) type = QTYPE_ALIASES[p.toLowerCase()];
      else if (toDifficulty(p)) difficulty = toDifficulty(p);
      else if (/^id=/.test(p)) id = p.slice(3);
    }
    heading = heading.slice(tag[0].length);
  }
  const lines = [...c.lines];
  const firstLine = lines.find((l) => l.trim());
  const meta = firstLine ? parseMetaLine(firstLine.trim()) : null;
  if (meta) {
    lines.splice(lines.indexOf(firstLine!), 1);
    type = (meta.type && QTYPE_ALIASES[meta.type.toLowerCase()]) || type;
    difficulty = toDifficulty(meta.difficulty) ?? difficulty;
    id = meta.id ?? id;
  }
  const { body, groups } = labelled(lines, /^(answer|a|strong answer|model answer|key ?points|keywords|follow[- ]?ups?|tags)$/i);
  const answer = [paragraphs(body), (groups["answer"] ?? groups["a"] ?? groups["strong answer"] ?? groups["model answer"] ?? []).join("\n")].filter(Boolean).join("\n\n");
  return {
    id: qid(topicId, heading, id),
    type: type ?? inferType(heading),
    prompt: heading,
    answer: answer ? unquote(answer) : undefined,
    keyPoints: (groups["key points"] ?? groups["keypoints"])?.map(stripBullet).filter(Boolean),
    keywords: listish(groups["keywords"]),
    followUps: (groups["follow-ups"] ?? groups["follow-up"] ?? groups["followups"] ?? groups["follow ups"])?.map(stripBullet).filter(Boolean),
    difficulty,
  };
}

/** "Q: …" / "A: …" lines, "- Q: … A: …" one-liners, or plain bullet prompts ("Q1. Explain …"). */
function parseQaLines(lines: string[], topicId: string): Question[] {
  const out: Question[] = [];
  let cur: Question | null = null;
  const push = () => cur && cur.prompt && out.push(cur);
  for (const raw of prose(lines)) {
    const l = isBullet(raw) ? stripBullet(raw) : raw.trim();
    if (!l) continue;
    const one = l.match(/^Q\d*[:.)]\s*(.+?)\s+A\d*[:.)]\s*(.+)$/);
    const q = l.match(/^Q\d*[:.)]\s*(.+)$/i);
    const a = l.match(/^A\d*[:.)]\s*(.+)$/i);
    if (one) {
      push();
      cur = { id: qid(topicId, one[1]), type: inferType(one[1]), prompt: one[1].trim(), answer: unquote(one[2]) };
    } else if (q) {
      push();
      cur = { id: qid(topicId, q[1]), type: inferType(q[1]), prompt: q[1].trim() };
    } else if (a && cur) {
      cur.answer = unquote([cur.answer, a[1]].filter(Boolean).join(" "));
    } else if (cur?.answer) {
      cur.answer += " " + unquote(l);
    } else if (isBullet(raw) || /\?\s*$/.test(l) || /^(explain|describe|design|what|why|how|when|implement)\b/i.test(l)) {
      push();
      // "Explain X. Cover ownership, what is stored…" → prompt + hints as key points
      const [prompt, ...hints] = l.split(/(?<=[.?])\s+(?=Cover|Include|Mention)\b/);
      const keyPoints = hints.length ? hints.join(" ").replace(/^(Cover|Include|Mention)\s*/i, "").replace(/\.$/, "").split(/\s*,\s*|\s+and\s+/).filter(Boolean) : undefined;
      cur = { id: qid(topicId, prompt), type: inferType(prompt), prompt: prompt.trim(), keyPoints };
      push();
      cur = null;
    } else if (cur) {
      cur.prompt += " " + l;
    }
  }
  push();
  return out;
}

// ── Scenarios ────────────────────────────────────────────────────────────────

function parseScenario(c: Block, topicId: string, category?: string): Scenario {
  const lines = [...c.lines];
  const firstIdx = lines.findIndex((l) => l.trim());
  const meta = firstIdx >= 0 ? parseMetaLine(lines[firstIdx].trim()) : null;
  if (meta) lines.splice(firstIdx, 1);
  const { body, groups } = labelled(lines, /^(question|prompt|ask|thought process|expected thought process|investigation|steps|flow|solution flow|architecture|solution|concepts|answer)$/i);
  const flowLines = groups["flow"] ?? groups["solution flow"] ?? groups["architecture"];
  let solutionFlow: Flowchart | undefined;
  const title = cleanHeading(c.heading).replace(/^(scenario|boss fight|production)\s*#?\d*\s*[:—–-]\s*/i, "");
  const id = meta?.id ? `${topicId}:sc:${meta.id}` : `${topicId}:sc:${slug(title, 50)}`;
  if (flowLines?.length) {
    const mer = fences(flowLines).find((f) => f.lang === "mermaid");
    solutionFlow = mer
      ? { id: `${id}:flow`, title: "Solution flow", mermaid: mer.code }
      : { id: `${id}:flow`, title: "Solution flow", steps: flowLines.map(stripBullet).filter((s) => s && s !== "↓") };
  }
  return {
    id,
    title,
    category: meta?.category ?? category,
    difficulty: toDifficulty(meta?.difficulty),
    xp: meta?.xp ? Number(meta.xp) : undefined,
    situation: paragraphs(body),
    prompt: (groups["question"] ?? groups["prompt"] ?? groups["ask"])?.join(" ").trim(),
    thoughtProcess: (groups["thought process"] ?? groups["expected thought process"] ?? groups["investigation"] ?? groups["steps"])?.map(stripBullet).filter(Boolean),
    solution: (groups["solution"] ?? groups["answer"])?.join("\n").trim(),
    solutionFlow,
    concepts: listish(groups["concepts"]),
  };
}

// ── Flows derived from prose ─────────────────────────────────────────────────

const ARROW = /\s*(?:→|->|⇒)\s*/;

/** Split "A → B (x → y) → C. Trailing sentence." on top-level arrows only; trailing prose is returned separately. */
export function splitChain(line: string): { parts: string[]; rest: string } {
  const sentenceEnd = (() => {
    let depth = 0;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === "(" || ch === "[") depth++;
      else if (ch === ")" || ch === "]") depth--;
      else if (ch === "." && depth === 0 && /\s/.test(line[i + 1] ?? "") && /[A-Z]/.test(line[i + 2] ?? "")) return i;
    }
    return -1;
  })();
  const chain = sentenceEnd >= 0 ? line.slice(0, sentenceEnd) : line;
  const rest = sentenceEnd >= 0 ? line.slice(sentenceEnd + 1).trim() : "";
  const parts: string[] = [];
  let depth = 0, cur = "";
  for (let i = 0; i < chain.length; i++) {
    const ch = chain[i];
    if (ch === "(" || ch === "[") depth++;
    if (ch === ")" || ch === "]") depth--;
    const arrow = chain.slice(i).match(/^\s*(?:→|->|⇒)\s*/);
    if (depth === 0 && arrow) {
      parts.push(cur.trim());
      cur = "";
      i += arrow[0].length - 1;
      continue;
    }
    cur += ch;
  }
  parts.push(cur.trim());
  return { parts: parts.map((p) => p.replace(/\.$/, "")).filter(Boolean), rest };
}
/** "Lookup: hash → bucket" — a labelled bullet, not a standalone flow. */
const LABELLED = /^[A-Z][\w /-]{1,24}:\s/;
const FLOW_LABEL = /^(flow|memory phrase|conceptually|mental model|sequence)\s*:\s*/i;

/** Lines like "key → hashCode() → bucket → Node" (≥ 3 nodes) become flowcharts. */
function chainFlows(lines: string[], title: string, topicId: string): Flowchart[] {
  const out: Flowchart[] = [];
  prose(lines).forEach((raw) => {
    const line = isBullet(raw) ? stripBullet(raw) : raw.trim();
    if (LABELLED.test(line) && !FLOW_LABEL.test(line)) return;
    const { parts } = splitChain(line.replace(FLOW_LABEL, ""));
    if (parts.length >= 3 && parts.every((p) => p.length <= 70)) {
      out.push({ id: `${topicId}:flow:${slug(title, 40)}${out.length ? "-" + out.length : ""}`, title, steps: parts, description: "Generated from an arrow chain in your notes." });
    }
  });
  return out;
}

/** A list of "situation → choice" bullets becomes one decision diagram. */
function decisionFlow(lines: string[], title: string, topicId: string): Flowchart | null {
  const pairs = bullets(lines)
    .map((b) => b.split(ARROW))
    .filter((p) => p.length === 2)
    .map(([a, b]) => [a.trim(), b.trim().replace(/\.$/, "")]);
  if (pairs.length < 2) return null;
  const esc = (s: string) => s.replace(/"/g, "'");
  const mermaid = ["flowchart LR", `  q{"${esc(title)}"}`, ...pairs.flatMap(([a, b], i) => [`  a${i}["${esc(a)}"]`, `  b${i}(["${esc(b)}"])`, `  q --> a${i} --> b${i}`])].join("\n");
  return { id: `${topicId}:flow:${slug(title, 40)}`, title, mermaid, description: "Decision framework from your notes." };
}

// ── Topic ────────────────────────────────────────────────────────────────────

export function parseTopicBlock(b: Block): RawTopic {
  const t: RawTopic = { title: b.heading.replace(/^topic\s*\d+\s*[—:–.-]\s*/i, "").replace(/\s+revision sheet$/i, "").trim() };
  const overviewLines: string[] = [];
  for (const l of b.lines) {
    const meta = l.trim() ? parseMetaLine(l.trim()) : null;
    if (meta) {
      if (meta.id) t.id = meta.id;
      if (meta.category) t.category = meta.category;
      if (meta.difficulty) t.difficulty = toDifficulty(meta.difficulty);
      if (meta.importance) t.importance = Number(meta.importance.replace(/[^\d]/g, "")) || (meta.importance.match(/🔥/g)?.length ?? 3);
      if (meta.parent) t.parent = meta.parent;
      if (meta.tags) t.tags = meta.tags.split(/\s*,\s*/);
      if (meta.related) t.relatedTopics = meta.related.split(/\s*,\s*/);
      if (meta.critical || meta["interview critical"]) t.interviewCritical = /^(y|yes|true|1)/i.test(meta.critical ?? meta["interview critical"]);
      if (meta.minutes || meta["estimated minutes"]) t.estimatedMinutes = Number(meta.minutes ?? meta["estimated minutes"]);
    } else if (/^[^.]{2,40}(\s+•\s+[^.]{2,40}){2,}$/.test(l.trim())) {
      // "Heap • Stack • Garbage Collection • …" subtitle → tags
      t.tags = [...(t.tags ?? []), ...l.split("•").map((x) => x.trim()).filter((x) => x && !/revision sheet|yoe/i.test(x))];
    } else overviewLines.push(l);
  }
  const intro = paragraphs(overviewLines);
  if (intro) t.overview = intro;

  const id = t.id ?? slug(t.title);
  const notes: Record<string, string> = {};
  const concepts: { heading: string; text: string }[] = [];
  const ia: IaCandidate[] = [];
  const prov: NonNullable<RawTopic["provenance"]> = {};

  for (const s of b.children) {
    const heading = cleanHeading(s.heading);
    const kind = sectionKind(s.heading);
    const allLines = [...s.lines, ...s.children.flatMap((c) => [`### ${c.heading}`, ...c.lines])];

    // Arrow chains anywhere (except the follow-up ladder / decision lists) become flowcharts.
    if (kind !== "ladder" && kind !== "decision" && kind !== "flow" && kind !== "scenarios")
      t.flowcharts = [...(t.flowcharts ?? []), ...chainFlows(allLines, heading, id)];

    switch (kind) {
      case "overview":
        t.overview = [t.overview, paragraphs(allLines)].filter(Boolean).join("\n\n");
        break;
      case "main":
        t.mainPoints = [...(t.mainPoints ?? []), ...bullets(s.lines), ...s.children.map((c) => (paragraphs(c.lines) ? `${c.heading} — ${paragraphs(c.lines).replace(/\n+/g, " ")}` : c.heading))];
        break;
      case "quick":
      {
        const items = bullets(allLines.filter((l) => l.trim() !== "+"));
        // A section that is ONE arrow chain ("JVM → ClassLoader → …") is split into steps;
        // individual bullets that merely contain arrows are kept whole.
        const expanded = items.length === 1 && splitChain(items[0]).parts.length >= 3 ? (({ parts, rest }) => [...parts, ...(rest ? [rest] : [])])(splitChain(items[0])) : items;
        t.quickRevision = [...(t.quickRevision ?? []), ...expanded.map((x) => x.replace(/^\+\s*/, "").replace(/\.$/, "").trim())].filter(Boolean);
      }
        break;
      case "interview": {
        const isLengthSplit = s.children.length > 0 && s.children.every((c) => slotFromLabel(c.heading));
        if (s.children.length && !isLengthSplit) {
          // "Strong Interview Answers" → ExecutorService / CompletableFuture / … sub-answers = questions
          t.questions = [
            ...(t.questions ?? []),
            ...s.children.map((c) => ({ id: qid(id, `Explain ${c.heading}`), type: "conceptual" as const, prompt: `Explain ${cleanHeading(c.heading)} in an interview.`, answer: answerText(c.lines) })),
          ];
          if (prose(s.lines).join("").trim()) ia.push({ slot: slotFromLabel(heading), text: answerText(s.lines) });
        } else if (isLengthSplit) {
          for (const c of s.children) ia.push({ slot: slotFromLabel(c.heading), text: answerText(c.lines) });
        } else {
          const { body, groups } = labelled(s.lines, /^(15|30|45|60)\s*-?\s*(s|sec|second)s?|deep( answer)?|1 ?min/i);
          for (const [k, v] of Object.entries(groups)) ia.push({ slot: slotFromLabel(k), text: unquote(v.join(" ")) });
          const text = answerText(body);
          if (text) ia.push({ slot: slotFromLabel(heading), text });
          const extra = bullets(body.filter(isBullet));
          if (extra.length) t.mainPoints = [...(t.mainPoints ?? []), ...extra];
        }
        break;
      }
      case "keywords":
        t.keywords = [
          ...(t.keywords ?? []),
          ...[...bullets(s.lines), ...s.children.map((c) => `${c.heading}: ${paragraphs(c.lines)}`)].flatMap((k) => (/[:—–]/.test(k) || !/,/.test(k) ? [k] : k.split(/\s*,\s*/))),
        ];
        break;
      case "flow": {
        const mer = fences(allLines).find((f) => f.lang === "mermaid");
        const steps = bullets(allLines).filter((l) => l !== "↓" && l !== "|");
        if (mer || steps.length)
          t.flowcharts = [...(t.flowcharts ?? []), { id: `${id}:flow:${slug(heading, 40)}`, title: heading.replace(/^(flow ?chart|flow|diagram)\s*[:—–-]?\s*/i, "") || "Flow", ...(mer ? { mermaid: mer.code } : { steps }) }];
        break;
      }
      case "ladder": {
        const steps = splitChain(prose(allLines).join(" ")).parts;
        t.flowcharts = [...(t.flowcharts ?? []), { id: `${id}:flow:${slug(heading, 40)}`, title: heading, steps, description: "The order interviewers usually escalate. Can you answer each step?" }];
        t.questions = [...(t.questions ?? []), ...steps.map((p) => ({ id: qid(id, p), type: inferType(p), prompt: /\?$/.test(p) ? p : p + "?", tags: ["follow-up ladder"] }))];
        break;
      }
      case "decision": {
        const f = decisionFlow(allLines, heading, id);
        if (f) t.flowcharts = [...(t.flowcharts ?? []), f];
        notes[heading] = verbatim(allLines);
        break;
      }
      case "examples": {
        const items = s.children.length ? s.children : [s];
        t.examples = [
          ...(t.examples ?? []),
          ...items.map((c) => {
            const f = fences(c.lines)[0];
            return { id: `${id}:ex:${slug(c === s ? heading : c.heading, 40)}`, title: c === s ? heading : c.heading, language: f?.lang, code: f?.code, explanation: paragraphs(c.lines) || undefined };
          }),
        ];
        break;
      }
      case "traps":
        t.traps = [...(t.traps ?? []), ...bullets(s.lines), ...s.children.map((c) => `${c.heading}${paragraphs(c.lines) ? " — " + paragraphs(c.lines) : ""}`)];
        break;
      case "questions":
        t.questions = [...(t.questions ?? []), ...(s.children.length ? s.children.map((c) => parseQuestionBlock(c, id)) : []), ...parseQaLines(s.lines, id)];
        break;
      case "scenarios":
        t.scenarios = [...(t.scenarios ?? []), ...s.children.map((c) => parseScenario(c, id, t.category))];
        break;
      case "flashcards":
        t.flashcards = [
          ...(t.flashcards ?? []),
          ...bullets(allLines)
            .map((l) => l.split(/\s*(?:::|=>)\s*/))
            .filter((p) => p.length >= 2)
            .map(([front, ...back]) => ({ id: `${id}:fc:${slug(front, 48)}`, front, back: back.join(" — ") })),
        ];
        break;
      case "related":
        t.relatedTopics = bullets(allLines).flatMap((x) => x.split(/\s*,\s*/));
        break;
      default: {
        notes[heading] = verbatim(allLines);
        const text = paragraphs(allLines.filter((l) => !/^\s*\|/.test(l) && !/^#/.test(l)));
        // Meta sections (status logs, cross-topic recaps) are kept as notes but not summarised.
        if (!/revision|anchors|status|summary|recap|contents/i.test(heading)) concepts.push({ heading, text });
        // "Interview phrase: “…”" lines are ready-made mini answers → flashcards
        for (const m of text.matchAll(/interview phras(?:e|ing)\s*:\s*["“]?([^"”\n]{20,})["”]?/gi))
          t.flashcards = [...(t.flashcards ?? []), { id: `${id}:fc:phrase-${slug(heading, 40)}`, front: `How do you phrase "${heading}" in an interview?`, back: unquote(m[1]) }];
      }
    }
  }

  t.interviewAnswers = assignIa([...(t.interviewAnswers ? Object.entries(t.interviewAnswers).map(([k, v]) => ({ slot: k as keyof IA, text: v! })) : []), ...ia]);
  if (!Object.values(t.interviewAnswers).some(Boolean)) delete t.interviewAnswers;

  // Concept sections → Main Points / Keywords / Overview (derived from YOUR text, badged as such).
  if (concepts.length) {
    const summarise = (c: (typeof concepts)[number]) => {
      const fs = firstSentence(bullets(c.text.split("\n"))[0] ?? c.text);
      return fs ? `${c.heading} — ${fs}` : c.heading;
    };
    if (!t.mainPoints?.length) {
      t.mainPoints = concepts.map(summarise);
      prov.mainPoints = "derived";
    }
    if (!t.keywords?.length) {
      t.keywords = concepts
        .filter((c) => words(c.heading) <= 6)
        .map((c) => ({ term: c.heading.replace(/^why\s+/i, "").replace(/\?$/, ""), definition: firstSentence(bullets(c.text.split("\n"))[0] ?? c.text) || undefined }) as Keyword);
      prov.keywords = "derived";
    }
    if (!t.overview) {
      t.overview = firstSentence(concepts[0].text) + (concepts[0].text.length > 200 ? "" : "");
      prov.overview = "derived";
    }
  }
  if (Object.keys(notes).length) t.extra = { sections: notes };
  if (Object.keys(prov).length) t.provenance = prov;
  return t;
}

// ── Document restructuring (revision-sheet dialect) ──────────────────────────

const TOPIC_MARKER = /^(?:#{1,2}\s+)?(?:\*\*)?(?:[^#\n]{0,40}?[—–-]\s*)?topic\s+(\d+)\s*[:—–.-]\s*(.+?)(?:\*\*)?\s*$/i;

/**
 * If the document marks topics with "Topic N — Title" lines, those become H1 topics and all
 * other headings are demoted one level (numbered "# 3. Bucket Index" → "## 3. Bucket Index").
 * A marker that is itself an H1 (combined sheets) keeps its H2 sections as-is.
 */
export function restructure(md: string): string {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const isMarker = (l: string) => {
    if (isBullet(l) || /^#{3,}/.test(l)) return null;
    const m = l.match(TOPIC_MARKER);
    return m && !/^topics\b/i.test(m[2]) ? m : null;
  };
  if (!lines.some(isMarker)) return md;
  const titles = new Set(lines.map(isMarker).filter(Boolean).map((m) => m![2].replace(/\s+revision sheet$/i, "").trim().toLowerCase()));
  const isSheetBanner = (l: string) => {
    const x = l.trim().replace(/\*\*/g, "");
    if (/^(java \+ ai|java and ai)[^.]*interview prep(aration)?$/i.test(x)) return true;
    if (/^revision sheet\b/i.test(x)) return true;
    const items = x.split(/\s+•\s+/);
    return items.length >= 2 && items.filter((i) => titles.has(i.toLowerCase())).length >= 2;
  };
  const out: string[] = [];
  let markerWasH1 = false;
  let seenMarker = false;
  let inFence = false;
  for (const l of lines) {
    if (/^\s*```/.test(l)) inFence = !inFence;
    if (inFence) {
      out.push(l);
      continue;
    }
    const m = isMarker(l);
    if (m) {
      seenMarker = true;
      markerWasH1 = /^#\s/.test(l);
      out.push(`# Topic ${m[1]} — ${m[2].replace(/\s+revision sheet$/i, "").trim()}`);
      continue;
    }
    if (!seenMarker) {
      out.push(l.replace(/^#/, "##")); // preamble (contents etc.) stays out of topics
      continue;
    }
    const h = l.match(/^(#{1,5})\s+(.*)$/);
    if (isSheetBanner(h ? h[2] : l)) continue; // repeated sheet headers between merged documents
    if (h) out.push(markerWasH1 && h[1].length >= 2 ? l : `#${h[1]} ${h[2]}`);
    else out.push(l);
  }
  return out.join("\n");
}

/** Merge answers; a colliding answer moves to the next longer free slot rather than being lost. */
function mergeIa(a: IA = {}, b: IA = {}): IA {
  const out: IA = { ...a };
  const slots: (keyof IA)[] = ["s15", "s30", "s60", "deep"];
  for (const k of slots) {
    const text = b[k];
    if (!text || Object.values(out).includes(text)) continue;
    const free = slots.slice(slots.indexOf(k)).find((x) => !out[x]) ?? slots.find((x) => !out[x]);
    if (free) out[free] = text;
  }
  return out;
}

/** Merge topics that appear more than once (same id/title) — nothing is dropped. */
export function mergeTopics(topics: RawTopic[]): RawTopic[] {
  const byKey = new Map<string, RawTopic>();
  const order: string[] = [];
  const uniq = <T,>(arr: T[], key: (x: T) => string) => {
    const seen = new Map<string, T>();
    for (const x of arr) {
      const k = key(x);
      const prev = seen.get(k) as (T & { answer?: string }) | undefined;
      if (!prev) seen.set(k, x);
      else if ((x as { answer?: string }).answer && (!prev.answer || prev.answer.length < ((x as { answer?: string }).answer?.length ?? 0))) seen.set(k, { ...prev, ...x });
    }
    return [...seen.values()];
  };
  for (const t of topics) {
    const key = t.id ?? slug(t.title);
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, { ...t });
      order.push(key);
      continue;
    }
    const kwKey = (k: Keyword | string) => (typeof k === "string" ? k : k.term).toLowerCase().split(":")[0].trim();
    byKey.set(key, {
      ...prev,
      ...Object.fromEntries(Object.entries(t).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length))),
      overview: [prev.overview, t.overview].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join("\n\n") || undefined,
      mainPoints: [...new Set([...(prev.mainPoints ?? []), ...(t.mainPoints ?? [])])],
      quickRevision: [...new Set([...(prev.quickRevision ?? []), ...(t.quickRevision ?? [])])],
      traps: [...new Set([...(prev.traps ?? []), ...(t.traps ?? [])])],
      tags: [...new Set([...(prev.tags ?? []), ...(t.tags ?? [])])],
      keywords: uniq([...(prev.keywords ?? []), ...(t.keywords ?? [])], kwKey),
      questions: uniq([...(prev.questions ?? []), ...(t.questions ?? [])], (q) => q.id ?? q.prompt),
      flowcharts: uniq([...(prev.flowcharts ?? []), ...(t.flowcharts ?? [])], (f) => f.id),
      scenarios: uniq([...(prev.scenarios ?? []), ...(t.scenarios ?? [])], (s) => s.id ?? s.title),
      flashcards: uniq([...(prev.flashcards ?? []), ...(t.flashcards ?? [])], (f) => f.id ?? f.front),
      examples: uniq([...(prev.examples ?? []), ...(t.examples ?? [])], (e) => e.id ?? e.title),
      interviewAnswers: mergeIa(prev.interviewAnswers, t.interviewAnswers),
      // A section is only "derived" if it's derived in every copy.
      provenance: Object.fromEntries(
        Object.entries({ ...prev.provenance, ...t.provenance }).filter(([k]) => prev.provenance?.[k as keyof typeof prev.provenance] && t.provenance?.[k as keyof typeof t.provenance]),
      ),
      extra: { sections: { ...(prev.extra?.sections as object), ...Object.fromEntries(Object.entries((t.extra?.sections as Record<string, string>) ?? {}).map(([k, v]) => [(prev.extra?.sections as Record<string, string>)?.[k] ? `${k} (2)` : k, v])) } },
    });
  }
  return order.map((k) => byKey.get(k)!);
}

export function parseMarkdown(md: string, metaOverride?: Partial<RawContent["meta"]>): RawContent {
  const text = restructure(md);
  const lines = text.split("\n").map((l) => (/^\s*\**\s*topic\s*\d+\s*[—:–.-]\s*\S/i.test(l) && !/^#/.test(l) && !isBullet(l) ? "# " + l.replace(/\*\*/g, "").trim() : l));
  const { pre, blocks } = splitBlocks(lines, 1);
  const docMeta: Record<string, string> = {};
  for (const l of pre) {
    const m = l.match(/^\s*(version|updated|title|owner|provenance)\s*:\s*(.+)$/i);
    if (m) docMeta[m[1].toLowerCase()] = m[2].trim();
  }
  return {
    meta: {
      version: docMeta.version ?? metaOverride?.version ?? "imported",
      updatedAt: docMeta.updated ?? metaOverride?.updatedAt ?? new Date().toISOString().slice(0, 10),
      title: docMeta.title ?? metaOverride?.title,
      owner: docMeta.owner ?? metaOverride?.owner,
      defaultProvenance: (docMeta.provenance as RawContent["meta"]["defaultProvenance"]) ?? metaOverride?.defaultProvenance,
    },
    topics: mergeTopics(blocks.map(parseTopicBlock)),
  };
}
