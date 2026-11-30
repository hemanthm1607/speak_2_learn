import type {
  AppSettings,
  ConversationRecord,
  LearningProgressData,
  SubjectId,
} from '../types/tutor';

const STORAGE_KEYS = {
  settings: 'speak2learn_v2_settings',
  conversations: 'speak2learn_v2_conversations',
  learning: 'speak2learn_v2_learning',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  interfaceLanguage: 'en-US',
  sidebarCollapsed: false,
  explanationLanguage: 'en-US',
  learningLanguage: null,
  recognitionLanguage: 'en-US',
  tutorVoiceLanguage: 'en-US',
  personality: 'friendly',
  teachingStyle: 'conversational',
  explanationLength: 'balanced',
  difficulty: 'beginner',
  responseFormat: 'prose',
  preferLocalDemoMode: false,
  voiceEnabled: true,
  autoSpeak: true,
  voiceConfirmationsEnabled: true,
  preferredVoiceURI: '',
  speechRate: 1.0,
  speechPitch: 1.0,
  speechVolume: 1.0,
  voiceInputMode: 'tap',
  handsFreeMode: false,
  allowVoiceInterruption: true,
  dailyGoalMinutes: 15,
  preferredSubjects: [],
  blintPersonality: 'socratic',
  blintTeachingStyle: 'socratic',
  blintAutoSpeak: true,
  blintHandsFree: false,
  blintDistractionFree: false,
  reducedMotion: false,
  textScale: 'normal',
  highContrast: false,
  alwaysShowTranscripts: true,
  enhancedFocus: false,
};

export const DEFAULT_LEARNING_PROGRESS: LearningProgressData = {
  totalStudyMinutes: 0,
  activeDates: [],
  topicsExplored: [],
  subjectCounts: {},
  quizzesCompleted: 0,
  quizCorrectTotal: 0,
  quizQuestionsTotal: 0,
  languagePhrasesPracticed: 0,
  voiceTurnsCount: 0,
  languagesUsed: [],
  goals: [],
  savedConcepts: [],
};

function safeReadJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const VALID_THEMES = ['light', 'dark', 'system'] as const;
const VALID_LANGS = ['en-US', 'ta-IN', 'hi-IN', 'es-ES', 'fr-FR', 'de-DE', 'ja-JP', 'ar-SA'] as const;
const VALID_PERSONALITIES = ['friendly', 'calm', 'encouraging', 'curious', 'socratic', 'direct', 'playful'] as const;
const VALID_STYLES = ['conversational', 'step-by-step', 'analogy-first', 'socratic'] as const;
const VALID_LENGTHS = ['concise', 'balanced', 'detailed'] as const;
const VALID_DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
const VALID_FORMATS = ['prose', 'structured'] as const;
const VALID_INPUT_MODES = ['tap', 'push-to-talk'] as const;
const VALID_TEXT_SCALES = ['normal', 'large', 'xlarge'] as const;
const VALID_SUBJECTS: readonly SubjectId[] = [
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
];

function pickEnum<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function pickBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function pickLang(value: unknown, fallback: string): string {
  return typeof value === 'string' && (VALID_LANGS as readonly string[]).includes(value)
    ? value
    : fallback;
}

export function loadSettings(): AppSettings {
  const stored = safeReadJson<Partial<AppSettings>>(STORAGE_KEYS.settings);
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    return { ...DEFAULT_SETTINGS };
  }
  return {
    theme: pickEnum(VALID_THEMES, stored.theme, DEFAULT_SETTINGS.theme),
    interfaceLanguage: pickLang(stored.interfaceLanguage, DEFAULT_SETTINGS.interfaceLanguage),
    sidebarCollapsed: pickBool(stored.sidebarCollapsed, DEFAULT_SETTINGS.sidebarCollapsed),
    explanationLanguage: pickLang(stored.explanationLanguage, DEFAULT_SETTINGS.explanationLanguage),
    learningLanguage:
      stored.learningLanguage === null
        ? null
        : typeof stored.learningLanguage === 'string' &&
            (VALID_LANGS as readonly string[]).includes(stored.learningLanguage)
          ? stored.learningLanguage
          : DEFAULT_SETTINGS.learningLanguage,
    recognitionLanguage: pickLang(stored.recognitionLanguage, DEFAULT_SETTINGS.recognitionLanguage),
    tutorVoiceLanguage: pickLang(stored.tutorVoiceLanguage, DEFAULT_SETTINGS.tutorVoiceLanguage),
    personality: pickEnum(VALID_PERSONALITIES, stored.personality, DEFAULT_SETTINGS.personality),
    teachingStyle: pickEnum(VALID_STYLES, stored.teachingStyle, DEFAULT_SETTINGS.teachingStyle),
    explanationLength: pickEnum(VALID_LENGTHS, stored.explanationLength, DEFAULT_SETTINGS.explanationLength),
    difficulty: pickEnum(VALID_DIFFICULTIES, stored.difficulty, DEFAULT_SETTINGS.difficulty),
    responseFormat: pickEnum(VALID_FORMATS, stored.responseFormat, DEFAULT_SETTINGS.responseFormat),
    preferLocalDemoMode: pickBool(stored.preferLocalDemoMode, DEFAULT_SETTINGS.preferLocalDemoMode),
    voiceEnabled: pickBool(stored.voiceEnabled, DEFAULT_SETTINGS.voiceEnabled),
    autoSpeak: pickBool(stored.autoSpeak, DEFAULT_SETTINGS.autoSpeak),
    voiceConfirmationsEnabled: pickBool(
      stored.voiceConfirmationsEnabled,
      DEFAULT_SETTINGS.voiceConfirmationsEnabled
    ),
    preferredVoiceURI:
      typeof stored.preferredVoiceURI === 'string'
        ? stored.preferredVoiceURI.slice(0, 200)
        : DEFAULT_SETTINGS.preferredVoiceURI,
    speechRate:
      typeof stored.speechRate === 'number' &&
      Number.isFinite(stored.speechRate) &&
      stored.speechRate >= 0.5 &&
      stored.speechRate <= 2.0
        ? stored.speechRate
        : DEFAULT_SETTINGS.speechRate,
    speechPitch:
      typeof stored.speechPitch === 'number' &&
      Number.isFinite(stored.speechPitch) &&
      stored.speechPitch >= 0.5 &&
      stored.speechPitch <= 1.5
        ? stored.speechPitch
        : DEFAULT_SETTINGS.speechPitch,
    speechVolume:
      typeof stored.speechVolume === 'number' &&
      Number.isFinite(stored.speechVolume) &&
      stored.speechVolume >= 0.0 &&
      stored.speechVolume <= 1.0
        ? stored.speechVolume
        : DEFAULT_SETTINGS.speechVolume,
    voiceInputMode: pickEnum(VALID_INPUT_MODES, stored.voiceInputMode, DEFAULT_SETTINGS.voiceInputMode),
    handsFreeMode: pickBool(stored.handsFreeMode, DEFAULT_SETTINGS.handsFreeMode),
    allowVoiceInterruption: pickBool(
      stored.allowVoiceInterruption,
      DEFAULT_SETTINGS.allowVoiceInterruption
    ),
    dailyGoalMinutes:
      typeof stored.dailyGoalMinutes === 'number' &&
      Number.isFinite(stored.dailyGoalMinutes) &&
      stored.dailyGoalMinutes >= 5 &&
      stored.dailyGoalMinutes <= 180
        ? Math.round(stored.dailyGoalMinutes)
        : DEFAULT_SETTINGS.dailyGoalMinutes,
    preferredSubjects: Array.isArray(stored.preferredSubjects)
      ? stored.preferredSubjects.filter(
          (s): s is SubjectId =>
            typeof s === 'string' && (VALID_SUBJECTS as readonly string[]).includes(s)
        )
      : [],
    blintPersonality: pickEnum(
      VALID_PERSONALITIES,
      stored.blintPersonality,
      DEFAULT_SETTINGS.blintPersonality
    ),
    blintTeachingStyle: pickEnum(
      VALID_STYLES,
      stored.blintTeachingStyle,
      DEFAULT_SETTINGS.blintTeachingStyle
    ),
    blintAutoSpeak: pickBool(stored.blintAutoSpeak, DEFAULT_SETTINGS.blintAutoSpeak),
    blintHandsFree: pickBool(stored.blintHandsFree, DEFAULT_SETTINGS.blintHandsFree),
    blintDistractionFree: pickBool(
      stored.blintDistractionFree,
      DEFAULT_SETTINGS.blintDistractionFree
    ),
    reducedMotion: pickBool(stored.reducedMotion, DEFAULT_SETTINGS.reducedMotion),
    textScale: pickEnum(VALID_TEXT_SCALES, stored.textScale, DEFAULT_SETTINGS.textScale),
    highContrast: pickBool(stored.highContrast, DEFAULT_SETTINGS.highContrast),
    alwaysShowTranscripts: pickBool(
      stored.alwaysShowTranscripts,
      DEFAULT_SETTINGS.alwaysShowTranscripts
    ),
    enhancedFocus: pickBool(stored.enhancedFocus, DEFAULT_SETTINGS.enhancedFocus),
  };
}

export function saveSettings(settings: AppSettings): void {
  safeWriteJson(STORAGE_KEYS.settings, settings);
}

export function loadConversations(): ConversationRecord[] {
  const stored = safeReadJson<unknown>(STORAGE_KEYS.conversations);
  if (!Array.isArray(stored)) return [];
  const valid: ConversationRecord[] = [];
  for (const item of stored) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<ConversationRecord>;
    if (
      typeof rec.id !== 'string' ||
      typeof rec.title !== 'string' ||
      !Array.isArray(rec.messages)
    ) {
      continue;
    }
    const cleanMessages = rec.messages.filter(
      (m) =>
        m &&
        typeof m === 'object' &&
        typeof m.id === 'string' &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string'
    );
    valid.push({
      id: rec.id,
      title: rec.title,
      modeContext:
        rec.modeContext === 'blint' || rec.modeContext === 'language-practice'
          ? rec.modeContext
          : 'tutor',
      subject: pickEnum(VALID_SUBJECTS, rec.subject, 'any'),
      explanationLanguage: pickLang(rec.explanationLanguage, 'en-US'),
      learningLanguage:
        typeof rec.learningLanguage === 'string' &&
        (VALID_LANGS as readonly string[]).includes(rec.learningLanguage)
          ? rec.learningLanguage
          : null,
      messages: cleanMessages,
      createdAt:
        typeof rec.createdAt === 'string' ? rec.createdAt : new Date().toISOString(),
      updatedAt:
        typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
      bookmarked: Boolean(rec.bookmarked),
      topics: Array.isArray(rec.topics)
        ? rec.topics.filter((t): t is string => typeof t === 'string')
        : [],
    });
  }
  return valid;
}

export function saveConversations(conversations: ConversationRecord[]): void {
  // Keep storage bounded to the 60 most recent conversations
  safeWriteJson(STORAGE_KEYS.conversations, conversations.slice(0, 60));
}

export function loadLearningProgress(): LearningProgressData {
  const stored = safeReadJson<Partial<LearningProgressData>>(STORAGE_KEYS.learning);
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    return { ...DEFAULT_LEARNING_PROGRESS };
  }
  const safeCount = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;

  const subjectCounts: Partial<Record<SubjectId, number>> = {};
  if (stored.subjectCounts && typeof stored.subjectCounts === 'object') {
    for (const [k, v] of Object.entries(stored.subjectCounts)) {
      if ((VALID_SUBJECTS as readonly string[]).includes(k) && typeof v === 'number' && v >= 0) {
        subjectCounts[k as SubjectId] = Math.floor(v);
      }
    }
  }

  return {
    totalStudyMinutes: safeCount(stored.totalStudyMinutes),
    activeDates: Array.isArray(stored.activeDates)
      ? stored.activeDates.filter((d): d is string => typeof d === 'string')
      : [],
    topicsExplored: Array.isArray(stored.topicsExplored)
      ? stored.topicsExplored.filter((t): t is string => typeof t === 'string')
      : [],
    subjectCounts,
    quizzesCompleted: safeCount(stored.quizzesCompleted),
    quizCorrectTotal: safeCount(stored.quizCorrectTotal),
    quizQuestionsTotal: safeCount(stored.quizQuestionsTotal),
    languagePhrasesPracticed: safeCount(stored.languagePhrasesPracticed),
    voiceTurnsCount: safeCount(stored.voiceTurnsCount),
    languagesUsed: Array.isArray(stored.languagesUsed)
      ? stored.languagesUsed.filter((l): l is string => typeof l === 'string')
      : [],
    goals: Array.isArray(stored.goals)
      ? stored.goals.filter(
          (g) =>
            g &&
            typeof g === 'object' &&
            typeof g.id === 'string' &&
            typeof g.title === 'string'
        )
      : [],
    savedConcepts: Array.isArray(stored.savedConcepts)
      ? stored.savedConcepts.filter(
          (c) =>
            c &&
            typeof c === 'object' &&
            typeof c.id === 'string' &&
            typeof c.title === 'string' &&
            typeof c.summary === 'string'
        )
      : [],
  };
}

export function saveLearningProgress(progress: LearningProgressData): void {
  safeWriteJson(STORAGE_KEYS.learning, progress);
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeCurrentStreak(activeDates: string[]): number {
  if (activeDates.length === 0) return 0;
  const dateSet = new Set(activeDates);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let streak = 0;
  const cursor = new Date(today);

  const formatKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate()
    ).padStart(2, '0')}`;

  if (!dateSet.has(formatKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!dateSet.has(formatKey(cursor))) {
      return 0;
    }
  }

  while (dateSet.has(formatKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function exportConversationAsMarkdown(conversation: ConversationRecord): void {
  if (typeof window === 'undefined') return;
  const lines: string[] = [
    `# ${conversation.title}`,
    `Mode: ${conversation.modeContext} | Language: ${conversation.explanationLanguage} | Subject: ${conversation.subject}`,
    `Updated: ${new Date(conversation.updatedAt).toLocaleString()}`,
    '',
    '---',
    '',
  ];

  for (const msg of conversation.messages) {
    lines.push(`### ${msg.role === 'user' ? 'Student' : 'Speak2Learn Tutor'} (${msg.timestamp})`);
    lines.push(msg.content);
    lines.push('');
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = conversation.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'speak2learn-session';
  link.href = url;
  link.download = `${safeName}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
