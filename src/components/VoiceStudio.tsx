import { useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import type { LanguageMode } from '../utils/chatStore';
import type { UserSettings } from '../utils/settingsStore';
import { streamFromEndpoint } from '../utils/streamClient';
import type { MicPermissionState } from '../hooks/useSpeech';
import type { DictationLang } from '../utils/speechHelpers';

interface VoiceTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  error?: string;
}

interface VoiceStudioProps {
  languageMode: LanguageMode;
  settings: UserSettings;
  recognitionSupported: boolean;
  ttsSupported: boolean;
  micPermission: MicPermissionState;
  isListening: boolean;
  isSpeaking: boolean;
  dictationLang: DictationLang;
  availableVoicesCount: number;
  interimTranscript: string;
  speechError: string | null;
  onStartListening: (onFinal: (text: string) => void, langOverride?: DictationLang) => void;
  onStopListening: () => void;
  onSetDictationLang: (lang: DictationLang) => void;
  onSpeak: (text: string, id?: string, onEnd?: () => void) => void;
  onStopSpeaking: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  memoryContext: string[];
}

export function VoiceStudio({
  languageMode,
  settings,
  recognitionSupported,
  ttsSupported,
  micPermission,
  isListening,
  isSpeaking,
  dictationLang,
  availableVoicesCount,
  interimTranscript,
  speechError,
  onStartListening,
  onStopListening,
  onSetDictationLang,
  onSpeak,
  onStopSpeaking,
  onUpdateSettings,
  memoryContext,
}: VoiceStudioProps) {
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [typedInput, setTypedInput] = useState('');
  const [isResponding, setIsResponding] = useState(false);
  const [continuousMode, setContinuousMode] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const sendVoiceTurn = async (text: string) => {
    const cleaned = text.trim();
    if (!cleaned || isResponding) return;

    const userTurnId = `vu_${Date.now()}`;
    const assistantTurnId = `va_${Date.now() + 1}`;
    const historyForApi = [
      ...turns
        .filter((t) => !t.error && t.text.trim().length > 0)
        .slice(-10)
        .map((t) => ({ role: t.role, content: t.text })),
      { role: 'user' as const, content: cleaned },
    ];

    setTurns((prev) => [
      ...prev,
      { id: userTurnId, role: 'user', text: cleaned },
      { id: assistantTurnId, role: 'assistant', text: '' },
    ]);
    setTypedInput('');
    setIsResponding(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamFromEndpoint(
        '/api/chat',
        {
          messages: historyForApi,
          languageMode,
          model: settings.model,
          customInstructions: settings.customInstructions,
          memoryContext,
          userName: settings.userName,
          responseStyle: 'concise',
        },
        controller.signal,
        {
          onChunk: (fullText) => {
            setTurns((prev) =>
              prev.map((t) => (t.id === assistantTurnId ? { ...t, text: fullText } : t))
            );
          },
          onError: (msg) => {
            setTurns((prev) =>
              prev.map((t) => (t.id === assistantTurnId ? { ...t, error: msg } : t))
            );
          },
          onComplete: (fullText) => {
            if (settings.voiceEnabled && ttsSupported) {
              onSpeak(fullText, assistantTurnId, () => {
                if (continuousMode && recognitionSupported) {
                  onStartListening((nextTranscript) => {
                    void sendVoiceTurn(nextTranscript);
                  });
                }
              });
            }
          },
        }
      );
    } catch {
      if (!controller.signal.aborted) {
        setTurns((prev) =>
          prev.map((t) =>
            t.id === assistantTurnId
              ? { ...t, error: 'Network error while reaching JACSO AI.' }
              : t
          )
        );
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsResponding(false);
      }
    }
  };

  const handleToggleMic = () => {
    if (isListening) {
      onStopListening();
      return;
    }
    onStartListening((finalText) => {
      void sendVoiceTurn(finalText);
    });
  };

  const statusLabel = isListening
    ? languageMode === 'hi'
      ? 'सुन रहा है…'
      : 'Listening…'
    : isResponding
    ? languageMode === 'hi'
      ? 'जवाब तैयार हो रहा है…'
      : 'Thinking…'
    : isSpeaking
    ? languageMode === 'hi'
      ? 'बोल रहा है…'
      : 'Speaking…'
    : languageMode === 'hi'
    ? 'बोलने के लिए माइक दबाएँ'
    : 'Tap the microphone to speak';

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            {languageMode === 'hi' ? 'वॉइस असिस्टेंट' : 'Voice Assistant'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {languageMode === 'hi'
              ? 'हिन्दी और अंग्रेज़ी में बोलकर बातचीत करें।'
              : 'Hands-free Hindi & English conversation with speech recognition and voice output.'}
          </p>
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          Mic: {micPermission === 'granted' ? 'Allowed' : micPermission === 'denied' ? 'Blocked' : micPermission === 'unsupported' ? 'Unavailable' : 'Prompt on use'}
          {' · '}
          TTS: {ttsSupported ? (availableVoicesCount > 0 ? `${availableVoicesCount} voices` : 'Available') : 'Unavailable'}
        </div>
      </div>

      {/* Central Voice Orb Control */}
      <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] px-6 py-10 text-center">
        {/* Dictation Language Selector */}
        <div
          className="mb-6 inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-100 dark:bg-[#060812] p-1"
          role="group"
          aria-label="Dictation language"
        >
          <button
            type="button"
            onClick={() => onSetDictationLang('en-IN')}
            aria-pressed={dictationLang === 'en-IN'}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-medium transition-colors cursor-pointer ${
              dictationLang === 'en-IN'
                ? 'bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            English (en-IN)
          </button>
          <button
            type="button"
            onClick={() => onSetDictationLang('hi-IN')}
            aria-pressed={dictationLang === 'hi-IN'}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-medium transition-colors cursor-pointer ${
              dictationLang === 'hi-IN'
                ? 'bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            हिन्दी (hi-IN)
          </button>
        </div>
        <div className="relative flex h-36 w-36 items-center justify-center">
          {(isListening || isSpeaking) && (
            <span
              className="jacso-voice-ring absolute inset-0 rounded-full bg-gradient-to-tr from-violet-500/40 to-cyan-400/40"
              aria-hidden="true"
            />
          )}
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={isResponding}
            aria-label={isListening ? 'Stop listening' : 'Start voice conversation'}
            className={`relative z-10 flex h-28 w-28 items-center justify-center rounded-full shadow-xl transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/50 cursor-pointer disabled:opacity-60 ${
              isListening
                ? 'bg-gradient-to-br from-rose-500 to-violet-600 text-white'
                : 'bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 text-white'
            }`}
          >
            {isListening ? (
              <MicOff className="h-10 w-10" aria-hidden="true" />
            ) : (
              <Mic className="h-10 w-10" aria-hidden="true" />
            )}
          </button>
        </div>

        <p className="mt-5 text-base font-medium text-slate-900 dark:text-white" role="status" aria-live="polite">
          {statusLabel}
        </p>
        {interimTranscript && (
          <p className="mt-2 max-w-md text-sm text-cyan-700 dark:text-cyan-300">
            “{interimTranscript}”
          </p>
        )}
        {speechError && (
          <p className="mt-3 max-w-md rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200" role="alert">
            {speechError}
          </p>
        )}

        {/* Controls Bar */}
        <div className="mt-6 flex w-full max-w-xl flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onUpdateSettings({ voiceEnabled: !settings.voiceEnabled })}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              settings.voiceEnabled
                ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200'
                : 'border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-400'
            }`}
          >
            {settings.voiceEnabled ? (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Voice Output: {settings.voiceEnabled ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => setContinuousMode((prev) => !prev)}
            aria-pressed={continuousMode}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              continuousMode
                ? 'border-violet-500/50 bg-violet-500/15 text-violet-800 dark:text-violet-200'
                : 'border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-400'
            }`}
          >
            <span>Conversational Loop: {continuousMode ? 'On' : 'Off'}</span>
          </button>

          {isSpeaking && (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-200 cursor-pointer"
            >
              <VolumeX className="h-4 w-4" aria-hidden="true" />
              <span>Stop Audio</span>
            </button>
          )}
        </div>

        {/* Speed Slider */}
        <div className="mt-5 w-full max-w-xs">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-1.5">
            <label htmlFor="voice-rate-slider">Speaking Speed</label>
            <span className="font-mono tabular-nums">{settings.voiceRate.toFixed(1)}×</span>
          </div>
          <input
            id="voice-rate-slider"
            type="range"
            min="0.6"
            max="1.6"
            step="0.1"
            value={settings.voiceRate}
            onChange={(e) => onUpdateSettings({ voiceRate: Number(e.target.value) })}
            className="w-full accent-violet-600 dark:accent-cyan-400 cursor-pointer"
          />
        </div>
      </div>

      {/* Text Fallback Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendVoiceTurn(typedInput);
        }}
        className="flex items-center gap-2 rounded-2xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0D1224] p-2"
      >
        <input
          type="text"
          value={typedInput}
          onChange={(e) => setTypedInput(e.target.value)}
          placeholder={
            languageMode === 'hi'
              ? 'या यहाँ टाइप करके बोलता हुआ जवाब सुनें…'
              : 'Or type a message to hear JACSO AI reply aloud…'
          }
          className="min-h-[44px] flex-1 bg-transparent px-3 text-[15px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!typedInput.trim() || isResponding}
          aria-label="Send voice prompt"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white disabled:opacity-40 cursor-pointer"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {/* Live Voice Transcript */}
      {turns.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Conversation Transcript
            </h2>
            <button
              type="button"
              onClick={() => {
                onStopSpeaking();
                setTurns([]);
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Clear transcript
            </button>
          </div>
          <div className="space-y-2.5">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`rounded-2xl border p-3.5 text-sm leading-relaxed ${
                  turn.role === 'user'
                    ? 'border-violet-200 dark:border-violet-500/25 bg-violet-50 dark:bg-violet-950/25 text-slate-900 dark:text-slate-100'
                    : 'border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>{turn.role === 'user' ? 'You' : 'JACSO AI'}</span>
                  {turn.role === 'assistant' && turn.text && ttsSupported && (
                    <button
                      type="button"
                      onClick={() => onSpeak(turn.text, turn.id)}
                      className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Replay</span>
                    </button>
                  )}
                </div>
                {turn.error ? (
                  <p className="text-rose-600 dark:text-rose-300">{turn.error}</p>
                ) : (
                  <p className="whitespace-pre-wrap">{turn.text || 'Thinking…'}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
