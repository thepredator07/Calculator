import { lazy, Suspense, useEffect, useState } from "react";
import { HashRouter, Route, Routes } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { Layout } from "@/components/layout/Layout";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { Toasts } from "@/components/layout/Toasts";
import { initContent, setIncludeAi } from "@/store/content";
import { useUser } from "@/store/user";
import { setSoundEnabled } from "@/engine/sound/sound";
import Dashboard from "@/pages/Dashboard";

// Route-level code splitting keeps first paint fast; the SW precaches every chunk for offline.
const Topics = lazy(() => import("@/pages/Topics"));
const TopicPage = lazy(() => import("@/pages/TopicPage"));
const SkillTree = lazy(() => import("@/pages/SkillTree"));
const Flashcards = lazy(() => import("@/pages/Flashcards"));
const InterviewArena = lazy(() => import("@/pages/InterviewArena"));
const Practice = lazy(() => import("@/pages/Practice"));
const ProductionArena = lazy(() => import("@/pages/ProductionArena"));
const Boss = lazy(() => import("@/pages/Boss"));
const Progress = lazy(() => import("@/pages/Progress"));
const Weakness = lazy(() => import("@/pages/Weakness"));
const Readiness = lazy(() => import("@/pages/Readiness"));
const Projects = lazy(() => import("@/pages/Projects"));
const Tomorrow = lazy(() => import("@/pages/Tomorrow"));
const Import = lazy(() => import("@/pages/Import"));
const Settings = lazy(() => import("@/pages/Settings"));

export function App() {
  const settings = useUser((s) => s.settings);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setIncludeAi(settings.showStarterPack);
  }, [settings.showStarterPack]);
  useEffect(() => void initContent().finally(() => setReady(true)), []);
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.anim = settings.animations ? "on" : "off";
    setSoundEnabled(settings.sound);
  }, [settings.theme, settings.animations, settings.sound]);

  if (!ready) return <div className="grid h-full place-items-center font-mono text-xs uppercase tracking-[0.3em] text-mute">Loading system…</div>;
  return (
    <MotionConfig reducedMotion={settings.animations ? "user" : "always"}>
      <HashRouter>
        <Layout>
          <Suspense fallback={<div className="label p-10 text-center">Loading…</div>}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/topics" element={<Topics />} />
              <Route path="/topic/:id" element={<TopicPage />} />
              <Route path="/skills" element={<SkillTree />} />
              <Route path="/flashcards" element={<Flashcards />} />
              <Route path="/interview" element={<InterviewArena />} />
              <Route path="/practice" element={<Practice />} />
              <Route path="/production" element={<ProductionArena />} />
              <Route path="/boss" element={<Boss />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/weakness" element={<Weakness />} />
              <Route path="/readiness" element={<Readiness />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/tomorrow" element={<Tomorrow />} />
              <Route path="/import" element={<Import />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Dashboard />} />
            </Routes>
          </Suspense>
        </Layout>
        <CommandPalette />
        <Toasts />
      </HashRouter>
    </MotionConfig>
  );
}
