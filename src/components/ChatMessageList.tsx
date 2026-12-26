import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Pencil,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ChatMessage } from '../utils/chatStore';
import type { UiCopy } from '../utils/i18n';
import { JacsoLogo } from './JacsoLogo';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ChatMessageListProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  streamingMessageId: string | null;
  voiceEnabled: boolean;
  speakingId: string | null;
  onRegenerate: (assistantMessageId: string) => void;
  onEditMessage: (userMessageId: string, newContent: string) => void;
  onSpeak: (messageId: string, text: string) => void;
  onStopSpeaking: () => void;
  copy: UiCopy;
}

export function ChatMessageList({
  messages,
  isStreaming,
  streamingMessageId,
  voiceEnabled,
  speakingId,
  onRegenerate,
  onEditMessage,
  onSpeak,
  onStopSpeaking,
  copy,
}: ChatMessageListProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const handleCopy = async (messageId: string, text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(messageId);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === messageId ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failures cleanly
    }
  };

  const startEdit = (msg: ChatMessage) => {
    setEditingId(msg.id);
    setEditDraft(msg.content);
  };

  const commitEdit = () => {
    if (!editingId) return;
    const trimmed = editDraft.trim();
    if (trimmed.length > 0) {
      onEditMessage(editingId, trimmed);
    }
    setEditingId(null);
    setEditDraft('');
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {messages.map((message) => {
        if (message.role === 'user') {
          const isEditing = editingId === message.id;
          return (
            <div key={message.id} className="group flex flex-col items-end gap-1.5">
              {isEditing ? (
                <div className="w-full max-w-[92%] sm:max-w-[80%] rounded-2xl border border-violet-500/50 bg-white dark:bg-[#11172B] p-3 space-y-2.5">
                  <label htmlFor={`edit-${message.id}`} className="sr-only">
                    {copy.editLabel}
                  </label>
                  <textarea
                    id={`edit-${message.id}`}
                    rows={3}
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    className="w-full resize-y rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#080C1A] px-3 py-2 text-[15px] text-slate-900 dark:text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditDraft('');
                      }}
                      className="min-h-[38px] rounded-lg border border-slate-200 dark:border-white/[0.1] px-3 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                    >
                      {copy.cancelLabel}
                    </button>
                    <button
                      type="button"
                      onClick={commitEdit}
                      disabled={!editDraft.trim() || isStreaming}
                      className="min-h-[38px] rounded-lg bg-gradient-to-r from-violet-600 to-cyan-500 px-3.5 text-xs font-medium text-white hover:from-violet-500 hover:to-cyan-400 disabled:opacity-50 cursor-pointer"
                    >
                      {copy.saveLabel}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-br-md border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#131932] px-4 py-3 text-[15px] sm:text-[15.5px] leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words shadow-xs">
                    {message.content}
                  </div>
                  <div className="flex items-center gap-1 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => startEdit(message)}
                      disabled={isStreaming}
                      aria-label={copy.editLabel}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white cursor-pointer disabled:opacity-50"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>{copy.editLabel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(message.id, message.content)}
                      aria-label={copiedId === message.id ? copy.copiedLabel : copy.copyLabel}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      {copiedId === message.id ? (
                        <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{copiedId === message.id ? copy.copiedLabel : copy.copyLabel}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        }

        const isActiveStream = isStreaming && streamingMessageId === message.id;
        const isWaitingFirstToken = isActiveStream && message.content.length === 0 && !message.error;
        const isCopied = copiedId === message.id;
        const isThisSpeaking = speakingId === message.id;

        return (
          <div key={message.id} className="flex items-start gap-3 sm:gap-4">
            <div className="mt-0.5 shrink-0">
              <JacsoLogo size="sm" />
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {copy.brandName}
              </div>

              {isWaitingFirstToken ? (
                <div
                  className="inline-flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0E1326] px-4 py-3"
                  role="status"
                  aria-live="polite"
                >
                  <span className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="jacso-dot-1 h-2 w-2 rounded-full bg-violet-500" />
                    <span className="jacso-dot-2 h-2 w-2 rounded-full bg-indigo-500" />
                    <span className="jacso-dot-3 h-2 w-2 rounded-full bg-cyan-500" />
                  </span>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {copy.thinkingLabel}
                  </span>
                </div>
              ) : message.error ? (
                <div
                  className="rounded-2xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-800 dark:text-rose-200"
                  role="alert"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                      aria-hidden="true"
                    />
                    <div className="flex-1 space-y-2">
                      <p className="leading-relaxed">{message.error}</p>
                      <button
                        type="button"
                        onClick={() => onRegenerate(message.id)}
                        disabled={isStreaming}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-400/30 bg-rose-100 dark:bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-900 dark:text-rose-100 hover:bg-rose-200/70 dark:hover:bg-rose-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{copy.retryLabel}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="relative">
                  <MarkdownRenderer
                    content={message.content}
                    copyLabel={copy.copyLabel}
                    copiedLabel={copy.copiedLabel}
                  />
                  {isActiveStream && (
                    <span
                      className="jacso-caret ml-1 inline-block h-4 w-1.5 translate-y-0.5 rounded-sm bg-gradient-to-b from-violet-500 to-cyan-400 align-baseline"
                      aria-hidden="true"
                    />
                  )}
                </div>
              )}

              {!isActiveStream && !message.error && message.content.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(message.id, message.content)}
                    aria-label={isCopied ? copy.copiedLabel : copy.copyLabel}
                    className="inline-flex min-h-[42px] sm:min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                        <span className="text-emerald-600 dark:text-emerald-300">
                          {copy.copiedLabel}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{copy.copyLabel}</span>
                      </>
                    )}
                  </button>

                  {voiceEnabled && (
                    <button
                      type="button"
                      onClick={() =>
                        isThisSpeaking ? onStopSpeaking() : onSpeak(message.id, message.content)
                      }
                      aria-label={isThisSpeaking ? copy.stopSpeakingLabel : copy.speakLabel}
                      className={`inline-flex min-h-[42px] sm:min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isThisSpeaking
                          ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {isThisSpeaking ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{copy.stopSpeakingLabel}</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{copy.speakLabel}</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onRegenerate(message.id)}
                    disabled={isStreaming}
                    aria-label={copy.regenerateLabel}
                    className="inline-flex min-h-[42px] sm:min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.regenerateLabel}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
