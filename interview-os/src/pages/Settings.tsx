import { useRef } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { actions, DEFAULT_SETTINGS, useUser } from "@/store/user";
import { AI_FEATURES } from "@/engine/ai";
import { Button, PageHeader, Panel } from "@/components/ui";
import { play } from "@/engine/sound/sound";
import { bus } from "@/lib/bus";
import type { Settings as S } from "@/types/progress";
import { cn } from "@/lib/utils";

export default function Settings() {
  const s = useUser((u) => u.settings);
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<S>) => actions.updateSettings(patch);
  const exportProgress = () => {
    const blob = new Blob([actions.exportJson()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `interview-os-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  return (
    <div className="space-y-5">
      <PageHeader kicker="System" title="Settings" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Profile">
          <div className="space-y-3 p-4">
            <Field label="Name"><input className="input" value={s.playerName} onChange={(e) => set({ playerName: e.target.value })} /></Field>
            <Field label="Goal headline"><input className="input" value={s.headline} onChange={(e) => set({ headline: e.target.value })} /></Field>
          </div>
        </Panel>
        <Panel title="Appearance & feel">
          <div className="space-y-4 p-4">
            <Field label="Theme">
              <Seg value={s.theme} options={[["dark", "Dark"], ["midnight", "Midnight"], ["light", "Light"]]} onChange={(v) => set({ theme: v as S["theme"] })} />
            </Field>
            <Toggle label="Animations" on={s.animations} onChange={(v) => set({ animations: v })} />
            <Toggle label="Sound (subtle synth cues)" on={s.sound} onChange={(v) => (set({ sound: v }), v && setTimeout(() => play("quest"), 50))} />
            <Toggle label="Show AI starter-pack topics" hint="Supplementary topics not in your document (badged AI GENERATED)" on={s.showStarterPack} onChange={(v) => set({ showStarterPack: v })} />
          </div>
        </Panel>
        <Panel title="Daily goal & study mode">
          <div className="space-y-4 p-4">
            <Field label={`Daily XP goal · ${s.dailyGoalXp}`}><input type="range" min={100} max={1000} step={50} value={s.dailyGoalXp} onChange={(e) => set({ dailyGoalXp: +e.target.value })} className="w-full accent-[rgb(var(--violet))]" /></Field>
            <Field label={`Daily minutes goal · ${s.dailyGoalMinutes}`}><input type="range" min={15} max={180} step={5} value={s.dailyGoalMinutes} onChange={(e) => set({ dailyGoalMinutes: +e.target.value })} className="w-full accent-[rgb(var(--violet))]" /></Field>
            <Field label="Study mode (drives today's quest)">
              <Seg value={s.studyMode} options={[["balanced", "Balanced"], ["interview-critical", "Critical first"], ["weak-first", "Weak first"], ["new-first", "New first"]]} onChange={(v) => set({ studyMode: v as S["studyMode"] })} />
            </Field>
          </div>
        </Panel>
        <Panel title="XP system" action={<Button size="sm" variant="ghost" onClick={() => set({ xp: DEFAULT_SETTINGS.xp })}>Defaults</Button>}>
          <div className="grid grid-cols-2 gap-3 p-4">
            {(Object.keys(s.xp) as (keyof S["xp"])[]).map((k) => (
              <Field key={k} label={k.replace(/([A-Z])/g, " $1")}><input type="number" min={0} className="input" value={s.xp[k]} onChange={(e) => set({ xp: { ...s.xp, [k]: Math.max(0, +e.target.value) } })} /></Field>
            ))}
          </div>
        </Panel>
        <Panel title="Revision intervals (days)" action={<Button size="sm" variant="ghost" onClick={() => set({ srs: DEFAULT_SETTINGS.srs })}>Defaults</Button>}>
          <div className="grid grid-cols-5 gap-2 p-4">
            {(Object.keys(s.srs) as (keyof S["srs"])[]).map((k) => (
              <Field key={k} label={k}><input type="number" min={1} className="input" value={s.srs[k]} onChange={(e) => set({ srs: { ...s.srs, [k]: Math.max(1, +e.target.value) } })} /></Field>
            ))}
          </div>
        </Panel>
        <Panel title="Scoring weights (readiness formula)" action={<Button size="sm" variant="ghost" onClick={() => set({ scoring: DEFAULT_SETTINGS.scoring })}>Defaults</Button>}>
          <div className="space-y-3 p-4">
            {(Object.keys(s.scoring) as (keyof S["scoring"])[]).map((k) => (
              <Field key={k} label={`${k} · ${s.scoring[k].toFixed(2)}`}><input type="range" min={0} max={1} step={0.05} value={s.scoring[k]} onChange={(e) => set({ scoring: { ...s.scoring, [k]: +e.target.value } })} className="w-full accent-[rgb(var(--cyan))]" /></Field>
            ))}
            <p className="text-xs text-mute">Weights are normalised. See the full formula on the Readiness page.</p>
          </div>
        </Panel>
        <Panel title="AI integration (optional)">
          <div className="space-y-3 p-4">
            <Field label="Answer evaluator">
              <Seg value={s.ai.provider} options={[["none", "Rule-based (offline)"], ["custom-endpoint", "Custom endpoint"]]} onChange={(v) => set({ ai: { ...s.ai, provider: v as S["ai"]["provider"] } })} />
            </Field>
            {s.ai.provider === "custom-endpoint" && (
              <Field label="Endpoint URL (POST {question, answer} → Evaluation JSON)"><input className="input" placeholder="https://your-api/evaluate" value={s.ai.endpoint ?? ""} onChange={(e) => set({ ai: { ...s.ai, endpoint: e.target.value } })} /></Field>
            )}
            <ul className="space-y-1 border-t border-line pt-3 text-xs">
              {AI_FEATURES.map((f) => <li key={f.id} className="flex justify-between"><span className="text-dim">{f.label}</span><span className="font-mono text-mute">{f.status}</span></li>)}
            </ul>
          </div>
        </Panel>
        <Panel title="Data">
          <div className="space-y-3 p-4">
            <p className="text-xs text-mute">Progress lives in this browser (localStorage). Export it to back up or move devices.</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={exportProgress}><Download size={14} /> Export progress JSON</Button>
              <Button onClick={() => file.current?.click()}><Upload size={14} /> Import progress</Button>
              <input ref={file} type="file" accept=".json" className="hidden" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try { actions.importJson(await f.text()); bus.emit({ type: "toast", message: "Progress imported" }); } catch (err) { alert(String((err as Error).message)); }
              }} />
            </div>
            <div className="border-t border-line pt-3">
              <Button variant="danger" onClick={() => confirm("Reset ALL progress (XP, streak, scores)? Settings and project stories are kept. Export first if unsure.") && actions.resetProgress()}><RotateCcw size={14} /> Reset progress</Button>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block"><span className="label capitalize">{label}</span><div className="mt-1.5">{children}</div></label>
);
function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-4 text-left">
      <span><span className="block text-sm text-fg">{label}</span>{hint && <span className="block text-xs text-mute">{hint}</span>}</span>
      <span className={cn("relative h-5 w-9 shrink-0 rounded-full border transition-colors", on ? "border-violet bg-violet/40" : "border-line bg-panel2")}>
        <span className={cn("absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all", on ? "left-[18px] bg-white" : "left-0.5 bg-mute")} />
      </span>
    </button>
  );
}
function Seg({ value, options, onChange }: { value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} className={cn("rounded border px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-wider", value === v ? "border-violet/60 bg-violet/15 text-fg" : "border-line text-mute hover:text-dim")}>{l}</button>
      ))}
    </div>
  );
}
