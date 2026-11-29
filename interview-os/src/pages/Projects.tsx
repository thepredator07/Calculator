import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FolderKanban, Plus, Save, Trash2 } from "lucide-react";
import { actions, useUser } from "@/store/user";
import { generateStory } from "@/engine/progress/stories";
import { Button, PageHeader, Panel, ProvBadge, Tabs } from "@/components/ui";
import type { ProjectStory } from "@/types/progress";
import { cn, uid } from "@/lib/utils";

const FIELDS: { k: keyof ProjectStory; label: string; rows?: number }[] = [
  { k: "problem", label: "Problem", rows: 3 },
  { k: "context", label: "Context", rows: 3 },
  { k: "role", label: "My role", rows: 2 },
  { k: "approach", label: "Technical approach", rows: 4 },
  { k: "architecture", label: "Architecture", rows: 3 },
  { k: "challenges", label: "Challenges", rows: 3 },
  { k: "productionIssue", label: "Production issue", rows: 3 },
  { k: "impact", label: "Impact", rows: 2 },
  { k: "interviewStory", label: "Interview story (your own words)", rows: 4 },
];

export default function Projects() {
  const projects = useUser((s) => s.projects);
  const [params, setParams] = useSearchParams();
  const sel = projects.find((p) => p.id === params.get("id")) ?? projects[0];
  const groups = useMemo(() => [...new Set(projects.map((p) => p.project))], [projects]);
  const add = () => {
    const p: ProjectStory = { ...(sel ?? ({} as ProjectStory)), id: uid(), project: sel?.project ?? "New project", title: "New story", problem: "", context: "", role: "", approach: "", architecture: "", challenges: "", productionIssue: "", impact: "", metrics: [], interviewStory: "", followUps: [], tech: [], updatedAt: "" };
    actions.saveProject(p);
    setParams({ id: p.id });
  };
  return (
    <div>
      <PageHeader kicker="Project dashboard" title="My Project Experience" actions={<Button onClick={add}><Plus size={14} /> New story</Button>}>
        Your real stories for “Tell me about a challenging problem you solved.” The generator only re-arranges what you write here.
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <Panel title="Stories">
          {groups.map((g) => (
            <div key={g} className="py-2">
              <div className="flex items-center gap-2 px-4 py-1.5 font-mono text-xs text-fg"><FolderKanban size={13} className="text-violet" /> {g}</div>
              {projects.filter((p) => p.project === g).map((p, i, arr) => (
                <button key={p.id} onClick={() => setParams({ id: p.id })} className={cn("flex w-full items-center gap-2 px-4 py-1.5 text-left text-sm", sel?.id === p.id ? "bg-violet/10 text-fg" : "text-dim hover:text-fg")}>
                  <span className="font-mono text-mute">{i === arr.length - 1 ? "└──" : "├──"}</span>
                  <span className="truncate">{p.title}</span>
                  {!p.problem && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-danger/70" title="Empty — fill it in" />}
                </button>
              ))}
            </div>
          ))}
        </Panel>
        {sel ? <Editor key={sel.id} p={sel} /> : <Panel className="p-6 text-dim">No stories yet.</Panel>}
      </div>
    </div>
  );
}

function Editor({ p }: { p: ProjectStory }) {
  const [d, setD] = useState(p);
  const [tab, setTab] = useState<"edit" | "s30" | "s60" | "star" | "deep" | "follow">("edit");
  useEffect(() => {
    setD(p);
  }, [p]);
  const dirty = JSON.stringify(d) !== JSON.stringify(p);
  const g = generateStory(d);
  const set = (k: keyof ProjectStory, v: unknown) => setD((x) => ({ ...x, [k]: v }));
  const empty = !d.problem && !d.approach;
  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <input className="input !w-auto flex-1 font-display text-lg" value={d.title} onChange={(e) => set("title", e.target.value)} />
        <input className="input !w-48" value={d.project} onChange={(e) => set("project", e.target.value)} placeholder="Project" />
        <Button variant="primary" disabled={!dirty} onClick={() => actions.saveProject(d)}><Save size={14} /> Save</Button>
        <Button variant="ghost" onClick={() => confirm("Delete this story?") && actions.deleteProject(p.id)}><Trash2 size={14} /></Button>
      </div>
      <Tabs className="px-2" value={tab} onChange={setTab} tabs={[{ id: "edit", label: "Story" }, { id: "s30", label: "30-sec" }, { id: "s60", label: "60-sec" }, { id: "star", label: "STAR" }, { id: "deep", label: "Deep dive" }, { id: "follow", label: "Follow-ups" }]} />
      <div className="p-5">
        {tab === "edit" ? (
          <div className="grid gap-4 md:grid-cols-2">
            {FIELDS.map((f) => (
              <label key={f.k} className={cn("block", (f.rows ?? 2) >= 4 && "md:col-span-2")}>
                <span className="label">{f.label}</span>
                <textarea className="input mt-1.5" rows={f.rows} value={d[f.k] as string} onChange={(e) => set(f.k, e.target.value)} />
              </label>
            ))}
            <label className="block"><span className="label">Metrics (one per line)</span><textarea className="input mt-1.5" rows={3} value={d.metrics.join("\n")} onChange={(e) => set("metrics", e.target.value.split("\n"))} /></label>
            <label className="block"><span className="label">Tech (comma separated)</span><textarea className="input mt-1.5" rows={3} value={d.tech.join(", ")} onChange={(e) => set("tech", e.target.value.split(/\s*,\s*/).filter(Boolean))} /></label>
            <label className="block md:col-span-2"><span className="label">Follow-up questions you expect (one per line)</span><textarea className="input mt-1.5" rows={4} value={d.followUps.join("\n")} onChange={(e) => set("followUps", e.target.value.split("\n"))} /></label>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2"><ProvBadge p="derived" /> <span className="text-xs text-mute">Composed from your fields only. {dirty && "Unsaved edits are included."}</span></div>
            {empty && <p className="rounded border border-dashed border-danger/40 p-4 text-sm text-dim">Fill in Problem, Role, Approach and Impact on the Story tab to generate this.</p>}
            {tab === "s30" && <blockquote className="border-l-2 border-violet pl-5 text-lg leading-relaxed text-fg">“{g.s30}”</blockquote>}
            {tab === "s60" && <blockquote className="border-l-2 border-violet pl-5 text-lg leading-relaxed text-fg">“{g.s60}”</blockquote>}
            {tab === "star" && <div className="grid gap-3 md:grid-cols-2">{Object.entries(g.star).map(([k, v]) => <div key={k} className="panel-2 p-4"><div className="label !text-violet">{k}</div><p className="mt-2 whitespace-pre-line text-sm text-dim">{v || "—"}</p></div>)}</div>}
            {tab === "deep" && (g.deep.length ? g.deep.map((x) => <div key={x.h} className="panel-2 p-4"><div className="label !text-cyan">{x.h}</div><p className="mt-2 whitespace-pre-line text-sm text-dim">{x.b}</p></div>) : <p className="text-sm text-mute">Add architecture / approach / challenges.</p>)}
            {tab === "follow" && <ol className="space-y-2">{g.followUps.map((f, i) => <li key={i} className="flex gap-3 text-sm"><span className="font-mono text-xs text-mute">{String(i + 1).padStart(2, "0")}</span><span className="text-fg">{f}</span></li>)}</ol>}
            {d.metrics.filter(Boolean).length > 0 && <div className="flex flex-wrap gap-2 border-t border-line pt-4">{d.metrics.filter(Boolean).map((m) => <span key={m} className="chip !border-ok/40 !text-ok">{m}</span>)}</div>}
          </div>
        )}
      </div>
    </Panel>
  );
}
