import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useContent } from "@/store/content";
import { useUser } from "@/store/user";
import { useReadiness } from "@/hooks/useDerived";
import { TopicCard } from "@/components/TopicCard";
import { Empty, PageHeader, Stat } from "@/components/ui";
import { cn } from "@/lib/utils";
import { dayKey, diffDays } from "@/lib/date";
import { contentCompleteness } from "@/engine/content-parser/normalize";

const STATUS = [
  { id: "all", label: "All" },
  { id: "weak", label: "Weak" },
  { id: "strong", label: "Strong" },
  { id: "not-started", label: "Not started" },
  { id: "due", label: "Due for revision" },
  { id: "production", label: "Production" },
  { id: "critical", label: "Interview critical" },
] as const;
type StatusId = (typeof STATUS)[number]["id"];

const SORTS = { order: "Document order", priority: "Weakest first", importance: "Importance", recent: "Recently revised" } as const;

export default function Topics() {
  const ci = useContent();
  const user = useUser();
  const r = useReadiness();
  const [params, setParams] = useSearchParams();
  const status = (params.get("filter") as StatusId) || "all";
  const cat = params.get("category") || "all";
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("order");
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v === "all") p.delete(k);
    else p.set(k, v);
    setParams(p, { replace: true });
  };

  const usedCats = ci.content.categories.filter((c) => ci.content.topics.some((t) => t.category === c.id));
  const today = dayKey();

  const list = useMemo(() => {
    let ts = ci.content.topics.filter((t) => cat === "all" || t.category === cat);
    ts = ts.filter((t) => {
      const m = r.topics[t.id];
      const srs = user.topics[t.id]?.srs;
      switch (status) {
        case "weak": return m.started && m.mastery < 0.55;
        case "strong": return m.mastery >= 0.7;
        case "not-started": return !m.started;
        case "due": return !!srs && diffDays(srs.due, today) >= 0;
        case "production": return t.scenarios.length > 0 || t.questions.some((x) => x.type === "production" || x.type === "debugging");
        case "critical": return t.interviewCritical;
        default: return true;
      }
    });
    if (q.trim()) {
      const ql = q.toLowerCase();
      ts = ts.filter((t) => [t.title, t.category, t.overview, ...t.keywords.map((k) => k.term), ...t.tags].join(" ").toLowerCase().includes(ql));
    }
    const by = {
      order: (a: (typeof ts)[0], b: (typeof ts)[0]) => a.order - b.order,
      priority: (a: (typeof ts)[0], b: (typeof ts)[0]) => r.topics[a.id].mastery - r.topics[b.id].mastery,
      importance: (a: (typeof ts)[0], b: (typeof ts)[0]) => b.importance - a.importance,
      recent: (a: (typeof ts)[0], b: (typeof ts)[0]) => (user.topics[b.id]?.lastRevised ?? "").localeCompare(user.topics[a.id]?.lastRevised ?? ""),
    };
    return [...ts].sort(by[sort]);
  }, [ci, r, user, status, cat, q, sort, today]);

  const totals = {
    concepts: ci.content.topics.reduce((a, t) => a + t.keywords.length, 0),
    started: ci.content.topics.filter((t) => r.topics[t.id].started).length,
    completeness: ci.content.topics.reduce((a, t) => a + contentCompleteness(t), 0) / Math.max(1, ci.content.topics.length),
  };

  return (
    <div>
      <PageHeader kicker="Knowledge dashboard" title="Topic Explorer">
        Every card is generated from your revision document — add a topic to the source and it appears here, in the skill tree, quests and search.
      </PageHeader>

      <div className="panel mb-5 grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
        <Stat label="Topics" value={ci.content.topics.length} sub={`${totals.started} started`} />
        <Stat label="Questions" value={ci.questions.length} sub={`${ci.scenarios.length} production scenarios`} />
        <Stat label="Keywords" value={totals.concepts} sub={`${ci.flashcards.length} flashcards`} />
        <Stat label="Content coverage" value={`${Math.round(totals.completeness * 100)}%`} sub="sections with content" />
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        <Pill active={cat === "all"} onClick={() => set("category", "all")}>All domains</Pill>
        {usedCats.map((c) => (
          <Pill key={c.id} active={cat === c.id} onClick={() => set("category", c.id)}>
            {c.label} <span className="text-mute">{ci.content.topics.filter((t) => t.category === c.id).length}</span>
          </Pill>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {STATUS.map((s) => (
            <Pill key={s.id} active={status === s.id} onClick={() => set("filter", s.id)} tone="cyan">
              {s.label}
            </Pill>
          ))}
        </div>
        <div className="ml-auto flex w-full gap-2 sm:w-auto">
          <input className="input min-w-0 flex-1 sm:w-56 sm:flex-none" placeholder="Filter topics…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input !w-auto shrink-0" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}>
            {Object.entries(SORTS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      {list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((t, i) => (
            <TopicCard key={t.id} t={t} m={r.topics[t.id]} i={i} />
          ))}
        </div>
      ) : (
        <Empty title="No topics match">Try a different filter.</Empty>
      )}
    </div>
  );
}

export function Pill({ active, onClick, children, tone = "violet" }: { active: boolean; onClick: () => void; children: React.ReactNode; tone?: "violet" | "cyan" }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded border px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-wider transition-colors",
        active ? (tone === "violet" ? "border-violet/60 bg-violet/15 text-fg" : "border-cyan/60 bg-cyan/10 text-fg") : "border-line text-mute hover:text-dim",
      )}
    >
      {children}
    </button>
  );
}
