import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageMode } from '../utils/chatStore';
import {
  chunkTextForSpeech,
  detectSpeechLocale,
  mapSpeechRecognitionError,
  pickPreferredVoice,
  resolveDictationLang,
  stripMarkdownForSpeech,
  type DictationLang,
} from '../utils/speechHelpers';

export { stripMarkdownForSpeech, type DictationLang };

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type MicPermissionState = 'unknown' | 'granted' | 'denied' | 'unsupported';

export function useSpeech(languageMode: LanguageMode, voiceRate: number) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [dictationLangOverride, setDictationLangOverride] = useState<DictationLang | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [micPermission, setMicPermission] = useState<MicPermissionState>(() =>
    getSpeechRecognitionCtor() ? 'unknown' : 'unsupported'
  );

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const speakSessionIdRef = useRef(0);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  const recognitionSupported = Boolean(getSpeechRecognitionCtor());
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const dictationLang = resolveDictationLang(languageMode, dictationLangOverride);

  // Keep dictation language synced whenever user explicitly switches app language
  useEffect(() => {
    if (languageMode === 'hi') {
      setDictationLangOverride('hi-IN');
    } else if (languageMode === 'en') {
      setDictationLangOverride('en-IN');
    }
  }, [languageMode]);

  // Load TTS voices reliably (handles async loading on Chrome/Android WebView)
  useEffect(() => {
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;

    const syncVoices = () => {
      try {
        const list = synth.getVoices();
        voicesRef.current = list;
        setAvailableVoices(list);
      } catch {
        // Ignore browser voice query failures
      }
    };

    syncVoices();
    synth.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, [ttsSupported]);

  // Monitor microphone permission status when supported
  useEffect(() => {
    if (!recognitionSupported) return;
    const nav = navigator as Navigator & {
      permissions?: {
        query?: (desc: { name: PermissionName }) => Promise<{
          state: PermissionState;
          onchange: (() => void) | null;
        }>;
      };
    };
    nav.permissions
      ?.query?.({ name: 'microphone' as PermissionName })
      .then((status) => {
        if (status.state === 'granted' || status.state === 'denied') {
          setMicPermission(status.state);
        }
        status.onchange = () => {
          if (status.state === 'granted' || status.state === 'denied') {
            setMicPermission(status.state);
          } else {
            setMicPermission('unknown');
          }
        };
      })
      .catch(() => {
        // Permissions API may not support microphone query on all Android builds
      });
  }, [recognitionSupported]);

  const clearSpeechError = useCallback(() => {
    setSpeechError(null);
  }, []);

  const toggleDictationLang = useCallback(() => {
    setDictationLangOverride((prev) => {
      const current = resolveDictationLang(languageMode, prev);
      return current === 'hi-IN' ? 'en-IN' : 'hi-IN';
    });
  }, [languageMode]);

  const setDictationLang = useCallback((lang: DictationLang) => {
    setDictationLangOverride(lang);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      const instance = recognitionRef.current;
      recognitionRef.current = null;
      try {
        instance.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const stopSpeaking = useCallback(() => {
    speakSessionIdRef.current += 1;
    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
    setIsSpeaking(false);
    setSpeakingId(null);
  }, [ttsSupported]);

  const startListening = useCallback(
    (onFinalTranscript: (text: string) => void, langOverride?: DictationLang) => {
      setSpeechError(null);
      const Ctor = getSpeechRecognitionCtor();
      const targetLang = langOverride ?? dictationLang;

      if (!Ctor) {
        setMicPermission('unsupported');
        setSpeechError(
          targetLang === 'hi-IN'
            ? 'इस ब्राउज़र में वॉइस डिक्टेशन उपलब्ध नहीं है। कृपया Android या डेस्कटॉप पर Chrome/Edge उपयोग करें।'
            : 'Voice dictation is not supported in this browser. Try Chrome or Edge on Android or desktop.'
        );
        return;
      }

      stopSpeaking();
      stopListening();

      try {
        const recognition = new Ctor();
        recognition.lang = targetLang;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event) => {
          let interim = '';
          let finalText = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            const chunk = result[0]?.transcript ?? '';
            if (result.isFinal) {
              finalText += chunk;
            } else {
              interim += chunk;
            }
          }
          setInterimTranscript(interim);
          const trimmedFinal = finalText.trim();
          if (trimmedFinal.length > 0) {
            setMicPermission('granted');
            setInterimTranscript('');
            onFinalTranscript(trimmedFinal);
          }
        };

        recognition.onerror = (event) => {
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setMicPermission('denied');
          }
          if (event.error !== 'aborted') {
            setSpeechError(mapSpeechRecognitionError(event.error, targetLang));
          }
          setIsListening(false);
          setInterimTranscript('');
          recognitionRef.current = null;
        };

        recognition.onend = () => {
          setIsListening(false);
          setInterimTranscript('');
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        setIsListening(true);
        recognition.start();
      } catch {
        setIsListening(false);
        recognitionRef.current = null;
        setSpeechError(
          targetLang === 'hi-IN'
            ? 'माइक्रोफ़ोन शुरू नहीं हो सका। कृपया अनुमति जाँचकर पुनः प्रयास करें।'
            : 'Could not start the microphone. Check permissions and try again.'
        );
      }
    },
    [dictationLang, stopListening, stopSpeaking]
  );

  const speak = useCallback(
    (text: string, id?: string, onEnd?: () => void) => {
      if (!ttsSupported) {
        setSpeechError(
          languageMode === 'hi'
            ? 'इस ब्राउज़र में टेक्स्ट-टू-स्पीच समर्थित नहीं है।'
            : 'Text-to-speech is not supported in this browser.'
        );
        return;
      }

      const cleaned = stripMarkdownForSpeech(text);
      if (!cleaned) return;

      const chunks = chunkTextForSpeech(cleaned, 220);
      if (chunks.length === 0) return;

      const sessionId = speakSessionIdRef.current + 1;
      speakSessionIdRef.current = sessionId;

      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel failures
      }
      setSpeechError(null);

      const targetLocale = detectSpeechLocale(cleaned, languageMode);
      const voices =
        voicesRef.current.length > 0 ? voicesRef.current : window.speechSynthesis.getVoices();
      const matchedVoice = pickPreferredVoice(voices, targetLocale);
      const clampedRate = Math.min(1.6, Math.max(0.6, voiceRate));

      setIsSpeaking(true);
      setSpeakingId(id ?? 'voice');

      const speakChunkAt = (index: number) => {
        if (speakSessionIdRef.current !== sessionId) return;
        if (index >= chunks.length) {
          setIsSpeaking(false);
          setSpeakingId(null);
          onEnd?.();
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.lang = targetLocale;
        utterance.rate = clampedRate;
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }

        utterance.onend = () => {
          if (speakSessionIdRef.current !== sessionId) return;
          speakChunkAt(index + 1);
        };

        utterance.onerror = () => {
          if (speakSessionIdRef.current !== sessionId) return;
          setIsSpeaking(false);
          setSpeakingId(null);
        };

        try {
          window.speechSynthesis.speak(utterance);
        } catch {
          setIsSpeaking(false);
          setSpeakingId(null);
        }
      };

      speakChunkAt(0);
    },
    [languageMode, ttsSupported, voiceRate]
  );

  useEffect(() => {
    return () => {
      speakSessionIdRef.current += 1;
      recognitionRef.current?.abort();
      if (ttsSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [ttsSupported]);

  return {
    recognitionSupported,
    ttsSupported,
    micPermission,
    isListening,
    isSpeaking,
    speakingId,
    dictationLang,
    availableVoices,
    interimTranscript,
    speechError,
    setSpeechError,
    clearSpeechError,
    setDictationLang,
    toggleDictationLang,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
