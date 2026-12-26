import { useEffect, useState } from 'react';
import {
  Brain,
  Check,
  Code2,
  FileText,
  MessageSquare,
  Mic,
  Moon,
  Palette,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  filterConversations,
  getDateBucket,
  type Conversation,
  type DateBucket,
  type LanguageMode,
} from '../utils/chatStore';
import type { UiCopy } from '../utils/i18n';
import type { AppView, ThemeMode } from '../utils/settingsStore';
import { JacsoLogo } from './JacsoLogo';

interface SidebarProps {
  activeView: AppView;
  conversations: Conversation[];
  activeConversationId: string | null;
  languageMode: LanguageMode;
  theme: ThemeMode;
  desktopOpen: boolean;
  mobileOpen: boolean;
  copy: UiCopy;
  onNavigate: (view: AppView) => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => void;
  onTogglePinConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onChangeLanguage: (mode: LanguageMode) => void;
  onToggleTheme: () => void;
  onCloseMobile: () => void;
}

const BUCKET_ORDER: DateBucket[] = ['today', 'yesterday', 'week', 'earlier'];
const LANGUAGE_MODES: LanguageMode[] = ['auto', 'en', 'hi'];

const NAV_ITEMS: Array<{ id: AppView; icon: typeof MessageSquare }> = [
  { id: 'chat', icon: MessageSquare },
  { id: 'voice', icon: Mic },
  { id: 'creative', icon: Palette },
  { id: 'coding', icon: Code2 },
  { id: 'documents', icon: FileText },
  { id: 'tools', icon: Wrench },
  { id: 'memory', icon: Brain },
  { id: 'settings', icon: Settings },
];

export function Sidebar({
  activeView,
  conversations,
  activeConversationId,
  languageMode,
  theme,
  desktopOpen,
  mobileOpen,
  copy,
  onNavigate,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onTogglePinConversation,
  onDeleteConversation,
  onChangeLanguage,
  onToggleTheme,
  onCloseMobile,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen, onCloseMobile]);

  const filtered = filterConversations(conversations, searchQuery);
  const pinnedItems = filtered.filter((c) => c.pinned);
  const unpinnedItems = filtered.filter((c) => !c.pinned);

  const grouped = BUCKET_ORDER.map((bucket) => ({
    bucket,
    label: copy.dateBuckets[bucket],
    items: unpinnedItems.filter((c) => getDateBucket(c.updatedAt) === bucket),
  })).filter((group) => group.items.length > 0);

  const startRename = (conv: Conversation) => {
    setRenamingId(conv.id);
    setRenameDraft(conv.title);
  };

  const commitRename = () => {
    if (renamingId && renameDraft.trim()) {
      onRenameConversation(renamingId, renameDraft.trim());
    }
    setRenamingId(null);
    setRenameDraft('');
  };

  const renderConversationRow = (conv: Conversation, isMobile: boolean) => {
    const isActive = activeView === 'chat' && conv.id === activeConversationId;
    const isRenaming = renamingId === conv.id;

    if (isRenaming) {
      return (
        <li key={conv.id} className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-white/[0.08] p-1.5">
          <input
            type="text"
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') setRenamingId(null);
            }}
            aria-label={copy.renameChatLabel}
            autoFocus
            className="min-w-0 flex-1 rounded-lg border border-violet-500/60 bg-white dark:bg-[#080C1A] px-2 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={commitRename}
            aria-label={copy.saveLabel}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setRenamingId(null)}
            aria-label={copy.cancelLabel}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </li>
      );
    }

    return (
      <li
        key={conv.id}
        className={`group flex items-center rounded-xl transition-colors ${
          isActive
            ? 'bg-violet-500/12 dark:bg-white/[0.1] text-slate-950 dark:text-white'
            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] hover:text-slate-950 dark:hover:text-white'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onSelectConversation(conv.id);
            onNavigate('chat');
            if (isMobile) onCloseMobile();
          }}
          aria-current={isActive ? 'page' : undefined}
          className="flex min-h-[40px] min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 cursor-pointer"
        >
          {conv.pinned ? (
            <Pin className="h-3.5 w-3.5 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
          ) : (
            <MessageSquare
              className={`h-3.5 w-3.5 shrink-0 ${
                isActive ? 'text-violet-600 dark:text-violet-400' : 'text-slate-400 dark:text-slate-500'
              }`}
              aria-hidden="true"
            />
          )}
          <span className="truncate">{conv.title}</span>
        </button>

        <div
          className={`flex shrink-0 items-center pr-1 ${
            isMobile
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity'
          }`}
        >
          <button
            type="button"
            onClick={() => onTogglePinConversation(conv.id)}
            aria-label={`${conv.pinned ? copy.unpinChatLabel : copy.pinChatLabel} '${conv.title}'`}
            className="inline-flex h-8 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/80 dark:hover:bg-white/[0.1] hover:text-cyan-600 dark:hover:text-cyan-300 cursor-pointer"
          >
            {conv.pinned ? (
              <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Pin className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => startRename(conv)}
            aria-label={`${copy.renameChatLabel} '${conv.title}'`}
            className="inline-flex h-8 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/80 dark:hover:bg-white/[0.1] hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteConversation(conv.id)}
            aria-label={`${copy.deleteChatLabel} '${conv.title}'`}
            className="inline-flex h-8 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </li>
    );
  };

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white dark:bg-[#090D1A] text-slate-900 dark:text-slate-100">
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 dark:border-white/[0.07] px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <JacsoLogo size="sm" />
          <span className="text-base font-semibold tracking-tight text-slate-950 dark:text-white whitespace-nowrap">
            {copy.brandName}
          </span>
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={copy.closeMenuLabel}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* New Chat Button */}
      <div className="p-3 pb-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onNavigate('chat');
            if (isMobile) onCloseMobile();
          }}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-violet-950/25 transition-all duration-150 hover:from-violet-500 hover:to-cyan-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.newChat}</span>
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <div className="px-2.5 pb-2">
        <div className="grid grid-cols-1 gap-0.5" role="navigation" aria-label="Workspaces">
          {NAV_ITEMS.map(({ id, icon: Icon }) => {
            const selected = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onNavigate(id);
                  if (isMobile) onCloseMobile();
                }}
                aria-current={selected ? 'page' : undefined}
                className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[13.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  selected
                    ? 'bg-gradient-to-r from-violet-600/15 to-cyan-500/15 text-violet-700 dark:text-cyan-200 border border-violet-500/25 dark:border-cyan-400/25'
                    : 'text-slate-600 dark:text-slate-300 border border-transparent hover:bg-slate-100 dark:hover:bg-white/[0.05] hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    selected
                      ? 'text-violet-600 dark:text-cyan-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{copy.navLabels[id]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search Chats */}
      <div className="border-t border-slate-200 dark:border-white/[0.07] px-3 pt-2.5 pb-1.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            className="min-h-[36px] w-full rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#060812] pl-8 pr-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-violet-500 dark:focus:border-cyan-400/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Chat History List */}
      <nav
        aria-label={copy.historyHeading}
        className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4"
      >
        {filtered.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs leading-relaxed text-slate-500">
            {searchQuery.trim() ? copy.noSearchResults : copy.emptyHistory}
          </div>
        ) : (
          <>
            {pinnedItems.length > 0 && (
              <div className="space-y-0.5">
                <h2 className="px-2.5 pb-1 text-[11px] font-medium text-slate-500">
                  {copy.pinnedHeading}
                </h2>
                <ul className="space-y-0.5">
                  {pinnedItems.map((conv) => renderConversationRow(conv, isMobile))}
                </ul>
              </div>
            )}

            {grouped.map((group) => (
              <div key={group.bucket} className="space-y-0.5">
                <h2 className="px-2.5 pb-1 text-[11px] font-medium text-slate-500">
                  {group.label}
                </h2>
                <ul className="space-y-0.5">
                  {group.items.map((conv) => renderConversationRow(conv, isMobile))}
                </ul>
              </div>
            ))}
          </>
        )}
      </nav>

      {/* Bottom Language & Theme Switcher */}
      <div className="shrink-0 border-t border-slate-200 dark:border-white/[0.07] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2">
        <div
          className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-[#060812] p-1"
          role="group"
          aria-label={copy.languageLabel}
        >
          {LANGUAGE_MODES.map((mode) => {
            const selected = languageMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeLanguage(mode)}
                aria-pressed={selected}
                className={`min-h-[34px] rounded-lg px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  selected
                    ? 'bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {copy.languageOptions[mode]}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden md:block shrink-0 border-r border-slate-200 dark:border-white/[0.07] transition-[width] duration-200 overflow-hidden ${
          desktopOpen ? 'w-[280px]' : 'w-0 border-r-0'
        }`}
        aria-hidden={!desktopOpen}
      >
        <div className="h-full w-[280px]">{sidebarContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={copy.historyHeading}
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[84vw] max-w-[320px] border-r border-slate-200 dark:border-white/[0.1] shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
