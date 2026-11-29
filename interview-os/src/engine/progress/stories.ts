import type { ProjectStory } from "@/types/progress";

/**
 * PROJECT STORY GENERATOR — re-arranges YOUR fields into interview formats.
 * It never adds facts; it only composes what you wrote (provenance: derived).
 */
const s = (x: string) => x.trim().replace(/\.$/, "");
const first = (x: string, n = 1) => (x.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? []).slice(0, n).join(" ").trim();

export function generateStory(p: ProjectStory) {
  const metrics = p.metrics.filter(Boolean);
  const m = metrics.length ? metrics.join(", ") : "measurable impact (add metrics!)";
  const tech = p.tech.length ? p.tech.join(", ") : "";
  const s30 = `On ${p.project}, ${first(p.problem) ? s(first(p.problem)).replace(/^./, (c) => c.toLowerCase()) : "we had a problem"}. I ${s(first(p.role) || "owned the solution").replace(/^i\s+/i, "")}, and ${s(first(p.approach) || "designed a fix").replace(/^./, (c) => c.toLowerCase())}. The result was ${m}.`;
  const s60 = [
    `In ${p.project}, ${s(p.context || p.problem)}.`,
    p.problem && p.context ? `The core problem: ${s(p.problem)}.` : "",
    `My role: ${s(p.role)}.`,
    `Approach: ${s(p.approach)}${tech ? ` — using ${tech}` : ""}.`,
    p.challenges ? `The hardest part was ${s(first(p.challenges)).replace(/^./, (c) => c.toLowerCase())}.` : "",
    `Impact: ${m}.`,
  ].filter(Boolean).join(" ");
  const star = {
    Situation: p.context || p.problem,
    Task: `${p.problem}${p.role ? ` — my responsibility: ${p.role}` : ""}`,
    Action: [p.approach, p.architecture && `Architecture: ${p.architecture}`, p.challenges && `Challenges handled: ${p.challenges}`].filter(Boolean).join("\n\n"),
    Result: [p.impact, metrics.length ? `Metrics: ${metrics.join(" · ")}` : ""].filter(Boolean).join("\n"),
  };
  const deep = [
    { h: "Architecture", b: p.architecture },
    { h: "Technical approach", b: p.approach },
    { h: "Challenges & trade-offs", b: p.challenges },
    { h: "Production issue", b: p.productionIssue },
    { h: "Tech stack", b: tech },
  ].filter((x) => x.b);
  // Templated probes interviewers commonly ask — questions, not claims.
  const probes = [
    ...p.tech.slice(0, 4).map((t) => `Why ${t}? What alternatives did you consider?`),
    ...metrics.map((x) => `How did you measure "${x}"? What was the baseline?`),
    "What would you do differently today?",
    "What failure modes did you design for? What happened when one step failed?",
    "How did you test and roll it out safely?",
    "How did you handle retries, idempotency and back-pressure?",
  ];
  const followUps = [...new Set([...p.followUps.filter(Boolean), ...probes])];
  return { s30, s60, star, deep, followUps };
}
