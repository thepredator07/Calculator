import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useContent } from "@/store/content";
import { useUser } from "@/store/user";
import { Panel, PageHeader, ProvBadge, Stat, DiffBadge } from "@/components/ui";
import { QUESTION_TYPES, type QuestionType } from "@/types/content";
import { cn } from "@/lib/utils";

export default function InterviewArena() {
  const ci = useContent();
  const prog = useUser((s) => s.questions);
  const [params, setParams] = useSearchParams();
  const active = (params.get("type") as QuestionType) || "conceptual";
  const [q, setQ] = useState("");
  const attempted = ci.questions.filter((x) => prog[x.id]);
  const avg = attempted.length ? attempted.reduce((a, x) => a + prog[x.id].bestScore, 0) / attempted.length : 0;
  const list = ci.questions.filter((x) => x.type === active && (!q || (x.prompt + x.topicTitle).toLowerCase().includes(q.toLowerCase())));
  const scenariosForProd = active === "production" ? ci.scenarios : [];

  return (
    <div>
      <PageHeader kicker="Interview dashboard" title="Interview Arena">Your full question bank, grouped the way interview loops actually escalate.</PageHeader>
      <div className="panel mb-5 grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
        <Stat label="Questions" value={ci.questions.length} />
        <Stat label="Attempted" value={attempted.length} sub={`${Math.round((attempted.length / Math.max(1, ci.questions.length)) * 100)}% of bank`} />
        <Stat label="Avg best score" value={avg.toFixed(1)} sub="out of 10" />
        <Stat label="Below 6" value={attempted.filter((x) => prog[x.id].bestScore < 6).length} sub="need another pass" />
      </div>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {QUESTION_TYPES.map((t) => {
          const all = ci.questions.filter((x) => x.type === t.id);
          const done = all.filter((x) => prog[x.id]).length;
          return (
            <button key={t.id} onClick={() => setParams({ type: t.id })} className={cn("panel p-3 text-left transition-colors", active === t.id ? "border-violet/60 bg-violet/10" : "hover:border-violet/40")}>
              <div className="text-sm font-medium text-fg">{t.label}</div>
              <div className="mt-0.5 truncate text-[11px] text-mute">“{t.hint}”</div>
              <div className="mt-2 font-mono text-xs text-dim">{done}/{all.length}</div>
            </button>
          );
        })}
      </div>
      <Panel title={`${QUESTION_TYPES.find((t) => t.id === active)?.label} · ${list.length}`} action={<input className="input !h-7 !w-44 !py-0 text-xs" placeholder="Filter…" value={q} onChange={(e) => setQ(e.target.value)} />}>
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((x) => {
              const p = prog[x.id];
              return (
                <li key={x.id}>
                  <Link to={`/practice?q=${encodeURIComponent(x.id)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-panel2/60">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-fg">“{x.prompt}”</span>
                      <span className="mt-0.5 block text-[11px] text-mute">{x.topicTitle} · {x.category}</span>
                    </span>
                    <DiffBadge d={x.difficulty} />
                    {x.provenance && x.provenance !== "source" && <ProvBadge p={x.provenance} compact />}
                    <span className={cn("w-8 text-right font-mono text-xs", !p ? "text-line" : p.bestScore >= 7 ? "text-ok" : p.bestScore >= 5 ? "text-warn" : "text-danger")}>{p ? p.bestScore.toFixed(1) : "—"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="p-6 text-sm text-dim">No {active} questions in your notes yet. Tag questions with <code className="text-cyan">### [{active}] …</code> or they're auto-typed from wording.</div>
        )}
      </Panel>
      {scenariosForProd.length > 0 && (
        <Panel title={`Production scenarios · ${scenariosForProd.length}`} className="mt-5">
          <ul className="divide-y divide-line">
            {scenariosForProd.map((s) => (
              <li key={s.id}><Link to={`/production?s=${encodeURIComponent(s.id)}`} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-panel2/60"><span className="flex-1">{s.title}</span><DiffBadge d={s.difficulty} /></Link></li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
