import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { RotateCcw } from "lucide-react";
import type { FlashcardRef } from "@/types/content";
import type { Rating } from "@/types/progress";
import { actions, useUser } from "@/store/user";
import { Button, ProvBadge } from "@/components/ui";
import { play } from "@/engine/sound/sound";
import { dueLabel } from "@/lib/date";
import { cn } from "@/lib/utils";

const RATINGS: { r: Rating; label: string; key: string; cls: string }[] = [
  { r: "again", label: "Again", key: "1", cls: "border-danger/50 text-danger hover:bg-danger/10" },
  { r: "hard", label: "Hard", key: "2", cls: "border-warn/50 text-warn hover:bg-warn/10" },
  { r: "good", label: "Good", key: "3", cls: "border-cyan/50 text-cyan hover:bg-cyan/10" },
  { r: "easy", label: "Easy", key: "4", cls: "border-ok/50 text-ok hover:bg-ok/10" },
];

/** Flip-card deck with spaced-repetition ratings. Keys: Space flip, 1–4 rate. */
export function FlashcardDeck({ cards, categoryOf, onFinish }: { cards: FlashcardRef[]; categoryOf?: (topicId: string) => string; onFinish?: () => void }) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState<Record<Rating, number>>({ again: 0, hard: 0, good: 0, easy: 0, mastered: 0 });
  const progress = useUser((s) => s.flashcards);
  const deck = useMemo(() => cards, [cards]);
  const card = deck[i];
  useEffect(() => {
    setI(0);
    setFlipped(false);
  }, [deck]);

  const rate = (r: Rating) => {
    if (!card) return;
    actions.rateFlashcard(card.id, card.topicId, r, categoryOf?.(card.topicId));
    setDone((d) => ({ ...d, [r]: d[r] + 1 }));
    setFlipped(false);
    if (i + 1 >= deck.length) onFinish?.();
    setI((x) => x + 1);
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (/input|textarea/i.test((e.target as HTMLElement).tagName)) return;
      if (e.key === " ") (e.preventDefault(), setFlipped((f) => !f), play("flip"));
      const hit = RATINGS.find((x) => x.key === e.key);
      if (hit && flipped) rate(hit.r);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  if (!card)
    return (
      <div className="panel p-8 text-center">
        <div className="label !text-ok">Deck complete</div>
        <div className="mt-3 flex justify-center gap-4 font-mono text-sm">
          {RATINGS.map((x) => <span key={x.r} className={x.cls.split(" ")[1]}>{x.label} {done[x.r]}</span>)}
        </div>
        <Button className="mt-5" onClick={() => { setI(0); setDone({ again: 0, hard: 0, good: 0, easy: 0, mastered: 0 }); }}>
          <RotateCcw size={14} /> Again
        </Button>
      </div>
    );

  const p = progress[card.id];
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-mute">
        <span>{i + 1} / {deck.length} · {card.topicTitle}</span>
        <span>{p ? `next: ${dueLabel(p.srs.due)}` : "new card"}</span>
      </div>
      <div className="h-1 overflow-hidden rounded bg-line"><div className="h-full bg-violet transition-all" style={{ width: `${(i / deck.length) * 100}%` }} /></div>
      <div className="mt-4 [perspective:1200px]">
        <AnimatePresence mode="wait">
          <motion.button
            key={card.id + String(flipped)}
            onClick={() => (setFlipped((f) => !f), play("flip"))}
            initial={{ rotateX: flipped ? -80 : 80, opacity: 0 }}
            animate={{ rotateX: 0, opacity: 1 }}
            exit={{ rotateX: flipped ? 80 : -80, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className={cn("panel grid min-h-[260px] w-full place-items-center p-8 text-center", flipped && "border-violet/40 shadow-glow")}
          >
            <div>
              <div className="label mb-4">{flipped ? "Answer" : "Question"}</div>
              <div className={cn("whitespace-pre-line", flipped ? "text-lg leading-relaxed text-fg" : "h-display text-2xl text-white")}>{flipped ? card.back : card.front}</div>
              {!flipped && <div className="mt-6 text-[11px] text-mute">Click or press Space to reveal</div>}
              {card.provenance && card.provenance !== "source" && <div className="mt-4"><ProvBadge p={card.provenance} /></div>}
            </div>
          </motion.button>
        </AnimatePresence>
      </div>
      <div className={cn("mt-4 grid grid-cols-4 gap-2 transition-opacity", !flipped && "pointer-events-none opacity-30")}>
        {RATINGS.map((x) => (
          <button key={x.r} onClick={() => rate(x.r)} className={cn("rounded border bg-panel2/50 py-3 font-mono text-xs uppercase tracking-wider", x.cls)}>
            {x.label} <span className="ml-1 text-mute">{x.key}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
