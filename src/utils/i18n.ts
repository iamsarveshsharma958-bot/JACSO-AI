import type { DateBucket, LanguageMode } from './chatStore';
import type { AppView } from './settingsStore';

export interface StarterPrompt {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
}

export interface UiCopy {
  brandName: string;
  versionLabel: string;
  newChat: string;
  searchPlaceholder: string;
  historyHeading: string;
  pinnedHeading: string;
  emptyHistory: string;
  noSearchResults: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  inputPlaceholder: string;
  sendLabel: string;
  stopLabel: string;
  copyLabel: string;
  copiedLabel: string;
  regenerateLabel: string;
  editLabel: string;
  saveLabel: string;
  cancelLabel: string;
  retryLabel: string;
  deleteChatLabel: string;
  renameChatLabel: string;
  pinChatLabel: string;
  unpinChatLabel: string;
  speakLabel: string;
  stopSpeakingLabel: string;
  voiceInputLabel: string;
  stopVoiceInputLabel: string;
  listeningLabel: string;
  dictationLangLabel: string;
  autoSpeakLabel: string;
  undoLabel: string;
  deletedToast: string;
  thinkingLabel: string;
  openMenuLabel: string;
  closeMenuLabel: string;
  toggleSidebarLabel: string;
  languageLabel: string;
  languageOptions: Record<LanguageMode, string>;
  dateBuckets: Record<DateBucket, string>;
  navLabels: Record<AppView, string>;
  disclaimer: string;
  starterPrompts: StarterPrompt[];
}

export const UI_COPY: Record<'en' | 'hi', UiCopy> = {
  en: {
    brandName: 'JACSO AI',
    versionLabel: '2.0',
    newChat: 'New chat',
    searchPlaceholder: 'Search chats…',
    historyHeading: 'Conversations',
    pinnedHeading: 'Pinned',
    emptyHistory: 'Your previous chats will appear here.',
    noSearchResults: 'No matching conversations found.',
    welcomeTitle: 'How can JACSO AI help today?',
    welcomeSubtitle:
      'Chat, speak, code, analyze PDFs, and run smart tools in English or Hindi.',
    inputPlaceholder: 'Message JACSO AI...',
    sendLabel: 'Send message',
    stopLabel: 'Stop generating',
    copyLabel: 'Copy',
    copiedLabel: 'Copied',
    regenerateLabel: 'Regenerate',
    editLabel: 'Edit',
    saveLabel: 'Save & Send',
    cancelLabel: 'Cancel',
    retryLabel: 'Retry',
    deleteChatLabel: 'Delete',
    renameChatLabel: 'Rename',
    pinChatLabel: 'Pin',
    unpinChatLabel: 'Unpin',
    speakLabel: 'Listen',
    stopSpeakingLabel: 'Stop audio',
    voiceInputLabel: 'Voice dictation',
    stopVoiceInputLabel: 'Stop dictation',
    listeningLabel: 'Listening',
    dictationLangLabel: 'Switch dictation language',
    autoSpeakLabel: 'Auto-read aloud',
    undoLabel: 'Undo',
    deletedToast: 'Conversation deleted',
    thinkingLabel: 'JACSO AI is thinking',
    openMenuLabel: 'Open menu',
    closeMenuLabel: 'Close menu',
    toggleSidebarLabel: 'Toggle sidebar',
    languageLabel: 'Language',
    languageOptions: {
      auto: 'Auto',
      en: 'English',
      hi: 'हिन्दी',
    },
    dateBuckets: {
      today: 'Today',
      yesterday: 'Yesterday',
      week: 'Previous 7 days',
      earlier: 'Earlier',
    },
    navLabels: {
      chat: 'Chat',
      voice: 'Voice Mode',
      creative: 'Creative Studio',
      coding: 'Coding Studio',
      documents: 'Documents',
      tools: 'Smart Tools',
      memory: 'Memory',
      settings: 'Settings',
    },
    disclaimer: 'JACSO AI can make mistakes. Verify important information.',
    starterPrompts: [
      {
        id: 'explain',
        title: 'Explain quantum computing',
        subtitle: 'Clear breakdown with an everyday analogy',
        prompt: 'Explain quantum computing simply using an everyday analogy and a quick comparison table vs classical computers.',
      },
      {
        id: 'hindi-email',
        title: 'हिन्दी में ईमेल लिखें',
        subtitle: 'प्रोफेशनल मीटिंग अनुरोध तैयार करें',
        prompt: 'टीम के साथ प्रोजेक्ट अपडेट मीटिंग रखने के लिए एक विनम्र और प्रोफेशनल ईमेल हिन्दी में लिखें।',
      },
      {
        id: 'code',
        title: 'Debug a React hook',
        subtitle: 'Fix stale closure issues cleanly',
        prompt: 'Why do stale closures happen in React useEffect and how do I fix them cleanly with TypeScript examples?',
      },
      {
        id: 'plan',
        title: '7-day productivity plan',
        subtitle: 'Structured daily routine table for focus',
        prompt: 'Create a practical 7-day focus and productivity plan as a Markdown table for learning a new skill while working full-time.',
      },
    ],
  },
  hi: {
    brandName: 'JACSO AI',
    versionLabel: '2.0',
    newChat: 'नई चैट',
    searchPlaceholder: 'चैट खोजें…',
    historyHeading: 'चैट इतिहास',
    pinnedHeading: 'पिन की गई',
    emptyHistory: 'आपकी पिछली बातचीत यहाँ दिखाई देगी।',
    noSearchResults: 'कोई मिलती-जुलती चैट नहीं मिली।',
    welcomeTitle: 'आज JACSO AI आपकी क्या मदद कर सकता है?',
    welcomeSubtitle:
      'हिन्दी या अंग्रेज़ी में चैट करें, बोलें, कोड लिखें, PDF समझें और स्मार्ट टूल्स उपयोग करें।',
    inputPlaceholder: 'JACSO AI से पूछें...',
    sendLabel: 'संदेश भेजें',
    stopLabel: 'रोकें',
    copyLabel: 'कॉपी करें',
    copiedLabel: 'कॉपी हो गया',
    regenerateLabel: 'दोबारा बनाएँ',
    editLabel: 'संपादित करें',
    saveLabel: 'सहेजें और भेजें',
    cancelLabel: 'रद्द करें',
    retryLabel: 'पुनः प्रयास करें',
    deleteChatLabel: 'हटाएँ',
    renameChatLabel: 'नाम बदलें',
    pinChatLabel: 'पिन करें',
    unpinChatLabel: 'अनपिन करें',
    speakLabel: 'सुनें',
    stopSpeakingLabel: 'ऑडियो रोकें',
    voiceInputLabel: 'बोलकर लिखें',
    stopVoiceInputLabel: 'रिकॉर्डिंग रोकें',
    listeningLabel: 'सुन रहा है',
    dictationLangLabel: 'बोलने की भाषा बदलें',
    autoSpeakLabel: 'जवाब अपने आप सुनें',
    undoLabel: 'वापस लाएँ',
    deletedToast: 'चैट हटाई गई',
    thinkingLabel: 'JACSO AI सोच रहा है',
    openMenuLabel: 'मेनू खोलें',
    closeMenuLabel: 'मेनू बंद करें',
    toggleSidebarLabel: 'साइडबार बदलें',
    languageLabel: 'भाषा',
    languageOptions: {
      auto: 'ऑटो',
      en: 'English',
      hi: 'हिन्दी',
    },
    dateBuckets: {
      today: 'आज',
      yesterday: 'कल',
      week: 'पिछले 7 दिन',
      earlier: 'पहले',
    },
    navLabels: {
      chat: 'चैट',
      voice: 'वॉइस मोड',
      creative: 'क्रिएटिव स्टूडियो',
      coding: 'कोडिंग स्टूडियो',
      documents: 'दस्तावेज़',
      tools: 'स्मार्ट टूल्स',
      memory: 'मेमोरी',
      settings: 'सेटिंग्स',
    },
    disclaimer: 'JACSO AI से त्रुटियाँ हो सकती हैं। महत्वपूर्ण जानकारी की जाँच अवश्य करें।',
    starterPrompts: [
      {
        id: 'hi-explain',
        title: 'आर्टिफिशियल इंटेलिजेंस समझें',
        subtitle: 'आसान उदाहरणों के साथ सरल व्याख्या',
        prompt: 'आर्टिफिशियल इंटेलिजेंस (AI) क्या है और यह रोज़मर्रा के कामों में कैसे मदद करता है? सरल हिन्दी में समझाएँ।',
      },
      {
        id: 'hi-email',
        title: 'प्रोफेशनल ईमेल लिखें',
        subtitle: 'मीटिंग के लिए विनम्र संदेश',
        prompt: 'क्लाइंट के साथ नई वेबसाइट प्रोजेक्ट पर चर्चा के लिए एक प्रोफेशनल ईमेल हिन्दी में लिखें।',
      },
      {
        id: 'hi-code',
        title: 'JavaScript और TypeScript अंतर',
        subtitle: 'कोड उदाहरण व तुलना तालिका',
        prompt: 'JavaScript और TypeScript में मुख्य अंतर तालिका और छोटे कोड उदाहरण के साथ समझाएँ।',
      },
      {
        id: 'hi-travel',
        title: '3 दिन की जयपुर यात्रा योजना',
        subtitle: 'दर्शनीय स्थल और खान-पान सुझाव',
        prompt: 'जयपुर घूमने के लिए 3 दिन का एक बेहतरीन यात्रा कार्यक्रम बनाएँ जिसमें प्रमुख स्थान और स्थानीय भोजन शामिल हों।',
      },
    ],
  },
};

export function resolveUiLocale(mode: LanguageMode): 'en' | 'hi' {
  return mode === 'hi' ? 'hi' : 'en';
}
