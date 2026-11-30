export interface LanguageDefinition {
  code: string;
  shortCode: string;
  name: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
  aliases: string[];
}

export const SUPPORTED_LANGUAGES: readonly LanguageDefinition[] = [
  {
    code: 'en-US',
    shortCode: 'en',
    name: 'English',
    nativeName: 'English',
    direction: 'ltr',
    aliases: ['english', 'eng'],
  },
  {
    code: 'ta-IN',
    shortCode: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    direction: 'ltr',
    aliases: ['tamil', 'தமிழ்'],
  },
  {
    code: 'hi-IN',
    shortCode: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    direction: 'ltr',
    aliases: ['hindi', 'हिन्दी', 'हिंदी'],
  },
  {
    code: 'es-ES',
    shortCode: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    direction: 'ltr',
    aliases: ['spanish', 'español', 'espanol'],
  },
  {
    code: 'fr-FR',
    shortCode: 'fr',
    name: 'French',
    nativeName: 'Français',
    direction: 'ltr',
    aliases: ['french', 'français', 'francais'],
  },
  {
    code: 'de-DE',
    shortCode: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    direction: 'ltr',
    aliases: ['german', 'deutsch'],
  },
  {
    code: 'ja-JP',
    shortCode: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    direction: 'ltr',
    aliases: ['japanese', '日本語'],
  },
  {
    code: 'ar-SA',
    shortCode: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    direction: 'rtl',
    aliases: ['arabic', 'العربية'],
  },
] as const;

export const SUPPORTED_SUBJECTS = [
  'any',
  'mathematics',
  'physics',
  'chemistry',
  'biology',
  'computer-science',
  'english',
  'general-knowledge',
  'history',
  'geography',
  'technology',
  'everyday-science',
  'other',
] as const;

export type SubjectId = (typeof SUPPORTED_SUBJECTS)[number];

export const SUPPORTED_PERSONALITIES = [
  'friendly',
  'calm',
  'encouraging',
  'curious',
  'socratic',
  'direct',
  'playful',
] as const;
export type TutorPersonality = (typeof SUPPORTED_PERSONALITIES)[number];

export const SUPPORTED_TEACHING_STYLES = [
  'conversational',
  'step-by-step',
  'analogy-first',
  'socratic',
] as const;
export type TeachingStyle = (typeof SUPPORTED_TEACHING_STYLES)[number];

export const SUPPORTED_LENGTHS = ['concise', 'balanced', 'detailed'] as const;
export type ExplanationLength = (typeof SUPPORTED_LENGTHS)[number];

export const SUPPORTED_DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export type DifficultyLevel = (typeof SUPPORTED_DIFFICULTIES)[number];

export const SUPPORTED_FORMATS = ['prose', 'structured'] as const;
export type ResponseFormat = (typeof SUPPORTED_FORMATS)[number];

export const SUPPORTED_MODE_CONTEXTS = ['tutor', 'blint', 'language-practice'] as const;
export type TutorModeContext = (typeof SUPPORTED_MODE_CONTEXTS)[number];

export function findLanguageByCode(code: string | undefined): LanguageDefinition {
  if (!code) {
    return SUPPORTED_LANGUAGES[0];
  }
  const normalized = code.trim().toLowerCase();
  const exact = SUPPORTED_LANGUAGES.find(
    (lang) =>
      lang.code.toLowerCase() === normalized ||
      lang.shortCode.toLowerCase() === normalized ||
      lang.name.toLowerCase() === normalized
  );
  return exact ?? SUPPORTED_LANGUAGES[0];
}

export function isValidLanguageCode(code: string | undefined): boolean {
  if (!code) return false;
  const normalized = code.trim().toLowerCase();
  return SUPPORTED_LANGUAGES.some(
    (lang) =>
      lang.code.toLowerCase() === normalized ||
      lang.shortCode.toLowerCase() === normalized
  );
}

export function isValidSubject(subject: string | undefined): subject is SubjectId {
  if (!subject) return false;
  return (SUPPORTED_SUBJECTS as readonly string[]).includes(subject);
}

export function isOneOf<T extends string>(
  list: readonly T[],
  value: unknown
): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

const NATIVE_IN_LANGUAGE_PATTERNS: ReadonlyArray<{ code: string; pattern: RegExp }> = [
  { code: 'en-US', pattern: /(?:ஆங்கிலத்தில்|ஆங்கிலம்ல|english\s+(?:la|il))/i },
  { code: 'ta-IN', pattern: /(?:தமிழில்|தமிழ்ல|tamil\s+(?:la|il))/i },
  { code: 'hi-IN', pattern: /(?:हिंदी\s*में|हिन्दी\s*में|hindi\s+(?:me|mein))/i },
  { code: 'es-ES', pattern: /(?:en\s+español|en\s+espanol)/i },
  { code: 'fr-FR', pattern: /(?:en\s+français|en\s+francais)/i },
  { code: 'de-DE', pattern: /(?:auf\s+deutsch)/i },
  { code: 'ja-JP', pattern: /(?:日本語で)/ },
  { code: 'ar-SA', pattern: /(?:بالعربية|بالعربي)/ },
];

/**
 * Detects whether a student asked to switch or explain in a specific language
 * inside their message (e.g., "Explain in Tamil", "தமிழில் விளக்கவும்", "English la sollu").
 */
export function detectRequestedLanguageInText(text: string): LanguageDefinition | null {
  const lower = text.toLowerCase();

  for (const entry of NATIVE_IN_LANGUAGE_PATTERNS) {
    if (entry.pattern.test(text)) {
      return findLanguageByCode(entry.code);
    }
  }

  for (const lang of SUPPORTED_LANGUAGES) {
    for (const alias of lang.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const directInPattern = new RegExp(`(?:in|into|to|using)\\s+${escaped}(?:$|\\s|[?.!,])`, 'i');
      if (directInPattern.test(lower)) {
        return lang;
      }
      if (
        /(explain|translate|repeat|say|speak|reply|answer|switch|change|teach|sollu|pannu|விளக்க|சொல்லு|பேசு)/i.test(lower) &&
        new RegExp(`(?:^|\\s)${escaped}(?:$|\\s|[?.!,])`, 'i').test(lower)
      ) {
        return lang;
      }
    }
  }

  return null;
}
