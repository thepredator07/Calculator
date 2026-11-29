import type { RawContent } from "@/types/content";
import { parseMarkdown, restructure } from "./markdown";
import { parseDocx } from "./docx";

export * from "./normalize";
export * from "./markdown";
export * from "./flow";
export * from "./diff";
export { parseDocx, htmlToMarkdown } from "./docx";

export interface ParseReport {
  content: RawContent;
  format: "json" | "markdown" | "docx";
  warnings: string[];
  detected: { label: string; count: number }[];
  /** Intermediate Markdown (DOCX / Markdown sources) — what the parser actually read. */
  markdown?: string;
}

function detect(c: RawContent) {
  const sum = (f: (t: RawContent["topics"][number]) => number) => c.topics.reduce((a, t) => a + f(t), 0);
  return [
    { label: "Topics detected", count: c.topics.length },
    { label: "Interview answers detected", count: sum((t) => Object.values(t.interviewAnswers ?? {}).filter(Boolean).length) },
    { label: "Keywords detected", count: sum((t) => t.keywords?.length ?? 0) },
    { label: "Questions detected", count: sum((t) => t.questions?.length ?? 0) },
    { label: "Production scenarios detected", count: sum((t) => t.scenarios?.length ?? 0) },
    { label: "Flowcharts detected", count: sum((t) => t.flowcharts?.length ?? 0) },
  ];
}

export function validateRaw(c: unknown): string[] {
  const errs: string[] = [];
  const x = c as RawContent;
  if (!x || typeof x !== "object") return ["Not an object"];
  if (!Array.isArray(x.topics)) errs.push("`topics` must be an array");
  else x.topics.forEach((t, i) => !t?.title && errs.push(`topics[${i}] is missing a title`));
  return errs;
}

/** Single entry point for all import formats. */
export async function parseAny(file: { name: string; data: ArrayBuffer | string }): Promise<ParseReport> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".docx")) {
    const { content, warnings, markdown } = await parseDocx(file.data as ArrayBuffer);
    return { content, format: "docx", warnings, detected: detect(content), markdown: restructure(markdown) };
  }
  const text = typeof file.data === "string" ? file.data : new TextDecoder().decode(file.data);
  if (name.endsWith(".json") || /^\s*\{/.test(text)) {
    const json = JSON.parse(text);
    const content: RawContent = Array.isArray(json) ? { meta: { version: "imported", updatedAt: new Date().toISOString().slice(0, 10) }, topics: json } : json;
    content.meta ??= { version: "imported", updatedAt: new Date().toISOString().slice(0, 10) };
    const errs = validateRaw(content);
    if (errs.length) throw new Error(errs.join("; "));
    return { content, format: "json", warnings: [], detected: detect(content) };
  }
  const content = parseMarkdown(text);
  return { markdown: restructure(text), content, format: "markdown", warnings: content.topics.length ? [] : ["No topics found — start each topic with a '# Title' heading."], detected: detect(content) };
}
export * from "./overrides";
