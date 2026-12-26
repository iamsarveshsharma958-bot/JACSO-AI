export interface SmartTool {
  id: string;
  name: string;
  nameHi: string;
  description: string;
  descriptionHi: string;
  placeholder: string;
  placeholderHi: string;
  systemInstruction: string;
  category: 'writing' | 'learning' | 'business' | 'creative';
}

export const SMART_TOOLS: SmartTool[] = [
  {
    id: 'writer',
    name: 'AI Writer',
    nameHi: 'AI लेखक',
    description: 'Draft articles, essays, captions, and polished copy.',
    descriptionHi: 'लेख, निबंध, कैप्शन और स्पष्ट सामग्री लिखें।',
    placeholder: 'What would you like to write about? Include audience and tone...',
    placeholderHi: 'आप किस विषय पर लिखना चाहते हैं?',
    systemInstruction:
      'You are an expert editor and writer. Produce engaging, well-structured, natural-sounding copy tailored to the requested tone and audience.',
    category: 'writing',
  },
  {
    id: 'translator',
    name: 'AI Translator',
    nameHi: 'AI अनुवादक',
    description: 'Natural Hindi, English, Hinglish, and multilingual translation.',
    descriptionHi: 'हिन्दी, अंग्रेज़ी और अन्य भाषाओं में सटीक अनुवाद।',
    placeholder: 'Paste text and specify target language (e.g., Translate to Hindi)...',
    placeholderHi: 'टेक्स्ट पेस्ट करें और भाषा लिखें...',
    systemInstruction:
      'You are a skilled multilingual translator. Preserve nuance, context, and formality. Provide natural phrasing rather than awkward literal translation.',
    category: 'writing',
  },
  {
    id: 'tutor',
    name: 'AI Tutor',
    nameHi: 'AI शिक्षक',
    description: 'Step-by-step lessons, analogies, and quick quizzes.',
    descriptionHi: 'आसान भाषा में पढ़ाई, उदाहरण और अभ्यास प्रश्न।',
    placeholder: 'Which topic do you want to learn? Mention your level...',
    placeholderHi: 'आप कौन सा विषय समझना चाहते हैं?',
    systemInstruction:
      'You are a patient, encouraging tutor. Explain concepts step by step with simple analogies, a real-world example, and 2 quick check-your-understanding questions at the end.',
    category: 'learning',
  },
  {
    id: 'math',
    name: 'AI Math Helper',
    nameHi: 'AI गणित सहायक',
    description: 'Clear step-by-step solutions for algebra, calculus, and word problems.',
    descriptionHi: 'बीजगणित, गणना और सवालों का चरण-दर-चरण हल।',
    placeholder: 'Type a math equation or word problem to solve step by step...',
    placeholderHi: 'गणित का प्रश्न लिखें...',
    systemInstruction:
      'You are an accurate mathematics tutor. Show every step clearly, explain the formula or rule used, double-check arithmetic, and highlight the final answer clearly.',
    category: 'learning',
  },
  {
    id: 'research',
    name: 'AI Research Assistant',
    nameHi: 'AI शोध सहायक',
    description: 'Structured briefs, comparisons, pros/cons, and key insights.',
    descriptionHi: 'गहन विश्लेषण, तुलना और मुख्य निष्कर्ष।',
    placeholder: 'Enter a topic, comparison, or research question...',
    placeholderHi: 'शोध या तुलना का विषय लिखें...',
    systemInstruction:
      'You are a rigorous research analyst. Present balanced insights, structured Markdown comparison tables when relevant, pros and cons, and distinguish established facts from assumptions.',
    category: 'learning',
  },
  {
    id: 'story',
    name: 'AI Story Writer',
    nameHi: 'AI कहानी लेखक',
    description: 'Creative short stories, scripts, dialogues, and characters.',
    descriptionHi: 'रोचक कहानियाँ, संवाद और पटकथा बनाएँ।',
    placeholder: 'Give a plot idea, genre, characters, or moral...',
    placeholderHi: 'कहानी का विचार, पात्र या विषय लिखें...',
    systemInstruction:
      'You are an imaginative storyteller. Craft vivid, emotionally engaging stories with strong pacing, crisp dialogue, and satisfying structure.',
    category: 'creative',
  },
  {
    id: 'email',
    name: 'AI Email Writer',
    nameHi: 'AI ईमेल लेखक',
    description: 'Professional, polite, follow-up, and cold outreach emails.',
    descriptionHi: 'प्रोफेशनल और विनम्र ईमेल तुरंत तैयार करें।',
    placeholder: 'Describe who you are emailing, the purpose, and desired tone...',
    placeholderHi: 'ईमेल का उद्देश्य और लहजा बताएँ...',
    systemInstruction:
      'You are a business communications specialist. Output a crisp Subject line followed by a clear, polite, well-paced email ready to send.',
    category: 'business',
  },
  {
    id: 'business',
    name: 'AI Business Assistant',
    nameHi: 'AI बिज़नेस सहायक',
    description: 'Pitch outlines, marketing plans, SWOT analysis, and strategy.',
    descriptionHi: 'मार्केटिंग योजना, बिज़नेस रणनीति और SWOT विश्लेषण।',
    placeholder: 'Describe your product, business idea, or challenge...',
    placeholderHi: 'अपने बिज़नेस आइडिया या समस्या के बारे में बताएँ...',
    systemInstruction:
      'You are a practical startup and business advisor. Deliver actionable frameworks, concrete next steps, realistic milestones, and clear Markdown formatting.',
    category: 'business',
  },
  {
    id: 'study-planner',
    name: 'AI Study Planner',
    nameHi: 'AI अध्ययन योजनाकार',
    description: 'Custom exam timetables, revision cycles, and daily goals.',
    descriptionHi: 'परीक्षा और रोज़ाना पढ़ाई का व्यवस्थित टाइमटेबल।',
    placeholder: 'List subjects, exam date, and daily available study hours...',
    placeholderHi: 'विषय, परीक्षा की तारीख और उपलब्ध समय बताएँ...',
    systemInstruction:
      'You are an academic planning coach. Build realistic day-by-day or week-by-week study schedules using Markdown tables, including revision slots and breaks.',
    category: 'learning',
  },
  {
    id: 'ideas',
    name: 'AI Idea Generator',
    nameHi: 'AI विचार जनरेटर',
    description: 'Fresh ideas for YouTube, apps, projects, brands, and content.',
    descriptionHi: 'YouTube, प्रोजेक्ट, ब्रांड और कंटेंट के नए विचार।',
    placeholder: 'What domain or goal do you want fresh ideas for?',
    placeholderHi: 'किस विषय के लिए नए विचार चाहिए?',
    systemInstruction:
      'You are a creative strategist. Generate 8–10 original, diverse, practical ideas with a short hook and why each idea works.',
    category: 'creative',
  },
];
