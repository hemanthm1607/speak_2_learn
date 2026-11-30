import type {
  AppSettings,
  ConversationRecord,
  DifficultyLevel,
  ExplanationLength,
  LanguagePracticeTab,
  LearningProgressData,
  PageId,
  ResponseFormat,
  SettingsSectionId,
  SubjectId,
  TeachingStyle,
  TextScaleOption,
  ThemePreference,
  TutorModeContext,
  TutorPersonality,
  VoiceInputMode,
} from '../types/tutor.ts';

export type GlobalVoiceState =
  | 'idle'
  | 'ready'
  | 'listening'
  | 'processing'
  | 'executing'
  | 'speaking'
  | 'paused'
  | 'error'
  | 'permission-denied'
  | 'unsupported';

export type VoiceCommandPriority = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type NavigationAction =
  | { type: 'navigate'; page: PageId; settingsSection?: SettingsSectionId }
  | { type: 'back' }
  | { type: 'forward' }
  | { type: 'exit_blint' }
  | { type: 'exit_settings' }
  | { type: 'close_panel' };

export type SettingAction =
  | { type: 'theme'; theme: ThemePreference }
  | { type: 'all_languages'; languageCode: string }
  | { type: 'explanation_language'; languageCode: string }
  | { type: 'learning_language'; languageCode: string | null }
  | { type: 'recognition_language'; languageCode: string }
  | { type: 'interface_language'; languageCode: string }
  | { type: 'tutor_voice_language'; languageCode: string }
  | { type: 'voice_gender'; gender: 'female' | 'male' }
  | { type: 'speech_rate'; direction: 'slower' | 'faster' | 'normal' }
  | { type: 'speech_volume'; direction: 'up' | 'down' | 'max' | 'normal' }
  | { type: 'test_voice' }
  | { type: 'auto_speak'; enabled: boolean }
  | { type: 'voice_input_mode'; mode: VoiceInputMode }
  | { type: 'daily_goal'; minutes: number }
  | { type: 'default_subject'; subject: SubjectId }
  | { type: 'personality'; personality: TutorPersonality }
  | { type: 'difficulty'; difficulty: DifficultyLevel }
  | { type: 'explanation_length'; length: ExplanationLength }
  | { type: 'teaching_style'; style: TeachingStyle }
  | { type: 'response_format'; format: ResponseFormat }
  | { type: 'voice_confirmations'; enabled: boolean }
  | { type: 'blint_focus_view'; enabled: boolean }
  | { type: 'always_show_transcripts'; enabled: boolean }
  | { type: 'accessibility_text_scale'; scale: TextScaleOption }
  | { type: 'accessibility_high_contrast'; enabled: boolean }
  | { type: 'accessibility_reduced_motion'; enabled: boolean }
  | { type: 'accessibility_enhanced_focus'; enabled: boolean }
  | { type: 'accessibility_readable_preset' }
  | { type: 'request_reset_settings' }
  | { type: 'request_reset_all_data' };

export type AudioAction =
  | { type: 'stop_speaking' }
  | { type: 'stop_listening' }
  | { type: 'start_listening' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'repeat' }
  | { type: 'read_page' }
  | { type: 'mute' }
  | { type: 'unmute' }
  | { type: 'hands_free'; enabled: boolean };

export type ExploreAction =
  | { type: 'filter_subject'; subject: SubjectId }
  | { type: 'search_topic'; query: string }
  | { type: 'start_path'; subject: SubjectId; difficulty?: DifficultyLevel }
  | { type: 'start_quiz'; subject?: SubjectId; topicQuery?: string }
  | { type: 'quiz_next' }
  | { type: 'quiz_repeat' }
  | { type: 'quiz_explain' }
  | { type: 'quiz_score' }
  | { type: 'quiz_restart' }
  | { type: 'quiz_finish' }
  | { type: 'quiz_answer'; optionIndex: number };

export type LanguageLearningAction =
  | { type: 'open_practice'; languageCode?: string; tab?: LanguagePracticeTab }
  | { type: 'start_roleplay'; languageCode?: string; scenarioId?: string }
  | { type: 'repeat_phrase' }
  | { type: 'next_phrase' }
  | { type: 'check_pronunciation' }
  | { type: 'translate_prompt'; text: string; targetLanguageCode: string }
  | { type: 'teach_words'; languageCode: string; count: number };

export type ProgressAction =
  | { type: 'show_overview' }
  | { type: 'report_progress'; responseLanguage?: string }
  | { type: 'query_streak' }
  | { type: 'query_time' }
  | { type: 'query_lessons' }
  | { type: 'query_today' }
  | { type: 'query_quizzes' }
  | { type: 'show_saved_concepts' }
  | { type: 'read_goals' }
  | { type: 'request_delete_saved_concept'; query?: string }
  | { type: 'request_reset_progress' };

export type HistoryAction =
  | { type: 'open_history' }
  | { type: 'continue_last' }
  | { type: 'find_conversation'; query: string; subject?: SubjectId }
  | { type: 'bookmark_current' }
  | { type: 'rename_current'; newTitle?: string }
  | { type: 'request_delete_current' }
  | { type: 'request_clear_history' };

export type BlintAction =
  | { type: 'show_transcript' }
  | { type: 'hide_transcript' }
  | { type: 'set_focus'; focus: string }
  | { type: 'save_concept' }
  | { type: 'end_session' };

export type LearningAction = {
  type: 'ask_tutor';
  prompt: string;
  subject?: SubjectId;
  targetMode?: TutorModeContext;
  explanationLanguageOverride?: string;
  learningLanguageOverride?: string;
  isFollowUp?: boolean;
};

export type ConfirmationAction =
  | { type: 'confirm' }
  | { type: 'cancel' };

export type DestructiveActionKind =
  | 'reset_progress'
  | 'delete_conversation'
  | 'clear_history'
  | 'reset_settings'
  | 'delete_saved_concept'
  | 'reset_all_data';

export interface ConfirmationRequest {
  id: string;
  kind: DestructiveActionKind;
  prompt: string;
  targetConversationId?: string;
  targetConceptId?: string;
  createdAt: number;
}

export type VoiceIntent =
  | { category: 'audio'; priority: VoiceCommandPriority; confidence: number; action: AudioAction }
  | { category: 'confirmation'; priority: VoiceCommandPriority; confidence: number; action: ConfirmationAction }
  | { category: 'navigation'; priority: VoiceCommandPriority; confidence: number; action: NavigationAction }
  | { category: 'settings'; priority: VoiceCommandPriority; confidence: number; action: SettingAction }
  | { category: 'explore'; priority: VoiceCommandPriority; confidence: number; action: ExploreAction }
  | { category: 'language_learning'; priority: VoiceCommandPriority; confidence: number; action: LanguageLearningAction }
  | { category: 'progress'; priority: VoiceCommandPriority; confidence: number; action: ProgressAction }
  | { category: 'history'; priority: VoiceCommandPriority; confidence: number; action: HistoryAction }
  | { category: 'blint'; priority: VoiceCommandPriority; confidence: number; action: BlintAction }
  | { category: 'learning'; priority: VoiceCommandPriority; confidence: number; action: LearningAction }
  | { category: 'clarification'; priority: VoiceCommandPriority; confidence: number; question: string; ambiguousLanguageCode?: string }
  | { category: 'unknown'; priority: VoiceCommandPriority; confidence: number; reason: string };

export interface VoiceCommand {
  rawTranscript: string;
  normalizedTranscript: string;
  intents: VoiceIntent[];
  detectedLanguageHint?: string;
  hasContradiction?: boolean;
  contradictionMessage?: string;
}

export interface VoiceContextSnapshot {
  currentPage: PageId;
  activeConversation: ConversationRecord | null;
  conversations: ConversationRecord[];
  activeSubject: SubjectId;
  settings: AppSettings;
  learningProgress: LearningProgressData;
  isQuizOpen: boolean;
  quizQuestionText: string | null;
  quizExplanationText: string | null;
  quizScoreSummary: string | null;
  pendingConfirmation: ConfirmationRequest | null;
  pendingLanguageClarificationCode: string | null;
  lastAssistantReply: string | null;
  lastAssistantLanguage: string;
  blintTranscriptOpen: boolean;
  activeLanguageTab: LanguagePracticeTab;
  isReadingPage?: boolean;
  isPaused?: boolean;
}

export interface VoiceCommandResult {
  executed: boolean;
  statusLabel: string;
  spokenResponse?: string;
  spokenLanguageCode?: string;
  speakConfirm?: boolean;
  needsClarification?: boolean;
  confirmationRequest?: ConfirmationRequest | null;
  clearConfirmation?: boolean;
  pendingLanguageClarificationCode?: string | null;
  shouldKeepPanelOpen?: boolean;
  skipPostReplySpeech?: boolean;
}
