import { getLanguageOption } from '../data/languages.ts';
import { apiClient, ApiClientError } from '../services/apiClient.ts';
import type { TtsApiResponse } from '../types/tutor.ts';

export type VoicePlaybackTier =
  | 'native-browser'
  | 'multilingual-browser'
  | 'server-tts'
  | 'offline-fallback';

export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI: string;
  localService?: boolean;
  default?: boolean;
}

export interface VoiceMatchResult {
  voice: VoiceLike | null;
  tier: VoicePlaybackTier;
  exactOrPrefixMatch: boolean;
  isPreferredOverride: boolean;
  reason: string;
}

export interface SpeechSynthesisLike {
  speaking: boolean;
  pending: boolean;
  paused: boolean;
  getVoices: () => VoiceLike[];
  speak: (utterance: SpeechSynthesisUtteranceLike) => void;
  cancel: () => void;
  pause: () => void;
  resume: () => void;
  addEventListener?: (event: string, listener: () => void) => void;
  removeEventListener?: (event: string, listener: () => void) => void;
  onvoiceschanged?: (() => void) | null;
}

export interface SpeechSynthesisUtteranceLike {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voice: VoiceLike | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event?: { error?: string }) => void) | null;
}

export interface AudioElementLike {
  src: string;
  playbackRate: number;
  volume: number;
  paused: boolean;
  currentTime: number;
  onplay: (() => void) | null;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  play: () => Promise<void> | void;
  pause: () => void;
  load?: () => void;
}

export interface VoiceDiagnostics {
  browserSpeechSupported: boolean;
  totalBrowserVoices: number;
  tamilBrowserVoices: Array<{ name: string; lang: string; voiceURI: string }>;
  targetLanguage: string;
  resolvedBrowserTier: VoicePlaybackTier;
  matchedVoiceName: string | null;
  matchedVoiceLang: string | null;
  serverTtsConfigured: boolean;
  serverTtsProvider: string;
  lastPlaybackTier: VoicePlaybackTier | null;
  lastProviderLabel: string | null;
  lastError: string | null;
}

export interface SpeakSegment {
  text: string;
  languageCode: string;
}

export interface SpeakOptions {
  text: string;
  languageCode: string;
  messageId?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  preferredVoiceURI?: string;
  interfaceLanguage?: string;
  resumeHandsFreeAfter?: boolean;
}

export type SpeakSegmentsOptions = Omit<SpeakOptions, 'text' | 'languageCode'>;

export interface VoiceEngineCallbacks {
  onStateChange?: (state: {
    isSpeaking: boolean;
    isPaused: boolean;
    isLoadingAudio: boolean;
    speakingMessageId: string | null;
    activeTier: VoicePlaybackTier | null;
    providerLabel: string | null;
  }) => void;
  onWarning?: (warning: string | null) => void;
  onComplete?: (meta: {
    sessionId: number;
    tier: VoicePlaybackTier;
    resumeHandsFreeAfter: boolean;
  }) => void;
}

export interface VoiceEngineDependencies {
  getSynthesis?: () => SpeechSynthesisLike | null;
  createUtterance?: (text: string) => SpeechSynthesisUtteranceLike;
  createAudioElement?: () => AudioElementLike;
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
  synthesizeServerSpeech?: (
    payload: { text: string; languageCode: string; rate?: number; pitch?: number },
    options?: { interfaceLanguage?: string; signal?: AbortSignal }
  ) => Promise<TtsApiResponse>;
  voiceLoadTimeoutMs?: number;
  chunkWatchdogMs?: number;
  cancelDelayMs?: number;
}

const NATIVE_VOICE_NAME_HINTS: Record<string, string[]> = {
  ta: ['tamil', 'தமிழ்', 'valluvar', 'pallavi', 'kani', 'kumar', 'shruti-ta'],
  hi: ['hindi', 'हिन्दी', 'हिंदी', 'lekha', 'kalpana', 'hemant', 'swara', 'madhur'],
  ja: ['japanese', '日本語', 'kyoko', 'otoya', 'haruka', 'nanami', 'keita'],
  ar: ['arabic', 'العربية', 'maged', 'tarik', 'hoda', 'naayf', 'zariyah'],
};

const MULTILINGUAL_NEURAL_PATTERNS = [
  /multilingual\s*(?:online|natural|neural)?/i,
  /\bmulti[- ]?lingual\b/i,
];

const STRICT_NON_LATIN_PREFIXES = new Set(['ta', 'hi', 'ja', 'ar']);

export function normalizeBcp47(lang: string): string {
  return lang.trim().replace(/_/g, '-').toLowerCase();
}

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/**
 * Normalizes Tamil & multilingual Unicode text (NFC), strips markdown/code formatting,
 * and cleans mixed Tamil + English parenthetical phrasing for natural speech synthesis.
 */
export function prepareSpeechText(raw: string): string {
  if (!raw || typeof raw !== 'string' || !raw.trim()) return '';
  const cleaned = raw
    .normalize('NFC')
    .replace(/```[\s\S]*?```/g, ' code example ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/<[^>]+>/g, ' ')
    // Make mixed Tamil + English parentheticals like "இயற்பியல் (Physics)" pause naturally
    .replace(/([\u0B80-\u0BFF])\s*\(([A-Za-z0-9\s\-.,'"+=/]+)\)/g, '$1, $2,')
    .replace(/\r?\n+/g, '. ')
    .replace(/\.\s*\./g, '.')
    .replace(/\s+/g, ' ')
    .trim();

  return /[\p{L}\p{N}]/u.test(cleaned) ? cleaned : '';
}

/**
 * Splits cleaned speech text into browser-safe sentence chunks without breaking
 * Tamil Unicode clusters or mid-word boundaries.
 */
export function splitSpeechChunks(text: string, maxLen = 175): string[] {
  const cleaned = prepareSpeechText(text);
  if (!cleaned) return [];

  const sentences = cleaned.split(/(?<=[.!?।。؟;])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;

    if ((current ? `${current} ${trimmed}` : trimmed).length <= maxLen) {
      current = current ? `${current} ${trimmed}` : trimmed;
      continue;
    }

    if (current) {
      chunks.push(current);
      current = '';
    }

    if (trimmed.length <= maxLen) {
      current = trimmed;
      continue;
    }

    // Word-level safe split for long clauses
    const words = trimmed.split(/\s+/);
    let sub = '';
    for (const word of words) {
      if (!word) continue;
      if ((sub ? `${sub} ${word}` : word).length <= maxLen) {
        sub = sub ? `${sub} ${word}` : word;
      } else {
        if (sub) chunks.push(sub);
        sub = word;
      }
    }
    current = sub;
  }

  if (current) {
    chunks.push(current);
  }

  return chunks;
}

function voiceMatchesLanguageTag(voiceLang: string, normalizedTarget: string, prefix: string): boolean {
  const vLang = normalizeBcp47(voiceLang);
  if (!vLang) return false;
  return vLang === normalizedTarget || vLang.startsWith(`${prefix}-`) || vLang === prefix;
}

function voiceMatchesNativeNameSafely(voice: VoiceLike, prefix: string): boolean {
  const hints = NATIVE_VOICE_NAME_HINTS[prefix];
  if (!hints) return false;
  const vLang = normalizeBcp47(voice.lang);
  // NEVER claim a voice explicitly tagged as English/French/etc. is a native Tamil voice
  if (vLang && vLang !== 'und' && vLang !== 'mul' && !vLang.startsWith(prefix)) {
    return false;
  }
  const lowerName = voice.name.toLowerCase();
  return hints.some((hint) => lowerName.includes(hint));
}

function isVerifiedMultilingualNeuralVoice(voice: VoiceLike): boolean {
  const name = voice.name ?? '';
  const vLang = normalizeBcp47(voice.lang ?? '');
  if (vLang === 'mul') return true;
  return MULTILINGUAL_NEURAL_PATTERNS.some((pattern) => pattern.test(name));
}

/**
 * Authoritative 4-Tier Browser Voice Resolver (Tier 1 & Tier 2).
 * - Tier 1 (native-browser): Exact BCP-47 (ta-IN) -> prefix/base (ta, ta-LK, ta-MY, ta-SG) -> verified native name.
 * - Tier 2 (multilingual-browser): Verified neural multilingual voice explicitly marked Multilingual.
 * - Otherwise returns tier 'server-tts' with voice=null so the Voice Engine invokes POST /api/tts.
 * NEVER mislabels an English voice as a native Tamil voice!
 */
export function resolveBrowserVoice(
  voices: VoiceLike[],
  targetLang: string,
  preferredVoiceURI?: string
): VoiceMatchResult {
  if (!voices || voices.length === 0) {
    return {
      voice: null,
      tier: 'server-tts',
      exactOrPrefixMatch: false,
      isPreferredOverride: false,
      reason: 'No browser voices detected yet.',
    };
  }

  const normalizedTarget = normalizeBcp47(targetLang);
  const prefix = normalizedTarget.split('-')[0];

  // Priority 1a: Explicit user-selected voice URI (only if language-compatible)
  if (preferredVoiceURI) {
    const preferred = voices.find((v) => v.voiceURI === preferredVoiceURI);
    if (preferred) {
      if (
        voiceMatchesLanguageTag(preferred.lang, normalizedTarget, prefix) ||
        voiceMatchesNativeNameSafely(preferred, prefix)
      ) {
        return {
          voice: preferred,
          tier: 'native-browser',
          exactOrPrefixMatch: true,
          isPreferredOverride: true,
          reason: `Matched preferred native voice (${preferred.name}).`,
        };
      }
      if (isVerifiedMultilingualNeuralVoice(preferred)) {
        return {
          voice: preferred,
          tier: 'multilingual-browser',
          exactOrPrefixMatch: false,
          isPreferredOverride: true,
          reason: `Matched preferred multilingual neural voice (${preferred.name}).`,
        };
      }
    }
  }

  // Priority 1b: Exact BCP-47 match (prefer localService or non-eSpeak high quality)
  const exactMatches = voices.filter((v) => normalizeBcp47(v.lang) === normalizedTarget);
  if (exactMatches.length > 0) {
    const chosen =
      exactMatches.find((v) => /neural|natural|google|microsoft|apple|pallavi|valluvar/i.test(v.name)) ??
      exactMatches[0];
    return {
      voice: chosen,
      tier: 'native-browser',
      exactOrPrefixMatch: true,
      isPreferredOverride: false,
      reason: `Matched exact native ${normalizedTarget} voice (${chosen.name}).`,
    };
  }

  // Priority 1c: Prefix or base language match (ta, ta-LK, ta-MY, ta-SG)
  const prefixMatches = voices.filter((v) => voiceMatchesLanguageTag(v.lang, normalizedTarget, prefix));
  if (prefixMatches.length > 0) {
    const chosen =
      prefixMatches.find((v) => /neural|natural|google|microsoft|apple|pallavi|valluvar/i.test(v.name)) ??
      prefixMatches[0];
    return {
      voice: chosen,
      tier: 'native-browser',
      exactOrPrefixMatch: true,
      isPreferredOverride: false,
      reason: `Matched native ${prefix} regional voice (${chosen.name} · ${chosen.lang}).`,
    };
  }

  // Priority 1d: Safe native voice name match (only if lang isn't an incompatible language)
  const nameMatch = voices.find((v) => voiceMatchesNativeNameSafely(v, prefix));
  if (nameMatch) {
    return {
      voice: nameMatch,
      tier: 'native-browser',
      exactOrPrefixMatch: true,
      isPreferredOverride: false,
      reason: `Matched native voice by name (${nameMatch.name}).`,
    };
  }

  // Priority 2: Verified multilingual neural browser voice (never plain English voices!)
  const multilingualVoice = voices.find((v) => isVerifiedMultilingualNeuralVoice(v));
  if (multilingualVoice) {
    return {
      voice: multilingualVoice,
      tier: 'multilingual-browser',
      exactOrPrefixMatch: false,
      isPreferredOverride: false,
      reason: `Using verified multilingual browser voice (${multilingualVoice.name}).`,
    };
  }

  // Priority 3: Defer to server-side TTS (do NOT fall back to English voices for Tamil/Hindi/Japanese/Arabic)
  return {
    voice: null,
    tier: 'server-tts',
    exactOrPrefixMatch: false,
    isPreferredOverride: false,
    reason: `No native or multilingual browser voice for ${targetLang}; routing to server-side TTS.`,
  };
}

/**
 * Waits for browser speechSynthesis.getVoices() to populate via `voiceschanged`
 * with a bounded timeout so cold-start browsers don't miss installed Tamil voices.
 */
export async function waitForBrowserVoices(
  synth: SpeechSynthesisLike | null,
  timeoutMs = 800
): Promise<VoiceLike[]> {
  if (!synth) return [];
  const immediate = synth.getVoices();
  if (immediate.length > 0) return immediate;

  if (timeoutMs <= 0) return [];

  return new Promise<VoiceLike[]>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (typeof synth.removeEventListener === 'function') {
        synth.removeEventListener('voiceschanged', onVoicesChanged);
      } else if (synth.onvoiceschanged === onVoicesChanged) {
        synth.onvoiceschanged = null;
      }
      resolve(synth.getVoices());
    };

    const onVoicesChanged = () => {
      if (synth.getVoices().length > 0) {
        finish();
      }
    };

    const timer = setTimeout(finish, timeoutMs);
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', onVoicesChanged);
    } else {
      synth.onvoiceschanged = onVoicesChanged;
    }
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binaryString =
    typeof atob === 'function'
      ? atob(base64)
      : Buffer.from(base64, 'base64').toString('binary');
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function unlockBrowserAudioContext(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    void ctx.close().catch(() => {});
  } catch {
    // Ignore AudioContext unlock issues in restricted environments
  }
}

export class VoiceEngine {
  private readonly deps: Required<
    Pick<
      VoiceEngineDependencies,
      | 'getSynthesis'
      | 'createUtterance'
      | 'createAudioElement'
      | 'createObjectURL'
      | 'revokeObjectURL'
      | 'synthesizeServerSpeech'
      | 'voiceLoadTimeoutMs'
      | 'chunkWatchdogMs'
      | 'cancelDelayMs'
    >
  >;

  private readonly callbacks: VoiceEngineCallbacks;
  private sessionId = 0;
  private isSpeaking = false;
  private isPaused = false;
  private isLoadingAudio = false;
  private speakingMessageId: string | null = null;
  private activeTier: VoicePlaybackTier | null = null;
  private lastPlaybackTier: VoicePlaybackTier | null = null;
  private lastProviderLabel: string | null = null;
  private lastError: string | null = null;
  private lastSpokenRequest: SpeakOptions | null = null;
  private lastSpokenSegments: { segments: SpeakSegment[]; options: SpeakSegmentsOptions } | null = null;

  // Retain active utterances to prevent Chromium/WebKit GC from dropping onend callbacks
  private readonly activeUtterances = new Set<SpeechSynthesisUtteranceLike>();
  private activeAudio: AudioElementLike | null = null;
  private activeObjectUrl: string | null = null;
  private activeServerAbort: AbortController | null = null;
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private restartWatchdogFn: (() => void) | null = null;
  private pendingResumeFn: (() => void) | null = null;
  private keepAliveInterval: ReturnType<typeof setInterval> | null = null;
  private cancelDelayTimer: ReturnType<typeof setTimeout> | null = null;

  // Client-side bounded cache for server-synthesized audio (instant Replay)
  private readonly clientAudioCache = new Map<
    string,
    { audioBase64: string; mimeType: 'audio/wav' | 'audio/mpeg'; provider: string; voiceName: string }
  >();

  constructor(callbacks: VoiceEngineCallbacks = {}, deps: VoiceEngineDependencies = {}) {
    this.callbacks = callbacks;
    this.deps = {
      getSynthesis:
        deps.getSynthesis ??
        (() =>
          typeof window !== 'undefined' && 'speechSynthesis' in window
            ? (window.speechSynthesis as unknown as SpeechSynthesisLike)
            : null),
      createUtterance:
        deps.createUtterance ??
        ((text: string) =>
          new SpeechSynthesisUtterance(text) as unknown as SpeechSynthesisUtteranceLike),
      createAudioElement:
        deps.createAudioElement ??
        (() => new Audio() as unknown as AudioElementLike),
      createObjectURL:
        deps.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob)),
      revokeObjectURL:
        deps.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url)),
      synthesizeServerSpeech:
        deps.synthesizeServerSpeech ??
        ((payload, options) => apiClient.synthesizeSpeech(payload, options)),
      voiceLoadTimeoutMs: deps.voiceLoadTimeoutMs ?? 750,
      chunkWatchdogMs: deps.chunkWatchdogMs ?? 25_000,
      cancelDelayMs: deps.cancelDelayMs ?? 20,
    };
  }

  private emitState(): void {
    this.callbacks.onStateChange?.({
      isSpeaking: this.isSpeaking,
      isPaused: this.isPaused,
      isLoadingAudio: this.isLoadingAudio,
      speakingMessageId: this.speakingMessageId,
      activeTier: this.activeTier,
      providerLabel: this.lastProviderLabel,
    });
  }

  private clearTimers(): void {
    if (this.watchdogTimer !== null) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (this.keepAliveInterval !== null) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }
    if (this.cancelDelayTimer !== null) {
      clearTimeout(this.cancelDelayTimer);
      this.cancelDelayTimer = null;
    }
  }

  private cleanupAudioElement(): void {
    if (this.activeAudio) {
      this.activeAudio.onplay = null;
      this.activeAudio.onended = null;
      this.activeAudio.onerror = null;
      try {
        this.activeAudio.pause();
        this.activeAudio.src = '';
      } catch {
        // Ignore cleanup errors
      }
      this.activeAudio = null;
    }
    if (this.activeObjectUrl) {
      try {
        this.deps.revokeObjectURL(this.activeObjectUrl);
      } catch {
        // Ignore revoke errors
      }
      this.activeObjectUrl = null;
    }
  }

  public stop(): void {
    this.sessionId += 1;
    this.clearTimers();
    this.restartWatchdogFn = null;
    this.pendingResumeFn = null;

    if (this.activeServerAbort) {
      this.activeServerAbort.abort();
      this.activeServerAbort = null;
    }

    this.cleanupAudioElement();
    this.activeUtterances.clear();

    const synth = this.deps.getSynthesis();
    if (synth && (synth.speaking || synth.pending || synth.paused)) {
      try {
        synth.cancel();
      } catch {
        // Ignore browser cancel exceptions
      }
    }

    this.isSpeaking = false;
    this.isPaused = false;
    this.isLoadingAudio = false;
    this.speakingMessageId = null;
    this.activeTier = null;
    this.emitState();
  }

  public pause(): boolean {
    if (!this.isSpeaking || this.isPaused) return false;

    // Suspend watchdog while paused so long pauses never trigger a false timeout
    if (this.watchdogTimer !== null) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }

    if (this.activeTier === 'server-tts' && this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.isPaused = true;
        this.emitState();
        return true;
      } catch {
        return false;
      }
    }

    const synth = this.deps.getSynthesis();
    if (synth) {
      try {
        synth.pause();
        this.isPaused = true;
        this.emitState();
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public resume(): boolean {
    if (!this.isPaused) return false;

    if (this.activeTier === 'server-tts' && this.activeAudio) {
      try {
        void Promise.resolve(this.activeAudio.play()).catch(() => {});
        this.isPaused = false;
        this.emitState();
        const pending = this.pendingResumeFn;
        this.pendingResumeFn = null;
        if (pending) pending();
        return true;
      } catch {
        return false;
      }
    }

    const synth = this.deps.getSynthesis();
    if (synth) {
      try {
        synth.resume();
        this.isPaused = false;
        this.emitState();
        this.restartWatchdogFn?.();
        const pending = this.pendingResumeFn;
        this.pendingResumeFn = null;
        if (pending) pending();
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public async replayLast(): Promise<VoicePlaybackTier | null> {
    if (this.lastSpokenSegments) {
      return this.speakSegments(this.lastSpokenSegments.segments, this.lastSpokenSegments.options);
    }
    if (!this.lastSpokenRequest) return null;
    return this.speak(this.lastSpokenRequest);
  }

  public getDiagnostics(
    targetLanguage: string,
    serverTtsConfigured: boolean,
    serverTtsProvider: string,
    preferredVoiceURI?: string
  ): VoiceDiagnostics {
    const synth = this.deps.getSynthesis();
    const voices = synth ? synth.getVoices() : [];
    const tamilBrowserVoices = voices
      .filter((v) => {
        const lang = normalizeBcp47(v.lang);
        return lang === 'ta' || lang.startsWith('ta-') || voiceMatchesNativeNameSafely(v, 'ta');
      })
      .map((v) => ({ name: v.name, lang: v.lang, voiceURI: v.voiceURI }));

    const resolved = resolveBrowserVoice(voices, targetLanguage, preferredVoiceURI);
    const effectiveTier: VoicePlaybackTier =
      resolved.tier === 'server-tts' && !serverTtsConfigured ? 'offline-fallback' : resolved.tier;

    return {
      browserSpeechSupported: synth !== null,
      totalBrowserVoices: voices.length,
      tamilBrowserVoices,
      targetLanguage,
      resolvedBrowserTier: effectiveTier,
      matchedVoiceName: resolved.voice?.name ?? null,
      matchedVoiceLang: resolved.voice?.lang ?? null,
      serverTtsConfigured,
      serverTtsProvider,
      lastPlaybackTier: this.lastPlaybackTier,
      lastProviderLabel: this.lastProviderLabel,
      lastError: this.lastError,
    };
  }

  public async speak(options: SpeakOptions): Promise<VoicePlaybackTier> {
    const cleaned = prepareSpeechText(options.text);
    if (!cleaned) {
      this.callbacks.onWarning?.(null);
      return 'offline-fallback';
    }

    this.lastSpokenSegments = null;
    this.lastSpokenRequest = { ...options };
    this.stop();
    const currentSession = this.sessionId;
    return this.playSingleSegment(cleaned, options, currentSession, true);
  }

  /**
   * Speaks an ordered sequence of language-tagged segments without overlap, switching
   * browser/server voices cleanly between languages (used by Read This Page).
   */
  public async speakSegments(
    segments: SpeakSegment[],
    options: SpeakSegmentsOptions = {}
  ): Promise<VoicePlaybackTier> {
    const cleanedSegments = segments
      .map((seg) => ({
        text: prepareSpeechText(seg.text),
        languageCode: seg.languageCode || 'en-US',
      }))
      .filter((seg) => seg.text.length > 0);

    if (cleanedSegments.length === 0) {
      this.callbacks.onWarning?.(null);
      return 'offline-fallback';
    }

    this.lastSpokenRequest = null;
    this.lastSpokenSegments = {
      segments: cleanedSegments,
      options: { ...options },
    };

    this.stop();
    const currentSession = this.sessionId;
    this.callbacks.onWarning?.(null);
    this.lastError = null;

    let finalTier: VoicePlaybackTier = 'offline-fallback';
    let playedAny = false;

    for (let i = 0; i < cleanedSegments.length; i += 1) {
      if (this.sessionId !== currentSession) {
        return finalTier;
      }

      // If user paused between segments, wait until resumed or stopped
      if (this.isPaused) {
        await new Promise<void>((resolve) => {
          this.pendingResumeFn = resolve;
        });
        if (this.sessionId !== currentSession) {
          return finalTier;
        }
      }

      const seg = cleanedSegments[i];
      const isLastSegment = i === cleanedSegments.length - 1;
      const tier = await this.playSingleSegment(
        seg.text,
        {
          ...options,
          text: seg.text,
          languageCode: seg.languageCode,
          resumeHandsFreeAfter: isLastSegment ? options.resumeHandsFreeAfter : false,
        },
        currentSession,
        isLastSegment
      );

      if (tier !== 'offline-fallback') {
        playedAny = true;
        finalTier = tier;
      }
    }

    if (this.sessionId === currentSession) {
      this.clearTimers();
      this.restartWatchdogFn = null;
      this.pendingResumeFn = null;
      this.isSpeaking = false;
      this.isPaused = false;
      this.isLoadingAudio = false;
      this.speakingMessageId = null;
      this.activeTier = null;
      this.emitState();
    }

    return playedAny ? finalTier : 'offline-fallback';
  }

  private async playSingleSegment(
    cleaned: string,
    options: SpeakOptions,
    currentSession: number,
    isFinalSegment: boolean
  ): Promise<VoicePlaybackTier> {
    const rate = clampNumber(options.rate ?? 1.0, 0.5, 2.0, 1.0);
    const pitch = clampNumber(options.pitch ?? 1.0, 0.5, 1.5, 1.0);
    const volume = clampNumber(options.volume ?? 1.0, 0.0, 1.0, 1.0);
    const langMeta = getLanguageOption(options.languageCode);
    const prefix = normalizeBcp47(options.languageCode).split('-')[0];

    this.callbacks.onWarning?.(null);
    this.lastError = null;

    const synth = this.deps.getSynthesis();
    const voices = await waitForBrowserVoices(synth, this.deps.voiceLoadTimeoutMs);
    if (this.sessionId !== currentSession) {
      return 'offline-fallback';
    }

    const resolved = resolveBrowserVoice(voices, options.languageCode, options.preferredVoiceURI);

    // Priority 1 (Native Browser Voice) or Priority 2 (Verified Multilingual Browser Voice)
    if (
      synth &&
      resolved.voice &&
      (resolved.tier === 'native-browser' || resolved.tier === 'multilingual-browser')
    ) {
      const browserSucceeded = await this.speakViaBrowserSynthesis({
        synth,
        chunks: splitSpeechChunks(cleaned),
        voice: resolved.voice,
        langCode: options.languageCode,
        rate,
        pitch,
        volume,
        tier: resolved.tier,
        messageId: options.messageId ?? null,
        sessionId: currentSession,
        resumeHandsFreeAfter: Boolean(options.resumeHandsFreeAfter),
        emitCompleteOnEnd: isFinalSegment,
      });

      if (browserSucceeded) {
        return resolved.tier;
      }
      if (this.sessionId !== currentSession) {
        return resolved.tier;
      }
      // Browser synthesis errored mid-playback -> fall through to Priority 3 Server TTS!
    }

    // Priority 3: Authoritative Server-Side TTS (Gemini TTS / Google Cloud TTS via POST /api/tts)
    // Split long text into server-safe chunks so long pages are never silently truncated.
    const serverChunks = splitSpeechChunks(cleaned, 900);
    let serverPlayedAny = false;
    let lastServerOutcome: { played: boolean; reason: string; errorMessage?: string } = {
      played: false,
      reason: 'empty text',
    };

    for (let idx = 0; idx < serverChunks.length; idx += 1) {
      if (this.sessionId !== currentSession) {
        return 'offline-fallback';
      }
      const isLastChunk = isFinalSegment && idx === serverChunks.length - 1;
      const chunkOutcome = await this.speakViaServerTts({
        text: serverChunks[idx],
        languageCode: options.languageCode,
        rate,
        pitch,
        volume,
        messageId: options.messageId ?? null,
        interfaceLanguage: options.interfaceLanguage,
        sessionId: currentSession,
        resumeHandsFreeAfter: isLastChunk ? Boolean(options.resumeHandsFreeAfter) : false,
        emitCompleteOnEnd: isLastChunk,
      });
      lastServerOutcome = chunkOutcome;
      if (chunkOutcome.played) {
        serverPlayedAny = true;
      } else {
        break;
      }
    }

    if (serverPlayedAny && lastServerOutcome.played) {
      return 'server-tts';
    }

    if (this.sessionId !== currentSession) {
      return 'offline-fallback';
    }

    // For Latin-script languages where server TTS is unconfigured and browser has speechSynthesis
    // (e.g. Spanish/French/German with a default browser voice), allow best-effort browser playback
    // with a transparent notice — NEVER do this for Tamil, Hindi, Japanese, or Arabic!
    if (synth && !STRICT_NON_LATIN_PREFIXES.has(prefix) && voices.length > 0) {
      this.callbacks.onWarning?.(
        `No dedicated ${langMeta.name} (${options.languageCode}) voice was found; using default browser speech.`
      );
      const bestEffortOk = await this.speakViaBrowserSynthesis({
        synth,
        chunks: splitSpeechChunks(cleaned),
        voice: null,
        langCode: options.languageCode,
        rate,
        pitch,
        volume,
        tier: 'multilingual-browser',
        messageId: options.messageId ?? null,
        sessionId: currentSession,
        resumeHandsFreeAfter: Boolean(options.resumeHandsFreeAfter),
        emitCompleteOnEnd: isFinalSegment,
      });
      if (bestEffortOk) {
        return 'multilingual-browser';
      }
    }

    // Priority 4: Honest Offline Fallback (never fake audio, never stuck in Speaking state)
    if (isFinalSegment) {
      this.isSpeaking = false;
      this.isPaused = false;
      this.isLoadingAudio = false;
      this.speakingMessageId = null;
      this.activeTier = null;
    }
    this.lastPlaybackTier = 'offline-fallback';
    this.lastProviderLabel = 'Offline text fallback';
    this.lastError =
      lastServerOutcome.errorMessage ??
      `No native ${langMeta.name} (${options.languageCode}) voice is installed in this browser and server TTS is unavailable.`;
    this.emitState();

    const guidance =
      langMeta.shortCode === 'ta'
        ? `Tamil audio could not play automatically: this browser has no native Tamil (ta-IN) voice pack and server-side Tamil TTS is currently unavailable (${lastServerOutcome.reason}). Full Tamil text is displayed — configure GEMINI_API_KEY on the server or install a Tamil OS voice pack, then click Retry.`
        : `${langMeta.name} (${options.languageCode}) audio is unavailable (${lastServerOutcome.reason}). Full ${langMeta.name} text remains visible; configure server TTS or install an OS ${langMeta.name} voice pack.`;

    this.callbacks.onWarning?.(guidance);
    return 'offline-fallback';
  }

  private speakViaBrowserSynthesis(params: {
    synth: SpeechSynthesisLike;
    chunks: string[];
    voice: VoiceLike | null;
    langCode: string;
    rate: number;
    pitch: number;
    volume: number;
    tier: 'native-browser' | 'multilingual-browser';
    messageId: string | null;
    sessionId: number;
    resumeHandsFreeAfter: boolean;
    emitCompleteOnEnd?: boolean;
  }): Promise<boolean> {
    const {
      synth,
      chunks,
      voice,
      langCode,
      rate,
      pitch,
      volume,
      tier,
      messageId,
      sessionId,
      resumeHandsFreeAfter,
      emitCompleteOnEnd = true,
    } = params;

    if (chunks.length === 0) return Promise.resolve(false);

    return new Promise<boolean>((resolve) => {
      if (this.sessionId !== sessionId) {
        resolve(false);
        return;
      }

      if (synth.paused) {
        try {
          synth.resume();
        } catch {
          // Ignore resume quirk
        }
      }

      this.isSpeaking = true;
      this.isPaused = false;
      this.isLoadingAudio = false;
      this.speakingMessageId = messageId;
      this.activeTier = tier;
      this.lastPlaybackTier = tier;
      this.lastProviderLabel = voice ? `${voice.name} (${voice.lang})` : `Browser Speech (${langCode})`;
      this.emitState();

      // Chrome long-utterance keep-alive nudge every 12 seconds when speaking and not paused
      this.keepAliveInterval = setInterval(() => {
        if (this.sessionId !== sessionId || this.isPaused) return;
        if (synth.speaking && !synth.paused) {
          try {
            synth.pause();
            synth.resume();
          } catch {
            // Ignore browsers that don't support pause/resume
          }
        }
      }, 12_000);

      const armWatchdog = () => {
        if (this.watchdogTimer !== null) {
          clearTimeout(this.watchdogTimer);
        }
        this.watchdogTimer = setTimeout(() => {
          if (this.sessionId === sessionId && !this.isPaused) {
            this.lastError = 'Browser speech synthesis timed out.';
            this.clearTimers();
            this.restartWatchdogFn = null;
            this.activeUtterances.clear();
            try {
              synth.cancel();
            } catch {
              // Ignore browser cancel errors on timeout
            }
            this.isSpeaking = false;
            this.isPaused = false;
            this.speakingMessageId = null;
            this.activeTier = null;
            this.emitState();
            resolve(false);
          }
        }, this.deps.chunkWatchdogMs);
      };

      this.restartWatchdogFn = armWatchdog;

      const speakChunk = (index: number) => {
        if (this.sessionId !== sessionId) {
          resolve(false);
          return;
        }

        if (this.isPaused) {
          this.pendingResumeFn = () => speakChunk(index);
          return;
        }

        if (index >= chunks.length) {
          this.clearTimers();
          this.restartWatchdogFn = null;
          this.activeUtterances.clear();
          if (emitCompleteOnEnd) {
            this.isSpeaking = false;
            this.isPaused = false;
            this.speakingMessageId = null;
            this.activeTier = null;
            this.emitState();
            this.callbacks.onComplete?.({
              sessionId,
              tier,
              resumeHandsFreeAfter,
            });
          }
          resolve(true);
          return;
        }

        let utterance: SpeechSynthesisUtteranceLike;
        try {
          utterance = this.deps.createUtterance(chunks[index]);
        } catch {
          this.clearTimers();
          this.restartWatchdogFn = null;
          this.isSpeaking = false;
          this.speakingMessageId = null;
          this.activeTier = null;
          this.emitState();
          resolve(false);
          return;
        }

        utterance.lang = langCode;
        utterance.rate = rate;
        utterance.pitch = pitch;
        utterance.volume = volume;
        if (voice) {
          utterance.voice = voice;
        }

        // Anchor utterance reference to prevent GC before onend
        this.activeUtterances.add(utterance);

        armWatchdog();

        utterance.onend = () => {
          this.activeUtterances.delete(utterance);
          if (this.sessionId !== sessionId) {
            resolve(false);
            return;
          }
          speakChunk(index + 1);
        };

        utterance.onerror = (event?: { error?: string }) => {
          this.activeUtterances.delete(utterance);
          if (this.sessionId !== sessionId) {
            resolve(false);
            return;
          }
          const errCode = event?.error ?? 'synthesis-failed';
          // 'interrupted' / 'canceled' happen during user-initiated stop — do not treat as fatal error
          if (errCode === 'interrupted' || errCode === 'canceled') {
            resolve(false);
            return;
          }
          this.lastError = `Browser speech synthesis error: ${errCode}`;
          this.clearTimers();
          this.restartWatchdogFn = null;
          this.isSpeaking = false;
          this.isPaused = false;
          this.speakingMessageId = null;
          this.activeTier = null;
          this.emitState();
          resolve(false);
        };

        try {
          synth.speak(utterance);
        } catch {
          this.activeUtterances.delete(utterance);
          this.clearTimers();
          this.restartWatchdogFn = null;
          this.isSpeaking = false;
          this.isPaused = false;
          this.speakingMessageId = null;
          this.activeTier = null;
          this.emitState();
          resolve(false);
        }
      };

      // Brief yield after cancel prevents Chromium from dropping the immediately queued utterance
      if (this.deps.cancelDelayMs > 0) {
        this.cancelDelayTimer = setTimeout(() => speakChunk(0), this.deps.cancelDelayMs);
      } else {
        speakChunk(0);
      }
    });
  }

  private async speakViaServerTts(params: {
    text: string;
    languageCode: string;
    rate: number;
    pitch: number;
    volume: number;
    messageId: string | null;
    interfaceLanguage?: string;
    sessionId: number;
    resumeHandsFreeAfter: boolean;
    emitCompleteOnEnd?: boolean;
  }): Promise<{ played: boolean; reason: string; errorMessage?: string }> {
    const {
      text,
      languageCode,
      rate,
      pitch,
      volume,
      messageId,
      interfaceLanguage,
      sessionId,
      resumeHandsFreeAfter,
      emitCompleteOnEnd = true,
    } = params;

    const cacheKey = `${languageCode}|${text}`;
    let audioData = this.clientAudioCache.get(cacheKey);

    if (!audioData) {
      this.isLoadingAudio = true;
      this.speakingMessageId = messageId;
      this.activeTier = 'server-tts';
      this.emitState();

      const controller = new AbortController();
      this.activeServerAbort = controller;

      try {
        const res = await this.deps.synthesizeServerSpeech(
          { text, languageCode, rate, pitch },
          { interfaceLanguage, signal: controller.signal }
        );

        if (this.sessionId !== sessionId) {
          return { played: false, reason: 'cancelled' };
        }

        if (!res.audioBase64) {
          return { played: false, reason: 'empty audio response' };
        }

        audioData = {
          audioBase64: res.audioBase64,
          mimeType: res.mimeType,
          provider: res.provider,
          voiceName: res.voiceName,
        };

        // Keep client cache bounded to 20 entries
        if (this.clientAudioCache.size >= 20) {
          const oldest = this.clientAudioCache.keys().next().value;
          if (oldest) this.clientAudioCache.delete(oldest);
        }
        this.clientAudioCache.set(cacheKey, audioData);
      } catch (error: unknown) {
        this.isLoadingAudio = false;
        this.activeServerAbort = null;
        if (this.sessionId !== sessionId) {
          return { played: false, reason: 'cancelled' };
        }
        if (error instanceof ApiClientError) {
          if (error.code === 'TTS_PROVIDER_UNCONFIGURED') {
            return {
              played: false,
              reason: 'server TTS provider not configured',
              errorMessage: error.message,
            };
          }
          return {
            played: false,
            reason: error.code ?? error.kind,
            errorMessage: error.message,
          };
        }
        return {
          played: false,
          reason: 'network or synthesis error',
          errorMessage: error instanceof Error ? error.message : 'Unknown TTS error',
        };
      } finally {
        this.isLoadingAudio = false;
        if (this.activeServerAbort === controller) {
          this.activeServerAbort = null;
        }
      }
    }

    if (this.sessionId !== sessionId || !audioData) {
      return { played: false, reason: 'cancelled' };
    }

    // Play synthesized audio cleanly via HTMLAudioElement
    return new Promise<{ played: boolean; reason: string; errorMessage?: string }>((resolve) => {
      try {
        const blob = base64ToBlob(audioData.audioBase64, audioData.mimeType);
        const objectUrl = this.deps.createObjectURL(blob);
        const audio = this.deps.createAudioElement();

        this.activeObjectUrl = objectUrl;
        this.activeAudio = audio;
        audio.src = objectUrl;
        audio.playbackRate = rate;
        audio.volume = volume;

        this.isSpeaking = true;
        this.isPaused = false;
        this.isLoadingAudio = false;
        this.speakingMessageId = messageId;
        this.activeTier = 'server-tts';
        this.lastPlaybackTier = 'server-tts';
        this.lastProviderLabel =
          audioData.provider === 'gemini-tts'
            ? `Server TTS (Gemini · ${audioData.voiceName})`
            : `Server TTS (Google Cloud · ${audioData.voiceName})`;
        this.emitState();

        audio.onended = () => {
          if (this.sessionId !== sessionId) {
            resolve({ played: true, reason: 'ended' });
            return;
          }
          this.cleanupAudioElement();
          if (emitCompleteOnEnd) {
            this.isSpeaking = false;
            this.isPaused = false;
            this.speakingMessageId = null;
            this.activeTier = null;
            this.emitState();
            this.callbacks.onComplete?.({
              sessionId,
              tier: 'server-tts',
              resumeHandsFreeAfter,
            });
          }
          resolve({ played: true, reason: 'completed' });
        };

        audio.onerror = () => {
          if (this.sessionId !== sessionId) {
            resolve({ played: false, reason: 'cancelled' });
            return;
          }
          this.cleanupAudioElement();
          this.isSpeaking = false;
          this.isPaused = false;
          this.speakingMessageId = null;
          this.activeTier = null;
          this.emitState();
          resolve({
            played: false,
            reason: 'audio decode or playback error',
            errorMessage: 'Browser could not play synthesized audio.',
          });
        };

        const playPromise = audio.play();
        if (playPromise && typeof (playPromise as Promise<void>).catch === 'function') {
          (playPromise as Promise<void>).catch((err: unknown) => {
            if (this.sessionId !== sessionId) {
              resolve({ played: false, reason: 'cancelled' });
              return;
            }
            this.cleanupAudioElement();
            this.isSpeaking = false;
            this.isPaused = false;
            this.speakingMessageId = null;
            this.activeTier = null;
            this.emitState();
            const msg =
              err instanceof Error && /NotAllowedError|autoplay/i.test(`${err.name} ${err.message}`)
                ? 'Browser blocked automatic audio playback. Click Listen to play audio.'
                : 'Audio playback could not start in this browser.';
            resolve({ played: false, reason: 'autoplay blocked', errorMessage: msg });
          });
        }
      } catch (err: unknown) {
        this.cleanupAudioElement();
        this.isSpeaking = false;
        this.isPaused = false;
        this.speakingMessageId = null;
        this.activeTier = null;
        this.emitState();
        resolve({
          played: false,
          reason: 'audio initialization error',
          errorMessage: err instanceof Error ? err.message : 'Audio error',
        });
      }
    });
  }
}
