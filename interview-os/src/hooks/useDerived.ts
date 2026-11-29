import { useEffect, useMemo, useRef } from "react";
import { useContent } from "@/store/content";
import { actions, useUser } from "@/store/user";
import { computeReadiness } from "@/engine/scoring/mastery";
import { generateQuests } from "@/engine/quests/quests";
import { levelFromXp, rankFor } from "@/engine/progress/levels";
import { currentStreak } from "@/engine/progress/streak";
import { ACHIEVEMENTS } from "@/engine/progress/achievements";
import { bus } from "@/lib/bus";
import { dayKey } from "@/lib/date";

export function useReadiness() {
  const ci = useContent();
  const user = useUser();
  return useMemo(() => computeReadiness(ci.content, user), [ci, user]);
}

export function usePlayer() {
  const user = useUser();
  const r = useReadiness();
  return useMemo(() => {
    const lvl = levelFromXp(user.xp);
    return { ...lvl, xp: user.xp, readiness: r.overall, ...rankFor(lvl.level, r.overall), streak: currentStreak(user) };
  }, [user, r]);
}

export function useQuests() {
  const ci = useContent();
  const user = useUser();
  const r = useReadiness();
  return useMemo(() => generateQuests(ci.content, user, r, dayKey()), [ci, user, r]);
}

/** App-level watchers: auto-claim finished quests, unlock achievements, announce rank-ups. */
export function useGameWatchers() {
  const user = useUser();
  const q = useQuests();
  const p = usePlayer();
  const lastRank = useRef<string | null>(null);
  useEffect(() => {
    q.quests.filter((x) => x.done && !x.claimed).forEach((x) => actions.completeQuest(x.id, x.label, x.xp));
  }, [q]);
  useEffect(() => {
    ACHIEVEMENTS.forEach((a) => !user.achievements[a.id] && a.test(user) && actions.unlockAchievement(a.id, a.label));
  }, [user]);
  useEffect(() => {
    if (lastRank.current && lastRank.current !== p.rank.id && p.idx > 0) bus.emit({ type: "rank-up", rank: p.rank.id, title: p.rank.title });
    lastRank.current = p.rank.id;
  }, [p.rank.id, p.idx]);
}

/** Counts focused minutes on a page (visible tab only) and credits them to a topic. */
export function useStudyTimer(topicId?: string) {
  useEffect(() => {
    let acc = 0;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") acc += 1;
      if (acc >= 60) {
        actions.addMinutes(topicId, 1);
        acc = 0;
      }
    }, 1000);
    return () => clearInterval(t);
  }, [topicId]);
}
