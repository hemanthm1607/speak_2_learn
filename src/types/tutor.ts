export type PageId =
  | 'home'
  | 'tutor'
  | 'blint'
  | 'explore'
  | 'languages'
  | 'learning'
  | 'history'
  | 'settings';

export type SubjectId =
  | 'any'
  | 'mathematics'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'computer-science'
  | 'english'
  | 'general-knowledge'
  | 'history'
  | 'geography'
  | 'technology'
  | 'everyday-science'
  | 'other';

export type TutorMode = 'live' | 'demo';

export type TutorPersonality =
  | 'friendly'
  | 'calm'
  | 'encouraging'
  | 'curious'
  | 'socratic'
  | 'direct'
  | 'playful';

export type TeachingStyle =
  | 'conversational'
  | 'step-by-step'
  | 'analogy-first'
  | 'socratic';

export type ExplanationLength = 'concise' | 'balanced' | 'detailed';
export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';
export type ResponseFormat = 'prose' | 'structured';
export type TutorModeContext = 'tutor' | 'blint' | 'language-practice';

export type ThemePreference = 'light' | 'dark' | 'system';
export type VoiceInputMode = 'tap' | 'push-to-talk';
export type TextScaleOption = 'normal' | 'large' | 'xlarge';

export type VoiceState =
  | 'idle'
  | 'permission-required'
  | 'listening'
  | 'processing'
  | 'generating'
  | 'speaking'
  | 'paused'
  | 'interrupted'
  | 'error';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  languageCode: string;
  mode?: TutorMode;
  model?: string;
  detectedTopic?: string | null;
  suggestedFollowUps?: string[];
  notice?: string;
  inputSource?: 'voice' | 'text';
}

export interface ConversationRecord {
  id: string;
  title: string;
  modeContext: TutorModeContext;
  subject: SubjectId;
  explanationLanguage: string;
  learningLanguage: string | null;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
  bookmarked: boolean;
  topics: string[];
}

export interface LearningGoal {
  id: string;
  title: string;
  targetMinutes?: number;
  completed: boolean;
  createdAt: string;
}

export interface SavedConcept {
  id: string;
  title: string;
  summary: string;
  subject: SubjectId;
  languageCode: string;
  savedAt: string;
}

export interface LearningProgressData {
  totalStudyMinutes: number;
  activeDates: string[]; // YYYY-MM-DD local dates with actual activity
  topicsExplored: string[];
  subjectCounts: Partial<Record<SubjectId, number>>;
  quizzesCompleted: number;
  quizCorrectTotal: number;
  quizQuestionsTotal?: number;
  languagePhrasesPracticed: number;
  voiceTurnsCount: number;
  languagesUsed: string[];
  goals: LearningGoal[];
  savedConcepts: SavedConcept[];
}

export type SettingsSectionId =
  | 'general'
  | 'tutor'
  | 'voice'
  | 'languages'
  | 'learning'
  | 'blint'
  | 'accessibility'
  | 'privacy'
  | 'about';

export type LanguagePracticeTab = 'vocabulary' | 'conversations' | 'exercises';

export interface AppSettings {
  // General
  theme: ThemePreference;
  interfaceLanguage: string;
  sidebarCollapsed: boolean;
  // Languages (5 distinct settings)
  explanationLanguage: string;
  learningLanguage: string | null;
  recognitionLanguage: string;
  tutorVoiceLanguage: string;
  // AI Tutor
  personality: TutorPersonality;
  teachingStyle: TeachingStyle;
  explanationLength: ExplanationLength;
  difficulty: DifficultyLevel;
  responseFormat: ResponseFormat;
  preferLocalDemoMode: boolean;
  // Voice
  voiceEnabled: boolean;
  autoSpeak: boolean;
  voiceConfirmationsEnabled: boolean;
  preferredVoiceURI: string;
  speechRate: number;
  speechPitch: number;
  speechVolume: number;
  voiceInputMode: VoiceInputMode;
  handsFreeMode: boolean;
  allowVoiceInterruption: boolean;
  // Learning
  dailyGoalMinutes: number;
  preferredSubjects: SubjectId[];
  // Blint Mode
  blintPersonality: TutorPersonality;
  blintTeachingStyle: TeachingStyle;
  blintAutoSpeak: boolean;
  blintHandsFree: boolean;
  blintDistractionFree: boolean;
  // Accessibility
  reducedMotion: boolean;
  textScale: TextScaleOption;
  highContrast: boolean;
  alwaysShowTranscripts: boolean;
  enhancedFocus: boolean;
}

export interface TutorApiResponse {
  reply: string;
  mode: TutorMode;
  model: string;
  responseLanguage: string;
  detectedTopic: string | null;
  suggestedFollowUps: string[];
  notice?: string;
}

export interface TtsApiResponse {
  audioBase64: string;
  mimeType: 'audio/wav' | 'audio/mpeg';
  provider: 'gemini-tts' | 'google-cloud-tts';
  languageCode: string;
  voiceName: string;
  cached: boolean;
}

export interface ServerStatusResponse {
  version?: string;
  aiConfigured: boolean;
  mode: TutorMode;
  model: string;
  tts?: {
    serverConfigured: boolean;
    provider: 'gemini-tts' | 'google-cloud-tts' | 'none';
    supportedLanguages?: string[];
  };
}

export interface LanguageOption {
  code: string;
  shortCode: string;
  name: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
  sampleSentence: string;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning';
}
