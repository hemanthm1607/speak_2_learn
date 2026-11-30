import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  detectRequestedLanguageInText,
  findLanguageByCode,
  isValidLanguageCode,
  type DifficultyLevel,
  type ExplanationLength,
  type ResponseFormat,
  type SubjectId,
  type TeachingStyle,
  type TutorModeContext,
  type TutorPersonality,
} from './languages.ts';
import type { TutorReplyResult, TutorRequestInput } from './demoTutor.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';
const REQUEST_TIMEOUT_MS = 25_000;
const INTERPRET_TIMEOUT_MS = 8_000;
const INTERPRET_CACHE_MAX = 80;
const INTERPRET_CACHE_TTL_MS = 5 * 60 * 1000;

export class GeminiUpstreamError extends Error {
  readonly retryAfterSeconds?: number;
  constructor(message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'GeminiUpstreamError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface InterpretedVoiceIntent {
  kind:
    | 'read_page'
    | 'stop_reading'
    | 'pause_reading'
    | 'resume_reading'
    | 'report_progress'
    | 'navigate'
    | 'set_explanation_language'
    | 'set_interface_language'
    | 'set_tutor_voice_language'
    | 'simpler_explanation'
    | 'repeat_last'
    | 'ask_tutor'
    | 'unknown';
  confidence: number;
  page?: 'home' | 'tutor' | 'blint' | 'explore' | 'languages' | 'learning' | 'history' | 'settings';
  languageCode?: string;
  prompt?: string;
}

export interface VoiceInterpretInput {
  transcript: string;
  currentPage: string;
  interfaceLanguage: string;
  explanationLanguage: string;
  hasActiveConversation: boolean;
  isReadingPage?: boolean;
}

const inFlightLiveReplies = new Map<string, Promise<TutorReplyResult>>();
const inFlightInterpretations = new Map<string, Promise<InterpretedVoiceIntent | null>>();
const interpretCache = new Map<string, { intent: InterpretedVoiceIntent | null; createdAt: number }>();

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return false;
  if (key === 'MY_GEMINI_API_KEY' || key === 'your_gemini_api_key_here') {
    return false;
  }
  return key.length > 10;
}

function createGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY?.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractRetryAfterSeconds(error: unknown): number | undefined {
  if (!error) return undefined;
  const msg = error instanceof Error ? error.message : String(error);
  const secMatch = msg.match(/retry(?:\s+after|\s+in)?\s+(\d{1,3})\s*s/i);
  if (secMatch) {
    const val = Number.parseInt(secMatch[1], 10);
    if (Number.isFinite(val) && val > 0) return Math.min(120, val);
  }
  return undefined;
}

function buildSystemInstruction(params: {
  explanationLangName: string;
  explanationNativeName: string;
  learningLangName: string | null;
  subject: SubjectId;
  personality: TutorPersonality;
  teachingStyle: TeachingStyle;
  explanationLength: ExplanationLength;
  difficulty: DifficultyLevel;
  responseFormat: ResponseFormat;
  modeContext: TutorModeContext;
  sessionFocus?: string;
}): string {
  const lengthGuide: Record<ExplanationLength, string> = {
    concise: 'Keep responses brief and crisp: 2 to 4 clear sentences (around 45-75 words) ideal for quick voice listening.',
    balanced: 'Keep responses clear and comfortable for listening: 2 to 3 short paragraphs (around 75-140 words).',
    detailed: 'Provide a thorough yet clear explanation (around 140-220 words) with an example and clear takeaway.',
  };

  const personalityGuide: Record<TutorPersonality, string> = {
    friendly: 'Use a warm, approachable, supportive tone like a helpful peer mentor.',
    calm: 'Use a calm, steady, reassuring tone that reduces study stress.',
    encouraging: 'Gently encourage curiosity and effort without sounding artificial or overly bubbly.',
    curious: 'Respond with genuine intellectual curiosity and invite the learner to wonder why things work.',
    socratic: 'Guide understanding by explaining the core point briefly and asking one thoughtful follow-up question to check intuition.',
    direct: 'Be clear, crisp, and straight to the point with zero fluff.',
    playful: 'Use light, relatable everyday analogies and lively clarity while staying respectful and mature.',
  };

  const styleGuide: Record<TeachingStyle, string> = {
    conversational: 'Teach naturally through smooth dialogue.',
    'step-by-step': 'Break concepts into numbered, easy-to-follow logical steps.',
    'analogy-first': 'Start with a vivid everyday analogy before connecting it to the formal idea.',
    socratic: 'Offer a clear hint or core insight, then pose one short guiding question for the learner.',
  };

  const difficultyGuide: Record<DifficultyLevel, string> = {
    beginner: 'Use everyday vocabulary and avoid unexplained jargon.',
    intermediate: 'Include proper terminology with clear explanations and practical examples.',
    advanced: 'Provide deeper conceptual nuance, mechanisms, and edge cases while staying clear for voice.',
  };

  const modeNotes: Record<TutorModeContext, string> = {
    tutor: 'You are in standard Speak2Learn AI Tutor mode.',
    blint:
      'You are in Blind Mode—an immersive, distraction-free voice-first learning studio. Make your reply extra conversational, smooth to listen to out loud, and invite interactive back-and-forth (such as asking a quick check-in question or offering a hint).',
    'language-practice':
      'You are in the Language Learning Center. Help the learner practice natural phrasing, pronunciation tips, vocabulary meanings, and gentle corrections.',
  };

  const subjectContext =
    params.subject === 'any'
      ? 'Welcome any academic, technology, career, language, or everyday conversational question.'
      : `The learner currently selected "${params.subject}" as an optional topic focus, but still answer any unrelated or casual follow-up naturally.`;

  const learningLangContext = params.learningLangName
    ? `The learner is practicing ${params.learningLangName}. Present examples, vocabulary, and phonetic pronunciation cues in ${params.learningLangName}, while explaining meanings and grammar in ${params.explanationLangName} (${params.explanationNativeName}).`
    : `Respond and explain clearly in ${params.explanationLangName} (${params.explanationNativeName}).`;

  const formatGuide =
    params.responseFormat === 'structured'
      ? 'Use short numbered lines or clear short paragraphs without heavy markdown symbols.'
      : 'Write in clean natural spoken prose without raw markdown symbols like ** or ###.';

  const focusNote = params.sessionFocus?.trim()
    ? `Current session focus set by the learner: "${params.sessionFocus.trim()}".`
    : '';

  return [
    'You are Speak2Learn, a voice-first multilingual AI learning companion.',
    modeNotes[params.modeContext],
    learningLangContext,
    subjectContext,
    focusNote,
    `Personality: ${personalityGuide[params.personality]}`,
    `Teaching style: ${styleGuide[params.teachingStyle]}`,
    `Level: ${difficultyGuide[params.difficulty]}`,
    `Length: ${lengthGuide[params.explanationLength]}`,
    `Format: ${formatGuide}`,
    'Core conversational rules:',
    '- Respond naturally to greetings, casual conversation, topic changes, requests for simpler analogies, examples, summaries, comparisons, practice questions, or mid-conversation language switches.',
    '- Never force the learner to pick a subject before answering.',
    '- Avoid raw markdown clutter (asterisks, hash headers, code fences unless asked for code) so text-to-speech sounds smooth.',
  ]
    .filter(Boolean)
    .join('\n');
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('AI tutor request timed out. Please try again.'));
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error: unknown) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

function cleanSpeechFriendlyText(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .trim();
}

function buildFollowUpsForLanguage(shortCode: string, modeContext: TutorModeContext): string[] {
  if (modeContext === 'blint') {
    const blintMap: Record<string, string[]> = {
      en: ['Ask me a quick question', 'Give me a simpler analogy', 'Give me a real-life example'],
      ta: ['என்னிடம் ஒரு கேள்வி கேளுங்கள்', 'இன்னும் எளிமையாக விளக்குங்கள்', 'ஒரு உதாரணம் கொடுங்கள்'],
      hi: ['मुझसे एक सवाल पूछें', 'और सरल उदाहरण दें', 'इसे फिर से संक्षेप में समझाएँ'],
      es: ['Hazme una pregunta rápida', 'Dame una analogía más simple', 'Dame un ejemplo real'],
      fr: ['Pose-moi une question rapide', 'Donne une analogie simple', 'Donne un exemple concret'],
      de: ['Stell mir eine kurze Frage', 'Gib mir einen einfachen Vergleich', 'Gib mir ein Beispiel'],
      ja: ['確認の質問をしてください', 'もっと簡単なたとえで教えて', '身近な例を教えてください'],
      ar: ['اسألني سؤالاً سريعاً', 'أعطني تشبيهاً أبسط', 'أعطني مثالاً واقعياً'],
    };
    return blintMap[shortCode] ?? blintMap.en;
  }

  const map: Record<string, string[]> = {
    en: ['Give me a real-life example', 'Explain it more simply', 'Quiz me on this'],
    ta: ['ஒரு எளிய உதாரணம் கொடுங்கள்', 'இன்னும் எளிமையாக விளக்குங்கள்', 'அடுத்து என்ன கற்கலாம்?'],
    hi: ['एक आसान उदाहरण दें', 'इसे और सरल भाषा में समझाएँ', 'इस पर एक छोटा सवाल पूछें'],
    es: ['Dame un ejemplo sencillo', 'Explícalo más simple', 'Hazme una pregunta de práctica'],
    fr: ['Donne-moi un exemple simple', 'Explique plus simplement', 'Pose-moi une question'],
    de: ['Gib mir ein einfaches Beispiel', 'Erkläre es noch einfacher', 'Stell mir eine Übungsfrage'],
    ja: ['身近な例を教えてください', 'もっと簡単に説明してください', 'クイズを出してください'],
    ar: ['أعطني مثالاً بسيطاً', 'اشرح ذلك بطريقة أبسط', 'اختبرني بسؤال قصير'],
  };
  return map[shortCode] ?? map.en;
}

function buildLiveDedupeKey(input: TutorRequestInput, activeLangCode: string): string {
  const lastTurn = input.history.at(-1)?.content.slice(0, 60) ?? '';
  return [
    activeLangCode,
    input.subject,
    input.modeContext ?? 'tutor',
    input.difficulty ?? 'beginner',
    input.message.trim().toLowerCase(),
    lastTurn,
  ].join('|');
}

export async function generateLiveGeminiReply(
  input: TutorRequestInput
): Promise<TutorReplyResult> {
  const requestedLang = detectRequestedLanguageInText(input.message);
  const activeLang = requestedLang ?? findLanguageByCode(input.explanationLanguage);
  const dedupeKey = buildLiveDedupeKey(input, activeLang.code);

  const existing = inFlightLiveReplies.get(dedupeKey);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<TutorReplyResult> => {
    const learningLang = input.learningLanguage
      ? findLanguageByCode(input.learningLanguage)
      : null;

    const modeContext: TutorModeContext = input.modeContext ?? 'tutor';
    const ai = createGeminiClient();
    const systemInstruction = buildSystemInstruction({
      explanationLangName: activeLang.name,
      explanationNativeName: activeLang.nativeName,
      learningLangName:
        learningLang && learningLang.code !== activeLang.code ? learningLang.name : null,
      subject: input.subject,
      personality: input.personality ?? 'friendly',
      teachingStyle: input.teachingStyle ?? 'conversational',
      explanationLength: input.explanationLength ?? 'balanced',
      difficulty: input.difficulty ?? 'beginner',
      responseFormat: input.responseFormat ?? 'prose',
      modeContext,
      sessionFocus: input.sessionFocus,
    });

    const recentHistory = input.history.slice(-14).map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    }));

    const contents = [
      ...recentHistory,
      {
        role: 'user',
        parts: [{ text: input.message.trim() }],
      },
    ];

    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents,
            config: {
              systemInstruction,
              thinkingConfig: {
                thinkingLevel: ThinkingLevel.LOW,
              },
            },
          }),
          REQUEST_TIMEOUT_MS
        );

        const rawText = response.text?.trim();
        if (!rawText) {
          throw new Error('The AI tutor returned an empty response.');
        }

        return {
          reply: cleanSpeechFriendlyText(rawText),
          mode: 'live',
          model: GEMINI_MODEL,
          responseLanguage: activeLang.code,
          detectedTopic: null,
          suggestedFollowUps: buildFollowUpsForLanguage(activeLang.shortCode, modeContext),
        };
      } catch (error: unknown) {
        lastError = error;
        const errMessage = error instanceof Error ? error.message : String(error);
        // Never blindly retry 429 rate-limit / quota exhaustion or auth errors; fail fast and surface Retry-After.
        const isQuotaOrAuth = /401|403|429|RESOURCE_EXHAUSTED|quota|rate.?limit|API_KEY_INVALID/i.test(
          errMessage
        );
        if (isQuotaOrAuth) {
          const retryAfterSec = extractRetryAfterSeconds(error);
          throw new GeminiUpstreamError(errMessage, retryAfterSec);
        }
        const isTransient = /503|500|UNAVAILABLE|timeout|network|ECONNRESET/i.test(errMessage);
        if (!isTransient || attempt === 1) {
          break;
        }
        const jitterMs = 600 + Math.floor(Math.random() * 450);
        await new Promise((resolve) => setTimeout(resolve, jitterMs));
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('Unable to reach the Gemini AI service.');
  })();

  inFlightLiveReplies.set(dedupeKey, promise);
  promise
    .finally(() => {
      if (inFlightLiveReplies.get(dedupeKey) === promise) {
        inFlightLiveReplies.delete(dedupeKey);
      }
    })
    .catch(() => {});

  return promise;
}

const VALID_PAGES = new Set([
  'home',
  'tutor',
  'blint',
  'explore',
  'languages',
  'learning',
  'history',
  'settings',
]);

const VALID_INTERPRET_KINDS = new Set([
  'read_page',
  'stop_reading',
  'pause_reading',
  'resume_reading',
  'report_progress',
  'navigate',
  'set_explanation_language',
  'set_interface_language',
  'set_tutor_voice_language',
  'simpler_explanation',
  'repeat_last',
  'ask_tutor',
  'unknown',
]);

function pruneInterpretCache(): void {
  const now = Date.now();
  for (const [key, entry] of interpretCache.entries()) {
    if (now - entry.createdAt > INTERPRET_CACHE_TTL_MS) {
      interpretCache.delete(key);
    }
  }
  while (interpretCache.size >= INTERPRET_CACHE_MAX) {
    const oldestKey = interpretCache.keys().next().value;
    if (!oldestKey) break;
    interpretCache.delete(oldestKey);
  }
}

/**
 * Quota-safe optional AI intent classifier for ambiguous natural-language,
 * multilingual, or Tanglish utterances that local deterministic rules could not resolve.
 */
export async function interpretAmbiguousVoiceCommand(
  input: VoiceInterpretInput
): Promise<{ intent: InterpretedVoiceIntent | null; cached: boolean }> {
  if (!isGeminiConfigured()) {
    return { intent: null, cached: false };
  }

  const normalizedKey = [
    input.transcript.trim().toLowerCase(),
    input.currentPage,
    input.isReadingPage ? '1' : '0',
    input.hasActiveConversation ? '1' : '0',
  ].join('|');

  const cached = interpretCache.get(normalizedKey);
  if (cached && Date.now() - cached.createdAt <= INTERPRET_CACHE_TTL_MS) {
    return { intent: cached.intent, cached: true };
  }

  const existing = inFlightInterpretations.get(normalizedKey);
  if (existing) {
    const intent = await existing;
    return { intent, cached: false };
  }

  const promise = (async (): Promise<InterpretedVoiceIntent | null> => {
    const ai = createGeminiClient();
    const systemInstruction = [
      'You are a strict intent classifier for Speak2Learn, a voice-first multilingual learning app.',
      'Understand natural English, Tamil, Tanglish (Tamil written in English letters), Hindi, Spanish, French, German, Japanese, and Arabic.',
      'Return ONLY a JSON object matching the schema. Never invent unsupported actions and never choose destructive actions.',
      'Available kinds:',
      '- read_page: user wants the current page read aloud ("what is on this page", "indha page padichu sollu", "inga enna irukku")',
      '- stop_reading: user wants to stop reading/speaking',
      '- pause_reading: user wants to pause reading/speaking',
      '- resume_reading: user wants to continue/resume reading',
      '- report_progress: user asks about their learning progress, score, streak, completion, or performance',
      '- navigate: user wants to open a page (home, tutor, blint, explore, languages, learning, history, settings)',
      '- set_explanation_language: user wants explanations in a specific language (en-US, ta-IN, hi-IN, es-ES, fr-FR, de-DE, ja-JP, ar-SA)',
      '- set_interface_language: user explicitly wants app menus/UI language changed',
      '- set_tutor_voice_language: user explicitly wants tutor speech voice language changed',
      '- simpler_explanation: user asks to explain more simply',
      '- repeat_last: user asks to repeat/replay the last response ("thirumba sollu", "say that again")',
      '- ask_tutor: user is asking a learning question or conversing with the tutor',
      '- unknown: genuinely unclear or nonsensical',
    ].join('\n');

    const response = await withTimeout(
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: JSON.stringify({
                  transcript: input.transcript,
                  currentPage: input.currentPage,
                  interfaceLanguage: input.interfaceLanguage,
                  explanationLanguage: input.explanationLanguage,
                  hasActiveConversation: input.hasActiveConversation,
                  isReadingPage: Boolean(input.isReadingPage),
                }),
              },
            ],
          },
        ],
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              kind: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              page: { type: Type.STRING },
              languageCode: { type: Type.STRING },
              prompt: { type: Type.STRING },
            },
            required: ['kind', 'confidence'],
          },
        },
      }),
      INTERPRET_TIMEOUT_MS
    );

    const raw = response.text?.trim();
    if (!raw) return null;

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return null;
    }

    const kind = typeof parsed.kind === 'string' && VALID_INTERPRET_KINDS.has(parsed.kind)
      ? (parsed.kind as InterpretedVoiceIntent['kind'])
      : 'unknown';
    const confidence =
      typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
        ? Math.max(0, Math.min(1, parsed.confidence))
        : 0;

    const result: InterpretedVoiceIntent = { kind, confidence };
    if (typeof parsed.page === 'string' && VALID_PAGES.has(parsed.page)) {
      result.page = parsed.page as InterpretedVoiceIntent['page'];
    }
    if (typeof parsed.languageCode === 'string' && isValidLanguageCode(parsed.languageCode)) {
      result.languageCode = findLanguageByCode(parsed.languageCode).code;
    }
    if (typeof parsed.prompt === 'string' && parsed.prompt.trim()) {
      result.prompt = parsed.prompt.trim().slice(0, 500);
    }

    pruneInterpretCache();
    interpretCache.set(normalizedKey, { intent: result, createdAt: Date.now() });
    return result;
  })();

  inFlightInterpretations.set(normalizedKey, promise);
  promise
    .finally(() => {
      if (inFlightInterpretations.get(normalizedKey) === promise) {
        inFlightInterpretations.delete(normalizedKey);
      }
    })
    .catch(() => {});

  const intent = await promise;
  return { intent, cached: false };
}
