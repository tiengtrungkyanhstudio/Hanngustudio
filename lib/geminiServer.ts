import { GoogleGenAI } from '@google/genai';

let keyCursor = 0;

export function getRotatedGeminiKeys(): string[] {
  const multiRaw = process.env.GEMINI_API_KEYS?.trim() ?? '';
  const singleRaw = process.env.GEMINI_API_KEY?.trim() ?? '';
  const multi = multiRaw
    .split(/[\n,;]+/)
    .map((k) => k.trim())
    .filter(Boolean);
  const unique = Array.from(new Set([...multi, ...(singleRaw ? [singleRaw] : [])]));
  if (unique.length <= 1) return unique;

  const startIdx = keyCursor % unique.length;
  keyCursor = (keyCursor + 1) % unique.length;
  return [...unique.slice(startIdx), ...unique.slice(0, startIdx)];
}

export function createGeminiServerClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('timeout') ||
    msg.includes('fetch failed') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('404') ||
    msg.includes('not found') ||
    msg.includes('403') ||
    msg.includes('permission_denied')
  );
}

export function extractJsonFromModelText(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonSlice =
    firstBrace >= 0 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;
  const parsed = JSON.parse(jsonSlice);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Model response JSON is not an object.');
  }
  return parsed as Record<string, unknown>;
}
