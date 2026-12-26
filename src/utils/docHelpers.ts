export interface DocumentAction {
  id: string;
  label: string;
  labelHi: string;
  instruction: string;
}

export const DOCUMENT_ACTIONS: DocumentAction[] = [
  {
    id: 'summarize',
    label: 'Summarize',
    labelHi: 'सारांश बनाएँ',
    instruction:
      'Summarize the content clearly with an executive overview followed by 5–8 crisp bullet points of key takeaways.',
  },
  {
    id: 'explain',
    label: 'Explain PDF / Doc',
    labelHi: 'दस्तावेज़ समझाएँ',
    instruction:
      'Explain this document in simple, easy-to-understand language. Break down complex concepts, jargon, and important sections.',
  },
  {
    id: 'notes',
    label: 'Generate Notes',
    labelHi: 'नोट्स बनाएँ',
    instruction:
      'Convert this content into clean, structured study notes with headings, key definitions, bullet lists, and a quick revision checklist.',
  },
  {
    id: 'letter',
    label: 'Professional Letter',
    labelHi: 'औपचारिक पत्र',
    instruction:
      'Write a polished, formal professional letter based on the user’s request and any provided context. Include subject, greeting, clear body, and closing.',
  },
  {
    id: 'application',
    label: 'Create Application',
    labelHi: 'आवेदन पत्र',
    instruction:
      'Write a respectful, formal application (leave, job, scholarship, or official request) matching the provided details.',
  },
  {
    id: 'translate',
    label: 'Translate Text',
    labelHi: 'अनुवाद करें',
    instruction:
      'Translate the provided text accurately while preserving tone and meaning. If the source is English, translate to natural Hindi (Devanagari). If Hindi, translate to natural English.',
  },
  {
    id: 'rewrite',
    label: 'Rewrite & Improve',
    labelHi: 'सुधारें और फिर लिखें',
    instruction:
      'Rewrite and polish the provided content for clarity, grammar, tone, and impact. List the key improvements briefly at the end.',
  },
  {
    id: 'extract',
    label: 'Extract Key Info',
    labelHi: 'मुख्य जानकारी निकालें',
    instruction:
      'Extract all important facts, dates, deadlines, names, numbers, action items, and requirements into a structured Markdown table or bullet list.',
  },
];

export const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'csv',
  'json',
  'html',
  'htm',
  'js',
  'ts',
  'tsx',
  'jsx',
  'py',
  'css',
  'xml',
]);

export const BINARY_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function validateDocumentFile(file: {
  name: string;
  size: number;
  type: string;
}): { ok: boolean; kind?: 'text' | 'binary'; error?: string } {
  if (file.size <= 0) {
    return { ok: false, error: 'The selected file is empty.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'File exceeds the 8 MB limit. Please select a smaller file.' };
  }
  const mime = file.type.toLowerCase();
  const ext = getFileExtension(file.name);

  if (BINARY_MIME_TYPES.has(mime) || ext === 'pdf') {
    return { ok: true, kind: 'binary' };
  }
  if (mime.startsWith('text/') || TEXT_EXTENSIONS.has(ext)) {
    return { ok: true, kind: 'text' };
  }
  return {
    ok: false,
    error: 'Supported files: PDF, TXT, MD, CSV, JSON, HTML, CSS, JS, TS, Python, PNG, JPEG, and WebP.',
  };
}

export function sanitizeDownloadFilename(name: string, fallback = 'jacso-output.txt'): string {
  const cleaned = name
    .replace(/\.\.+/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}
