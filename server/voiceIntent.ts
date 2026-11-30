import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { isGeminiConfigured } from './geminiTutor.ts';
import { isValidLanguageCode } from './languages.ts';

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

const VALID_THEMES = new Set(['light', 'dark', 'system']);

const VALID_INTENT_TYPES = new Set([
  'all_languages',
  'navigate',
  'read_page',
  'stop_speaking',
  'pause',
  'resume',
  'theme',
  'progress',
  'start_quiz',
  'ask_tutor',
  'none',
]);

export interface VoiceIntentRequestInput {
  transcript: string;
  currentPage: string;
  interfaceLanguage: string;
}

export interface VoiceIntentApiResponse {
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

export function validateVoiceIntentPayload(body: unknown): {
  data?: VoiceIntentRequestInput;
  error?: string;
} {
  if (!body || typeof body !== 'object') {
    return { error: 'Request body must be a valid JSON object.' };
  }
  const record = body as Record<string, unknown>;
  if (typeof record.transcript !== 'string') {
    return { error: 'Transcript must be a non-empty string.' };
  }
  const transcript = record.transcript.trim();
  if (!transcript) {
    return { error: 'Transcript cannot be empty.' };
  }
  if (transcript.length > 500) {
    return { error: 'Transcript must be 500 characters or fewer.' };
  }

  const currentPage =
    typeof record.currentPage === 'string' && VALID_PAGES.has(record.currentPage)
      ? record.currentPage
      : 'home';

  const interfaceLanguage =
    typeof record.interfaceLanguage === 'string' && isValidLanguageCode(record.interfaceLanguage)
      ? record.interfaceLanguage
      : 'en-US';

  return {
    data: {
      transcript,
      currentPage,
      interfaceLanguage,
    },
  };
}

export async function resolveVoiceIntentWithGemini(
  input: VoiceIntentRequestInput
): Promise<VoiceIntentApiResponse> {
  if (!isGeminiConfigured()) {
    return { resolved: false, reason: 'unavailable' };
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const prompt = [
      'You are an intent classifier for Speak2Learn, a multilingual voice-first learning app.',
      `Current page: ${input.currentPage}. Current UI language: ${input.interfaceLanguage}.`,
      'Supported language codes: en-US (English), ta-IN (Tamil), hi-IN (Hindi), es-ES (Spanish), fr-FR (French), de-DE (German), ja-JP (Japanese), ar-SA (Arabic).',
      'Supported pages: home, tutor, blint (Blind Mode), explore, languages, learning, history, settings.',
      'Classify the user speech (which may contain English, Tamil, Hindi, Tanglish, mixed languages, informal wording, or speech-to-text errors):',
      '- all_languages: user wants to switch the app/everything/all languages to a target language (provide languageCode).',
      '- navigate: user wants to open a page (provide page).',
      '- read_page: user wants the current page or important items on this page read aloud.',
      '- stop_speaking / pause / resume: audio playback control.',
      '- theme: switch theme to light, dark, or system (provide theme).',
      '- progress: user asks about their study progress or learning overview.',
      '- start_quiz: user wants to start a practice quiz.',
      '- ask_tutor: user is asking a learning question, greeting, or conversational follow-up (provide clean prompt).',
      '- none: truly unintelligible noise or incomplete single word with no clear intent.',
      `User utterance: "${input.transcript}"`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            resolved: { type: Type.BOOLEAN },
            intentType: { type: Type.STRING },
            languageCode: { type: Type.STRING },
            page: { type: Type.STRING },
            theme: { type: Type.STRING },
            prompt: { type: Type.STRING },
          },
          required: ['resolved', 'intentType'],
        },
        abortSignal: controller.signal,
      },
    });

    const rawText = response.text?.trim() ?? '';
    if (!rawText) {
      return { resolved: false, reason: 'empty' };
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const intentType =
      typeof parsed.intentType === 'string' && VALID_INTENT_TYPES.has(parsed.intentType)
        ? (parsed.intentType as VoiceIntentApiResponse['intentType'])
        : 'none';

    if (!parsed.resolved || intentType === 'none') {
      return { resolved: false, intentType: 'none' };
    }

    const result: VoiceIntentApiResponse = {
      resolved: true,
      intentType,
    };

    if (typeof parsed.languageCode === 'string' && isValidLanguageCode(parsed.languageCode)) {
      result.languageCode = parsed.languageCode;
    }
    if (typeof parsed.page === 'string' && VALID_PAGES.has(parsed.page)) {
      result.page = parsed.page as VoiceIntentApiResponse['page'];
    }
    if (typeof parsed.theme === 'string' && VALID_THEMES.has(parsed.theme)) {
      result.theme = parsed.theme as VoiceIntentApiResponse['theme'];
    }
    if (typeof parsed.prompt === 'string' && parsed.prompt.trim()) {
      result.prompt = parsed.prompt.trim().slice(0, 500);
    }

    // Sanity check required fields per intent type
    if (intentType === 'all_languages' && !result.languageCode) {
      return { resolved: false, reason: 'missing_language' };
    }
    if (intentType === 'navigate' && !result.page) {
      return { resolved: false, reason: 'missing_page' };
    }
    if (intentType === 'theme' && !result.theme) {
      return { resolved: false, reason: 'missing_theme' };
    }

    return result;
  } catch {
    return { resolved: false, reason: 'fallback' };
  } finally {
    clearTimeout(timeout);
  }
}
