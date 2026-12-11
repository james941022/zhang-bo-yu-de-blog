import { useMemo, useState, type ReactNode } from "react";

// A small, safe Markdown renderer for this blog: headings, paragraphs, lists,
// tables, blockquotes, links, images, inline code, and fenced code blocks with
// a lightweight syntax highlighter and one-click copy. Raw HTML in the source
// is always rendered as text, never injected.

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const KEYWORDS =
  /\b(def|return|if|elif|else|for|while|import|from|class|None|True|False|lambda|with|as|in|is|not|and|or|pass|break|continue|function|const|let|var|new|await|async|public|static|void|int|include|namespace|using|std|cout|cin|endl|sudo|echo|docker|cd|ls|export|FROM|WORKDIR|COPY|RUN|CMD)\b/g;

export function highlightCode(code: string): string {
  // Tokenize on strings and comments first so keywords inside them stay plain.
  const tokenRe = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|#[^\n]*|\/\/[^\n]*)/g;
  let html = "";
  let last = 0;
  const plain = (segment: string) =>
    escapeHtml(segment)
      .replace(KEYWORDS, '<span style="color:#7ee0ff">$1</span>')
      .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span style="color:#ffcf7d">$1</span>');
  for (const m of code.matchAll(tokenRe)) {
    const idx = m.index ?? 0;
    html += plain(code.slice(last, idx));
    const tok = m[0];
    const isComment = tok.startsWith("#") || tok.startsWith("//");
    html += `<span style="color:${isComment ? "#7d8ea3" : "#a5e8a1"}">${escapeHtml(tok)}</span>`;
    last = idx + tok.length;
  }
  html += plain(code.slice(last));
  return html;
}

function renderInline(text: string, onImageClick?: (src: string) => void, keyPrefix = ""): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /(!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(re)) {
    const idx = m.index ?? 0;
    if (idx > last) parts.push(text.slice(last, idx));
    const tok = m[0];
    const key = `${keyPrefix}-${k++}`;
    if (tok.startsWith("![")) {
      const inner = tok.match(/!\[([^\]]*)\]\(([^)]+)\)/);
      if (inner) {
        const src = inner[2] ?? "";
        parts.push(
          <img
            key={key}
            src={src}
            alt={inner[1] ?? ""}
            loading="lazy"
            className="my-3 cursor-zoom-in"
            onClick={() => onImageClick?.(src)}
          />,
        );
      }
    } else if (tok.startsWith("[")) {
      const inner = tok.match(/\[([^\]]+)\]\(([^)]+)\)/);
      if (inner) {
        parts.push(
          <a key={key} href={inner[2]} target="_blank" rel="noreferrer">
            {inner[1]}
          </a>,
        );
      }
    } else if (tok.startsWith("`")) {
      parts.push(<code key={key}>{tok.slice(1, -1)}</code>);
    } else if (tok.startsWith("**")) {
      parts.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
    } else {
      parts.push(<em key={key}>{tok.slice(1, -1)}</em>);
    }
    last = idx + tok.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  const html = useMemo(() => highlightCode(code), [code]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="my-4 overflow-hidden rounded-2xl" style={{ background: "var(--code-bg)" }}>
      <div className="flex items-center justify-between px-4 py-2">
        <span className="flex items-center gap-1.5" aria-hidden="true">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#ff5f57" }} />
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#febc2e" }} />
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#28c840" }} />
          <span className="ml-2 text-xs" style={{ color: "#93a9bd" }}>{lang || "code"}</span>
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label="複製程式碼"
          className="rounded-lg px-2.5 py-1 text-xs font-medium text-white transition hover:bg-white/10"
          style={{ minHeight: "1.75rem" }}
        >
          {copied ? "已複製 ✓" : "複製"}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 pb-4 pt-1 text-[13px] leading-6" style={{ color: "#e8f2fa" }}>
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}

interface Block {
  kind: "code" | "lines";
  lang?: string;
  code?: string;
  lines?: string[];
}

function splitBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  const lines = md.split("\n");
  let buf: string[] = [];
  let i = 0;
  const flush = () => {
    if (buf.length) blocks.push({ kind: "lines", lines: buf });
    buf = [];
  };
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      flush();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i] ?? "")) {
        codeLines.push(lines[i] ?? "");
        i++;
      }
      i++;
      blocks.push({ kind: "code", lang: fence[1] ?? "", code: codeLines.join("\n") });
    } else {
      buf.push(line);
      i++;
    }
  }
  flush();
  return blocks;
}

function renderLines(lines: string[], onImageClick?: (src: string) => void, prefix = "b"): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  let k = 0;
  const key = () => `${prefix}-${k++}`;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (!line.trim()) {
      i++;
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = (heading[1] ?? "#").length;
      const content = renderInline(heading[2] ?? "", onImageClick, key());
      if (level === 1) out.push(<h2 key={key()} className="font-display mt-7 mb-3 text-2xl font-bold">{content}</h2>);
      else if (level === 2) out.push(<h2 key={key()} className="font-display mt-7 mb-3 text-[22px] font-bold">{content}</h2>);
      else if (level === 3) out.push(<h3 key={key()} className="font-display mt-6 mb-2 text-lg font-bold">{content}</h3>);
      else out.push(<h4 key={key()} className="font-display mt-5 mb-2 text-base font-bold">{content}</h4>);
      i++;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      out.push(<hr key={key()} className="my-6" style={{ borderColor: "var(--border)" }} />);
      i++;
      continue;
    }
    if (line.trimStart().startsWith("|") && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1] ?? "")) {
      const headerCells = line.split("|").map((c) => c.trim()).filter(Boolean);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && (lines[i] ?? "").trimStart().startsWith("|")) {
        rows.push((lines[i] ?? "").split("|").map((c) => c.trim()).filter(Boolean));
        i++;
      }
      out.push(
        <table key={key()}>
          <thead>
            <tr>{headerCells.map((c, ci) => <th key={ci}>{renderInline(c, onImageClick, `${key()}-h${ci}`)}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={ri}>{r.map((c, ci) => <td key={ci}>{renderInline(c, onImageClick, `${key()}-r${ri}c${ci}`)}</td>)}</tr>
            ))}
          </tbody>
        </table>,
      );
      continue;
    }
    if (line.trimStart().startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trimStart().startsWith(">")) {
        quoteLines.push((lines[i] ?? "").replace(/^\s*>\s?/, ""));
        i++;
      }
      out.push(<blockquote key={key()}>{renderInline(quoteLines.join(" "), onImageClick, key())}</blockquote>);
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i] ?? "")) {
        items.push((lines[i] ?? "").replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      out.push(
        <ul key={key()}>
          {items.map((item, ii) => <li key={ii}>{renderInline(item, onImageClick, `${key()}-li${ii}`)}</li>)}
        </ul>,
      );
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i] ?? "")) {
        items.push((lines[i] ?? "").replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      out.push(
        <ol key={key()}>
          {items.map((item, ii) => <li key={ii}>{renderInline(item, onImageClick, `${key()}-li${ii}`)}</li>)}
        </ol>,
      );
      continue;
    }
    // Paragraph: gather until a blank line or a block starter.
    const para: string[] = [line];
    i++;
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() &&
      !/^(#{1,4}\s|```|>|\s*[-*]\s+|\s*\d+\.\s+|\s*\|)/.test(lines[i] ?? "")
    ) {
      para.push(lines[i] ?? "");
      i++;
    }
    out.push(<p key={key()}>{renderInline(para.join(" "), onImageClick, key())}</p>);
  }
  return out;
}

export function Markdown({ source, onImageClick }: { source: string; onImageClick?: (src: string) => void }) {
  const blocks = useMemo(() => splitBlocks(source), [source]);
  return (
    <div className="markdown-body">
      {blocks.map((block, bi) =>
        block.kind === "code" ? (
          <CodeBlock key={bi} code={block.code ?? ""} lang={block.lang ?? ""} />
        ) : (
          <div key={bi}>{renderLines(block.lines ?? [], onImageClick, `b${bi}`)}</div>
        ),
      )}
    </div>
  );
}
