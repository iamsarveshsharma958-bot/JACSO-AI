import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import type { LanguageMode } from '../utils/chatStore';
import {
  DOCUMENT_ACTIONS,
  sanitizeDownloadFilename,
  validateDocumentFile,
} from '../utils/docHelpers';
import type { UserSettings } from '../utils/settingsStore';
import { streamFromEndpoint } from '../utils/streamClient';
import { MarkdownRenderer } from './MarkdownRenderer';

interface DocumentStudioProps {
  languageMode: LanguageMode;
  settings: UserSettings;
}

interface UploadedDoc {
  name: string;
  size: number;
  mimeType: string;
  kind: 'text' | 'binary';
  textContent?: string;
  dataBase64?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentStudio({ languageMode, settings }: DocumentStudioProps) {
  const [selectedActionId, setSelectedActionId] = useState(DOCUMENT_ACTIONS[0].id);
  const [pastedText, setPastedText] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [uploadedDoc, setUploadedDoc] = useState<UploadedDoc | null>(null);
  const [output, setOutput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const activeAction =
    DOCUMENT_ACTIONS.find((a) => a.id === selectedActionId) ?? DOCUMENT_ACTIONS[0];

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validation = validateDocumentFile({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (!validation.ok || !validation.kind) {
      setErrorMsg(validation.error ?? 'Unsupported file.');
      return;
    }

    setErrorMsg(null);
    const reader = new FileReader();

    reader.onerror = () => {
      setErrorMsg('Failed to read the selected file. Please try again.');
    };

    if (validation.kind === 'text') {
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        setUploadedDoc({
          name: file.name,
          size: file.size,
          mimeType: file.type || 'text/plain',
          kind: 'text',
          textContent: text,
        });
      };
      reader.readAsText(file);
    } else {
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const commaIdx = result.indexOf(',');
        const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : '';
        if (!base64) {
          setErrorMsg('Could not encode the uploaded file.');
          return;
        }
        const resolvedMime =
          file.type && file.type.length > 0
            ? file.type
            : file.name.toLowerCase().endsWith('.pdf')
            ? 'application/pdf'
            : 'image/png';
        setUploadedDoc({
          name: file.name,
          size: file.size,
          mimeType: resolvedMime,
          kind: 'binary',
          dataBase64: base64,
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRun = async (actionOverrideId?: string) => {
    if (isRunning) return;
    const action =
      DOCUMENT_ACTIONS.find((a) => a.id === (actionOverrideId ?? selectedActionId)) ?? activeAction;

    const combinedDocText = [uploadedDoc?.textContent ?? '', pastedText.trim()]
      .filter(Boolean)
      .join('\n\n')
      .trim();

    const userPrompt = customPrompt.trim() || action.instruction;
    const hasBinaryAttachment = Boolean(uploadedDoc?.kind === 'binary' && uploadedDoc.dataBase64);

    if (!combinedDocText && !hasBinaryAttachment && !customPrompt.trim()) {
      setErrorMsg('Upload a file, paste document text, or enter instructions first.');
      return;
    }

    setSelectedActionId(action.id);
    setErrorMsg(null);
    setOutput('');
    setIsRunning(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamFromEndpoint(
        '/api/documents/stream',
        {
          prompt: userPrompt,
          documentText: combinedDocText || undefined,
          attachment: hasBinaryAttachment
            ? {
                mimeType: uploadedDoc!.mimeType,
                dataBase64: uploadedDoc!.dataBase64,
                fileName: uploadedDoc!.name,
              }
            : undefined,
          systemInstruction: `You are JACSO AI 2.0 Document Assistant. Primary task: ${action.instruction} Output clean, well-structured Markdown.`,
          languageMode,
          model: settings.model,
        },
        controller.signal,
        {
          onChunk: (fullText) => setOutput(fullText),
          onError: (msg) => setErrorMsg(msg),
        }
      );
    } catch {
      if (!controller.signal.aborted) {
        setErrorMsg('Network error while processing your document.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsRunning(false);
      }
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    if (!output) return;
    const blob = new Blob([output], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeDownloadFilename(`jacso-${selectedActionId}.md`, 'jacso-document.md');
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
          {languageMode === 'hi' ? 'दस्तावेज़ सहायक' : 'Document Assistant'}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {languageMode === 'hi'
            ? 'PDF या टेक्स्ट फ़ाइल अपलोड करें — सारांश, नोट्स, पत्र, अनुवाद और मुख्य जानकारी निकालें।'
            : 'Upload PDFs, images, or text files to summarize, explain, generate notes, write letters, translate, and extract key facts.'}
        </p>
      </div>

      {/* Action Selector Grid */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {DOCUMENT_ACTIONS.map((action) => {
          const active = selectedActionId === action.id;
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => setSelectedActionId(action.id)}
              aria-pressed={active}
              className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-transparent bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-sm'
                  : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0D1224] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05]'
              }`}
            >
              {languageMode === 'hi' ? action.labelHi : action.label}
            </button>
          );
        })}
      </div>

      {/* File Upload + Input Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,.csv,.json,.html,.htm,.js,.ts,.tsx,.jsx,.py,.css,.xml,.png,.jpg,.jpeg,.webp"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload document"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#060812] px-4 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-violet-500 dark:hover:border-cyan-400/60 transition-colors cursor-pointer"
            >
              <Upload className="h-4 w-4 text-violet-600 dark:text-cyan-400" aria-hidden="true" />
              <span>{languageMode === 'hi' ? 'फ़ाइल अपलोड करें' : 'Upload File'}</span>
            </button>
            <span className="truncate text-xs text-slate-500">
              PDF, TXT, MD, CSV, Code, PNG/JPEG/WebP (max 8 MB)
            </span>
          </div>

          {uploadedDoc && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-900 dark:text-cyan-100">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                <span className="truncate font-medium">{uploadedDoc.name}</span>
                <span className="shrink-0 opacity-75 tabular-nums">
                  ({formatBytes(uploadedDoc.size)})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setUploadedDoc(null)}
                aria-label="Remove uploaded file"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-rose-500/20 text-slate-600 dark:text-slate-300 hover:text-rose-500 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="doc-custom-prompt"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            {languageMode === 'hi'
              ? 'निर्देश या विवरण (वैकल्पिक — पत्र/आवेदन के लिए विवरण लिखें)'
              : 'Instructions or Details (optional — add context for letters, applications, or Q&A)'}
          </label>
          <input
            id="doc-custom-prompt"
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder={
              activeAction.id === 'letter' || activeAction.id === 'application'
                ? 'e.g., 3-day sick leave application to my college principal starting Monday…'
                : 'e.g., Focus on key deadlines, formulas, or summarize in Hindi…'
            }
            className="min-h-[44px] w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#060812] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-violet-500 dark:focus:border-cyan-400/60 focus:outline-none"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="doc-paste-text"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            {languageMode === 'hi'
              ? 'टेक्स्ट पेस्ट करें (वैकल्पिक)'
              : 'Paste Document Text (optional)'}
          </label>
          <textarea
            id="doc-paste-text"
            rows={5}
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder={
              languageMode === 'hi'
                ? 'लेख, नोट्स, अनुबंध या कोई भी टेक्स्ट यहाँ पेस्ट करें…'
                : 'Paste an article, notes, email draft, or any document content here…'
            }
            className="w-full resize-y rounded-xl border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#060812] p-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-violet-500 dark:focus:border-cyan-400/60 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {isRunning && (
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                setIsRunning(false);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-500/15 px-4 text-xs font-medium text-rose-600 dark:text-rose-300 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Stop</span>
            </button>
          )}
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void handleRun()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-5 text-sm font-medium text-white shadow-sm hover:from-violet-500 hover:to-cyan-400 disabled:opacity-50 cursor-pointer"
          >
            {isRunning && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>
              {isRunning
                ? languageMode === 'hi'
                  ? 'तैयार हो रहा है…'
                  : 'Processing…'
                : languageMode === 'hi'
                ? activeAction.labelHi
                : `Run: ${activeAction.label}`}
            </span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {(isRunning || output) && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1224] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              {isRunning && <Loader2 className="h-4 w-4 animate-spin text-cyan-500" aria-hidden="true" />}
              <span>{languageMode === 'hi' ? 'परिणाम' : 'Result'}</span>
            </h2>
            {output && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download .md</span>
                </button>
              </div>
            )}
          </div>
          {output && (
            <MarkdownRenderer content={output} copyLabel="Copy" copiedLabel="Copied" />
          )}
        </div>
      )}
    </div>
  );
}
