import 'dotenv/config';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  generateDemoTutorReply,
  type HistoryTurn,
  type TutorRequestInput,
} from './server/demoTutor.ts';
import {
  GeminiUpstreamError,
  generateLiveGeminiReply,
  interpretAmbiguousVoiceCommand,
  isGeminiConfigured,
} from './server/geminiTutor.ts';
import {
  isOneOf,
  isValidLanguageCode,
  isValidSubject,
  SUPPORTED_DIFFICULTIES,
  SUPPORTED_FORMATS,
  SUPPORTED_LANGUAGES,
  SUPPORTED_LENGTHS,
  SUPPORTED_MODE_CONTEXTS,
  SUPPORTED_PERSONALITIES,
  SUPPORTED_SUBJECTS,
  SUPPORTED_TEACHING_STYLES,
  type SubjectId,
} from './server/languages.ts';

import {
  getCachedServerSpeech,
  getServerTtsProviderInfo,
  synthesizeServerSpeech,
  validateTtsPayload,
} from './server/tts.ts';
import {
  resolveVoiceIntentWithGemini,
  validateVoiceIntentPayload,
} from './server/voiceIntent.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const APP_VERSION = '2.4.0';
const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_TURNS = 20;
const MAX_HISTORY_ITEM_LENGTH = 4000;
const MAX_SESSION_FOCUS_LENGTH = 160;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(options: { windowMs: number; maxRequests: number }) {
  const buckets = new Map<string, RateLimitBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    // Bounded map cleanup to prevent memory growth
    if (buckets.size > 1000) {
      for (const [k, b] of buckets.entries()) {
        if (b.resetAt <= now) buckets.delete(k);
      }
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const existing = buckets.get(clientIp);
    if (!existing || existing.resetAt <= now) {
      buckets.set(clientIp, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Too many requests. Please wait about ${retryAfterSec} seconds and try again.`,
        code: 'RATE_LIMITED',
        retryAfterSec,
      });
      return;
    }

    existing.count += 1;
    next();
  };
}

function isAllowedApiOrigin(originHeader: string, req: Request): boolean {
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    return false;
  }

  const host = req.headers.host;
  if (host && parsedOrigin.host === host) {
    return true;
  }

  if (
    parsedOrigin.hostname === 'localhost' ||
    parsedOrigin.hostname === '127.0.0.1' ||
    parsedOrigin.hostname === '::1'
  ) {
    return true;
  }

  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl !== 'MY_APP_URL') {
    try {
      const allowed = new URL(appUrl);
      if (parsedOrigin.origin === allowed.origin) {
        return true;
      }
    } catch {
      // Ignore malformed APP_URL
    }
  }

  return false;
}

function validateTutorPayload(body: unknown): {
  data?: TutorRequestInput;
  error?: string;
} {
  if (!body || typeof body !== 'object') {
    return { error: 'Request body must be a valid JSON object.' };
  }

  const record = body as Record<string, unknown>;
  if (typeof record.message !== 'string') {
    return { error: 'Please provide a question as text.' };
  }

  const message = record.message.trim();
  if (!message) {
    return { error: 'Your question cannot be empty.' };
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return {
      error: `Please keep your question under ${MAX_MESSAGE_LENGTH} characters.`,
    };
  }

  const explanationLanguage =
    typeof record.explanationLanguage === 'string' &&
    isValidLanguageCode(record.explanationLanguage)
      ? record.explanationLanguage
      : 'en-US';

  const learningLanguage =
    typeof record.learningLanguage === 'string' &&
    record.learningLanguage.trim() !== '' &&
    record.learningLanguage !== 'none' &&
    isValidLanguageCode(record.learningLanguage)
      ? record.learningLanguage
      : null;

  const subject: SubjectId =
    typeof record.subject === 'string' && isValidSubject(record.subject)
      ? record.subject
      : 'any';

  const personality = isOneOf(SUPPORTED_PERSONALITIES, record.personality)
    ? record.personality
    : 'friendly';
  const teachingStyle = isOneOf(SUPPORTED_TEACHING_STYLES, record.teachingStyle)
    ? record.teachingStyle
    : 'conversational';
  const explanationLength = isOneOf(SUPPORTED_LENGTHS, record.explanationLength)
    ? record.explanationLength
    : 'balanced';
  const difficulty = isOneOf(SUPPORTED_DIFFICULTIES, record.difficulty)
    ? record.difficulty
    : 'beginner';
  const responseFormat = isOneOf(SUPPORTED_FORMATS, record.responseFormat)
    ? record.responseFormat
    : 'prose';
  const modeContext = isOneOf(SUPPORTED_MODE_CONTEXTS, record.modeContext)
    ? record.modeContext
    : 'tutor';
  const sessionFocus =
    typeof record.sessionFocus === 'string'
      ? record.sessionFocus.trim().slice(0, MAX_SESSION_FOCUS_LENGTH)
      : undefined;

  const preferredMode =
    record.preferredMode === 'demo' || record.preferredMode === 'live'
      ? record.preferredMode
      : 'live';

  const history: HistoryTurn[] = [];
  if (Array.isArray(record.history)) {
    const slice = record.history.slice(-MAX_HISTORY_TURNS);
    for (const item of slice) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      if (
        (entry.role === 'user' || entry.role === 'assistant') &&
        typeof entry.content === 'string'
      ) {
        const content = entry.content.trim().slice(0, MAX_HISTORY_ITEM_LENGTH);
        if (content) {
          history.push({ role: entry.role, content });
        }
      }
    }
  }

  return {
    data: {
      message,
      explanationLanguage,
      learningLanguage,
      subject,
      history,
      personality,
      teachingStyle,
      explanationLength,
      difficulty,
      responseFormat,
      modeContext,
      sessionFocus,
      preferredMode,
    },
  };
}

export interface CreateAppOptions {
  tutorRateLimitPerMin?: number;
  ttsRateLimitPerMin?: number;
  interpretRateLimitPerMin?: number;
}

export function createApp(options?: CreateAppOptions): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), camera=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com data:",
          "img-src 'self' data: blob:",
          "media-src 'self' blob: data:",
          "connect-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
        ].join('; ')
      );
    }
    next();
  });

  app.get('/robots.txt', (_req: Request, res: Response) => {
    res.type('text/plain; charset=utf-8').status(200).send('User-agent: *\nAllow: /\n');
  });

  // Strict origin enforcement for /api/* (no wildcard CORS)
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      if (!isAllowedApiOrigin(origin, req)) {
        res.status(403).json({
          error: 'Cross-origin API request rejected.',
          code: 'FORBIDDEN_ORIGIN',
        });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const tutorRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: options?.tutorRateLimitPerMin ?? 60,
  });

  const ttsRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: options?.ttsRateLimitPerMin ?? 60,
  });

  const ttsBurstGuard = createRateLimiter({
    windowMs: 60_000,
    maxRequests: Math.max(240, (options?.ttsRateLimitPerMin ?? 60) * 4),
  });

  const interpretRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: options?.interpretRateLimitPerMin ?? 20,
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const ttsInfo = getServerTtsProviderInfo();
    res.status(200).json({
      status: 'ok',
      service: 'speak2learn',
      version: APP_VERSION,
      aiConfigured: isGeminiConfigured(),
      mode: isGeminiConfigured() ? 'live' : 'demo',
      tts: {
        serverConfigured: ttsInfo.serverConfigured,
        provider: ttsInfo.provider,
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/status', (_req: Request, res: Response) => {
    const aiConfigured = isGeminiConfigured();
    const ttsInfo = getServerTtsProviderInfo();
    res.status(200).json({
      version: APP_VERSION,
      aiConfigured,
      mode: aiConfigured ? 'live' : 'demo',
      model: aiConfigured ? 'gemini-4-hydrogen' : 'local-demo-engine',
      tts: ttsInfo,
      languages: SUPPORTED_LANGUAGES.map(({ code, shortCode, name, nativeName, direction }) => ({
        code,
        shortCode,
        name,
        nativeName,
        direction,
      })),
      subjects: SUPPORTED_SUBJECTS,
    });
  });

  app.post('/api/tts', ttsBurstGuard, async (req: Request, res: Response, next: NextFunction) => {
    const validated = validateTtsPayload(req.body);
    if (!validated.data) {
      res.status(400).json({
        error: validated.error ?? 'Invalid TTS request.',
        code: 'BAD_REQUEST',
        available: getServerTtsProviderInfo().serverConfigured,
      });
      return;
    }

    // Serve in-memory cached audio immediately without consuming synthesis quota
    const cachedHit = getCachedServerSpeech(validated.data);
    if (cachedHit) {
      res.status(200).json({
        audioBase64: cachedHit.audioBase64,
        mimeType: cachedHit.mimeType,
        provider: cachedHit.provider,
        languageCode: cachedHit.languageCode,
        voiceName: cachedHit.voiceName,
        cached: true,
      });
      return;
    }

    // Enforce synthesis rate limit only on cache misses
    ttsRateLimiter(req, res, async () => {
      try {
        const result = await synthesizeServerSpeech(validated.data!);
        if (!result.ok) {
          if (result.status === 429) {
            res.setHeader('Retry-After', String(result.retryAfterSec ?? 15));
          }
          res.status(result.status).json({
            error: result.error,
            code: result.code,
            available: result.available,
            ...(result.retryAfterSec ? { retryAfterSec: result.retryAfterSec } : {}),
          });
          return;
        }

        res.status(200).json({
          audioBase64: result.audioBase64,
          mimeType: result.mimeType,
          provider: result.provider,
          languageCode: result.languageCode,
          voiceName: result.voiceName,
          cached: result.cached,
        });
      } catch (err) {
        next(err);
      }
    });
  });

  app.post('/api/voice-intent', tutorRateLimiter, async (req: Request, res: Response) => {
    const validated = validateVoiceIntentPayload(req.body);
    if (!validated.data) {
      res.status(400).json({
        error: validated.error ?? 'Invalid voice intent request.',
        code: 'BAD_REQUEST',
      });
      return;
    }

    const result = await resolveVoiceIntentWithGemini(validated.data);
    res.status(200).json(result);
  });

  app.post('/api/tutor', tutorRateLimiter, async (req: Request, res: Response) => {
    const validated = validateTutorPayload(req.body);
    if (!validated.data) {
      res.status(400).json({ error: validated.error ?? 'Invalid request.', code: 'BAD_REQUEST' });
      return;
    }

    const aiConfigured = isGeminiConfigured();
    if (!aiConfigured || validated.data.preferredMode === 'demo') {
      const demoResult = generateDemoTutorReply(validated.data);
      if (aiConfigured && validated.data.preferredMode === 'demo') {
        demoResult.notice =
          'Local Demonstration Mode (Selected): Responses are generated locally by the Speak2Learn Demo Tutor Engine.';
      }
      res.status(200).json(demoResult);
      return;
    }

    try {
      const liveResult = await generateLiveGeminiReply(validated.data);
      res.status(200).json(liveResult);
    } catch (error: unknown) {
      const rawMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Speak2Learn API Error]:', rawMessage);

      const isAuthError = /401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage);
      const isQuotaError = /429|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(rawMessage);
      const isUnavailable = /503|UNAVAILABLE|overloaded/i.test(rawMessage);
      const isTimeout = /timeout|ETIMEDOUT|AbortError/i.test(rawMessage);

      const status = isQuotaError
        ? 429
        : isTimeout
          ? 504
          : isUnavailable
            ? 503
            : 502;

      const code = isAuthError
        ? 'AUTH_ERROR'
        : isQuotaError
          ? 'RATE_LIMITED'
          : isTimeout
            ? 'UPSTREAM_TIMEOUT'
            : isUnavailable
              ? 'UPSTREAM_UNAVAILABLE'
              : 'UPSTREAM_ERROR';

      const userMessage = isAuthError
        ? 'The configured Gemini API key could not be verified. Please check GEMINI_API_KEY in server settings.'
        : isQuotaError
          ? 'The live AI service is currently rate-limited. Wait a moment to retry, or switch to Local Demo Mode.'
          : isTimeout
            ? 'The live AI service took too long to respond. Please try again.'
            : isUnavailable
              ? 'The live AI service is temporarily unavailable. Please try again shortly.'
              : 'The live AI service could not respond right now. Please try again in a moment.';

      if (status === 429) {
        const retryAfter =
          error instanceof GeminiUpstreamError && error.retryAfterSeconds
            ? error.retryAfterSeconds
            : 15;
        res.setHeader('Retry-After', String(retryAfter));
      }

      res.status(status).json({
        error: userMessage,
        code,
        mode: 'live',
      });
    }
  });

  app.post('/api/voice/interpret', interpretRateLimiter, async (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid interpret request.', code: 'BAD_REQUEST' });
      return;
    }
    const record = body as Record<string, unknown>;
    const transcript = typeof record.transcript === 'string' ? record.transcript.trim() : '';
    if (!transcript || transcript.length > 400) {
      res.status(400).json({
        error: 'Transcript must be between 1 and 400 characters.',
        code: 'BAD_REQUEST',
      });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(200).json({ available: false, intent: null });
      return;
    }

    const currentPage =
      typeof record.currentPage === 'string' ? record.currentPage.slice(0, 32) : 'home';
    const interfaceLanguage =
      typeof record.interfaceLanguage === 'string' && isValidLanguageCode(record.interfaceLanguage)
        ? record.interfaceLanguage
        : 'en-US';
    const explanationLanguage =
      typeof record.explanationLanguage === 'string' &&
      isValidLanguageCode(record.explanationLanguage)
        ? record.explanationLanguage
        : 'en-US';

    try {
      const { intent, cached } = await interpretAmbiguousVoiceCommand({
        transcript,
        currentPage,
        interfaceLanguage,
        explanationLanguage,
        hasActiveConversation: Boolean(record.hasActiveConversation),
        isReadingPage: Boolean(record.isReadingPage),
      });
      res.status(200).json({ available: true, intent, cached });
    } catch (error: unknown) {
      const rawMessage = error instanceof Error ? error.message : 'Unknown error';
      const isQuotaError = /429|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(rawMessage);
      if (isQuotaError) {
        res.setHeader('Retry-After', '15');
        res.status(429).json({
          error: 'Voice interpretation is temporarily rate-limited. Built-in voice commands remain available.',
          code: 'RATE_LIMITED',
        });
        return;
      }
      res.status(200).json({ available: true, intent: null });
    }
  });

  // Explicit JSON 404 guard for all unmatched /api/* routes so they NEVER fall through
  // to Vite's SPA index.html middleware or the production HTML wildcard fallback.
  app.all('/api/*', (req: Request, res: Response) => {
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.path}`,
      code: 'API_NOT_FOUND',
    });
  });

  // Handle malformed JSON payloads and unexpected API errors cleanly as JSON
  // without leaking stack traces or Express HTML error pages.
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err) {
      res.status(400).json({ error: 'Invalid JSON request body.', code: 'INVALID_JSON' });
      return;
    }
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({ error: 'Request payload is too large.', code: 'PAYLOAD_TOO_LARGE' });
      return;
    }
    if (req.path.startsWith('/api/')) {
      console.error('[Speak2Learn Unhandled API Error]:', err);
      res.status(500).json({
        error: 'An unexpected server error occurred. Please try again.',
        code: 'INTERNAL_SERVER_ERROR',
      });
      return;
    }
    next(err);
  });

  return app;
}

async function startServer(): Promise<void> {
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (!fs.existsSync(distDir)) {
      console.error('Production dist/ directory not found. Run "npm run build" first.');
      process.exit(1);
    }
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({
          error: `API endpoint not found: ${req.method} ${req.path}`,
          code: 'API_NOT_FOUND',
        });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(port, '0.0.0.0', () => {
    const modeLabel = isGeminiConfigured()
      ? 'Live Gemini AI (gemini-4-hydrogen)'
      : 'Local Demonstration Mode (no GEMINI_API_KEY configured)';
    console.log(`Speak2Learn v2.4 listening on http://0.0.0.0:${port} [${modeLabel}]`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}. Closing Speak2Learn server...`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

const isEntryPoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isEntryPoint) {
  startServer().catch((error: unknown) => {
    console.error('Failed to start Speak2Learn server:', error);
    process.exit(1);
  });
}
