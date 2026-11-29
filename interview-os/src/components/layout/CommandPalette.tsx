import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BookOpen, Command, Dices, FileQuestion, Flame, FolderKanban, Hash, Layers, ListChecks, Search, Skull, Target, Zap } from "lucide-react";
import { useContent } from "@/store/content";
import { useUser } from "@/store/user";
import { buildIndex, search, type SearchItem } from "@/engine/search/search";
import { NAV } from "./nav";
import { cn, pick } from "@/lib/utils";
import { randomRevision } from "@/lib/random";

const KIND_ICON = { topic: BookOpen, keyword: Hash, question: FileQuestion, scenario: Flame, flashcard: Layers, point: ListChecks, project: FolderKanban } as const;

interface Cmd {
  id: string;
  label: string;
  hint?: string;
  icon: typeof Search;
  run: () => void;
}

let openPalette: (q?: string) => void = () => {};
export const showPalette = (q?: string) => openPalette(q);

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const nav = useNavigate();
  const ci = useContent();
  const projects = useUser((s) => s.projects);
  const index = useMemo(() => buildIndex(ci, projects), [ci, projects]);
  const input = useRef<HTMLInputElement>(null);

  openPalette = (init?: string) => {
    setQ(init ?? "");
    setOpen(true);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        setQ("");
      } else if (e.key === "/" && !/input|textarea/i.test((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 10);
    setSel(0);
  }, [open, q]);

  const go = (to: string) => {
    setOpen(false);
    nav(to);
  };

  const commands: Cmd[] = useMemo(
    () => [
      { id: "dash", label: "Go to Dashboard", icon: Command, run: () => go("/") },
      { id: "topics", label: "Search Topics", icon: BookOpen, run: () => go("/topics") },
      { id: "quest", label: "Start Today's Quest", icon: Zap, run: () => go("/?quest=1") },
      { id: "boss", label: "Start Boss Battle", icon: Skull, run: () => go("/boss") },
      { id: "weak", label: "Open Weak Areas", icon: Target, run: () => go("/weakness") },
      { id: "rq", label: "Random Question", icon: Dices, run: () => { const x = pick(ci.questions); x && go(`/practice?q=${encodeURIComponent(x.id)}`); } },
      { id: "rs", label: "Random Production Scenario", icon: Flame, run: () => { const x = pick(ci.scenarios); x && go(`/production?s=${encodeURIComponent(x.id)}`); } },
      { id: "fc", label: "Start Flashcards", icon: Layers, run: () => go("/flashcards") },
      { id: "due", label: "Review Due Topics", icon: ListChecks, run: () => go("/topics?filter=due") },
      { id: "random", label: "Random Revision", hint: "topic / keyword / question / scenario / card", icon: Dices, run: () => go(randomRevision(ci)) },
      { id: "tomorrow", label: "Interview Tomorrow Mode", icon: Zap, run: () => go("/tomorrow") },
      ...NAV.flatMap((g) => g.items).map((i) => ({ id: "nav" + i.to, label: `Open ${i.label}`, icon: i.icon, run: () => go(i.to) })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ci],
  );

  const ql = q.toLowerCase().trim();
  const cmdMatches = commands.filter((c) => !ql || c.label.toLowerCase().includes(ql)).slice(0, ql ? 6 : 11);
  const results: SearchItem[] = ql.length >= 2 ? search(index, q, 30) : [];
  const flat: { kind: "cmd" | "res"; c?: Cmd; r?: SearchItem }[] = [...cmdMatches.map((c) => ({ kind: "cmd" as const, c })), ...results.map((r) => ({ kind: "res" as const, r }))];

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") (e.preventDefault(), setSel((s) => Math.min(flat.length - 1, s + 1)));
    if (e.key === "ArrowUp") (e.preventDefault(), setSel((s) => Math.max(0, s - 1)));
    if (e.key === "Enter") {
      const it = flat[sel];
      if (it?.c) it.c.run();
      if (it?.r) go(it.r.link);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-3 pt-[10vh] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
          <motion.div
            className="panel w-full max-w-2xl overflow-hidden !bg-panel shadow-glow"
            initial={{ y: -12, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: -12, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search size={16} className="text-violet" />
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Search everything or type a command…" className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-mute" />
              <span className="kbd">ESC</span>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-2">
              {cmdMatches.length > 0 && <div className="label px-2 py-1.5">Commands</div>}
              {cmdMatches.map((c, i) => (
                <Row key={c.id} active={sel === i} onClick={c.run} onHover={() => setSel(i)} icon={c.icon} title={c.label} sub={c.hint} />
              ))}
              {results.length > 0 && <div className="label px-2 py-1.5 pt-3">Results · {results.length}</div>}
              {results.map((r, j) => {
                const i = cmdMatches.length + j;
                return <Row key={r.kind + r.link + j} active={sel === i} onClick={() => go(r.link)} onHover={() => setSel(i)} icon={KIND_ICON[r.kind]} title={r.title} sub={`${r.kind} · ${r.subtitle}`} />;
              })}
              {ql.length >= 2 && !results.length && !cmdMatches.length && <div className="p-6 text-center text-sm text-mute">No matches for “{q}”.</div>}
            </div>
            <div className="flex gap-4 border-t border-line px-4 py-2 text-[11px] text-mute">
              <span><span className="kbd">↑↓</span> navigate</span>
              <span><span className="kbd">↵</span> open</span>
              <span><span className="kbd">Ctrl K</span> toggle</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({ active, onClick, onHover, icon: Icon, title, sub }: { active: boolean; onClick: () => void; onHover: () => void; icon: typeof Search; title: string; sub?: string }) {
  return (
    <button onClick={onClick} onMouseMove={onHover} className={cn("flex w-full items-center gap-3 rounded px-2.5 py-2 text-left", active ? "bg-violet/15 text-fg" : "text-dim")}>
      <Icon size={15} className={active ? "text-violet" : "text-mute"} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{title}</span>
        {sub && <span className="block truncate text-[11px] capitalize text-mute">{sub}</span>}
      </span>
      {active && <ArrowRight size={14} className="text-violet" />}
    </button>
  );
}
