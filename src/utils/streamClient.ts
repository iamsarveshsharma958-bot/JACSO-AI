import { consumeSseBuffer } from './sse';

export interface StreamCallbacks {
  onChunk: (fullText: string, delta: string) => void;
  onError: (message: string) => void;
  onComplete?: (fullText: string) => void;
}

/**
 * Posts JSON to an SSE endpoint and dispatches incremental chunks/errors safely.
 */
export async function streamFromEndpoint(
  url: string,
  payload: Record<string, unknown>,
  signal: AbortSignal,
  callbacks: StreamCallbacks
): Promise<void> {
  let accumulated = '';
  let sseBuffer = '';

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    let message = 'Unable to reach JACSO AI right now. Please try again.';
    try {
      const data = (await response.json()) as { error?: { message?: string } };
      if (data?.error?.message) {
        message = data.error.message;
      }
    } catch {
      // Fallback to default message
    }
    callbacks.onError(message);
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    callbacks.onError('Streaming is not supported in this browser response.');
    return;
  }

  const decoder = new TextDecoder();
  let streamErrorOccurred = false;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const textChunk = decoder.decode(value, { stream: true });
    const { events, remainingBuffer } = consumeSseBuffer(sseBuffer, textChunk);
    sseBuffer = remainingBuffer;

    for (const event of events) {
      if (event.type === 'chunk') {
        accumulated += event.text;
        callbacks.onChunk(accumulated, event.text);
      } else if (event.type === 'error') {
        streamErrorOccurred = true;
        callbacks.onError(event.message);
      }
    }
  }

  if (!streamErrorOccurred && accumulated.trim().length === 0) {
    callbacks.onError('No response text was received. Please try again.');
    return;
  }

  if (!streamErrorOccurred) {
    callbacks.onComplete?.(accumulated);
  }
}
