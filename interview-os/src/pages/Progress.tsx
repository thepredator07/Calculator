import { useMemo } from "react";
import { Area, AreaChart, Bar as RBar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, Lock } from "lucide-react";
import { useUser } from "@/store/user";
import { usePlayer } from "@/hooks/useDerived";
import { BlockBar, PageHeader, Panel, Stat } from "@/components/ui";
import { currentStreak, lastNDays, lifetimeStats, longestStreak } from "@/engine/progress/streak";
import { ACHIEVEMENTS } from "@/engine/progress/achievements";
import { fmt, cn } from "@/lib/utils";

const tip = { contentStyle: { background: "rgb(var(--panel))", border: "1px solid rgb(var(--line))", borderRadius: 4, fontSize: 12 }, labelStyle: { color: "rgb(var(--dim))" } };

export default function Progress() {
  const user = useUser();
  const p = usePlayer();
  const st = lifetimeStats(user);
  const days = lastNDays(30);
  const data = days.map((d) => ({ day: d.slice(5), xp: user.days[d]?.xp ?? 0, min: user.days[d]?.minutes ?? 0 }));
  const byKind = useMemo(() => {
    const m: Record<string, number> = {};
    user.xpLog.forEach((e) => (m[e.kind] = (m[e.kind] ?? 0) + e.amount));
    return Object.entries(m).map(([kind, xp]) => ({ kind, xp })).sort((a, b) => b.xp - a.xp);
  }, [user.xpLog]);
  const heat = lastNDays(84);

  return (
    <div className="space-y-5">
      <PageHeader kicker="Progress dashboard" title="Progression">Every number here comes from your activity log.</PageHeader>
      <div className="panel grid grid-cols-2 gap-5 p-5 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Level" value={p.level} sub={<BlockBar value={p.progress} blocks={8} />} />
        <Stat label="Rank" value={<span style={{ color: p.rank.color }}>{p.rank.id}</span>} sub={p.rank.title} />
        <Stat label="Total XP" value={fmt(user.xp)} />
        <Stat label="Streak" value={`${currentStreak(user)}d`} sub={`Longest ${longestStreak(user)}d`} />
        <Stat label="Study time" value={`${(st.minutes / 60).toFixed(1)}h`} sub={`${st.sessions} sessions`} />
        <Stat label="Solved" value={st.questionsSolved} sub={`${st.scenarios} scenarios · ${st.bosses} bosses`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="XP — last 30 days">
          <div className="h-56 p-3">
            <ResponsiveContainer>
              <AreaChart data={data}>
                <defs><linearGradient id="xpg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgb(var(--violet))" stopOpacity={0.5} /><stop offset="100%" stopColor="rgb(var(--violet))" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: "rgb(var(--mute))", fontSize: 10 }} interval={4} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "rgb(var(--mute))", fontSize: 10 }} axisLine={false} tickLine={false} width={32} />
                <Tooltip {...tip} />
                <Area dataKey="xp" stroke="rgb(var(--violet))" fill="url(#xpg)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="XP by activity">
          <div className="h-56 p-3">
            <ResponsiveContainer>
              <BarChart data={byKind} layout="vertical">
                <XAxis type="number" hide />
                <YAxis dataKey="kind" type="category" tick={{ fill: "rgb(var(--dim))", fontSize: 11 }} width={78} axisLine={false} tickLine={false} />
                <Tooltip {...tip} cursor={{ fill: "rgb(var(--line) / .3)" }} />
                <RBar dataKey="xp" fill="rgb(var(--cyan))" radius={[0, 2, 2, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
      <Panel title="Activity — 12 weeks">
        <div className="overflow-x-auto p-4">
          <div className="grid w-max grid-flow-col grid-rows-7 gap-1">
            {heat.map((d) => {
              const x = user.days[d]?.xp ?? 0;
              const lvl = x === 0 ? 0 : x < 60 ? 1 : x < 150 ? 2 : x < 300 ? 3 : 4;
              return <div key={d} title={`${d}: ${x} XP`} className="h-3.5 w-3.5 rounded-[2px]" style={{ background: lvl ? `rgb(var(--violet) / ${0.2 + lvl * 0.2})` : "rgb(var(--line) / .5)" }} />;
            })}
          </div>
        </div>
      </Panel>
      <Panel title={`Achievements · ${Object.keys(user.achievements).length}/${ACHIEVEMENTS.length}`}>
        <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {ACHIEVEMENTS.map((a) => {
            const got = user.achievements[a.id];
            return (
              <div key={a.id} className={cn("flex items-center gap-3 rounded border p-3", got ? "border-violet/40 bg-violet/5" : "border-line opacity-55")}>
                {got ? <Award size={18} className="shrink-0 text-violet" /> : <Lock size={16} className="shrink-0 text-mute" />}
                <div className="min-w-0"><div className="truncate text-sm text-fg">{a.label}</div><div className="truncate text-[11px] text-mute">{a.description}</div></div>
              </div>
            );
          })}
        </div>
      </Panel>
      <Panel title="Recent XP">
        <ul className="max-h-72 divide-y divide-line overflow-y-auto">
          {[...user.xpLog].reverse().slice(0, 40).map((e, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-2 text-sm">
              <span className="font-mono text-[11px] text-mute">{new Date(e.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
              <span className="flex-1 text-dim">{e.reason}</span>
              <span className="font-mono text-violet">+{e.amount}</span>
            </li>
          ))}
          {!user.xpLog.length && <li className="p-4 text-sm text-mute">No activity yet — open a topic to earn your first XP.</li>}
        </ul>
      </Panel>
    </div>
  );
}
