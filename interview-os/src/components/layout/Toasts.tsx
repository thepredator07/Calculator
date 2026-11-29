import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Award, ChevronsUp, Crown, Skull, Sparkles, Zap } from "lucide-react";
import { bus, type AppEvent } from "@/lib/bus";
import { play } from "@/engine/sound/sound";

interface Toast {
  id: number;
  e: AppEvent;
}
let n = 0;

/** XP toasts + full-screen moments for level-up / rank-up. Sounds hook in here. */
export function Toasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [moment, setMoment] = useState<AppEvent | null>(null);
  useEffect(
    () =>
      bus.on((e) => {
        if (e.type === "level-up" || e.type === "rank-up") {
          setMoment(e);
          play(e.type === "rank-up" ? "boss" : "level");
          setTimeout(() => setMoment(null), 2600);
          return;
        }
        play(e.type === "xp" ? "xp" : e.type === "boss-defeated" ? "boss" : e.type === "achievement" ? "achievement" : "quest");
        const id = ++n;
        setToasts((t) => {
          // Merge consecutive XP toasts into one.
          const last = t[t.length - 1];
          if (e.type === "xp" && last?.e.type === "xp") return [...t.slice(0, -1), { id, e: { ...e, amount: e.amount + last.e.amount, reason: e.reason } }];
          return [...t.slice(-3), { id, e }];
        });
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
      }),
    [],
  );
  return (
    <>
      <div className="pointer-events-none fixed bottom-20 right-3 z-50 flex flex-col items-end gap-2 md:bottom-5 md:right-5">
        <AnimatePresence>
          {toasts.map(({ id, e }) => (
            <motion.div key={id} layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="panel flex items-center gap-2.5 !bg-panel px-3.5 py-2 shadow-glow">
              <Icon e={e} />
              <span className="text-sm">{text(e)}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {moment && (
          <motion.div className="pointer-events-none fixed inset-0 z-[60] grid place-items-center bg-black/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", damping: 14 }} className="text-center">
              <div className="label !text-cyan">{moment.type === "rank-up" ? "Rank up" : "Level up"}</div>
              <div className="h-display glow-text mt-2 text-6xl text-white">{moment.type === "rank-up" ? moment.rank : `LV ${moment.type === "level-up" ? moment.level : ""}`}</div>
              {moment.type === "rank-up" && <div className="mt-2 font-mono text-sm uppercase tracking-[0.3em] text-violet">{moment.title}</div>}
              <motion.div className="mx-auto mt-5 h-px bg-gradient-to-r from-transparent via-violet to-transparent" initial={{ width: 0 }} animate={{ width: 320 }} transition={{ duration: 0.8 }} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const text = (e: AppEvent) =>
  e.type === "xp" ? <><b className="font-mono text-violet">+{e.amount} XP</b> <span className="text-dim">· {e.reason}</span></>
  : e.type === "quest-complete" ? <>Quest complete · <b>{e.label}</b></>
  : e.type === "achievement" ? <>Achievement · <b>{e.label}</b></>
  : e.type === "boss-defeated" ? <>Boss battle finished · <b>{e.score}/100</b></>
  : e.type === "toast" ? e.message : null;

function Icon({ e }: { e: AppEvent }) {
  const C = e.type === "xp" ? Zap : e.type === "quest-complete" ? Sparkles : e.type === "achievement" ? Award : e.type === "boss-defeated" ? Skull : e.type === "rank-up" ? Crown : ChevronsUp;
  return <C size={15} className="text-violet" />;
}
