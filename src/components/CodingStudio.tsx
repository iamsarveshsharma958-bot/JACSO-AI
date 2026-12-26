import { useMemo, useRef, useState } from 'react';
import {
  Bug,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Loader2,
  Sparkles,
  Square,
  Wand2,
} from 'lucide-react';
import type { LanguageMode } from '../utils/chatStore';
import { sanitizeDownloadFilename } from '../utils/docHelpers';
import type { UserSettings } from '../utils/settingsStore';
import { streamFromEndpoint } from '../utils/streamClient';
import { extractFirstCodeBlock } from '../utils/syntaxHighlight';
import { HighlightedCode } from './HighlightedCode';
import { MarkdownRenderer } from './MarkdownRenderer';

type CodeLang = 'html' | 'css' | 'javascript' | 'python' | 'typescript';
type CodeAction = 'generate' | 'explain' | 'debug' | 'format';

interface CodingStudioProps {
  languageMode: LanguageMode;
  settings: UserSettings;
}

const DEFAULT_SNIPPETS: Record<CodeLang, string> = {
  html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: #060812;
        color: #f8fafc;
        font-family: system-ui, sans-serif;
      }
      .card {
        padding: 2rem;
        border-radius: 1rem;
        border: 1px solid rgba(255,255,255,0.12);
        background: #0f172a;
        text-align: center;
      }
      button {
        margin-top: 1rem;
        padding: 0.65rem 1.25rem;
        border: 0;
        border-radius: 0.65rem;
        background: linear-gradient(90deg, #7c3aed, #06b6d4);
        color: #fff;
        font-weight: 600;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <h2>JACSO Live Preview</h2>
      <p id="status">Tap the button to test interactivity.</p>
      <button onclick="document.getElementById('status').textContent='Interactive JS works!'">Run Test</button>
    </div>
  </body>
</html>`,
  css: `.jacso-card {\n  padding: 1.5rem;\n  border-radius: 1rem;\n  background: #0d1224;\n  border: 1px solid rgba(255, 255, 255, 0.1);\n}`,
  javascript: `function greet(name) {\n  return \`Namaste, \${name}! Welcome to JACSO AI 2.0.\`;\n}\n\nconsole.log(greet('Developer'));`,
  typescript: `interface Task {\n  id: string;\n  title: string;\n  done: boolean;\n}\n\nexport const pendingTasks = (tasks: Task[]) => tasks.filter((t) => !t.done);`,
  python: `def fibonacci(n: int) -> list[int]:\n    seq = [0, 1]\n    while len(seq) < n:\n        seq.append(seq[-1] + seq[-2])\n    return seq[:n]\n\nprint(fibonacci(8))`,
};

const EXT_BY_LANG: Record<CodeLang, string> = {
  html: 'html',
  css: 'css',
  javascript: 'js',
  typescript: 'ts',
  python: 'py',
};

export function CodingStudio({ languageMode, settings }: CodingStudioProps) {
  const [lang, setLang] = useState<CodeLang>('html');
  const [code, setCode] = useState(DEFAULT_SNIPPETS.html);
  const [taskPrompt, setTaskPrompt] = useState('');
  const [output, setOutput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const abortRef = useRef<AbortController | null>(null);

  const previewDoc = useMemo(() => {
    if (lang === 'html') return code;
    if (lang === 'css') {
      return `<!doctype html><html><head><style>body{font-family:system-ui;padding:24px;background:#0a0b10;color:#e2e8f0;}${code}</style></head><body><div class="jacso-card">CSS Preview Box</div></body></html>`;
    }
    return '';
  }, [code, lang]);

  const handleLangSwitch = (next: CodeLang) => {
    setLang(next);
    setCode(DEFAULT_SNIPPETS[next]);
    setOutput('');
    setErrorMsg(null);
  };

  const runAction = async (action: CodeAction) => {
    if (isRunning) return;
    if (action === 'generate' && !taskPrompt.trim()) {
      setErrorMsg('Describe what code you want JACSO AI to generate first.');
      return;
    }

    setIsRunning(true);
    setErrorMsg(null);
    setOutput('');

    const actionInstructions: Record<CodeAction, string> = {
      generate: `Write clean, complete, production-ready ${lang} code for the user request. Wrap the primary code inside a single fenced \`\`\`${lang} block followed by concise usage notes.`,
      explain: `Explain the provided ${lang} code clearly line-by-line or section-by-section, noting edge cases and time complexity if relevant.`,
      debug: `Carefully inspect the provided ${lang} code for bugs, logic errors, or security issues. Explain each problem briefly and provide the fixed code inside a fenced \`\`\`${lang} block.`,
      format: `Format, clean up, and modernize the provided ${lang} code cleanly without changing its behavior. Return the formatted code inside a fenced \`\`\`${lang} block.`,
    };

    const userText =
      action === 'generate'
        ? `Task: ${taskPrompt.trim()}\n\nLanguage: ${lang}\n${code.trim() ? `\nExisting code reference:\n\`\`\`${lang}\n${code}\n\`\`\`` : ''}`
        : `${taskPrompt.trim() ? `Goal/Question: ${taskPrompt.trim()}\n\n` : ''}Code (${lang}):\n\`\`\`${lang}\n${code}\n\`\`\``;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamFromEndpoint(
        '/api/studio/stream',
        {
          prompt: userText,
          languageMode,
          model: settings.model,
          systemInstruction: `You are JACSO AI 2.0 Senior Software Engineer. ${actionInstructions[action]}`,
        },
        controller.signal,
        {
          onChunk: (fullText) => setOutput(fullText),
          onError: (msg) => setErrorMsg(msg),
          onComplete: (fullText) => {
            if (action === 'generate' || action === 'format' || action === 'debug') {
              const extracted = extractFirstCodeBlock(fullText);
              if (extracted?.code) {
                setCode(extracted.code);
              }
            }
          },
        }
      );
    } catch {
      if (!controller.signal.aborted) {
        setErrorMsg('Network error while connecting to Coding Studio.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsRunning(false);
      }
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownload = () => {
    const ext = EXT_BY_LANG[lang];
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeDownloadFilename(`jacso-project.${ext}`, `code.${ext}`);
    a.click();
    URL.revokeObjectURL(url);
  };

  const canPreview = lang === 'html' || lang === 'css';

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            Coding Studio
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Generate, explain, debug, format, highlight, download, and preview HTML/CSS/JS &amp; Python code.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['html', 'css', 'javascript', 'typescript', 'python'] as CodeLang[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => handleLangSwitch(l)}
              aria-pressed={lang === l}
              className={`min-h-[38px] rounded-xl border px-3 text-xs font-mono uppercase cursor-pointer ${
                lang === l
                  ? 'border-transparent bg-gradient-to-r from-violet-600 to-cyan-500 text-white'
                  : 'border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0D1224] text-slate-700 dark:text-slate-300'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt & Action Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 space-y-3">
        <input
          type="text"
          value={taskPrompt}
          onChange={(e) => setTaskPrompt(e.target.value)}
          placeholder={`Describe what to build or ask about your ${lang} code…`}
          className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#060812] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-violet-500 dark:focus:border-cyan-400/60 focus:outline-none"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void runAction('generate')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Generate</span>
          </button>
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void runAction('explain')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.12] px-3.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer disabled:opacity-50"
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Explain</span>
          </button>
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void runAction('debug')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.12] px-3.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer disabled:opacity-50"
          >
            <Bug className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Debug</span>
          </button>
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void runAction('format')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.12] px-3.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Format</span>
          </button>

          {isRunning && (
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                setIsRunning(false);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-rose-500/15 px-3.5 text-xs font-medium text-rose-600 dark:text-rose-300 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Stop</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {/* Editor + Live Preview Grid */}
      <div className={`grid grid-cols-1 gap-4 ${canPreview && showPreview ? 'lg:grid-cols-2' : ''}`}>
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.08] px-3.5 py-2.5">
            <span className="text-xs font-mono font-medium text-slate-600 dark:text-slate-300">
              Editor ({lang})
            </span>
            <div className="flex items-center gap-1.5">
              {canPreview && (
                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{showPreview ? 'Hide Preview' : 'Show Preview'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download</span>
              </button>
            </div>
          </div>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            aria-label={`${lang} code editor`}
            className="min-h-[260px] w-full flex-1 resize-y bg-[#070B16] p-3.5 font-mono text-[13px] leading-relaxed text-slate-100 focus:outline-none"
          />
          <div className="border-t border-white/[0.08] bg-[#060912] p-3">
            <p className="mb-1.5 text-[11px] font-medium text-slate-400">
              Syntax-Highlighted View
            </p>
            <pre className="max-h-[180px] overflow-auto text-[12px] leading-relaxed">
              <HighlightedCode code={code} language={lang} />
            </pre>
          </div>
        </div>

        {canPreview && showPreview && (
          <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224]">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] px-3.5 py-2.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Sandboxed Live Preview
              </span>
              <span className="text-[11px] text-slate-500">Isolated iframe</span>
            </div>
            <iframe
              title="JACSO Code Preview"
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              srcDoc={previewDoc}
              className="min-h-[360px] w-full flex-1 bg-white"
            />
          </div>
        )}
      </div>

      {/* Assistant Output */}
      {(isRunning || output) && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            {isRunning && <Loader2 className="h-4 w-4 animate-spin text-cyan-500" aria-hidden="true" />}
            <span>Assistant Analysis</span>
          </div>
          {output && (
            <MarkdownRenderer content={output} copyLabel="Copy" copiedLabel="Copied" />
          )}
        </div>
      )}
    </div>
  );
}
