import { GoogleGenAI } from '@google/genai';
import {
  findLanguageByCode,
  isValidLanguageCode,
  SUPPORTED_LANGUAGES,
} from './languages.ts';

export const MAX_TTS_TEXT_LENGTH = 1200;
const TTS_CACHE_MAX_ENTRIES = 120;
const TTS_CACHE_TTL_MS = 30 * 60 * 1000;
const TTS_CACHE_MAX_BYTES = 25 * 1024 * 1024;
const TTS_TIMEOUT_MS = 20_000;

export type ServerTtsProviderName = 'gemini-tts' | 'google-cloud-tts' | 'none';

export interface TtsSynthesisRequest {
  text: string;
  languageCode: string;
  rate?: number;
  pitch?: number;
}

export interface TtsSynthesisSuccess {
  ok: true;
  audioBase64: string;
  mimeType: 'audio/wav' | 'audio/mpeg';
  provider: Exclude<ServerTtsProviderName, 'none'>;
  languageCode: string;
  voiceName: string;
  cached: boolean;
}

export interface TtsSynthesisFailure {
  ok: false;
  status: number;
  code:
    | 'BAD_REQUEST'
    | 'TTS_PROVIDER_UNCONFIGURED'
    | 'TTS_RATE_LIMITED'
    | 'TTS_TIMEOUT'
    | 'TTS_UNAVAILABLE'
    | 'TTS_ERROR';
  error: string;
  available: boolean;
  retryAfterSec?: number;
}

export type TtsSynthesisResult = TtsSynthesisSuccess | TtsSynthesisFailure;

interface CachedAudioEntry {
  audioBase64: string;
  mimeType: 'audio/wav' | 'audio/mpeg';
  provider: Exclude<ServerTtsProviderName, 'none'>;
  voiceName: string;
  languageCode: string;
  byteSize: number;
  createdAt: number;
}

const audioCache = new Map<string, CachedAudioEntry>();
const inFlightSynthesis = new Map<string, Promise<TtsSynthesisResult>>();
let totalCacheBytes = 0;

// Upstream provider cooldown timestamps (ms) so rate-limited providers are not hammered
let geminiRateLimitedUntil = 0;
let cloudTtsRateLimitedUntil = 0;

export function resetServerTtsState(): void {
  audioCache.clear();
  inFlightSynthesis.clear();
  totalCacheBytes = 0;
  geminiRateLimitedUntil = 0;
  cloudTtsRateLimitedUntil = 0;
}

function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

function getGoogleCloudTtsApiKey(): string | null {
  const key = process.env.GOOGLE_CLOUD_TTS_API_KEY?.trim();
  if (!key || key === 'MY_GOOGLE_CLOUD_TTS_API_KEY') return null;
  return key;
}

export function getServerTtsProviderInfo(): {
  serverConfigured: boolean;
  provider: ServerTtsProviderName;
  supportedLanguages: string[];
} {
  const hasGemini = Boolean(getGeminiApiKey());
  const hasCloudTts = Boolean(getGoogleCloudTtsApiKey());
  const provider: ServerTtsProviderName = hasGemini
    ? 'gemini-tts'
    : hasCloudTts
      ? 'google-cloud-tts'
      : 'none';

  return {
    serverConfigured: provider !== 'none',
    provider,
    supportedLanguages: SUPPORTED_LANGUAGES.map((l) => l.code),
  };
}

export function sanitizeTextForServerTts(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/([\u0B80-\u0BFF])\s*\(([A-Za-z0-9\s\-.,'"+=/]+)\)/g, '$1, $2,')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildTtsCacheKey(req: Pick<TtsSynthesisRequest, 'languageCode' | 'text'>): string {
  const normalizedText = sanitizeTextForServerTts(req.text);
  const canonicalLang = findLanguageByCode(req.languageCode).code;
  return `${canonicalLang}|${normalizedText}`;
}

export function validateTtsPayload(body: unknown): {
  data?: TtsSynthesisRequest;
  error?: string;
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a valid JSON object.' };
  }

  const record = body as Record<string, unknown>;
  if (typeof record.text !== 'string') {
    return { error: 'Please provide text to synthesize.' };
  }

  const sanitized = sanitizeTextForServerTts(record.text);
  if (!sanitized) {
    return { error: 'Text for speech synthesis cannot be empty.' };
  }

  if (sanitized.length > MAX_TTS_TEXT_LENGTH) {
    return {
      error: `Speech synthesis text must be ${MAX_TTS_TEXT_LENGTH} characters or fewer.`,
    };
  }

  const rawLang =
    typeof record.languageCode === 'string' ? record.languageCode.trim() : 'ta-IN';
  if (!isValidLanguageCode(rawLang)) {
    return { error: `Unsupported language code for speech synthesis: ${rawLang}` };
  }
  const canonicalLang = findLanguageByCode(rawLang).code;

  const rawRate = typeof record.rate === 'number' && Number.isFinite(record.rate) ? record.rate : 1.0;
  const rawPitch =
    typeof record.pitch === 'number' && Number.isFinite(record.pitch) ? record.pitch : 1.0;

  return {
    data: {
      text: sanitized,
      languageCode: canonicalLang,
      rate: Math.min(2.0, Math.max(0.5, Number(rawRate.toFixed(2)))),
      pitch: Math.min(1.5, Math.max(0.5, Number(rawPitch.toFixed(2)))),
    },
  };
}

function pruneCacheIfNeeded(incomingBytes: number): void {
  const now = Date.now();
  for (const [key, entry] of audioCache.entries()) {
    if (now - entry.createdAt > TTS_CACHE_TTL_MS) {
      totalCacheBytes -= entry.byteSize;
      audioCache.delete(key);
    }
  }
  while (
    audioCache.size >= TTS_CACHE_MAX_ENTRIES ||
    (totalCacheBytes + incomingBytes > TTS_CACHE_MAX_BYTES && audioCache.size > 0)
  ) {
    const oldestKey = audioCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = audioCache.get(oldestKey);
    if (evicted) {
      totalCacheBytes -= evicted.byteSize;
    }
    audioCache.delete(oldestKey);
  }
}

function getCachedAudio(cacheKey: string): CachedAudioEntry | null {
  const entry = audioCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - entry.createdAt > TTS_CACHE_TTL_MS) {
    totalCacheBytes -= entry.byteSize;
    audioCache.delete(cacheKey);
    return null;
  }
  // Refresh LRU recency
  audioCache.delete(cacheKey);
  audioCache.set(cacheKey, entry);
  return entry;
}

function putCachedAudio(
  cacheKey: string,
  entry: Omit<CachedAudioEntry, 'createdAt' | 'byteSize'>
): void {
  const byteSize = entry.audioBase64.length;
  if (byteSize > TTS_CACHE_MAX_BYTES / 2) return;
  pruneCacheIfNeeded(byteSize);
  audioCache.set(cacheKey, {
    ...entry,
    byteSize,
    createdAt: Date.now(),
  });
  totalCacheBytes += byteSize;
}

/**
 * Checks if synthesized audio is already cached in server memory so replays and
 * repeated page reads can be served immediately without burning upstream quota
 * or tripping per-IP synthesis rate limits.
 */
export function getCachedServerSpeech(req: TtsSynthesisRequest): TtsSynthesisSuccess | null {
  const cacheKey = buildTtsCacheKey(req);
  const cached = getCachedAudio(cacheKey);
  if (!cached) return null;
  return {
    ok: true,
    audioBase64: cached.audioBase64,
    mimeType: cached.mimeType,
    provider: cached.provider,
    languageCode: cached.languageCode,
    voiceName: cached.voiceName,
    cached: true,
  };
}

/**
 * Test helper to seed server cache without invoking external network calls.
 */
export function seedCachedServerSpeechForTests(
  req: TtsSynthesisRequest,
  entry: Omit<CachedAudioEntry, 'createdAt' | 'byteSize'>
): void {
  putCachedAudio(buildTtsCacheKey(req), entry);
}

function parseRetryDelaySeconds(message: string, fallbackSec = 15): number {
  const explicitMatch =
    message.match(/retry(?:Delay|_after|\s+in|\s+after)[^0-9]{0,12}(\d+(?:\.\d+)?)\s*s?/i) ??
    message.match(/(\d+(?:\.\d+)?)\s*seconds?/i);
  if (explicitMatch) {
    const parsed = Number.parseFloat(explicitMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(60, Math.max(3, Math.ceil(parsed)));
    }
  }
  return fallbackSec;
}

const GEMINI_VOICE_BY_LANG: Record<string, string> = {
  'ta-IN': 'Kore',
  'en-US': 'Kore',
  'hi-IN': 'Kore',
  'es-ES': 'Zephyr',
  'fr-FR': 'Zephyr',
  'de-DE': 'Puck',
  'ja-JP': 'Kore',
  'ar-SA': 'Charon',
};

const CLOUD_TTS_VOICE_BY_LANG: Record<string, string> = {
  'ta-IN': 'ta-IN-Standard-A',
  'en-US': 'en-US-Standard-C',
  'hi-IN': 'hi-IN-Standard-A',
  'es-ES': 'es-ES-Standard-A',
  'fr-FR': 'fr-FR-Standard-A',
  'de-DE': 'de-DE-Standard-A',
  'ja-JP': 'ja-JP-Standard-A',
  'ar-SA': 'ar-XA-Standard-A',
};

function ensureWavAudioBase64(base64Data: string, mimeType?: string): string {
  const rawBuffer = Buffer.from(base64Data, 'base64');
  // If Gemini already returned a complete WAV file (RIFF header), return untouched
  if (rawBuffer.length >= 12 && rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF') {
    return base64Data;
  }
  // If raw PCM (e.g. audio/L16;codec=pcm;rate=24000), wrap in standard 44-byte WAV header
  const rateMatch = mimeType?.match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = rawBuffer.length;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, rawBuffer]).toString('base64');
}

async function synthesizeWithGeminiTts(
  apiKey: string,
  req: TtsSynthesisRequest
): Promise<TtsSynthesisSuccess> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const langDef = findLanguageByCode(req.languageCode);
  const voiceName = GEMINI_VOICE_BY_LANG[langDef.code] ?? 'Kore';
  const style =
    langDef.shortCode === 'ta'
      ? 'Warm, clear educational tutor speaking natural Tamil with accurate Tamil pronunciation'
      : `Warm, clear educational tutor speaking natural ${langDef.name}`;

  const attempts: Array<{
    model: string;
    contents: Array<{
      role: 'user';
      parts: Array<{ text: string; speechMetadata?: { style: string } }>;
    }>;
  }> = [
    {
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [{ text: req.text, speechMetadata: { style } }],
        },
      ],
    },
    {
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [{ text: req.text }],
        },
      ],
    },
  ];

  let lastError: Error = new Error('Gemini TTS failed.');

  for (const attempt of attempts) {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('TTS_TIMEOUT')), TTS_TIMEOUT_MS);
      });

      const response = await Promise.race([
        ai.models.generateContent({
          model: attempt.model,
          contents: attempt.contents,
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName,
                },
              },
            },
          },
        }),
        timeoutPromise,
      ]);
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }

      const audioPart = response.candidates?.[0]?.content?.parts?.find(
        (part) => part.inlineData?.data && part.inlineData.data.length > 0
      );
      const rawBase64 = audioPart?.inlineData?.data;

      if (!rawBase64) {
        lastError = new Error(`${attempt.model} returned an empty audio payload.`);
        continue;
      }

      const wavBase64 = ensureWavAudioBase64(rawBase64, audioPart?.inlineData?.mimeType);

      return {
        ok: true,
        audioBase64: wavBase64,
        mimeType: 'audio/wav',
        provider: 'gemini-tts',
        languageCode: langDef.code,
        voiceName,
        cached: false,
      };
    } catch (error: unknown) {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      const err = error instanceof Error ? error : new Error(String(error));
      lastError = err;
      // Stop immediately on auth or rate-limit errors; only retry plain text on 400/metadata mismatch
      if (/401|403|429|RESOURCE_EXHAUSTED|API_KEY_INVALID|quota|rate.?limit/i.test(err.message)) {
        throw err;
      }
    }
  }

  throw lastError;
}

async function synthesizeWithGoogleCloudTts(
  apiKey: string,
  req: TtsSynthesisRequest
): Promise<TtsSynthesisSuccess> {
  const langDef = findLanguageByCode(req.languageCode);
  const voiceName = CLOUD_TTS_VOICE_BY_LANG[langDef.code] ?? 'ta-IN-Standard-A';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);

  try {
    const response = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
      },
      body: JSON.stringify({
        input: { text: req.text },
        voice: {
          languageCode: langDef.code === 'ar-SA' ? 'ar-XA' : langDef.code,
          name: voiceName,
        },
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: req.rate ?? 1.0,
          pitch: ((req.pitch ?? 1.0) - 1.0) * 10,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const retryHeader = response.headers.get('retry-after');
      const retrySuffix = retryHeader ? ` retryAfter=${retryHeader}s` : '';
      throw new Error(`Google Cloud TTS HTTP ${response.status}${retrySuffix}`);
    }

    const payload = (await response.json()) as { audioContent?: string };
    if (!payload.audioContent) {
      throw new Error('Google Cloud TTS returned empty audioContent.');
    }

    return {
      ok: true,
      audioBase64: payload.audioContent,
      mimeType: 'audio/mpeg',
      provider: 'google-cloud-tts',
      languageCode: langDef.code,
      voiceName,
      cached: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function synthesizeServerSpeech(
  req: TtsSynthesisRequest
): Promise<TtsSynthesisResult> {
  const geminiKey = getGeminiApiKey();
  const cloudKey = getGoogleCloudTtsApiKey();

  if (!geminiKey && !cloudKey) {
    return {
      ok: false,
      status: 503,
      code: 'TTS_PROVIDER_UNCONFIGURED',
      error:
        'Server-side speech synthesis is not configured in this environment. Configure GEMINI_API_KEY or GOOGLE_CLOUD_TTS_API_KEY on the server, or install a native OS voice pack.',
      available: false,
    };
  }

  const cacheKey = buildTtsCacheKey(req);
  const cached = getCachedAudio(cacheKey);
  if (cached) {
    return {
      ok: true,
      audioBase64: cached.audioBase64,
      mimeType: cached.mimeType,
      provider: cached.provider,
      languageCode: cached.languageCode,
      voiceName: cached.voiceName,
      cached: true,
    };
  }

  const existingInFlight = inFlightSynthesis.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const runPromise = (async (): Promise<TtsSynthesisResult> => {
    const errors: string[] = [];
    let bestRetryAfterSec: number | undefined;
    const now = Date.now();

    if (geminiKey) {
      if (now < geminiRateLimitedUntil) {
        const remainingSec = Math.max(1, Math.ceil((geminiRateLimitedUntil - now) / 1000));
        bestRetryAfterSec = remainingSec;
        errors.push(`Gemini TTS cooling down (429 retryAfter=${remainingSec}s)`);
      } else {
        try {
          const result = await synthesizeWithGeminiTts(geminiKey, req);
          geminiRateLimitedUntil = 0;
          putCachedAudio(cacheKey, {
            audioBase64: result.audioBase64,
            mimeType: result.mimeType,
            provider: result.provider,
            voiceName: result.voiceName,
            languageCode: result.languageCode,
          });
          return result;
        } catch (error: unknown) {
          const msg = error instanceof Error ? error.message : 'Unknown Gemini TTS error';
          console.error('[Speak2Learn TTS Gemini Error]:', msg);
          if (/429|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(msg)) {
            const delaySec = parseRetryDelaySeconds(msg, 15);
            geminiRateLimitedUntil = Date.now() + delaySec * 1000;
            bestRetryAfterSec = delaySec;
          }
          errors.push(msg);
        }
      }
    }

    if (cloudKey) {
      if (Date.now() < cloudTtsRateLimitedUntil) {
        const remainingSec = Math.max(
          1,
          Math.ceil((cloudTtsRateLimitedUntil - Date.now()) / 1000)
        );
        bestRetryAfterSec = bestRetryAfterSec
          ? Math.min(bestRetryAfterSec, remainingSec)
          : remainingSec;
        errors.push(`Google Cloud TTS cooling down (429 retryAfter=${remainingSec}s)`);
      } else {
        try {
          const result = await synthesizeWithGoogleCloudTts(cloudKey, req);
          cloudTtsRateLimitedUntil = 0;
          putCachedAudio(cacheKey, {
            audioBase64: result.audioBase64,
            mimeType: result.mimeType,
            provider: result.provider,
            voiceName: result.voiceName,
            languageCode: result.languageCode,
          });
          return result;
        } catch (error: unknown) {
          const msg = error instanceof Error ? error.message : 'Unknown Google Cloud TTS error';
          console.error('[Speak2Learn TTS Cloud Error]:', msg);
          if (/429|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(msg)) {
            const delaySec = parseRetryDelaySeconds(msg, 15);
            cloudTtsRateLimitedUntil = Date.now() + delaySec * 1000;
            bestRetryAfterSec = bestRetryAfterSec
              ? Math.min(bestRetryAfterSec, delaySec)
              : delaySec;
          }
          errors.push(msg);
        }
      }
    }

    const combined = errors.join(' | ');
    if (/429|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(combined)) {
      const retrySec = bestRetryAfterSec ?? parseRetryDelaySeconds(combined, 15);
      return {
        ok: false,
        status: 429,
        code: 'TTS_RATE_LIMITED',
        error: `The server speech synthesis service is temporarily rate-limited. Please wait about ${retrySec} seconds and try again.`,
        available: true,
        retryAfterSec: retrySec,
      };
    }
    if (/TIMEOUT|AbortError/i.test(combined)) {
      return {
        ok: false,
        status: 504,
        code: 'TTS_TIMEOUT',
        error: 'Speech synthesis timed out. Please try again.',
        available: true,
      };
    }
    return {
      ok: false,
      status: 502,
      code: 'TTS_UNAVAILABLE',
      error: 'Server-side speech synthesis is temporarily unavailable. Full text remains visible.',
      available: true,
    };
  })();

  inFlightSynthesis.set(cacheKey, runPromise);
  runPromise
    .finally(() => {
      if (inFlightSynthesis.get(cacheKey) === runPromise) {
        inFlightSynthesis.delete(cacheKey);
      }
    })
    .catch(() => {});

  return runPromise;
}
