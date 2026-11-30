import type {
  DifficultyLevel,
  LanguagePracticeTab,
  PageId,
  SettingsSectionId,
  SubjectId,
  TeachingStyle,
  ThemePreference,
  TutorPersonality,
} from '../types/tutor.ts';
import type {
  VoiceCommand,
  VoiceContextSnapshot,
  VoiceIntent,
} from './voiceTypes.ts';

interface LanguageAliasEntry {
  code: string;
  shortCode: string;
  englishName: string;
  aliases: string[];
}

export const VOICE_LANGUAGE_ALIASES: readonly LanguageAliasEntry[] = [
  {
    code: 'en-US',
    shortCode: 'en',
    englishName: 'English',
    aliases: ['english', 'angilam', 'ஆங்கிலம்', 'ஆங்கிலத்தில்', 'ஆங்கிலத்திற்கு', 'இங்கிலீஷ்', 'இங்கிலீஷில்', 'अंग्रेजी', 'अंग्रेज़ी', 'inglés', 'anglais', 'englisch', '英語', 'الإنجليزية'],
  },
  {
    code: 'ta-IN',
    shortCode: 'ta',
    englishName: 'Tamil',
    aliases: ['tamil', 'tamizh', 'tamilla', 'tamil-la', 'தமிழ்', 'தமிழில்', 'தமிழ்ல', 'தமிழ்லயே', 'தமிழுக்கு', 'தமிழை', 'तमिल'],
  },
  {
    code: 'hi-IN',
    shortCode: 'hi',
    englishName: 'Hindi',
    aliases: ['hindi', 'ஹிந்தி', 'இந்தி', 'இந்தியில்', 'हिन्दी', 'हिंदी'],
  },
  {
    code: 'es-ES',
    shortCode: 'es',
    englishName: 'Spanish',
    aliases: ['spanish', 'español', 'espanol', 'ஸ்பானிஷ்', 'स्पेनिश'],
  },
  {
    code: 'fr-FR',
    shortCode: 'fr',
    englishName: 'French',
    aliases: ['french', 'français', 'francais', 'பிரெஞ்சு', 'फ़्रेंच'],
  },
  {
    code: 'de-DE',
    shortCode: 'de',
    englishName: 'German',
    aliases: ['german', 'deutsch', 'ஜெர்மன்', 'जर्मन'],
  },
  {
    code: 'ja-JP',
    shortCode: 'ja',
    englishName: 'Japanese',
    aliases: ['japanese', 'nihongo', 'ஜப்பானிய', 'जापानी', '日本語'],
  },
  {
    code: 'ar-SA',
    shortCode: 'ar',
    englishName: 'Arabic',
    aliases: ['arabic', 'அரபு', 'अरबी', 'العربية', 'عربي'],
  },
];

interface SubjectAliasEntry {
  id: SubjectId;
  label: string;
  aliases: string[];
}

export const VOICE_SUBJECT_ALIASES: readonly SubjectAliasEntry[] = [
  { id: 'mathematics', label: 'Mathematics', aliases: ['mathematics', 'maths', 'math', 'algebra', 'calculus', 'geometry', 'fractions', 'கணிதம்', 'गणित'] },
  { id: 'physics', label: 'Physics', aliases: ['physics', 'gravity', 'newton', 'optics', 'mechanics', 'electricity', 'இயற்பியல்', 'भौतिकी'] },
  { id: 'chemistry', label: 'Chemistry', aliases: ['chemistry', 'atoms', 'molecules', 'periodic table', 'chemical', 'வேதியியல்', 'रसायन'] },
  { id: 'biology', label: 'Biology', aliases: ['biology', 'photosynthesis', 'cells', 'genetics', 'dna', 'உயிரியல்', 'जीव विज्ञान'] },
  { id: 'computer-science', label: 'Computer Science', aliases: ['computer science', 'coding', 'programming', 'python', 'javascript', 'algorithms', 'machine learning', 'கணினி'] },
  { id: 'english', label: 'English', aliases: ['english grammar', 'grammar', 'tenses', 'writing', 'literature'] },
  { id: 'history', label: 'History', aliases: ['history', 'silk road', 'civilization', 'ancient', 'வரலாறு', 'इतिहास'] },
  { id: 'geography', label: 'Geography', aliases: ['geography', 'water cycle', 'climate', 'maps', 'oceans', 'புவியியல்', 'भूगोल'] },
  { id: 'technology', label: 'Technology', aliases: ['technology', 'tech', 'internet', 'artificial intelligence', 'cloud', 'தொழில்நுட்பம்'] },
  { id: 'everyday-science', label: 'Everyday Science', aliases: ['everyday science', 'science', 'sky blue', 'rainbow', 'அறிவியல்', 'विज्ञान'] },
  { id: 'general-knowledge', label: 'General Knowledge', aliases: ['general knowledge', 'solar system', 'space', 'trivia', 'பொது அறிவு'] },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Matches ASCII phrases strictly on word boundaries so "explain" NEVER matches "exit"
 * and "ai" NEVER matches inside "explain". Uses substring match only for non-Latin scripts.
 */
export function hasToken(text: string, phrase: string): boolean {
  const cleaned = phrase.trim().toLowerCase();
  if (!cleaned) return false;
  if (/^[a-z0-9\s'-]+$/i.test(cleaned)) {
    const pattern = new RegExp(`(?:^|\\b|\\s)${escapeRegex(cleaned)}(?:$|\\b|\\s)`, 'i');
    return pattern.test(text);
  }
  return text.toLowerCase().includes(cleaned);
}

export function hasAnyToken(text: string, phrases: readonly string[]): boolean {
  return phrases.some((phrase) => hasToken(text, phrase));
}

export function normalizeTranscript(raw: string): string {
  return raw
    .trim()
    .replace(/[“”„"]/g, '"')
    .replace(/[‘’`]/g, "'")
    .replace(/\s+/g, ' ')
    // Common Web Speech API mishearings for Speak2Learn domain terms
    .replace(/\b(blind|blint|blunt|blink|blintz)\s+(mode|mood)\b/gi, 'blint mode')
    .replace(/\b(blind|blint)\s*ku\b/gi, 'blint ku')
    .replace(/\bhome\s*-\s*ku\b/gi, 'home ku')
    .replace(/\bhome\s*-\s*க்கு/gi, 'home ku')
    .replace(/\bsettings\s*-\s*ku\b/gi, 'settings ku')
    .replace(/\bblint\s*-\s*ku\b/gi, 'blint ku')
    .replace(/\bblind\s*-\s*ku\b/gi, 'blint ku')
    .replace(/\bspeak\s*(to|2|two)\s*learn\b/gi, 'speak2learn')
    .replace(/\bhand\s*free\b/gi, 'hands-free')
    .replace(/\bhands\s+free\b/gi, 'hands-free')
    .replace(/\bpush\s+to\s+talk\b/gi, 'push-to-talk')
    .replace(/\bstep\s+by\s+step\b/gi, 'step-by-step')
    .replace(/\banalogy\s+first\b/gi, 'analogy-first')
    .trim();
}

function stripLeadingWakeWords(text: string): string {
  let result = text.trim();
  // Apply iteratively to clean chained polite fillers like "Actually, can you please open..."
  for (let i = 0; i < 3; i += 1) {
    const next = result
      .replace(/^(actually|hey|hi|hello|ok|okay|yo|bro|well|um|uh|so)[,\s]+/i, '')
      .replace(/^speak2learn[,\s]+/i, '')
      .replace(/^(tutor|assistant),\s*/i, '')
      .replace(
        /^(please|can you|could you|would you|will you|i want to|i would like to|i'd like to|i need to|let me)\s+/i,
        ''
      )
      .trim();
    if (next === result) break;
    result = next;
  }
  return result.replace(/[.!?]+$/g, '').trim();
}

export function extractLanguageCode(text: string): string | null {
  for (const entry of VOICE_LANGUAGE_ALIASES) {
    if (entry.aliases.some((alias) => hasToken(text, alias))) {
      return entry.code;
    }
  }
  return null;
}

export function extractSubjectId(text: string): SubjectId | null {
  for (const entry of VOICE_SUBJECT_ALIASES) {
    if (entry.aliases.some((alias) => hasToken(text, alias))) {
      return entry.id;
    }
  }
  return null;
}

function extractDifficulty(text: string): DifficultyLevel | null {
  if (hasAnyToken(text, ['beginner', 'basic', 'basics', 'easy', 'starter', 'அடிப்படை'])) {
    return 'beginner';
  }
  if (hasAnyToken(text, ['intermediate', 'medium', 'standard'])) {
    return 'intermediate';
  }
  if (hasAnyToken(text, ['advanced', 'expert', 'hard', 'deep', 'in-depth'])) {
    return 'advanced';
  }
  return null;
}

function extractSettingsSection(text: string): SettingsSectionId | undefined {
  if (
    hasAnyToken(text, [
      'voice settings',
      'my voice settings',
      'audio settings',
      'speech settings',
      'microphone settings',
      'voice settings open pannu',
    ])
  ) {
    return 'voice';
  }
  if (
    hasAnyToken(text, [
      'language settings',
      'the language settings',
      'my language settings',
      'languages settings',
    ])
  ) {
    return 'languages';
  }
  if (hasAnyToken(text, ['accessibility settings', 'accessibility preferences'])) {
    return 'accessibility';
  }
  if (hasAnyToken(text, ['blint settings', 'blint mode settings', 'blind settings', 'blind mode settings'])) {
    return 'blint';
  }
  if (hasAnyToken(text, ['tutor settings', 'ai tutor settings'])) {
    return 'tutor';
  }
  if (hasAnyToken(text, ['learning settings', 'goal settings'])) {
    return 'learning';
  }
  if (hasAnyToken(text, ['privacy settings', 'data settings'])) {
    return 'privacy';
  }
  if (hasAnyToken(text, ['about settings', 'diagnostics'])) {
    return 'about';
  }
  if (hasAnyToken(text, ['theme settings', 'general settings', 'appearance settings'])) {
    return 'general';
  }
  return undefined;
}

function detectContradiction(normalized: string): string | null {
  const lower = normalized.toLowerCase();
  if (
    hasAnyToken(lower, ['dark mode', 'dark theme']) &&
    hasAnyToken(lower, ['light mode', 'light theme'])
  ) {
    return 'You asked for both dark mode and light mode. Which theme would you like?';
  }
  if (
    hasAnyToken(lower, ['turn on hands-free', 'enable hands-free', 'start hands-free']) &&
    hasAnyToken(lower, ['turn off hands-free', 'disable hands-free', 'stop hands-free'])
  ) {
    return 'You asked to both enable and disable Hands-Free mode. Which would you like?';
  }
  if (
    hasAnyToken(lower, ['enter blint', 'open blint', 'start blint']) &&
    hasAnyToken(lower, ['exit blint', 'leave blint', 'close blint'])
  ) {
    return 'You asked to both enter and exit Blind Mode. Please say one at a time.';
  }
  if (
    hasAnyToken(lower, ['slower', 'slow down']) &&
    hasAnyToken(lower, ['faster', 'speed up'])
  ) {
    return 'You asked to speak both slower and faster. Which speed do you prefer?';
  }
  return null;
}

function looksLikeAppCommandSegment(text: string): boolean {
  return hasAnyToken(text, [
    'open', 'go to', 'go', 'take me', 'enter', 'switch', 'enable', 'turn on', 'turn off',
    'set', 'change', 'navigate', 'start', 'show', 'explore', 'blint', 'tutor', 'home',
    'settings', 'history', 'dark mode', 'light mode', 'theme', 'language', 'voice', 'progress',
    'explain', 'teach', 'ask', 'tell me', 'quiz', 'speak', 'practice', 'search', 'filter',
    'select', 'make it', 'give me', 'summarize', 'continue', 'find', 'read', 'reset',
    'pannu', 'kaatu', 'kathukodu', 'sollu', 'podu',
  ]);
}

function splitCompoundUtterance(cleaned: string): string[] {
  // 1. Multi-sentence split (e.g., "Go to Settings. I want to change my theme.")
  const sentenceParts = cleaned
    .split(/(?:[.!?]|;)+\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (
    sentenceParts.length === 2 &&
    looksLikeAppCommandSegment(sentenceParts[0]) &&
    looksLikeAppCommandSegment(sentenceParts[1])
  ) {
    return sentenceParts;
  }

  // 2. Preserve single learning queries like "compare acids and bases" or "explain gravity and inertia"
  const compoundBridge = /\b(?:and then|and also|and|then)\b/i;
  if (!compoundBridge.test(cleaned)) {
    return [cleaned];
  }

  const parts = cleaned
    .split(/\s+(?:and then|and also|then|and)\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length !== 2) {
    return [cleaned];
  }

  const [first, second] = parts;
  const firstLooksLikeCommand =
    hasAnyToken(first, [
      'open', 'go to', 'go', 'take me', 'enter', 'switch', 'enable', 'turn on', 'turn off',
      'set', 'change', 'navigate', 'start', 'show', 'explore', 'blint', 'tutor', 'home',
      'settings', 'history', 'dark mode', 'light mode',
    ]);
  const secondLooksLikeAction =
    hasAnyToken(second, [
      'explain', 'teach', 'ask', 'tell me', 'quiz', 'show', 'open', 'enable', 'turn on',
      'turn off', 'set', 'switch', 'change', 'speak', 'practice', 'search', 'start',
      'filter', 'select', 'make it', 'give me', 'summarize', 'continue', 'find', 'read',
      'pannu', 'kaatu', 'kathukodu', 'sollu', 'podu',
    ]);

  if (firstLooksLikeCommand && secondLooksLikeAction) {
    return [first, second];
  }
  return [cleaned];
}

function classifySingleSegment(
  segment: string,
  context: VoiceContextSnapshot
): VoiceIntent {
  const lower = segment.toLowerCase().trim();
  const stripped = stripLeadingWakeWords(segment);
  const sLower = stripped.toLowerCase();

  if (!sLower || sLower.length < 2) {
    return {
      category: 'unknown',
      priority: 8,
      confidence: 0,
      reason: 'Empty or too short transcript.',
    };
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 1: Emergency interruption / Stop speaking
  // ---------------------------------------------------------------------------
  if (
    /^(stop|stop speaking|stop talking|be quiet|quiet|shh|silence|hush|shut up|voice stop|voice stop pannu|pesuratha niruthu|நிறுத்து|பேசுவதை நிறுத்து|படிப்பதை நிறுத்து|போதும் நிறுத்து|போதும்|बंद करो)$/i.test(
      sLower
    ) ||
    hasAnyToken(sLower, [
      'stop speaking',
      'stop talking',
      'voice stop pannu',
      'stop the voice',
      'stop audio',
      'stop reading',
      'stop reading this page',
      'stop reading the page',
      'பேசுவதை நிறுத்து',
      'படிப்பதை நிறுத்து',
      'போதும் நிறுத்து',
      'पढ़ना बंद करो',
      'बंद करो',
    ])
  ) {
    return {
      category: 'audio',
      priority: 1,
      confidence: 0.99,
      action: { type: 'stop_speaking' },
    };
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 2: Stop listening / Mute / Core audio transport & Read Page controls
  // ---------------------------------------------------------------------------
  if (
    hasAnyToken(sLower, ['stop listening', 'turn off mic', 'close mic', 'mic off', 'மைக் நிறுத்து'])
  ) {
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.97,
      action: { type: 'stop_listening' },
    };
  }

  if (/^(mute|mute voice|mute audio|turn off voice|disable voice)$/i.test(sLower)) {
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.96,
      action: { type: 'mute' },
    };
  }

  if (/^(unmute|unmute voice|unmute audio|turn on voice|enable voice)$/i.test(sLower)) {
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.96,
      action: { type: 'unmute' },
    };
  }

  if (
    hasAnyToken(sLower, ['turn on hands-free', 'enable hands-free', 'start hands-free', 'hands-free on'])
  ) {
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.96,
      action: { type: 'hands_free', enabled: true },
    };
  }

  if (
    hasAnyToken(sLower, ['turn off hands-free', 'disable hands-free', 'stop hands-free', 'hands-free off'])
  ) {
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.96,
      action: { type: 'hands_free', enabled: false },
    };
  }

  if (
    /^(pause|pause speaking|pause voice|pause audio|pause reading|pause the reading|hold on)$/i.test(
      sLower
    ) ||
    hasAnyToken(sLower, ['pause reading', 'pause page reading', 'படிப்பதை நிறுத்தி வை'])
  ) {
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.95,
      action: { type: 'pause' },
    };
  }

  if (
    /^(resume|resume speaking|resume voice|continue speaking|resume reading|continue reading|unpause)$/i.test(
      sLower
    ) ||
    hasAnyToken(sLower, ['resume reading', 'continue reading', 'தொடர்ந்து படி', 'மீண்டும் படி'])
  ) {
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.95,
      action: { type: 'resume' },
    };
  }

  if (
    hasAnyToken(sLower, [
      'read this page',
      'read the page',
      'read page',
      'read current page',
      'read this screen',
      'read screen',
      'read the screen',
      'read aloud',
      'read the important things here',
      'read important things',
      'read what is on this page',
      'read what is here',
      'read everything on this page',
      'read page content',
      'read main content',
      'இந்தப் பக்கத்தைப் படி',
      'இந்த பக்கத்தைப் படி',
      'இந்த பக்கத்தை படி',
      'இந்தப் பக்கத்தை படி',
      'பக்கத்தைப் படி',
      'பக்கத்தை படி',
      'இந்த page படிச்சு சொல்லு',
      'இந்த page படி',
      'இந்த பேஜ் படி',
      'இதுல முக்கியமானது சொல்லு',
      'முக்கியமானதை படி',
      'page padi',
      'page padichu sollu',
      'intha page padi',
      'इस पेज को पढ़ें',
      'इस पेज को पढ़ो',
      'पेज पढ़ो',
      'पेज पढ़ें',
    ]) ||
    /^(?:read|speak)\s+(?:me\s+)?(?:this|the|current)?\s*(?:page|screen|content|important things.*)$/i.test(
      sLower
    )
  ) {
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.97,
      action: { type: 'read_page' },
    };
  }

  if (sLower === 'continue' && context.currentPage === 'blint') {
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.9,
      action: { type: 'resume' },
    };
  }

  if (hasAnyToken(sLower, ['start listening', 'listen to me'])) {
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.93,
      action: { type: 'start_listening' },
    };
  }

  if (
    /^(repeat|repeat that|replay|replay that|play again|replay audio|repeat pannu|speak again|say that again|say it again|read that again|மறுபடியும் சொல்லு|மீண்டும் சொல்லு)$/i.test(
      sLower
    ) ||
    hasAnyToken(sLower, ['repeat pannu', 'replay audio', 'மீண்டும் சொல்லு', 'மறுபடியும் சொல்லு'])
  ) {
    if (context.isQuizOpen) {
      return {
        category: 'explore',
        priority: 2,
        confidence: 0.95,
        action: { type: 'quiz_repeat' },
      };
    }
    if (context.currentPage === 'languages') {
      return {
        category: 'language_learning',
        priority: 2,
        confidence: 0.94,
        action: { type: 'repeat_phrase' },
      };
    }
    return {
      category: 'audio',
      priority: 2,
      confidence: 0.94,
      action: { type: 'repeat' },
    };
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 3: Pending Confirmation & Clarification Handling
  // ---------------------------------------------------------------------------
  if (context.pendingConfirmation) {
    if (
      hasAnyToken(sLower, [
        'confirm',
        'confirm reset',
        'confirm delete',
        'confirm clear',
        'yes confirm',
        'yes do it',
        'yes delete',
        'yes clear',
        'yes reset',
        'proceed',
        'ஆம் உறுதி',
      ]) ||
      /^(yes|yep|yeah|sure|ok confirm|okay confirm)$/i.test(sLower)
    ) {
      return {
        category: 'confirmation',
        priority: 3,
        confidence: 0.98,
        action: { type: 'confirm' },
      };
    }
    if (
      hasAnyToken(sLower, ['cancel', 'no', 'never mind', 'abort', 'do not', "don't", 'வேண்டாம்'])
    ) {
      return {
        category: 'confirmation',
        priority: 3,
        confidence: 0.98,
        action: { type: 'cancel' },
      };
    }
  }

  if (context.pendingLanguageClarificationCode) {
    const code = context.pendingLanguageClarificationCode;
    if (hasAnyToken(sLower, ['all', 'all languages', 'everything', 'whole app', 'full app', 'எல்லாம்', 'முழுவதும்'])) {
      return {
        category: 'settings',
        priority: 3,
        confidence: 0.96,
        action: { type: 'all_languages', languageCode: code },
      };
    }
    if (hasAnyToken(sLower, ['explanation', 'explain', 'explanations'])) {
      return {
        category: 'settings',
        priority: 3,
        confidence: 0.95,
        action: { type: 'explanation_language', languageCode: code },
      };
    }
    if (hasAnyToken(sLower, ['voice', 'speak', 'speaking', 'audio', 'tts'])) {
      return {
        category: 'settings',
        priority: 3,
        confidence: 0.95,
        action: { type: 'tutor_voice_language', languageCode: code },
      };
    }
    if (hasAnyToken(sLower, ['learning', 'learn', 'practice'])) {
      return {
        category: 'settings',
        priority: 3,
        confidence: 0.95,
        action: { type: 'learning_language', languageCode: code },
      };
    }
    if (hasAnyToken(sLower, ['interface', 'ui', 'menus'])) {
      return {
        category: 'settings',
        priority: 3,
        confidence: 0.95,
        action: { type: 'interface_language', languageCode: code },
      };
    }
    if (hasAnyToken(sLower, ['microphone', 'recognition', 'listen'])) {
      return {
        category: 'settings',
        priority: 3,
        confidence: 0.95,
        action: { type: 'recognition_language', languageCode: code },
      };
    }
    if (hasAnyToken(sLower, ['cancel', 'never mind', 'no'])) {
      return {
        category: 'confirmation',
        priority: 3,
        confidence: 0.95,
        action: { type: 'cancel' },
      };
    }
  }

  if (/^(cancel|never mind|close this|close panel|close assistant)$/i.test(sLower)) {
    if (sLower === 'close this' && context.isQuizOpen) {
      return {
        category: 'explore',
        priority: 3,
        confidence: 0.92,
        action: { type: 'quiz_finish' },
      };
    }
    return {
      category: 'navigation',
      priority: 3,
      confidence: 0.92,
      action: { type: 'close_panel' },
    };
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 4: Active Quiz / Language Learning / Blint In-Context Commands
  // ---------------------------------------------------------------------------
  if (context.isQuizOpen) {
    if (hasAnyToken(sLower, ['restart quiz', 'restart the quiz', 'retry quiz', 'try again'])) {
      return { category: 'explore', priority: 4, confidence: 0.95, action: { type: 'quiz_restart' } };
    }
    if (hasAnyToken(sLower, ['next question', 'skip question', 'next'])) {
      return { category: 'explore', priority: 4, confidence: 0.95, action: { type: 'quiz_next' } };
    }
    if (hasAnyToken(sLower, ['repeat the question', 'repeat question', 'read question again'])) {
      return { category: 'explore', priority: 4, confidence: 0.95, action: { type: 'quiz_repeat' } };
    }
    if (hasAnyToken(sLower, ['explain the answer', 'why is that', 'explain answer'])) {
      return { category: 'explore', priority: 4, confidence: 0.94, action: { type: 'quiz_explain' } };
    }
    if (hasAnyToken(sLower, ['show my score', 'what is my score', 'my score'])) {
      return { category: 'explore', priority: 4, confidence: 0.95, action: { type: 'quiz_score' } };
    }
    if (hasAnyToken(sLower, ['finish the quiz', 'finish quiz', 'end quiz', 'close quiz', 'exit quiz'])) {
      return { category: 'explore', priority: 4, confidence: 0.95, action: { type: 'quiz_finish' } };
    }
    const optionMatch = sLower.match(/^(?:option|answer|choice)?\s*([a-d]|[1-4])$/i);
    if (optionMatch) {
      const token = optionMatch[1].toLowerCase();
      const map: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
      if (token in map) {
        return {
          category: 'explore',
          priority: 4,
          confidence: 0.92,
          action: { type: 'quiz_answer', optionIndex: map[token] },
        };
      }
    }
  }

  // Blint-specific UI controls (work anywhere when Blint active, or explicitly requested)
  if (hasAnyToken(sLower, ['show transcript', 'open transcript', 'view transcript', 'transcript kaatu'])) {
    return { category: 'blint', priority: 4, confidence: 0.95, action: { type: 'show_transcript' } };
  }
  if (hasAnyToken(sLower, ['hide transcript', 'close transcript'])) {
    return { category: 'blint', priority: 4, confidence: 0.95, action: { type: 'hide_transcript' } };
  }
  if (
    hasAnyToken(sLower, ['save this concept', 'save concept', 'save this note', 'save this explanation'])
  ) {
    return { category: 'blint', priority: 4, confidence: 0.95, action: { type: 'save_concept' } };
  }
  if (hasAnyToken(sLower, ['end session', 'reset session', 'start fresh session'])) {
    return { category: 'blint', priority: 4, confidence: 0.92, action: { type: 'end_session' } };
  }
  const focusMatch = stripped.match(/(?:change|set)\s+(?:session\s+)?focus\s+(?:to\s+)?(.+)/i);
  if (focusMatch && focusMatch[1]?.trim()) {
    return {
      category: 'blint',
      priority: 4,
      confidence: 0.92,
      action: { type: 'set_focus', focus: focusMatch[1].trim() },
    };
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 4B: Destructive actions (MUST route to confirmation, never silent)
  // ---------------------------------------------------------------------------
  if (
    hasAnyToken(sLower, [
      'reset all data',
      'reset everything',
      'factory reset',
      'clear all app data',
      'erase all data',
    ])
  ) {
    return {
      category: 'settings',
      priority: 4,
      confidence: 0.96,
      action: { type: 'request_reset_all_data' },
    };
  }

  if (
    hasAnyToken(sLower, [
      'reset settings',
      'reset my settings',
      'reset settings to defaults',
      'restore default settings',
      'default settings',
    ])
  ) {
    return {
      category: 'settings',
      priority: 4,
      confidence: 0.96,
      action: { type: 'request_reset_settings' },
    };
  }

  if (
    hasAnyToken(sLower, [
      'reset my learning statistics',
      'reset my learning progress',
      'reset learning progress',
      'reset progress',
      'reset my progress',
      'clear my progress',
    ])
  ) {
    return {
      category: 'progress',
      priority: 4,
      confidence: 0.96,
      action: { type: 'request_reset_progress' },
    };
  }

  if (
    hasAnyToken(sLower, [
      'clear my history',
      'clear history',
      'delete all conversations',
      'clear all history',
      'erase history',
    ])
  ) {
    return {
      category: 'history',
      priority: 4,
      confidence: 0.96,
      action: { type: 'request_clear_history' },
    };
  }

  const deleteConceptMatch = stripped.match(
    /(?:delete|remove)\s+(?:my\s+)?(?:saved\s+)?concept(?:\s+(?:about|for|titled))?\s*(.*)/i
  );
  if (deleteConceptMatch) {
    return {
      category: 'progress',
      priority: 4,
      confidence: 0.95,
      action: {
        type: 'request_delete_saved_concept',
        query: deleteConceptMatch[1]?.trim() || undefined,
      },
    };
  }

  if (
    hasAnyToken(sLower, [
      'delete this conversation',
      'delete conversation',
      'remove this conversation',
      'delete this chat',
    ])
  ) {
    return {
      category: 'history',
      priority: 4,
      confidence: 0.95,
      action: { type: 'request_delete_current' },
    };
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 4C: Universal Navigation Controls
  // ---------------------------------------------------------------------------
  if (
    hasAnyToken(sLower, [
      'exit blint mode',
      'exit blint',
      'leave blint mode',
      'leave blint',
      'close blint',
      'return to normal mode',
      'normal mode',
      'blint mode exit pannu',
    ])
  ) {
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.97,
      action: { type: 'exit_blint' },
    };
  }

  if (hasAnyToken(sLower, ['exit settings', 'leave settings', 'close settings'])) {
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.96,
      action: { type: 'exit_settings' },
    };
  }

  if (
    hasAnyToken(sLower, [
      'go back',
      'return to the previous page',
      'return to previous page',
      'previous page',
      'back page',
      'pinnadi po',
      'பின்செல்',
    ]) ||
    sLower === 'back'
  ) {
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.96,
      action: { type: 'back' },
    };
  }

  if (hasAnyToken(sLower, ['go forward', 'next page', 'forward'])) {
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.93,
      action: { type: 'forward' },
    };
  }

  // Home navigation (English + Tamil + Tanglish)
  if (
    hasAnyToken(sLower, [
      'open home',
      'go home',
      'go to home',
      'home page',
      'return to main page',
      'main page',
      'my home',
      'dashboard',
      'main menu',
      'home ku po',
      'home ku போ',
      'home page ku po',
      'veetukku po',
      'dashboard open pannu',
      'முகப்பு',
    ]) &&
    !hasAnyToken(sLower, ['explain', 'what is', 'teach me'])
  ) {
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.96,
      action: { type: 'navigate', page: 'home' },
    };
  }

  // Blind Mode navigation (English + Tamil + Tanglish)
  if (
    hasAnyToken(sLower, [
      'open blint mode',
      'enter blint mode',
      'start blint mode',
      'blint mode',
      'blint ku po',
      'blint mode open pannu',
      'blint mode start pannu',
      'immersive learning',
      'distraction-free mode',
      'distraction free mode',
      'start voice learning',
      'கண்பார்வையற்ற பயன்முறை',
      'பார்வையற்ற பயன்முறை',
    ]) &&
    !hasAnyToken(sLower, ['settings', 'hide sidebar', 'show sidebar', 'focus view'])
  ) {
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.96,
      action: { type: 'navigate', page: 'blint' },
    };
  }

  // Settings navigation (with optional deep-link section + natural phrasings)
  const settingsSection = extractSettingsSection(sLower);
  const mentionedLangEarly = extractLanguageCode(sLower);

  // "Where can I change the language?" / "Actually, I want to change the language" / "En language change pannanum"
  if (
    !mentionedLangEarly &&
    hasAnyToken(sLower, [
      'change the language',
      'change my language',
      'change language',
      'switch language',
      'switch the language',
      'en language change pannanum',
      'language change pannanum',
      'language change pannu',
      'where can i change the language',
    ])
  ) {
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.96,
      action: { type: 'navigate', page: 'settings', settingsSection: 'languages' },
    };
  }

  // "I want to change my theme" (without specifying dark/light/system) -> open Settings > General
  if (
    hasAnyToken(sLower, ['change my theme', 'change the theme', 'change theme', 'switch theme']) &&
    !hasAnyToken(sLower, ['dark', 'light', 'system', 'auto'])
  ) {
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.95,
      action: { type: 'navigate', page: 'settings', settingsSection: 'general' },
    };
  }

  if (
    settingsSection ||
    hasAnyToken(sLower, [
      'open settings',
      'open my settings',
      'open the settings',
      'go to settings',
      'go to the settings',
      'take me to settings',
      'take me to the settings',
      'change my settings',
      'change settings',
      'settings page',
      'see my settings',
      'show settings',
      'show me settings',
      'show my settings',
      'change my preferences',
      'preferences',
      'settings open pannu',
      'settings ku po',
      'அமைப்புகள்',
      'அமைப்புகளைத் திற',
      'அமைப்புகளை திற',
      'அமைப்புகளுக்கு செல்',
      'அமைப்புகளுக்கு போ',
      'सेटिंग्स खोलो',
      'सेटिंग्स',
    ]) ||
    /^(?:settings|my settings)$/i.test(sLower)
  ) {
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.96,
      action: { type: 'navigate', page: 'settings', settingsSection },
    };
  }

  // History actions & navigation
  if (
    hasAnyToken(sLower, [
      'continue my last lesson',
      'continue my last conversation',
      'open my last lesson',
      'open my last conversation',
      'continue yesterday',
      'resume my last',
      'last lesson',
      'என் பழைய பாடத்தைத் திற',
      'பழைய பாடத்தைத் திற',
    ])
  ) {
    return {
      category: 'history',
      priority: 4,
      confidence: 0.95,
      action: { type: 'continue_last' },
    };
  }

  const findConvMatch = stripped.match(
    /(?:find|open|continue|resume|show)\s+(?:my\s+)?(?:last\s+|previous\s+)?(.+?)\s+(?:conversation|lesson|chat|session)/i
  );
  if (findConvMatch && findConvMatch[1]) {
    const queryTerm = findConvMatch[1].trim();
    if (!['last', 'previous', 'new', 'a', 'learning'].includes(queryTerm.toLowerCase())) {
      return {
        category: 'history',
        priority: 4,
        confidence: 0.93,
        action: {
          type: 'find_conversation',
          query: queryTerm,
          subject: extractSubjectId(queryTerm) ?? undefined,
        },
      };
    }
  }

  if (
    hasAnyToken(sLower, [
      'bookmark this',
      'bookmark conversation',
      'save this conversation',
      'star this conversation',
    ])
  ) {
    return {
      category: 'history',
      priority: 4,
      confidence: 0.94,
      action: { type: 'bookmark_current' },
    };
  }

  const renameMatch = stripped.match(/rename\s+(?:this\s+)?(?:conversation|chat|session)(?:\s+to\s+(.+))?/i);
  if (renameMatch) {
    return {
      category: 'history',
      priority: 4,
      confidence: 0.92,
      action: { type: 'rename_current', newTitle: renameMatch[1]?.trim() || undefined },
    };
  }

  if (
    hasAnyToken(sLower, [
      'open history',
      'open my history',
      'open my learning history',
      'open learning history',
      'go to history',
      'take me to history',
      'show history',
      'show my history',
      'show me my history',
      'previous conversations',
      'past conversations',
      'conversation history',
      'learning history',
      'history open pannu',
      'வரலாறு',
    ])
  ) {
    return {
      category: 'history',
      priority: 4,
      confidence: 0.95,
      action: { type: 'open_history' },
    };
  }

  // Progress / My Learning queries & navigation
  if (hasAnyToken(sLower, ['learning streak', 'my streak', 'what is my streak', 'current streak'])) {
    return { category: 'progress', priority: 4, confidence: 0.96, action: { type: 'query_streak' } };
  }
  if (hasAnyToken(sLower, ['how much time did i study', 'study time', 'active learning time', 'minutes studied'])) {
    return { category: 'progress', priority: 4, confidence: 0.95, action: { type: 'query_time' } };
  }
  if (
    hasAnyToken(sLower, [
      'how many lessons',
      'how much have i learned',
      'lessons have i completed',
      'நான் எவ்வளவு கற்றிருக்கேன்',
      'எவ்வளவு கற்றிருக்கேன்',
      'எவ்வளவு படிச்சிருக்கேன்',
    ])
  ) {
    return { category: 'progress', priority: 4, confidence: 0.94, action: { type: 'query_lessons' } };
  }
  if (hasAnyToken(sLower, ['what did i learn today', 'learned today', 'studied today'])) {
    return { category: 'progress', priority: 4, confidence: 0.94, action: { type: 'query_today' } };
  }
  if (hasAnyToken(sLower, ['how many quizzes', 'quizzes have i completed', 'quiz count'])) {
    return { category: 'progress', priority: 4, confidence: 0.95, action: { type: 'query_quizzes' } };
  }
  if (hasAnyToken(sLower, ['show my saved concepts', 'saved concepts', 'saved notes'])) {
    return { category: 'progress', priority: 4, confidence: 0.95, action: { type: 'show_saved_concepts' } };
  }
  if (hasAnyToken(sLower, ['read my daily goals', 'my daily goals', 'show my learning goals', 'learning goals'])) {
    return { category: 'progress', priority: 4, confidence: 0.94, action: { type: 'read_goals' } };
  }
  if (
    hasAnyToken(sLower, [
      'open my learning',
      'show my learning',
      'go to my learning',
      'take me to my learning',
      'my learning',
      'show my progress',
      'show me my progress',
      'take me to my progress',
      'go to my progress',
      'what is my progress',
      'how is my progress',
      'check my progress',
      'my progress',
      'my learning progress',
      'learning statistics',
      'progress page',
      'progress page open pannu',
      'en progress kaatu',
      'progress kaatu',
      'where i see my learning progress',
      'என் கற்றல்',
      'என் முன்னேற்றம்',
      'என்ன progress',
      'मेरी प्रगति क्या है',
    ])
  ) {
    return { category: 'progress', priority: 4, confidence: 0.95, action: { type: 'show_overview' } };
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 5: Settings & Accessibility Commands
  // ---------------------------------------------------------------------------
  // Theme
  if (
    hasAnyToken(sLower, [
      'enable dark mode',
      'turn on dark mode',
      'dark mode',
      'dark theme',
      'dark theme podu',
      'theme dark',
      'dark mode enable pannu',
      'theme dark ah change pannu',
    ])
  ) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.97,
      action: { type: 'theme', theme: 'dark' as ThemePreference },
    };
  }
  if (
    hasAnyToken(sLower, [
      'enable light mode',
      'turn on light mode',
      'light mode',
      'light theme',
      'light theme podu',
      'theme light',
      'light mode enable pannu',
    ])
  ) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.97,
      action: { type: 'theme', theme: 'light' as ThemePreference },
    };
  }
  if (hasAnyToken(sLower, ['system theme', 'use system theme', 'auto theme', 'default theme'])) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.96,
      action: { type: 'theme', theme: 'system' as ThemePreference },
    };
  }

  // Accessibility
  if (
    hasAnyToken(sLower, [
      'make the text bigger',
      'make text bigger',
      'make text larger',
      'larger text',
      'enable large text',
      'large text',
      'bigger font',
      'increase text size',
    ])
  ) {
    const scale = hasAnyToken(sLower, ['extra large', 'largest', 'huge', 'xl']) ? 'xlarge' : 'large';
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.96,
      action: { type: 'accessibility_text_scale', scale },
    };
  }
  if (hasAnyToken(sLower, ['normal text', 'default text size', 'smaller text', 'reset text size'])) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.95,
      action: { type: 'accessibility_text_scale', scale: 'normal' },
    };
  }
  if (hasAnyToken(sLower, ['turn on high contrast', 'enable high contrast', 'high contrast on', 'high contrast'])) {
    const disabling = hasAnyToken(sLower, ['turn off', 'disable', 'off']);
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.96,
      action: { type: 'accessibility_high_contrast', enabled: !disabling },
    };
  }
  if (hasAnyToken(sLower, ['reduce animations', 'reduced motion', 'reduce motion', 'stop animations'])) {
    const disabling = hasAnyToken(sLower, ['turn off', 'disable', 'allow animations']);
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.95,
      action: { type: 'accessibility_reduced_motion', enabled: !disabling },
    };
  }
  if (hasAnyToken(sLower, ['enable enhanced focus', 'enhanced focus', 'stronger focus'])) {
    const disabling = hasAnyToken(sLower, ['turn off', 'disable']);
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.95,
      action: { type: 'accessibility_enhanced_focus', enabled: !disabling },
    };
  }
  if (hasAnyToken(sLower, ['make everything easier to read', 'easier to read', 'reading mode'])) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.93,
      action: { type: 'accessibility_readable_preset' },
    };
  }

  // Voice speed, volume, test voice & gender
  if (
    hasAnyToken(sLower, [
      'speak slower',
      'speak slowly',
      'slower voice',
      'slow down',
      'voice slow pannu',
      'speed kammi pannu',
      'slow pannu',
      'மெதுவாக பேசு',
    ])
  ) {
    return { category: 'settings', priority: 5, confidence: 0.96, action: { type: 'speech_rate', direction: 'slower' } };
  }
  if (
    hasAnyToken(sLower, [
      'speak faster',
      'faster voice',
      'speed up',
      'voice speed increase pannu',
      'speed increase pannu',
      'voice fast pannu',
      'fast pannu',
      'வேகமாக பேசு',
    ])
  ) {
    return { category: 'settings', priority: 5, confidence: 0.96, action: { type: 'speech_rate', direction: 'faster' } };
  }
  if (
    hasAnyToken(sLower, [
      'use normal speed',
      'normal speed',
      'normal voice speed',
      'reset speed',
      'reset voice speed',
      'default speed',
      'regular speed',
    ])
  ) {
    return { category: 'settings', priority: 5, confidence: 0.96, action: { type: 'speech_rate', direction: 'normal' } };
  }
  if (
    hasAnyToken(sLower, [
      'increase volume',
      'volume up',
      'turn up volume',
      'turn up the volume',
      'louder',
      'sound increase pannu',
      'volume increase pannu',
      'சத்தத்தை அதிகப்படுத்து',
      'சத்தம் அதிகப்படுத்து',
      'ஒலியை அதிகப்படுத்து',
    ])
  ) {
    return { category: 'settings', priority: 5, confidence: 0.96, action: { type: 'speech_volume', direction: 'up' } };
  }
  if (
    hasAnyToken(sLower, [
      'decrease volume',
      'volume down',
      'turn down volume',
      'turn down the volume',
      'quieter',
      'lower volume',
      'sound kammi pannu',
      'volume kammi pannu',
      'சத்தத்தை குறை',
      'சத்தம் குறை',
      'ஒலியை குறை',
    ])
  ) {
    return { category: 'settings', priority: 5, confidence: 0.96, action: { type: 'speech_volume', direction: 'down' } };
  }
  if (hasAnyToken(sLower, ['max volume', 'full volume', 'maximum volume'])) {
    return { category: 'settings', priority: 5, confidence: 0.95, action: { type: 'speech_volume', direction: 'max' } };
  }
  if (hasAnyToken(sLower, ['normal volume', 'default volume', 'reset volume'])) {
    return { category: 'settings', priority: 5, confidence: 0.95, action: { type: 'speech_volume', direction: 'normal' } };
  }
  if (hasAnyToken(sLower, ['test my voice', 'test voice', 'sample voice'])) {
    return { category: 'settings', priority: 5, confidence: 0.96, action: { type: 'test_voice' } };
  }
  if (hasAnyToken(sLower, ['use a female voice', 'female voice'])) {
    return { category: 'settings', priority: 5, confidence: 0.94, action: { type: 'voice_gender', gender: 'female' } };
  }
  if (hasAnyToken(sLower, ['use a male voice', 'male voice'])) {
    return { category: 'settings', priority: 5, confidence: 0.94, action: { type: 'voice_gender', gender: 'male' } };
  }
  if (hasAnyToken(sLower, ['disable voice confirmations', 'turn off voice confirmations'])) {
    return { category: 'settings', priority: 5, confidence: 0.94, action: { type: 'voice_confirmations', enabled: false } };
  }
  if (hasAnyToken(sLower, ['enable voice confirmations', 'turn on voice confirmations'])) {
    return { category: 'settings', priority: 5, confidence: 0.94, action: { type: 'voice_confirmations', enabled: true } };
  }
  if (hasAnyToken(sLower, ['turn on auto speak', 'enable auto speak', 'turn on auto-speak', 'enable auto-speak'])) {
    return { category: 'settings', priority: 5, confidence: 0.95, action: { type: 'auto_speak', enabled: true } };
  }
  if (hasAnyToken(sLower, ['turn off auto speak', 'disable auto speak', 'turn off auto-speak', 'disable auto-speak'])) {
    return { category: 'settings', priority: 5, confidence: 0.95, action: { type: 'auto_speak', enabled: false } };
  }
  if (hasAnyToken(sLower, ['push-to-talk', 'use push-to-talk', 'enable push-to-talk'])) {
    return { category: 'settings', priority: 5, confidence: 0.95, action: { type: 'voice_input_mode', mode: 'push-to-talk' } };
  }
  if (hasAnyToken(sLower, ['tap to speak', 'tap mode', 'use tap to speak'])) {
    return { category: 'settings', priority: 5, confidence: 0.95, action: { type: 'voice_input_mode', mode: 'tap' } };
  }
  if (hasAnyToken(sLower, ['always show transcripts', 'turn on live captions', 'enable live captions', 'turn on captions'])) {
    return { category: 'settings', priority: 5, confidence: 0.95, action: { type: 'always_show_transcripts', enabled: true } };
  }
  if (hasAnyToken(sLower, ['turn off live captions', 'disable live captions', 'turn off captions', 'hide live captions'])) {
    return { category: 'settings', priority: 5, confidence: 0.95, action: { type: 'always_show_transcripts', enabled: false } };
  }
  if (hasAnyToken(sLower, ['hide sidebar in blint', 'enable focus view', 'turn on focus view', 'distraction-free view on'])) {
    return { category: 'settings', priority: 5, confidence: 0.94, action: { type: 'blint_focus_view', enabled: true } };
  }
  if (hasAnyToken(sLower, ['show sidebar in blint', 'disable focus view', 'turn off focus view', 'distraction-free view off'])) {
    return { category: 'settings', priority: 5, confidence: 0.94, action: { type: 'blint_focus_view', enabled: false } };
  }

  // Daily goal minutes (English + Tanglish: "Daily goal 30 minutes set pannu")
  const goalMinutesMatch = sLower.match(
    /(?:set\s+)?(?:my\s+)?daily\s+goal\s+(?:to\s+)?(\d{1,3})\s*(?:minutes?|mins?)?/i
  );
  if (goalMinutesMatch) {
    const minutes = Number.parseInt(goalMinutesMatch[1], 10);
    if (Number.isFinite(minutes) && minutes >= 5 && minutes <= 180) {
      return {
        category: 'settings',
        priority: 5,
        confidence: 0.96,
        action: { type: 'daily_goal', minutes },
      };
    }
  }

  // Default / preferred subject
  const defaultSubjectMatch = extractSubjectId(sLower);
  if (
    defaultSubjectMatch &&
    hasAnyToken(sLower, ['default subject', 'preferred subject', 'favorite subject'])
  ) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.95,
      action: { type: 'default_subject', subject: defaultSubjectMatch },
    };
  }

  // AI Tutor Personality (all 7 options)
  if (hasAnyToken(sLower, ['personality', 'tutor tone', 'be more'])) {
    const personalities: readonly TutorPersonality[] = [
      'friendly',
      'calm',
      'encouraging',
      'curious',
      'socratic',
      'direct',
      'playful',
    ];
    const matchedPersonality = personalities.find((p) => hasToken(sLower, p));
    if (matchedPersonality) {
      return {
        category: 'settings',
        priority: 5,
        confidence: 0.95,
        action: { type: 'personality', personality: matchedPersonality },
      };
    }
  }

  // Learning preferences (difficulty / depth / style / format)
  const mentionedDifficulty = extractDifficulty(sLower);
  if (
    mentionedDifficulty &&
    hasAnyToken(sLower, ['difficulty', 'level', 'make the difficulty', 'set difficulty', 'change difficulty'])
  ) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.95,
      action: { type: 'difficulty', difficulty: mentionedDifficulty },
    };
  }
  if (
    hasAnyToken(sLower, [
      'explain in simple words',
      'use simple words',
      'give me a short answer',
      'short answers',
      'use short explanations',
      'short explanations',
      'concise explanations',
    ])
  ) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.92,
      action: { type: 'explanation_length', length: 'concise' },
    };
  }
  if (hasAnyToken(sLower, ['balanced explanations', 'use balanced explanations', 'normal explanation length'])) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.93,
      action: { type: 'explanation_length', length: 'balanced' },
    };
  }
  if (
    hasAnyToken(sLower, ['use detailed explanations', 'detailed explanations', 'in-depth explanations'])
  ) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.93,
      action: { type: 'explanation_length', length: 'detailed' },
    };
  }
  if (
    hasAnyToken(sLower, [
      'teach me interactively',
      "don't give me the answer",
      'let me think',
      'socratic style',
      'socratic teaching style',
      'use socratic',
    ])
  ) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.93,
      action: { type: 'teaching_style', style: 'socratic' as TeachingStyle },
    };
  }
  if (hasAnyToken(sLower, ['step-by-step style', 'step-by-step teaching', 'use step-by-step'])) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.94,
      action: { type: 'teaching_style', style: 'step-by-step' as TeachingStyle },
    };
  }
  if (hasAnyToken(sLower, ['analogy-first', 'analogy style', 'analogy teaching'])) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.94,
      action: { type: 'teaching_style', style: 'analogy-first' as TeachingStyle },
    };
  }
  if (hasAnyToken(sLower, ['conversational style', 'conversational teaching'])) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.94,
      action: { type: 'teaching_style', style: 'conversational' as TeachingStyle },
    };
  }
  if (hasAnyToken(sLower, ['use a quiz format', 'structured format', 'bullet format', 'structured responses'])) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.92,
      action: { type: 'response_format', format: 'structured' },
    };
  }
  if (hasAnyToken(sLower, ['prose format', 'paragraph format', 'conversational format'])) {
    return {
      category: 'settings',
      priority: 5,
      confidence: 0.92,
      action: { type: 'response_format', format: 'prose' },
    };
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 5B: 5 Independent Language Settings (STRICTLY SEPARATED!)
  // ---------------------------------------------------------------------------
  const mentionedLang = extractLanguageCode(sLower);
  const mentionedSubject = extractSubjectId(sLower);

  if (mentionedLang) {
    // 0. Global All-Languages Switch when user explicitly requests changing ALL / whole app / everything
    const isExplicitGlobalAllSwitch =
      hasAnyToken(sLower, [
        'all language',
        'all languages',
        'every language',
        'whole app',
        'whole application',
        'entire app',
        'entire application',
        'full app',
        'full application',
        'whole website',
        'entire website',
        'entire site',
        'make everything',
        'everything in',
        'everything to',
        'everything into',
        'use everywhere',
        'everywhere',
        'translate the app',
        'translate entire app',
        'translate everything',
        'எல்லாத்தையும்',
        'எல்லாவற்றையும்',
        'முழுவதும்',
        'முழு செயலியையும்',
        'सब कुछ',
      ]) &&
      !hasAnyToken(sLower, ['explain', 'teach']);

    if (isExplicitGlobalAllSwitch) {
      return {
        category: 'settings',
        priority: 5,
        confidence: 0.98,
        action: { type: 'all_languages', languageCode: mentionedLang },
      };
    }

    // 1. Speech Recognition Language
    if (
      hasAnyToken(sLower, [
        'listen to',
        'microphone language',
        'mic language',
        'speech recognition language',
        'recognition language',
        'recognize my',
        'recognize',
      ]) &&
      !hasAnyToken(sLower, ['explain', 'teach'])
    ) {
      return {
        category: 'settings',
        priority: 5,
        confidence: 0.96,
        action: { type: 'recognition_language', languageCode: mentionedLang },
      };
    }

    // 2. Interface Language
    if (hasAnyToken(sLower, ['interface', 'ui language', 'app language', 'menus'])) {
      return {
        category: 'settings',
        priority: 5,
        confidence: 0.96,
        action: { type: 'interface_language', languageCode: mentionedLang },
      };
    }

    // 3. Tutor Voice Language ("Speak in Tamil", "தமிழில் பேசு", "Speak using a Tamil voice")
    if (
      hasAnyToken(sLower, [
        'speak in',
        'speak using',
        'tutor voice',
        'voice language',
        'voice to',
        'using a',
        'tamil voice',
        'hindi voice',
        'english voice',
        'spanish voice',
        'french voice',
        'german voice',
        'japanese voice',
        'arabic voice',
        'தமிழில் பேசு',
        'தமிழ்ல பேசு',
        'ஆங்கிலத்தில் பேசு',
        'tamil la pesu',
        'english la pesu',
      ]) &&
      !hasAnyToken(sLower, ['explain', 'teach'])
    ) {
      return {
        category: 'settings',
        priority: 5,
        confidence: 0.94,
        action: { type: 'tutor_voice_language', languageCode: mentionedLang },
      };
    }

    // 4. Explanation Language (ONLY when no specific topic/subject is also being asked, OR when explicitly setting explanation language)
    const isExplicitExplanationSetting = hasAnyToken(sLower, [
      'switch explanation language',
      'change explanation language',
      'set explanation language',
      'explanation language to',
      'for explanations',
      'answer me in',
    ]);
    const isPureExplainInLanguage =
      !mentionedSubject &&
      (/^(?:explain|answer|reply|talk)\s+(?:in|this in|it in)\s+[a-z\u0B80-\u0BFF\u0900-\u097F]+$/i.test(
        sLower
      ) ||
        /^[a-z\u0B80-\u0BFF]+\s+(?:la|il)\s+(?:explain\s+pannu|sollu|explain)$/i.test(sLower) ||
        /^(?:தமிழில் விளக்கவும்|தமிழில் விளக்கு|தமிழில் சொல்லு|தமிழ்ல சொல்லு|ஆங்கிலத்தில் விளக்கு|ஆங்கிலத்தில் சொல்லு)$/i.test(
          sLower
        ));

    if (isExplicitExplanationSetting) {
      return {
        category: 'settings',
        priority: 5,
        confidence: 0.97,
        action: { type: 'explanation_language', languageCode: mentionedLang },
      };
    }

    if (isPureExplainInLanguage) {
      // If an active conversation exists, re-explain the current topic in that language AND update setting
      if (context.activeConversation && context.activeConversation.messages.length > 0) {
        return {
          category: 'learning',
          priority: 6,
          confidence: 0.95,
          action: {
            type: 'ask_tutor',
            prompt: stripped,
            explanationLanguageOverride: mentionedLang,
            isFollowUp: true,
          },
        };
      }
      return {
        category: 'settings',
        priority: 5,
        confidence: 0.96,
        action: { type: 'explanation_language', languageCode: mentionedLang },
      };
    }

    // 5. Learning Language (explicit setting vs Language Learning page practice)
    if (
      (hasAnyToken(sLower, [
        'change learning language',
        'switch learning language',
        'set learning language',
        'learning language to',
        'i want to learn',
      ]) ||
        /^learn\s+[a-z\u0B80-\u0BFF\u0900-\u097F\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FAF]+$/i.test(
          sLower
        )) &&
      !mentionedSubject
    ) {
      return {
        category: 'settings',
        priority: 5,
        confidence: 0.96,
        action: { type: 'learning_language', languageCode: mentionedLang },
      };
    }

    // 6. Narrow ambiguous phrasing ("Switch to Tamil" / "Change the language to Spanish") -> ask short clarification
    if (
      /^(?:switch|change|set)\s+(?:the\s+language\s+)?to\s+[a-z\u0B80-\u0BFF\u0900-\u097F\u0600-\u06FF\u3040-\u30FF]+$/i.test(
        sLower
      )
    ) {
      const langName =
        VOICE_LANGUAGE_ALIASES.find((l) => l.code === mentionedLang)?.englishName ?? mentionedLang;
      return {
        category: 'clarification',
        priority: 5,
        confidence: 0.65,
        ambiguousLanguageCode: mentionedLang,
        question: `Would you like to set All Languages, Interface Language, Explanation Language, Tutor Voice Language, Speech Recognition Language, or Learning Language to ${langName}?`,
      };
    }

    // 7. Natural whole-app language switch phrasings (English, Tamil, Tanglish, Hindi, multilingual)
    // e.g. "Switch my language to Tamil", "Change language to Tamil", "தமிழில் மாற்று",
    // "தமிழுக்கு மாத்து", "Language Tamil ah change pannu", "हिंदी में बदलें"
    const isNaturalAllLanguageSwitch =
      !mentionedSubject &&
      !hasAnyToken(sLower, ['explain', 'teach', 'translate', 'word', 'words', 'phrase', 'practice', 'pronunciation']) &&
      (hasAnyToken(sLower, [
        'switch my language',
        'change my language',
        'set my language',
        'change language to',
        'switch language to',
        'set language to',
        'change language into',
        'switch language into',
        'change app to',
        'switch app to',
        'make the app',
        'make it',
        'change pannu',
        'maathu',
        'mathu',
        'மாற்று',
        'மாத்து',
        'மாற்றவும்',
        'வைக்கவும்',
        'தமிழில் வை',
        'மொழியை',
        'बदलें',
        'बदलो',
        'करो',
        'cambiar',
        'passer en',
        'auf deutsch',
        'に変更',
        'غير اللغة',
      ]) ||
        /^(?:switch|change|set)\s+(?:my\s+|all\s+)?languages?\s+(?:to|into)\s+/i.test(sLower));

    if (isNaturalAllLanguageSwitch) {
      return {
        category: 'settings',
        priority: 5,
        confidence: 0.97,
        action: { type: 'all_languages', languageCode: mentionedLang },
      };
    }
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 6: Language Learning Activities & Page
  // ---------------------------------------------------------------------------
  if (
    hasAnyToken(sLower, ['repeat the phrase', 'repeat phrase']) ||
    (context.currentPage === 'languages' && hasAnyToken(sLower, ['play phrase', 'listen again']))
  ) {
    return {
      category: 'language_learning',
      priority: 6,
      confidence: 0.95,
      action: { type: 'repeat_phrase' },
    };
  }
  if (hasAnyToken(sLower, ['next phrase', 'another phrase'])) {
    return {
      category: 'language_learning',
      priority: 6,
      confidence: 0.95,
      action: { type: 'next_phrase' },
    };
  }
  if (hasAnyToken(sLower, ['check my pronunciation', 'test my pronunciation', 'practice pronunciation'])) {
    return {
      category: 'language_learning',
      priority: 6,
      confidence: 0.94,
      action: { type: 'check_pronunciation' },
    };
  }
  const translateMatch = stripped.match(/translate\s+(.+?)\s+(?:into|to)\s+([a-z\u0B80-\u0BFF]+)/i);
  if (translateMatch && translateMatch[1] && translateMatch[2]) {
    const targetLang = extractLanguageCode(translateMatch[2]);
    if (targetLang) {
      return {
        category: 'language_learning',
        priority: 6,
        confidence: 0.95,
        action: {
          type: 'translate_prompt',
          text: translateMatch[1].trim(),
          targetLanguageCode: targetLang,
        },
      };
    }
  }
  const wordsMatch = sLower.match(/teach\s+me\s+(\d+|five|three|ten)\s+([a-z]+)\s+words/i);
  if (wordsMatch) {
    const wordNumMap: Record<string, number> = { three: 3, five: 5, ten: 10 };
    const count = wordNumMap[wordsMatch[1].toLowerCase()] ?? Number.parseInt(wordsMatch[1], 10);
    const targetLang = extractLanguageCode(wordsMatch[2]);
    if (targetLang && Number.isFinite(count)) {
      return {
        category: 'language_learning',
        priority: 6,
        confidence: 0.94,
        action: { type: 'teach_words', languageCode: targetLang, count },
      };
    }
  }
  if (
    hasAnyToken(sLower, [
      'practice ordering food',
      'ordering food',
      'practice introductions',
      'start role-play',
      'start roleplay',
      'role-play',
      'conversation practice',
    ])
  ) {
    const scenarioId = hasAnyToken(sLower, ['ordering food', 'cafe', 'restaurant'])
      ? 'cafe'
      : hasAnyToken(sLower, ['introductions', 'introducing', 'introduce'])
        ? 'intro'
        : hasAnyToken(sLower, ['travel', 'directions'])
          ? 'directions'
          : 'classroom';
    return {
      category: 'language_learning',
      priority: 6,
      confidence: 0.94,
      action: {
        type: 'start_roleplay',
        languageCode: mentionedLang ?? undefined,
        scenarioId,
      },
    };
  }
  if (
    hasAnyToken(sLower, ['vocabulary quiz', 'grammar quiz', 'grammar exercise', 'language quiz'])
  ) {
    return {
      category: 'language_learning',
      priority: 6,
      confidence: 0.93,
      action: {
        type: 'open_practice',
        languageCode: mentionedLang ?? undefined,
        tab: 'exercises' as LanguagePracticeTab,
      },
    };
  }
  if (
    hasAnyToken(sLower, [
      'open language learning',
      'language learning',
      'open language practice',
      'language page open pannu',
      'மொழி கற்றல்',
    ]) ||
    (mentionedLang &&
      hasAnyToken(sLower, ['practice', 'pronunciation']) &&
      !mentionedSubject) ||
    (mentionedLang && /^teach me [a-z]+$/i.test(sLower))
  ) {
    const tab: LanguagePracticeTab = hasAnyToken(sLower, ['conversation', 'role-play'])
      ? 'conversations'
      : hasAnyToken(sLower, ['quiz', 'grammar', 'exercise'])
        ? 'exercises'
        : 'vocabulary';
    return {
      category: 'language_learning',
      priority: 6,
      confidence: 0.94,
      action: {
        type: 'open_practice',
        languageCode: mentionedLang ?? undefined,
        tab,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 6B: Explore Learning & Quizzes
  // ---------------------------------------------------------------------------
  const searchExploreMatch = stripped.match(/^search\s+(?:for\s+)?(.+)$/i);
  if (searchExploreMatch && searchExploreMatch[1]?.trim()) {
    return {
      category: 'explore',
      priority: 6,
      confidence: 0.94,
      action: { type: 'search_topic', query: searchExploreMatch[1].trim() },
    };
  }

  if (
    mentionedSubject &&
    hasAnyToken(sLower, ['learning path', 'path in', 'beginner path', 'intermediate path', 'advanced path'])
  ) {
    return {
      category: 'explore',
      priority: 6,
      confidence: 0.95,
      action: {
        type: 'start_path',
        subject: mentionedSubject,
        difficulty: mentionedDifficulty ?? undefined,
      },
    };
  }

  if (
    hasAnyToken(sLower, [
      'give me a quiz on',
      'quiz on',
      'start a quiz on',
      'start a quiz',
      'start the quiz',
      'take a quiz on',
      'take a quiz',
      'quiz start pannu',
    ])
  ) {
    return {
      category: 'explore',
      priority: 6,
      confidence: 0.94,
      action: {
        type: 'start_quiz',
        subject: mentionedSubject ?? undefined,
      },
    };
  }

  if (
    hasAnyToken(sLower, [
      'open explore',
      'explore learning',
      'explore subjects',
      'show learning categories',
      'explore learning open pannu',
      'explore open pannu',
      'ஆராய்க',
    ]) ||
    (mentionedSubject &&
      hasAnyToken(sLower, ['explore', 'show', 'open']) &&
      !hasAnyToken(sLower, ['explain', 'teach', 'tutor', 'history', 'conversation']))
  ) {
    if (mentionedSubject) {
      return {
        category: 'explore',
        priority: 6,
        confidence: 0.95,
        action: { type: 'filter_subject', subject: mentionedSubject },
      };
    }
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.95,
      action: { type: 'navigate', page: 'explore' },
    };
  }

  // AI Tutor direct navigation (without an attached question)
  if (
    hasAnyToken(sLower, [
      'open ai tutor',
      'open tutor',
      'take me to tutor',
      'go to tutor',
      'ask tutor',
      'start learning',
      'start a conversation',
      'ask the ai',
      'open my learning assistant',
      'tutor page open pannu',
      'tutor open pannu',
      'ai ஆசிரியர்',
    ]) &&
    !hasAnyToken(sLower, ['explain', 'teach', 'what is', 'how does', 'why'])
  ) {
    return {
      category: 'navigation',
      priority: 4,
      confidence: 0.95,
      action: { type: 'navigate', page: 'tutor' },
    };
  }

  // ---------------------------------------------------------------------------
  // PRIORITY 7 & 8: Open-Ended Learning Requests & Contextual Follow-Ups
  // ---------------------------------------------------------------------------
  // Bare "I need an explanation" / "I need explanation" -> contextual follow-up or polite clarification
  if (/^(?:i\s+need\s+(?:an\s+)?explanation|need\s+(?:an\s+)?explanation)$/i.test(sLower)) {
    if (context.activeConversation && context.activeConversation.messages.length > 0) {
      return {
        category: 'learning',
        priority: 7,
        confidence: 0.9,
        action: {
          type: 'ask_tutor',
          prompt: 'Please explain that more clearly with a simple step-by-step breakdown.',
          isFollowUp: true,
        },
      };
    }
    return {
      category: 'clarification',
      priority: 7,
      confidence: 0.88,
      question: 'Sure! Which topic or question would you like me to explain?',
    };
  }

  const isContextualFollowUp = hasAnyToken(sLower, [
    'make it simpler',
    'explain simpler',
    'explain it more simply',
    'explain this more simply',
    'explain more simply',
    'more simply',
    'simpler please',
    'simpler',
    'explain it again',
    'explain again',
    'innum simple ah sollu',
    'konjam simple ah sollu',
    'simple ah sollu',
    'easy ah sollu',
    'konjam easy ah sollu',
    'இன்னும் easy-ஆ சொல்லு',
    'இன்னும் easy ஆ சொல்லு',
    'easy-ஆ சொல்லு',
    'நான் புரிஞ்சுக்கல',
    'புரிஞ்சுக்கல',
    'புரியல',
    'புரியவில்லை',
    'இன்னும் எளிமையாக சொல்லு',
    'இன்னும் எளிமையாக விளக்கு',
    'இன்னும் எளிமையாக விளக்குங்கள்',
    'எளிமையாக சொல்லு',
    'example kudu',
    'oru example kudu',
    'ஒரு உதாரணம் கொடு',
    'உதாரணம் கொடு',
    'எடுத்துக்காட்டு கொடு',
    'give an example',
    'give me an example',
    'give me a real-world example',
    'give me a real life example',
    'give me examples',
    'ask me a question',
    'ask me a quiz question',
    'quiz me',
    'give me five questions',
    'summarize this lesson',
    'summarize this',
    'explain step-by-step',
    "i don't understand",
    'i dont understand',
    "didn't understand",
    'did not understand',
    'what does that mean',
    'explain in more detail',
    'tell me more',
    'give me a hint',
    'what should i learn next',
    'talk about something else',
    'continue learning',
    'continue where we stopped',
  ]);

  if (isContextualFollowUp) {
    if (
      hasAnyToken(sLower, ['continue where we stopped', 'continue learning']) &&
      !context.activeConversation &&
      context.conversations.length > 0
    ) {
      return {
        category: 'history',
        priority: 7,
        confidence: 0.92,
        action: { type: 'continue_last' },
      };
    }
    const scriptLangOverride = /[\u0B80-\u0BFF]/.test(segment)
      ? 'ta-IN'
      : /[\u0900-\u097F]/.test(segment)
        ? 'hi-IN'
        : /[\u0600-\u06FF]/.test(segment)
          ? 'ar-SA'
          : /[\u3040-\u30FF]/.test(segment)
            ? 'ja-JP'
            : undefined;
    return {
      category: 'learning',
      priority: 7,
      confidence: 0.93,
      action: {
        type: 'ask_tutor',
        prompt: stripped,
        explanationLanguageOverride: mentionedLang ?? scriptLangOverride,
        isFollowUp: true,
      },
    };
  }

  // General natural conversation & greetings (English, Tamil, multilingual)
  const isGeneralConversation =
    /^(hi|hi there|hello|hello there|hey|hey there|good morning|good afternoon|good evening|good night|thanks|thank you|vanakkam|namaste|hola|bonjour|hallo|வணக்கம்|நன்றி|नमस्ते)$/i.test(
      segment.trim().replace(/[.!?]+$/, '')
    ) ||
    hasAnyToken(sLower, [
      'how are you',
      'who are you',
      'can we talk',
      'let us talk',
      "let's talk",
      "let's chat",
      'talk to me',
      'help me learn',
      'help me study',
      'நல்லா இருக்கியா',
      'நல்லா இருக்கீங்களா',
      'எப்படி இருக்க',
      'எப்படி இருக்கீங்க',
    ]);

  if (isGeneralConversation) {
    const scriptLangOverride = /[\u0B80-\u0BFF]/.test(segment)
      ? 'ta-IN'
      : /[\u0900-\u097F]/.test(segment)
        ? 'hi-IN'
        : undefined;
    return {
      category: 'learning',
      priority: 7,
      confidence: 0.91,
      action: {
        type: 'ask_tutor',
        prompt: segment.trim(),
        targetMode: context.currentPage === 'blint' ? 'blint' : 'tutor',
        explanationLanguageOverride: scriptLangOverride,
      },
    };
  }

  // Explicit learning intents (English + Tamil + Tanglish)
  const isLearningRequest =
    hasAnyToken(sLower, [
      'explain',
      'teach',
      'what is',
      'what are',
      'how does',
      'how do',
      'why is',
      'why do',
      'tell me about',
      'learn about',
      'start a',
      'lesson',
      'kathukodu',
      'கற்றுக்கொடு',
      'விளக்கு',
      'விளக்கவும்',
      'பற்றி சொல்லு',
      'sollu',
      'சொல்லு',
      'explain pannu',
      'समझाओ',
      'सिखाओ',
    ]) ||
    mentionedSubject !== null ||
    /\?$/.test(segment.trim());

  if (isLearningRequest) {
    // Detect explicit explanation language ("explain gravity in Tamil" / "Gravity தமிழில் விளக்கவும்")
    let explanationLanguageOverride: string | undefined;
    if (
      mentionedLang &&
      (hasAnyToken(sLower, ['in tamil', 'in hindi', 'in english', 'in spanish', 'in french', 'in german', 'in japanese', 'in arabic']) ||
        /\b(?:tamil|hindi|english|spanish|french|german|japanese|arabic)\s+(?:la|il)\b/i.test(sLower) ||
        hasAnyToken(sLower, ['தமிழில்', 'தமிழ்ல', 'हिंदी में']))
    ) {
      explanationLanguageOverride = mentionedLang;
    } else if (/[\u0B80-\u0BFF]/.test(segment)) {
      explanationLanguageOverride = 'ta-IN';
    } else if (/[\u0900-\u097F]/.test(segment)) {
      explanationLanguageOverride = 'hi-IN';
    }

    return {
      category: 'learning',
      priority: 7,
      confidence: 0.9,
      action: {
        type: 'ask_tutor',
        prompt: stripped,
        subject: mentionedSubject ?? undefined,
        targetMode: context.currentPage === 'blint' ? 'blint' : 'tutor',
        explanationLanguageOverride,
      },
    };
  }

  // Ambiguous short command words -> ask concise clarification instead of blindly guessing
  if (
    hasAnyToken(sLower, ['open', 'go', 'change', 'switch', 'show', 'delete', 'reset', 'set']) &&
    sLower.split(/\s+/).length <= 3
  ) {
    return {
      category: 'clarification',
      priority: 8,
      confidence: 0.45,
      question: `Which page or setting would you like to change for "${stripped}"?`,
    };
  }

  // Low confidence / non-word noise
  if (
    lower.length < 3 ||
    /^[^a-zA-Z0-9\u0B80-\u0BFF\u0900-\u097F\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FAF]+$/.test(lower)
  ) {
    return {
      category: 'unknown',
      priority: 8,
      confidence: 0.1,
      reason: 'Could not recognize words clearly.',
    };
  }

  // Natural conversational statement or multi-word question -> route directly to AI Tutor
  // instead of rejecting with a rigid "Clarification needed" message.
  const wordCount = sLower.split(/\s+/).filter(Boolean).length;
  const hasNonLatinScript = /[\u0B80-\u0BFF\u0900-\u097F\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FAF]/.test(
    segment
  );
  if (wordCount >= 2 || (hasNonLatinScript && stripped.length >= 4)) {
    const scriptLangOverride = /[\u0B80-\u0BFF]/.test(segment)
      ? 'ta-IN'
      : /[\u0900-\u097F]/.test(segment)
        ? 'hi-IN'
        : /[\u0600-\u06FF]/.test(segment)
          ? 'ar-SA'
          : /[\u3040-\u30FF]/.test(segment)
            ? 'ja-JP'
            : undefined;
    return {
      category: 'learning',
      priority: 8,
      confidence: 0.82,
      action: {
        type: 'ask_tutor',
        prompt: stripped,
        targetMode: context.currentPage === 'blint' ? 'blint' : 'tutor',
        explanationLanguageOverride: scriptLangOverride,
      },
    };
  }

  return {
    category: 'clarification',
    priority: 8,
    confidence: 0.5,
    question: `How can I help with "${stripped}"? You can ask a question, read this page, open a section, or switch languages.`,
  };
}

export function resolveVoiceCommand(
  rawTranscript: string,
  context: VoiceContextSnapshot
): VoiceCommand {
  const normalized = normalizeTranscript(rawTranscript);
  const stripped = stripLeadingWakeWords(normalized);
  const detectedLanguageHint = extractLanguageCode(normalized) ?? undefined;

  if (!stripped) {
    return {
      rawTranscript,
      normalizedTranscript: normalized,
      intents: [
        {
          category: 'unknown',
          priority: 8,
          confidence: 0,
          reason: 'Empty transcript.',
        },
      ],
      detectedLanguageHint,
    };
  }

  const contradiction = detectContradiction(normalized);
  if (contradiction) {
    return {
      rawTranscript,
      normalizedTranscript: normalized,
      hasContradiction: true,
      contradictionMessage: contradiction,
      intents: [
        {
          category: 'clarification',
          priority: 3,
          confidence: 0.5,
          question: contradiction,
        },
      ],
      detectedLanguageHint,
    };
  }

  const segments = splitCompoundUtterance(stripped);
  const intents: VoiceIntent[] = [];

  for (const seg of segments) {
    intents.push(classifySingleSegment(seg, context));
  }

  // Order strictly by priority ONLY when audio emergency or confirmation is present;
  // otherwise keep sequential execution order for compound commands (e.g., Navigate -> Ask Tutor).
  const hasEmergencyOrConfirm = intents.some((intent) => intent.priority <= 3);
  if (hasEmergencyOrConfirm) {
    intents.sort((a, b) => a.priority - b.priority);
  }

  return {
    rawTranscript,
    normalizedTranscript: normalized,
    intents,
    detectedLanguageHint,
  };
}
