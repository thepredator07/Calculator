import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Skull, Swords, Trophy } from "lucide-react";
import { useContent } from "@/store/content";
import { actions, useUser } from "@/store/user";
import { BOSSES, buildRounds, verdict, type BossSpec } from "@/engine/progress/boss";
import { QuestionPractice } from "@/components/QuestionPractice";
import { Bar, Button, DiffBadge, PageHeader, Panel } from "@/components/ui";
import { uid, cn } from "@/lib/utils";
import type { Evaluation } from "@/engine/ai";
import type { BossResult } from "@/types/progress";

type Round = ReturnType<typeof buildRounds>[number];

export default function Boss() {
  const ci = useContent();
  const history = useUser((s) => s.bosses);
  const [fight, setFight] = useState<{ spec: BossSpec; rounds: Round[] } | null>(null);
  const [result, setResult] = useState<BossResult | null>(null);

  if (fight) return <Fight spec={fight.spec} rounds={fight.rounds} onEnd={(r) => (setFight(null), setResult(r))} onQuit={() => setFight(null)} />;

  return (
    <div>
      <PageHeader kicker="Boss battle dashboard" title="Boss Battles">Full mock-interview loops. Each round pulls questions from your content by category and type. Answers are scored; the boss gives a verdict.</PageHeader>
      {result && <ResultCard r={result} />}
      <div className="grid gap-5 lg:grid-cols-3">
        {BOSSES.map((b) => {
          const rounds = buildRounds(b, ci.questions, "preview");
          const playable = rounds.filter((r) => r.questions.length);
          return (
            <motion.div key={b.id} whileHover={{ y: -2 }} className="panel corner relative overflow-hidden border-danger/30 p-5">
              <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-danger/15 blur-3xl" />
              <div className="label !text-danger"><Skull size={12} className="mr-1 inline" /> Boss battle</div>
              <h3 className="h-display mt-2 text-xl text-white">{b.title}</h3>
              <div className="text-sm text-dim">{b.subtitle}</div>
              <div className="mt-2"><DiffBadge d={b.difficulty} /></div>
              <ol className="mt-4 space-y-1.5 text-sm">
                {rounds.map((r, i) => (
                  <li key={r.label} className={cn("flex justify-between", !r.questions.length && "text-mute line-through")}>
                    <span><span className="font-mono text-[10px] text-mute">R{i + 1}</span> {r.label}</span>
                    <span className="font-mono text-xs text-mute">{r.questions.length}q</span>
                  </li>
                ))}
              </ol>
              <Button variant="primary" className="mt-5 w-full" disabled={!playable.length} onClick={() => setFight({ spec: b, rounds: buildRounds(b, ci.questions).filter((r) => r.questions.length) })}>
                <Swords size={14} /> Enter battle
              </Button>
              {playable.length < rounds.length && <p className="mt-2 text-[11px] text-mute">Struck-through rounds have no matching questions in your content yet.</p>}
            </motion.div>
          );
        })}
      </div>
      {history.length > 0 && (
        <Panel title="Battle history" className="mt-6">
          <ul className="divide-y divide-line">
            {[...history].reverse().slice(0, 12).map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="font-mono text-xs text-mute">{new Date(h.at).toLocaleDateString()}</span>
                <span className="flex-1">{BOSSES.find((b) => b.id === h.bossId)?.title ?? h.bossId}</span>
                <span className="text-xs text-dim">{h.verdict}</span>
                <span className="font-mono text-fg">{h.score}/100</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function Fight({ spec, rounds, onEnd, onQuit }: { spec: BossSpec; rounds: Round[]; onEnd: (r: BossResult) => void; onQuit: () => void }) {
  const flat = useMemo(() => rounds.flatMap((r, ri) => r.questions.map((q) => ({ q, ri }))), [rounds]);
  const [i, setI] = useState(0);
  const [scores, setScores] = useState<Record<number, number>>({});
  const cur = flat[i];
  const answered = scores[i] !== undefined;
  const finish = (final: Record<number, number>) => {
    const per = rounds.map((r, ri) => {
      const idx = flat.map((f, k) => (f.ri === ri ? k : -1)).filter((k) => k >= 0);
      const s = idx.reduce((a, k) => a + (final[k] ?? 0), 0) / Math.max(1, idx.length);
      return { label: r.label, category: r.categories?.[0] ?? r.types?.[0] ?? r.label, score: Math.round(s * 10) };
    });
    const score = Math.round(per.reduce((a, p) => a + p.score, 0) / Math.max(1, per.length));
    const weak = per.filter((p) => p.score < 60).map((p) => p.label);
    const res: BossResult = { id: uid(), bossId: spec.id, at: new Date().toISOString(), score, rounds: per, verdict: verdict(score, weak) };
    // Record each answer into normal progress too.
    actions.recordBoss(res);
    onEnd(res);
  };
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <div className="label !text-danger">Boss battle · {spec.title}</div>
          <div className="h-display mt-1 text-2xl text-white">Round {cur.ri + 1}: {rounds[cur.ri].label}</div>
        </div>
        <Button variant="ghost" onClick={onQuit}>Retreat</Button>
      </div>
      <Bar value={i / flat.length} tone="danger" className="mb-5" />
      <motion.div key={i} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="panel p-5 sm:p-6">
        <QuestionPractice
          q={cur.q}
          topicId={cur.q.topicId}
          category={cur.q.category}
          header={<div className="label">Question {i + 1} / {flat.length} · {cur.q.topicTitle}</div>}
          onDone={(e: Evaluation) => setScores((s) => ({ ...s, [i]: e.score }))}
        />
        <div className="mt-5 flex justify-end border-t border-line pt-4">
          {i < flat.length - 1 ? (
            <Button variant="primary" disabled={!answered} onClick={() => setI(i + 1)}>Next question</Button>
          ) : (
            <Button variant="primary" disabled={!answered} onClick={() => finish(scores)}><Trophy size={14} /> Finish battle</Button>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function ResultCard({ r }: { r: BossResult }) {
  const strong = r.rounds.filter((x) => x.score >= 70);
  const weak = r.rounds.filter((x) => x.score < 60);
  return (
    <motion.section initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="panel corner mb-6 border-violet/50 p-6 shadow-glow">
      <div className="label !text-violet">Boss result</div>
      <div className="h-display glow-text mt-2 text-5xl text-white">{r.score} <span className="text-2xl text-mute">/ 100</span></div>
      <div className="mt-2 font-mono text-sm uppercase tracking-wider text-fg">Verdict: {r.verdict}</div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div><div className="label mb-1 !text-ok">Strong</div><div className="text-sm text-dim">{strong.map((x) => x.label).join(", ") || "—"}</div></div>
        <div><div className="label mb-1 !text-danger">Weak</div><div className="text-sm text-dim">{weak.map((x) => x.label).join(", ") || "—"}</div></div>
      </div>
      <div className="mt-5 space-y-2">
        {r.rounds.map((x) => (
          <div key={x.label} className="grid grid-cols-[140px_1fr_40px] items-center gap-3 text-sm">
            <span className="truncate text-dim">{x.label}</span><Bar value={x.score / 100} tone="auto" /><span className="text-right font-mono text-xs">{x.score}</span>
          </div>
        ))}
      </div>
    </motion.section>
  );
}
