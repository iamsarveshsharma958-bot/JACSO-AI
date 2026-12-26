import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Moon,
  Shield,
  Smartphone,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { Conversation, LanguageMode } from '../utils/chatStore';
import { sanitizeDownloadFilename } from '../utils/docHelpers';
import type { ResponseStyle, UserSettings } from '../utils/settingsStore';
import type { MicPermissionState } from '../hooks/useSpeech';
import { isAndroidWebView } from '../utils/androidBridge';

export interface ServerModelOption {
  id: string;
  label: string;
  description: string;
  tier: string;
}

export interface HealthInfo {
  ok: boolean;
  version?: string;
  configured: boolean;
  models: ServerModelOption[];
  capabilities?: {
    imageNote?: string;
    imageModel?: string;
  };
}

interface SettingsPanelProps {
  languageMode: LanguageMode;
  settings: UserSettings;
  conversations: Conversation[];
  creativeHistoryCount: number;
  healthInfo: HealthInfo | null;
  micPermission: MicPermissionState;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstallApp: () => void;
  onChangeLanguage: (mode: LanguageMode) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onClearAllChats: () => void;
  onClearCreativeHistory: () => void;
}

const FALLBACK_MODELS: ServerModelOption[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'JACSO Balanced',
    description: 'Best balance of intelligence, Hindi/English quality, and speed.',
    tier: 'standard',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'JACSO Swift',
    description: 'Ultra-fast responses ideal for voice chat and Android devices.',
    tier: 'fast',
  },
];

export function SettingsPanel({
  languageMode,
  settings,
  conversations,
  creativeHistoryCount,
  healthInfo,
  micPermission,
  isInstallable,
  isInstalled,
  onInstallApp,
  onChangeLanguage,
  onUpdateSettings,
  onClearAllChats,
  onClearCreativeHistory,
}: SettingsPanelProps) {
  const [confirmClearChats, setConfirmClearChats] = useState(false);
  const [confirmClearImages, setConfirmClearImages] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const models = healthInfo?.models?.length ? healthInfo.models : FALLBACK_MODELS;
  const runningInAndroidWrapper = isAndroidWebView();

  const flashSaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleExportChats = () => {
    const payload = JSON.stringify(
      {
        brand: 'JACSO AI',
        exportedAt: new Date().toISOString(),
        conversations,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeDownloadFilename('jacso-ai-chats.json', 'jacso-ai-chats.json');
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            {languageMode === 'hi' ? 'सेटिंग्स और सुरक्षा' : 'Settings & Security'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Personalize JACSO AI, choose models, tune voice &amp; appearance, and control your data.
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Saved locally
          </span>
        )}
      </div>

      {/* Profile & Custom Instructions */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Profile &amp; Personalization</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="settings-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Preferred Name
            </label>
            <input
              id="settings-name"
              type="text"
              maxLength={60}
              value={settings.userName}
              onChange={(e) => {
                onUpdateSettings({ userName: e.target.value });
                flashSaved();
              }}
              placeholder="e.g., Samarth"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#060812] px-3.5 text-sm text-slate-900 dark:text-white focus:border-violet-500 dark:focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="settings-bio" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Role / Focus (optional)
            </label>
            <input
              id="settings-bio"
              type="text"
              maxLength={240}
              value={settings.userBio}
              onChange={(e) => {
                onUpdateSettings({ userBio: e.target.value });
                flashSaved();
              }}
              placeholder="e.g., Student & Android Developer"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#060812] px-3.5 text-sm text-slate-900 dark:text-white focus:border-violet-500 dark:focus:border-cyan-400/60 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="settings-custom" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Custom AI Instructions
          </label>
          <textarea
            id="settings-custom"
            rows={3}
            maxLength={1200}
            value={settings.customInstructions}
            onChange={(e) => {
              onUpdateSettings({ customInstructions: e.target.value });
              flashSaved();
            }}
            placeholder="Tell JACSO AI how to respond (tone, detail level, language style, formatting preferences)..."
            className="w-full resize-y rounded-xl border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#060812] p-3 text-sm text-slate-900 dark:text-white focus:border-violet-500 dark:focus:border-cyan-400/60 focus:outline-none"
          />
        </div>
      </section>

      {/* AI Model & Language */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">AI Model &amp; Preferences</h2>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {models.map((m) => {
            const active = settings.model === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onUpdateSettings({ model: m.id });
                  flashSaved();
                }}
                aria-pressed={active}
                className={`flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-violet-500 dark:border-cyan-400/70 bg-violet-500/10 dark:bg-cyan-500/10'
                    : 'border-slate-200 dark:border-white/[0.08] hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                }`}
              >
                <span className="text-xs font-semibold text-slate-950 dark:text-white">{m.label}</span>
                <span className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                  {m.description}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Response Style
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['concise', 'balanced', 'detailed'] as ResponseStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onUpdateSettings({ responseStyle: style })}
                  aria-pressed={settings.responseStyle === style}
                  className={`min-h-[40px] rounded-xl border px-2 text-xs font-medium capitalize cursor-pointer ${
                    settings.responseStyle === style
                      ? 'border-transparent bg-gradient-to-r from-violet-600 to-cyan-500 text-white'
                      : 'border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Preferred Language
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['auto', 'en', 'hi'] as LanguageMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeLanguage(mode)}
                  aria-pressed={languageMode === mode}
                  className={`min-h-[40px] rounded-xl border px-2 text-xs font-medium cursor-pointer ${
                    languageMode === mode
                      ? 'border-transparent bg-gradient-to-r from-violet-600 to-cyan-500 text-white'
                      : 'border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {mode === 'auto' ? 'Auto' : mode === 'en' ? 'English' : 'हिन्दी'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Appearance & Voice */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Appearance</h2>
            <p className="text-xs text-slate-500">Choose Premium Dark or clean Light mode.</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              aria-pressed={settings.theme === 'dark'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium cursor-pointer ${
                settings.theme === 'dark'
                  ? 'border-transparent bg-gradient-to-r from-violet-600 to-cyan-500 text-white'
                  : 'border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              aria-pressed={settings.theme === 'light'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium cursor-pointer ${
                settings.theme === 'light'
                  ? 'border-transparent bg-gradient-to-r from-violet-600 to-cyan-500 text-white'
                  : 'border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Light</span>
            </button>
          </div>
        </div>

        <hr className="border-slate-200 dark:border-white/[0.08]" />

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Volume2 className="h-4 w-4 text-violet-600 dark:text-cyan-400" aria-hidden="true" />
            <h2>Voice Settings</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ voiceEnabled: !settings.voiceEnabled })}
              aria-pressed={settings.voiceEnabled}
              className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-medium cursor-pointer ${
                settings.voiceEnabled
                  ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200'
                  : 'border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-400'
              }`}
            >
              Voice Controls: {settings.voiceEnabled ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ voiceAutoSpeak: !settings.voiceAutoSpeak })}
              aria-pressed={settings.voiceAutoSpeak}
              className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-medium cursor-pointer ${
                settings.voiceAutoSpeak
                  ? 'border-violet-500/40 bg-violet-500/10 text-violet-800 dark:text-violet-200'
                  : 'border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-400'
              }`}
            >
              Auto-Speak Replies: {settings.voiceAutoSpeak ? 'On' : 'Off'}
            </button>
          </div>

          <div className="max-w-xs">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
              <label htmlFor="settings-voice-rate">Speaking Speed</label>
              <span className="font-mono tabular-nums">{settings.voiceRate.toFixed(1)}×</span>
            </div>
            <input
              id="settings-voice-rate"
              type="range"
              min="0.6"
              max="1.6"
              step="0.1"
              value={settings.voiceRate}
              onChange={(e) => onUpdateSettings({ voiceRate: Number(e.target.value) })}
              className="w-full accent-violet-600 dark:accent-cyan-400 cursor-pointer"
            />
          </div>

          <p className="text-xs text-slate-500">
            Microphone permission status:{' '}
            <strong className="text-slate-700 dark:text-slate-300 capitalize">{micPermission}</strong>
          </p>
        </div>
      </section>

      {/* Android App & Install Section */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Smartphone className="h-4 w-4 text-violet-600 dark:text-cyan-400" aria-hidden="true" />
          <h2>Android App &amp; Install</h2>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {runningInAndroidWrapper
            ? 'Running inside the native JACSO AI Android WebView shell (com.jacso.ai) with hardware back button, offline recovery, and mic/file permissions bridged.'
            : isInstalled
            ? 'JACSO AI is installed in standalone app mode on this device.'
            : 'Optimized for Android 12 & OPPO A16. Install as a home-screen app directly from Chrome, or build the Kotlin APK using the included /android Android Studio project.'}
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
          <span>Package: com.jacso.ai</span>
          <span>·</span>
          <span>Android Version: 1.0.0 (Code 1)</span>
          <span>·</span>
          <span>Web Suite: {healthInfo?.version ?? '2.0.0'}</span>
        </div>
        {isInstallable && !isInstalled && !runningInAndroidWrapper && (
          <button
            type="button"
            onClick={onInstallApp}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 text-xs font-medium text-white cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Install JACSO AI App</span>
          </button>
        )}
      </section>

      {/* Privacy, Data & Server Security */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Shield className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          <h2>Privacy, Data &amp; Backend Security</h2>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#060812] p-3.5 text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
          <p>
            Server API key status:{' '}
            <strong
              className={
                healthInfo?.configured
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }
            >
              {healthInfo?.configured ? 'Configured on server' : 'Not configured'}
            </strong>
          </p>
          <p>
            API keys are stored exclusively on the backend and are never exposed to the browser or Android WebView.
          </p>
          {healthInfo?.capabilities?.imageNote && (
            <p className="text-slate-500">Creative Studio: {healthInfo.capabilities.imageNote}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportChats}
            disabled={conversations.length === 0}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-white/[0.12] px-4 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Chats (JSON)</span>
          </button>

          {confirmClearChats ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClearAllChats();
                  setConfirmClearChats(false);
                }}
                className="min-h-[42px] rounded-xl bg-rose-600 px-3.5 text-xs font-medium text-white cursor-pointer"
              >
                Confirm Delete ({conversations.length})
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearChats(false)}
                className="min-h-[42px] rounded-xl border border-slate-300 dark:border-white/[0.12] px-3 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={conversations.length === 0}
              onClick={() => setConfirmClearChats(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-950/25 px-4 text-xs font-medium text-rose-700 dark:text-rose-200 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Chat History</span>
            </button>
          )}

          {confirmClearImages ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClearCreativeHistory();
                  setConfirmClearImages(false);
                }}
                className="min-h-[42px] rounded-xl bg-rose-600 px-3.5 text-xs font-medium text-white cursor-pointer"
              >
                Confirm Clear ({creativeHistoryCount})
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearImages(false)}
                className="min-h-[42px] rounded-xl border border-slate-300 dark:border-white/[0.12] px-3 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={creativeHistoryCount === 0}
              onClick={() => setConfirmClearImages(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-white/[0.12] px-4 text-xs font-medium text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Creative History</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
