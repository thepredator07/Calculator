import { parseMarkdown } from "./markdown";
import type { RawContent } from "@/types/content";

/**
 * DOCX → Markdown → RawContent.
 * Uses mammoth (works in the browser and in Node). Word heading styles become #/##/###,
 * a paragraph style named "Code" (or Consolas/Courier runs) becomes a fenced block.
 * The HTML→MD step is DOM-free so the same code runs in the CLI ingest script.
 */
const STYLE_MAP = [
  "p[style-name='Code'] => pre:separator('\\n')",
  "p[style-name='Code Block'] => pre:separator('\\n')",
  "p[style-name='Source Code'] => pre:separator('\\n')",
  // Title paragraphs are sheet banners in revision documents, not topics → plain paragraphs.
  "p[style-name='Title'] => p:fresh",
];

const decode = (s: string) =>
  s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");

const looksLikeCode = (t: string) => /[;{}]\s*$|\b(new|return|class|public|private|void|import)\b|=\s*\w+\(|\)\s*;|\/\//m.test(t);
const fenceLang = (code: string) =>
  /^\s*(flowchart|graph|sequenceDiagram)/.test(code) ? "mermaid" : looksLikeCode(code) ? "java" : "text";

export function htmlToMarkdown(html: string): string {
  let s = html;
  s = s.replace(/<pre>([\s\S]*?)<\/pre>/gi, (_, c) => {
    const code = decode(c);
    return `\n\`\`\`${fenceLang(code)}\n${code}\n\`\`\`\n`;
  });
  // Multi-line paragraphs (Shift+Enter line breaks) are code samples or ASCII diagrams → fence them.
  s = s.replace(/<p[^>]*>((?:(?!<\/p>)[\s\S])*?<br\s*\/?>(?:(?!<\/p>)[\s\S])*?)<\/p>/gi, (_, c) => {
    const code = decode(c).replace(/\n+$/, "");
    const n = code.split("\n").length;
    // Only real code / diagrams get fenced; a 2-line header ("Sheet title<br>Topic 5 — …") becomes paragraphs.
    if (n < 2 || (!looksLikeCode(code) && !/[─│┌┐└┘├┤┼]/.test(code) && n < 4)) return code.split("\n").map((l) => `<p>${l}</p>`).join("");
    return `\n\`\`\`${fenceLang(code)}\n${code}\n\`\`\`\n`;
  });
  // Tables → GFM tables (first row = header).
  s = s.replace(/<table[^>]*>([\s\S]*?)<\/table>/gi, (_, body) => {
    const rows = [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((r) =>
      [...r[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) => decode(m[1]).replace(/\s+/g, " ").replace(/\|/g, "/").trim()),
    );
    if (!rows.length) return "";
    const head = `| ${rows[0].join(" | ")} |\n| ${rows[0].map(() => "---").join(" | ")} |`;
    return `\n${head}\n${rows.slice(1).map((r) => `| ${r.join(" | ")} |`).join("\n")}\n`;
  });
  s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, l, c) => `\n${"#".repeat(Number(l))} ${decode(c).trim()}\n`);
  s = s.replace(/<strong>([\s\S]*?)<\/strong>/gi, "**$1**").replace(/<em>([\s\S]*?)<\/em>/gi, "$1");
  let depth = 0;
  const stack: string[] = [];
  s = s.replace(/<(\/?)(ul|ol|li)[^>]*>/gi, (_, close, tag) => {
    tag = tag.toLowerCase();
    if (tag === "ul" || tag === "ol") {
      if (close) stack.pop(), depth--;
      else stack.push(tag), depth++;
      return "\n";
    }
    if (close) return "\n";
    const indent = "  ".repeat(Math.max(0, depth - 1));
    return `\n${indent}${stack[stack.length - 1] === "ol" ? "1." : "-"} `;
  });
  s = s.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, c) => `\n${decode(c)}\n`);
  s = decode(s);
  // Bold markers that wrap a whole list item / line are noise for parsing.
  return s.replace(/\*\*\s*\*\*/g, "").replace(/\n{3,}/g, "\n\n").trim();
}

export async function parseDocx(buffer: ArrayBuffer | Uint8Array): Promise<{ content: RawContent; markdown: string; warnings: string[] }> {
  const mammoth = await import("mammoth");
  const input =
    typeof window === "undefined"
      ? { buffer: Buffer.from(buffer as Uint8Array) }
      : { arrayBuffer: buffer instanceof Uint8Array ? (buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer) : buffer };
  const res = await (mammoth as any).convertToHtml(input, { styleMap: STYLE_MAP });
  const markdown = htmlToMarkdown(res.value);
  return { content: parseMarkdown(markdown), markdown, warnings: res.messages.map((m: { message: string }) => m.message) };
}
