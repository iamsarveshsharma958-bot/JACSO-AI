import { useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  Calculator,
  CalendarDays,
  Check,
  Copy,
  Download,
  Feather,
  Languages,
  Lightbulb,
  Loader2,
  Mail,
  PenTool,
  SearchCheck,
  Square,
  Trash2,
} from 'lucide-react';
import type { LanguageMode } from '../utils/chatStore';
import { sanitizeDownloadFilename } from '../utils/docHelpers';
import type { UserSettings } from '../utils/settingsStore';
import { SMART_TOOLS, type SmartTool } from '../utils/smartTools';
import { streamFromEndpoint } from '../utils/streamClient';
import { MarkdownRenderer } from './MarkdownRenderer';

interface SmartToolsStudioProps {
  languageMode: LanguageMode;
  settings: UserSettings;
}

type CategoryFilter = 'all' | SmartTool['category'];

const TOOL_ICONS: Record<string, typeof PenTool> = {
  writer: PenTool,
  translator: Languages,
  tutor: BookOpen,
  math: Calculator,
  research: SearchCheck,
  story: Feather,
  email: Mail,
  business: Briefcase,
  'study-planner': CalendarDays,
  ideas: Lightbulb,
};

const CATEGORIES: Array<{ id: CategoryFilter; label: string; labelHi: string }> = [
  { id: 'all', label: 'All (10)', labelHi: 'सभी (10)' },
  { id: 'writing', label: 'Writing', labelHi: 'लेखन' },
  { id: 'learning', label: 'Learning', labelHi: 'पढ़ाई' },
  { id: 'business', label: 'Business', labelHi: 'बिज़नेस' },
  { id: 'creative', label: 'Creative', labelHi: 'क्रिएटिव' },
];

export function SmartToolsStudio({ languageMode, settings }: SmartToolsStudioProps) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [selectedToolId, setSelectedToolId] = useState(SMART_TOOLS[0].id);
  const [prompt, setPrompt] = useState('');
  const [output, setOutput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const visibleTools =
    category === 'all' ? SMART_TOOLS : SMART_TOOLS.filter((t) => t.category === category);
  const activeTool =
    SMART_TOOLS.find((t) => t.id === selectedToolId) ?? SMART_TOOLS[0];
  const ActiveIcon = TOOL_ICONS[activeTool.id] ?? PenTool;

  const handleSelectTool = (toolId: string) => {
    setSelectedToolId(toolId);
    setErrorMsg(null);
  };

  const handleRun = async () => {
    if (isRunning) return;
    if (!prompt.trim()) {
      setErrorMsg(
        languageMode === 'hi'
          ? 'कृपया पहले अपना प्रश्न या निर्देश लिखें।'
          : 'Please enter a prompt or details for this tool first.'
      );
      return;
    }

    setErrorMsg(null);
    setOutput('');
    setIsRunning(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamFromEndpoint(
        '/api/studio/stream',
        {
          prompt: prompt.trim(),
          systemInstruction: activeTool.systemInstruction,
          languageMode,
          model: settings.model,
        },
        controller.signal,
        {
          onChunk: (fullText) => setOutput(fullText),
          onError: (msg) => setErrorMsg(msg),
        }
      );
    } catch {
      if (!controller.signal.aborted) {
        setErrorMsg('Network error while running this tool.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsRunning(false);
      }
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    if (!output) return;
    const blob = new Blob([output], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeDownloadFilename(`jacso-${activeTool.id}.md`, 'jacso-tool.md');
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            {languageMode === 'hi' ? 'स्मार्ट AI टूल्स' : 'Smart AI Tools'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {languageMode === 'hi'
              ? 'लेखन, पढ़ाई, गणित, शोध, बिज़नेस और क्रिएटिव काम के लिए 10 विशेषज्ञ AI टूल।'
              : 'Ten focused assistants for writing, translation, tutoring, math, research, stories, email, business, study plans, and ideas.'}
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap gap-1.5 shrink-0">
          {CATEGORIES.map((c) => {
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                aria-pressed={active}
                className={`min-h-[38px] rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-transparent bg-gradient-to-r from-violet-600 to-cyan-500 text-white'
                    : 'border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0D1224] text-slate-700 dark:text-slate-300'
                }`}
              >
                {languageMode === 'hi' ? c.labelHi : c.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tools Grid */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {visibleTools.map((tool) => {
          const Icon = TOOL_ICONS[tool.id] ?? PenTool;
          const active = tool.id === selectedToolId;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => handleSelectTool(tool.id)}
              aria-pressed={active}
              className={`flex min-h-[82px] flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-violet-500 dark:border-cyan-400/60 bg-violet-500/10 dark:bg-cyan-500/10 text-slate-950 dark:text-white'
                  : 'border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] text-slate-800 dark:text-slate-200 hover:border-violet-400/50 dark:hover:border-white/[0.18]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-violet-600 dark:text-cyan-400' : 'text-slate-500 dark:text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="text-xs font-semibold leading-tight">
                  {languageMode === 'hi' ? tool.nameHi : tool.name}
                </span>
              </div>
              <span className="line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                {languageMode === 'hi' ? tool.descriptionHi : tool.description}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Tool Workspace */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white">
            <ActiveIcon className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              {languageMode === 'hi' ? activeTool.nameHi : activeTool.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {languageMode === 'hi' ? activeTool.descriptionHi : activeTool.description}
            </p>
          </div>
        </div>

        <textarea
          rows={4}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={languageMode === 'hi' ? activeTool.placeholderHi : activeTool.placeholder}
          aria-label={languageMode === 'hi' ? activeTool.nameHi : activeTool.name}
          className="w-full resize-y rounded-xl border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#060812] p-3.5 text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-violet-500 dark:focus:border-cyan-400/60 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setPrompt('');
              setOutput('');
              setErrorMsg(null);
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] px-3.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{languageMode === 'hi' ? 'साफ़ करें' : 'Clear'}</span>
          </button>

          <div className="flex items-center gap-2">
            {isRunning && (
              <button
                type="button"
                onClick={() => {
                  abortRef.current?.abort();
                  setIsRunning(false);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-rose-500/15 px-4 text-xs font-medium text-rose-600 dark:text-rose-300 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Stop</span>
              </button>
            )}
            <button
              type="button"
              disabled={isRunning || !prompt.trim()}
              onClick={() => void handleRun()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-5 text-sm font-medium text-white shadow-sm hover:from-violet-500 hover:to-cyan-400 disabled:opacity-50 cursor-pointer"
            >
              {isRunning && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>
                {isRunning
                  ? languageMode === 'hi'
                    ? 'चल रहा है…'
                    : 'Running…'
                  : languageMode === 'hi'
                  ? 'टूल चलाएँ'
                  : `Run ${activeTool.name}`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {(isRunning || output) && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              {isRunning && <Loader2 className="h-4 w-4 animate-spin text-cyan-500" aria-hidden="true" />}
              <span>{languageMode === 'hi' ? 'आउटपुट' : 'Output'}</span>
            </h2>
            {output && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download</span>
                </button>
              </div>
            )}
          </div>
          {output && (
            <MarkdownRenderer content={output} copyLabel="Copy" copiedLabel="Copied" />
          )}
        </div>
      )}
    </div>
  );
}
