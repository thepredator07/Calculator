import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Download, FileJson, FileText, FileType, Loader2, RotateCcw, Upload } from "lucide-react";
import { applyImport, bundledStarterTopics, dismissPendingBundled, previewImport, revertToBundled, useContent } from "@/store/content";
import { parseAny, applyOverrides, combine, type ParseReport, type ContentDiff } from "@/engine/content-parser";
import type { RawContent } from "@/types/content";
import { Button, PageHeader, Panel, Stat } from "@/components/ui";
import { cn } from "@/lib/utils";
import overrides from "../../content/topic-overrides.json";

type Phase = "idle" | "parsing" | "review" | "done";

export default function Import() {
  const ci = useContent();
  const [params] = useSearchParams();
  const [phase, setPhase] = useState<Phase>("idle");
  const [report, setReport] = useState<ParseReport | null>(null);
  const [raw, setRaw] = useState<RawContent | null>(null);
  const [diff, setDiff] = useState<ContentDiff | null>(null);
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [fileName, setFileName] = useState("");
  const [keepStarter, setKeepStarter] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [shown, setShown] = useState(0);

  const prepare = useCallback(
    (content: RawContent) => {
      const withMeta = applyOverrides(content, overrides as never);
      const merged = keepStarter ? combine([withMeta, { meta: withMeta.meta, topics: bundledStarterTopics() }]) : withMeta;
      merged.meta = { ...withMeta.meta, version: ci.content.meta.version.replace(/^v?(\d+)\.(\d+).*/, (_, a, b) => `v${a}.${Number(b) + 1}`), updatedAt: new Date().toISOString().slice(0, 10) };
      const { diff } = previewImport(merged);
      setRaw(merged);
      setDiff(diff);
      setAccepted(new Set(diff.changes.filter((c) => c.kind !== "unchanged").map((c) => c.id)));
    },
    [ci.content.meta.version, keepStarter],
  );

  useEffect(() => {
    if (params.get("bundled") && ci.pendingBundled) {
      setFileName("Bundled update " + ci.pendingBundled.raw.meta.version);
      setRaw(ci.pendingBundled.raw);
      setDiff(ci.pendingBundled.diff);
      setAccepted(new Set(ci.pendingBundled.diff.changes.filter((c) => c.kind !== "unchanged").map((c) => c.id)));
      setPhase("review");
    }
  }, [params, ci.pendingBundled]);

  const handle = async (file: File) => {
    setError(null);
    setFileName(file.name);
    setPhase("parsing");
    setShown(0);
    try {
      const data = /\.(docx)$/i.test(file.name) ? await file.arrayBuffer() : await file.text();
      const rep = await parseAny({ name: file.name, data });
      setReport(rep);
      for (let i = 1; i <= rep.detected.length; i++) {
        await new Promise((r) => setTimeout(r, 220));
        setShown(i);
      }
      if (!rep.content.topics.length) throw new Error("No topics detected. Start each topic with a heading (or a 'Topic N — Title' line).");
      prepare(rep.content);
      await new Promise((r) => setTimeout(r, 300));
      setPhase("review");
    } catch (e) {
      setError(String((e as Error).message ?? e));
      setPhase("idle");
    }
  };
  useEffect(() => {
    if (report && phase === "review" && !params.get("bundled")) prepare(report.content);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keepStarter]);

  const accept = async () => {
    if (!raw) return;
    await applyImport(raw, fileName, accepted);
    if (params.get("bundled")) dismissPendingBundled();
    setPhase("done");
  };

  const exportContent = () => {
    const blob = new Blob([JSON.stringify(ci.raw, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "revision-master.json";
    a.click();
  };

  return (
    <div className="space-y-5">
      <PageHeader kicker="Content ingestion" title="Import revision document" actions={<Button onClick={exportContent}><Download size={14} /> Export content JSON</Button>}>
        Drop an updated DOCX, Markdown or JSON. You'll review every change before it's applied. Your progress is keyed by stable ids and is never overwritten.
      </PageHeader>

      {phase === "idle" && (
        <label
          onDragOver={(e) => (e.preventDefault(), setDrag(true))}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            const f = e.dataTransfer.files[0];
            if (f) handle(f);
          }}
          className={cn("panel corner grid cursor-pointer place-items-center border-dashed p-12 text-center transition-colors", drag ? "border-violet bg-violet/10" : "hover:border-violet/50")}
        >
          <input type="file" accept=".docx,.json,.md,.markdown,.txt" className="hidden" onChange={(e) => e.target.files?.[0] && handle(e.target.files[0])} />
          <Upload className="text-violet" size={28} />
          <div className="h-display mt-3 text-xl text-white">Drag & drop revision document</div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <span className="chip"><FileType size={12} /> DOCX</span>
            <span className="chip"><FileJson size={12} /> JSON</span>
            <span className="chip"><FileText size={12} /> Markdown</span>
          </div>
          <p className="mt-4 max-w-md text-xs text-mute">Same structure as your current document works: “Topic N — Title” markers, numbered sections, Q:/A: lines, arrow chains (→) become flowcharts.</p>
          {error && <p className="mt-4 text-sm text-danger">{error}</p>}
        </label>
      )}

      {phase === "parsing" && (
        <Panel title={`Parsing ${fileName}`} className="p-6">
          <div className="space-y-2 font-mono text-sm">
            {(report?.detected ?? []).slice(0, shown).map((d) => (
              <motion.div key={d.label} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex gap-3">
                <Check size={15} className={d.count ? "text-ok" : "text-mute"} /> {d.label} <span className="text-mute">{d.count}</span>
              </motion.div>
            ))}
            <div className="flex items-center gap-3 text-dim"><Loader2 size={15} className="animate-spin text-violet" /> {report ? "Updating knowledge base…" : "Parsing…"}</div>
          </div>
        </Panel>
      )}

      {phase === "review" && diff && (
        <Panel title={`Review changes · ${fileName}`}>
          <div className="grid grid-cols-2 gap-4 border-b border-line p-4 sm:grid-cols-4">
            <Stat label="New topics" value={<span className="text-ok">{diff.counts.new}</span>} />
            <Stat label="Updated" value={<span className="text-warn">{diff.counts.updated}</span>} />
            <Stat label="Removed" value={<span className="text-danger">{diff.counts.removed}</span>} />
            <Stat label="Unchanged" value={diff.counts.unchanged} />
          </div>
          {!params.get("bundled") && (
            <label className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm text-dim">
              <input type="checkbox" checked={keepStarter} onChange={(e) => setKeepStarter(e.target.checked)} className="accent-[rgb(var(--violet))]" /> Keep AI starter-pack topics that your document doesn't cover
            </label>
          )}
          <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto">
            {diff.changes.filter((c) => c.kind !== "unchanged").map((c) => (
              <li key={c.id} className="flex items-start gap-3 px-4 py-3">
                <input type="checkbox" className="mt-1 accent-[rgb(var(--violet))]" checked={accepted.has(c.id)} onChange={() => setAccepted((a) => { const n = new Set(a); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; })} />
                <span className={cn("mt-0.5 w-16 shrink-0 font-mono text-[10px] uppercase", c.kind === "new" ? "text-ok" : c.kind === "updated" ? "text-warn" : "text-danger")}>{c.kind}</span>
                <div className="min-w-0"><div className="text-sm text-fg">{c.title}</div><div className="text-xs text-mute">{c.details.join(" · ")}</div></div>
              </li>
            ))}
            {!diff.changes.some((c) => c.kind !== "unchanged") && <li className="p-4 text-sm text-mute">No changes detected.</li>}
          </ul>
          <div className="flex flex-wrap items-center gap-3 border-t border-line p-4">
            <span className="text-xs text-mute">Δ {diff.delta.questions >= 0 ? "+" : ""}{diff.delta.questions} questions · {diff.delta.scenarios >= 0 ? "+" : ""}{diff.delta.scenarios} scenarios · {diff.delta.keywords >= 0 ? "+" : ""}{diff.delta.keywords} keywords</span>
            <Button variant="ghost" className="ml-auto" onClick={() => setPhase("idle")}>Cancel</Button>
            <Button variant="primary" onClick={accept} disabled={!accepted.size}>Accept {accepted.size} change{accepted.size === 1 ? "" : "s"}</Button>
          </div>
        </Panel>
      )}

      <AnimatePresence>
        {phase === "done" && diff && (
          <motion.section initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="panel corner border-ok/40 p-6">
            <div className="label !text-ok">Import complete</div>
            <div className="mt-3 grid grid-cols-2 gap-4 font-mono sm:grid-cols-4">
              <Stat label="Topics" value={`${diff.delta.topics >= 0 ? "+" : ""}${diff.delta.topics}`} />
              <Stat label="Questions" value={`${diff.delta.questions >= 0 ? "+" : ""}${diff.delta.questions}`} />
              <Stat label="Scenarios" value={`${diff.delta.scenarios >= 0 ? "+" : ""}${diff.delta.scenarios}`} />
              <Stat label="Keywords" value={`${diff.delta.keywords >= 0 ? "+" : ""}${diff.delta.keywords}`} />
            </div>
            <p className="mt-3 text-sm text-dim">Now on {ci.content.meta.version}. Your progress, XP and streak are untouched.</p>
            <Button className="mt-4" onClick={() => setPhase("idle")}>Import another</Button>
          </motion.section>
        )}
      </AnimatePresence>

      <Panel title="Version history" action={ci.source === "imported" && <Button size="sm" variant="ghost" onClick={() => confirm("Revert to the bundled content? Progress is kept.") && revertToBundled()}><RotateCcw size={12} /> Revert to bundled</Button>}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="label text-left">{["Version", "Imported", "Source", "Topics", "New", "Updated", "Removed"].map((h) => <th key={h} className="px-4 py-2 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {[...ci.history].reverse().map((h, i) => (
                <tr key={i} className="border-t border-line align-top">
                  <td className="px-4 py-2 font-mono text-fg">{h.version}</td>
                  <td className="px-4 py-2 text-xs text-dim">{new Date(h.importedAt).toLocaleString()}</td>
                  <td className="px-4 py-2 text-xs text-dim">{h.source}</td>
                  <td className="px-4 py-2 font-mono">{h.topics}</td>
                  <td className="px-4 py-2 text-xs text-ok">{h.newTopics.length > 4 ? `${h.newTopics.length} topics` : h.newTopics.join(", ") || "—"}</td>
                  <td className="px-4 py-2 text-xs text-warn">{h.updatedTopics.join(", ") || "—"}</td>
                  <td className="px-4 py-2 text-xs text-danger">{h.removedTopics.join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
