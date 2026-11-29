import type { ContentIndex } from "@/store/content";
import type { ProjectStory } from "@/types/progress";

export type SearchKind = "topic" | "keyword" | "question" | "scenario" | "flashcard" | "point" | "project";
export interface SearchItem {
  kind: SearchKind;
  title: string;
  subtitle: string;
  text: string;
  link: string;
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}@#+.]+/gu, " ");

export function buildIndex(ci: ContentIndex, projects: ProjectStory[]): SearchItem[] {
  const items: SearchItem[] = [];
  for (const t of ci.content.topics) {
    items.push({ kind: "topic", title: t.title, subtitle: t.category, text: norm([t.title, t.overview, t.tags.join(" ")].join(" ")), link: `/topic/${t.id}` });
    t.keywords.forEach((k) => items.push({ kind: "keyword", title: k.term, subtitle: t.title, text: norm(k.term + " " + (k.definition ?? "")), link: `/topic/${t.id}?tab=keywords&k=${encodeURIComponent(k.term)}` }));
    Object.entries((t.extra?.sections as Record<string, string>) ?? {}).forEach(([h, body]) =>
      items.push({ kind: "point", title: h, subtitle: `${t.title} · notes`, text: norm(h + " " + body), link: `/topic/${t.id}?tab=deep` }),
    );
    t.mainPoints.forEach((p) => items.push({ kind: "point", title: p.length > 90 ? p.slice(0, 88) + "…" : p, subtitle: t.title, text: norm(p), link: `/topic/${t.id}` }));
    t.questions.forEach((q) => items.push({ kind: "question", title: q.prompt, subtitle: `${t.title} · ${q.type}`, text: norm(q.prompt + " " + (q.answer ?? "") + " " + (q.keywords ?? []).join(" ")), link: `/practice?q=${encodeURIComponent(q.id)}` }));
    t.scenarios.forEach((s) => items.push({ kind: "scenario", title: s.title, subtitle: `${t.title} · Production`, text: norm([s.title, s.situation, s.prompt, ...(s.concepts ?? [])].join(" ")), link: `/production?s=${encodeURIComponent(s.id)}` }));
  }
  projects.forEach((p) => items.push({ kind: "project", title: p.title, subtitle: p.project, text: norm([p.title, p.problem, p.approach, p.tech.join(" ")].join(" ")), link: `/projects?id=${p.id}` }));
  return items;
}

const KIND_BOOST: Record<SearchKind, number> = { topic: 3, keyword: 2.5, scenario: 2, question: 1.6, project: 1.6, point: 1, flashcard: 0.8 };

export function search(index: SearchItem[], q: string, limit = 40): SearchItem[] {
  const terms = norm(q).split(" ").filter(Boolean);
  if (!terms.length) return [];
  const scored: { it: SearchItem; s: number }[] = [];
  for (const it of index) {
    const title = norm(it.title);
    let s = 0;
    for (const term of terms) {
      if (title === term) s += 10;
      else if (title.startsWith(term)) s += 6;
      else if (title.includes(term)) s += 4;
      else if (it.text.includes(term)) s += 1.2;
      else if (term.length > 4 && it.text.includes(term.slice(0, -2))) s += 0.6; // poor-man's stemming
      else { s = 0; break; }
    }
    if (s > 0) scored.push({ it, s: s * KIND_BOOST[it.kind] });
  }
  return scored.sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.it);
}
