import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, CheckSquare, Clock, Dices, Flame, Gauge, GitBranch, Layers, Skull, Square, Swords, Target, Zap } from "lucide-react";
import { useContent } from "@/store/content";
import { useUser } from "@/store/user";
import { usePlayer, useQuests, useReadiness } from "@/hooks/useDerived";
import { BlockBar, Button, DiffBadge, Panel, ProvBadge, Ring, Stat } from "@/components/ui";
import { tierLabel, RANKS } from "@/engine/progress/levels";
import { currentStreak, lastNDays, lifetimeStats, longestStreak } from "@/engine/progress/streak";
import { dayKey, diffDays, dueLabel } from "@/lib/date";
import { fmt, cn } from "@/lib/utils";
import { randomRevision } from "@/lib/random";

export default function Dashboard() {
  const user = useUser();
  const ci = useContent();
  const p = usePlayer();
  const r = useReadiness();
  const q = useQuests();
  const nav = useNavigate();
  const [params] = useSearchParams();
  useEffect(() => {
    if (params.get("quest") && q.main) nav(`/topic/${q.main.topic.id}`);
  }, [params, q.main, nav]);

  const today = dayKey();
  const due = ci.content.topics
    .map((t) => ({ t, s: user.topics[t.id]?.srs }))
    .filter((x) => x.s && diffDays(x.s.due, today) >= 0)
    .sort((a, b) => a.s!.due.localeCompare(b.s!.due));
  const notStarted = ci.content.topics.filter((t) => !r.topics[t.id].started);
  const todayXp = user.days[today]?.xp ?? 0;
  const goal = user.settings.dailyGoalXp;

  return (
    <div className="space-y-5">
      {/* HERO */}
      <section className="panel corner relative overflow-hidden p-5 sm:p-7">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <div className="label !text-cyan">System online · {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}</div>
            <h1 className="h-display mt-2 text-2xl uppercase tracking-wide text-white sm:text-4xl">
              Welcome back, <span className="glow-text text-violet">{user.settings.playerName}</span>
            </h1>
            <div className="mt-2 font-mono text-xs uppercase tracking-[0.2em] text-dim">Backend engineer level: <span className="text-fg">{tierLabel(r.overall)}</span></div>

            <div className="mt-6 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
              <div className="flex items-center gap-4">
                <div className="grid h-16 w-16 place-items-center rounded border-2 font-display text-2xl font-bold shadow-glow" style={{ color: p.rank.color, borderColor: p.rank.color }}>
                  {p.rank.id}
                </div>
                <div>
                  <div className="label">Current rank</div>
                  <div className="font-display text-lg font-semibold" style={{ color: p.rank.color }}>{p.rank.title}</div>
                  {p.next && <div className="text-[11px] text-mute">Next: {p.next.id} · LV {p.next.minLevel} + {Math.round(p.next.minReadiness * 100)}% readiness</div>}
                </div>
              </div>
              <div className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <BlockBar value={p.progress} blocks={14} className="text-base sm:text-lg" />
                  <span className="font-display text-lg font-semibold text-fg">Level {p.level}</span>
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs">
                  <span className="text-dim">XP <span className="text-violet">{fmt(p.into)}</span> / {fmt(p.needed)}</span>
                  <span className="text-dim">Total <span className="text-fg">{fmt(user.xp)}</span></span>
                  <span className="text-dim">Today <span className="text-cyan">+{todayXp}</span> / {goal}</span>
                </div>
              </div>
            </div>
          </div>
          <Link to="/readiness" className="flex items-center gap-5 justify-self-start lg:justify-self-end">
            <Ring value={r.overall} size={136}>
              <div>
                <div className="font-display text-3xl font-bold tabular-nums text-fg">{Math.round(r.overall * 100)}%</div>
                <div className="label mt-0.5 !text-[9px]">Preparation</div>
              </div>
            </Ring>
          </Link>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* TODAY'S QUEST */}
        {q.main ? (
          <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="panel relative overflow-hidden border-violet/40 p-5 shadow-glow">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet/20 blur-3xl" />
            <div className="label !text-violet">Today's quest</div>
            <div className="mt-3 flex items-start gap-3">
              <Swords className="mt-1 shrink-0 text-violet" size={22} />
              <div className="min-w-0">
                <h2 className="h-display text-2xl text-white">{q.main.topic.title}</h2>
                <p className="mt-1 text-dim">{q.main.focus}</p>
                <p className="mt-1 text-xs text-mute">{q.main.reason}</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-4 border-y border-line py-3">
              <Stat label="Difficulty" value={<DiffBadge d={q.main.topic.difficulty} />} />
              <Stat label="Est. time" value={<span className="text-base">{q.main.topic.estimatedMinutes} min</span>} />
              <Stat label="Reward" value={<span className="text-base text-violet">+{q.main.xp} XP</span>} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="primary" size="lg" onClick={() => nav(`/topic/${q.main!.topic.id}`)}>
                <Zap size={14} /> Start quest
              </Button>
              <Button size="lg" onClick={() => nav(randomRevision(ci))}>
                <Dices size={14} /> Random revision
              </Button>
            </div>
          </motion.section>
        ) : (
          <Panel title="Today's quest" className="p-5">
            <p className="text-dim">No topics yet — import your revision document.</p>
          </Panel>
        )}

        {/* DAILY QUESTS */}
        <Panel title="Today's quests" action={<span className="font-mono text-xs text-violet">+{q.xpAvailable} XP available</span>}>
          <ul className="divide-y divide-line">
            {q.quests.map((x) => (
              <li key={x.id}>
                <Link to={x.link} className="flex items-center gap-3 px-4 py-3 hover:bg-panel2/60">
                  {x.claimed || x.done ? <CheckSquare size={16} className="shrink-0 text-ok" /> : <Square size={16} className="shrink-0 text-mute" />}
                  <div className="min-w-0 flex-1">
                    <div className={cn("truncate text-sm", x.claimed ? "text-mute line-through" : "text-fg")}>{x.label}</div>
                    {x.target > 1 && (
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1 flex-1 overflow-hidden rounded bg-line">
                          <div className="h-full bg-cyan" style={{ width: `${(x.progress / x.target) * 100}%` }} />
                        </div>
                        <span className="font-mono text-[10px] text-mute">{x.progress}/{x.target}</span>
                      </div>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-violet">+{x.xp}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <StreakCard />

        <Panel title="Readiness by domain" action={<Link to="/readiness" className="link text-xs">Formula</Link>}>
          <div className="space-y-2.5 p-4">
            {[...r.categories].sort((a, b) => b.readiness - a.readiness).slice(0, 7).map((c) => (
              <div key={c.id} className="grid grid-cols-[110px_1fr_40px] items-center gap-3 text-sm">
                <span className="truncate text-dim">{c.label}</span>
                <div className="h-1.5 overflow-hidden rounded bg-line">
                  <motion.div className="h-full" initial={{ width: 0 }} animate={{ width: `${c.readiness * 100}%` }} style={{ background: c.readiness < 0.5 ? "rgb(var(--danger))" : c.readiness < 0.7 ? "rgb(var(--warn))" : "rgb(var(--cyan))" }} />
                </div>
                <span className="text-right font-mono text-xs tabular-nums">{Math.round(c.readiness * 100)}%</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title={`Due for revision · ${due.length}`} action={<Link to="/topics?filter=due" className="link text-xs">All</Link>}>
          {due.length ? (
            <ul className="divide-y divide-line">
              {due.slice(0, 6).map(({ t, s }) => (
                <li key={t.id}>
                  <Link to={`/topic/${t.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-panel2/60">
                    <span className="truncate">{t.title}</span>
                    <span className={cn("shrink-0 font-mono text-[11px]", diffDays(s!.due, today) > 0 ? "text-danger" : "text-warn")}>{dueLabel(s!.due)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-4 text-sm text-dim">
              Nothing due. {notStarted.length > 0 && <>You have <b className="text-fg">{notStarted.length}</b> topics not started — <Link className="link" to="/topics?filter=not-started">start one</Link>.</>}
            </div>
          )}
        </Panel>
      </div>

      {/* Dashboards grid */}
      <section>
        <div className="label mb-3">Dashboards</div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { to: "/topics", label: "Knowledge", icon: Layers, sub: `${ci.content.topics.length} topics` },
            { to: "/interview", label: "Interview", icon: Swords, sub: `${ci.questions.length} questions` },
            { to: "/production", label: "Production", icon: Flame, sub: `${ci.scenarios.length} scenarios` },
            { to: "/weakness", label: "Weak areas", icon: Target, sub: "Needs work" },
            { to: "/skills", label: "Skill tree", icon: GitBranch, sub: "Progression" },
            { to: "/boss", label: "Boss battles", icon: Skull, sub: `${user.bosses.length} fought` },
          ].map((d) => (
            <Link key={d.to} to={d.to} className="panel group p-3.5 hover:border-violet/50">
              <d.icon size={17} className="text-mute group-hover:text-violet" />
              <div className="mt-3 text-sm font-medium text-fg">{d.label}</div>
              <div className="text-[11px] text-mute">{d.sub}</div>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <ContentVersionCard />
        <Panel title="Rank ladder">
          <div className="grid grid-cols-4 gap-2 p-4 sm:grid-cols-8">
            {RANKS.map((rk, i) => (
              <div key={rk.id} className={cn("rounded border p-2 text-center", i <= p.idx ? "border-violet/40 bg-violet/5" : "border-line opacity-50")} title={`${rk.title} — LV ${rk.minLevel} & ${Math.round(rk.minReadiness * 100)}% readiness`}>
                <div className="font-display text-sm font-bold" style={{ color: i <= p.idx ? rk.color : undefined }}>{rk.id}</div>
                <div className="mt-0.5 truncate text-[9px] text-mute">{rk.title}</div>
              </div>
            ))}
          </div>
          <p className="px-4 pb-4 text-xs text-mute">Ranks need both level (XP) and measured readiness — grinding XP alone won't rank you up.</p>
        </Panel>
      </div>
    </div>
  );
}

function StreakCard() {
  const user = useUser();
  const days = lastNDays(7);
  const st = lifetimeStats(user);
  const streak = currentStreak(user);
  return (
    <Panel title="Streak">
      <div className="p-4">
        <div className="flex items-center gap-2">
          <Flame className={streak ? "text-warn drop-shadow-[0_0_8px_rgb(var(--warn))]" : "text-mute"} />
          <span className="h-display text-2xl">{streak} day streak</span>
        </div>
        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
          {days.map((d) => {
            const active = (user.days[d]?.actions ?? 0) > 0;
            const [y, m, dd] = d.split("-").map(Number);
            return (
              <div key={d}>
                <div className="text-[10px] text-mute">{new Date(y, m - 1, dd).toLocaleDateString(undefined, { weekday: "short" })}</div>
                <div className={cn("mt-1 grid h-8 place-items-center rounded border font-mono text-xs", active ? "border-warn/50 bg-warn/10 text-warn" : "border-line text-line")}>{active ? "✓" : "·"}</div>
              </div>
            );
          })}
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs">
          <Stat label="Longest" value={<span className="text-base">{longestStreak(user)}d</span>} />
          <Stat label="Sessions" value={<span className="text-base">{st.sessions}</span>} />
          <Stat label="Revision time" value={<span className="text-base"><Clock size={12} className="mr-1 inline text-mute" />{(st.minutes / 60).toFixed(1)}h</span>} />
          <Stat label="Questions solved" value={<span className="text-base">{st.questionsSolved}</span>} />
        </dl>
      </div>
    </Panel>
  );
}

function ContentVersionCard() {
  const ci = useContent();
  const last = ci.history[ci.history.length - 1];
  const ai = ci.content.topics.filter((t) => t.origin === "ai-generated").length;
  return (
    <Panel title="Content version" action={<Link to="/import" className="link text-xs">Import</Link>}>
      <div className="grid grid-cols-3 gap-4 p-4">
        <Stat label="Version" value={ci.content.meta.version} sub={ci.source === "imported" ? "imported" : "bundled"} />
        <Stat label="Last updated" value={<span className="text-base">{new Date(ci.content.meta.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span>} />
        <Stat label="Topics" value={ci.content.topics.length} sub={ai ? `${ai} AI starter` : "all yours"} />
      </div>
      {(last?.newTopics.length || last?.updatedTopics.length) ? (
        <div className="space-y-1.5 border-t border-line px-4 py-3 text-xs">
          {last.newTopics.length > 0 && <div><span className="text-ok">New:</span> <span className="text-dim">{last.newTopics.slice(0, 6).join(", ")}{last.newTopics.length > 6 && ` +${last.newTopics.length - 6}`}</span></div>}
          {last.updatedTopics.length > 0 && <div><span className="text-warn">Updated:</span> <span className="text-dim">{last.updatedTopics.join(", ")}</span></div>}
        </div>
      ) : null}
      {ai > 0 && (
        <div className="flex items-center gap-2 border-t border-line px-4 py-2.5 text-xs text-mute">
          <ProvBadge p="ai-generated" /> Supplementary topics are badged; hide them in <Link to="/settings" className="link">Settings</Link>.
        </div>
      )}
      <div className="border-t border-line px-4 py-2.5 text-right">
        <Link to="/readiness" className="inline-flex items-center gap-1 text-xs text-mute hover:text-violet">
          <Gauge size={12} /> How readiness is calculated <ArrowRight size={12} />
        </Link>
      </div>
    </Panel>
  );
}
