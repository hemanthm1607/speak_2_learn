import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { LANGUAGE_PRACTICE_PACKS, LANGUAGE_SCENARIOS } from '../data/exploreData';
import { getLanguageOption } from '../data/languages';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';
import { translate } from '../i18n/translations';
import { apiClient, type VoiceIntentApiResult } from '../services/apiClient';
import { computeCurrentStreak, getTodayDateKey } from '../store/storage';
import type { VoiceState } from '../types/tutor';
import { extractPageReadSegments, PAGE_READER_MESSAGE_ID } from '../voice/pageReader';
import type { SpeakSegment, VoiceDiagnostics, VoicePlaybackTier } from '../voice/voiceEngine';
import {
  VoiceCommandEngine,
  type CommandExecutorDeps,
} from '../voice/voiceCommandEngine';
import { getSuggestedCommandsForPage } from '../voice/voiceActionRegistry';
import type {
  ConfirmationRequest,
  GlobalVoiceState,
  VoiceCommandResult,
  VoiceContextSnapshot,
  VoiceIntent,
} from '../voice/voiceTypes';
import { useApp } from './AppContext';

export interface VoiceAssistantContextValue {
  // Support & state machine
  sttSupported: boolean;
  ttsSupported: boolean;
  globalVoiceState: GlobalVoiceState;
  legacyVoiceState: VoiceState;
  isListening: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isLoadingAudio: boolean;
  isReadingPage: boolean;
  isProcessingCommand: boolean;
  speakingMessageId: string | null;
  activePlaybackTier: VoicePlaybackTier | null;
  activeProviderLabel: string | null;
  interimTranscript: string;
  lastTranscript: string;
  lastActionLabel: string;
  lastSpokenFeedback: string | null;
  voiceNotice: string | null;
  voiceWarning: string | null;
  availableVoices: SpeechSynthesisVoice[];
  hasNativeVoiceFor: (langCode: string) => boolean;
  getVoiceDiagnostics: (targetLang: string) => VoiceDiagnostics;

  // Global Panel & Confirmations
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  togglePanel: () => void;
  pendingConfirmation: ConfirmationRequest | null;
  confirmPendingAction: () => Promise<void>;
  cancelPendingAction: () => void;
  suggestedCommands: string[];

  // Core Controls
  startListening: (options?: {
    recognitionLangOverride?: string;
    onCustomCapture?: (transcript: string) => void;
    openPanel?: boolean;
  }) => void;
  stopListening: () => void;
  executeVoiceCommand: (transcript: string) => Promise<VoiceCommandResult>;
  readCurrentPage: () => { started: boolean; reason?: string; segmentCount?: number };
  speakText: (
    text: string,
    langCode: string,
    messageId?: string,
    options?: { resumeHandsFreeAfter?: boolean }
  ) => void;
  speakSegments: (
    segments: SpeakSegment[],
    messageId?: string,
    options?: { resumeHandsFreeAfter?: boolean }
  ) => void;
  replayLastSpoken: () => void;
  pauseSpeaking: () => void;
  resumeSpeaking: () => void;
  stopSpeaking: (markInterrupted?: boolean) => void;
  testVoice: (langCode: string, voiceURI?: string) => void;
  clearVoiceNotice: () => void;
  setProcessingState: (processing: boolean) => void;
}

const VoiceAssistantContext = createContext<VoiceAssistantContextValue | null>(null);

const FEMALE_VOICE_HINTS = [
  'female', 'woman', 'samantha', 'victoria', 'karen', 'moira', 'tessa', 'fiona',
  'veena', 'zira', 'aria', 'jenny', 'sara', 'kalpana', 'heera', 'valluvar-f',
  'pallavi', 'lekha', 'google uk english female', 'google हिन्दी',
];

const MALE_VOICE_HINTS = [
  'male', 'man', 'alex', 'daniel', 'fred', 'david', 'mark', 'guy', 'ryan',
  'rishi', 'hemant', 'valluvar', 'google uk english male',
];

export function VoiceAssistantProvider({ children }: { children: ReactNode }) {
  const app = useApp();
  const [panelOpen, setPanelOpen] = useState(false);
  const [isProcessingCommand, setIsProcessingCommand] = useState(false);
  const [executingLabel, setExecutingLabel] = useState<string | null>(null);
  const [lastTranscript, setLastTranscript] = useState('');
  const [lastActionLabel, setLastActionLabel] = useState('Tap and speak.');
  const [lastSpokenFeedback, setLastSpokenFeedback] = useState<string | null>(null);
  const [pendingConfirmation, setPendingConfirmation] =
    useState<ConfirmationRequest | null>(null);
  const [pendingLanguageClarificationCode, setPendingLanguageClarificationCode] =
    useState<string | null>(null);
  const [recognitionLangOverride, setRecognitionLangOverride] = useState<string | null>(
    null
  );

  const engineRef = useRef<VoiceCommandEngine>(new VoiceCommandEngine(1500));
  const customCaptureRef = useRef<((transcript: string) => void) | null>(null);
  const lastSpokenFeedbackRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const consecutiveEmptyRetriesRef = useRef<number>(0);
  const executeCommandRef = useRef<(transcript: string) => Promise<VoiceCommandResult>>(
    async () => ({ executed: false, statusLabel: 'Ready' })
  );

  const effectiveRecognitionLang =
    recognitionLangOverride ?? app.settings.recognitionLanguage;

  const effectiveHandsFree =
    app.currentPage === 'blint' ? app.settings.blintHandsFree : app.settings.handsFreeMode;

  const handleFinalTranscript = useCallback((transcript: string) => {
    const cleaned = transcript.trim();
    if (!cleaned) return;

    // Echo guard: ignore if browser mic captured the assistant's own TTS confirmation
    const recentSpoken = lastSpokenFeedbackRef.current;
    if (
      recentSpoken.text &&
      Date.now() - recentSpoken.at < 1200 &&
      cleaned.toLowerCase() === recentSpoken.text.toLowerCase()
    ) {
      return;
    }

    consecutiveEmptyRetriesRef.current = 0;

    if (customCaptureRef.current) {
      const cb = customCaptureRef.current;
      customCaptureRef.current = null;
      setRecognitionLangOverride(null);
      cb(cleaned);
      return;
    }

    setRecognitionLangOverride(null);
    void executeCommandRef.current(cleaned);
  }, []);

  const voice = useVoiceAssistant({
    voiceEnabled: app.settings.voiceEnabled,
    recognitionLang: effectiveRecognitionLang,
    speechRate: app.settings.speechRate,
    speechPitch: app.settings.speechPitch,
    speechVolume: app.settings.speechVolume,
    interfaceLanguage: app.settings.interfaceLanguage,
    preferredVoiceURI: app.settings.preferredVoiceURI,
    handsFreeMode: effectiveHandsFree,
    allowInterruption: app.settings.allowVoiceInterruption,
    serverTtsConfigured: app.serverTtsConfigured,
    serverTtsProvider: app.serverTtsProvider,
    onFinalTranscript: handleFinalTranscript,
  });

  // Cleanly stop active microphone when browser tab becomes inactive
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && voice.isListening) {
        voice.stopListening();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [voice]);

  // Bounded Hands-Free recovery: never loop infinitely on permission denied or repeated errors
  useEffect(() => {
    if (voice.voiceState === 'permission-required' && effectiveHandsFree) {
      app.updateSettings({ handsFreeMode: false, blintHandsFree: false });
    }
  }, [app, effectiveHandsFree, voice.voiceState]);

  const isReadingPage =
    voice.speakingMessageId === PAGE_READER_MESSAGE_ID &&
    (voice.isSpeaking || voice.isPaused || voice.isLoadingAudio);

  // Stop page reading automatically when the user navigates to another page
  const prevPageRef = useRef(app.currentPage);
  useEffect(() => {
    if (prevPageRef.current !== app.currentPage) {
      prevPageRef.current = app.currentPage;
      if (voice.speakingMessageId === PAGE_READER_MESSAGE_ID) {
        voice.stopSpeaking(false);
      }
    }
  }, [app.currentPage, voice]);

  const readCurrentPage = useCallback((): {
    started: boolean;
    reason?: string;
    segmentCount?: number;
  } => {
    if (isReadingPage) {
      voice.stopSpeaking(true);
      setLastActionLabel(translate(app.settings.interfaceLanguage, 'voice.stopReading'));
      return { started: false };
    }

    if (voice.isListening) {
      voice.stopListening();
    }

    if (!app.settings.voiceEnabled || !voice.ttsSupported) {
      const reason = translate(app.settings.interfaceLanguage, 'voice.readPageUnavailable');
      app.showToast(reason, 'warning');
      return { started: false, reason };
    }

    const segments = extractPageReadSegments({
      defaultLang: app.settings.interfaceLanguage,
    });

    if (segments.length === 0) {
      const reason = translate(app.settings.interfaceLanguage, 'voice.readPageEmpty');
      app.showToast(reason, 'info');
      return { started: false, reason };
    }

    voice.speakSegments(
      segments.map((seg) => ({ text: seg.text, languageCode: seg.lang })),
      PAGE_READER_MESSAGE_ID
    );
    setLastActionLabel(translate(app.settings.interfaceLanguage, 'voice.readingPage'));
    return { started: true, segmentCount: segments.length };
  }, [app, isReadingPage, voice]);

  const mapAiIntentResult = useCallback(
    (ai: VoiceIntentApiResult, rawTranscript: string): VoiceIntent | null => {
      if (!ai.resolved || !ai.intentType || ai.intentType === 'none') return null;
      switch (ai.intentType) {
        case 'all_languages':
          return ai.languageCode
            ? {
                category: 'settings',
                priority: 5,
                confidence: 0.9,
                action: { type: 'all_languages', languageCode: ai.languageCode },
              }
            : null;
        case 'navigate':
          return ai.page
            ? {
                category: 'navigation',
                priority: 4,
                confidence: 0.9,
                action: { type: 'navigate', page: ai.page },
              }
            : null;
        case 'read_page':
          return {
            category: 'audio',
            priority: 2,
            confidence: 0.9,
            action: { type: 'read_page' },
          };
        case 'stop_speaking':
          return {
            category: 'audio',
            priority: 1,
            confidence: 0.95,
            action: { type: 'stop_speaking' },
          };
        case 'pause':
          return {
            category: 'audio',
            priority: 2,
            confidence: 0.9,
            action: { type: 'pause' },
          };
        case 'resume':
          return {
            category: 'audio',
            priority: 2,
            confidence: 0.9,
            action: { type: 'resume' },
          };
        case 'theme':
          return ai.theme
            ? {
                category: 'settings',
                priority: 5,
                confidence: 0.9,
                action: { type: 'theme', theme: ai.theme },
              }
            : null;
        case 'progress':
          return {
            category: 'progress',
            priority: 4,
            confidence: 0.9,
            action: { type: 'show_overview' },
          };
        case 'start_quiz':
          return {
            category: 'explore',
            priority: 6,
            confidence: 0.9,
            action: { type: 'start_quiz' },
          };
        case 'ask_tutor':
          return {
            category: 'learning',
            priority: 7,
            confidence: 0.88,
            action: {
              type: 'ask_tutor',
              prompt: ai.prompt || rawTranscript,
              targetMode: app.currentPage === 'blint' ? 'blint' : 'tutor',
            },
          };
      }
    },
    [app.currentPage]
  );

  const resolveIntentWithAi = useCallback(
    async (transcript: string, snapshot: VoiceContextSnapshot): Promise<VoiceIntent | null> => {
      if (app.serverMode !== 'live' || app.settings.preferLocalDemoMode) {
        return null;
      }
      try {
        const res = await apiClient.resolveVoiceIntent(
          {
            transcript,
            currentPage: snapshot.currentPage,
            interfaceLanguage: snapshot.settings.interfaceLanguage,
          },
          {
            interfaceLanguage: snapshot.settings.interfaceLanguage,
            timeoutMs: 4200,
          }
        );
        return mapAiIntentResult(res, transcript);
      } catch {
        return null;
      }
    },
    [app.serverMode, app.settings.preferLocalDemoMode, mapAiIntentResult]
  );

  const buildContextSnapshot = useCallback((): VoiceContextSnapshot => {
    const activeConv = app.activeConversation;
    const lastAssistant = activeConv
      ? [...activeConv.messages].reverse().find((m) => m.role === 'assistant') ?? null
      : null;

    const currentQuizQ =
      app.activeQuizTopic && !app.quizFinished
        ? app.activeQuizTopic.quiz[app.quizIndex] ?? null
        : null;

    const quizScoreSummary = app.activeQuizTopic
      ? `${app.quizCorrectCount} out of ${app.activeQuizTopic.quiz.length}`
      : null;

    return {
      currentPage: app.currentPage,
      activeConversation: activeConv,
      conversations: app.conversations,
      activeSubject: app.activeSubject,
      settings: app.settings,
      learningProgress: app.learningProgress,
      isQuizOpen: Boolean(app.activeQuizTopic),
      quizQuestionText: currentQuizQ ? currentQuizQ.question : null,
      quizExplanationText:
        currentQuizQ && app.quizSelectedOption !== null ? currentQuizQ.explanation : null,
      quizScoreSummary,
      pendingConfirmation,
      pendingLanguageClarificationCode,
      lastAssistantReply: lastAssistant?.content ?? lastSpokenFeedback,
      lastAssistantLanguage:
        lastAssistant?.languageCode ?? app.settings.explanationLanguage,
      blintTranscriptOpen: app.blintTranscriptOpen,
      activeLanguageTab: app.languageTab,
    };
  }, [
    app,
    lastSpokenFeedback,
    pendingConfirmation,
    pendingLanguageClarificationCode,
  ]);

  const startListening = useCallback(
    (options?: {
      recognitionLangOverride?: string;
      onCustomCapture?: (transcript: string) => void;
      openPanel?: boolean;
    }) => {
      if (options?.openPanel) {
        setPanelOpen(true);
      }
      if (options?.onCustomCapture) {
        customCaptureRef.current = options.onCustomCapture;
      } else {
        customCaptureRef.current = null;
      }
      if (options?.recognitionLangOverride) {
        setRecognitionLangOverride(options.recognitionLangOverride);
      } else {
        setRecognitionLangOverride(null);
      }
      voice.startListening(options?.recognitionLangOverride);
    },
    [voice]
  );

  const selectVoiceByGender = useCallback(
    (gender: 'female' | 'male', langCode: string) => {
      const prefix = langCode.split('-')[0].toLowerCase();
      const hints = gender === 'female' ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;
      const langVoices = voice.availableVoices.filter((v) =>
        v.lang.toLowerCase().startsWith(prefix)
      );
      const matched = langVoices.find((v) =>
        hints.some((hint) => v.name.toLowerCase().includes(hint))
      );
      if (matched) {
        app.updateSettings({ preferredVoiceURI: matched.voiceURI });
        return { found: true, voiceName: matched.name };
      }
      return { found: false };
    },
    [app, voice.availableVoices]
  );

  const buildExecutorDeps = useCallback((): CommandExecutorDeps => {
    const targetLangCode =
      app.settings.learningLanguage ??
      (app.settings.explanationLanguage === 'en-US' ? 'ta-IN' : 'en-US');
    const pack =
      LANGUAGE_PRACTICE_PACKS[targetLangCode] ?? LANGUAGE_PRACTICE_PACKS['en-US'];

    return {
      navigate: app.navigate,
      goBack: app.goBack,
      goForward: app.goForward,
      setSettingsSection: app.setSettingsSection,
      closeVoicePanel: () => setPanelOpen(false),

      updateSettings: app.updateSettings,
      stopSpeaking: voice.stopSpeaking,
      pauseSpeaking: voice.pauseSpeaking,
      resumeSpeaking: voice.resumeSpeaking,
      startListening: () => startListening(),
      stopListening: voice.stopListening,
      speakText: voice.speakText,
      testVoice: (langCode: string) => voice.testVoice(langCode),
      hasNativeVoiceFor: voice.hasNativeVoiceFor,
      selectVoiceByGender,
      readCurrentPage,
      resolveIntentWithAi,

      setActiveSubject: app.setActiveSubject,
      startNewConversation: app.startNewConversation,
      resumeConversation: app.resumeConversation,
      sendTutorMessage: app.sendTutorMessage,
      renameConversation: app.renameConversation,
      toggleBookmarkConversation: app.toggleBookmarkConversation,
      deleteConversation: app.deleteConversation,
      clearAllConversations: app.clearAllConversations,
      saveConcept: app.saveConcept,
      removeConcept: app.removeConcept,
      resetLearningProgress: app.resetLearningProgress,
      resetSettings: app.resetSettings,
      setHistorySearchQuery: app.setHistorySearchQuery,

      setExploreSubject: app.setExploreSubject,
      setExploreDifficulty: app.setExploreDifficulty,
      setExploreQuery: app.setExploreQuery,
      openExploreQuizBySubject: app.openExploreQuizBySubject,
      answerExploreQuiz: app.answerExploreQuiz,
      nextExploreQuizQuestion: app.nextExploreQuizQuestion,
      restartExploreQuiz: app.restartExploreQuiz,
      closeExploreQuiz: app.closeExploreQuiz,

      setLanguageTab: app.setLanguageTab,
      playCurrentLanguagePhrase: () => {
        const idx = app.activePhraseIndex % pack.phrases.length;
        const phrase = pack.phrases[idx];
        if (!phrase) return null;
        voice.speakText(phrase.targetPhrase, targetLangCode, phrase.id);
        app.recordPhrasePracticed(targetLangCode);
        return { phrase: phrase.targetPhrase, langCode: targetLangCode };
      },
      advanceLanguagePhrase: () => {
        const nextIdx = (app.activePhraseIndex + 1) % pack.phrases.length;
        app.setActivePhraseIndex(nextIdx);
        const phrase = pack.phrases[nextIdx];
        if (!phrase) return null;
        voice.speakText(phrase.targetPhrase, targetLangCode, phrase.id);
        app.recordPhrasePracticed(targetLangCode);
        return { phrase: phrase.targetPhrase, langCode: targetLangCode };
      },
      startLanguagePronunciationCheck: () => {
        if (!voice.sttSupported || !app.settings.voiceEnabled) return false;
        const idx = app.activePhraseIndex % pack.phrases.length;
        const phrase = pack.phrases[idx];
        startListening({
          recognitionLangOverride: targetLangCode,
          onCustomCapture: (spoken) => {
            app.recordPhrasePracticed(targetLangCode);
            setLastTranscript(spoken);
            setLastActionLabel(`Heard pronunciation: "${spoken}"`);
            app.showToast(
              phrase
                ? `Heard "${spoken}" for "${phrase.targetPhrase}".`
                : `Pronunciation attempt recorded: "${spoken}".`,
              'success'
            );
          },
        });
        return true;
      },
      startLanguageRolePlay: (languageCode, scenarioId) => {
        const chosenCode = languageCode ?? targetLangCode;
        const chosenLang = getLanguageOption(chosenCode);
        const explainLang = getLanguageOption(app.settings.explanationLanguage);
        const scenario =
          LANGUAGE_SCENARIOS.find((s) => s.id === scenarioId) ?? LANGUAGE_SCENARIOS[0];
        return {
          title: scenario.title,
          targetLangName: chosenLang.name,
          prompt: scenario.promptTemplate(chosenLang.name, explainLang.name),
        };
      },

      setBlintTranscriptOpen: app.setBlintTranscriptOpen,
      setBlintSessionFocus: app.setBlintSessionFocus,

      computeStreakDays: computeCurrentStreak,
      getTodayDateKey,
      showToast: app.showToast,
    };
  }, [app, readCurrentPage, resolveIntentWithAi, selectVoiceByGender, startListening, voice]);

  const executeVoiceCommand = useCallback(
    async (transcript: string): Promise<VoiceCommandResult> => {
      const cleaned = transcript.trim();
      if (!cleaned) {
        return { executed: false, statusLabel: 'No speech detected.' };
      }

      setLastTranscript(cleaned);
      setIsProcessingCommand(true);
      setExecutingLabel('Understanding your command...');

      try {
        const snapshot = buildContextSnapshot();
        const deps = buildExecutorDeps();
        const { result } = await engineRef.current.execute(cleaned, snapshot, deps);

        setExecutingLabel(result.statusLabel);
        setLastActionLabel(result.statusLabel);

        if (result.confirmationRequest) {
          setPendingConfirmation(result.confirmationRequest);
          setPanelOpen(true);
        } else if (result.clearConfirmation) {
          setPendingConfirmation(null);
        }

        if (result.pendingLanguageClarificationCode !== undefined) {
          setPendingLanguageClarificationCode(result.pendingLanguageClarificationCode);
        }

        if (result.shouldKeepPanelOpen) {
          setPanelOpen(true);
        }

        if (
          result.spokenResponse &&
          result.speakConfirm &&
          !result.skipPostReplySpeech
        ) {
          setLastSpokenFeedback(result.spokenResponse);
          if (
            app.settings.voiceEnabled &&
            app.settings.voiceConfirmationsEnabled &&
            voice.ttsSupported
          ) {
            const confirmLang = result.spokenLanguageCode ?? 'en-US';
            lastSpokenFeedbackRef.current = {
              text: result.spokenResponse,
              at: Date.now(),
            };
            const shouldContinueHandsFree =
              effectiveHandsFree && !result.confirmationRequest;
            // Route confirmation directly through the 4-tier VoiceEngine without corrupting language
            voice.speakText(result.spokenResponse, confirmLang, undefined, {
              resumeHandsFreeAfter: shouldContinueHandsFree,
            });
          }
        }

        return result;
      } finally {
        setIsProcessingCommand(false);
        window.setTimeout(() => {
          setExecutingLabel(null);
        }, 1200);
      }
    },
    [
      app.settings.preferredVoiceURI,
      app.settings.voiceConfirmationsEnabled,
      app.settings.voiceEnabled,
      buildContextSnapshot,
      buildExecutorDeps,
      effectiveHandsFree,
      voice,
    ]
  );

  executeCommandRef.current = executeVoiceCommand;

  const confirmPendingAction = useCallback(async () => {
    if (!pendingConfirmation) return;
    await executeVoiceCommand('confirm');
  }, [executeVoiceCommand, pendingConfirmation]);

  const cancelPendingAction = useCallback(() => {
    setPendingConfirmation(null);
    setPendingLanguageClarificationCode(null);
    setLastActionLabel('Action cancelled.');
    voice.stopSpeaking(false);
  }, [voice]);

  // Global keyboard accessibility: Escape stops speaking/listening or cancels confirmation;
  // Alt+M toggles listening and Alt+R toggles Read This Page when focus is not inside a form input.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (voice.isListening) {
          voice.stopListening();
        } else if (voice.isSpeaking || voice.isPaused || voice.isLoadingAudio) {
          voice.stopSpeaking(true);
        } else if (pendingConfirmation) {
          cancelPendingAction();
        } else if (panelOpen) {
          setPanelOpen(false);
        }
        return;
      }

      if (event.altKey && event.key.toLowerCase() === 'm') {
        const tag = (event.target as HTMLElement | null)?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        event.preventDefault();
        if (voice.isListening) {
          voice.stopListening();
        } else {
          startListening({ openPanel: true });
        }
        return;
      }

      if (event.altKey && event.key.toLowerCase() === 'r') {
        const tag = (event.target as HTMLElement | null)?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        event.preventDefault();
        readCurrentPage();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cancelPendingAction, panelOpen, pendingConfirmation, readCurrentPage, startListening, voice]);

  // Deterministic 10-state Global Voice State Machine
  const globalVoiceState: GlobalVoiceState = useMemo(() => {
    if (!voice.sttSupported && !voice.ttsSupported) return 'unsupported';
    if (voice.voiceState === 'permission-required') return 'permission-denied';
    if (voice.voiceState === 'error') return 'error';
    if (voice.isListening) return 'listening';
    if (isProcessingCommand || app.isSending) return 'processing';
    if (executingLabel) return 'executing';
    if (voice.isPaused) return 'paused';
    if (voice.isSpeaking) return 'speaking';
    if (!voice.sttSupported) return 'unsupported';
    if (app.settings.voiceEnabled) return 'ready';
    return 'idle';
  }, [
    app.isSending,
    app.settings.voiceEnabled,
    executingLabel,
    isProcessingCommand,
    voice.isListening,
    voice.isPaused,
    voice.isSpeaking,
    voice.sttSupported,
    voice.ttsSupported,
    voice.voiceState,
  ]);

  const suggestedCommands = useMemo(
    () => getSuggestedCommandsForPage(buildContextSnapshot()),
    [buildContextSnapshot]
  );

  const value: VoiceAssistantContextValue = {
    sttSupported: voice.sttSupported,
    ttsSupported: voice.ttsSupported,
    globalVoiceState,
    legacyVoiceState: voice.voiceState,
    isListening: voice.isListening,
    isSpeaking: voice.isSpeaking,
    isPaused: voice.isPaused,
    isLoadingAudio: voice.isLoadingAudio,
    isReadingPage,
    isProcessingCommand,
    speakingMessageId: voice.speakingMessageId,
    activePlaybackTier: voice.activePlaybackTier,
    activeProviderLabel: voice.activeProviderLabel,
    interimTranscript: voice.interimTranscript,
    lastTranscript,
    lastActionLabel: executingLabel ?? lastActionLabel,
    lastSpokenFeedback,
    voiceNotice: voice.voiceNotice,
    voiceWarning: voice.voiceWarning,
    availableVoices: voice.availableVoices,
    hasNativeVoiceFor: voice.hasNativeVoiceFor,
    getVoiceDiagnostics: voice.getVoiceDiagnostics,
    panelOpen,
    setPanelOpen,
    togglePanel: () => setPanelOpen((prev) => !prev),
    pendingConfirmation,
    confirmPendingAction,
    cancelPendingAction,
    suggestedCommands,
    startListening,
    stopListening: voice.stopListening,
    executeVoiceCommand,
    readCurrentPage,
    speakText: voice.speakText,
    speakSegments: voice.speakSegments,
    replayLastSpoken: voice.replayLastSpoken,
    pauseSpeaking: voice.pauseSpeaking,
    resumeSpeaking: voice.resumeSpeaking,
    stopSpeaking: voice.stopSpeaking,
    testVoice: voice.testVoice,
    clearVoiceNotice: voice.clearVoiceNotice,
    setProcessingState: voice.setProcessingState,
  };

  return (
    <VoiceAssistantContext.Provider value={value}>
      {children}
    </VoiceAssistantContext.Provider>
  );
}

export function useGlobalVoice(): VoiceAssistantContextValue {
  const ctx = useContext(VoiceAssistantContext);
  if (!ctx) {
    throw new Error('useGlobalVoice must be used inside VoiceAssistantProvider');
  }
  return ctx;
}
