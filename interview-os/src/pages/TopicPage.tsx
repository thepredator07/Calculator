import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, ChevronDown, Clock, Mic, Pause, Play, Sparkles, Timer } from "lucide-react";
import { useContent } from "@/store/content";
import { actions, useUser } from "@/store/user";
import { useReadiness, useStudyTimer } from "@/hooks/useDerived";
import { availableTabs, nodeState, NODE_STATES, REVISION_TABS } from "@/engine/scoring/mastery";
import { Bar, Button, DiffBadge, Empty, Importance, NeedsContent, Panel, ProvBadge, Tabs } from "@/components/ui";
import { Mermaid } from "@/components/Mermaid";
import { Notes } from "@/components/Notes";
import { QuestionPractice } from "@/components/QuestionPractice";
import { ScenarioCard } from "@/components/ScenarioCard";
import { FlashcardDeck } from "@/components/FlashcardDeck";
import type { InterviewAnswers, Question, QuestionType, Topic } from "@/types/content";
import type { Rating } from "@/types/progress";
import { dueLabel, relativeDay } from "@/lib/date";
import { cn } from "@/lib/utils";

type TabId = (typeof REVISION_TABS)[number]["key"];

export default function TopicPage() {
  const { id = "" } = useParams();
  const ci = useContent();
  const t = ci.byId.get(id);
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as TabId) || "overview";
  useStudyTimer(t?.id);
  useEffect(() => {
    if (t) actions.viewSection(t.id, tab, t.category);
  }, [t, tab]);

  if (!t) return <Empty title="Topic not found">It may have been removed in the latest content import. Progress is kept and restored if it returns.</Empty>;
  const setTab = (k: TabId) => {
    const p = new URLSearchParams(params);
    p.set("tab", k);
    p.delete("k");
    setParams(p, { replace: true });
  };
  const avail = availableTabs(t);

  return (
    <div>
      <Link to="/topics" className="mb-4 inline-flex items-center gap-1.5 text-xs text-mute hover:text-fg">
        <ArrowLeft size={13} /> Topics
      </Link>
      <TopicHeader t={t} />
      <Tabs
        className="mt-6"
        value={tab}
        onChange={setTab}
        tabs={REVISION_TABS.map((x) => ({ id: x.key as TabId, label: x.label, disabled: !avail.includes(x.key), dot: !avail.includes(x.key) }))}
      />
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_320px]">
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="min-w-0">
          {tab === "overview" && <OverviewTab t={t} />}
          {tab === "interview" && <InterviewTab t={t} />}
          {tab === "keywords" && <KeywordsTab t={t} />}
          {tab === "flow" && <FlowTab t={t} />}
          {tab === "deep" && <DeepTab t={t} />}
          {tab === "production" && <ProductionTab t={t} />}
          {tab === "questions" && <QuestionsTab t={t} />}
          {tab === "flashcards" && (t.flashcards.length ? <FlashcardDeck cards={t.flashcards.map((f) => ({ ...f, topicId: t.id, topicTitle: t.title }))} categoryOf={() => t.category} /> : <NeedsContent what="flashcards" />)}
        </motion.div>
        <aside className="space-y-5">
          <RevisionStatus t={t} />
          <QuickCard t={t} />
          <RelatedTopics t={t} />
        </aside>
      </div>
    </div>
  );
}

function TopicHeader({ t }: { t: Topic }) {
  const r = useReadiness();
  const m = r.topics[t.id];
  const st = NODE_STATES.find((x) => x.id === nodeState(m))!;
  return (
    <header className="panel corner relative overflow-hidden p-5 sm:p-6">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="label !text-violet">{t.category}</span>
            <DiffBadge d={t.difficulty} />
            <Importance n={t.importance} />
            {t.interviewCritical && <span className="chip !border-danger/40 !text-danger">Interview critical</span>}
            {t.origin === "ai-generated" && <ProvBadge p="ai-generated" />}
          </div>
          <h1 className="h-display mt-2 text-3xl uppercase tracking-wide text-white sm:text-4xl">{t.title}</h1>
          {t.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{t.tags.map((x) => <span key={x} className="chip">{x}</span>)}</div>}
        </div>
        <div className="w-full max-w-[260px]">
          <div className="flex justify-between text-xs">
            <span className="font-mono uppercase tracking-wider" style={{ color: st.color }}>{st.label}</span>
            <span className="font-mono tabular-nums text-fg">{Math.round(m.mastery * 100)}% mastery</span>
          </div>
          <Bar value={m.mastery} tone="auto" className="mt-2" />
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-mute"><Clock size={11} /> ~{t.estimatedMinutes} min revision</div>
        </div>
      </div>
    </header>
  );
}

function SectionTitle({ children, prov }: { children: React.ReactNode; prov?: Parameters<typeof ProvBadge>[0]["p"] }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <h2 className="label !text-dim">{children}</h2>
      <ProvBadge p={prov} />
    </div>
  );
}

/* ── OVERVIEW ─────────────────────────────────────────────────────────── */
function OverviewTab({ t }: { t: Topic }) {
  if (!t.overview && !t.mainPoints.length) return <NeedsContent what="overview" />;
  return (
    <div className="space-y-6">
      <section className="panel p-5">
        <SectionTitle prov={t.provenance.overview}>What is it?</SectionTitle>
        {t.overview ? <Notes md={t.overview} className="text-[15px] [&_p]:text-fg/90" /> : <p className="text-sm text-mute">No overview in your notes.</p>}
      </section>
      {t.mainPoints.length > 0 && (
        <section className="panel p-5">
          <SectionTitle prov={t.provenance.mainPoints}>Main ideas</SectionTitle>
          <ul className="grid gap-2 md:grid-cols-2">
            {t.mainPoints.map((p, i) => {
              const [head, ...rest] = p.replace(/\*\*/g, "").split(/\s[—–]\s/);
              return (
                <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.025 }} className="panel-2 flex gap-3 p-3">
                  <span className="mt-0.5 font-mono text-[10px] text-violet">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-sm">
                    {rest.length ? <><b className="text-fg">{head}</b> <span className="text-dim">— {rest.join(" — ")}</span></> : <span className="text-fg/90">{head}</span>}
                  </span>
                </motion.li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ── INTERVIEW ────────────────────────────────────────────────────────── */
const LENGTHS: { k: keyof InterviewAnswers; label: string; secs: number }[] = [
  { k: "s15", label: "15 sec", secs: 15 },
  { k: "s30", label: "30 sec", secs: 30 },
  { k: "s60", label: "60 sec", secs: 60 },
  { k: "deep", label: "Deep answer", secs: 120 },
];
function InterviewTab({ t }: { t: Topic }) {
  const ia = t.interviewAnswers;
  const first = LENGTHS.find((l) => ia[l.k])?.k ?? "s30";
  const [k, setK] = useState<keyof InterviewAnswers>(first);
  const [rehearse, setRehearse] = useState(false);
  const [left, setLeft] = useState(0);
  const secs = LENGTHS.find((l) => l.k === k)!.secs;
  useEffect(() => {
    if (!rehearse) return;
    setLeft(secs);
    const iv = setInterval(() => setLeft((x) => (x <= 1 ? (clearInterval(iv), 0) : x - 1)), 1000);
    return () => clearInterval(iv);
  }, [rehearse, secs, k]);
  if (!Object.values(ia).some(Boolean)) return <NeedsContent what="interview answers" />;
  const text = ia[k];
  const words = text?.split(/\s+/).length ?? 0;
  return (
    <div className="space-y-5">
      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle prov={t.provenance.interviewAnswers}>How to say it in an interview</SectionTitle>
          <div className="flex flex-wrap gap-1.5">
            {LENGTHS.map((l) => (
              <Button key={l.k} size="sm" variant={k === l.k ? "primary" : "outline"} disabled={!ia[l.k]} onClick={() => (setK(l.k), setRehearse(false))}>
                {l.label}
              </Button>
            ))}
          </div>
        </div>
        <div className="relative mt-4">
          <AnimatePresence mode="wait">
            <motion.blockquote
              key={k + String(rehearse && left > 0)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={cn("border-l-2 border-violet pl-5 text-lg leading-relaxed text-fg sm:text-xl", rehearse && left > 0 && "select-none blur-md")}
            >
              “{text ?? "—"}”
            </motion.blockquote>
          </AnimatePresence>
          {rehearse && left > 0 && (
            <div className="absolute inset-0 grid place-items-center">
              <div className="text-center">
                <Mic className="mx-auto text-violet" />
                <div className="h-display mt-2 text-5xl tabular-nums text-white">{left}s</div>
                <div className="mt-1 text-sm text-dim">Say it out loud. The answer reveals when time is up.</div>
              </div>
            </div>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-xs text-mute">
          <span>{words} words · ~{Math.round((words / 150) * 60)}s at speaking pace</span>
          <Button size="sm" className="ml-auto" onClick={() => setRehearse((r) => !r)}>
            {rehearse && left > 0 ? <Pause size={13} /> : <Timer size={13} />} {rehearse && left > 0 ? "Stop" : "Rehearse"}
          </Button>
        </div>
      </section>
      {t.questions.some((q) => q.type === "behavioral") && (
        <p className="text-xs text-mute">Behavioral questions here pair with your <Link className="link" to="/projects">project stories</Link>.</p>
      )}
    </div>
  );
}

/* ── KEYWORDS ─────────────────────────────────────────────────────────── */
function KeywordsTab({ t }: { t: Topic }) {
  const [params] = useSearchParams();
  const [open, setOpen] = useState<string | null>(params.get("k"));
  if (!t.keywords.length) return <NeedsContent what="keywords" />;
  const sel = t.keywords.find((k) => k.term === open);
  return (
    <section className="panel p-5">
      <SectionTitle prov={t.provenance.keywords}>Keywords — {t.keywords.length}</SectionTitle>
      <div className="flex flex-wrap gap-2">
        {t.keywords.map((k, i) => (
          <motion.button
            key={k.term}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.015 }}
            onClick={() => setOpen(open === k.term ? null : k.term)}
            className={cn(
              "rounded border px-3 py-2 font-display text-[15px] font-medium transition-all",
              open === k.term ? "border-violet bg-violet/15 text-white shadow-glow" : "border-line bg-panel2 text-fg hover:border-violet/50",
              !k.definition && "opacity-70",
            )}
          >
            {k.term}
          </motion.button>
        ))}
      </div>
      <AnimatePresence>
        {sel && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="panel-2 mt-5 border-violet/40 p-4">
            <div className="h-display text-lg text-violet">{sel.term}</div>
            <p className="mt-1.5 text-dim">{sel.definition ?? "No definition in your notes yet — add “Term: definition” in the Keywords section."}</p>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="mt-4 text-xs text-mute">Click a keyword for its explanation. Dimmed keywords have no definition yet.</p>
    </section>
  );
}

/* ── FLOW ─────────────────────────────────────────────────────────────── */
function FlowTab({ t }: { t: Topic }) {
  if (!t.flowcharts.length) return <NeedsContent what="flowcharts (add arrow chains like “A → B → C” or a Flowchart section)" />;
  return (
    <div className="space-y-5">
      {t.flowcharts.map((f) => (
        <section key={f.id} className="panel p-5">
          <SectionTitle prov={t.provenance.flowcharts}>{f.title}</SectionTitle>
          {f.description && <p className="-mt-1 mb-3 text-xs text-mute">{f.description}</p>}
          <div className="overflow-x-auto"><Mermaid chart={f} /></div>
        </section>
      ))}
    </div>
  );
}

/* ── DEEP DIVE ────────────────────────────────────────────────────────── */
function DeepTab({ t }: { t: Topic }) {
  const notes = (t.extra?.sections as Record<string, string>) ?? {};
  const keys = Object.keys(notes);
  const [open, setOpen] = useState<Set<string>>(new Set(keys.slice(0, 2)));
  if (!t.examples.length && !t.traps.length && !keys.length) return <NeedsContent what="deep-dive material" />;
  return (
    <div className="space-y-5">
      {t.traps.length > 0 && (
        <section className="panel border-danger/30 p-5">
          <SectionTitle prov={t.provenance.traps}><AlertTriangle size={12} className="mr-1 inline text-danger" />Common traps · things NOT to say</SectionTitle>
          <ul className="space-y-2">
            {t.traps.map((x, i) => (
              <li key={i} className="flex gap-3 text-sm"><span className="text-danger">✗</span><span className="text-dim">{x}</span></li>
            ))}
          </ul>
        </section>
      )}
      {t.examples.map((e) => (
        <section key={e.id} className="panel p-5">
          <SectionTitle prov={t.provenance.examples}>{e.title}</SectionTitle>
          {e.code && <pre className="overflow-x-auto rounded border border-line bg-bg/70 p-4 font-mono text-[12.5px] leading-relaxed text-fg">{e.code}</pre>}
          {e.explanation && <Notes md={e.explanation} className="mt-3" />}
        </section>
      ))}
      {keys.length > 0 && (
        <section className="panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 className="label !text-dim">Concept notes · {keys.length}</h2>
            <button className="text-xs text-mute hover:text-fg" onClick={() => setOpen(open.size === keys.length ? new Set() : new Set(keys))}>{open.size === keys.length ? "Collapse all" : "Expand all"}</button>
          </div>
          {keys.map((k) => (
            <div key={k} className="border-b border-line last:border-0">
              <button className="flex w-full items-center justify-between px-5 py-3 text-left hover:bg-panel2/50" onClick={() => setOpen((o) => { const n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n; })}>
                <span className="font-display font-medium text-fg">{k}</span>
                <ChevronDown size={15} className={cn("text-mute transition-transform", open.has(k) && "rotate-180")} />
              </button>
              {open.has(k) && <div className="px-5 pb-4"><Notes md={notes[k]} /></div>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

/* ── PRODUCTION ───────────────────────────────────────────────────────── */
function ProductionTab({ t }: { t: Topic }) {
  const prodQs = t.questions.filter((q) => q.type === "production" || q.type === "debugging");
  if (!t.scenarios.length && !prodQs.length) return <NeedsContent what="production questions or real-world scenarios" />;
  return (
    <div className="space-y-5">
      {t.scenarios.map((s, i) => <ScenarioCard key={s.id} s={s} topicId={t.id} index={i} />)}
      {prodQs.length > 0 && (
        <Panel title={`Production questions · ${prodQs.length}`}>
          <ul className="divide-y divide-line">
            {prodQs.map((q) => (
              <li key={q.id}>
                <Link to={`/practice?q=${encodeURIComponent(q.id)}`} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-panel2/60">
                  <Sparkles size={14} className="shrink-0 text-warn" /> <span className="flex-1">{q.prompt}</span> <DiffBadge d={q.difficulty} />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

/* ── QUESTIONS ────────────────────────────────────────────────────────── */
function QuestionsTab({ t }: { t: Topic }) {
  const prog = useUser((s) => s.questions);
  const [active, setActive] = useState<Question | null>(null);
  const [type, setType] = useState<QuestionType | "all">("all");
  const types = useMemo(() => [...new Set(t.questions.map((q) => q.type))], [t]);
  if (!t.questions.length) return <NeedsContent what="practice questions" />;
  const list = t.questions.filter((q) => type === "all" || q.type === type);
  if (active)
    return (
      <div className="panel p-5">
        <button className="mb-4 inline-flex items-center gap-1 text-xs text-mute hover:text-fg" onClick={() => setActive(null)}><ArrowLeft size={12} /> All questions</button>
        <QuestionPractice q={active} topicId={t.id} category={t.category} />
        <div className="mt-5 flex justify-end">
          {(() => {
            const i = list.findIndex((q) => q.id === active.id);
            const next = list[i + 1];
            return next ? <Button onClick={() => setActive(next)}>Next question <Play size={12} /></Button> : null;
          })()}
        </div>
      </div>
    );
  return (
    <Panel
      title={`Questions · ${t.questions.length}`}
      action={
        <select className="input !h-7 !w-auto !py-0 text-xs" value={type} onChange={(e) => setType(e.target.value as QuestionType | "all")}>
          <option value="all">All types</option>
          {types.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      }
    >
      <ul className="divide-y divide-line">
        {list.map((q, i) => {
          const p = prog[q.id];
          return (
            <li key={q.id}>
              <button onClick={() => setActive(q)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-panel2/60">
                <span className="font-mono text-[10px] text-mute">{String(i + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-fg">{q.prompt}</span>
                  <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-wider text-mute">{q.type}{q.answer ? " · model answer" : ""}{q.tags?.includes("follow-up ladder") ? " · follow-up ladder" : ""}</span>
                </span>
                {q.provenance === "derived" && <ProvBadge p="derived" compact />}
                {p ? <span className={cn("font-mono text-xs tabular-nums", p.bestScore >= 7 ? "text-ok" : p.bestScore >= 5 ? "text-warn" : "text-danger")}>{p.bestScore.toFixed(1)}</span> : <span className="font-mono text-xs text-line">—</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* ── SIDEBAR ──────────────────────────────────────────────────────────── */
const RATE: { r: Rating; label: string; cls: string }[] = [
  { r: "again", label: "Again", cls: "hover:border-danger hover:text-danger" },
  { r: "hard", label: "Hard", cls: "hover:border-warn hover:text-warn" },
  { r: "good", label: "Good", cls: "hover:border-cyan hover:text-cyan" },
  { r: "easy", label: "Easy", cls: "hover:border-ok hover:text-ok" },
  { r: "mastered", label: "Mastered", cls: "hover:border-violet hover:text-violet" },
];
function RevisionStatus({ t }: { t: Topic }) {
  const tp = useUser((s) => s.topics[t.id]);
  const srsCfg = useUser((s) => s.settings.srs);
  const m = useReadiness().topics[t.id];
  const needs = (tp?.confidence ?? 0) < 6 || (tp?.srs && dueLabel(tp.srs.due).startsWith("Overdue"));
  return (
    <Panel title="Revision status" corner>
      <div className="space-y-3 p-4 text-sm">
        <Row k="Confidence" v={`${(tp?.confidence ?? 0).toFixed(1)}/10`} />
        <Row k="Last revised" v={relativeDay(tp?.lastRevised)} />
        <Row k="Next revision" v={dueLabel(tp?.srs?.due)} />
        <Row k="Revisions" v={tp?.revisions ?? 0} />
        <Row k="Mistakes" v={tp?.mistakeCount ?? 0} />
        <Row k="Time spent" v={`${tp?.minutes ?? 0} min`} />
        {tp && tp.revisions > 0 && needs && <div className="flex items-center gap-2 rounded border border-warn/40 bg-warn/5 px-3 py-2 text-xs text-warn"><AlertTriangle size={13} /> Needs attention</div>}
        <div className="space-y-1.5 border-t border-line pt-3 text-xs">
          <div className="label mb-1">Mastery breakdown</div>
          {(["coverage", "confidence", "questions", "retention"] as const).map((k) => (
            <div key={k} className="grid grid-cols-[80px_1fr_34px] items-center gap-2">
              <span className="capitalize text-mute">{k}</span>
              <Bar value={m[k]} height={3} tone="cyan" />
              <span className="text-right font-mono tabular-nums text-dim">{Math.round(m[k] * 100)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-line p-4">
        <div className="label mb-2">Complete revision — how well did you recall it?</div>
        <div className="grid grid-cols-5 gap-1.5">
          {RATE.map((x) => (
            <button key={x.r} title={`Next review in ${srsCfg[x.r]}+ days`} onClick={() => actions.reviseTopic(t.id, x.r, t.category)} className={cn("rounded border border-line bg-panel2 py-2 font-mono text-[9.5px] uppercase tracking-wide text-dim transition-colors", x.cls)}>
              {x.label}
            </button>
          ))}
        </div>
      </div>
    </Panel>
  );
}
const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between gap-3"><span className="text-mute">{k}</span><span className="font-mono text-fg">{v}</span></div>
);

function QuickCard({ t }: { t: Topic }) {
  if (!t.quickRevision.length) return null;
  return (
    <section className="panel corner border-cyan/30 p-4 shadow-glow-cyan">
      <div className="mb-3 flex items-center justify-between">
        <span className="label !text-cyan">10-second revision</span>
        <ProvBadge p={t.provenance.quickRevision} compact />
      </div>
      <div className="h-display mb-2 text-sm uppercase tracking-widest text-white">{t.title}</div>
      <div className="space-y-0.5">
        {t.quickRevision.map((x, i) => (
          <div key={i}>
            {i > 0 && <div className="py-0.5 text-center font-mono text-xs text-cyan/60">+</div>}
            <div className="text-center text-[13px] text-fg">{x}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function RelatedTopics({ t }: { t: Topic }) {
  const ci = useContent();
  const rel = [...new Set([...t.relatedTopics, ...(t.parent ? [t.parent] : []), ...ci.content.topics.filter((x) => x.parent === t.id).map((x) => x.id)])].map((id) => ci.byId.get(id)).filter(Boolean) as Topic[];
  if (!rel.length) return null;
  return (
    <Panel title="Related topics">
      <ul className="divide-y divide-line">
        {rel.map((r) => (
          <li key={r.id}><Link to={`/topic/${r.id}`} className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-panel2/60"><span>{r.title}</span><span className="label">{r.category}</span></Link></li>
        ))}
      </ul>
    </Panel>
  );
}
