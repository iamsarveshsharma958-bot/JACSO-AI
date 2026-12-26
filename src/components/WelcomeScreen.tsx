import { ArrowUpRight, Code2, FileText, Mic, Palette, Wrench } from 'lucide-react';
import { JacsoLogo } from './JacsoLogo';
import type { UiCopy } from '../utils/i18n';
import type { AppView } from '../utils/settingsStore';

interface WelcomeScreenProps {
  copy: UiCopy;
  onSelectPrompt: (prompt: string) => void;
  onNavigate: (view: AppView) => void;
}

export function WelcomeScreen({ copy, onSelectPrompt, onNavigate }: WelcomeScreenProps) {
  const quickModes: Array<{ id: AppView; icon: typeof Mic; label: string }> = [
    { id: 'voice', icon: Mic, label: copy.navLabels.voice },
    { id: 'creative', icon: Palette, label: copy.navLabels.creative },
    { id: 'coding', icon: Code2, label: copy.navLabels.coding },
    { id: 'documents', icon: FileText, label: copy.navLabels.documents },
    { id: 'tools', icon: Wrench, label: copy.navLabels.tools },
  ];

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
      <div className="w-full max-w-2xl text-center">
        <div className="mb-5 flex justify-center">
          <JacsoLogo size="lg" />
        </div>
        <h1 className="mx-auto max-w-xl text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
          {copy.welcomeTitle}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
          {copy.welcomeSubtitle}
        </p>

        {/* Quick Workspace Switchers */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {quickModes.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0E1326] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors hover:border-violet-400 dark:hover:border-cyan-400/50 hover:text-slate-950 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Icon className="h-3.5 w-3.5 text-violet-600 dark:text-cyan-400" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Starter Prompts */}
        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 text-left">
          {copy.starterPrompts.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              className="group flex min-h-[78px] items-start justify-between gap-3 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0E1326] p-4 text-left transition-colors duration-150 hover:border-violet-400/70 dark:hover:border-violet-500/40 hover:bg-slate-50 dark:hover:bg-[#131932] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-slate-950 dark:group-hover:text-white">
                  {item.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.subtitle}
                </p>
              </div>
              <ArrowUpRight
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-violet-600 dark:group-hover:text-cyan-400"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
