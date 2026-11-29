import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import type { Topic } from "@/types/content";
import type { MasteryBreakdown } from "@/engine/scoring/mastery";
import { nodeState, NODE_STATES } from "@/engine/scoring/mastery";
import { useUser } from "@/store/user";
import { relativeDay, dueLabel, diffDays, dayKey } from "@/lib/date";
import { Bar, DiffBadge, Importance, ProvBadge } from "@/components/ui";
import { cn } from "@/lib/utils";
import { AlertTriangle, ArrowRight } from "lucide-react";

export function TopicCard({ t, m, i = 0 }: { t: Topic; m: MasteryBreakdown; i?: number }) {
  const tp = useUser((s) => s.topics[t.id]);
  const st = nodeState(m);
  const sDef = NODE_STATES.find((x) => x.id === st)!;
  const due = tp?.srs && diffDays(tp.srs.due, dayKey()) >= 0;
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
      <Link to={`/topic/${t.id}`} className="panel group flex h-full flex-col p-4 transition-colors hover:border-violet/50">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="label truncate">{t.category}</div>
            <h3 className="h-display mt-1 truncate text-base uppercase tracking-wide text-fg">{t.title}</h3>
          </div>
          <span className="shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider" style={{ color: sDef.color, borderColor: sDef.color }}>
            {sDef.label}
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
          <dt className="text-mute">Progress</dt>
          <dd className="text-right font-mono tabular-nums text-fg">{Math.round(m.mastery * 100)}%</dd>
          <dt className="text-mute">Confidence</dt>
          <dd className="text-right font-mono tabular-nums text-fg">{(tp?.confidence ?? 0).toFixed(1)}/10</dd>
          <dt className="text-mute">Questions</dt>
          <dd className="text-right font-mono tabular-nums text-fg">{t.questions.length}</dd>
          <dt className="text-mute">Production</dt>
          <dd className="text-right font-mono tabular-nums text-fg">{t.scenarios.length + t.questions.filter((q) => q.type === "production" || q.type === "debugging").length}</dd>
          <dt className="text-mute">Last revised</dt>
          <dd className="text-right font-mono text-fg">{relativeDay(tp?.lastRevised)}</dd>
        </dl>
        <Bar value={m.mastery} tone="auto" height={4} className="mt-4" />
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <DiffBadge d={t.difficulty} />
            <Importance n={t.importance} />
            {t.origin === "ai-generated" && <ProvBadge p="ai-generated" compact />}
          </div>
          <span className={cn("inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-wider", due ? "text-warn" : "text-mute group-hover:text-violet")}>
            {due ? (
              <>
                <AlertTriangle size={12} /> {dueLabel(tp?.srs?.due)}
              </>
            ) : (
              <>
                Revise <ArrowRight size={12} />
              </>
            )}
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
