import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Shuffle } from "lucide-react";
import { useContent } from "@/store/content";
import { useUser } from "@/store/user";
import { QuestionPractice } from "@/components/QuestionPractice";
import { Button, Empty, PageHeader } from "@/components/ui";
import { Pill } from "./Topics";
import { QUESTION_TYPES, type QuestionRef } from "@/types/content";
import { isDue } from "@/engine/revision/srs";
import { seeded } from "@/lib/date";
import { shuffle } from "@/lib/utils";

const MODES = [
  { id: "smart", label: "Smart queue" },
  { id: "due", label: "Due" },
  { id: "weak", label: "Failed / weak" },
  { id: "new", label: "Unanswered" },
  { id: "random", label: "Random" },
] as const;

export default function Practice() {
  const ci = useContent();
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const focus = params.get("q");
  const [cat, setCat] = useState(params.get("category") ?? "all");
  const [type, setType] = useState(params.get("type") ?? "all");
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("smart");
  const [seed, setSeed] = useState(() => String(Date.now()));
  const [i, setI] = useState(0);

  const queue: QuestionRef[] = useMemo(() => {
    if (focus) {
      const q = ci.questions.find((x) => x.id === focus);
      return q ? [q, ...ci.questions.filter((x) => x.topicId === q.topicId && x.id !== q.id)] : [];
    }
    let qs = ci.questions.filter((q) => (cat === "all" || q.category === cat) && (type === "all" || q.type === type));
    const p = user.questions;
    if (mode === "due") qs = qs.filter((q) => isDue(p[q.id]?.srs));
    if (mode === "weak") qs = qs.filter((q) => p[q.id] && (p[q.id].bestScore < 6 || p[q.id].failures > 0));
    if (mode === "new") qs = qs.filter((q) => !p[q.id]);
    if (mode === "random") return shuffle(qs, seeded(seed));
    if (mode === "smart") {
      const score = (q: QuestionRef) => {
        const x = p[q.id];
        if (!x) return 2 + (q.provenance === "derived" ? -0.5 : 0);
        return (isDue(x.srs) ? 3 : 0) + (10 - x.bestScore) / 4 + x.failures * 0.5;
      };
      return shuffle(qs, seeded(seed)).sort((a, b) => score(b) - score(a));
    }
    return qs;
  }, [ci, user.questions, cat, type, mode, seed, focus]);

  const q = queue[Math.min(i, queue.length - 1)];
  const cats = [...new Set(ci.questions.map((x) => x.category))];

  return (
    <div>
      <PageHeader kicker="Practice mode" title="Answer like it's the real interview" actions={<Button onClick={() => (setSeed(String(Date.now())), setI(0))}><Shuffle size={14} /> Reshuffle</Button>}>
        Type your answer, submit, and get scored against the key points and keywords in your notes. Scores feed your mastery and spaced revision.
      </PageHeader>
      {!focus && (
        <div className="mb-5 space-y-2">
          <div className="flex flex-wrap gap-1.5">{MODES.map((m) => <Pill key={m.id} active={mode === m.id} tone="cyan" onClick={() => (setMode(m.id), setI(0))}>{m.label}</Pill>)}</div>
          <div className="flex flex-wrap gap-2">
            <select className="input !w-auto" value={cat} onChange={(e) => (setCat(e.target.value), setI(0))}>
              <option value="all">All categories</option>
              {cats.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select className="input !w-auto" value={type} onChange={(e) => (setType(e.target.value), setI(0))}>
              <option value="all">All types</option>
              {QUESTION_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
        </div>
      )}
      {focus && <button className="mb-4 inline-flex items-center gap-1 text-xs text-mute hover:text-fg" onClick={() => setParams({})}><ArrowLeft size={12} /> Full practice queue</button>}
      {q ? (
        <div className="panel p-5 sm:p-6">
          <QuestionPractice
            q={q}
            topicId={q.topicId}
            category={q.category}
            header={
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <span className="label !text-violet">Question {Math.min(i, queue.length - 1) + 1} / {queue.length}</span>
                <Link to={`/topic/${q.topicId}`} className="text-xs text-mute hover:text-violet">{q.topicTitle} →</Link>
              </div>
            }
          />
          <div className="mt-6 flex justify-between border-t border-line pt-4">
            <Button variant="ghost" disabled={i === 0} onClick={() => setI((x) => Math.max(0, x - 1))}><ArrowLeft size={13} /> Prev</Button>
            <Button disabled={i >= queue.length - 1} onClick={() => setI((x) => x + 1)}>Next <ArrowRight size={13} /></Button>
          </div>
        </div>
      ) : (
        <Empty title="Queue empty">No questions match this filter{mode === "due" ? " — nothing is due" : ""}.</Empty>
      )}
    </div>
  );
}
