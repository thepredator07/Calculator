import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Lock } from "lucide-react";
import { useContent } from "@/store/content";
import { useReadiness } from "@/hooks/useDerived";
import { nodeState, NODE_STATES, type NodeState } from "@/engine/scoring/mastery";
import { PageHeader } from "@/components/ui";
import { cn } from "@/lib/utils";

/**
 * The tree is derived entirely from content: ROOT → domain (category.domain) → category →
 * topic → sub-topics (topic.parent). A new topic or category appears automatically.
 */
interface TNode {
  id: string;
  label: string;
  kind: "root" | "domain" | "category" | "topic";
  mastery: number;
  state: NodeState;
  topicId?: string;
  children: TNode[];
  x?: number;
  y?: number;
}

const NODE_W = 132;
const GAP_X = 14;
const LEVEL_H = 112;

function stateFor(m: number, started: boolean): NodeState {
  return nodeState({ mastery: m, started } as never);
}

export default function SkillTree() {
  const ci = useContent();
  const r = useReadiness();
  const nav = useNavigate();
  const [hover, setHover] = useState<string | null>(null);

  const { root, nodes, width, height } = useMemo(() => {
    const topics = ci.content.topics;
    const ids = new Set(topics.map((t) => t.id));
    const topicNode = (tid: string): TNode => {
      const t = ci.byId.get(tid)!;
      const m = r.topics[tid];
      return {
        id: "t:" + tid,
        label: t.title,
        kind: "topic",
        mastery: m.mastery,
        state: nodeState(m),
        topicId: tid,
        children: topics.filter((c) => c.parent === tid).map((c) => topicNode(c.id)),
      };
    };
    const agg = (ch: TNode[]) => {
      const leaves = ch.flatMap(function f(n): TNode[] { return n.kind === "topic" ? [n, ...n.children.flatMap(f)] : n.children.flatMap(f); });
      const m = leaves.length ? leaves.reduce((a, n) => a + n.mastery, 0) / leaves.length : 0;
      return { mastery: m, state: stateFor(m, leaves.some((l) => l.state !== "locked")) };
    };
    const domains = [...new Set(ci.content.categories.filter((c) => topics.some((t) => t.category === c.id)).map((c) => c.domain ?? c.id))];
    const domainNodes: TNode[] = domains.map((d) => {
      const cats = ci.content.categories.filter((c) => (c.domain ?? c.id) === d && topics.some((t) => t.category === c.id));
      const catNodes: TNode[] = cats.map((c) => {
        const ch = topics.filter((t) => t.category === c.id && (!t.parent || !ids.has(t.parent))).map((t) => topicNode(t.id));
        return { id: "c:" + c.id, label: c.label, kind: "category", children: ch, ...agg(ch) };
      });
      // Collapse a domain with a single same-named category.
      const children = catNodes.length === 1 && catNodes[0].label.toUpperCase() === d ? catNodes[0].children : catNodes;
      return { id: "d:" + d, label: d, kind: "domain", children, ...agg(children) };
    });
    const root: TNode = { id: "root", label: "BACKEND ENGINEER", kind: "root", children: domainNodes, ...agg(domainNodes) };

    // Tidy layout: leaves get consecutive slots, parents are centred over children.
    let slot = 0;
    const nodes: TNode[] = [];
    const place = (n: TNode, depth: number) => {
      n.y = depth * LEVEL_H + 20;
      if (!n.children.length) n.x = slot++ * (NODE_W + GAP_X);
      else {
        n.children.forEach((c) => place(c, depth + 1));
        n.x = (n.children[0].x! + n.children[n.children.length - 1].x!) / 2;
      }
      nodes.push(n);
    };
    place(root, 0);
    const maxDepth = Math.max(...nodes.map((n) => n.y!));
    return { root, nodes, width: Math.max(slot * (NODE_W + GAP_X), NODE_W + 40), height: maxDepth + 90 };
  }, [ci, r]);

  const edges = nodes.flatMap((n) => n.children.map((c) => ({ from: n, to: c })));
  const total = nodes.filter((n) => n.kind === "topic");
  const counts = NODE_STATES.map((s) => ({ ...s, n: total.filter((t) => t.state === s.id).length }));

  return (
    <div>
      <PageHeader kicker="Technical progression" title="Skill Tree">
        Built from your content: domains → categories → topics → sub-topics. Click a topic node to revise it.
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-3">
        {counts.map((s) => (
          <span key={s.id} className="chip">
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} /> {s.label} <b className="text-fg">{s.n}</b>
          </span>
        ))}
      </div>
      <div className="panel relative overflow-x-auto">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" />
        <div className="relative mx-auto p-6" style={{ width: width + 48, height: height + 24 }}>
          <svg className="absolute left-6 top-6" width={width} height={height}>
            <defs>
              <linearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(var(--violet))" stopOpacity="0.7" />
                <stop offset="100%" stopColor="rgb(var(--cyan))" stopOpacity="0.5" />
              </linearGradient>
            </defs>
            {edges.map(({ from, to }) => {
              const x1 = from.x! + NODE_W / 2, y1 = from.y! + 44, x2 = to.x! + NODE_W / 2, y2 = to.y!;
              const my = (y1 + y2) / 2;
              const lit = to.state !== "locked";
              const hot = hover && (hover === to.id || hover === from.id);
              return (
                <path
                  key={from.id + to.id}
                  d={`M${x1},${y1} V${my} H${x2} V${y2}`}
                  fill="none"
                  stroke={lit ? "url(#edge)" : "rgb(var(--line))"}
                  strokeWidth={hot ? 2 : 1.2}
                  className="transition-[stroke-width]"
                />
              );
            })}
          </svg>
          {nodes.map((n, i) => {
            const st = NODE_STATES.find((s) => s.id === n.state)!;
            const locked = n.state === "locked";
            return (
              <motion.button
                key={n.id}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.05 + i * 0.012 }}
                onMouseEnter={() => setHover(n.id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => n.topicId && nav(`/topic/${n.topicId}`)}
                className={cn(
                  "absolute left-6 top-6 flex h-11 flex-col justify-center rounded border px-2 text-center transition-shadow",
                  n.kind === "root" ? "border-violet bg-violet/15 shadow-glow" : "bg-panel",
                  n.kind === "topic" ? "cursor-pointer hover:shadow-glow" : "cursor-default",
                  n.state === "mastered" && "shadow-[0_0_18px_-2px_rgb(var(--warn)/.6)]",
                )}
                style={{ transform: `translate(${n.x}px, ${n.y}px)`, width: NODE_W, borderColor: n.kind === "root" ? undefined : locked ? "rgb(var(--line))" : st.color }}
                title={`${n.label} — ${st.label} · ${Math.round(n.mastery * 100)}%`}
              >
                <span className={cn("truncate font-mono uppercase leading-tight", n.kind === "topic" ? "text-[10px]" : "text-[10.5px] font-semibold tracking-wider", locked ? "text-mute" : "text-fg")}>
                  {locked && n.kind === "topic" && <Lock size={9} className="mr-1 inline" />}
                  {n.label}
                </span>
                {n.kind !== "root" && (
                  <span className="mt-1 h-0.5 w-full overflow-hidden rounded bg-line">
                    <span className="block h-full" style={{ width: `${n.mastery * 100}%`, background: st.color }} />
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-xs text-mute">States: Locked (not opened) · Learning (&lt;40%) · Familiar (&lt;65%) · Strong (&lt;85%) · Mastered. Set a sub-topic with <code className="text-cyan">parent: topic-id</code> in your document or topic-overrides.json. Root mastery: {Math.round(root.mastery * 100)}%.</p>
    </div>
  );
}
