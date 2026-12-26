import 'dotenv/config';
import express, { type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, type Content, type Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

type LanguageMode = 'auto' | 'en' | 'hi';

interface ModelDefinition {
  id: string;
  label: string;
  description: string;
  tier: 'standard' | 'fast' | 'advanced';
}

const AVAILABLE_MODELS: ModelDefinition[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'JACSO Balanced',
    description: 'Best balance of intelligence, Hindi/English quality, and speed (gemini-4-hydrogen)',
    tier: 'standard',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'JACSO Swift',
    description: 'Ultra-fast responses ideal for voice chat and mobile devices (gemini-3.5-flash-lite)',
    tier: 'fast',
  },
  {
    id: 'gemini-4-neon',
    label: 'JACSO Pro',
    description: 'Enhanced reasoning for complex coding, math, and research (may require billing)',
    tier: 'advanced',
  },
  {
    id: 'gemini-4-carbon',
    label: 'JACSO Deep',
    description: 'Deepest analysis for architecture and hard problem-solving (may require billing)',
    tier: 'advanced',
  },
];

const ALLOWED_MODEL_IDS = new Set(AVAILABLE_MODELS.map((m) => m.id));
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const IMAGE_MODEL = 'gemini-3.1-flash-lite-image';

const ALLOWED_ASPECT_RATIOS = new Set([
  '1:1',
  '16:9',
  '9:16',
  '4:3',
  '3:4',
  '3:2',
  '2:3',
  '4:5',
  '5:4',
]);

const ALLOWED_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatRequestBody {
  messages?: IncomingMessage[];
  languageMode?: LanguageMode;
  model?: string;
  customInstructions?: string;
  memoryContext?: string[];
  userName?: string;
  responseStyle?: 'concise' | 'balanced' | 'detailed';
}

interface StudioStreamBody {
  prompt?: string;
  systemInstruction?: string;
  languageMode?: LanguageMode;
  model?: string;
  documentText?: string;
  attachment?: {
    mimeType?: string;
    dataBase64?: string;
    fileName?: string;
  };
}

interface CreativeImageBody {
  prompt?: string;
  preset?: string;
  aspectRatio?: string;
}

function buildLanguageInstruction(languageMode: LanguageMode): string {
  if (languageMode === 'hi') {
    return 'Respond primarily in clear, natural Hindi using Devanagari script (हिन्दी). Keep standard technical terms and code snippets in English where natural.';
  }
  if (languageMode === 'en') {
    return 'Respond in clear, natural English unless the user explicitly asks for translation or Hindi examples.';
  }
  return 'Detect the language of the user’s latest message: reply in natural Hindi (Devanagari) if they write in Hindi, Hinglish if they write in Romanized Hindi, or English if they write in English.';
}

function buildChatSystemInstruction(params: {
  languageMode: LanguageMode;
  customInstructions?: string;
  memoryContext?: string[];
  userName?: string;
  responseStyle?: 'concise' | 'balanced' | 'detailed';
}): string {
  const parts: string[] = [
    'You are JACSO AI 2.0, an intelligent, sharp, and reliable personal AI assistant.',
    'Use clean Markdown when helpful: headings, bullet points, tables, and fenced code blocks with language tags (html, css, javascript, typescript, python, etc.).',
    'Never fabricate facts or claim to perform actions you cannot perform.',
    buildLanguageInstruction(params.languageMode),
  ];

  if (params.responseStyle === 'concise') {
    parts.push('Keep responses crisp, direct, and concise.');
  } else if (params.responseStyle === 'detailed') {
    parts.push('Provide thorough, well-structured, comprehensive explanations with practical examples.');
  }

  const safeName = typeof params.userName === 'string' ? params.userName.trim().slice(0, 60) : '';
  if (safeName) {
    parts.push(`The user's preferred name is ${safeName}.`);
  }

  const safeCustom =
    typeof params.customInstructions === 'string'
      ? params.customInstructions.trim().slice(0, 1200)
      : '';
  if (safeCustom) {
    parts.push(`User custom instructions: ${safeCustom}`);
  }

  if (Array.isArray(params.memoryContext) && params.memoryContext.length > 0) {
    const cleanItems = params.memoryContext
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, 20)
      .map((item) => `- ${item.trim().slice(0, 240)}`);
    if (cleanItems.length > 0) {
      parts.push(
        'User-approved memory & preferences (apply naturally when relevant, never expose them unnecessarily):\n' +
          cleanItems.join('\n')
      );
    }
  }

  return parts.join('\n\n');
}

function isTransientError(error: unknown): boolean {
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : 0;
  if (status === 503 || status === 500 || status === 502 || status === 504) {
    return true;
  }
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error ?? '').toLowerCase();
  return msg.includes('503') || msg.includes('unavailable') || msg.includes('high demand');
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new Error('Aborted'));
      },
      { once: true }
    );
  });
}

function mapGeminiError(
  error: unknown,
  context: 'text' | 'image' = 'text'
): { status: number; code: string; message: string } {
  const rawMessage = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('401')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'The Gemini API key appears invalid. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message:
        context === 'image'
          ? 'Image generation requires a billing-enabled Gemini API key in Settings > Secrets.'
          : 'Permission denied for this model. Try switching to JACSO Balanced or check your key in Settings > Secrets.',
    };
  }
  if (
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('billing')
  ) {
    return {
      status: 429,
      code: context === 'image' ? 'PAID_KEY_REQUIRED' : 'RESOURCE_EXHAUSTED',
      message:
        context === 'image'
          ? 'AI image generation requires a billing-enabled (paid) Gemini API key or available quota. You can still use the Creative Prompt Generator right now.'
          : 'Rate limit or quota reached for this model. Wait a moment or switch to JACSO Swift in Settings.',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'The AI service is experiencing temporary high demand. Please retry in a moment.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message:
        context === 'image'
          ? 'Image generation model is not enabled for this API configuration.'
          : 'The selected AI model is currently unavailable. Try JACSO Balanced.',
    };
  }

  return {
    status: 500,
    code: 'INTERNAL_ERROR',
    message:
      context === 'image'
        ? 'Could not generate the image with the current server configuration. Please verify your Gemini API key and billing access.'
        : 'Unable to complete the AI response right now. Please try again.',
  };
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveModelId(requested: unknown): string {
  if (typeof requested === 'string' && ALLOWED_MODEL_IDS.has(requested)) {
    return requested;
  }
  return PRIMARY_MODEL;
}

function parseLanguageMode(value: unknown): LanguageMode {
  return value === 'hi' || value === 'en' ? value : 'auto';
}

async function openGeminiStreamWithResilience(
  ai: GoogleGenAI,
  preferredModel: string,
  contents: Content[],
  systemInstruction: string,
  signal: AbortSignal
) {
  const attempts: Array<{ model: string; delayMs: number }> = [
    { model: preferredModel, delayMs: 0 },
    { model: preferredModel, delayMs: 550 },
  ];
  if (preferredModel !== FALLBACK_MODEL) {
    attempts.push({ model: FALLBACK_MODEL, delayMs: 250 });
  }

  let lastError: unknown;
  for (const attempt of attempts) {
    if (signal.aborted) {
      throw new Error('Aborted');
    }
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs, signal);
    }
    try {
      return await ai.models.generateContentStream({
        model: attempt.model,
        contents,
        config: {
          systemInstruction,
          abortSignal: signal,
        },
      });
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || signal.aborted) {
        throw err;
      }
    }
  }
  throw lastError;
}

function initSse(res: Response) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

async function streamContentsResponse(params: {
  res: Response;
  ai: GoogleGenAI;
  model: string;
  contents: Content[];
  systemInstruction: string;
}) {
  const { res, ai, model, contents, systemInstruction } = params;
  initSse(res);

  let clientClosed = false;
  const abortController = new AbortController();

  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      abortController.abort();
    }
  });

  const writeEvent = (payload: Record<string, unknown>) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const stream = await openGeminiStreamWithResilience(
      ai,
      model,
      contents,
      systemInstruction,
      abortController.signal
    );

    for await (const chunk of stream) {
      if (clientClosed) break;
      const text = chunk.text;
      if (typeof text === 'string' && text.length > 0) {
        writeEvent({ type: 'chunk', text });
      }
    }

    if (!clientClosed) {
      writeEvent({ type: 'done' });
      res.end();
    }
  } catch (error) {
    if (clientClosed || abortController.signal.aborted) {
      if (!res.writableEnded) res.end();
      return;
    }
    const mapped = mapGeminiError(error, 'text');
    writeEvent({
      type: 'error',
      code: mapped.code,
      message: mapped.message,
    });
    if (!res.writableEnded) {
      res.end();
    }
  }
}

async function startServer() {
  const app = express();
  const standardJson = express.json({ limit: '1mb' });
  const documentJson = express.json({ limit: '12mb' });

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      ok: true,
      version: '2.0.0',
      configured: hasKey,
      models: AVAILABLE_MODELS,
      capabilities: {
        chat: hasKey,
        streaming: hasKey,
        documents: hasKey,
        coding: hasKey,
        tools: hasKey,
        promptGenerator: hasKey,
        imageGeneration: hasKey,
        imageModel: IMAGE_MODEL,
        imageNote: hasKey
          ? 'Requires a billing-enabled Gemini API key for live image rendering.'
          : 'Requires GEMINI_API_KEY in Settings > Secrets.',
      },
    });
  });

  app.post('/api/chat', standardJson, async (req, res) => {
    const body = req.body as ChatRequestBody | undefined;
    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const languageMode = parseLanguageMode(body?.languageMode);
    const model = resolveModelId(body?.model);

    const sanitized: Content[] = rawMessages
      .filter(
        (m): m is IncomingMessage =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-40)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content.trim().slice(0, 16000) }],
      }));

    if (sanitized.length === 0 || sanitized[sanitized.length - 1].role !== 'user') {
      res.status(400).json({
        error: {
          code: 'INVALID_REQUEST',
          message: 'Please enter a message before sending.',
        },
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: {
          code: 'MISSING_API_KEY',
          message:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to start chatting.',
        },
      });
      return;
    }

    const systemInstruction = buildChatSystemInstruction({
      languageMode,
      customInstructions: body?.customInstructions,
      memoryContext: body?.memoryContext,
      userName: body?.userName,
      responseStyle: body?.responseStyle,
    });

    await streamContentsResponse({ res, ai, model, contents: sanitized, systemInstruction });
  });

  // Shared streaming endpoint for Coding Studio, Smart AI Tools, and Creative Prompt Generator
  app.post('/api/studio/stream', standardJson, async (req, res) => {
    const body = req.body as StudioStreamBody | undefined;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim().slice(0, 20000) : '';
    if (!prompt) {
      res.status(400).json({
        error: { code: 'INVALID_REQUEST', message: 'Please provide input text before running this tool.' },
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: {
          code: 'MISSING_API_KEY',
          message: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        },
      });
      return;
    }

    const languageMode = parseLanguageMode(body?.languageMode);
    const model = resolveModelId(body?.model);
    const baseSystem =
      typeof body?.systemInstruction === 'string' && body.systemInstruction.trim().length > 0
        ? body.systemInstruction.trim().slice(0, 2500)
        : 'You are JACSO AI 2.0, an expert assistant.';

    const systemInstruction = `${baseSystem}\n\n${buildLanguageInstruction(languageMode)}`;
    const contents: Content[] = [{ role: 'user', parts: [{ text: prompt }] }];

    await streamContentsResponse({ res, ai, model, contents, systemInstruction });
  });

  // Document Assistant endpoint supporting text content and base64 PDF/image attachments
  app.post('/api/documents/stream', documentJson, async (req, res) => {
    const body = req.body as StudioStreamBody | undefined;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim().slice(0, 12000) : '';
    const documentText =
      typeof body?.documentText === 'string' ? body.documentText.trim().slice(0, 80000) : '';
    const attachment = body?.attachment;

    const parts: Part[] = [];
    if (attachment && typeof attachment.dataBase64 === 'string' && attachment.dataBase64.length > 0) {
      const mimeType = typeof attachment.mimeType === 'string' ? attachment.mimeType.trim().toLowerCase() : '';
      if (!ALLOWED_DOC_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: {
            code: 'UNSUPPORTED_FILE',
            message: 'Unsupported attachment type. Upload a PDF, PNG, JPEG, WebP, or plain-text file.',
          },
        });
        return;
      }
      // Reject oversized base64 payloads (~8MB binary max)
      if (attachment.dataBase64.length > 11_000_000) {
        res.status(413).json({
          error: {
            code: 'FILE_TOO_LARGE',
            message: 'Attached file is too large. Please upload a file under 8 MB.',
          },
        });
        return;
      }
      parts.push({
        inlineData: {
          mimeType,
          data: attachment.dataBase64,
        },
      });
    }

    const combinedText = [
      prompt,
      documentText ? `\n\n--- Document Content ---\n${documentText}` : '',
    ]
      .join('')
      .trim();

    if (!combinedText && parts.length === 0) {
      res.status(400).json({
        error: {
          code: 'INVALID_REQUEST',
          message: 'Please paste text or upload a supported document first.',
        },
      });
      return;
    }

    parts.push({ text: combinedText || 'Summarize and explain the attached document clearly.' });

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: {
          code: 'MISSING_API_KEY',
          message: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        },
      });
      return;
    }

    const languageMode = parseLanguageMode(body?.languageMode);
    const model = resolveModelId(body?.model);
    const baseSystem =
      typeof body?.systemInstruction === 'string' && body.systemInstruction.trim().length > 0
        ? body.systemInstruction.trim().slice(0, 2000)
        : 'You are JACSO AI 2.0 Document Assistant. Produce accurate, clean Markdown output.';
    const systemInstruction = `${baseSystem}\n\n${buildLanguageInstruction(languageMode)}`;

    await streamContentsResponse({
      res,
      ai,
      model,
      contents: [{ role: 'user', parts }],
      systemInstruction,
    });
  });

  // Real AI Image Generation endpoint (Creative Studio)
  app.post('/api/creative/image', standardJson, async (req, res) => {
    const body = req.body as CreativeImageBody | undefined;
    const rawPrompt = typeof body?.prompt === 'string' ? body.prompt.trim().slice(0, 1500) : '';
    const preset = typeof body?.preset === 'string' ? body.preset.trim().slice(0, 40) : 'image';
    const aspectRatio =
      typeof body?.aspectRatio === 'string' && ALLOWED_ASPECT_RATIOS.has(body.aspectRatio)
        ? body.aspectRatio
        : '1:1';

    if (!rawPrompt) {
      res.status(400).json({
        error: {
          code: 'INVALID_REQUEST',
          message: 'Please enter a creative prompt describing what to generate.',
        },
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: {
          code: 'MISSING_API_KEY',
          message:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        },
      });
      return;
    }

    const presetHintMap: Record<string, string> = {
      image: '',
      poster: 'Professional high-impact poster design composition, clean focal subject, balanced negative space for typography, dramatic lighting.',
      logo: 'Minimal modern vector-style brand logo mark on a clean solid background, crisp geometry, memorable silhouette, scalable icon design.',
      thumbnail: 'Eye-catching YouTube thumbnail composition, bold contrast, clear foreground subject, cinematic depth, high legibility.',
      social: 'Polished modern social media post graphic, cohesive color palette, editorial framing, scroll-stopping composition.',
    };

    const hint = presetHintMap[preset] ?? '';
    const finalPrompt = hint ? `${rawPrompt}\n\nStyle guidance: ${hint}` : rawPrompt;

    try {
      const interaction = await ai.interactions.create({
        model: IMAGE_MODEL,
        input: finalPrompt,
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio as
            | '1:1'
            | '16:9'
            | '9:16'
            | '4:3'
            | '3:4'
            | '3:2'
            | '2:3'
            | '4:5'
            | '5:4',
        },
        store: false,
      });

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({
          error: {
            code: 'NO_IMAGE_RETURNED',
            message:
              'The image service did not return an image. Check whether your API key supports image generation.',
          },
        });
        return;
      }

      const mimeType =
        img.mime_type === 'image/jpeg' || img.mime_type === 'image/webp' ? img.mime_type : 'image/png';
      res.json({
        imageUrl: `data:${mimeType};base64,${img.data}`,
        mimeType,
        model: IMAGE_MODEL,
        aspectRatio,
        prompt: rawPrompt,
      });
    } catch (error) {
      const mapped = mapGeminiError(error, 'image');
      res.status(mapped.status).json({
        error: {
          code: mapped.code,
          message: mapped.message,
        },
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JACSO AI 2.0 server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start JACSO AI server:', err);
  process.exit(1);
});
