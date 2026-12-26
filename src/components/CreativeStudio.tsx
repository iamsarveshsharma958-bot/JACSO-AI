import { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Wand2,
} from 'lucide-react';
import { createId, type LanguageMode } from '../utils/chatStore';
import { sanitizeDownloadFilename } from '../utils/docHelpers';
import type { CreativeHistoryItem, UserSettings } from '../utils/settingsStore';
import { streamFromEndpoint } from '../utils/streamClient';
import { MarkdownRenderer } from './MarkdownRenderer';

type CreativeMode = 'image' | 'poster' | 'logo' | 'thumbnail' | 'social' | 'prompt';

interface CreativeStudioProps {
  languageMode: LanguageMode;
  settings: UserSettings;
  history: CreativeHistoryItem[];
  onAddHistory: (item: CreativeHistoryItem) => void;
  onDeleteHistory: (id: string) => void;
}

const CREATIVE_MODES: Array<{ id: CreativeMode; label: string; ratio: string }> = [
  { id: 'image', label: 'AI Image', ratio: '1:1' },
  { id: 'poster', label: 'Poster', ratio: '3:4' },
  { id: 'logo', label: 'Logo', ratio: '1:1' },
  { id: 'thumbnail', label: 'Thumbnail', ratio: '16:9' },
  { id: 'social', label: 'Social Post', ratio: '4:5' },
  { id: 'prompt', label: 'Prompt Generator', ratio: '1:1' },
];

const ASPECT_RATIOS = ['1:1', '16:9', '9:16', '3:4', '4:3', '4:5'];

export function CreativeStudio({
  languageMode,
  settings,
  history,
  onAddHistory,
  onDeleteHistory,
}: CreativeStudioProps) {
  const [mode, setMode] = useState<CreativeMode>('image');
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestImage, setLatestImage] = useState<CreativeHistoryItem | null>(null);
  const [generatedPrompts, setGeneratedPrompts] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const handleModeChange = (nextMode: CreativeMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    const meta = CREATIVE_MODES.find((m) => m.id === nextMode);
    if (meta && nextMode !== 'prompt') {
      setAspectRatio(meta.ratio);
    }
  };

  const handleGenerateImage = async () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/creative/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          preset: mode,
          aspectRatio,
        }),
      });

      const payload = (await response.json()) as {
        imageUrl?: string;
        mimeType?: string;
        model?: string;
        aspectRatio?: string;
        prompt?: string;
        error?: { code?: string; message?: string };
      };

      if (!response.ok || !payload.imageUrl) {
        setErrorMsg(
          payload?.error?.message ??
            'Image generation requires a billing-enabled Gemini API key in Settings > Secrets.'
        );
        return;
      }

      const item: CreativeHistoryItem = {
        id: createId('img'),
        prompt: prompt.trim(),
        preset: mode,
        aspectRatio: payload.aspectRatio ?? aspectRatio,
        imageUrl: payload.imageUrl,
        mimeType: payload.mimeType ?? 'image/png',
        model: payload.model ?? 'gemini-3.1-flash-lite-image',
        createdAt: Date.now(),
      };
      setLatestImage(item);
      onAddHistory(item);
    } catch {
      setErrorMsg('Network error while contacting the image generation service.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGeneratePrompts = async () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorMsg(null);
    setGeneratedPrompts('');

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamFromEndpoint(
        '/api/studio/stream',
        {
          prompt: prompt.trim(),
          languageMode,
          model: settings.model,
          systemInstruction:
            'You are a world-class creative director and prompt engineer. Generate 4 distinct, production-ready AI image generation prompts (each with subject, composition, lighting, color palette, lens/style, and aspect ratio recommendation) formatted cleanly in Markdown.',
        },
        controller.signal,
        {
          onChunk: (fullText) => setGeneratedPrompts(fullText),
          onError: (msg) => setErrorMsg(msg),
        }
      );
    } catch {
      if (!controller.signal.aborted) {
        setErrorMsg('Network error while generating creative prompts.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsGenerating(false);
      }
    }
  };

  const handleDownload = (item: CreativeHistoryItem) => {
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(item.imageUrl)) return;
    const ext = item.mimeType === 'image/jpeg' ? 'jpg' : item.mimeType === 'image/webp' ? 'webp' : 'png';
    const a = document.createElement('a');
    a.href = item.imageUrl;
    a.download = sanitizeDownloadFilename(`jacso-${item.preset}.${ext}`, `jacso-creative.${ext}`);
    a.click();
  };

  const copyPrompts = async () => {
    if (!generatedPrompts) return;
    try {
      await navigator.clipboard.writeText(generatedPrompts);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
          Creative Studio
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Generate real AI images, posters, logos, thumbnails, social posts, and refined visual prompts.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-1.5">
        {CREATIVE_MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleModeChange(m.id)}
              aria-pressed={active}
              className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Prompt Composer Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-4">
        <div>
          <label
            htmlFor="creative-prompt-input"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2"
          >
            {mode === 'prompt'
              ? 'Describe your concept to craft detailed visual prompts'
              : `Describe your ${CREATIVE_MODES.find((m) => m.id === mode)?.label.toLowerCase()}`}
          </label>
          <textarea
            id="creative-prompt-input"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              mode === 'logo'
                ? 'Minimal geometric falcon icon for a tech brand, deep navy and cyan palette…'
                : mode === 'poster'
                ? 'Futuristic music festival poster in Mumbai at dusk, bold lighting, space for headline…'
                : mode === 'thumbnail'
                ? 'Dramatic tech desk setup with glowing monitor and high contrast focal subject…'
                : 'Describe lighting, subject, mood, and composition…'
            }
            className="w-full resize-y rounded-xl border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#060812] px-3.5 py-3 text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-violet-500 dark:focus:border-cyan-400/60 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {mode !== 'prompt' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500 mr-1">Aspect Ratio</span>
              {ASPECT_RATIOS.map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-mono tabular-nums cursor-pointer ${
                    aspectRatio === ratio
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                      : 'border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-xs text-slate-500">
              Powered by JACSO text generation — ready with your current API key.
            </span>
          )}

          <button
            type="button"
            disabled={!prompt.trim() || isGenerating}
            onClick={() =>
              void (mode === 'prompt' ? handleGeneratePrompts() : handleGenerateImage())
            }
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:from-violet-500 hover:to-cyan-400 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Wand2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isGenerating
                ? 'Generating…'
                : mode === 'prompt'
                ? 'Generate Prompts'
                : 'Generate Visual'}
            </span>
          </button>
        </div>

        {mode !== 'prompt' && (
          <p className="text-xs text-slate-500">
            Live image rendering calls <code className="font-mono">gemini-3.1-flash-lite-image</code> on the server and requires a billing-enabled Gemini API key in Settings &gt; Secrets. No fake placeholders are ever shown.
          </p>
        )}
      </div>

      {/* Real Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-medium">Configuration or quota notice</p>
            <p className="text-xs leading-relaxed opacity-90">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Prompt Generator Output */}
      {mode === 'prompt' && generatedPrompts && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Generated Prompts
            </h2>
            <button
              type="button"
              onClick={copyPrompts}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              {copiedPrompt ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <MarkdownRenderer content={generatedPrompts} copyLabel="Copy" copiedLabel="Copied" />
        </div>
      )}

      {/* Latest Generated Image */}
      {latestImage && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                {latestImage.prompt}
              </p>
              <p className="text-xs text-slate-500">
                {latestImage.preset} · {latestImage.aspectRatio} · {latestImage.model}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleDownload(latestImage)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 text-xs font-medium text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download</span>
            </button>
          </div>
          <img
            src={latestImage.imageUrl}
            alt={latestImage.prompt}
            referrerPolicy="no-referrer"
            className="mx-auto max-h-[520px] w-auto rounded-xl border border-slate-200 dark:border-white/[0.08] object-contain"
          />
        </div>
      )}

      {/* Image History */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Generation History
        </h2>
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 dark:border-white/[0.12] px-6 py-10 text-center">
            <ImageIcon className="h-7 w-7 text-slate-400 mb-2" aria-hidden="true" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Generated images will be saved here for quick download.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {history.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224]"
              >
                <img
                  src={item.imageUrl}
                  alt={item.prompt}
                  referrerPolicy="no-referrer"
                  className="aspect-square w-full object-cover"
                />
                <div className="p-3 space-y-2">
                  <p className="line-clamp-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                    {item.prompt}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {item.preset} · {item.aspectRatio}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        aria-label={`Download ${item.prompt}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHistory(item.id)}
                        aria-label={`Delete ${item.prompt}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-rose-500/15 text-slate-500 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
