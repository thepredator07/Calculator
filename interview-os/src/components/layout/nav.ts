import { Brain, Crosshair, Flame, FolderKanban, GitBranch, Gauge, Layers, LayoutDashboard, Library, Settings, Skull, Swords, Target, TrendingUp, Upload, Zap } from "lucide-react";

export const NAV = [
  { group: "Command", items: [{ to: "/", label: "Command Center", icon: LayoutDashboard }] },
  {
    group: "Knowledge",
    items: [
      { to: "/topics", label: "Topics", icon: Library },
      { to: "/skills", label: "Skill Tree", icon: GitBranch },
      { to: "/flashcards", label: "Flashcards", icon: Layers },
    ],
  },
  {
    group: "Combat",
    items: [
      { to: "/interview", label: "Interview Arena", icon: Swords },
      { to: "/practice", label: "Practice", icon: Crosshair },
      { to: "/production", label: "Production Arena", icon: Flame },
      { to: "/boss", label: "Boss Battles", icon: Skull },
    ],
  },
  {
    group: "Growth",
    items: [
      { to: "/progress", label: "Progress", icon: TrendingUp },
      { to: "/weakness", label: "Weak Areas", icon: Target },
      { to: "/readiness", label: "Readiness", icon: Gauge },
    ],
  },
  {
    group: "Me",
    items: [
      { to: "/projects", label: "Project Experience", icon: FolderKanban },
      { to: "/tomorrow", label: "Interview Tomorrow", icon: Zap },
    ],
  },
  {
    group: "System",
    items: [
      { to: "/import", label: "Content Ingestion", icon: Upload },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const MOBILE_NAV = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/topics", label: "Topics", icon: Library },
  { to: "/practice", label: "Practice", icon: Crosshair },
  { to: "/production", label: "Prod", icon: Flame },
  { to: "/progress", label: "Progress", icon: TrendingUp },
];
export { Brain };
