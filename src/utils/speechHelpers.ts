import type { LanguageMode } from './chatStore';

export type DictationLang = 'en-IN' | 'hi-IN';

export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI: string;
  localService?: boolean;
  default?: boolean;
}

const DEVANAGARI_RE = /[\u0900-\u097F]/;

/**
 * Strips Markdown formatting so text-to-speech reads natural prose instead of
 * punctuation symbols or raw code blocks.
 */
export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\|/g, ', ')
    .replace(/[-]{3,}/g, ' ')
    .replace(/[*_~>#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Picks the appropriate BCP-47 speech locale for TTS output based on script
 * content (Devanagari triggers Hindi) and the user's language mode.
 */
export function detectSpeechLocale(text: string, languageMode: LanguageMode): 'hi-IN' | 'en-IN' {
  if (DEVANAGARI_RE.test(text) || languageMode === 'hi') {
    return 'hi-IN';
  }
  return 'en-IN';
}

/**
 * Resolves the default STT recognition language from the app's language mode
 * and optional user override.
 */
export function resolveDictationLang(
  languageMode: LanguageMode,
  override?: DictationLang | null
): DictationLang {
  if (override === 'hi-IN' || override === 'en-IN') {
    return override;
  }
  return languageMode === 'hi' ? 'hi-IN' : 'en-IN';
}

/**
 * Splits long text into natural sentence-bounded chunks so Android Chrome and
 * WebView SpeechSynthesis do not silently cut off long AI replies.
 */
export function chunkTextForSpeech(text: string, maxLength = 220): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLength) return [cleaned];

  // Split on English sentence endings (. ! ?) and Hindi danda (। ॥)
  const rawSentences = cleaned.match(/[^.!?।॥]+[.!?।॥]+|[^.!?।॥]+$/g) ?? [cleaned];
  const chunks: string[] = [];
  let current = '';

  const flushCurrent = () => {
    const trimmed = current.trim();
    if (trimmed) chunks.push(trimmed);
    current = '';
  };

  for (const raw of rawSentences) {
    const sentence = raw.trim();
    if (!sentence) continue;

    if (sentence.length > maxLength) {
      flushCurrent();
      const words = sentence.split(/\s+/);
      let part = '';
      for (const word of words) {
        if (!part) {
          part = word;
        } else if (part.length + 1 + word.length <= maxLength) {
          part += ` ${word}`;
        } else {
          chunks.push(part);
          part = word;
        }
      }
      if (part) chunks.push(part);
      continue;
    }

    if (!current) {
      current = sentence;
    } else if (current.length + 1 + sentence.length <= maxLength) {
      current += ` ${sentence}`;
    } else {
      flushCurrent();
      current = sentence;
    }
  }

  flushCurrent();
  return chunks;
}

/**
 * Selects the best available SpeechSynthesis voice for the target locale,
 * honoring a user's explicit voiceURI preference if still available.
 */
export function pickPreferredVoice<T extends VoiceLike>(
  voices: T[],
  targetLocale: 'hi-IN' | 'en-IN',
  preferredVoiceURI?: string
): T | undefined {
  if (voices.length === 0) return undefined;

  if (preferredVoiceURI) {
    const exactPref = voices.find((v) => v.voiceURI === preferredVoiceURI);
    if (exactPref) return exactPref;
  }

  const lowerTarget = targetLocale.toLowerCase();
  const prefix = lowerTarget.slice(0, 2);

  // Prefer exact locale match (hi-IN or en-IN)
  const exact = voices.find((v) => v.lang.toLowerCase() === lowerTarget);
  if (exact) return exact;

  // For English, fall back nicely to en-US or en-GB before any generic en-* voice
  if (prefix === 'en') {
    const us = voices.find((v) => v.lang.toLowerCase() === 'en-us');
    if (us) return us;
    const gb = voices.find((v) => v.lang.toLowerCase() === 'en-gb');
    if (gb) return gb;
  }

  // Otherwise match language prefix (e.g., hi or en)
  return voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
}

/**
 * Maps Web Speech API recognition error codes into clear, actionable messages.
 */
export function mapSpeechRecognitionError(
  errorCode: string,
  lang: DictationLang
): string {
  const isHindi = lang === 'hi-IN';
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return isHindi
        ? 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र सेटिंग्स में माइक्रोफ़ोन की अनुमति दें।'
        : 'Microphone permission denied. Please allow mic access in your browser or app settings.';
    case 'no-speech':
      return isHindi
        ? 'कोई आवाज़ सुनाई नहीं दी। कृपया माइक दबाकर साफ़ बोलें।'
        : 'No speech detected. Tap the microphone and try speaking clearly.';
    case 'audio-capture':
      return isHindi
        ? 'कोई माइक्रोफ़ोन नहीं मिला। कृपया अपने डिवाइस का माइक्रोफ़ोन जाँचें।'
        : 'No microphone was found. Check that your microphone is connected and not in use.';
    case 'network':
      return isHindi
        ? 'वॉइस रिकग्निशन के लिए इंटरनेट कनेक्शन आवश्यक है।'
        : 'A network connection is required for speech recognition. Check your internet and retry.';
    case 'language-not-supported':
      return isHindi
        ? 'इस ब्राउज़र में हिन्दी वॉइस पैक उपलब्ध नहीं है। Android में Google Speech Services जाँचें।'
        : 'The selected dictation language is not supported by this browser.';
    default:
      return isHindi
        ? `वॉइस इनपुट त्रुटि (${errorCode})। कृपया पुनः प्रयास करें।`
        : `Voice input error (${errorCode}). Please try again.`;
  }
}

/**
 * Appends a dictated transcript to existing composer text cleanly without double spaces.
 */
export function appendDictatedText(existing: string, dictated: string): string {
  const cleanDictated = dictated.trim();
  if (!cleanDictated) return existing;
  const trimmedExisting = existing.trimEnd();
  if (!trimmedExisting) return cleanDictated;
  return `${trimmedExisting} ${cleanDictated}`;
}
