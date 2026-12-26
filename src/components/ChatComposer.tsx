import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import { AlertCircle, ArrowUp, Mic, MicOff, Square, X } from 'lucide-react';
import type { DictationLang } from '../utils/speechHelpers';
import type { UiCopy } from '../utils/i18n';

interface ChatComposerProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  isStreaming: boolean;
  voiceEnabled: boolean;
  isListening: boolean;
  dictationLang: DictationLang;
  interimTranscript?: string;
  speechError?: string | null;
  onToggleVoice: () => void;
  onToggleDictationLang: () => void;
  onDismissSpeechError?: () => void;
  copy: UiCopy;
}

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  isStreaming,
  voiceEnabled,
  isListening,
  dictationLang,
  interimTranscript,
  speechError,
  onToggleVoice,
  onToggleDictationLang,
  onDismissSpeechError,
  copy,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = '0px';
    const nextHeight = Math.min(el.scrollHeight, 160);
    el.style.height = `${Math.max(44, nextHeight)}px`;
  }, [value, copy.inputPlaceholder]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isStreaming) {
      onStop();
      return;
    }
    if (value.trim().length > 0) {
      onSubmit();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      const isCoarsePointer =
        typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
      if (!isCoarsePointer) {
        e.preventDefault();
        if (!isStreaming && value.trim().length > 0) {
          onSubmit();
        }
      }
    }
  };

  const canSend = value.trim().length > 0;
  const langBadge = dictationLang === 'hi-IN' ? 'हिं' : 'EN';
  const langFull = dictationLang === 'hi-IN' ? 'हिन्दी (hi-IN)' : 'English (en-IN)';

  return (
    <div className="shrink-0 border-t border-slate-200 dark:border-white/[0.07] bg-[#F4F6FB]/95 dark:bg-[#060812]/95 backdrop-blur-md px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-3 sm:pb-4">
      {/* Live Speech Recognition Status Bar */}
      {isListening && (
        <div
          role="status"
          aria-live="polite"
          className="mx-auto mb-2 flex max-w-3xl items-center justify-between gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-900 dark:text-cyan-200"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500 animate-pulse" aria-hidden="true" />
            <span className="font-medium shrink-0">
              {copy.listeningLabel} ({langFull})…
            </span>
            {interimTranscript && (
              <span className="truncate opacity-85">“{interimTranscript}”</span>
            )}
          </div>
          <button
            type="button"
            onClick={onToggleVoice}
            className="shrink-0 rounded-md px-2 py-0.5 font-medium text-cyan-800 dark:text-cyan-100 hover:bg-cyan-500/20 cursor-pointer"
          >
            {copy.stopVoiceInputLabel}
          </button>
        </div>
      )}

      {/* Speech Error Notice (permission denied, unsupported browser, no speech) */}
      {speechError && !isListening && (
        <div
          role="alert"
          className="mx-auto mb-2 flex max-w-3xl items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 text-xs text-amber-900 dark:text-amber-100"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span className="leading-snug">{speechError}</span>
          </div>
          {onDismissSpeechError && (
            <button
              type="button"
              onClick={onDismissSpeechError}
              aria-label={copy.cancelLabel}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-amber-500/20 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={`mx-auto flex w-full max-w-3xl items-end gap-1.5 sm:gap-2 rounded-2xl border bg-white dark:bg-[#0E1326] p-2 shadow-sm dark:shadow-lg dark:shadow-black/30 transition-colors ${
          isListening
            ? 'border-cyan-500 dark:border-cyan-400 ring-1 ring-cyan-500/30'
            : 'border-slate-300 dark:border-white/[0.11] focus-within:border-violet-500 dark:focus-within:border-cyan-400/60'
        }`}
      >
        <label htmlFor="jacso-chat-input" className="sr-only">
          {copy.inputPlaceholder}
        </label>
        <textarea
          ref={textareaRef}
          id="jacso-chat-input"
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={copy.inputPlaceholder}
          className="max-h-[160px] min-h-[44px] flex-1 resize-none bg-transparent px-2.5 py-2.5 text-[16px] leading-6 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:truncate focus:outline-none"
        />

        {voiceEnabled && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onToggleDictationLang}
              aria-label={`${copy.dictationLangLabel}: ${langFull}`}
              title={`${copy.dictationLangLabel}: ${langFull}`}
              className="inline-flex h-11 min-w-[38px] items-center justify-center rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
            >
              {langBadge}
            </button>

            <button
              type="button"
              onClick={onToggleVoice}
              aria-label={isListening ? copy.stopVoiceInputLabel : `${copy.voiceInputLabel} (${langFull})`}
              aria-pressed={isListening}
              title={isListening ? copy.stopVoiceInputLabel : `${copy.voiceInputLabel} (${langFull})`}
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                isListening
                  ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300 ring-1 ring-rose-500/40'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isListening ? (
                <MicOff className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Mic className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}

        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            aria-label={copy.stopLabel}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-200 dark:bg-white/[0.12] text-slate-900 dark:text-white transition-colors hover:bg-slate-300 dark:hover:bg-white/[0.2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 cursor-pointer"
          >
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label={copy.sendLabel}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              canSend
                ? 'bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-md shadow-violet-950/30 hover:from-violet-500 hover:to-cyan-400 active:scale-95 cursor-pointer'
                : 'bg-slate-100 dark:bg-white/[0.06] text-slate-400 dark:text-slate-500 cursor-not-allowed'
            }`}
          >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </form>
      <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-500">
        {copy.disclaimer}
      </p>
    </div>
  );
}
