import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Brain, Eye, Flame, Swords } from "lucide-react";
import type { Scenario } from "@/types/content";
import { actions, useUser } from "@/store/user";
import { Button, DiffBadge, ProvBadge } from "@/components/ui";
import { Mermaid } from "@/components/Mermaid";
import { Notes } from "@/components/Notes";
import { cn } from "@/lib/utils";

/** ⚔ BOSS FIGHT card: THINK (write your approach) → SHOW SOLUTION → self-score → XP. */
export function ScenarioCard({ s, topicId, index }: { s: Scenario; topicId: string; index?: number }) {
  const prog = useUser((u) => u.scenarios[s.id]);
  const [phase, setPhase] = useState<"brief" | "think" | "solution">("brief");
  const [notes, setNotes] = useState("");
  const [checked, setChecked] = useState<Set<number>>(new Set());
  useEffect(() => {
    setPhase("brief");
    setNotes("");
    setChecked(new Set());
  }, [s.id]);
  const boss = s.difficulty === "S" || s.difficulty === "Boss";
  const steps = s.thoughtProcess ?? [];
  const selfScore = steps.length ? Math.round((checked.size / steps.length) * 100) / 10 : 7;

  return (
    <motion.article layout className={cn("panel corner relative overflow-hidden", boss && "border-danger/40 shadow-glow-danger")}>
      {boss && <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-danger/15 blur-3xl" />}
      <div className="relative p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("label", boss ? "!text-danger" : "!text-warn")}>
            <Swords size={12} className="mr-1 inline" /> {boss ? "Boss fight" : "Production"} {index !== undefined && `#${String(index + 1).padStart(2, "0")}`}
          </span>
          <DiffBadge d={s.difficulty} />
          <span className="chip">{s.category}</span>
          <span className="font-mono text-[11px] text-violet">+{s.xp} XP</span>
          {s.provenance && s.provenance !== "source" && <ProvBadge p={s.provenance} />}
          {prog?.completed && <span className="chip !border-ok/40 !text-ok">Cleared · {prog.selfScore?.toFixed(1)}/10</span>}
        </div>
        <h3 className="h-display mt-3 text-xl uppercase tracking-wide text-white sm:text-2xl">{s.title}</h3>
        <div className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-dim">{s.situation}</div>
        {s.prompt && <p className="mt-3 text-lg font-medium text-fg">{s.prompt}</p>}

        {phase === "brief" && (
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setPhase("think")}>
              <Brain size={14} /> Think
            </Button>
            <Button onClick={() => setPhase("solution")}>
              <Eye size={14} /> Show solution
            </Button>
          </div>
        )}
        {phase === "think" && (
          <div className="mt-5 space-y-3">
            <textarea className="input min-h-[140px]" placeholder="Walk through your investigation / design before revealing…" value={notes} onChange={(e) => setNotes(e.target.value)} autoFocus />
            <Button variant="primary" onClick={() => setPhase("solution")}>
              <Eye size={14} /> Show solution
            </Button>
          </div>
        )}

        <AnimatePresence>
          {phase === "solution" && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-5 border-t border-line pt-5">
              {steps.length > 0 && (
                <div>
                  <div className="label mb-2 !text-cyan">Expected thought process — tick what you covered</div>
                  <ol className="space-y-1.5">
                    {steps.map((st, i) => (
                      <li key={i}>
                        <label className="flex cursor-pointer items-start gap-3 rounded px-2 py-1.5 hover:bg-panel2">
                          <input type="checkbox" className="mt-1 accent-[rgb(var(--violet))]" checked={checked.has(i)} onChange={() => setChecked((c) => { const n = new Set(c); n.has(i) ? n.delete(i) : n.add(i); return n; })} />
                          <span className="font-mono text-xs text-mute">{String(i + 1).padStart(2, "0")}</span>
                          <span className={cn("text-sm", checked.has(i) ? "text-fg" : "text-dim")}>{st}</span>
                        </label>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {s.solutionFlow && (
                <div>
                  <div className="label mb-2 !text-cyan">Expected architecture</div>
                  <div className="panel-2 p-3"><Mermaid chart={s.solutionFlow} /></div>
                </div>
              )}
              {s.solution && <div className="panel-2 p-4"><Notes md={s.solution} /></div>}
              {s.concepts && s.concepts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">{s.concepts.map((c) => <span key={c} className="chip !text-violet">{c}</span>)}</div>
              )}
              {notes && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-mute">Your notes</summary>
                  <p className="mt-2 whitespace-pre-wrap text-dim">{notes}</p>
                </details>
              )}
              <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
                <span className="text-sm text-dim">Self-score: <b className="font-mono text-fg">{selfScore.toFixed(1)}/10</b></span>
                <Button variant="primary" onClick={() => actions.completeScenario(s.id, topicId, selfScore, s.xp ?? 100, s.category)}>
                  <Flame size={14} /> {prog?.completed ? "Log another attempt" : "Claim clear"}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.article>
  );
}
