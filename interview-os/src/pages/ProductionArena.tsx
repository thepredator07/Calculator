import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useContent } from "@/store/content";
import { useUser } from "@/store/user";
import { ScenarioCard } from "@/components/ScenarioCard";
import { DiffBadge, Empty, PageHeader, Panel, Stat } from "@/components/ui";
import { Pill } from "./Topics";

const DIFFS = ["Easy", "Medium", "Hard", "S", "Boss"];

export default function ProductionArena() {
  const ci = useContent();
  const prog = useUser((s) => s.scenarios);
  const qprog = useUser((s) => s.questions);
  const [params, setParams] = useSearchParams();
  const focus = params.get("s");
  const [cat, setCat] = useState("all");
  const [diff, setDiff] = useState("all");
  const cats = [...new Set(ci.scenarios.map((s) => s.category ?? "General"))];
  const list = useMemo(() => ci.scenarios.filter((s) => (cat === "all" || s.category === cat) && (diff === "all" || s.difficulty === diff)), [ci, cat, diff]);
  const prodQs = ci.questions.filter((q) => (q.type === "production" || q.type === "debugging") && (cat === "all" || q.category === cat));
  const cleared = ci.scenarios.filter((s) => prog[s.id]?.completed).length;
  const focused = focus ? ci.scenarios.find((s) => s.id === focus) : undefined;

  if (focused)
    return (
      <div>
        <button className="mb-4 inline-flex items-center gap-1 text-xs text-mute hover:text-fg" onClick={() => setParams({})}><ArrowLeft size={12} /> Production Arena</button>
        <ScenarioCard s={focused} topicId={focused.topicId} index={ci.scenarios.indexOf(focused)} />
      </div>
    );

  return (
    <div>
      <PageHeader kicker="Production dashboard" title="Production Arena">
        Real-world failures as boss fights. Think first, then reveal the expected thought process and architecture — tick what you covered to score yourself.
      </PageHeader>
      <div className="panel mb-5 grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
        <Stat label="Scenarios" value={ci.scenarios.length} />
        <Stat label="Cleared" value={cleared} sub={`${Math.round((cleared / Math.max(1, ci.scenarios.length)) * 100)}%`} />
        <Stat label="Production questions" value={prodQs.length} sub={`${prodQs.filter((q) => qprog[q.id]).length} attempted`} />
        <Stat label="XP on the table" value={ci.scenarios.filter((s) => !prog[s.id]?.completed).reduce((a, s) => a + (s.xp ?? 0), 0)} />
      </div>
      <div className="mb-5 flex flex-wrap gap-1.5">
        <Pill active={cat === "all"} onClick={() => setCat("all")}>All</Pill>
        {cats.map((c) => <Pill key={c} active={cat === c} onClick={() => setCat(c)}>{c}</Pill>)}
        <span className="mx-2 w-px bg-line" />
        <Pill tone="cyan" active={diff === "all"} onClick={() => setDiff("all")}>Any difficulty</Pill>
        {DIFFS.map((d) => <Pill key={d} tone="cyan" active={diff === d} onClick={() => setDiff(d)}>{d}</Pill>)}
      </div>
      <div className="space-y-5">
        {list.length ? list.map((s) => <ScenarioCard key={s.id} s={s} topicId={s.topicId} index={ci.scenarios.indexOf(s)} />) : <Empty title="No scenarios">Add a “Production Scenarios” section with ### scenario titles to your notes.</Empty>}
      </div>
      {prodQs.length > 0 && (
        <Panel title={`Production & debugging questions · ${prodQs.length}`} className="mt-6">
          <ul className="divide-y divide-line">
            {prodQs.map((q) => (
              <li key={q.id}>
                <Link to={`/practice?q=${encodeURIComponent(q.id)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-panel2/60">
                  <span className="min-w-0 flex-1"><span className="block text-sm">{q.prompt}</span><span className="text-[11px] text-mute">{q.topicTitle}</span></span>
                  <DiffBadge d={q.difficulty} />
                  <span className="w-8 text-right font-mono text-xs text-dim">{qprog[q.id] ? qprog[q.id].bestScore.toFixed(1) : "—"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
