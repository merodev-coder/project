import { useEffect, useRef, useState, useMemo } from 'react';
import Prism from 'prismjs';

// ── Language grammars ────────────────────────────────────────────────────────
// Import the languages the AI is most likely to return.
// Prism loads only "markup", "css", "clike", and "javascript" by default.
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-yaml';
import 'prismjs/components/prism-markdown';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import 'prismjs/components/prism-csharp';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-rust';
import 'prismjs/components/prism-docker';
import 'prismjs/components/prism-nginx';

// ── Types ────────────────────────────────────────────────────────────────────

/** A parsed segment: either plain text or a fenced code block. */
type Segment =
  | { type: 'text'; content: string }
  | { type: 'code'; lang: string; content: string };

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Map common aliases the AI might use to valid Prism grammar names. */
const LANG_ALIASES: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  yml: 'yaml',
  dockerfile: 'docker',
  'c++': 'cpp',
  'c#': 'csharp',
  cs: 'csharp',
  rs: 'rust',
  htm: 'html',
  html: 'markup',
  xml: 'markup',
  svg: 'markup',
};

function resolveGrammar(lang: string): string {
  const lower = lang.toLowerCase().trim();
  return LANG_ALIASES[lower] ?? lower;
}

/**
 * Split raw AI markdown into text + code segments.
 * Handles the triple-backtick fenced code block pattern:
 *   ```lang\n…code…\n```
 */
function parseSegments(raw: string): Segment[] {
  // Regex: match ```<optional lang>\n<code>\n```
  const fenceRe = /```(\w*)\n([\s\S]*?)```/g;
  const segments: Segment[] = [];
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = fenceRe.exec(raw)) !== null) {
    // Push any text before this code block
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: raw.slice(lastIndex, match.index) });
    }
    segments.push({
      type: 'code',
      lang: match[1] || 'plaintext',
      content: match[2],
    });
    lastIndex = match.index + match[0].length;
  }

  // Remaining text after the last code block
  if (lastIndex < raw.length) {
    segments.push({ type: 'text', content: raw.slice(lastIndex) });
  }

  return segments;
}

/** Basic inline markdown → HTML (bold, italic, inline code). */
function formatInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(
      /`(.*?)`/g,
      '<code class="bg-[#00d4c3]/20 text-[#00d4c3] px-1.5 py-0.5 rounded text-xs font-mono">$1</code>',
    )
    .replace(/\n/g, '<br />');
}

// ── Copy button ──────────────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="absolute right-2 top-2 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium text-zinc-400 backdrop-blur transition-colors hover:bg-white/10 hover:text-zinc-200"
    >
      {copied ? 'Copied!' : 'Copy'}
    </button>
  );
}

// ── Code block with Prism highlighting ───────────────────────────────────────

function HighlightedCode({ lang, code }: { lang: string; code: string }) {
  const codeRef = useRef<HTMLElement>(null);
  const grammar = resolveGrammar(lang);

  useEffect(() => {
    if (codeRef.current) {
      Prism.highlightElement(codeRef.current);
    }
  }, [code, grammar]);

  // Build the Prism class name (e.g. "language-javascript")
  const prismLang = Prism.languages[grammar] ? grammar : 'plaintext';

  return (
    <div className="group/code relative my-3 overflow-hidden rounded-lg border border-white/[0.08] bg-[#0d1117]">
      {/* Header bar with language badge */}
      <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.03] px-4 py-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          {lang || 'code'}
        </span>
        <CopyButton text={code} />
      </div>

      {/* Code body */}
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed !bg-transparent !m-0">
        <code ref={codeRef} className={`language-${prismLang}`}>
          {code}
        </code>
      </pre>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

interface MessageContentProps {
  content: string;
}

export default function MessageContent({ content }: MessageContentProps) {
  const segments = useMemo(() => parseSegments(content), [content]);

  return (
    <div className="text-sm leading-relaxed text-zinc-100">
      {segments.map((seg, i) =>
        seg.type === 'code' ? (
          <HighlightedCode key={i} lang={seg.lang} code={seg.content} />
        ) : (
          <span
            key={i}
            dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(seg.content) }}
          />
        ),
      )}
    </div>
  );
}
