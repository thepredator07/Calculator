import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Dices, Flame, Menu, Search, WifiOff, X } from "lucide-react";
import { MOBILE_NAV, NAV } from "./nav";
import { cn } from "@/lib/utils";
import { usePlayer, useGameWatchers } from "@/hooks/useDerived";
import { showPalette } from "./CommandPalette";
import { Bar } from "@/components/ui";
import { useContent, dismissPendingBundled } from "@/store/content";
import { randomRevision } from "@/lib/random";
import { useNavigate } from "react-router-dom";

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-5 px-3 py-4">
      {NAV.map((g) => (
        <div key={g.group}>
          <div className="label mb-1.5 px-2">{g.group}</div>
          {g.items.map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              end={i.to === "/"}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "group relative flex items-center gap-2.5 rounded px-2 py-1.5 text-[13px] transition-colors",
                  isActive ? "bg-violet/10 text-fg" : "text-dim hover:bg-panel2 hover:text-fg",
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute -left-3 top-1/2 h-4 w-0.5 -translate-y-1/2 bg-violet shadow-[0_0_8px_rgb(var(--violet))]" />}
                  <i.icon size={15} className={isActive ? "text-violet" : "text-mute group-hover:text-dim"} />
                  {i.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

function PlayerChip() {
  const p = usePlayer();
  return (
    <Link to="/progress" className="block rounded border border-line bg-panel2/60 p-3 hover:border-violet/50">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded border border-violet/50 bg-violet/10 font-display text-sm font-bold text-violet shadow-glow" style={{ color: p.rank.color, borderColor: p.rank.color + "88" }}>
          {p.rank.id}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-xs text-fg">LV {p.level}</span>
            <span className="font-mono text-[10px] text-mute">{p.into}/{p.needed}</span>
          </div>
          <Bar value={p.progress} height={4} className="mt-1.5" />
        </div>
      </div>
    </Link>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  useGameWatchers();
  const [drawer, setDrawer] = useState(false);
  const loc = useLocation();
  const p = usePlayer();
  const ci = useContent();
  const nav = useNavigate();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => (window.removeEventListener("online", on), window.removeEventListener("offline", off));
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  return (
    <div className="min-h-full">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-bg/80 backdrop-blur lg:flex">
        <Link to="/" className="flex items-center gap-2.5 border-b border-line px-5 py-4">
          <img src="./favicon.svg" className="h-7 w-7" alt="" />
          <div>
            <div className="h-display text-sm leading-none text-fg">INTERVIEW OS</div>
            <div className="label mt-1 !text-[9px]">Hunter training system</div>
          </div>
        </Link>
        <div className="flex-1 overflow-y-auto">
          <SideNav />
        </div>
        <div className="border-t border-line p-3">
          <PlayerChip />
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-line bg-bg/75 backdrop-blur lg:ml-60">
        <div className="flex h-14 items-center gap-1.5 px-3 sm:gap-2 sm:px-6">
          <button className="rounded p-2 text-dim hover:bg-panel2 lg:hidden" onClick={() => setDrawer(true)} aria-label="Menu">
            <Menu size={18} />
          </button>
          <button onClick={() => showPalette()} className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded border border-line bg-panel2/60 px-3 text-left text-sm text-mute hover:border-violet/50 sm:max-w-md">
            <Search size={14} />
            <span className="min-w-0 flex-1 truncate"><span className="sm:hidden">Search…</span><span className="hidden sm:inline">Search topics, keywords, questions…</span></span>
            <span className="kbd hidden sm:inline-flex">Ctrl K</span>
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1.5">
            {!online && (
              <span className="chip !border-warn/40 !text-warn" title="Offline — everything still works">
                <WifiOff size={12} /> offline
              </span>
            )}
            <button onClick={() => nav(randomRevision(ci))} className="rounded p-2 text-dim hover:bg-panel2 hover:text-fg" title="Random revision">
              <Dices size={17} />
            </button>
            <Link to="/progress" className="flex items-center gap-1.5 rounded px-2 py-1.5 text-sm hover:bg-panel2" title="Daily streak">
              <Flame size={16} className={p.streak ? "text-warn drop-shadow-[0_0_6px_rgb(var(--warn))]" : "text-mute"} />
              <span className="font-mono tabular-nums">{p.streak}</span>
            </Link>
            <Link to="/progress" className="hidden items-center gap-2 rounded px-2 py-1.5 hover:bg-panel2 sm:flex">
              <span className="font-mono text-xs text-violet">LV {p.level}</span>
              <span className="font-mono text-xs" style={{ color: p.rank.color }}>{p.rank.id}</span>
            </Link>
          </div>
        </div>
        {ci.pendingBundled && (
          <div className="flex flex-wrap items-center gap-3 border-t border-violet/30 bg-violet/10 px-4 py-2 text-sm sm:px-6">
            <span className="text-fg">Content update available: <b>{ci.pendingBundled.raw.meta.version}</b> · {ci.pendingBundled.diff.counts.new} new · {ci.pendingBundled.diff.counts.updated} updated</span>
            <Link to="/import?bundled=1" className="link">Review changes</Link>
            <button className="text-mute hover:text-fg" onClick={dismissPendingBundled}>Dismiss</button>
          </div>
        )}
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-40 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)}>
            <motion.aside className="h-full w-72 overflow-y-auto border-r border-line bg-bg" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "tween", duration: 0.2 }} onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <span className="h-display text-sm">INTERVIEW OS</span>
                <button onClick={() => setDrawer(false)} className="p-1 text-dim">
                  <X size={18} />
                </button>
              </div>
              <div className="p-3">
                <PlayerChip />
              </div>
              <SideNav onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="px-4 pb-28 pt-6 sm:px-6 lg:ml-60 lg:px-8 lg:pb-12">
        <div className="mx-auto max-w-[1280px]">{children}</div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {MOBILE_NAV.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.to === "/"} className={({ isActive }) => cn("flex flex-col items-center gap-1 py-2.5 text-[10px]", isActive ? "text-violet" : "text-mute")}>
            <i.icon size={18} />
            {i.label}
          </NavLink>
        ))}
        <button onClick={() => setDrawer(true)} className="flex flex-col items-center gap-1 py-2.5 text-[10px] text-mute">
          <Menu size={18} />
          More
        </button>
      </nav>
    </div>
  );
}
