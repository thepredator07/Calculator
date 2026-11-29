import { Link } from "react-router-dom";
import { Zap } from "lucide-react";
import { useContent } from "@/store/content";
import { useUser } from "@/store/user";
import { useReadiness } from "@/hooks/useDerived";
import { PageHeader, Panel, ProvBadge } from "@/components/ui";

/**
 * INTERVIEW TOMORROW — a last-evening crash plan: 10-second cards for interview-critical
 * topics, your 30-sec answers, traps to avoid, weakest areas and your best project story.
 */
export default function Tomorrow() {
  const ci = useContent();
  const user = useUser();
  const r = useReadiness();
  const topics = [...ci.content.topics].sort((a, b) => Number(b.interviewCritical) - Number(a.interviewCritical) || b.importance - a.importance);
  const critical = topics.filter((t) => t.interviewCritical || t.importance >= 5);
  const weak = [...ci.content.topics].filter((t) => r.topics[t.id].started).sort((a, b) => r.topics[a.id].mastery - r.topics[b.id].mastery).slice(0, 3);
  const story = user.projects.find((p) => p.problem && p.approach) ?? user.projects[0];
  return (
    <div className="space-y-5">
      <PageHeader kicker="Crash mode" title={<span className="inline-flex items-center gap-2"><Zap className="text-warn" /> Interview Tomorrow</span>}>
        Don't learn new things tonight. Skim these cards, rehearse your answers out loud, sleep.
      </PageHeader>
      <Panel title="Tonight's plan · ~60 min">
        <ol className="grid gap-3 p-4 text-sm sm:grid-cols-2 lg:grid-cols-5">
          {["10-second cards (15 min)", "Say 3 answers out loud (15 min)", "Re-read traps (10 min)", "Weakest area: 1 pass (10 min)", "Rehearse your project story (10 min)"].map((s, i) => (
            <li key={s} className="panel-2 p-3"><span className="font-mono text-xs text-violet">0{i + 1}</span><div className="mt-1 text-fg">{s}</div></li>
          ))}
        </ol>
      </Panel>
      <section>
        <div className="label mb-3">10-second revision cards</div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {critical.map((t) => (
            <Link key={t.id} to={`/topic/${t.id}`} className="panel corner border-cyan/30 p-4 hover:shadow-glow-cyan">
              <div className="flex justify-between"><span className="h-display text-sm uppercase tracking-widest text-white">{t.title}</span>{t.origin === "ai-generated" && <ProvBadge p="ai-generated" compact />}</div>
              <div className="mt-3 text-center text-[13px] leading-6 text-fg">{t.quickRevision.slice(0, 8).join("  +  ") || t.mainPoints.slice(0, 4).join(" · ")}</div>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <div className="label mb-3">What to say — 30 seconds</div>
        <div className="grid gap-4 lg:grid-cols-2">
          {critical.filter((t) => t.interviewAnswers.s30 || t.interviewAnswers.s15).map((t) => (
            <Panel key={t.id} title={t.title}><p className="p-4 text-[15px] leading-relaxed text-fg">“{t.interviewAnswers.s30 ?? t.interviewAnswers.s15}”</p></Panel>
          ))}
        </div>
      </section>
      <Panel title="Things NOT to say">
        <ul className="grid gap-2 p-4 md:grid-cols-2">
          {critical.flatMap((t) => t.traps.slice(0, 4).map((x) => ({ x, t: t.title }))).map((x, i) => (
            <li key={i} className="flex gap-2 text-sm"><span className="text-danger">✗</span><span className="text-dim">{x.x} <span className="text-mute">· {x.t}</span></span></li>
          ))}
        </ul>
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="One pass on your weakest">
          {weak.length ? <ul className="divide-y divide-line">{weak.map((t) => <li key={t.id}><Link className="flex justify-between px-4 py-2.5 text-sm hover:bg-panel2/60" to={`/topic/${t.id}`}><span>{t.title}</span><span className="font-mono text-warn">{Math.round(r.topics[t.id].mastery * 100)}%</span></Link></li>)}</ul> : <p className="p-4 text-sm text-mute">No data yet.</p>}
        </Panel>
        <Panel title="Your project story">
          {story ? <div className="p-4 text-sm"><div className="font-display text-fg">{story.title}</div><p className="mt-2 text-dim">{story.interviewStory || story.problem || "Fill this in under Project Experience."}</p><Link to={`/projects?id=${story.id}`} className="link mt-3 inline-block text-xs">Open STAR version →</Link></div> : null}
        </Panel>
      </div>
    </div>
  );
}
