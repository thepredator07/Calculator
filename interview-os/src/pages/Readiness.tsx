import { Link } from "react-router-dom";
import { useContent } from "@/store/content";
import { useUser } from "@/store/user";
import { useReadiness } from "@/hooks/useDerived";
import { Bar, PageHeader, Panel, Ring } from "@/components/ui";

export default function Readiness() {
  const r = useReadiness();
  const ci = useContent();
  const w = useUser((s) => s.settings.scoring);
  const W = w.coverage + w.confidence + w.questions + w.retention;
  return (
    <div className="space-y-5">
      <PageHeader kicker="Interview readiness" title="Readiness score">Calculated from your real activity — not arbitrary. Weights are editable in Settings.</PageHeader>
      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <Panel className="grid place-items-center p-8" corner>
          <Ring value={r.overall} size={200} stroke={10}>
            <div><div className="h-display text-5xl tabular-nums text-white">{Math.round(r.overall * 100)}%</div><div className="label mt-1">Interview readiness</div></div>
          </Ring>
        </Panel>
        <Panel title="By domain">
          <div className="space-y-3 p-5">
            {[...r.categories].sort((a, b) => b.readiness - a.readiness).map((c) => (
              <div key={c.id} className="grid grid-cols-[150px_1fr_44px_60px] items-center gap-3 text-sm">
                <span className="truncate text-fg">{c.label}</span>
                <Bar value={c.readiness} tone="auto" />
                <span className="text-right font-mono">{Math.round(c.readiness * 100)}%</span>
                <span className="text-right text-[11px] text-mute">w {c.weight}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <Panel title="Formula">
        <div className="space-y-3 p-5 font-mono text-[13px] leading-relaxed text-dim">
          <p><span className="text-violet">topicMastery</span> = ({(w.coverage / W).toFixed(2)} × coverage + {(w.confidence / W).toFixed(2)} × confidence + {(w.questions / W).toFixed(2)} × questions + {(w.retention / W).toFixed(2)} × retention)</p>
          <ul className="space-y-1 pl-4 text-xs">
            <li>· coverage = revision tabs opened ÷ tabs that have content</li>
            <li>· confidence = your topic confidence ÷ 10 (set by revision ratings & flashcards)</li>
            <li>· questions = mean best score ÷ 10 across the topic's questions and scenarios (unattempted = 0; skipped if the topic has none)</li>
            <li>· retention = 1 when not overdue, decays as 1 ÷ (1 + overdueDays ÷ interval), 0 if never revised</li>
          </ul>
          <p><span className="text-violet">categoryReadiness</span> = Σ(topicMastery × importance) ÷ Σ importance</p>
          <p><span className="text-violet">overall</span> = Σ(categoryReadiness × categoryWeight) ÷ Σ categoryWeight</p>
          <p className="text-xs text-mute">Category weights come from content (categories[].weight). Change component weights in <Link to="/settings" className="link">Settings → Scoring</Link>.</p>
        </div>
      </Panel>
      <Panel title="Per topic">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="label text-left">{["Topic", "Mastery", "Coverage", "Confidence", "Questions", "Retention"].map((h) => <th key={h} className="px-4 py-2 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {ci.content.topics.map((t) => {
                const m = r.topics[t.id];
                return (
                  <tr key={t.id} className="border-t border-line">
                    <td className="px-4 py-2"><Link to={`/topic/${t.id}`} className="hover:text-violet">{t.title}</Link></td>
                    {[m.mastery, m.coverage, m.confidence, m.questions, m.retention].map((v, i) => <td key={i} className="px-4 py-2 font-mono text-xs tabular-nums text-dim">{Math.round(v * 100)}%</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
