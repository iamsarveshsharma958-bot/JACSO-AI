import { useState, type FormEvent } from 'react';
import { Brain, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type { LanguageMode } from '../utils/chatStore';
import type { MemoryItem, UserSettings } from '../utils/settingsStore';

interface MemoryPanelProps {
  languageMode: LanguageMode;
  settings: UserSettings;
  memories: MemoryItem[];
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onAddMemory: (content: string, category: MemoryItem['category']) => void;
  onToggleMemory: (id: string) => void;
  onDeleteMemory: (id: string) => void;
}

const CATEGORIES: Array<{ id: MemoryItem['category']; label: string }> = [
  { id: 'preference', label: 'Preference' },
  { id: 'goal', label: 'Goal' },
  { id: 'fact', label: 'Fact' },
  { id: 'style', label: 'Style' },
];

export function MemoryPanel({
  languageMode,
  settings,
  memories,
  onUpdateSettings,
  onAddMemory,
  onToggleMemory,
  onDeleteMemory,
}: MemoryPanelProps) {
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryItem['category']>('preference');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    onAddMemory(content.trim(), category);
    setContent('');
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            {languageMode === 'hi' ? 'स्मार्ट मेमोरी' : 'Smart Memory'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {languageMode === 'hi'
              ? 'केवल आपकी अनुमति वाली प्राथमिकताएँ याद रखी जाती हैं।'
              : 'Manage user-approved preferences that personalize your JACSO AI conversations.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onUpdateSettings({ memoryEnabled: !settings.memoryEnabled })}
          aria-pressed={settings.memoryEnabled}
          className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border px-4 text-xs font-medium transition-colors cursor-pointer ${
            settings.memoryEnabled
              ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
              : 'border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0D1224] text-slate-600 dark:text-slate-400'
          }`}
        >
          <Brain className="h-4 w-4" aria-hidden="true" />
          <span>Memory: {settings.memoryEnabled ? 'Enabled' : 'Paused'}</span>
        </button>
      </div>

      {/* Privacy Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-50 dark:bg-emerald-950/25 p-4 text-xs leading-relaxed text-emerald-900 dark:text-emerald-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <p>
          Saved memories stay privately in your device’s browser storage (<code className="font-mono">localStorage</code>). Only enabled items are included as relevant context when you send a chat message, and JACSO AI never shares them with other users.
        </p>
      </div>

      {/* Add Memory Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              aria-pressed={category === c.id}
              className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                category === c.id
                  ? 'border-transparent bg-gradient-to-r from-violet-600 to-cyan-500 text-white'
                  : 'border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={content}
            maxLength={240}
            onChange={(e) => setContent(e.target.value)}
            placeholder="e.g., Explain coding concepts with TypeScript examples and short summaries."
            aria-label="New memory item"
            className="min-h-[44px] flex-1 rounded-xl border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#060812] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-violet-500 dark:focus:border-cyan-400/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!content.trim()}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-5 text-sm font-medium text-white disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Save Memory</span>
          </button>
        </div>
      </form>

      {/* Memory List */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
          Saved Preferences ({memories.length})
        </h2>
        {memories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/[0.12] px-6 py-10 text-center text-sm text-slate-500">
            No saved memories yet. Add a preference above to personalize replies.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {memories.map((item) => (
              <li
                key={item.id}
                className={`flex items-start justify-between gap-3 rounded-2xl border p-4 transition-colors ${
                  item.enabled
                    ? 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0D1224]'
                    : 'border-slate-200/70 dark:border-white/[0.05] bg-slate-100/70 dark:bg-white/[0.02] opacity-70'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <span className="inline-block rounded-md bg-violet-500/10 dark:bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium capitalize text-violet-700 dark:text-cyan-300">
                    {item.category}
                  </span>
                  <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                    {item.content}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleMemory(item.id)}
                    aria-pressed={item.enabled}
                    className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-medium cursor-pointer ${
                      item.enabled
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-white/[0.12] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {item.enabled ? 'Active' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMemory(item.id)}
                    aria-label={`Delete memory ${item.content}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/15 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
