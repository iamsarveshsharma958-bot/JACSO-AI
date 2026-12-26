export type Role = 'user' | 'assistant';
export type LanguageMode = 'auto' | 'en' | 'hi';

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  model?: string;
}

export const STORAGE_KEY_CONVERSATIONS = 'jacso_ai_conversations_v1';
export const STORAGE_KEY_LANGUAGE = 'jacso_ai_language_v1';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function deriveConversationTitle(firstPrompt: string, fallback = 'New chat'): string {
  const cleaned = firstPrompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  const maxLen = 44;
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

export function createConversation(
  initialTitle = 'New chat',
  now = Date.now(),
  model?: string
): Conversation {
  return {
    id: createId('conv'),
    title: initialTitle,
    messages: [],
    createdAt: now,
    updatedAt: now,
    pinned: false,
    model,
  };
}

export function sortConversations(conversations: Conversation[]): Conversation[] {
  return [...conversations].sort((a, b) => {
    const aPin = a.pinned ? 1 : 0;
    const bPin = b.pinned ? 1 : 0;
    if (aPin !== bPin) return bPin - aPin;
    return b.updatedAt - a.updatedAt;
  });
}

export function appendMessageToConversation(
  conversations: Conversation[],
  conversationId: string,
  message: ChatMessage,
  now = Date.now()
): Conversation[] {
  const updated = conversations.map((conv) => {
    if (conv.id !== conversationId) return conv;
    const isFirstUserMessage =
      message.role === 'user' && !conv.messages.some((m) => m.role === 'user');
    return {
      ...conv,
      title: isFirstUserMessage ? deriveConversationTitle(message.content, conv.title) : conv.title,
      messages: [...conv.messages, message],
      updatedAt: now,
    };
  });
  return sortConversations(updated);
}

export function updateMessageInConversation(
  conversations: Conversation[],
  conversationId: string,
  messageId: string,
  patch: Partial<Pick<ChatMessage, 'content' | 'error'>>
): Conversation[] {
  return conversations.map((conv) => {
    if (conv.id !== conversationId) return conv;
    return {
      ...conv,
      messages: conv.messages.map((msg) =>
        msg.id === messageId ? { ...msg, ...patch } : msg
      ),
    };
  });
}

export function renameConversation(
  conversations: Conversation[],
  conversationId: string,
  newTitle: string,
  now = Date.now()
): Conversation[] {
  const cleaned = newTitle.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!cleaned) return conversations;
  return sortConversations(
    conversations.map((conv) =>
      conv.id === conversationId ? { ...conv, title: cleaned, updatedAt: now } : conv
    )
  );
}

export function togglePinConversation(
  conversations: Conversation[],
  conversationId: string
): Conversation[] {
  return sortConversations(
    conversations.map((conv) =>
      conv.id === conversationId ? { ...conv, pinned: !conv.pinned } : conv
    )
  );
}

export function filterConversations(
  conversations: Conversation[],
  query: string
): Conversation[] {
  const q = query.trim().toLowerCase();
  if (!q) return sortConversations(conversations);
  return sortConversations(
    conversations.filter(
      (conv) =>
        conv.title.toLowerCase().includes(q) ||
        conv.messages.some((m) => m.content.toLowerCase().includes(q))
    )
  );
}

export interface RegeneratePrepResult {
  historyForApi: Array<{ role: Role; content: string }>;
  updatedConversations: Conversation[];
  targetAssistantId: string;
}

export function prepareRegenerate(
  conversations: Conversation[],
  conversationId: string,
  assistantMessageId: string,
  now = Date.now()
): RegeneratePrepResult | null {
  const targetConv = conversations.find((c) => c.id === conversationId);
  if (!targetConv) return null;

  const idx = targetConv.messages.findIndex(
    (m) => m.id === assistantMessageId && m.role === 'assistant'
  );
  if (idx <= 0) return null;

  const precedingMessages = targetConv.messages.slice(0, idx);
  const lastBeforeAssistant = precedingMessages[precedingMessages.length - 1];
  if (!lastBeforeAssistant || lastBeforeAssistant.role !== 'user') {
    return null;
  }

  const historyForApi = precedingMessages
    .filter((m) => m.content.trim().length > 0 && !m.error)
    .map((m) => ({ role: m.role, content: m.content }));

  if (historyForApi.length === 0 || historyForApi[historyForApi.length - 1].role !== 'user') {
    return null;
  }

  const resetAssistant: ChatMessage = {
    ...targetConv.messages[idx],
    content: '',
    error: undefined,
    createdAt: now,
  };

  const nextMessages = [...precedingMessages, resetAssistant];
  const updatedConversations = sortConversations(
    conversations.map((conv) =>
      conv.id === conversationId ? { ...conv, messages: nextMessages, updatedAt: now } : conv
    )
  );

  return {
    historyForApi,
    updatedConversations,
    targetAssistantId: resetAssistant.id,
  };
}

/**
 * Replaces a user message's content, truncates downstream turns, appends a fresh
 * assistant placeholder, and returns the API history ending with the edited message.
 */
export function prepareEditMessage(
  conversations: Conversation[],
  conversationId: string,
  userMessageId: string,
  editedContent: string,
  now = Date.now()
): RegeneratePrepResult | null {
  const cleaned = editedContent.trim();
  if (!cleaned) return null;

  const targetConv = conversations.find((c) => c.id === conversationId);
  if (!targetConv) return null;

  const idx = targetConv.messages.findIndex(
    (m) => m.id === userMessageId && m.role === 'user'
  );
  if (idx < 0) return null;

  const before = targetConv.messages.slice(0, idx);
  const updatedUserMsg: ChatMessage = {
    ...targetConv.messages[idx],
    content: cleaned,
    createdAt: now,
  };
  const nextAssistant: ChatMessage = {
    id: createId('msg_a'),
    role: 'assistant',
    content: '',
    createdAt: now + 1,
  };

  const historyForApi = [
    ...before
      .filter((m) => m.content.trim().length > 0 && !m.error)
      .map((m) => ({ role: m.role, content: m.content })),
    { role: 'user' as const, content: cleaned },
  ];

  const nextMessages = [...before, updatedUserMsg, nextAssistant];
  const updatedConversations = sortConversations(
    conversations.map((conv) =>
      conv.id === conversationId
        ? {
            ...conv,
            title: idx === 0 ? deriveConversationTitle(cleaned, conv.title) : conv.title,
            messages: nextMessages,
            updatedAt: now,
          }
        : conv
    )
  );

  return {
    historyForApi,
    updatedConversations,
    targetAssistantId: nextAssistant.id,
  };
}

export function deleteConversationById(
  conversations: Conversation[],
  conversationId: string,
  activeConversationId: string | null
): { conversations: Conversation[]; nextActiveId: string | null } {
  const remaining = conversations.filter((c) => c.id !== conversationId);
  if (activeConversationId !== conversationId) {
    return { conversations: remaining, nextActiveId: activeConversationId };
  }
  return {
    conversations: remaining,
    nextActiveId: remaining.length > 0 ? remaining[0].id : null,
  };
}

export function parseStoredConversations(raw: string | null): Conversation[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter((item): item is Conversation => {
      if (!item || typeof item !== 'object') return false;
      const c = item as Partial<Conversation>;
      return (
        typeof c.id === 'string' &&
        typeof c.title === 'string' &&
        Array.isArray(c.messages) &&
        typeof c.createdAt === 'number' &&
        typeof c.updatedAt === 'number'
      );
    });
    return sortConversations(valid);
  } catch {
    return [];
  }
}

export type DateBucket = 'today' | 'yesterday' | 'week' | 'earlier';

export function getDateBucket(timestamp: number, now = Date.now()): DateBucket {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const yesterdayMs = todayMs - 86_400_000;
  const weekMs = todayMs - 7 * 86_400_000;

  if (timestamp >= todayMs) return 'today';
  if (timestamp >= yesterdayMs) return 'yesterday';
  if (timestamp >= weekMs) return 'week';
  return 'earlier';
}
