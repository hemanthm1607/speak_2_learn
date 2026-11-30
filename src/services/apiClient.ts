import { translate } from '../i18n/translations.ts';
import type {
  DifficultyLevel,
  ExplanationLength,
  ResponseFormat,
  ServerStatusResponse,
  SubjectId,
  TeachingStyle,
  TtsApiResponse,
  TutorApiResponse,
  TutorModeContext,
  TutorPersonality,
} from '../types/tutor.ts';

export type ApiErrorKind =
  | 'html-response'
  | 'malformed-json'
  | 'empty-response'
  | 'http-error'
  | 'network'
  | 'timeout'
  | 'aborted';

export class ApiClientError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly code?: string;
  readonly canRetry: boolean;
  readonly suggestDemoMode: boolean;

  constructor(params: {
    message: string;
    kind: ApiErrorKind;
    status?: number;
    code?: string;
    canRetry?: boolean;
    suggestDemoMode?: boolean;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.kind = params.kind;
    this.status = params.status;
    this.code = params.code;
    this.canRetry = params.canRetry ?? true;
    this.suggestDemoMode = params.suggestDemoMode ?? false;
  }
}

export interface RequestJsonOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  interfaceLanguage?: string;
  fetchFn?: typeof fetch;
  baseUrl?: string;
}

export interface TutorRequestPayload {
  message: string;
  explanationLanguage: string;
  learningLanguage: string | null;
  subject: SubjectId;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  personality: TutorPersonality;
  teachingStyle: TeachingStyle;
  explanationLength: ExplanationLength;
  difficulty: DifficultyLevel;
  responseFormat: ResponseFormat;
  modeContext: TutorModeContext;
  sessionFocus?: string;
  preferredMode?: 'live' | 'demo';
}

export interface VoiceIntentApiResult {
  resolved: boolean;
  intentType?:
    | 'all_languages'
    | 'navigate'
    | 'read_page'
    | 'stop_speaking'
    | 'pause'
    | 'resume'
    | 'theme'
    | 'progress'
    | 'start_quiz'
    | 'ask_tutor'
    | 'none';
  languageCode?: string;
  page?: 'home' | 'tutor' | 'blint' | 'explore' | 'languages' | 'learning' | 'history' | 'settings';
  theme?: 'light' | 'dark' | 'system';
  prompt?: string;
  reason?: string;
}

function getDefaultBaseUrl(): string {
  try {
    const metaEnv = (import.meta as { env?: Record<string, string | undefined> }).env;
    const configured = metaEnv?.VITE_API_BASE_URL?.trim() ?? '';
    return configured.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function isDevEnvironment(): boolean {
  try {
    const metaEnv = (import.meta as { env?: Record<string, unknown> }).env;
    return Boolean(metaEnv?.DEV);
  } catch {
    return false;
  }
}

function looksLikeHtml(text: string, contentType: string): boolean {
  const ct = contentType.toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml+xml')) {
    return true;
  }
  const trimmed = text.trimStart().toLowerCase();
  return (
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<head') ||
    trimmed.startsWith('<body')
  );
}

function mapHttpErrorMessage(
  status: number,
  serverMessage: string | undefined,
  interfaceLanguage: string
): { message: string; suggestDemoMode: boolean; canRetry: boolean } {
  const isEnglish = !interfaceLanguage || interfaceLanguage.startsWith('en');
  if (status === 400) {
    return {
      message: isEnglish && serverMessage ? serverMessage : translate(interfaceLanguage, 'errors.badRequest'),
      suggestDemoMode: false,
      canRetry: false,
    };
  }
  if (status === 404) {
    return {
      message: translate(interfaceLanguage, 'errors.notFound'),
      suggestDemoMode: true,
      canRetry: true,
    };
  }
  if (status === 413) {
    return {
      message: translate(interfaceLanguage, 'errors.payloadTooLarge'),
      suggestDemoMode: false,
      canRetry: false,
    };
  }
  if (status === 429) {
    return {
      message: isEnglish && serverMessage ? serverMessage : translate(interfaceLanguage, 'errors.rateLimited'),
      suggestDemoMode: true,
      canRetry: true,
    };
  }
  if (status === 502 || status === 503) {
    return {
      message: isEnglish && serverMessage ? serverMessage : translate(interfaceLanguage, 'errors.upstreamUnavailable'),
      suggestDemoMode: true,
      canRetry: true,
    };
  }
  if (status === 504) {
    return {
      message: translate(interfaceLanguage, 'errors.timeout'),
      suggestDemoMode: true,
      canRetry: true,
    };
  }
  return {
    message: isEnglish && serverMessage ? serverMessage : translate(interfaceLanguage, 'errors.serverError'),
    suggestDemoMode: status >= 500,
    canRetry: true,
  };
}

/**
 * Hardened JSON API client:
 * - Always reads raw text first (never blindly calls response.json())
 * - Detects HTML responses (e.g. SPA fallback / proxy error pages) cleanly
 * - Handles empty bodies, malformed JSON, timeouts, network failures, and HTTP status codes
 * - Returns localized, user-friendly ApiClientError instances without exposing raw HTML/stacks
 */
export async function requestJson<T>(
  endpoint: string,
  options: RequestJsonOptions = {}
): Promise<T> {
  const {
    method = 'GET',
    body,
    signal,
    timeoutMs = 30_000,
    interfaceLanguage = 'en-US',
    fetchFn = globalThis.fetch,
    baseUrl = getDefaultBaseUrl(),
  } = options;

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${normalizedEndpoint}`;

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort();
  };
  if (signal) {
    if (signal.aborted) {
      throw new ApiClientError({
        message: 'Request cancelled.',
        kind: 'aborted',
        canRetry: true,
      });
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetchFn(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') ?? '';
    const rawText = await response.text();

    // 1. Detect accidental HTML responses (SPA fallback, gateway HTML error page, wrong proxy)
    if (looksLikeHtml(rawText, contentType)) {
      if (isDevEnvironment()) {
        console.error('[Speak2Learn apiClient] Expected JSON but received HTML:', {
          url,
          status: response.status,
          contentType,
          preview: rawText.slice(0, 140),
        });
      }
      throw new ApiClientError({
        message: translate(interfaceLanguage, 'errors.htmlResponse'),
        kind: 'html-response',
        status: response.status,
        canRetry: true,
        suggestDemoMode: true,
      });
    }

    // 2. Detect empty bodies
    if (!rawText.trim()) {
      if (!response.ok) {
        const mapped = mapHttpErrorMessage(response.status, undefined, interfaceLanguage);
        throw new ApiClientError({
          message: mapped.message,
          kind: 'http-error',
          status: response.status,
          canRetry: mapped.canRetry,
          suggestDemoMode: mapped.suggestDemoMode,
        });
      }
      throw new ApiClientError({
        message: translate(interfaceLanguage, 'errors.emptyResponse'),
        kind: 'empty-response',
        status: response.status,
        canRetry: true,
        suggestDemoMode: false,
      });
    }

    // 3. Parse JSON safely
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      if (isDevEnvironment()) {
        console.error('[Speak2Learn apiClient] Malformed JSON response:', {
          url,
          status: response.status,
          contentType,
          preview: rawText.slice(0, 140),
        });
      }
      if (!response.ok) {
        const mapped = mapHttpErrorMessage(response.status, undefined, interfaceLanguage);
        throw new ApiClientError({
          message: mapped.message,
          kind: 'http-error',
          status: response.status,
          canRetry: mapped.canRetry,
          suggestDemoMode: mapped.suggestDemoMode,
        });
      }
      throw new ApiClientError({
        message: translate(interfaceLanguage, 'errors.malformedJson'),
        kind: 'malformed-json',
        status: response.status,
        canRetry: true,
        suggestDemoMode: false,
      });
    }

    // 4. Handle structured non-2xx JSON API errors
    if (!response.ok) {
      const errObj =
        parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      const serverMessage =
        typeof errObj?.error === 'string' ? errObj.error.trim() : undefined;
      const serverCode =
        typeof errObj?.code === 'string' ? errObj.code : undefined;

      const mapped = mapHttpErrorMessage(response.status, serverMessage, interfaceLanguage);
      throw new ApiClientError({
        message: mapped.message,
        kind: 'http-error',
        status: response.status,
        code: serverCode,
        canRetry: mapped.canRetry,
        suggestDemoMode: mapped.suggestDemoMode,
      });
    }

    return parsed as T;
  } catch (error: unknown) {
    if (error instanceof ApiClientError) {
      throw error;
    }

    const isAbort =
      error instanceof DOMException
        ? error.name === 'AbortError'
        : error instanceof Error && error.name === 'AbortError';

    if (isAbort) {
      if (timedOut) {
        throw new ApiClientError({
          message: translate(interfaceLanguage, 'errors.timeout'),
          kind: 'timeout',
          canRetry: true,
          suggestDemoMode: true,
        });
      }
      throw new ApiClientError({
        message: 'Request cancelled.',
        kind: 'aborted',
        canRetry: true,
      });
    }

    if (isDevEnvironment()) {
      console.error('[Speak2Learn apiClient] Network error:', error);
    }

    throw new ApiClientError({
      message: translate(interfaceLanguage, 'errors.network'),
      kind: 'network',
      canRetry: true,
      suggestDemoMode: true,
    });
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export const apiClient = {
  getStatus(options?: { interfaceLanguage?: string; signal?: AbortSignal; fetchFn?: typeof fetch }) {
    return requestJson<ServerStatusResponse>('/api/status', {
      method: 'GET',
      timeoutMs: 10_000,
      interfaceLanguage: options?.interfaceLanguage,
      signal: options?.signal,
      fetchFn: options?.fetchFn,
    });
  },

  sendTutorMessage(
    payload: TutorRequestPayload,
    options?: { interfaceLanguage?: string; signal?: AbortSignal; fetchFn?: typeof fetch; timeoutMs?: number }
  ) {
    return requestJson<TutorApiResponse>('/api/tutor', {
      method: 'POST',
      body: payload,
      timeoutMs: options?.timeoutMs ?? 30_000,
      interfaceLanguage: options?.interfaceLanguage,
      signal: options?.signal,
      fetchFn: options?.fetchFn,
    });
  },

  synthesizeSpeech(
    payload: { text: string; languageCode: string; rate?: number; pitch?: number },
    options?: { interfaceLanguage?: string; signal?: AbortSignal; fetchFn?: typeof fetch; timeoutMs?: number }
  ) {
    return requestJson<TtsApiResponse>('/api/tts', {
      method: 'POST',
      body: payload,
      timeoutMs: options?.timeoutMs ?? 20_000,
      interfaceLanguage: options?.interfaceLanguage,
      signal: options?.signal,
      fetchFn: options?.fetchFn,
    });
  },

  resolveVoiceIntent(
    payload: { transcript: string; currentPage: string; interfaceLanguage: string },
    options?: { interfaceLanguage?: string; signal?: AbortSignal; fetchFn?: typeof fetch; timeoutMs?: number }
  ) {
    return requestJson<VoiceIntentApiResult>('/api/voice-intent', {
      method: 'POST',
      body: payload,
      timeoutMs: options?.timeoutMs ?? 4500,
      interfaceLanguage: options?.interfaceLanguage,
      signal: options?.signal,
      fetchFn: options?.fetchFn,
    });
  },
};
