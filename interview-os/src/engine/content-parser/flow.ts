import type { Flowchart } from "@/types/content";

/**
 * Converts the simple "steps" notation into Mermaid, so authors never have to write Mermaid.
 *
 *   "put(key,value)"
 *   "hashCode()"
 *   "Empty? -> YES: Insert | NO: Compare equals()"
 *   "Collision handling"
 *
 * A branch step `Cond? -> A: x | B: y` creates a diamond; the next step continues from the
 * LAST branch target (the conventional "main path"). Branch targets can name an existing step
 * with `@label` to loop back.
 */
const esc = (s: string) => s.replace(/"/g, "'").replace(/[<>]/g, (c) => (c === "<" ? "‹" : "›"));

export function stepsToMermaid(steps: string[], direction: "TD" | "LR" = "TD"): string {
  const lines: string[] = [`flowchart ${direction}`];
  let n = 0;
  const id = () => `n${n++}`;
  const labels = new Map<string, string>();
  let prev: string[] = [];

  for (const raw of steps) {
    const step = raw.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, "").replace(/^↓\s*/, "");
    if (!step || step === "↓") continue;
    const branch = step.match(/^(.+?\?)\s*(?:->|→)\s*(.+)$/);
    if (branch) {
      const d = id();
      lines.push(`  ${d}{"${esc(branch[1])}"}`);
      prev.forEach((p) => lines.push(`  ${p} --> ${d}`));
      const outs: string[] = [];
      for (const part of branch[2].split("|")) {
        const m = part.trim().match(/^([^:]+):\s*(.+)$/);
        const edge = m ? m[1].trim() : "";
        const target = (m ? m[2] : part).trim();
        if (target.startsWith("@") && labels.has(target.slice(1))) {
          lines.push(`  ${d} -->|${esc(edge)}| ${labels.get(target.slice(1))}`);
          continue;
        }
        const t = id();
        lines.push(`  ${t}["${esc(target)}"]`);
        lines.push(edge ? `  ${d} -->|${esc(edge)}| ${t}` : `  ${d} --> ${t}`);
        labels.set(target, t);
        outs.push(t);
      }
      prev = outs.length ? [outs[outs.length - 1]] : [d];
    } else {
      const s = id();
      const shape = /^(start|end|done)$/i.test(step) ? `(["${esc(step)}"])` : `["${esc(step)}"]`;
      lines.push(`  ${s}${shape}`);
      prev.forEach((p) => lines.push(`  ${p} --> ${s}`));
      labels.set(step, s);
      prev = [s];
    }
  }
  return lines.join("\n");
}

export const flowToMermaid = (f: Flowchart) => f.mermaid?.trim() || stepsToMermaid(f.steps ?? []);
