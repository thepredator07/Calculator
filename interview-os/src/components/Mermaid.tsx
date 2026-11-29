import { useEffect, useId, useRef, useState } from "react";
import type { Flowchart } from "@/types/content";
import { flowToMermaid } from "@/engine/content-parser/flow";

/** Lazy-loads Mermaid (kept out of the main bundle) and renders a themed diagram. */
let mermaidPromise: Promise<typeof import("mermaid").default> | null = null;
function loadMermaid() {
  mermaidPromise ??= import("mermaid").then((m) => {
    const css = getComputedStyle(document.documentElement);
    const v = (n: string) => `rgb(${css.getPropertyValue(n).trim().split(" ").join(",")})`;
    m.default.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: "base",
      fontFamily: '"JetBrains Mono", monospace',
      flowchart: { curve: "basis", padding: 12, nodeSpacing: 28, rankSpacing: 34, htmlLabels: true },
      themeVariables: {
        background: "transparent",
        primaryColor: v("--panel2"),
        primaryBorderColor: v("--violet"),
        primaryTextColor: v("--fg"),
        lineColor: v("--cyan"),
        secondaryColor: v("--panel"),
        tertiaryColor: v("--panel"),
        edgeLabelBackground: v("--bg"),
        fontSize: "13px",
      },
    });
    return m.default;
  });
  return mermaidPromise;
}

export function Mermaid({ chart, className }: { chart: Flowchart | string; className?: string }) {
  const src = typeof chart === "string" ? chart : flowToMermaid(chart);
  const id = "m" + useId().replace(/[^a-z0-9]/gi, "");
  const ref = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setErr(null);
    loadMermaid()
      .then((m) => m.render(id, src))
      .then(({ svg }) => alive && ref.current && (ref.current.innerHTML = svg))
      .catch((e) => alive && setErr(String(e?.message ?? e)));
    return () => {
      alive = false;
    };
  }, [src, id]);
  if (err)
    return (
      <div className="rounded border border-danger/40 bg-danger/5 p-3 text-xs">
        <div className="label !text-danger">Diagram error</div>
        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-dim">{src}</pre>
      </div>
    );
  return <div ref={ref} className={"mermaid-host grid min-h-[80px] place-items-center " + (className ?? "")} aria-label="Flow diagram" />;
}
