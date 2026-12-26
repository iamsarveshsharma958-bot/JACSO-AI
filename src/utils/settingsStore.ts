import { createId } from './chatStore';

export type ThemeMode = 'dark' | 'light';
export type ResponseStyle = 'concise' | 'balanced' | 'detailed';
export type AppView =
  | 'chat'
  | 'voice'
  | 'creative'
  | 'coding'
  | 'documents'
  | 'tools'
  | 'memory'
  | 'settings';

export interface UserSettings {
  theme: ThemeMode;
  userName: string;
  userBio: string;
  customInstructions: string;
  model: string;
  responseStyle: ResponseStyle;
  voiceEnabled: boolean;
  voiceAutoSpeak: boolean;
  voiceRate: number;
  memoryEnabled: boolean;
}

export interface MemoryItem {
  id: string;
  content: string;
  category: 'preference' | 'goal' | 'fact' | 'style';
  enabled: boolean;
  createdAt: number;
}

export interface CreativeHistoryItem {
  id: string;
  prompt: string;
  preset: string;
  aspectRatio: string;
  imageUrl: string;
  mimeType: string;
  model: string;
  createdAt: number;
}

export const STORAGE_KEY_SETTINGS = 'jacso_ai_settings_v2';
export const STORAGE_KEY_MEMORY = 'jacso_ai_memory_v2';
export const STORAGE_KEY_CREATIVE_HISTORY = 'jacso_ai_creative_v2';

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  userName: '',
  userBio: '',
  customInstructions: '',
  model: 'gemini-4-hydrogen',
  responseStyle: 'balanced',
  voiceEnabled: true,
  voiceAutoSpeak: false,
  voiceRate: 1,
  memoryEnabled: true,
};

export function parseStoredSettings(raw: string | null): UserSettings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    const rate =
      typeof parsed.voiceRate === 'number' && Number.isFinite(parsed.voiceRate)
        ? Math.min(1.6, Math.max(0.6, parsed.voiceRate))
        : DEFAULT_SETTINGS.voiceRate;

    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      userName: typeof parsed.userName === 'string' ? parsed.userName.slice(0, 60) : '',
      userBio: typeof parsed.userBio === 'string' ? parsed.userBio.slice(0, 240) : '',
      customInstructions:
        typeof parsed.customInstructions === 'string'
          ? parsed.customInstructions.slice(0, 1200)
          : '',
      model:
        typeof parsed.model === 'string' && parsed.model.trim().length > 0
          ? parsed.model.trim()
          : DEFAULT_SETTINGS.model,
      responseStyle:
        parsed.responseStyle === 'concise' || parsed.responseStyle === 'detailed'
          ? parsed.responseStyle
          : 'balanced',
      voiceEnabled: typeof parsed.voiceEnabled === 'boolean' ? parsed.voiceEnabled : true,
      voiceAutoSpeak: typeof parsed.voiceAutoSpeak === 'boolean' ? parsed.voiceAutoSpeak : false,
      voiceRate: rate,
      memoryEnabled: typeof parsed.memoryEnabled === 'boolean' ? parsed.memoryEnabled : true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function parseStoredMemories(raw: string | null): MemoryItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is MemoryItem => {
      if (!item || typeof item !== 'object') return false;
      const m = item as Partial<MemoryItem>;
      return (
        typeof m.id === 'string' &&
        typeof m.content === 'string' &&
        typeof m.enabled === 'boolean' &&
        typeof m.createdAt === 'number' &&
        ['preference', 'goal', 'fact', 'style'].includes(String(m.category))
      );
    });
  } catch {
    return [];
  }
}

export function addMemoryItem(
  items: MemoryItem[],
  content: string,
  category: MemoryItem['category'] = 'preference',
  now = Date.now()
): MemoryItem[] {
  const cleaned = content.replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!cleaned) return items;
  return [
    {
      id: createId('mem'),
      content: cleaned,
      category,
      enabled: true,
      createdAt: now,
    },
    ...items,
  ];
}

export function toggleMemoryItem(items: MemoryItem[], id: string): MemoryItem[] {
  return items.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item));
}

export function deleteMemoryItem(items: MemoryItem[], id: string): MemoryItem[] {
  return items.filter((item) => item.id !== id);
}

export function buildActiveMemoryContext(
  items: MemoryItem[],
  memoryEnabled: boolean
): string[] {
  if (!memoryEnabled) return [];
  return items.filter((m) => m.enabled && m.content.trim().length > 0).map((m) => m.content);
}

export function parseCreativeHistory(raw: string | null): CreativeHistoryItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CreativeHistoryItem => {
      if (!item || typeof item !== 'object') return false;
      const c = item as Partial<CreativeHistoryItem>;
      return (
        typeof c.id === 'string' &&
        typeof c.prompt === 'string' &&
        typeof c.imageUrl === 'string' &&
        /^data:image\/(png|jpeg|webp);base64,/.test(c.imageUrl) &&
        typeof c.createdAt === 'number'
      );
    });
  } catch {
    return [];
  }
}
