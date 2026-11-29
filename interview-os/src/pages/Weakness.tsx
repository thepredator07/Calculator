import { Link } from "react-router-dom";
import { useContent } from "@/store/content";
import { useUser } from "@/store/user";
import { useReadiness } from "@/hooks/useDerived";
import { BlockBar, Empty, PageHeader, Panel } from "@/components/ui";
import { dayKey, diffDays, dueLabel } from "@/lib/date";

export default function Weakness() {
  const ci = useContent();
  const user = useUser();
  const r = useReadiness();
  const today = dayKey();
  const cats = [...r.categories].sort((a, b) => a.readiness - b.readiness);
  const failed = ci.questions.filter((q) => user.questions[q.id]?.failures).sort((a, b) => user.questions[b.id].failures - user.questions[a.id].failures).slice(0, 10);
  const forgotten = ci.content.topics.filter((t) => (user.topics[t.id]?.mistakeCount ?? 0) > 0).sort((a, b) => user.topics[b.id].mistakeCount - user.topics[a.id].mistakeCount).slice(0, 8);
  const due = ci.content.topics.filter((t) => user.topics[t.id]?.srs && diffDays(user.topics[t.id].srs!.due, today) >= 0);
  const prodNeed = ci.scenarios.filter((s) => !user.scenarios[s.id]?.completed || (user.scenarios[s.id]?.selfScore ?? 0) < 6).slice(0, 8);
  const weakTopics = ci.content.topics.filter((t) => r.topics[t.id].started).sort((a, b) => r.topics[a.id].mastery - r.topics[b.id].mastery).slice(0, 8);

  return (
    <div className="space-y-5">
      <PageHeader kicker="Weakness dashboard" title="Your weak areas">Ranked from lowest readiness. Fix the top of this list first.</PageHeader>
      <Panel title="Readiness by area">
        <div className="space-y-2.5 p-4">
          {cats.map((c) => (
            <Link key={c.id} to={`/topics?category=${encodeURIComponent(c.id)}`} className="grid grid-cols-[1fr_auto_44px] items-center gap-4 rounded px-1 py-0.5 hover:bg-panel2/60 sm:grid-cols-[200px_auto_44px]">
              <span className="truncate text-sm text-fg">{c.label}</span>
              <BlockBar value={c.readiness} blocks={12} className="text-sm" />
              <span className={"text-right font-mono text-sm " + (c.readiness < 0.5 ? "text-danger" : c.readiness < 0.7 ? "text-warn" : "text-ok")}>{Math.round(c.readiness * 100)}%</span>
            </Link>
          ))}
        </div>
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <List title="Weakest started topics" items={weakTopics.map((t) => ({ to: `/topic/${t.id}`, label: t.title, right: `${Math.round(r.topics[t.id].mastery * 100)}%` }))} empty="Start some topics to see this." />
        <List title="Most failed questions" items={failed.map((q) => ({ to: `/practice?q=${encodeURIComponent(q.id)}`, label: q.prompt, right: `✗${user.questions[q.id].failures}` }))} empty="No failed questions yet." />
        <List title="Most forgotten concepts" items={forgotten.map((t) => ({ to: `/topic/${t.id}`, label: t.title, right: `${user.topics[t.id].mistakeCount} misses` }))} empty="Nothing forgotten yet." />
        <List title="Topics due for revision" items={due.map((t) => ({ to: `/topic/${t.id}`, label: t.title, right: dueLabel(user.topics[t.id].srs!.due) }))} empty="Nothing due." />
        <List title="Production topics needing practice" items={prodNeed.map((s) => ({ to: `/production?s=${encodeURIComponent(s.id)}`, label: s.title, right: s.difficulty ?? "" }))} empty="All scenarios cleared." />
      </div>
      {!ci.content.topics.some((t) => r.topics[t.id].started) && <Empty title="No data yet">Your weak areas appear as you revise and answer questions.</Empty>}
    </div>
  );
}

function List({ title, items, empty }: { title: string; items: { to: string; label: string; right: string }[]; empty: string }) {
  return (
    <Panel title={title}>
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((x, i) => (
            <li key={i}><Link to={x.to} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-panel2/60"><span className="min-w-0 flex-1 truncate">{x.label}</span><span className="shrink-0 font-mono text-xs text-warn">{x.right}</span></Link></li>
          ))}
        </ul>
      ) : <p className="p-4 text-sm text-mute">{empty}</p>}
    </Panel>
  );
}
