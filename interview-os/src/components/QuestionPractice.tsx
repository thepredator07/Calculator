import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Eye, Loader2, Send, X } from "lucide-react";
import type { Question } from "@/types/content";
import { actions, getUser, useUser } from "@/store/user";
import { getEvaluator, type Evaluation } from "@/engine/ai";
import { Button, DiffBadge, ProvBadge } from "@/components/ui";
import { Notes } from "@/components/Notes";
import { cn } from "@/lib/utils";

/**
 * Answer → evaluate → feedback. Uses the configured evaluator (rule-based by default;
 * an AI endpoint plugs in via Settings without UI changes).
 */
export function QuestionPractice({
  q,
  topicId,
  category,
  header,
  onDone,
  compact,
  record = true,
}: {
  q: Question;
  topicId: string;
  category?: string;
  header?: React.ReactNode;
  onDone?: (e: Evaluation, answer: string) => void;
  compact?: boolean;
  /** false in boss battles (recorded at the end) */
  record?: boolean;
}) {
  const prog = useUser((s) => s.questions[q.id]);
  const [answer, setAnswer] = useState("");
  const [ev, setEv] = useState<Evaluation | null>(null);
  const [busy, setBusy] = useState(false);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    setAnswer("");
    setEv(null);
    setRevealed(false);
  }, [q.id]);

  const submit = async () => {
    setBusy(true);
    const e = await getEvaluator(getUser().settings).evaluate(q, answer);
    setBusy(false);
    setEv(e);
    if (record) actions.answerQuestion(q.id, topicId, e.score, answer, category);
    onDone?.(e, answer);
  };
  /** Self-graded path for questions without a model answer / key points. */
  const selfGrade = (score: number) => {
    const e: Evaluation = { score, covered: [], missing: [], matchedKeywords: [], missedKeywords: [], engine: "self-assessed", betterAnswer: q.answer };
    setEv(e);
    if (record) actions.answerQuestion(q.id, topicId, score, answer, category);
    onDone?.(e, answer);
  };
  const gradeable = !!(q.keyPoints?.length || q.keywords?.length || q.answer);

  return (
    <div className="space-y-4">
      {header}
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="chip capitalize">{q.type.replace("-", " ")}</span>
          <DiffBadge d={q.difficulty} />
          {q.provenance && q.provenance !== "source" && <ProvBadge p={q.provenance} />}
          {prog?.attempts ? <span className="text-[11px] text-mute">Best {prog.bestScore.toFixed(1)} · {prog.attempts} attempt{prog.attempts > 1 ? "s" : ""}</span> : null}
        </div>
        <h3 className={cn("h-display text-fg", compact ? "text-lg" : "text-xl sm:text-2xl")}>{q.prompt}</h3>
      </div>

      {!ev && (
        <>
          <textarea
            className="input min-h-[150px] resize-y font-sans leading-relaxed"
            placeholder="Type your answer as you'd say it in the interview…"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && answer.trim() && gradeable && submit()}
          />
          <div className="flex flex-wrap items-center gap-2">
            {gradeable ? (
              <Button variant="primary" onClick={submit} disabled={!answer.trim() || busy}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Submit
              </Button>
            ) : (
              <>
                <span className="text-xs text-mute">No model answer in your notes — self-assess:</span>
                {[3, 5, 7, 9].map((s) => (
                  <Button key={s} size="sm" onClick={() => selfGrade(s)}>{s === 3 ? "Couldn't" : s === 5 ? "Partly" : s === 7 ? "Mostly" : "Nailed it"}</Button>
                ))}
              </>
            )}
            {q.answer && (
              <Button variant="ghost" onClick={() => setRevealed((r) => !r)}>
                <Eye size={14} /> {revealed ? "Hide" : "Peek"} answer
              </Button>
            )}
            {gradeable && <span className="ml-auto hidden text-[11px] text-mute sm:inline"><span className="kbd">Ctrl ↵</span> submit</span>}
          </div>
          <AnimatePresence>
            {revealed && q.answer && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="panel-2 p-4"><Notes md={q.answer} /></div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {ev && <EvaluationView ev={ev} q={q} answer={answer} onRetry={() => setEv(null)} />}
    </div>
  );
}

export function EvaluationView({ ev, q, answer, onRetry }: { ev: Evaluation; q: Question; answer: string; onRetry?: () => void }) {
  const tone = ev.score >= 8 ? "text-ok" : ev.score >= 6 ? "text-cyan" : ev.score >= 4 ? "text-warn" : "text-danger";
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <div className="panel-2 flex flex-wrap items-center gap-5 p-4">
        <div>
          <div className="label">Score</div>
          <div className={cn("font-display text-4xl font-bold tabular-nums", tone)}>{ev.score.toFixed(1)}<span className="text-lg text-mute"> / 10</span></div>
        </div>
        <div className="text-xs text-mute">Evaluator: {ev.engine}</div>
        {onRetry && <Button size="sm" className="ml-auto" onClick={onRetry}>Try again</Button>}
      </div>
      {answer && (
        <details className="text-sm">
          <summary className="cursor-pointer text-mute">Your answer</summary>
          <p className="mt-2 whitespace-pre-wrap text-dim">{answer}</p>
        </details>
      )}
      {(ev.covered.length > 0 || ev.missing.length > 0) && (
        <ul className="space-y-1.5 text-sm">
          {ev.covered.map((c) => <li key={c} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-ok" /> <span className="text-dim">{c}</span></li>)}
          {ev.missing.map((c) => <li key={c} className="flex gap-2"><X size={15} className="mt-0.5 shrink-0 text-danger" /> <span className="text-dim">Missing: {c}</span></li>)}
        </ul>
      )}
      {ev.missedKeywords.length > 0 && (
        <div>
          <div className="label mb-2 !text-warn">Keywords you missed</div>
          <div className="flex flex-wrap gap-1.5">{ev.missedKeywords.map((k) => <span key={k} className="chip !border-warn/40 !text-warn">{k}</span>)}</div>
        </div>
      )}
      {ev.matchedKeywords.length > 0 && (
        <div className="flex flex-wrap gap-1.5">{ev.matchedKeywords.map((k) => <span key={k} className="chip !border-ok/30 !text-ok">✓ {k}</span>)}</div>
      )}
      {ev.notes && ev.notes.length > 0 && <ul className="space-y-1 text-xs text-mute">{ev.notes.map((n) => <li key={n}>· {n}</li>)}</ul>}
      {(ev.betterAnswer ?? q.answer) && (
        <div className="panel-2 border-violet/30 p-4">
          <div className="label mb-2 !text-violet">Better answer {q.provenance && q.provenance !== "source" ? "" : "· from your notes"}</div>
          <Notes md={(ev.betterAnswer ?? q.answer)!} />
        </div>
      )}
      {ev.followUp && <div className="text-sm"><span className="label !text-cyan">Likely follow-up</span><p className="mt-1 text-fg">“{ev.followUp}”</p></div>}
      {q.followUps && q.followUps.length > 1 && (
        <ul className="list-inside list-disc text-sm text-dim">{q.followUps.slice(1).map((f) => <li key={f}>{f}</li>)}</ul>
      )}
    </motion.div>
  );
}

export const TopicLink = ({ id, title }: { id: string; title: string }) => <Link to={`/topic/${id}`} className="text-xs text-mute hover:text-violet">{title} →</Link>;
