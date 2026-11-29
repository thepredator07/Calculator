import { Fragment, type ReactNode } from "react";

/**
 * Minimal, safe Markdown renderer for notes (no HTML injection): paragraphs, bullet and
 * numbered lists, GFM tables, fenced code, **bold**, `code`. Enough for revision notes.
 */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    out.push(tok.startsWith("**") ? <strong key={i++}>{tok.slice(2, -2)}</strong> : <code key={i++}>{tok.slice(1, -1)}</code>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Notes({ md, className }: { md: string; className?: string }) {
  const lines = md.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*```/.test(l)) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      blocks.push(<pre key={k++}>{buf.join("\n")}</pre>);
    } else if (/^\s*\|/.test(l)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        if (!/^\s*\|\s*-{3}/.test(lines[i])) rows.push(lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
        i++;
      }
      blocks.push(
        <div key={k++} className="overflow-x-auto">
          <table>
            <thead>
              <tr>{rows[0]?.map((c, j) => <th key={j}>{inline(c)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.slice(1).map((r, ri) => (
                <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^\s*(?:[-*•]|\d+[.)])\s+/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && (/^\s*(?:[-*•]|\d+[.)])\s+/.test(lines[i]) || (!lines[i].trim() && /^\s*(?:[-*•]|\d+[.)])\s+/.test(lines[i + 1] ?? "")))) {
        if (lines[i].trim()) items.push(lines[i].replace(/^\s*(?:[-*•]|\d+[.)])\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={k++}>
          {items.map((it, j) => (
            <li key={j}>{inline(it)}</li>
          ))}
        </ul>,
      );
    } else if (/^#{1,6}\s/.test(l)) {
      blocks.push(<div key={k++} className="label mt-4 !text-dim">{l.replace(/^#+\s*/, "")}</div>);
      i++;
    } else if (l.trim()) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim() && !/^\s*(```|\||[-*•]\s|\d+[.)]\s|#)/.test(lines[i])) buf.push(lines[i++]);
      blocks.push(<p key={k++}>{inline(buf.join(" "))}</p>);
    } else i++;
  }
  return <div className={"prose-notes " + (className ?? "")}>{blocks.map((b, j) => <Fragment key={j}>{b}</Fragment>)}</div>;
}
