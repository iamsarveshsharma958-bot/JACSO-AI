import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChatComposer } from './components/ChatComposer';
import { ChatMessageList } from './components/ChatMessageList';
import { CodingStudio } from './components/CodingStudio';
import { CreativeStudio } from './components/CreativeStudio';
import { DocumentStudio } from './components/DocumentStudio';
import { MemoryPanel } from './components/MemoryPanel';
import { OfflineBanner } from './components/OfflineBanner';
import { SettingsPanel, type HealthInfo } from './components/SettingsPanel';
import { Sidebar } from './components/Sidebar';
import { SmartToolsStudio } from './components/SmartToolsStudio';
import { VoiceStudio } from './components/VoiceStudio';
import { WelcomeScreen } from './components/WelcomeScreen';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useSpeech } from './hooks/useSpeech';
import { resolveAndroidBackAction } from './utils/androidBridge';
import {
  appendMessageToConversation,
  createConversation,
  createId,
  deleteConversationById,
  parseStoredConversations,
  prepareEditMessage,
  prepareRegenerate,
  renameConversation,
  STORAGE_KEY_CONVERSATIONS,
  STORAGE_KEY_LANGUAGE,
  togglePinConversation,
  updateMessageInConversation,
  type Conversation,
  type LanguageMode,
  type Role,
} from './utils/chatStore';
import { resolveUiLocale, UI_COPY } from './utils/i18n';
import {
  addMemoryItem,
  buildActiveMemoryContext,
  deleteMemoryItem,
  parseCreativeHistory,
  parseStoredMemories,
  parseStoredSettings,
  STORAGE_KEY_CREATIVE_HISTORY,
  STORAGE_KEY_MEMORY,
  STORAGE_KEY_SETTINGS,
  toggleMemoryItem,
  type AppView,
  type CreativeHistoryItem,
  type MemoryItem,
  type UserSettings,
} from './utils/settingsStore';
import { streamFromEndpoint } from './utils/streamClient';
import { appendDictatedText } from './utils/speechHelpers';

function loadInitialLanguage(): LanguageMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_LANGUAGE);
    if (saved === 'en' || saved === 'hi' || saved === 'auto') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'auto';
}

function loadInitialConversations(): Conversation[] {
  try {
    return parseStoredConversations(window.localStorage.getItem(STORAGE_KEY_CONVERSATIONS));
  } catch {
    return [];
  }
}

function loadInitialSettings(): UserSettings {
  try {
    return parseStoredSettings(window.localStorage.getItem(STORAGE_KEY_SETTINGS));
  } catch {
    return parseStoredSettings(null);
  }
}

function loadInitialMemories(): MemoryItem[] {
  try {
    return parseStoredMemories(window.localStorage.getItem(STORAGE_KEY_MEMORY));
  } catch {
    return [];
  }
}

function loadInitialCreativeHistory(): CreativeHistoryItem[] {
  try {
    return parseCreativeHistory(window.localStorage.getItem(STORAGE_KEY_CREATIVE_HISTORY));
  } catch {
    return [];
  }
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(loadInitialConversations);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const initial = loadInitialConversations();
    return initial.length > 0 ? initial[0].id : null;
  });
  const [languageMode, setLanguageMode] = useState<LanguageMode>(loadInitialLanguage);
  const [settings, setSettings] = useState<UserSettings>(loadInitialSettings);
  const [memories, setMemories] = useState<MemoryItem[]>(loadInitialMemories);
  const [creativeHistory, setCreativeHistory] = useState<CreativeHistoryItem[]>(
    loadInitialCreativeHistory
  );
  const [activeView, setActiveView] = useState<AppView>('chat');
  const [healthInfo, setHealthInfo] = useState<HealthInfo | null>(null);

  const [draft, setDraft] = useState('');
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);

  const [undoState, setUndoState] = useState<{
    conversation: Conversation;
    prevActiveId: string | null;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const undoTimerRef = useRef<number | null>(null);

  const uiLocale = resolveUiLocale(languageMode);
  const copy = UI_COPY[uiLocale];
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const speech = useSpeech(languageMode, settings.voiceRate);

  const activeMemoryContext = useMemo(
    () => buildActiveMemoryContext(memories, settings.memoryEnabled),
    [memories, settings.memoryEnabled]
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  // Sync theme to document root & Android status bar theme-color meta
  useEffect(() => {
    const isDark = settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#060812' : '#F4F6FB');
    }
  }, [settings.theme]);

  // Persist state safely to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_CONVERSATIONS, JSON.stringify(conversations));
    } catch {
      // Ignore quota errors
    }
  }, [conversations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_LANGUAGE, languageMode);
    } catch {
      // Ignore storage errors
    }
  }, [languageMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_MEMORY, JSON.stringify(memories));
    } catch {
      // Ignore storage errors
    }
  }, [memories]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_CREATIVE_HISTORY, JSON.stringify(creativeHistory));
    } catch {
      // Ignore quota errors
    }
  }, [creativeHistory]);

  // Fetch server health & available Gemini models
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HealthInfo | null) => {
        if (active && data?.ok) {
          setHealthInfo(data);
        }
      })
      .catch(() => {
        // Non-fatal while offline
      });
    return () => {
      active = false;
    };
  }, [isOnline]);

  // Register native Android hardware/gesture back button handler
  useEffect(() => {
    window.__jacsoHandleBackPress = () => {
      const action = resolveAndroidBackAction({ mobileMenuOpen, activeView });
      if (action === 'close-drawer') {
        setMobileMenuOpen(false);
        return true;
      }
      if (action === 'go-chat') {
        setActiveView('chat');
        return true;
      }
      return false;
    };
    return () => {
      delete window.__jacsoHandleBackPress;
    };
  }, [mobileMenuOpen, activeView]);

  const handleScroll = useCallback(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 120;
  }, []);

  useEffect(() => {
    if (activeView !== 'chat') return;
    const el = scrollAreaRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [activeConversation?.messages, isStreaming, activeView]);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setStreamingMessageId(null);
  }, []);

  const streamAssistantReply = useCallback(
    async (
      conversationId: string,
      assistantMessageId: string,
      historyForApi: Array<{ role: Role; content: string }>
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsStreaming(true);
      setStreamingMessageId(assistantMessageId);
      stickToBottomRef.current = true;

      if (!navigator.onLine) {
        setConversations((prev) =>
          updateMessageInConversation(prev, conversationId, assistantMessageId, {
            error:
              uiLocale === 'hi'
                ? 'आप ऑफ़लाइन हैं। कृपया इंटरनेट कनेक्शन जाँचें और पुनः प्रयास करें।'
                : 'You appear to be offline. Check your Wi-Fi or mobile data and tap Retry.',
          })
        );
        setIsStreaming(false);
        setStreamingMessageId(null);
        abortControllerRef.current = null;
        return;
      }

      try {
        await streamFromEndpoint(
          '/api/chat',
          {
            messages: historyForApi,
            languageMode,
            model: settings.model,
            customInstructions: settings.customInstructions,
            memoryContext: activeMemoryContext,
            userName: settings.userName,
            responseStyle: settings.responseStyle,
          },
          controller.signal,
          {
            onChunk: (fullText) => {
              setConversations((prev) =>
                updateMessageInConversation(prev, conversationId, assistantMessageId, {
                  content: fullText,
                  error: undefined,
                })
              );
            },
            onError: (msg) => {
              setConversations((prev) =>
                updateMessageInConversation(prev, conversationId, assistantMessageId, {
                  error: msg,
                })
              );
            },
            onComplete: (fullText) => {
              if (settings.voiceEnabled && settings.voiceAutoSpeak && speech.ttsSupported) {
                speech.speak(fullText, assistantMessageId);
              }
            },
          }
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setConversations((prev) =>
          updateMessageInConversation(prev, conversationId, assistantMessageId, {
            error:
              uiLocale === 'hi'
                ? 'नेटवर्क त्रुटि। कृपया अपना कनेक्शन जाँचें और पुनः प्रयास करें।'
                : 'Network error while reaching JACSO AI. Check your connection and tap Retry.',
          })
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsStreaming(false);
          setStreamingMessageId(null);
        }
      }
    },
    [activeMemoryContext, languageMode, settings, speech, uiLocale]
  );

  const sendPrompt = useCallback(
    (promptText: string) => {
      const trimmed = promptText.trim();
      if (!trimmed || isStreaming) return;

      speech.stopSpeaking();

      let targetConvId = activeConversationId;
      let nextConversations = conversations;
      let existingHistory: Array<{ role: Role; content: string }> = [];

      const existingConv = targetConvId
        ? conversations.find((c) => c.id === targetConvId)
        : undefined;

      if (!existingConv) {
        const fresh = createConversation(copy.newChat, Date.now(), settings.model);
        targetConvId = fresh.id;
        nextConversations = [fresh, ...conversations];
        setActiveConversationId(fresh.id);
      } else {
        existingHistory = existingConv.messages
          .filter((m) => m.content.trim().length > 0 && !m.error)
          .map((m) => ({ role: m.role, content: m.content }));
      }

      const now = Date.now();
      const userMessage = {
        id: createId('msg_u'),
        role: 'user' as const,
        content: trimmed,
        createdAt: now,
      };
      const assistantMessage = {
        id: createId('msg_a'),
        role: 'assistant' as const,
        content: '',
        createdAt: now + 1,
      };

      nextConversations = appendMessageToConversation(
        nextConversations,
        targetConvId!,
        userMessage,
        now
      );
      nextConversations = appendMessageToConversation(
        nextConversations,
        targetConvId!,
        assistantMessage,
        now + 1
      );

      setConversations(nextConversations);
      setActiveView('chat');
      setDraft('');

      const historyForApi = [...existingHistory, { role: 'user' as const, content: trimmed }];
      void streamAssistantReply(targetConvId!, assistantMessage.id, historyForApi);
    },
    [activeConversationId, conversations, copy.newChat, isStreaming, settings.model, speech, streamAssistantReply]
  );

  const handleRegenerate = useCallback(
    (assistantMessageId: string) => {
      if (isStreaming || !activeConversationId) return;
      const prep = prepareRegenerate(conversations, activeConversationId, assistantMessageId);
      if (!prep) return;
      setConversations(prep.updatedConversations);
      void streamAssistantReply(activeConversationId, prep.targetAssistantId, prep.historyForApi);
    },
    [activeConversationId, conversations, isStreaming, streamAssistantReply]
  );

  const handleEditMessage = useCallback(
    (userMessageId: string, newContent: string) => {
      if (isStreaming || !activeConversationId) return;
      const prep = prepareEditMessage(conversations, activeConversationId, userMessageId, newContent);
      if (!prep) return;
      setConversations(prep.updatedConversations);
      void streamAssistantReply(activeConversationId, prep.targetAssistantId, prep.historyForApi);
    },
    [activeConversationId, conversations, isStreaming, streamAssistantReply]
  );

  const handleNewChat = useCallback(() => {
    stopGeneration();
    speech.stopSpeaking();
    const existingEmpty = conversations.find((c) => c.messages.length === 0);
    if (existingEmpty) {
      setActiveConversationId(existingEmpty.id);
    } else {
      const fresh = createConversation(copy.newChat, Date.now(), settings.model);
      setConversations((prev) => [fresh, ...prev]);
      setActiveConversationId(fresh.id);
    }
    setActiveView('chat');
    setDraft('');
  }, [conversations, copy.newChat, settings.model, speech, stopGeneration]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      if (id === activeConversationId) {
        setActiveView('chat');
        return;
      }
      stopGeneration();
      speech.stopSpeaking();
      setActiveConversationId(id);
      setActiveView('chat');
      stickToBottomRef.current = true;
    },
    [activeConversationId, speech, stopGeneration]
  );

  const handleRenameConversation = useCallback((id: string, title: string) => {
    setConversations((prev) => renameConversation(prev, id, title));
  }, []);

  const handleTogglePinConversation = useCallback((id: string) => {
    setConversations((prev) => togglePinConversation(prev, id));
  }, []);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      const target = conversations.find((c) => c.id === id);
      if (!target) return;
      if (id === activeConversationId) {
        stopGeneration();
      }
      const { conversations: remaining, nextActiveId } = deleteConversationById(
        conversations,
        id,
        activeConversationId
      );
      setConversations(remaining);
      setActiveConversationId(nextActiveId);

      setUndoState({ conversation: target, prevActiveId: activeConversationId });
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => setUndoState(null), 5000);
    },
    [activeConversationId, conversations, stopGeneration]
  );

  const handleUndoDelete = useCallback(() => {
    if (!undoState) return;
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setConversations((prev) => [undoState.conversation, ...prev]);
    if (undoState.prevActiveId === undoState.conversation.id) {
      setActiveConversationId(undoState.conversation.id);
    }
    setUndoState(null);
  }, [undoState]);

  const handleToggleChatVoiceInput = useCallback(() => {
    if (speech.isListening) {
      speech.stopListening();
      return;
    }
    speech.startListening((transcript) => {
      setDraft((prev) => appendDictatedText(prev, transcript));
    }, speech.dictationLang);
  }, [speech]);

  const handleCycleLanguage = useCallback(() => {
    setLanguageMode((prev) => (prev === 'auto' ? 'en' : prev === 'en' ? 'hi' : 'auto'));
  }, []);

  const handleClearAllChats = useCallback(() => {
    stopGeneration();
    setConversations([]);
    setActiveConversationId(null);
  }, [stopGeneration]);

  const handleClearCreativeHistory = useCallback(() => {
    setCreativeHistory([]);
  }, []);

  const handleAddMemory = useCallback(
    (content: string, category: MemoryItem['category']) => {
      setMemories((prev) => addMemoryItem(prev, content, category));
    },
    []
  );

  const handleToggleMemory = useCallback((id: string) => {
    setMemories((prev) => toggleMemoryItem(prev, id));
  }, []);

  const handleDeleteMemory = useCallback((id: string) => {
    setMemories((prev) => deleteMemoryItem(prev, id));
  }, []);

  const handleAddCreativeHistory = useCallback((item: CreativeHistoryItem) => {
    setCreativeHistory((prev) => [item, ...prev].slice(0, 24));
  }, []);

  const handleDeleteCreativeHistory = useCallback((id: string) => {
    setCreativeHistory((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const hasMessages = Boolean(activeConversation && activeConversation.messages.length > 0);
  const currentHeaderTitle =
    activeView === 'chat'
      ? hasMessages
        ? activeConversation!.title
        : copy.brandName
      : copy.navLabels[activeView];

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#F4F6FB] dark:bg-[#060812] text-slate-900 dark:text-slate-100">
      <Sidebar
        activeView={activeView}
        conversations={conversations}
        activeConversationId={activeConversationId}
        languageMode={languageMode}
        theme={settings.theme}
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileMenuOpen}
        copy={copy}
        onNavigate={(view) => setActiveView(view)}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onRenameConversation={handleRenameConversation}
        onTogglePinConversation={handleTogglePinConversation}
        onDeleteConversation={handleDeleteConversation}
        onChangeLanguage={setLanguageMode}
        onToggleTheme={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col h-full">
        {/* Compact Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.07] bg-white/85 dark:bg-[#060812]/85 px-3 backdrop-blur-md sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={copy.openMenuLabel}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.07] md:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((o) => !o)}
              aria-label={copy.toggleSidebarLabel}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.07] hover:text-slate-950 dark:hover:text-white md:inline-flex cursor-pointer"
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <span className="truncate text-sm font-semibold text-slate-950 dark:text-white">
              {currentHeaderTitle}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={() => void install()}
                aria-label="Install JACSO AI"
                className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-cyan-500 px-3 text-xs font-medium text-white shadow-sm hover:from-violet-500 hover:to-cyan-400 whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Install</span>
              </button>
            )}

            {settings.voiceEnabled && speech.ttsSupported && (
              <button
                type="button"
                onClick={() => updateSettings({ voiceAutoSpeak: !settings.voiceAutoSpeak })}
                aria-label={copy.autoSpeakLabel}
                aria-pressed={settings.voiceAutoSpeak}
                title={`${copy.autoSpeakLabel}: ${settings.voiceAutoSpeak ? 'On' : 'Off'}`}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  settings.voiceAutoSpeak
                    ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                }`}
              >
                {settings.voiceAutoSpeak ? (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleCycleLanguage}
              aria-label={`${copy.languageLabel}: ${copy.languageOptions[languageMode]}`}
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.09] whitespace-nowrap cursor-pointer"
            >
              {copy.languageOptions[languageMode]}
            </button>

            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              aria-label={copy.newChat}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] md:hidden cursor-pointer"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        <OfflineBanner isOnline={isOnline} isHindi={uiLocale === 'hi'} />

        {/* Main Workspace Content */}
        {activeView === 'chat' ? (
          <>
            <main
              ref={scrollAreaRef}
              onScroll={handleScroll}
              className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden"
            >
              {hasMessages ? (
                <ChatMessageList
                  messages={activeConversation!.messages}
                  isStreaming={isStreaming}
                  streamingMessageId={streamingMessageId}
                  voiceEnabled={settings.voiceEnabled && speech.ttsSupported}
                  speakingId={speech.speakingId}
                  onRegenerate={handleRegenerate}
                  onEditMessage={handleEditMessage}
                  onSpeak={(id, text) => speech.speak(text, id)}
                  onStopSpeaking={speech.stopSpeaking}
                  copy={copy}
                />
              ) : (
                <WelcomeScreen
                  copy={copy}
                  onSelectPrompt={sendPrompt}
                  onNavigate={(view) => setActiveView(view)}
                />
              )}
            </main>

            <ChatComposer
              value={draft}
              onChange={setDraft}
              onSubmit={() => sendPrompt(draft)}
              onStop={stopGeneration}
              isStreaming={isStreaming}
              voiceEnabled={settings.voiceEnabled}
              isListening={speech.isListening}
              dictationLang={speech.dictationLang}
              interimTranscript={speech.interimTranscript}
              speechError={speech.speechError}
              onToggleVoice={handleToggleChatVoiceInput}
              onToggleDictationLang={speech.toggleDictationLang}
              onDismissSpeechError={speech.clearSpeechError}
              copy={copy}
            />
          </>
        ) : (
          <main className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {activeView === 'voice' && (
              <VoiceStudio
                languageMode={languageMode}
                settings={settings}
                recognitionSupported={speech.recognitionSupported}
                ttsSupported={speech.ttsSupported}
                micPermission={speech.micPermission}
                isListening={speech.isListening}
                isSpeaking={speech.isSpeaking}
                dictationLang={speech.dictationLang}
                availableVoicesCount={speech.availableVoices.length}
                interimTranscript={speech.interimTranscript}
                speechError={speech.speechError}
                onStartListening={speech.startListening}
                onStopListening={speech.stopListening}
                onSetDictationLang={speech.setDictationLang}
                onSpeak={speech.speak}
                onStopSpeaking={speech.stopSpeaking}
                onUpdateSettings={updateSettings}
                memoryContext={activeMemoryContext}
              />
            )}
            {activeView === 'creative' && (
              <CreativeStudio
                languageMode={languageMode}
                settings={settings}
                history={creativeHistory}
                onAddHistory={handleAddCreativeHistory}
                onDeleteHistory={handleDeleteCreativeHistory}
              />
            )}
            {activeView === 'coding' && (
              <CodingStudio languageMode={languageMode} settings={settings} />
            )}
            {activeView === 'documents' && (
              <DocumentStudio languageMode={languageMode} settings={settings} />
            )}
            {activeView === 'tools' && (
              <SmartToolsStudio languageMode={languageMode} settings={settings} />
            )}
            {activeView === 'memory' && (
              <MemoryPanel
                languageMode={languageMode}
                settings={settings}
                memories={memories}
                onUpdateSettings={updateSettings}
                onAddMemory={handleAddMemory}
                onToggleMemory={handleToggleMemory}
                onDeleteMemory={handleDeleteMemory}
              />
            )}
            {activeView === 'settings' && (
              <SettingsPanel
                languageMode={languageMode}
                settings={settings}
                conversations={conversations}
                creativeHistoryCount={creativeHistory.length}
                healthInfo={healthInfo}
                micPermission={speech.micPermission}
                isInstallable={isInstallable}
                isInstalled={isInstalled}
                onInstallApp={() => void install()}
                onChangeLanguage={setLanguageMode}
                onUpdateSettings={updateSettings}
                onClearAllChats={handleClearAllChats}
                onClearCreativeHistory={handleClearCreativeHistory}
              />
            )}
          </main>
        )}
      </div>

      {/* Undo Delete Toast */}
      {undoState && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#11172B] px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 shadow-xl"
        >
          <span>{copy.deletedToast}</span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-cyan-500 px-3 text-xs font-medium text-white cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.undoLabel}</span>
          </button>
        </div>
      )}
    </div>
  );
}
