/**
 * CONTENT INGESTION CLI
 *
 *   npm run ingest                         # compile sources from content/ingest.config.json
 *   npm run ingest -- path/to/notes.docx   # use this file as your revision document instead
 *   npm run ingest -- --dry                # report only, don't write
 *
 * Parses DOCX / Markdown / JSON → applies topic-overrides.json → merges the starter pack →
 * diffs against the current JSON → bumps the version if anything changed → writes JSON.
 * Progress is never affected: it is stored in the browser keyed by stable ids.
 */
import fs from "node:fs";
import path from "node:path";
import { parseAny } from "../src/engine/content-parser/index";
import { normalizeContent, contentCompleteness } from "../src/engine/content-parser/normalize";
import { applyOverrides, combine } from "../src/engine/content-parser/overrides";
import { diffContent, bumpVersion } from "../src/engine/content-parser/diff";
import type { RawContent } from "../src/types/content";

const root = path.resolve(import.meta.dirname, "../content");
const cfg = JSON.parse(fs.readFileSync(path.join(root, "ingest.config.json"), "utf8"));
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const dump = args.includes("--dump"); // writes content/.parsed/<file>.md so you can see what the parser read
const fileArg = args.find((a) => !a.startsWith("--"));
const sources: string[] = fileArg ? [path.resolve(fileArg), ...cfg.sources.slice(1).map((s: string) => path.join(root, s))] : cfg.sources.map((s: string) => path.join(root, s));
const outPath = path.resolve(root, cfg.output);
const overrides = fs.existsSync(path.join(root, cfg.overrides)) ? JSON.parse(fs.readFileSync(path.join(root, cfg.overrides), "utf8")) : {};

const c = (code: number) => (s: string | number) => `\x1b[${code}m${s}\x1b[0m`;
const [green, yellow, red, cyan, dim, bold] = [32, 33, 31, 36, 2, 1].map(c);

const docs: RawContent[] = [];
for (const src of sources) {
  const buf = fs.readFileSync(src);
  const isText = /\.(md|markdown|json|txt)$/i.test(src);
  const report = await parseAny({ name: path.basename(src), data: isText ? buf.toString("utf8") : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) });
  console.log(bold(`\n▸ ${path.basename(src)}`) + dim(` (${report.format})`));
  report.detected.forEach((d) => console.log(`  ${d.count ? green("✓") : yellow("·")} ${d.label}: ${d.count}`));
  report.warnings.filter((w) => !/Unrecognised paragraph style/.test(w)).forEach((w) => console.log(yellow(`  ! ${w}`)));
  if (dump && report.markdown) {
    fs.mkdirSync(path.join(root, ".parsed"), { recursive: true });
    fs.writeFileSync(path.join(root, ".parsed", path.basename(src) + ".md"), report.markdown);
  }
  docs.push(applyOverrides(report.content, overrides));
}

const merged = combine(docs);
const prevRaw: RawContent | null = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, "utf8")) : null;
const next = normalizeContent(merged);
const prev = prevRaw ? normalizeContent(prevRaw) : null;
const diff = diffContent(prev, next);

const changed = diff.counts.new + diff.counts.updated + diff.counts.removed > 0;
merged.meta.version = prevRaw ? (changed ? bumpVersion(prevRaw.meta.version) : prevRaw.meta.version) : merged.meta.version === "imported" ? "v1.0" : merged.meta.version;
merged.meta.updatedAt = changed || !prevRaw ? new Date().toISOString().slice(0, 10) : prevRaw.meta.updatedAt;
merged.meta.changelog = changed
  ? [
      diff.counts.new && `New: ${diff.changes.filter((x) => x.kind === "new").map((x) => x.title).join(", ")}`,
      diff.counts.updated && `Updated: ${diff.changes.filter((x) => x.kind === "updated").map((x) => x.title).join(", ")}`,
      diff.counts.removed && `Removed: ${diff.changes.filter((x) => x.kind === "removed").map((x) => x.title).join(", ")}`,
    ].filter(Boolean).join(" · ")
  : prevRaw?.meta.changelog;

console.log(bold("\n▸ Knowledge base"));
for (const t of next.topics) {
  const pct = Math.round(contentCompleteness(t) * 100);
  const tag = t.origin === "ai-generated" ? yellow(" [AI]") : "";
  console.log(`  ${cyan(t.id.padEnd(42))} ${t.category.padEnd(15)} q:${String(t.questions.length).padStart(2)} kw:${String(t.keywords.length).padStart(2)} flow:${t.flowcharts.length} sc:${t.scenarios.length} cards:${String(t.flashcards.length).padStart(2)}  complete ${pct}%${tag}`);
}
console.log(bold("\n▸ Changes vs current"));
diff.changes.filter((x) => x.kind !== "unchanged").forEach((x) => console.log(`  ${x.kind === "new" ? green("+") : x.kind === "removed" ? red("-") : yellow("~")} ${x.title} ${dim(x.details.join("; "))}`));
if (!changed) console.log(dim("  No changes."));
const d = diff.delta;
console.log(`  ${d.topics >= 0 ? "+" : ""}${d.topics} topics, ${d.questions >= 0 ? "+" : ""}${d.questions} questions, ${d.scenarios >= 0 ? "+" : ""}${d.scenarios} scenarios, ${d.keywords >= 0 ? "+" : ""}${d.keywords} keywords`);

if (dry) console.log(yellow("\n--dry: nothing written."));
else {
  fs.writeFileSync(outPath, JSON.stringify(merged, null, 2) + "\n");
  console.log(green(`\n✓ Wrote ${path.relative(process.cwd(), outPath)} — ${merged.meta.version} (${merged.topics.length} topics)`));
}
