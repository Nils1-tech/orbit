"use client";

/* Renders a model reply. We walk marked's tokens and build React elements ourselves, so
   nothing a model or web page writes is ever injected as HTML. Works mid-stream too. */

import { Fragment, useMemo, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { marked, type Token, type Tokens } from "marked";

const ENTITIES: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": "\u00a0",
};
const decode = (s: string) => s.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m]);

// Some models cite as 【1】; our source list is numbered [1].
const tidy = (s: string) => s.replace(/【(\d+)[^】\n]*】/g, "[$1]");

const ALIGN = { left: "text-left", center: "text-center", right: "text-right" } as const;

export default function ChatMarkdown({ text }: { text: string }) {
  const tokens = useMemo(() => marked.lexer(tidy(text), { gfm: true, breaks: true }), [text]);
  return (
    <div className="break-words text-sm leading-relaxed text-ink [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
      {render(tokens)}
    </div>
  );
}

function render(tokens: Token[] | undefined): ReactNode {
  return tokens?.map((t, i) => <Fragment key={i}>{renderToken(t as Tokens.Generic)}</Fragment>);
}

function renderToken(t: Tokens.Generic): ReactNode {
  switch (t.type) {
    case "paragraph":
      return <p className="my-2.5">{render(t.tokens)}</p>;
    case "heading":
      return (
        <p role="heading" aria-level={Math.min(6, t.depth + 1)} className={`mb-1.5 mt-4 font-semibold ${t.depth <= 2 ? "text-base" : ""}`}>
          {render(t.tokens)}
        </p>
      );
    case "list": {
      const List = t.ordered ? "ol" : "ul";
      return (
        <List start={t.ordered ? Number(t.start) || 1 : undefined} className={`my-2.5 space-y-1 pl-5 ${t.ordered ? "list-decimal" : "list-disc"}`}>
          {(t as Tokens.List).items.map((item, i) => (
            <li key={i} className="pl-0.5 marker:text-ink-faint [&>p:first-child]:mt-0 [&>p:last-child]:mb-0">
              {item.task && (item.checked ? "☑ " : "☐ ")}
              {render(item.tokens)}
            </li>
          ))}
        </List>
      );
    }
    case "table": {
      const table = t as Tokens.Table;
      const align = (i: number) => ALIGN[table.align[i] ?? "left"];
      return (
        <div className="my-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full border-collapse text-[13px]">
            <thead className="bg-paper-sunk">
              <tr>
                {table.header.map((c, i) => (
                  <th key={i} className={`px-3 py-2 font-semibold ${align(i)}`}>{render(c.tokens)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, r) => (
                <tr key={r} className="border-t border-line align-top">
                  {row.map((c, i) => (
                    <td key={i} className={`px-3 py-2 ${align(i)}`}>{render(c.tokens)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case "blockquote":
      return <blockquote className="my-2.5 border-l-2 border-line pl-3 text-ink-soft">{render(t.tokens)}</blockquote>;
    case "code":
      return <CodeBlock code={t.text} lang={t.lang} />;
    case "hr":
      return <hr className="my-4 border-line" />;
    case "strong":
      return <strong className="font-semibold">{render(t.tokens)}</strong>;
    case "em":
      return <em>{render(t.tokens)}</em>;
    case "del":
      return <del>{render(t.tokens)}</del>;
    case "codespan":
      return <code className="rounded bg-paper-sunk px-1 py-0.5 font-mono text-[0.9em]">{t.text}</code>;
    case "link":
      // Only real web and mail links are clickable; anything else shows as plain text.
      return /^(https?:|mailto:)/i.test(t.href) ? (
        <a href={t.href} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline underline-offset-2">
          {render(t.tokens)}
        </a>
      ) : (
        render(t.tokens)
      );
    case "image":
      return t.text;
    case "br":
      return <br />;
    case "html":
      return /^<br\s*\/?>$/i.test(t.raw.trim()) ? <br /> : t.raw;
    case "space":
    case "def":
      return null;
    default:
      return t.tokens ? render(t.tokens) : decode(t.text ?? t.raw);
  }
}

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  }
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-line bg-ink">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
        <span className="text-[11px] font-medium uppercase tracking-wide text-paper/60">
          {lang || "code"}
        </span>
        <button
          onClick={copy}
          className="inline-flex items-center gap-1 text-[11px] text-paper/70 hover:text-white"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto px-3.5 py-3 text-[13px] leading-relaxed text-paper">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}
