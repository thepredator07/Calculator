import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { Difficulty, Provenance } from "@/types/content";
import { Bot, FileText, PenLine, Sparkles } from "lucide-react";

/* shadcn-style primitives, restyled for the hunter-terminal look. */

type BtnVariant = "primary" | "ghost" | "outline" | "danger" | "subtle";
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" | "lg" }>(
  ({ className, variant = "outline", size = "md", ...p }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 rounded font-mono uppercase tracking-[0.12em] transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        size === "sm" && "h-7 px-2.5 text-[10.5px]",
        size === "md" && "h-9 px-3.5 text-[11.5px]",
        size === "lg" && "h-11 px-5 text-xs",
        variant === "primary" && "bg-violet text-white shadow-glow hover:bg-violet/90",
        variant === "outline" && "border border-line bg-panel2/60 text-fg hover:border-violet/60 hover:text-white",
        variant === "ghost" && "text-dim hover:bg-panel2 hover:text-fg",
        variant === "subtle" && "bg-panel2 text-dim hover:text-fg",
        variant === "danger" && "border border-danger/50 bg-danger/10 text-danger hover:bg-danger/20",
        className,
      )}
      {...p}
    />
  ),
);
Button.displayName = "Button";

export function Panel({ className, title, action, children, corner, ...p }: HTMLAttributes<HTMLDivElement> & { title?: ReactNode; action?: ReactNode; corner?: boolean }) {
  return (
    <section className={cn("panel", corner && "corner", className)} {...p}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <div className="label">{title}</div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Bar({ value, className, tone = "violet", height = 6, animate = true }: { value: number; className?: string; tone?: "violet" | "cyan" | "danger" | "warn" | "ok" | "auto"; height?: number; animate?: boolean }) {
  const v = Math.max(0, Math.min(1, value || 0));
  const t = tone === "auto" ? (v < 0.5 ? "danger" : v < 0.7 ? "warn" : v < 0.85 ? "cyan" : "ok") : tone;
  const color = { violet: "bg-violet", cyan: "bg-cyan", danger: "bg-danger", warn: "bg-warn", ok: "bg-ok" }[t];
  return (
    <div className={cn("relative w-full overflow-hidden rounded-sm bg-line/60", className)} style={{ height }}>
      <motion.div
        className={cn("absolute inset-y-0 left-0 rounded-sm", color)}
        initial={animate ? { width: 0 } : false}
        animate={{ width: `${v * 100}%` }}
        transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ boxShadow: `0 0 10px rgb(var(--${t === "violet" ? "violet" : t === "cyan" ? "cyan" : t}) / .5)` }}
      />
    </div>
  );
}

/** Block bar like ████████░░ for terminal flavour. */
export function BlockBar({ value, blocks = 10, className }: { value: number; blocks?: number; className?: string }) {
  const n = Math.round(Math.max(0, Math.min(1, value)) * blocks);
  return (
    <span className={cn("font-mono tracking-[0.05em]", className)}>
      <span className="text-violet">{"█".repeat(n)}</span>
      <span className="text-line">{"█".repeat(blocks - n)}</span>
    </span>
  );
}

export function Ring({ value, size = 120, stroke = 8, children, tone = "violet" }: { value: number; size?: number; stroke?: number; children?: ReactNode; tone?: "violet" | "cyan" }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(var(--line))" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`rgb(var(--${tone}))`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
          transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ filter: `drop-shadow(0 0 6px rgb(var(--${tone}) / .6))` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

const DIFF_STYLE: Record<string, string> = {
  Easy: "text-ok border-ok/40",
  Medium: "text-cyan border-cyan/40",
  Hard: "text-blue border-blue/40",
  Advanced: "text-violet border-violet/40",
  S: "text-warn border-warn/50",
  Boss: "text-danger border-danger/50",
};
export const DiffBadge = ({ d }: { d?: Difficulty | string }) =>
  d ? <span className={cn("rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider", DIFF_STYLE[d] ?? "text-dim border-line")}>{d}</span> : null;

export const Importance = ({ n }: { n: number }) => (
  <span className="inline-flex gap-0.5" title={`Importance ${n}/5`}>
    {Array.from({ length: 5 }, (_, i) => (
      <span key={i} className={cn("h-2.5 w-1.5 -skew-x-12 rounded-[1px]", i < n ? "bg-warn shadow-[0_0_6px_rgb(var(--warn)/.6)]" : "bg-line")} />
    ))}
  </span>
);

const PROV: Record<Provenance, { label: string; cls: string; icon: typeof Bot; tip: string }> = {
  source: { label: "Your notes", cls: "text-ok/90 border-ok/30", icon: FileText, tip: "Written in your revision document." },
  derived: { label: "Derived", cls: "text-cyan/90 border-cyan/30", icon: PenLine, tip: "Re-organised from your own notes (no new claims)." },
  "ai-generated": { label: "AI generated", cls: "text-warn border-warn/40", icon: Bot, tip: "Generated by AI — verify before relying on it." },
  missing: { label: "Needs content", cls: "text-danger border-danger/40", icon: Sparkles, tip: "Nothing in your document for this section yet." },
};
export function ProvBadge({ p, compact }: { p?: Provenance; compact?: boolean }) {
  if (!p) return null;
  const x = PROV[p];
  const Icon = x.icon;
  return (
    <span title={x.tip} className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider", x.cls)}>
      <Icon size={10} />
      {!compact && x.label}
    </span>
  );
}

export function NeedsContent({ what }: { what: string }) {
  return (
    <div className="rounded border border-dashed border-danger/40 bg-danger/5 p-6 text-center">
      <div className="label !text-danger">Needs content</div>
      <p className="mt-2 text-sm text-dim">Your revision document has no {what} for this topic yet. Add a section to the source document and re-import — it will appear here automatically.</p>
    </div>
  );
}

export function Stat({ label, value, sub, className }: { label: string; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="label truncate">{label}</div>
      <div className="mt-1 font-display text-xl font-semibold tabular-nums text-fg">{value}</div>
      {sub && <div className="mt-0.5 truncate text-xs text-mute">{sub}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: T; label: ReactNode; disabled?: boolean; dot?: boolean }[]; value: T; onChange: (t: T) => void; className?: string }) {
  return (
    <div className={cn("flex gap-1 overflow-x-auto border-b border-line [-ms-overflow-style:none] [scrollbar-width:none]", className)} role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            "relative shrink-0 px-3 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors",
            value === t.id ? "text-fg" : "text-mute hover:text-dim",
            t.disabled && "opacity-50",
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            {t.label}
            {t.dot && <span className="h-1.5 w-1.5 rounded-full bg-danger/80" />}
          </span>
          {value === t.id && <motion.span layoutId="tab-underline" className="absolute inset-x-2 -bottom-px h-px bg-violet shadow-[0_0_8px_rgb(var(--violet))]" />}
        </button>
      ))}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="panel grid place-items-center p-10 text-center">
      <div className="label">{title}</div>
      {children && <div className="mt-2 max-w-md text-sm text-dim">{children}</div>}
    </div>
  );
}

export function PageHeader({ kicker, title, children, actions }: { kicker?: string; title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && <div className="label !text-violet">{kicker}</div>}
        <h1 className="h-display mt-1 text-2xl text-fg sm:text-3xl">{title}</h1>
        {children && <div className="mt-1.5 max-w-2xl text-sm text-dim">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
