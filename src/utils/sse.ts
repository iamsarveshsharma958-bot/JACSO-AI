export type SseEvent =
  | { type: 'chunk'; text: string }
  | { type: 'done' }
  | { type: 'error'; code?: string; message: string };

/**
 * Incrementally parses Server-Sent Events (`data: {...}\n\n`) across arbitrary
 * chunk boundaries and returns parsed events plus any incomplete trailing buffer.
 */
export function consumeSseBuffer(
  existingBuffer: string,
  incomingChunk: string
): { events: SseEvent[]; remainingBuffer: string } {
  const combined = (existingBuffer + incomingChunk).replace(/\r\n/g, '\n');
  const frames = combined.split('\n\n');
  const remainingBuffer = frames.pop() ?? '';
  const events: SseEvent[] = [];

  for (const frame of frames) {
    const lines = frame.split('\n');
    const dataLines = lines
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim());

    if (dataLines.length === 0) continue;
    const rawPayload = dataLines.join('\n');

    try {
      const parsed = JSON.parse(rawPayload) as Partial<SseEvent>;
      if (parsed.type === 'chunk' && typeof parsed.text === 'string') {
        events.push({ type: 'chunk', text: parsed.text });
      } else if (parsed.type === 'done') {
        events.push({ type: 'done' });
      } else if (parsed.type === 'error' && typeof parsed.message === 'string') {
        events.push({
          type: 'error',
          code: typeof parsed.code === 'string' ? parsed.code : undefined,
          message: parsed.message,
        });
      }
    } catch {
      // Ignore malformed SSE payload frames
    }
  }

  return { events, remainingBuffer };
}
