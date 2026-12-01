/**
 * Minimal, safe markdown → React elements. No raw HTML is ever interpreted: every piece of text
 * becomes a React text node (escaped by React). Links are kept only for http/https URLs.
 * Supports: paragraphs, headings (as bold lines), bullet + numbered lists, bold, inline code,
 * fenced code blocks, [links](https://…) and bare https:// URLs.
 */
import type { ReactNode } from "react";

type Block =
  | { t: "p"; text: string }
  | { t: "h"; text: string }
  | { t: "code"; text: string; lang: string }
  | { t: "ul" | "ol"; items: string[]; start: number };

const BULLET = /^\s*[-*+]\s+(.*)$/;
const NUMBER = /^\s*(\d{1,9})[.)]\s+(.*)$/;
const FENCE = /^\s*(```|~~~)\s*([\w+-]*)\s*$/;
const HEADING = /^\s{0,3}#{1,6}\s+(.*?)\s*#*\s*$/;

export function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ t: "p", text: para.join("\n") });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(FENCE);
    if (fence) {
      flush();
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      blocks.push({ t: "code", text: body.join("\n"), lang: fence[2] });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    const h = line.match(HEADING);
    if (h) {
      flush();
      blocks.push({ t: "h", text: h[1] });
      continue;
    }
    const b = line.match(BULLET);
    const n = line.match(NUMBER);
    if (b || n) {
      flush();
      const kind = b ? "ul" : "ol";
      const re = b ? BULLET : NUMBER;
      const items: string[] = [];
      const start = n ? Number(n[1]) : 1;
      while (i < lines.length) {
        const m = lines[i].match(re);
        if (m) {
          items.push(b ? m[1] : m[2]);
          i++;
        } else if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length) {
          items[items.length - 1] += " " + lines[i].trim(); // continuation line
          i++;
        } else break;
      }
      i--;
      blocks.push({ t: kind, items, start });
      continue;
    }
    para.push(line);
  }
  flush();
  return blocks;
}

export function safeHref(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

// Order matters: code first (its content is literal), then links, bold, bare URLs.
const INLINE = /(`+)([^`]+?)\1|\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+?)\*\*|__([^_\n]+?)__|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g;

export function renderInline(text: string, keyBase = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    const key = `${keyBase}-${k++}`;
    if (m[2] !== undefined) {
      out.push(
        <code key={key} className="rounded-[6px] bg-row-hover px-1 py-px font-mono text-[0.9em]">
          {m[2]}
        </code>,
      );
    } else if (m[3] !== undefined) {
      const href = safeHref(m[4]);
      out.push(href ? <ExtLink key={key} href={href}>{renderInline(m[3], key)}</ExtLink> : m[0]);
    } else if (m[5] !== undefined || m[6] !== undefined) {
      out.push(
        <strong key={key} className="font-semibold">
          {renderInline(m[5] ?? m[6], key)}
        </strong>,
      );
    } else if (m[7] !== undefined) {
      const href = safeHref(m[7]);
      out.push(href ? <ExtLink key={key} href={href}>{m[7]}</ExtLink> : m[7]);
    }
    last = idx + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  // Keep single newlines inside a paragraph as line breaks.
  return out.flatMap((node, i): ReactNode[] =>
    typeof node === "string"
      ? node.split("\n").flatMap((part, j) => (j === 0 ? [part] : [<br key={`${keyBase}-br-${i}-${j}`} />, part]))
      : [node],
  );
}

function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="break-words text-accent-text underline underline-offset-2 hover:decoration-2"
    >
      {children}
      <span className="sr-only"> (opens in new tab)</span>
    </a>
  );
}

export function Markdown({ text, className = "" }: { text: string; className?: string }) {
  const blocks = parseBlocks(text);
  return (
    <div className={`space-y-2 break-words ${className}`}>
      {blocks.map((b, i) => {
        const key = `b${i}`;
        switch (b.t) {
          case "p":
            return <p key={key}>{renderInline(b.text, key)}</p>;
          case "h":
            return (
              <p key={key} className="font-semibold">
                {renderInline(b.text, key)}
              </p>
            );
          case "code":
            return (
              <pre
                key={key}
                className="overflow-x-auto rounded-sm border border-divider bg-row-zebra p-3 font-mono text-caption"
                tabIndex={0}
                aria-label={b.lang ? `${b.lang} code` : "Code"}
              >
                <code>{b.text}</code>
              </pre>
            );
          case "ul":
            return (
              <ul key={key} className="list-disc space-y-1 pl-5 marker:text-ink-2">
                {b.items.map((it, j) => (
                  <li key={j}>{renderInline(it, `${key}-${j}`)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={key} start={b.start} className="list-decimal space-y-1 pl-5 marker:text-ink-2">
                {b.items.map((it, j) => (
                  <li key={j}>{renderInline(it, `${key}-${j}`)}</li>
                ))}
              </ol>
            );
        }
      })}
    </div>
  );
}
