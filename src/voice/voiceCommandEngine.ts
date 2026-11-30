import type {
  AppSettings,
  ChatMessage,
  ConversationRecord,
  DifficultyLevel,
  LanguagePracticeTab,
  PageId,
  SavedConcept,
  SettingsSectionId,
  SubjectId,
  TutorModeContext,
} from '../types/tutor.ts';
import { resolveVoiceCommand, VOICE_LANGUAGE_ALIASES, VOICE_SUBJECT_ALIASES } from './intentResolver.ts';
import type {
  AudioAction,
  BlintAction,
  ConfirmationAction,
  ConfirmationRequest,
  ExploreAction,
  HistoryAction,
  LanguageLearningAction,
  LearningAction,
  NavigationAction,
  ProgressAction,
  SettingAction,
  VoiceCommand,
  VoiceCommandResult,
  VoiceContextSnapshot,
  VoiceIntent,
} from './voiceTypes.ts';

export interface CommandExecutorDeps {
  // Navigation
  navigate: (page: PageId) => void;
  goBack: () => boolean;
  goForward: () => boolean;
  setSettingsSection: (section: SettingsSectionId) => void;
  closeVoicePanel: () => void;

  // Settings & Voice hardware
  updateSettings: (patch: Partial<AppSettings>) => void;
  stopSpeaking: (markInterrupted?: boolean) => void;
  pauseSpeaking: () => void;
  resumeSpeaking: () => void;
  startListening: () => void;
  stopListening: () => void;
  speakText: (
    text: string,
    langCode: string,
    messageId?: string,
    options?: { resumeHandsFreeAfter?: boolean }
  ) => void;
  testVoice: (langCode: string) => void;
  hasNativeVoiceFor: (langCode: string) => boolean;
  selectVoiceByGender: (gender: 'female' | 'male', langCode: string) => {
    found: boolean;
    voiceName?: string;
  };
  readCurrentPage?: () => {
    started: boolean;
    reason?: string;
    segmentCount?: number;
  };
  resolveIntentWithAi?: (
    transcript: string,
    context: VoiceContextSnapshot
  ) => Promise<VoiceIntent | null>;

  // Learning / Tutor
  setActiveSubject: (subject: SubjectId) => void;
  startNewConversation: (modeContext?: TutorModeContext, subject?: SubjectId) => void;
  resumeConversation: (conversationId: string) => void;
  sendTutorMessage: (options: {
    message: string;
    source: 'voice' | 'text';
    modeContext: TutorModeContext;
    subjectOverride?: SubjectId;
    sessionFocus?: string;
    explanationLanguageOverride?: string;
  }) => Promise<ChatMessage | null>;
  renameConversation: (conversationId: string, newTitle: string) => void;
  toggleBookmarkConversation: (conversationId: string) => void;
  deleteConversation: (conversationId: string) => void;
  clearAllConversations: () => void;
  saveConcept: (concept: Omit<SavedConcept, 'id' | 'savedAt'>) => void;
  removeConcept?: (conceptId: string) => void;
  resetLearningProgress: () => void;
  resetSettings: () => void;
  setHistorySearchQuery: (query: string) => void;

  // Explore controls
  setExploreSubject: (subject: SubjectId | 'all') => void;
  setExploreDifficulty: (difficulty: DifficultyLevel | 'all') => void;
  setExploreQuery: (query: string) => void;
  openExploreQuizBySubject: (subject?: SubjectId) => {
    opened: boolean;
    topicTitle?: string;
    firstQuestion?: string;
  };
  answerExploreQuiz: (optionIndex: number) => {
    answered: boolean;
    isCorrect?: boolean;
    explanation?: string;
  };
  nextExploreQuizQuestion: () => {
    hasNext: boolean;
    nextQuestion?: string;
    finishedScore?: string;
  };
  restartExploreQuiz?: () => {
    restarted: boolean;
    firstQuestion?: string;
  };
  closeExploreQuiz: () => void;

  // Language Learning controls
  setLanguageTab: (tab: LanguagePracticeTab) => void;
  playCurrentLanguagePhrase: () => { phrase: string; langCode: string } | null;
  advanceLanguagePhrase: () => { phrase: string; langCode: string } | null;
  startLanguagePronunciationCheck: () => boolean;
  startLanguageRolePlay: (languageCode: string | undefined, scenarioId: string | undefined) => {
    title: string;
    prompt: string;
    targetLangName: string;
  };

  // Blint Mode controls
  setBlintTranscriptOpen: (open: boolean) => void;
  setBlintSessionFocus: (focus: string) => void;

  // Progress helper
  computeStreakDays: (activeDates: string[]) => number;
  getTodayDateKey: () => string;
  showToast: (message: string, tone?: 'info' | 'success' | 'warning') => void;
}

const PAGE_LABELS: Record<PageId, string> = {
  home: 'Home',
  tutor: 'AI Tutor',
  blint: 'Blind Mode',
  explore: 'Explore Learning',
  languages: 'Language Learning',
  learning: 'My Learning',
  history: 'Conversation History',
  settings: 'Settings',
};

const ALL_LANGUAGE_CONFIRMATIONS: Record<string, string> = {
  'en-US': 'Sure, switching the entire application to English.',
  'ta-IN': 'சரி, முழு application-ஐ தமிழில் மாற்றுகிறேன்.',
  'hi-IN': 'ठीक है, पूरे एप्लिकेशन की भाषा हिंदी में बदल रही हूँ।',
  'es-ES': 'De acuerdo, cambiando toda la aplicación al español.',
  'fr-FR': 'D’accord, je passe toute l’application en français.',
  'de-DE': 'In Ordnung, ich stelle die gesamte Anwendung auf Deutsch um.',
  'ja-JP': 'わかりました。アプリ全体を日本語に切り替えます。',
  'ar-SA': 'حسناً، سأقوم بتغيير التطبيق بالكامل إلى اللغة العربية.',
};

function getLangDisplayName(code: string): string {
  return VOICE_LANGUAGE_ALIASES.find((l) => l.code === code)?.englishName ?? code;
}

function getSubjectDisplayName(subject: SubjectId): string {
  return VOICE_SUBJECT_ALIASES.find((s) => s.id === subject)?.label ?? subject;
}

function createConfirmationId(): string {
  return `confirm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// -----------------------------------------------------------------------------
// Domain Command Handlers (clean, modular, testable)
// -----------------------------------------------------------------------------

export function handleAudioCommand(
  action: AudioAction,
  context: VoiceContextSnapshot,
  deps: CommandExecutorDeps
): VoiceCommandResult {
  switch (action.type) {
    case 'stop_speaking':
      deps.stopSpeaking(true);
      return {
        executed: true,
        statusLabel: 'Speech stopped.',
        speakConfirm: false,
      };
    case 'stop_listening':
      deps.stopListening();
      return {
        executed: true,
        statusLabel: 'Stopped listening.',
        speakConfirm: false,
      };
    case 'start_listening':
      deps.startListening();
      return {
        executed: true,
        statusLabel: 'Listening...',
        speakConfirm: false,
      };
    case 'pause':
      deps.pauseSpeaking();
      return {
        executed: true,
        statusLabel: 'Voice paused.',
        speakConfirm: false,
      };
    case 'resume':
      deps.resumeSpeaking();
      return {
        executed: true,
        statusLabel: 'Resumed playback.',
        speakConfirm: false,
      };
    case 'repeat':
      if (context.lastAssistantReply) {
        deps.speakText(context.lastAssistantReply, context.lastAssistantLanguage);
        return {
          executed: true,
          statusLabel: 'Repeating last explanation.',
          speakConfirm: false,
        };
      }
      return {
        executed: false,
        statusLabel: 'Nothing to repeat yet.',
        spokenResponse: 'There is no recent response to repeat yet.',
        speakConfirm: true,
      };
    case 'read_page': {
      if (!deps.readCurrentPage) {
        const msg = 'Page reading is not available right now.';
        return {
          executed: false,
          statusLabel: msg,
          spokenResponse: msg,
          speakConfirm: true,
        };
      }
      const res = deps.readCurrentPage();
      if (res.started) {
        return {
          executed: true,
          statusLabel: 'Reading current page...',
          speakConfirm: false,
        };
      }
      const msg = res.reason || 'There is no readable content on this page right now.';
      return {
        executed: false,
        statusLabel: msg,
        spokenResponse: msg,
        speakConfirm: true,
      };
    }
    case 'mute':
      deps.stopSpeaking(false);
      deps.updateSettings({ autoSpeak: false, blintAutoSpeak: false });
      return {
        executed: true,
        statusLabel: 'Voice responses muted.',
        speakConfirm: false,
      };
    case 'unmute':
      deps.updateSettings({ voiceEnabled: true, autoSpeak: true, blintAutoSpeak: true });
      return {
        executed: true,
        statusLabel: 'Voice responses unmuted.',
        spokenResponse: 'Voice responses are turned back on.',
        speakConfirm: true,
      };
    case 'hands_free':
      deps.updateSettings({
        handsFreeMode: action.enabled,
        blintHandsFree: action.enabled,
      });
      return {
        executed: true,
        statusLabel: action.enabled ? 'Hands-Free mode enabled.' : 'Hands-Free mode turned off.',
        spokenResponse: action.enabled
          ? 'Hands-Free mode is turned on.'
          : 'Hands-Free mode is turned off.',
        speakConfirm: true,
      };
  }
}

export function handleConfirmationCommand(
  action: ConfirmationAction,
  context: VoiceContextSnapshot,
  deps: CommandExecutorDeps
): VoiceCommandResult {
  if (action.type === 'cancel') {
    return {
      executed: true,
      statusLabel: 'Action cancelled.',
      spokenResponse: 'Cancelled. Nothing was changed.',
      speakConfirm: true,
      clearConfirmation: true,
      pendingLanguageClarificationCode: null,
    };
  }

  const pending = context.pendingConfirmation;
  if (!pending) {
    return {
      executed: false,
      statusLabel: 'No pending action to confirm.',
      spokenResponse: 'There is nothing waiting for confirmation.',
      speakConfirm: true,
    };
  }

  switch (pending.kind) {
    case 'reset_progress':
      deps.resetLearningProgress();
      return {
        executed: true,
        statusLabel: 'Learning progress reset.',
        spokenResponse: 'Your learning progress has been reset.',
        speakConfirm: true,
        clearConfirmation: true,
      };
    case 'delete_conversation':
      if (pending.targetConversationId) {
        deps.deleteConversation(pending.targetConversationId);
        return {
          executed: true,
          statusLabel: 'Conversation deleted.',
          spokenResponse: 'That conversation has been deleted.',
          speakConfirm: true,
          clearConfirmation: true,
        };
      }
      return {
        executed: false,
        statusLabel: 'No conversation found to delete.',
        clearConfirmation: true,
      };
    case 'clear_history':
      deps.clearAllConversations();
      return {
        executed: true,
        statusLabel: 'All conversation history cleared.',
        spokenResponse: 'Your conversation history has been cleared.',
        speakConfirm: true,
        clearConfirmation: true,
      };
    case 'reset_settings':
      deps.resetSettings();
      return {
        executed: true,
        statusLabel: 'Settings restored to defaults.',
        spokenResponse: 'Your settings have been restored to defaults.',
        speakConfirm: true,
        clearConfirmation: true,
      };
    case 'delete_saved_concept':
      if (pending.targetConceptId && deps.removeConcept) {
        deps.removeConcept(pending.targetConceptId);
        return {
          executed: true,
          statusLabel: 'Saved concept deleted.',
          spokenResponse: 'That saved concept has been removed.',
          speakConfirm: true,
          clearConfirmation: true,
        };
      }
      return {
        executed: false,
        statusLabel: 'No saved concept found to remove.',
        clearConfirmation: true,
      };
    case 'reset_all_data':
      deps.clearAllConversations();
      deps.resetLearningProgress();
      deps.resetSettings();
      return {
        executed: true,
        statusLabel: 'Application data reset.',
        spokenResponse: 'All local data and settings have been reset.',
        speakConfirm: true,
        clearConfirmation: true,
      };
  }
}

export function handleNavigationCommand(
  action: NavigationAction,
  context: VoiceContextSnapshot,
  deps: CommandExecutorDeps
): VoiceCommandResult {
  switch (action.type) {
    case 'navigate': {
      if (action.page === 'settings' && action.settingsSection) {
        deps.setSettingsSection(action.settingsSection);
      }
      deps.navigate(action.page);
      const label = PAGE_LABELS[action.page];
      const spoken =
        action.page === 'blint'
          ? 'Blind Mode activated.'
          : action.page === 'settings' && action.settingsSection
            ? `Opening ${action.settingsSection} settings.`
            : `Opening ${label}.`;
      return {
        executed: true,
        statusLabel: spoken,
        spokenResponse: spoken,
        speakConfirm: true,
      };
    }
    case 'back': {
      const moved = deps.goBack();
      return {
        executed: moved,
        statusLabel: moved ? 'Returning to previous page.' : 'Already at the start of history.',
        spokenResponse: moved ? 'Going back.' : 'There is no previous page to return to.',
        speakConfirm: true,
      };
    }
    case 'forward': {
      const moved = deps.goForward();
      return {
        executed: moved,
        statusLabel: moved ? 'Moving forward.' : 'No forward page available.',
        spokenResponse: moved ? 'Going forward.' : 'There is no forward page.',
        speakConfirm: true,
      };
    }
    case 'exit_blint':
      deps.updateSettings({ blintDistractionFree: false });
      if (context.currentPage === 'blint') {
        if (!deps.goBack()) {
          deps.navigate('home');
        }
      } else {
        deps.navigate('home');
      }
      return {
        executed: true,
        statusLabel: 'Exited Blind Mode.',
        spokenResponse: 'Exiting Blind Mode.',
        speakConfirm: true,
      };
    case 'exit_settings':
      if (context.currentPage === 'settings') {
        if (!deps.goBack()) {
          deps.navigate('home');
        }
      }
      return {
        executed: true,
        statusLabel: 'Exited Settings.',
        spokenResponse: 'Closing Settings.',
        speakConfirm: true,
      };
    case 'close_panel':
      deps.closeVoicePanel();
      return {
        executed: true,
        statusLabel: 'Voice assistant closed.',
        speakConfirm: false,
      };
  }
}

export function handleSettingsCommand(
  action: SettingAction,
  context: VoiceContextSnapshot,
  deps: CommandExecutorDeps
): VoiceCommandResult {
  switch (action.type) {
    case 'theme': {
      deps.updateSettings({ theme: action.theme });
      const msg =
        action.theme === 'dark'
          ? 'Dark mode is enabled.'
          : action.theme === 'light'
            ? 'Light mode is enabled.'
            : 'System theme is enabled.';
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'all_languages': {
      deps.updateSettings({
        interfaceLanguage: action.languageCode,
        explanationLanguage: action.languageCode,
        tutorVoiceLanguage: action.languageCode,
        recognitionLanguage: action.languageCode,
        preferredVoiceURI: '',
      });
      const name = getLangDisplayName(action.languageCode);
      const spoken =
        ALL_LANGUAGE_CONFIRMATIONS[action.languageCode] ??
        `Sure, switching the entire application to ${name}.`;
      deps.showToast(spoken, 'success');
      return {
        executed: true,
        statusLabel: spoken,
        spokenResponse: spoken,
        spokenLanguageCode: action.languageCode,
        speakConfirm: true,
        pendingLanguageClarificationCode: null,
      };
    }
    case 'explanation_language': {
      deps.updateSettings({ explanationLanguage: action.languageCode });
      const name = getLangDisplayName(action.languageCode);
      const msg = `Your explanation language is now ${name}.`;
      deps.showToast(msg, 'success');
      return {
        executed: true,
        statusLabel: msg,
        spokenResponse: msg,
        spokenLanguageCode: 'en-US',
        speakConfirm: true,
        pendingLanguageClarificationCode: null,
      };
    }
    case 'learning_language': {
      deps.updateSettings({ learningLanguage: action.languageCode });
      const name = action.languageCode ? getLangDisplayName(action.languageCode) : 'None';
      const msg = action.languageCode
        ? `Your learning language is now ${name}.`
        : 'Learning language cleared.';
      deps.showToast(msg, 'success');
      return {
        executed: true,
        statusLabel: msg,
        spokenResponse: msg,
        speakConfirm: true,
        pendingLanguageClarificationCode: null,
      };
    }
    case 'recognition_language': {
      deps.updateSettings({ recognitionLanguage: action.languageCode });
      const name = getLangDisplayName(action.languageCode);
      const msg = `Speech recognition language set to ${name}.`;
      deps.showToast(msg, 'success');
      return {
        executed: true,
        statusLabel: msg,
        spokenResponse: msg,
        speakConfirm: true,
        pendingLanguageClarificationCode: null,
      };
    }
    case 'interface_language': {
      deps.updateSettings({ interfaceLanguage: action.languageCode });
      const name = getLangDisplayName(action.languageCode);
      const msg = `Interface language changed to ${name}.`;
      deps.showToast(msg, 'success');
      return {
        executed: true,
        statusLabel: msg,
        spokenResponse: msg,
        speakConfirm: true,
        pendingLanguageClarificationCode: null,
      };
    }
    case 'tutor_voice_language': {
      deps.updateSettings({ tutorVoiceLanguage: action.languageCode, preferredVoiceURI: '' });
      const name = getLangDisplayName(action.languageCode);
      const hasNative = deps.hasNativeVoiceFor(action.languageCode);
      const msg = hasNative
        ? `Tutor voice language set to ${name}.`
        : `Tutor voice language set to ${name}, though no native ${name} voice is currently installed on this browser.`;
      deps.showToast(msg, hasNative ? 'success' : 'warning');
      return {
        executed: true,
        statusLabel: msg,
        spokenResponse: msg,
        speakConfirm: true,
        pendingLanguageClarificationCode: null,
      };
    }
    case 'voice_gender': {
      const result = deps.selectVoiceByGender(
        action.gender,
        context.settings.tutorVoiceLanguage
      );
      if (result.found) {
        const msg = `Switched to ${result.voiceName ?? `a ${action.gender} voice`}.`;
        deps.showToast(msg, 'success');
        return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
      }
      const msg = `This browser does not list a labeled ${action.gender} voice for the current language. You can pick any installed voice in Settings.`;
      deps.showToast(msg, 'warning');
      return { executed: false, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'speech_rate': {
      let nextRate = 1.0;
      if (action.direction === 'slower') {
        nextRate = Math.max(0.75, Number((context.settings.speechRate - 0.15).toFixed(2)));
      } else if (action.direction === 'faster') {
        nextRate = Math.min(1.35, Number((context.settings.speechRate + 0.15).toFixed(2)));
      }
      deps.updateSettings({ speechRate: nextRate });
      const msg =
        action.direction === 'normal'
          ? 'Speaking speed set to normal.'
          : `Speaking speed set to ${nextRate.toFixed(2)}x.`;
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'speech_volume': {
      const currentVol = context.settings.speechVolume ?? 1.0;
      let nextVol = 1.0;
      if (action.direction === 'up') {
        nextVol = Math.min(1.0, Number((currentVol + 0.2).toFixed(2)));
      } else if (action.direction === 'down') {
        nextVol = Math.max(0.2, Number((currentVol - 0.2).toFixed(2)));
      } else if (action.direction === 'max') {
        nextVol = 1.0;
      } else {
        nextVol = 0.85;
      }
      deps.updateSettings({ speechVolume: nextVol });
      const pct = Math.round(nextVol * 100);
      const msg = `Voice volume set to ${pct}%.`;
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'test_voice':
      deps.testVoice(context.settings.tutorVoiceLanguage);
      return {
        executed: true,
        statusLabel: 'Testing selected voice...',
        speakConfirm: false,
      };
    case 'auto_speak': {
      deps.updateSettings({ autoSpeak: action.enabled, blintAutoSpeak: action.enabled });
      const msg = action.enabled
        ? 'Auto-speak tutor responses enabled.'
        : 'Auto-speak tutor responses turned off.';
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: action.enabled };
    }
    case 'voice_input_mode': {
      deps.updateSettings({ voiceInputMode: action.mode });
      const msg =
        action.mode === 'push-to-talk'
          ? 'Voice input set to Push-to-Talk.'
          : 'Voice input set to Tap to Speak.';
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'daily_goal': {
      deps.updateSettings({ dailyGoalMinutes: action.minutes });
      const msg = `Daily learning goal set to ${action.minutes} minutes.`;
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'default_subject': {
      const nextPreferred = Array.from(
        new Set<SubjectId>([action.subject, ...context.settings.preferredSubjects])
      );
      deps.updateSettings({ preferredSubjects: nextPreferred });
      deps.setActiveSubject(action.subject);
      const label = getSubjectDisplayName(action.subject);
      const msg = `Default learning subject set to ${label}.`;
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'personality': {
      deps.updateSettings({
        personality: action.personality,
        blintPersonality: action.personality,
      });
      const msg = `Tutor personality set to ${action.personality}.`;
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'difficulty': {
      deps.updateSettings({ difficulty: action.difficulty });
      const msg = `Difficulty set to ${action.difficulty}.`;
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'explanation_length': {
      deps.updateSettings({ explanationLength: action.length });
      const msg = `Explanation style updated to ${action.length}.`;
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'teaching_style': {
      deps.updateSettings({
        teachingStyle: action.style,
        blintTeachingStyle: action.style,
      });
      const msg = `Teaching style set to ${action.style}.`;
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'response_format': {
      deps.updateSettings({ responseFormat: action.format });
      const msg = `Response format set to ${action.format}.`;
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'voice_confirmations': {
      deps.updateSettings({ voiceConfirmationsEnabled: action.enabled });
      const msg = action.enabled
        ? 'Voice confirmations enabled.'
        : 'Voice confirmations turned off.';
      deps.showToast(msg, 'info');
      return {
        executed: true,
        statusLabel: msg,
        spokenResponse: action.enabled ? msg : undefined,
        speakConfirm: action.enabled,
      };
    }
    case 'blint_focus_view': {
      deps.updateSettings({ blintDistractionFree: action.enabled });
      const msg = action.enabled
        ? 'Blind distraction-free focus view enabled.'
        : 'Blind navigation sidebar restored.';
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'always_show_transcripts': {
      deps.updateSettings({ alwaysShowTranscripts: action.enabled });
      const msg = action.enabled
        ? 'Live transcripts and captions enabled.'
        : 'Live captions set to standard display.';
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'accessibility_text_scale': {
      deps.updateSettings({ textScale: action.scale });
      const msg =
        action.scale === 'normal'
          ? 'Text size reset to normal.'
          : `Text size set to ${action.scale === 'xlarge' ? 'extra large' : 'large'}.`;
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'accessibility_high_contrast': {
      deps.updateSettings({ highContrast: action.enabled });
      const msg = action.enabled ? 'High contrast mode enabled.' : 'High contrast mode disabled.';
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'accessibility_reduced_motion': {
      deps.updateSettings({ reducedMotion: action.enabled });
      const msg = action.enabled ? 'Reduced animations enabled.' : 'Standard animations restored.';
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'accessibility_enhanced_focus': {
      deps.updateSettings({ enhancedFocus: action.enabled });
      const msg = action.enabled ? 'Enhanced focus indicators enabled.' : 'Standard focus restored.';
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'accessibility_readable_preset': {
      deps.updateSettings({
        textScale: 'large',
        highContrast: true,
        enhancedFocus: true,
        alwaysShowTranscripts: true,
      });
      const msg = 'Large text, high contrast, and enhanced focus are now enabled.';
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'request_reset_settings': {
      const req: ConfirmationRequest = {
        id: createConfirmationId(),
        kind: 'reset_settings',
        prompt:
          'Are you sure you want to restore all settings to defaults? Say confirm reset or cancel.',
        createdAt: Date.now(),
      };
      return {
        executed: false,
        statusLabel: 'Confirmation required: Reset settings',
        spokenResponse: req.prompt,
        speakConfirm: true,
        confirmationRequest: req,
        shouldKeepPanelOpen: true,
      };
    }
    case 'request_reset_all_data': {
      const req: ConfirmationRequest = {
        id: createConfirmationId(),
        kind: 'reset_all_data',
        prompt:
          'Are you sure you want to erase all conversations, progress, and settings? Say confirm reset or cancel.',
        createdAt: Date.now(),
      };
      return {
        executed: false,
        statusLabel: 'Confirmation required: Reset all data',
        spokenResponse: req.prompt,
        speakConfirm: true,
        confirmationRequest: req,
        shouldKeepPanelOpen: true,
      };
    }
  }
}

export function handleExploreCommand(
  action: ExploreAction,
  context: VoiceContextSnapshot,
  deps: CommandExecutorDeps
): VoiceCommandResult {
  switch (action.type) {
    case 'filter_subject': {
      deps.setExploreSubject(action.subject);
      deps.setExploreQuery('');
      deps.navigate('explore');
      const label = getSubjectDisplayName(action.subject);
      const msg = `Showing ${label} in Explore Learning.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'search_topic': {
      deps.setExploreSubject('all');
      deps.setExploreQuery(action.query);
      deps.navigate('explore');
      const msg = `Searching Explore Learning for ${action.query}.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'start_path': {
      deps.setExploreSubject(action.subject);
      if (action.difficulty) {
        deps.setExploreDifficulty(action.difficulty);
        deps.updateSettings({ difficulty: action.difficulty });
      }
      deps.navigate('explore');
      const label = getSubjectDisplayName(action.subject);
      const diffText = action.difficulty ? `${action.difficulty} ` : '';
      const msg = `Opening the ${diffText}${label} learning path.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'start_quiz': {
      if (action.subject) {
        deps.setExploreSubject(action.subject);
      }
      deps.navigate('explore');
      const res = deps.openExploreQuizBySubject(action.subject);
      if (res.opened) {
        const msg = `Starting ${res.topicTitle ?? 'practice'} quiz. ${res.firstQuestion ?? ''}`.trim();
        return { executed: true, statusLabel: `Quiz started: ${res.topicTitle}`, spokenResponse: msg, speakConfirm: true };
      }
      return {
        executed: false,
        statusLabel: 'Could not find a matching quiz.',
        spokenResponse: 'I opened Explore Learning. Pick any topic card to start its quiz.',
        speakConfirm: true,
      };
    }
    case 'quiz_next': {
      const res = deps.nextExploreQuizQuestion();
      if (res.hasNext && res.nextQuestion) {
        return {
          executed: true,
          statusLabel: 'Moved to next question.',
          spokenResponse: res.nextQuestion,
          speakConfirm: true,
        };
      }
      const msg = res.finishedScore
        ? `Quiz complete. Your score is ${res.finishedScore}.`
        : 'Quiz completed.';
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'quiz_repeat': {
      const q = context.quizQuestionText;
      return {
        executed: Boolean(q),
        statusLabel: q ? 'Repeating quiz question.' : 'No active quiz question.',
        spokenResponse: q ?? 'There is no active quiz question right now.',
        speakConfirm: true,
      };
    }
    case 'quiz_explain': {
      const exp = context.quizExplanationText;
      return {
        executed: Boolean(exp),
        statusLabel: exp ? 'Reading answer explanation.' : 'Select an answer first.',
        spokenResponse: exp ?? 'Select an option first so I can explain the answer.',
        speakConfirm: true,
      };
    }
    case 'quiz_score': {
      const score = context.quizScoreSummary;
      const msg = score
        ? `Your current quiz score is ${score}.`
        : `You have completed ${context.learningProgress.quizzesCompleted} quizzes overall.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'quiz_restart': {
      const res = deps.restartExploreQuiz?.();
      if (res?.restarted) {
        const msg = `Quiz restarted. ${res.firstQuestion ?? ''}`.trim();
        return { executed: true, statusLabel: 'Quiz restarted.', spokenResponse: msg, speakConfirm: true };
      }
      return {
        executed: false,
        statusLabel: 'No active quiz to restart.',
        spokenResponse: 'Open a quiz first to restart it.',
        speakConfirm: true,
      };
    }
    case 'quiz_finish':
      deps.closeExploreQuiz();
      return {
        executed: true,
        statusLabel: 'Closed quiz.',
        spokenResponse: 'Quiz closed.',
        speakConfirm: true,
      };
    case 'quiz_answer': {
      const res = deps.answerExploreQuiz(action.optionIndex);
      if (!res.answered) {
        return {
          executed: false,
          statusLabel: 'Could not select that option.',
          spokenResponse: 'That option is not available for the current question.',
          speakConfirm: true,
        };
      }
      const msg = `${res.isCorrect ? 'Correct!' : 'Not quite.'} ${res.explanation ?? ''}`.trim();
      return {
        executed: true,
        statusLabel: res.isCorrect ? 'Correct answer!' : 'Answer recorded.',
        spokenResponse: msg,
        speakConfirm: true,
      };
    }
  }
}

export async function handleLanguageLearningCommand(
  action: LanguageLearningAction,
  context: VoiceContextSnapshot,
  deps: CommandExecutorDeps
): Promise<VoiceCommandResult> {
  switch (action.type) {
    case 'open_practice': {
      if (action.languageCode) {
        deps.updateSettings({ learningLanguage: action.languageCode });
      }
      if (action.tab) {
        deps.setLanguageTab(action.tab);
      }
      deps.navigate('languages');
      const langText = action.languageCode ? ` for ${getLangDisplayName(action.languageCode)}` : '';
      const msg = `Opening Language Learning${langText}.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'repeat_phrase': {
      deps.navigate('languages');
      deps.setLanguageTab('vocabulary');
      const played = deps.playCurrentLanguagePhrase();
      if (played) {
        return {
          executed: true,
          statusLabel: `Playing phrase: ${played.phrase}`,
          speakConfirm: false,
        };
      }
      return {
        executed: false,
        statusLabel: 'No phrase selected.',
        spokenResponse: 'Open a language pack to hear a phrase.',
        speakConfirm: true,
      };
    }
    case 'next_phrase': {
      deps.navigate('languages');
      deps.setLanguageTab('vocabulary');
      const next = deps.advanceLanguagePhrase();
      if (next) {
        return {
          executed: true,
          statusLabel: `Next phrase: ${next.phrase}`,
          speakConfirm: false,
        };
      }
      return {
        executed: false,
        statusLabel: 'Could not advance phrase.',
        speakConfirm: false,
      };
    }
    case 'check_pronunciation': {
      deps.navigate('languages');
      deps.setLanguageTab('vocabulary');
      const started = deps.startLanguagePronunciationCheck();
      if (started) {
        return {
          executed: true,
          statusLabel: 'Listening for your phrase pronunciation...',
          speakConfirm: false,
        };
      }
      const msg =
        'Speech recognition is unavailable on this browser, so live pronunciation capture cannot run here. You can still listen to phrases and use the phonetic guides.';
      return { executed: false, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'start_roleplay': {
      const targetCode = action.languageCode ?? context.settings.learningLanguage ?? 'en-US';
      deps.updateSettings({ learningLanguage: targetCode });
      const scenario = deps.startLanguageRolePlay(targetCode, action.scenarioId);
      deps.navigate('tutor');
      const reply = await deps.sendTutorMessage({
        message: scenario.prompt,
        source: 'voice',
        modeContext: 'tutor',
        subjectOverride: 'english',
      });
      if (reply && context.settings.autoSpeak && context.settings.voiceEnabled) {
        deps.speakText(reply.content, reply.languageCode, reply.id);
      }
      return {
        executed: true,
        statusLabel: `Started ${scenario.title} (${scenario.targetLangName}).`,
        speakConfirm: false,
        skipPostReplySpeech: true,
      };
    }
    case 'translate_prompt': {
      const targetName = getLangDisplayName(action.targetLanguageCode);
      deps.navigate('tutor');
      const reply = await deps.sendTutorMessage({
        message: `Translate "${action.text}" into ${targetName} with pronunciation and a brief note.`,
        source: 'voice',
        modeContext: 'tutor',
        subjectOverride: 'english',
      });
      if (reply && context.settings.autoSpeak && context.settings.voiceEnabled) {
        deps.speakText(reply.content, reply.languageCode, reply.id);
      }
      return {
        executed: true,
        statusLabel: `Translated into ${targetName}.`,
        speakConfirm: false,
        skipPostReplySpeech: true,
      };
    }
    case 'teach_words': {
      const targetName = getLangDisplayName(action.languageCode);
      deps.updateSettings({ learningLanguage: action.languageCode });
      deps.navigate('tutor');
      const reply = await deps.sendTutorMessage({
        message: `Teach me ${action.count} useful ${targetName} words with pronunciation and meanings.`,
        source: 'voice',
        modeContext: 'tutor',
        subjectOverride: 'english',
      });
      if (reply && context.settings.autoSpeak && context.settings.voiceEnabled) {
        deps.speakText(reply.content, reply.languageCode, reply.id);
      }
      return {
        executed: true,
        statusLabel: `Teaching ${action.count} ${targetName} words.`,
        speakConfirm: false,
        skipPostReplySpeech: true,
      };
    }
  }
}

export function handleProgressCommand(
  action: ProgressAction,
  context: VoiceContextSnapshot,
  deps: CommandExecutorDeps
): VoiceCommandResult {
  const { learningProgress, conversations } = context;

  switch (action.type) {
    case 'show_overview': {
      deps.navigate('learning');
      const streak = deps.computeStreakDays(learningProgress.activeDates);
      const msg = `Opening My Learning. You have ${conversations.length} saved sessions, ${learningProgress.topicsExplored.length} topics explored, and a ${streak}-day streak.`;
      return { executed: true, statusLabel: 'Opening My Learning.', spokenResponse: msg, speakConfirm: true };
    }
    case 'query_streak': {
      const streak = deps.computeStreakDays(learningProgress.activeDates);
      const msg =
        streak === 0
          ? 'You have not started a learning streak yet. Ask a question or finish a quiz today to start day one.'
          : `Your learning streak is ${streak} ${streak === 1 ? 'day' : 'days'}.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'query_time': {
      const mins = learningProgress.totalStudyMinutes;
      const msg = `You have tracked ${mins} active learning ${mins === 1 ? 'minute' : 'minutes'} toward your ${context.settings.dailyGoalMinutes}-minute daily goal.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'query_lessons': {
      const msg = `You have ${conversations.length} learning ${conversations.length === 1 ? 'session' : 'sessions'} and ${learningProgress.topicsExplored.length} topics explored.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'query_today': {
      const todayKey = deps.getTodayDateKey();
      const todayConvs = conversations.filter((c) => c.updatedAt.slice(0, 10) === todayKey);
      const msg =
        todayConvs.length > 0
          ? `Today you worked on ${todayConvs.map((c) => c.title).slice(0, 3).join(', ')}.`
          : 'You have not recorded any learning sessions yet today.';
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'query_quizzes': {
      const msg = `You have completed ${learningProgress.quizzesCompleted} ${learningProgress.quizzesCompleted === 1 ? 'quiz' : 'quizzes'} with ${learningProgress.quizCorrectTotal} correct answers.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'show_saved_concepts': {
      deps.navigate('learning');
      const count = learningProgress.savedConcepts.length;
      const msg =
        count === 0
          ? 'You have no saved concepts yet. Say "save this concept" during any explanation.'
          : `You have ${count} saved ${count === 1 ? 'concept' : 'concepts'}: ${learningProgress.savedConcepts
              .slice(0, 3)
              .map((c) => c.title)
              .join(', ')}.`;
      return { executed: true, statusLabel: 'Showing saved concepts.', spokenResponse: msg, speakConfirm: true };
    }
    case 'read_goals': {
      const goals = learningProgress.goals;
      const msg =
        goals.length === 0
          ? `Your daily time goal is ${context.settings.dailyGoalMinutes} minutes, and you have no custom goal checklist items yet.`
          : `You have ${goals.length} learning ${goals.length === 1 ? 'goal' : 'goals'}: ${goals
              .slice(0, 3)
              .map((g) => `${g.title} (${g.completed ? 'completed' : 'in progress'})`)
              .join('; ')}.`;
      return { executed: true, statusLabel: 'Reading learning goals.', spokenResponse: msg, speakConfirm: true };
    }
    case 'request_delete_saved_concept': {
      const concepts = learningProgress.savedConcepts;
      if (concepts.length === 0) {
        const msg = 'You do not have any saved concepts to delete.';
        return { executed: false, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
      }
      const queryLower = action.query?.toLowerCase();
      const target =
        (queryLower
          ? concepts.find(
              (c) =>
                c.title.toLowerCase().includes(queryLower) ||
                c.summary.toLowerCase().includes(queryLower)
            )
          : undefined) ?? concepts[0];
      const req: ConfirmationRequest = {
        id: createConfirmationId(),
        kind: 'delete_saved_concept',
        targetConceptId: target.id,
        prompt: `Are you sure you want to remove the saved concept "${target.title}"? Say confirm delete or cancel.`,
        createdAt: Date.now(),
      };
      return {
        executed: false,
        statusLabel: 'Confirmation required: Delete saved concept',
        spokenResponse: req.prompt,
        speakConfirm: true,
        confirmationRequest: req,
        shouldKeepPanelOpen: true,
      };
    }
    case 'request_reset_progress': {
      const req: ConfirmationRequest = {
        id: createConfirmationId(),
        kind: 'reset_progress',
        prompt:
          'Are you sure you want to reset your learning progress? Say confirm reset or cancel.',
        createdAt: Date.now(),
      };
      return {
        executed: false,
        statusLabel: 'Confirmation required: Reset learning progress',
        spokenResponse: req.prompt,
        speakConfirm: true,
        confirmationRequest: req,
        shouldKeepPanelOpen: true,
      };
    }
  }
}

export function handleHistoryCommand(
  action: HistoryAction,
  context: VoiceContextSnapshot,
  deps: CommandExecutorDeps
): VoiceCommandResult {
  switch (action.type) {
    case 'open_history':
      deps.navigate('history');
      return {
        executed: true,
        statusLabel: 'Opening Conversation History.',
        spokenResponse: 'Opening Conversation History.',
        speakConfirm: true,
      };
    case 'continue_last': {
      const latest = context.conversations[0];
      if (!latest) {
        deps.navigate('tutor');
        const msg = 'You do not have any saved conversations yet. Opening AI Tutor to start one.';
        return { executed: false, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
      }
      deps.resumeConversation(latest.id);
      const msg = `Resuming your last session: ${latest.title}.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'find_conversation': {
      const q = action.query.toLowerCase();
      const matched = context.conversations.find(
        (c) =>
          (action.subject && c.subject === action.subject) ||
          c.title.toLowerCase().includes(q) ||
          c.topics.some((t) => t.toLowerCase().includes(q)) ||
          c.messages.some((m) => m.content.toLowerCase().includes(q))
      );
      if (matched) {
        deps.resumeConversation(matched.id);
        const msg = `Opening your conversation: ${matched.title}.`;
        return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
      }
      deps.setHistorySearchQuery(action.query);
      deps.navigate('history');
      const msg = `No exact match found for ${action.query}. Showing History filtered for ${action.query}.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'bookmark_current': {
      const target = context.activeConversation ?? context.conversations[0];
      if (!target) {
        const msg = 'There is no active conversation to bookmark yet.';
        return { executed: false, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
      }
      deps.toggleBookmarkConversation(target.id);
      const nextState = !target.bookmarked;
      const msg = nextState ? 'Conversation bookmarked.' : 'Bookmark removed.';
      deps.showToast(msg, 'success');
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'rename_current': {
      const target = context.activeConversation ?? context.conversations[0];
      if (!target) {
        const msg = 'There is no active conversation to rename.';
        return { executed: false, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
      }
      if (!action.newTitle) {
        deps.navigate('history');
        const msg =
          'Say "Rename this conversation to" followed by the new title, or edit it in History.';
        return {
          executed: false,
          statusLabel: 'New title needed.',
          spokenResponse: msg,
          speakConfirm: true,
          needsClarification: true,
        };
      }
      deps.renameConversation(target.id, action.newTitle);
      const msg = `Conversation renamed to ${action.newTitle}.`;
      return { executed: true, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
    }
    case 'request_delete_current': {
      const target = context.activeConversation ?? context.conversations[0];
      if (!target) {
        const msg = 'There is no active conversation to delete.';
        return { executed: false, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
      }
      const req: ConfirmationRequest = {
        id: createConfirmationId(),
        kind: 'delete_conversation',
        targetConversationId: target.id,
        prompt: `Are you sure you want to delete "${target.title}"? Say confirm delete or cancel.`,
        createdAt: Date.now(),
      };
      return {
        executed: false,
        statusLabel: 'Confirmation required: Delete conversation',
        spokenResponse: req.prompt,
        speakConfirm: true,
        confirmationRequest: req,
        shouldKeepPanelOpen: true,
      };
    }
    case 'request_clear_history': {
      const req: ConfirmationRequest = {
        id: createConfirmationId(),
        kind: 'clear_history',
        prompt:
          'Are you sure you want to clear all conversation history? Say confirm clear or cancel.',
        createdAt: Date.now(),
      };
      return {
        executed: false,
        statusLabel: 'Confirmation required: Clear all history',
        spokenResponse: req.prompt,
        speakConfirm: true,
        confirmationRequest: req,
        shouldKeepPanelOpen: true,
      };
    }
  }
}

export function handleBlintCommand(
  action: BlintAction,
  context: VoiceContextSnapshot,
  deps: CommandExecutorDeps
): VoiceCommandResult {
  switch (action.type) {
    case 'show_transcript':
      deps.setBlintTranscriptOpen(true);
      return {
        executed: true,
        statusLabel: 'Showing transcript.',
        spokenResponse: 'Transcript opened.',
        speakConfirm: true,
      };
    case 'hide_transcript':
      deps.setBlintTranscriptOpen(false);
      return {
        executed: true,
        statusLabel: 'Transcript hidden.',
        spokenResponse: 'Transcript hidden.',
        speakConfirm: true,
      };
    case 'set_focus':
      deps.setBlintSessionFocus(action.focus);
      return {
        executed: true,
        statusLabel: `Session focus set to ${action.focus}.`,
        spokenResponse: `Session focus updated to ${action.focus}.`,
        speakConfirm: true,
      };
    case 'save_concept': {
      const lastMsg = context.lastAssistantReply;
      if (!lastMsg) {
        const msg = 'Ask a question first before saving a concept.';
        return { executed: false, statusLabel: msg, spokenResponse: msg, speakConfirm: true };
      }
      const lastAssistantObj = context.activeConversation?.messages
        .slice()
        .reverse()
        .find((m) => m.role === 'assistant');
      const firstSentence = lastMsg.split(/[.!?。\n]/)[0]?.trim() || 'Saved explanation';
      deps.saveConcept({
        title: lastAssistantObj?.detectedTopic || firstSentence.slice(0, 56),
        summary: lastMsg.slice(0, 320),
        subject: context.activeSubject,
        languageCode: context.lastAssistantLanguage,
      });
      return {
        executed: true,
        statusLabel: 'Concept saved to My Learning.',
        spokenResponse: 'Saved this concept to My Learning.',
        speakConfirm: true,
      };
    }
    case 'end_session':
      deps.stopSpeaking(false);
      deps.startNewConversation(context.currentPage === 'blint' ? 'blint' : 'tutor');
      return {
        executed: true,
        statusLabel: 'Started a fresh session.',
        spokenResponse: 'Session reset. Ready for a new topic.',
        speakConfirm: true,
      };
  }
}

export async function handleLearningCommand(
  action: LearningAction,
  context: VoiceContextSnapshot,
  deps: CommandExecutorDeps
): Promise<VoiceCommandResult> {
  if (action.explanationLanguageOverride) {
    deps.updateSettings({
      explanationLanguage: action.explanationLanguageOverride,
    });
  }
  if (action.learningLanguageOverride) {
    deps.updateSettings({ learningLanguage: action.learningLanguageOverride });
  }
  if (action.subject) {
    deps.setActiveSubject(action.subject);
  }

  const modeContext: TutorModeContext =
    action.targetMode ?? (context.currentPage === 'blint' ? 'blint' : 'tutor');
  const destinationPage: PageId = modeContext === 'blint' ? 'blint' : 'tutor';

  if (context.currentPage !== destinationPage) {
    deps.navigate(destinationPage);
  }

  const reply = await deps.sendTutorMessage({
    message: action.prompt,
    source: 'voice',
    modeContext,
    subjectOverride: action.subject,
    explanationLanguageOverride: action.explanationLanguageOverride,
  });

  if (!reply) {
    return {
      executed: false,
      statusLabel: 'Could not reach the tutor right now.',
      spokenResponse: 'I could not reach the tutor right now. Please try again.',
      speakConfirm: true,
    };
  }

  const shouldSpeak =
    modeContext === 'blint'
      ? context.settings.blintAutoSpeak && context.settings.voiceEnabled
      : context.settings.autoSpeak && context.settings.voiceEnabled;
  const shouldHandsFree =
    modeContext === 'blint'
      ? context.settings.blintHandsFree
      : context.settings.handsFreeMode;

  if (shouldSpeak) {
    deps.speakText(reply.content, reply.languageCode, reply.id, {
      resumeHandsFreeAfter: shouldHandsFree,
    });
  }

  return {
    executed: true,
    statusLabel: reply.detectedTopic
      ? `Explaining ${reply.detectedTopic}`
      : 'Tutor response ready.',
    speakConfirm: false,
    skipPostReplySpeech: true,
  };
}

// -----------------------------------------------------------------------------
// Centralized VoiceCommandEngine with Duplicate Execution Guard
// -----------------------------------------------------------------------------

export class VoiceCommandEngine {
  private lastTranscriptKey = '';
  private lastExecutedAt = 0;
  private isExecuting = false;
  private readonly dedupeWindowMs: number;

  constructor(dedupeWindowMs = 1500) {
    this.dedupeWindowMs = dedupeWindowMs;
  }

  parse(rawTranscript: string, context: VoiceContextSnapshot): VoiceCommand {
    return resolveVoiceCommand(rawTranscript, context);
  }

  async execute(
    rawTranscript: string,
    context: VoiceContextSnapshot,
    deps: CommandExecutorDeps
  ): Promise<{ command: VoiceCommand; result: VoiceCommandResult }> {
    const command = this.parse(rawTranscript, context);
    const key = command.normalizedTranscript.toLowerCase();
    const now = Date.now();

    // Prevent accidental duplicate command execution (except emergency stop!)
    const isEmergencyStop = command.intents[0]?.priority === 1;
    if (!isEmergencyStop) {
      if (this.isExecuting) {
        return {
          command,
          result: {
            executed: false,
            statusLabel: 'Already processing your previous command.',
            speakConfirm: false,
          },
        };
      }
      if (key && key === this.lastTranscriptKey && now - this.lastExecutedAt < this.dedupeWindowMs) {
        return {
          command,
          result: {
            executed: false,
            statusLabel: 'Ignored duplicate command.',
            speakConfirm: false,
          },
        };
      }
    }

    this.isExecuting = true;
    this.lastTranscriptKey = key;
    this.lastExecutedAt = now;

    try {
      let latestContext: VoiceContextSnapshot = { ...context };
      const statusParts: string[] = [];
      let finalResult: VoiceCommandResult = {
        executed: false,
        statusLabel: 'Ready',
      };

      let intentsToRun = command.intents;

      // Optional AI-assisted fallback for low-confidence unresolved utterances
      if (
        deps.resolveIntentWithAi &&
        !command.hasContradiction &&
        !latestContext.pendingConfirmation &&
        intentsToRun.length === 1 &&
        (intentsToRun[0].category === 'unknown' ||
          (intentsToRun[0].category === 'clarification' &&
            intentsToRun[0].confidence <= 0.55 &&
            !intentsToRun[0].ambiguousLanguageCode))
      ) {
        try {
          const aiIntent = await deps.resolveIntentWithAi(rawTranscript, latestContext);
          if (aiIntent) {
            intentsToRun = [aiIntent];
          }
        } catch {
          // Gracefully keep local fallback intent when AI is unavailable
        }
      }

      for (const intent of intentsToRun) {
        const stepResult = await this.executeSingleIntent(intent, latestContext, deps);
        finalResult = stepResult;

        if (stepResult.statusLabel) {
          statusParts.push(stepResult.statusLabel);
        }

        // Update context snapshot between sequential compound steps
        if (intent.category === 'navigation' && intent.action.type === 'navigate') {
          latestContext = { ...latestContext, currentPage: intent.action.page };
        }
        if (intent.category === 'settings' && intent.action.type === 'explanation_language') {
          latestContext = {
            ...latestContext,
            settings: {
              ...latestContext.settings,
              explanationLanguage: intent.action.languageCode,
            },
          };
        }
        if (intent.category === 'settings' && intent.action.type === 'all_languages') {
          latestContext = {
            ...latestContext,
            settings: {
              ...latestContext.settings,
              interfaceLanguage: intent.action.languageCode,
              explanationLanguage: intent.action.languageCode,
              tutorVoiceLanguage: intent.action.languageCode,
              recognitionLanguage: intent.action.languageCode,
              preferredVoiceURI: '',
            },
          };
        }

        // Stop sequential pipeline on clarification, confirmation prompt, or emergency stop
        if (
          stepResult.confirmationRequest ||
          stepResult.needsClarification ||
          intent.priority === 1
        ) {
          break;
        }
      }

      return {
        command,
        result: {
          ...finalResult,
          statusLabel:
            statusParts.length > 1
              ? statusParts[statusParts.length - 1]
              : finalResult.statusLabel,
        },
      };
    } finally {
      this.isExecuting = false;
    }
  }

  private async executeSingleIntent(
    intent: VoiceIntent,
    context: VoiceContextSnapshot,
    deps: CommandExecutorDeps
  ): Promise<VoiceCommandResult> {
    switch (intent.category) {
      case 'audio':
        return handleAudioCommand(intent.action, context, deps);
      case 'confirmation':
        return handleConfirmationCommand(intent.action, context, deps);
      case 'navigation':
        return handleNavigationCommand(intent.action, context, deps);
      case 'settings':
        return handleSettingsCommand(intent.action, context, deps);
      case 'explore':
        return handleExploreCommand(intent.action, context, deps);
      case 'language_learning':
        return handleLanguageLearningCommand(intent.action, context, deps);
      case 'progress':
        return handleProgressCommand(intent.action, context, deps);
      case 'history':
        return handleHistoryCommand(intent.action, context, deps);
      case 'blint':
        return handleBlintCommand(intent.action, context, deps);
      case 'learning':
        return handleLearningCommand(intent.action, context, deps);
      case 'clarification':
        return {
          executed: false,
          statusLabel: 'Clarification needed.',
          spokenResponse: intent.question,
          speakConfirm: true,
          needsClarification: true,
          pendingLanguageClarificationCode: intent.ambiguousLanguageCode ?? null,
          shouldKeepPanelOpen: true,
        };
      case 'unknown':
        return {
          executed: false,
          statusLabel: 'Could not understand that command.',
          spokenResponse: 'I did not catch that clearly. Please repeat your command or question.',
          speakConfirm: true,
          needsClarification: true,
        };
    }
  }
}

export type { ConversationRecord };
