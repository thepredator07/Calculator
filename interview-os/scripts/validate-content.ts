/** Sanity checks for src/content/revision-master.json — run in CI or before committing content. */
import fs from "node:fs";
import path from "node:path";
import { validateRaw } from "../src/engine/content-parser/index";
import { normalizeContent } from "../src/engine/content-parser/normalize";

const file = path.resolve(import.meta.dirname, "../src/content/revision-master.json");
const raw = JSON.parse(fs.readFileSync(file, "utf8"));
const errs = validateRaw(raw);
const c = normalizeContent(raw);
const ids = new Map<string, number>();
for (const t of c.topics) for (const x of [...t.questions, ...t.scenarios, ...t.flashcards]) ids.set(x.id, (ids.get(x.id) ?? 0) + 1);
for (const [id, n] of ids) if (n > 1) errs.push(`Duplicate id (progress would collide): ${id}`);
const topicIds = new Set(c.topics.map((t) => t.id));
for (const t of c.topics) {
  if (t.parent && !topicIds.has(t.parent)) errs.push(`${t.id}: parent "${t.parent}" not found`);
  t.relatedTopics.filter((r) => !topicIds.has(r)).forEach((r) => console.warn(`warn: ${t.id}: related "${r}" not found`));
}
if (errs.length) {
  errs.forEach((e) => console.error("✗ " + e));
  process.exit(1);
}
console.log(`✓ ${c.topics.length} topics valid (${c.meta.version})`);
