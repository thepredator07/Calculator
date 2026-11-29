import { useMemo, useState } from "react";
import { useContent } from "@/store/content";
import { useUser } from "@/store/user";
import { FlashcardDeck } from "@/components/FlashcardDeck";
import { PageHeader, Stat } from "@/components/ui";
import { Pill } from "./Topics";
import { isDue } from "@/engine/revision/srs";
import { shuffle } from "@/lib/utils";

export default function Flashcards() {
  const ci = useContent();
  const fp = useUser((s) => s.flashcards);
  const [mode, setMode] = useState<"due" | "new" | "all" | "weak">("due");
  const [topic, setTopic] = useState("all");
  const [nonce, setNonce] = useState(0);
  const counts = {
    due: ci.flashcards.filter((c) => isDue(fp[c.id]?.srs)).length,
    new: ci.flashcards.filter((c) => !fp[c.id]).length,
    weak: ci.flashcards.filter((c) => fp[c.id]?.history.slice(-3).includes("again")).length,
  };
  // Freeze the deck when the session starts so ratings don't reshuffle it mid-review.
  const deck = useMemo(() => {
    let cs = ci.flashcards.filter((c) => topic === "all" || c.topicId === topic);
    if (mode === "due") cs = cs.filter((c) => isDue(fp[c.id]?.srs));
    if (mode === "new") cs = cs.filter((c) => !fp[c.id]);
    if (mode === "weak") cs = cs.filter((c) => fp[c.id]?.history.slice(-3).includes("again"));
    return shuffle(cs).slice(0, 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ci, mode, topic, nonce]);
  const empty = mode === "due" && !deck.length;
  return (
    <div>
      <PageHeader kicker="Spaced revision" title="Flashcards">Again → 1d · Hard → 2d · Good → 5d · Easy → 14d (configurable). Successful streaks stretch the interval.</PageHeader>
      <div className="panel mb-5 grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
        <Stat label="Cards" value={ci.flashcards.length} />
        <Stat label="Due now" value={counts.due} />
        <Stat label="New" value={counts.new} />
        <Stat label="Struggling" value={counts.weak} />
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(["due", "new", "weak", "all"] as const).map((m) => <Pill key={m} tone="cyan" active={mode === m} onClick={() => (setMode(m), setNonce((n) => n + 1))}>{m}</Pill>)}
        <select className="input ml-auto !w-auto" value={topic} onChange={(e) => (setTopic(e.target.value), setNonce((n) => n + 1))}>
          <option value="all">All topics</option>
          {ci.content.topics.filter((t) => t.flashcards.length).map((t) => <option key={t.id} value={t.id}>{t.title} ({t.flashcards.length})</option>)}
        </select>
      </div>
      {empty ? (
        <div className="panel p-8 text-center">
          <div className="label !text-ok">Nothing due</div>
          <p className="mt-2 text-sm text-dim">You're clear for today. Study new cards?</p>
          <button className="link mt-3 text-sm" onClick={() => (setMode("new"), setNonce((n) => n + 1))}>Start {counts.new} new cards →</button>
        </div>
      ) : (
        <FlashcardDeck cards={deck} categoryOf={(id) => ci.byId.get(id)?.category ?? ""} />
      )}
    </div>
  );
}
