import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { parseInlineTokens, parseMarkdownBlocks, type InlineToken } from '../utils/markdown';
import { sanitizeDownloadFilename } from '../utils/docHelpers';
import { HighlightedCode } from './HighlightedCode';

interface MarkdownRendererProps {
  content: string;
  copyLabel: string;
  copiedLabel: string;
}

const EXT_MAP: Record<string, string> = {
  javascript: 'js',
  js: 'js',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  jsx: 'jsx',
  python: 'py',
  py: 'py',
  html: 'html',
  css: 'css',
  json: 'json',
  sql: 'sql',
  bash: 'sh',
  sh: 'sh',
};

function renderInline(tokens: InlineToken[]) {
  return tokens.map((token, idx) => {
    switch (token.type) {
      case 'bold':
        return (
          <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
            {token.value}
          </strong>
        );
      case 'italic':
        return (
          <em key={idx} className="italic text-slate-700 dark:text-slate-200">
            {token.value}
          </em>
        );
      case 'code':
        return (
          <code
            key={idx}
            className="rounded-md bg-slate-200/80 dark:bg-white/[0.09] px-1.5 py-0.5 text-[0.875em] text-violet-700 dark:text-cyan-200 font-mono"
          >
            {token.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={idx}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan-700 dark:text-cyan-400 underline decoration-cyan-500/50 underline-offset-2 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors"
          >
            {token.label}
          </a>
        );
      default:
        return <span key={idx}>{token.value}</span>;
    }
  });
}

function CodeBlock({
  language,
  code,
  copyLabel,
  copiedLabel,
}: {
  language: string;
  code: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures cleanly
    }
  };

  const handleDownload = () => {
    const ext = EXT_MAP[language.toLowerCase()] ?? 'txt';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeDownloadFilename(`jacso-snippet.${ext}`, 'jacso-snippet.txt');
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-800 dark:border-white/[0.1] bg-[#070B16]">
      <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.04] px-3.5 py-2 gap-2">
        <span className="text-xs font-mono text-slate-300">{language}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleDownload}
            aria-label={`Download ${language} code`}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-white/[0.1] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Download</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            aria-label={`${copyLabel} ${language} code`}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-white/[0.1] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>{copiedLabel}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copyLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-relaxed">
        <HighlightedCode code={code} language={language} />
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content, copyLabel, copiedLabel }: MarkdownRendererProps) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div className="space-y-3 text-[15px] sm:text-[15.5px] leading-[1.7] text-slate-800 dark:text-slate-100 break-words">
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'heading': {
            const sizeClass =
              block.level === 1
                ? 'text-xl font-semibold text-slate-950 dark:text-white pt-1'
                : block.level === 2
                ? 'text-lg font-semibold text-slate-950 dark:text-white pt-1'
                : 'text-base font-semibold text-slate-900 dark:text-slate-100 pt-0.5';
            return (
              <h3 key={index} className={sizeClass}>
                {renderInline(parseInlineTokens(block.text))}
              </h3>
            );
          }
          case 'paragraph':
            return (
              <p key={index} className="whitespace-pre-wrap">
                {renderInline(parseInlineTokens(block.text))}
              </p>
            );
          case 'code':
            return (
              <CodeBlock
                key={index}
                language={block.language}
                code={block.code}
                copyLabel={copyLabel}
                copiedLabel={copiedLabel}
              />
            );
          case 'table':
            return (
              <div
                key={index}
                className="my-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1020]"
              >
                <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/[0.1] bg-slate-100 dark:bg-white/[0.04]">
                      {block.headers.map((header, hIdx) => (
                        <th
                          key={hIdx}
                          className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white"
                        >
                          {renderInline(parseInlineTokens(header))}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="border-b last:border-b-0 border-slate-100 dark:border-white/[0.06]"
                      >
                        {block.headers.map((_, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-3.5 py-2.5 text-slate-700 dark:text-slate-200 align-top tabular-nums"
                          >
                            {renderInline(parseInlineTokens(row[cIdx] ?? ''))}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'blockquote':
            return (
              <blockquote
                key={index}
                className="rounded-xl border border-slate-200 dark:border-white/[0.09] bg-slate-100/80 dark:bg-white/[0.03] px-4 py-2.5 text-slate-700 dark:text-slate-300"
              >
                {renderInline(parseInlineTokens(block.text))}
              </blockquote>
            );
          case 'list':
            if (block.ordered) {
              return (
                <ol key={index} className="list-decimal pl-5 space-y-1.5">
                  {block.items.map((item, itemIdx) => (
                    <li key={itemIdx} className="pl-1">
                      {renderInline(parseInlineTokens(item))}
                    </li>
                  ))}
                </ol>
              );
            }
            return (
              <ul key={index} className="list-disc pl-5 space-y-1.5">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="pl-1">
                    {renderInline(parseInlineTokens(item))}
                  </li>
                ))}
              </ul>
            );
          case 'hr':
            return <hr key={index} className="border-slate-200 dark:border-white/[0.08] my-4" />;
        }
      })}
    </div>
  );
}
