import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  AppSettings,
  ChatMessage,
  ConversationRecord,
  DifficultyLevel,
  LanguagePracticeTab,
  LearningProgressData,
  PageId,
  SavedConcept,
  SettingsSectionId,
  SubjectId,
  TutorModeContext,
} from '../types/tutor.ts';
import {
  computeCurrentStreak,
  DEFAULT_LEARNING_PROGRESS,
  DEFAULT_SETTINGS,
  loadConversations,
  loadLearningProgress,
  loadSettings,
  saveSettings,
} from '../store/storage.ts';
import { selectBestVoiceForLanguage } from '../hooks/useVoiceAssistant.ts';
import { resolveVoiceCommand } from './intentResolver.ts';
import {
  findVoiceActionById,
  getAvailableVoiceActions,
  getSuggestedCommandsForPage,
  VOICE_ACTION_REGISTRY,
} from './voiceActionRegistry.ts';
import {
  VoiceCommandEngine,
  type CommandExecutorDeps,
} from './voiceCommandEngine.ts';
import type { VoiceContextSnapshot } from './voiceTypes.ts';

interface TestHarness {
  engine: VoiceCommandEngine;
  state: {
    page: PageId;
    historyStack: PageId[];
    historyIndex: number;
    settingsSection: SettingsSectionId;
    settings: AppSettings;
    progress: LearningProgressData;
    conversations: ConversationRecord[];
    activeConversationId: string | null;
    activeSubject: SubjectId;
    exploreSubject: SubjectId | 'all';
    exploreDifficulty: DifficultyLevel | 'all';
    exploreQuery: string;
    isQuizOpen: boolean;
    quizQuestionIndex: number;
    languageTab: LanguagePracticeTab;
    phraseIndex: number;
    blintTranscriptOpen: boolean;
    blintSessionFocus: string;
    historySearchQuery: string;
    voicePanelOpen: boolean;
    pendingConfirmation: VoiceContextSnapshot['pendingConfirmation'];
    pendingLanguageClarificationCode: string | null;
    lastAssistantReply: string | null;
    lastAssistantLanguage: string;
    spokenLog: Array<{ text: string; lang: string }>;
    tutorCalls: Array<{
      message: string;
      modeContext: TutorModeContext;
      subjectOverride?: SubjectId;
      explanationLanguageOverride?: string;
    }>;
    stopSpeakingCount: number;
    pauseCount: number;
    resumeCount: number;
    startListeningCount: number;
    stopListeningCount: number;
    testVoiceCalls: string[];
    pronunciationChecks: number;
    resetProgressCount: number;
    resetSettingsCount: number;
    clearHistoryCount: number;
    deletedIds: string[];
    removedConceptIds: string[];
    quizRestartCount: number;
    savedConcepts: Array<Omit<SavedConcept, 'id' | 'savedAt'>>;
    toasts: string[];
    tutorReplyMode: 'demo' | 'live';
  };
  deps: CommandExecutorDeps;
  getContext: () => VoiceContextSnapshot;
  run: (transcript: string) => ReturnType<VoiceCommandEngine['execute']>;
}

function createHarness(options?: {
  dedupeWindowMs?: number;
  initialPage?: PageId;
  hasNativeVoice?: boolean;
  hasGenderVoice?: boolean;
  tutorReplyMode?: 'demo' | 'live';
}): TestHarness {
  const todayKey = new Date().toISOString().slice(0, 10);
  const sampleConversations: ConversationRecord[] = [
    {
      id: 'conv-physics',
      title: 'Gravity and Newton Laws',
      createdAt: `${todayKey}T09:00:00.000Z`,
      updatedAt: `${todayKey}T09:15:00.000Z`,
      subject: 'physics',
      modeContext: 'tutor',
      explanationLanguage: 'en-US',
      learningLanguage: null,
      bookmarked: false,
      topics: ['Gravity', 'Newton Laws'],
      messages: [
        {
          id: 'm1',
          role: 'user',
          content: 'Explain gravity simply',
          timestamp: `${todayKey}T09:00:00.000Z`,
          languageCode: 'en-US',
          inputSource: 'voice',
        },
        {
          id: 'm2',
          role: 'assistant',
          content:
            'Gravity is the attractive force between any two objects with mass. Earth pulls you downward because it has enormous mass.',
          timestamp: `${todayKey}T09:00:10.000Z`,
          languageCode: 'en-US',
          mode: options?.tutorReplyMode ?? 'demo',
          detectedTopic: 'Gravity',
        },
      ],
    },
    {
      id: 'conv-python',
      title: 'Python Functions Basics',
      createdAt: '2026-10-01T10:00:00.000Z',
      updatedAt: '2026-10-01T10:20:00.000Z',
      subject: 'computer-science',
      modeContext: 'tutor',
      explanationLanguage: 'en-US',
      learningLanguage: null,
      bookmarked: true,
      topics: ['Python', 'Functions'],
      messages: [
        {
          id: 'm3',
          role: 'user',
          content: 'Teach me Python functions',
          timestamp: '2026-10-01T10:00:00.000Z',
          languageCode: 'en-US',
          inputSource: 'text',
        },
      ],
    },
  ];

  const initialPage = options?.initialPage ?? 'home';
  const state: TestHarness['state'] = {
    page: initialPage,
    historyStack: [initialPage],
    historyIndex: 0,
    settingsSection: 'general',
    settings: { ...DEFAULT_SETTINGS },
    progress: {
      ...DEFAULT_LEARNING_PROGRESS,
      totalStudyMinutes: 42,
      activeDates: [todayKey],
      topicsExplored: ['Gravity', 'Python Functions'],
      quizzesCompleted: 3,
      quizCorrectTotal: 8,
      goals: [
        {
          id: 'g1',
          title: 'Master Newton Laws',
          targetMinutes: 30,
          completed: false,
          createdAt: `${todayKey}T08:00:00.000Z`,
        },
      ],
      savedConcepts: [
        {
          id: 'sc1',
          title: 'Universal Gravitation',
          summary: 'Every mass attracts every other mass.',
          subject: 'physics',
          languageCode: 'en-US',
          savedAt: `${todayKey}T09:10:00.000Z`,
        },
      ],
    },
    conversations: sampleConversations,
    activeConversationId: 'conv-physics',
    activeSubject: 'physics',
    exploreSubject: 'all',
    exploreDifficulty: 'all',
    exploreQuery: '',
    isQuizOpen: false,
    quizQuestionIndex: 0,
    languageTab: 'vocabulary',
    phraseIndex: 0,
    blintTranscriptOpen: false,
    blintSessionFocus: '',
    historySearchQuery: '',
    voicePanelOpen: true,
    pendingConfirmation: null,
    pendingLanguageClarificationCode: null,
    lastAssistantReply:
      'Gravity is the attractive force between any two objects with mass.',
    lastAssistantLanguage: 'en-US',
    spokenLog: [],
    tutorCalls: [],
    stopSpeakingCount: 0,
    pauseCount: 0,
    resumeCount: 0,
    startListeningCount: 0,
    stopListeningCount: 0,
    testVoiceCalls: [],
    pronunciationChecks: 0,
    resetProgressCount: 0,
    resetSettingsCount: 0,
    clearHistoryCount: 0,
    deletedIds: [],
    removedConceptIds: [],
    quizRestartCount: 0,
    savedConcepts: [],
    toasts: [],
    tutorReplyMode: options?.tutorReplyMode ?? 'demo',
  };

  const deps: CommandExecutorDeps = {
    navigate: (page) => {
      if (state.page !== page) {
        state.historyStack = state.historyStack.slice(0, state.historyIndex + 1);
        state.historyStack.push(page);
        state.historyIndex = state.historyStack.length - 1;
        state.page = page;
      }
    },
    goBack: () => {
      if (state.historyIndex <= 0) return false;
      state.historyIndex -= 1;
      state.page = state.historyStack[state.historyIndex];
      return true;
    },
    goForward: () => {
      if (state.historyIndex >= state.historyStack.length - 1) return false;
      state.historyIndex += 1;
      state.page = state.historyStack[state.historyIndex];
      return true;
    },
    setSettingsSection: (section) => {
      state.settingsSection = section;
    },
    closeVoicePanel: () => {
      state.voicePanelOpen = false;
    },
    updateSettings: (patch) => {
      state.settings = { ...state.settings, ...patch };
    },
    stopSpeaking: () => {
      state.stopSpeakingCount += 1;
    },
    pauseSpeaking: () => {
      state.pauseCount += 1;
    },
    resumeSpeaking: () => {
      state.resumeCount += 1;
    },
    startListening: () => {
      state.startListeningCount += 1;
    },
    stopListening: () => {
      state.stopListeningCount += 1;
    },
    speakText: (text, lang) => {
      state.spokenLog.push({ text, lang });
    },
    testVoice: (langCode) => {
      state.testVoiceCalls.push(langCode);
    },
    hasNativeVoiceFor: () => options?.hasNativeVoice ?? true,
    selectVoiceByGender: (gender) =>
      options?.hasGenderVoice
        ? { found: true, voiceName: `Test ${gender} Voice` }
        : { found: false },
    setActiveSubject: (subject) => {
      state.activeSubject = subject;
    },
    startNewConversation: (modeContext = 'tutor', subject) => {
      const id = `conv-new-${Date.now()}`;
      state.conversations.unshift({
        id,
        title: 'New Conversation',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        subject: subject ?? state.activeSubject,
        modeContext,
        explanationLanguage: state.settings.explanationLanguage,
        learningLanguage: state.settings.learningLanguage,
        bookmarked: false,
        topics: [],
        messages: [],
      });
      state.activeConversationId = id;
    },
    resumeConversation: (conversationId) => {
      state.activeConversationId = conversationId;
      const found = state.conversations.find((c) => c.id === conversationId);
      if (found) {
        state.page = found.modeContext === 'blint' ? 'blint' : 'tutor';
      }
    },
    sendTutorMessage: async (call) => {
      state.tutorCalls.push({
        message: call.message,
        modeContext: call.modeContext,
        subjectOverride: call.subjectOverride,
        explanationLanguageOverride: call.explanationLanguageOverride,
      });
      const replyLang =
        call.explanationLanguageOverride ?? state.settings.explanationLanguage;
      const reply: ChatMessage = {
        id: `reply-${state.tutorCalls.length}`,
        role: 'assistant',
        content: `[${state.tutorReplyMode}:${replyLang}] Reply to: ${call.message}`,
        timestamp: new Date().toISOString(),
        languageCode: replyLang,
        mode: state.tutorReplyMode,
        detectedTopic: call.subjectOverride ?? 'Learning Concept',
      };
      state.lastAssistantReply = reply.content;
      state.lastAssistantLanguage = reply.languageCode;
      return reply;
    },
    renameConversation: (conversationId, newTitle) => {
      const target = state.conversations.find((c) => c.id === conversationId);
      if (target) target.title = newTitle;
    },
    toggleBookmarkConversation: (conversationId) => {
      const target = state.conversations.find((c) => c.id === conversationId);
      if (target) target.bookmarked = !target.bookmarked;
    },
    deleteConversation: (conversationId) => {
      state.deletedIds.push(conversationId);
      state.conversations = state.conversations.filter((c) => c.id !== conversationId);
      if (state.activeConversationId === conversationId) {
        state.activeConversationId = state.conversations[0]?.id ?? null;
      }
    },
    clearAllConversations: () => {
      state.clearHistoryCount += 1;
      state.conversations = [];
      state.activeConversationId = null;
    },
    saveConcept: (concept) => {
      state.savedConcepts.push(concept);
      state.progress.savedConcepts.unshift({
        ...concept,
        id: `sc-${state.savedConcepts.length + 1}`,
        savedAt: new Date().toISOString(),
      });
    },
    removeConcept: (conceptId) => {
      state.removedConceptIds.push(conceptId);
      state.progress.savedConcepts = state.progress.savedConcepts.filter(
        (c) => c.id !== conceptId
      );
    },
    resetLearningProgress: () => {
      state.resetProgressCount += 1;
      state.progress = { ...DEFAULT_LEARNING_PROGRESS };
    },
    resetSettings: () => {
      state.resetSettingsCount += 1;
      state.settings = { ...DEFAULT_SETTINGS };
    },
    setHistorySearchQuery: (query) => {
      state.historySearchQuery = query;
    },
    setExploreSubject: (subject) => {
      state.exploreSubject = subject;
    },
    setExploreDifficulty: (difficulty) => {
      state.exploreDifficulty = difficulty;
    },
    setExploreQuery: (query) => {
      state.exploreQuery = query;
    },
    openExploreQuizBySubject: (subject) => {
      state.isQuizOpen = true;
      state.quizQuestionIndex = 0;
      return {
        opened: true,
        topicTitle: subject ? `${subject} Fundamentals` : 'General Practice',
        firstQuestion: 'Question 1: What causes objects to fall toward Earth?',
      };
    },
    answerExploreQuiz: (optionIndex) => ({
      answered: optionIndex >= 0 && optionIndex < 4,
      isCorrect: optionIndex === 1,
      explanation: 'Earth pulls objects toward its center through gravity.',
    }),
    nextExploreQuizQuestion: () => {
      if (state.quizQuestionIndex < 1) {
        state.quizQuestionIndex += 1;
        return {
          hasNext: true,
          nextQuestion: 'Question 2: Which unit measures force?',
        };
      }
      return { hasNext: false, finishedScore: '2 out of 2' };
    },
    closeExploreQuiz: () => {
      state.isQuizOpen = false;
    },
    restartExploreQuiz: () => {
      state.quizRestartCount += 1;
      state.quizQuestionIndex = 0;
      return {
        restarted: state.isQuizOpen,
        firstQuestion: 'Question 1: What causes objects to fall toward Earth?',
      };
    },
    setLanguageTab: (tab) => {
      state.languageTab = tab;
    },
    playCurrentLanguagePhrase: () => ({
      phrase: 'Vanakkam',
      langCode: state.settings.learningLanguage ?? 'ta-IN',
    }),
    advanceLanguagePhrase: () => {
      state.phraseIndex += 1;
      return {
        phrase: 'Nandri',
        langCode: state.settings.learningLanguage ?? 'ta-IN',
      };
    },
    startLanguagePronunciationCheck: () => {
      state.pronunciationChecks += 1;
      return true;
    },
    startLanguageRolePlay: (languageCode, scenarioId) => ({
      title: scenarioId ?? 'Ordering Food',
      prompt: `Roleplay ${scenarioId ?? 'ordering food'} in ${languageCode ?? 'en-US'}`,
      targetLangName: languageCode ?? 'English',
    }),
    setBlintTranscriptOpen: (open) => {
      state.blintTranscriptOpen = open;
    },
    setBlintSessionFocus: (focus) => {
      state.blintSessionFocus = focus;
    },
    computeStreakDays: (dates) => computeCurrentStreak(dates),
    getTodayDateKey: () => todayKey,
    showToast: (msg) => {
      state.toasts.push(msg);
    },
  };

  const getContext = (): VoiceContextSnapshot => ({
    currentPage: state.page,
    activeConversation:
      state.conversations.find((c) => c.id === state.activeConversationId) ?? null,
    conversations: state.conversations,
    activeSubject: state.activeSubject,
    settings: state.settings,
    learningProgress: state.progress,
    isQuizOpen: state.isQuizOpen,
    quizQuestionText: state.isQuizOpen
      ? 'Question 1: What causes objects to fall toward Earth?'
      : null,
    quizExplanationText: state.isQuizOpen
      ? 'Earth pulls objects toward its center through gravity.'
      : null,
    quizScoreSummary: state.isQuizOpen ? '1 out of 2' : null,
    pendingConfirmation: state.pendingConfirmation,
    pendingLanguageClarificationCode: state.pendingLanguageClarificationCode,
    lastAssistantReply: state.lastAssistantReply,
    lastAssistantLanguage: state.lastAssistantLanguage,
    blintTranscriptOpen: state.blintTranscriptOpen,
    activeLanguageTab: state.languageTab,
  });

  const engine = new VoiceCommandEngine(options?.dedupeWindowMs ?? 0);

  const run = async (transcript: string) => {
    const output = await engine.execute(transcript, getContext(), deps);
    if (output.result.confirmationRequest) {
      state.pendingConfirmation = output.result.confirmationRequest;
    } else if (output.result.clearConfirmation) {
      state.pendingConfirmation = null;
    }
    if (output.result.pendingLanguageClarificationCode !== undefined) {
      state.pendingLanguageClarificationCode =
        output.result.pendingLanguageClarificationCode;
    }
    return output;
  };

  return { engine, state, deps, getContext, run };
}

describe('Speak2Learn v2.2 — Universal Voice Command Engine & Hardening', () => {
  it('1. navigates to all 8 application pages and supports back/forward/exit/settings deep-links', async () => {
    const h = createHarness();

    await h.run('Open AI Tutor');
    assert.equal(h.state.page, 'tutor');

    await h.run('Enter Blint Mode');
    assert.equal(h.state.page, 'blint');

    await h.run('Exit Blint Mode');
    assert.equal(h.state.page, 'tutor');

    await h.run('Explore Physics');
    assert.equal(h.state.page, 'explore');
    assert.equal(h.state.exploreSubject, 'physics');

    await h.run('Open Language Learning');
    assert.equal(h.state.page, 'languages');

    await h.run('Show My Learning');
    assert.equal(h.state.page, 'learning');

    await h.run('Show my history');
    assert.equal(h.state.page, 'history');

    await h.run('Open Settings');
    assert.equal(h.state.page, 'settings');

    await h.run('Voice settings');
    assert.equal(h.state.page, 'settings');
    assert.equal(h.state.settingsSection, 'voice');

    await h.run('Exit settings');
    assert.equal(h.state.page, 'history');

    await h.run('Go back');
    assert.equal(h.state.page, 'learning');

    await h.run('Go forward');
    assert.equal(h.state.page, 'history');

    await h.run('Go home');
    assert.equal(h.state.page, 'home');
  });

  it('2. handles STT mishearings like "blind mode" -> Blint Mode and "home-ku" -> Home', async () => {
    const h = createHarness();

    await h.run('Open blind mode');
    assert.equal(h.state.page, 'blint');

    await h.run('Home-ku po');
    assert.equal(h.state.page, 'home');
  });

  it('3. handles Tamil, Tanglish, and mixed-language commands end-to-end', async () => {
    const h = createHarness();

    await h.run('Tutor open pannu');
    assert.equal(h.state.page, 'tutor');

    await h.run('Blint Mode start pannu');
    assert.equal(h.state.page, 'blint');

    await h.run('Veetukku po');
    assert.equal(h.state.page, 'home');

    await h.run('Dark mode enable pannu');
    assert.equal(h.state.settings.theme, 'dark');

    await h.run('Tamil la explain pannu');
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');

    await h.run('En progress kaatu');
    assert.equal(h.state.page, 'learning');

    await h.run('History open pannu');
    assert.equal(h.state.page, 'history');

    await h.run('Voice stop pannu');
    assert.equal(h.state.stopSpeakingCount, 1);

    const callsBeforePhysics = h.state.tutorCalls.length;
    await h.run('Physics kathukodu');
    assert.equal(h.state.page, 'tutor');
    assert.equal(h.state.tutorCalls.length, callsBeforePhysics + 1);
    assert.equal(
      h.state.tutorCalls[h.state.tutorCalls.length - 1].subjectOverride,
      'physics'
    );

    await h.run('எனக்கு Physics கற்றுக்கொடு');
    assert.equal(h.state.tutorCalls.length, callsBeforePhysics + 2);
  });

  it('4. separates all 5 language settings without ever overwriting each other', async () => {
    const h = createHarness();

    await h.run('Explain in Tamil');
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');
    assert.equal(h.state.settings.learningLanguage, null);
    assert.equal(h.state.settings.recognitionLanguage, 'en-US');
    assert.equal(h.state.settings.interfaceLanguage, 'en-US');
    assert.equal(h.state.settings.tutorVoiceLanguage, 'en-US');

    await h.run('I want to learn Japanese');
    assert.equal(h.state.settings.learningLanguage, 'ja-JP');
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');

    await h.run('Set speech recognition language to Hindi');
    assert.equal(h.state.settings.recognitionLanguage, 'hi-IN');
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');
    assert.equal(h.state.settings.learningLanguage, 'ja-JP');

    await h.run('Change interface language to Arabic');
    assert.equal(h.state.settings.interfaceLanguage, 'ar-SA');
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');

    await h.run('Use Spanish tutor voice');
    assert.equal(h.state.settings.tutorVoiceLanguage, 'es-ES');
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');
    assert.equal(h.state.settings.recognitionLanguage, 'hi-IN');
  });

  it('5. asks for clarification on ambiguous "Switch to Tamil" and resolves follow-up accurately', async () => {
    const h = createHarness();

    const first = await h.run('Switch to Tamil');
    assert.equal(first.result.executed, false);
    assert.equal(first.result.needsClarification, true);
    assert.equal(h.state.pendingLanguageClarificationCode, 'ta-IN');
    assert.equal(h.state.settings.explanationLanguage, 'en-US');

    const followUp = await h.run('Explanation language');
    assert.equal(followUp.result.executed, true);
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');
    assert.equal(h.state.pendingLanguageClarificationCode, null);
    // Other languages remain untouched
    assert.equal(h.state.settings.tutorVoiceLanguage, 'en-US');
  });

  it('6. detects contradictory commands and refuses to guess silently', async () => {
    const h = createHarness();

    const res1 = await h.run('Enable dark mode and light mode');
    assert.equal(res1.command.hasContradiction, true);
    assert.equal(res1.result.executed, false);
    assert.equal(res1.result.needsClarification, true);
    assert.equal(h.state.settings.theme, 'system');

    const res2 = await h.run('Speak faster and slower');
    assert.equal(res2.command.hasContradiction, true);
    assert.equal(res2.result.executed, false);
    assert.equal(h.state.settings.speechRate, 1.0);
  });

  it('7. controls theme, speech speed, voice gender honesty, daily goal, difficulty, style, and accessibility', async () => {
    const h = createHarness({ hasGenderVoice: false });

    await h.run('Switch to dark mode');
    assert.equal(h.state.settings.theme, 'dark');

    await h.run('Switch to light mode');
    assert.equal(h.state.settings.theme, 'light');

    await h.run('Use system theme');
    assert.equal(h.state.settings.theme, 'system');

    await h.run('Speak slower');
    assert.equal(h.state.settings.speechRate, 0.85);

    await h.run('Speak faster');
    assert.equal(h.state.settings.speechRate, 1.0);

    await h.run('Speak faster');
    assert.equal(h.state.settings.speechRate, 1.15);

    await h.run('Reset voice speed');
    assert.equal(h.state.settings.speechRate, 1.0);

    const genderRes = await h.run('Use female voice');
    assert.equal(genderRes.result.executed, false);
    assert.match(genderRes.result.statusLabel, /does not list a labeled female voice/i);

    await h.run('Test voice');
    assert.equal(h.state.testVoiceCalls.length, 1);

    await h.run('Set my daily goal to 30 minutes');
    assert.equal(h.state.settings.dailyGoalMinutes, 30);

    await h.run('Make the difficulty advanced');
    assert.equal(h.state.settings.difficulty, 'advanced');

    await h.run('Use short explanations');
    assert.equal(h.state.settings.explanationLength, 'concise');

    await h.run('Use socratic teaching style');
    assert.equal(h.state.settings.teachingStyle, 'socratic');

    await h.run('Make text larger');
    assert.equal(h.state.settings.textScale, 'large');

    await h.run('Enable high contrast');
    assert.equal(h.state.settings.highContrast, true);

    await h.run('Reduce animations');
    assert.equal(h.state.settings.reducedMotion, true);

    await h.run('Enable enhanced focus');
    assert.equal(h.state.settings.enhancedFocus, true);

    await h.run('Make everything easier to read');
    assert.equal(h.state.settings.textScale, 'large');
    assert.equal(h.state.settings.highContrast, true);
    assert.equal(h.state.settings.alwaysShowTranscripts, true);
  });

  it('8. executes compound commands sequentially ("Open AI Tutor and explain Newton\'s laws in Tamil")', async () => {
    const h = createHarness();

    const out = await h.run("Open AI Tutor and explain Newton's laws in Tamil");
    assert.equal(out.result.executed, true);
    assert.equal(h.state.page, 'tutor');
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');
    assert.equal(h.state.tutorCalls.length, 1);
    assert.equal(h.state.tutorCalls[0].explanationLanguageOverride, 'ta-IN');
    assert.match(h.state.tutorCalls[0].message, /Newton/i);
  });

  it('9. executes learning commands & follow-ups without false-positive word boundary collisions', async () => {
    const h = createHarness({ initialPage: 'home' });

    // "Explain" contains "ex" — must NEVER trigger "exit" or "ai"
    const res1 = await h.run('Explain gravity');
    assert.equal(res1.result.executed, true);
    assert.equal(h.state.page, 'tutor');
    assert.equal(h.state.tutorCalls.length, 1);
    assert.equal(h.state.tutorCalls[0].subjectOverride, 'physics');

    await h.run('Explain gravity in Tamil');
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');
    assert.equal(h.state.tutorCalls.length, 2);

    await h.run('Teach me Python from basics');
    assert.equal(h.state.tutorCalls.length, 3);
    assert.equal(h.state.tutorCalls[2].subjectOverride, 'computer-science');

    await h.run('Make it simpler');
    assert.equal(h.state.tutorCalls.length, 4);

    await h.run('Give me an example');
    assert.equal(h.state.tutorCalls.length, 5);

    await h.run('Ask me a quiz question');
    assert.equal(h.state.tutorCalls.length, 6);
  });

  it('10. executes Explore Learning filters, search, paths, and interactive voice quiz controls', async () => {
    const h = createHarness();

    await h.run('Show Physics');
    assert.equal(h.state.page, 'explore');
    assert.equal(h.state.exploreSubject, 'physics');

    await h.run('Search for Machine Learning');
    assert.equal(h.state.page, 'explore');
    assert.equal(h.state.exploreQuery, 'Machine Learning');

    await h.run('Start a beginner path in Chemistry');
    assert.equal(h.state.page, 'explore');
    assert.equal(h.state.exploreSubject, 'chemistry');
    assert.equal(h.state.exploreDifficulty, 'beginner');

    const quizStart = await h.run('Give me a quiz on Geography');
    assert.equal(quizStart.result.executed, true);
    assert.equal(h.state.isQuizOpen, true);

    const ans = await h.run('Option B');
    assert.equal(ans.result.executed, true);
    assert.match(ans.result.spokenResponse ?? '', /Correct/i);

    const repeatQ = await h.run('Repeat the question');
    assert.equal(repeatQ.result.executed, true);
    assert.match(repeatQ.result.spokenResponse ?? '', /Question 1/i);

    const explainA = await h.run('Explain the answer');
    assert.equal(explainA.result.executed, true);
    assert.match(explainA.result.spokenResponse ?? '', /gravity/i);

    const scoreRes = await h.run('Show my score');
    assert.equal(scoreRes.result.executed, true);
    assert.match(scoreRes.result.spokenResponse ?? '', /1 out of 2/i);

    const nextQ = await h.run('Next question');
    assert.equal(nextQ.result.executed, true);
    assert.match(nextQ.result.spokenResponse ?? '', /Question 2/i);

    await h.run('Finish the quiz');
    assert.equal(h.state.isQuizOpen, false);
  });

  it('11. executes Language Learning practice, translation, vocabulary, phrases, and role-play', async () => {
    const h = createHarness();

    await h.run('Practice English pronunciation');
    assert.equal(h.state.page, 'languages');
    assert.equal(h.state.settings.learningLanguage, 'en-US');

    await h.run('Repeat the phrase');
    assert.equal(h.state.languageTab, 'vocabulary');

    await h.run('Next phrase');
    assert.equal(h.state.phraseIndex, 1);

    await h.run('Check my pronunciation');
    assert.equal(h.state.pronunciationChecks, 1);

    await h.run('Teach me five Tamil words');
    assert.equal(h.state.page, 'tutor');
    assert.equal(h.state.settings.learningLanguage, 'ta-IN');
    assert.match(h.state.tutorCalls[0].message, /5 useful Tamil words/i);

    await h.run('Translate hello into Tamil');
    assert.match(h.state.tutorCalls[1].message, /Translate "hello" into Tamil/i);

    await h.run('Practice ordering food');
    assert.equal(h.state.page, 'tutor');
    assert.equal(h.state.tutorCalls.length, 3);
  });

  it('12. reports real progress metrics from state without fabricating numbers', async () => {
    const h = createHarness();

    const streak = await h.run('What is my learning streak?');
    assert.match(streak.result.spokenResponse ?? '', /1 day/i);

    const time = await h.run('How much time did I study?');
    assert.match(time.result.spokenResponse ?? '', /42 active learning minutes/i);

    const lessons = await h.run('How many lessons have I completed?');
    assert.match(lessons.result.spokenResponse ?? '', /2 learning sessions/i);

    const quizzes = await h.run('How many quizzes did I finish?');
    assert.match(quizzes.result.spokenResponse ?? '', /3 quizzes with 8 correct/i);

    const goals = await h.run('Read my learning goals');
    assert.match(goals.result.spokenResponse ?? '', /Master Newton Laws/i);

    const saved = await h.run('Show my saved concepts');
    assert.equal(h.state.page, 'learning');
    assert.match(saved.result.spokenResponse ?? '', /Universal Gravitation/i);
  });

  it('13. handles Blint Mode controls and History commands', async () => {
    const h = createHarness({ initialPage: 'blint' });

    await h.run('Show transcript');
    assert.equal(h.state.blintTranscriptOpen, true);

    await h.run('Hide transcript');
    assert.equal(h.state.blintTranscriptOpen, false);

    await h.run('Pause');
    assert.equal(h.state.pauseCount, 1);

    await h.run('Resume');
    assert.equal(h.state.resumeCount, 1);

    await h.run('Repeat');
    assert.equal(h.state.spokenLog.length, 1);

    await h.run('Save this concept');
    assert.equal(h.state.savedConcepts.length, 1);

    await h.run('Find my last Python conversation');
    assert.equal(h.state.activeConversationId, 'conv-python');

    await h.run('Bookmark this');
    const pythonConv = h.state.conversations.find((c) => c.id === 'conv-python');
    assert.equal(pythonConv?.bookmarked, false); // toggled from true

    await h.run('Rename this conversation to Python Deep Dive');
    assert.equal(pythonConv?.title, 'Python Deep Dive');

    await h.run('Continue my last conversation');
    assert.equal(h.state.activeConversationId, 'conv-physics');
  });

  it('14. enforces destructive confirmations (Confirm executes, Cancel aborts safely)', async () => {
    const h = createHarness();

    // Request reset progress — must NOT execute immediately
    const reqReset = await h.run('Reset my learning progress');
    assert.equal(reqReset.result.executed, false);
    assert.equal(h.state.resetProgressCount, 0);
    assert.equal(h.state.pendingConfirmation?.kind, 'reset_progress');

    // Cancel aborts safely
    const cancelled = await h.run('Cancel');
    assert.equal(cancelled.result.executed, true);
    assert.equal(h.state.resetProgressCount, 0);
    assert.equal(h.state.pendingConfirmation, null);

    // Ask again and Confirm — now executes
    await h.run('Reset my learning progress');
    const confirmed = await h.run('Confirm reset');
    assert.equal(confirmed.result.executed, true);
    assert.equal(h.state.resetProgressCount, 1);
    assert.equal(h.state.pendingConfirmation, null);

    // Delete conversation requires confirmation
    await h.run('Delete this conversation');
    assert.equal(h.state.deletedIds.length, 0);
    assert.equal(h.getContext().pendingConfirmation?.kind, 'delete_conversation');
    await h.run('Yes confirm');
    assert.equal(h.state.deletedIds.length, 1);

    // Clear history requires confirmation
    await h.run('Clear history');
    assert.equal(h.state.clearHistoryCount, 0);
    assert.equal(h.getContext().pendingConfirmation?.kind, 'clear_history');
    await h.run('Confirm clear');
    assert.equal(h.state.clearHistoryCount, 1);
    assert.equal(h.state.conversations.length, 0);
  });

  it('15. enforces emergency Stop priority, duplicate-command prevention, and empty-transcript safety', async () => {
    const h = createHarness({ dedupeWindowMs: 1500 });

    // Empty / noise transcripts never crash or fire random actions
    const emptyRes = await h.run('   ');
    assert.equal(emptyRes.result.executed, false);
    assert.equal(h.state.page, 'home');

    // Duplicate command inside 1500ms dedupe window is ignored
    const firstNav = await h.run('Open Settings');
    assert.equal(firstNav.result.executed, true);
    assert.equal(h.state.page, 'settings');

    const dupNav = await h.run('Open Settings');
    assert.equal(dupNav.result.executed, false);
    assert.match(dupNav.result.statusLabel, /Ignored duplicate/i);

    // Emergency STOP bypasses duplicate guard immediately
    const stop1 = await h.run('Stop');
    const stop2 = await h.run('Stop');
    assert.equal(stop1.result.executed, true);
    assert.equal(stop2.result.executed, true);
    assert.equal(h.state.stopSpeakingCount, 2);

    // Priority check: Stop is strictly priority 1
    const parsedStop = resolveVoiceCommand('Stop talking', h.getContext());
    assert.equal(parsedStop.intents[0].priority, 1);
  });

  it('16. persists voice-changed settings via localStorage and preserves engine across route changes', async () => {
    const store = new Map<string, string>();
    const originalWindow = (globalThis as Record<string, unknown>).window;
    (globalThis as Record<string, unknown>).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    };

    try {
      const h = createHarness();
      await h.run('Switch to dark mode');
      await h.run('Explain in Tamil');
      await h.run('Set my daily goal to 45 minutes');
      await h.run('Turn off voice confirmations');

      saveSettings(h.state.settings);
      const reloaded = loadSettings();

      assert.equal(reloaded.theme, 'dark');
      assert.equal(reloaded.explanationLanguage, 'ta-IN');
      assert.equal(reloaded.dailyGoalMinutes, 45);
      assert.equal(reloaded.voiceConfirmationsEnabled, false);

      // Route change continuity using same single VoiceCommandEngine instance
      await h.run('Open Explore');
      assert.equal(h.state.page, 'explore');
      await h.run('Open Blint Mode');
      assert.equal(h.state.page, 'blint');
      assert.equal(h.state.settings.theme, 'dark');
      assert.equal(h.state.settings.explanationLanguage, 'ta-IN');
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = originalWindow;
      }
    }
  });

  it('17. works seamlessly with both Local Demonstration Tutor Mode and Live Gemini Tutor Mode', async () => {
    const demoHarness = createHarness({ tutorReplyMode: 'demo' });
    const demoRes = await demoHarness.run('Explain photosynthesis');
    assert.equal(demoRes.result.executed, true);
    assert.match(demoHarness.state.lastAssistantReply ?? '', /\[demo:en-US\]/);

    const liveHarness = createHarness({ tutorReplyMode: 'live' });
    const liveRes = await liveHarness.run('Explain photosynthesis in Spanish');
    assert.equal(liveRes.result.executed, true);
    assert.match(liveHarness.state.lastAssistantReply ?? '', /\[live:es-ES\]/);
  });

  it('18. resolves natural-language navigation and settings phrasings without misclassifying as explanations', async () => {
    const h = createHarness();

    await h.run('Open Settings.');
    assert.equal(h.state.page, 'settings');
    assert.equal(h.state.tutorCalls.length, 0);

    await h.run('Return to main page');
    assert.equal(h.state.page, 'home');

    await h.run('Take me to settings');
    assert.equal(h.state.page, 'settings');

    await h.run('Return to main page');
    await h.run('I want to see my settings');
    assert.equal(h.state.page, 'settings');

    await h.run('Open my voice settings.');
    assert.equal(h.state.page, 'settings');
    assert.equal(h.state.settingsSection, 'voice');

    await h.run('Show me the language settings.');
    assert.equal(h.state.page, 'settings');
    assert.equal(h.state.settingsSection, 'languages');

    await h.run('Return to main page');
    await h.run('Where can I change the language?');
    assert.equal(h.state.page, 'settings');
    assert.equal(h.state.settingsSection, 'languages');

    await h.run('Return to main page');
    await h.run('Actually, I want to change the language.');
    assert.equal(h.state.page, 'settings');
    assert.equal(h.state.settingsSection, 'languages');

    // Multi-sentence command with period
    await h.run('Return to main page');
    await h.run('Go to Settings. I want to change my theme.');
    assert.equal(h.state.page, 'settings');
    assert.equal(h.state.settingsSection, 'general');

    await h.run('Can you open my learning history?');
    assert.equal(h.state.page, 'history');

    await h.run('Show me my progress');
    assert.equal(h.state.page, 'learning');

    await h.run('Return to main page');
    await h.run('Take me to my progress');
    assert.equal(h.state.page, 'learning');

    await h.run('Start learning');
    assert.equal(h.state.page, 'tutor');

    await h.run('Enter Blint Mode');
    assert.equal(h.state.page, 'blint');

    await h.run('Return to normal mode');
    assert.equal(h.state.page, 'tutor');

    await h.run('Return to main page');
    await h.run('Ask Tutor');
    assert.equal(h.state.page, 'tutor');

    await h.run('Start a quiz');
    assert.equal(h.state.page, 'explore');
    assert.equal(h.state.isQuizOpen, true);
    assert.equal(h.state.tutorCalls.length, 0);
  });

  it('19. handles bare "I need an explanation." safely with or without active conversation', async () => {
    // With active conversation -> contextual tutor follow-up
    const withConv = createHarness({ initialPage: 'tutor' });
    const resWith = await withConv.run('I need an explanation.');
    assert.equal(resWith.result.executed, true);
    assert.equal(withConv.state.tutorCalls.length, 1);

    // Without active conversation -> polite clarification instead of misrouting
    const withoutConv = createHarness({ initialPage: 'home' });
    withoutConv.state.conversations = [];
    withoutConv.state.activeConversationId = null;
    withoutConv.state.lastAssistantReply = null;
    const resWithout = await withoutConv.run('I need an explanation.');
    assert.equal(resWithout.result.executed, false);
    assert.equal(resWithout.result.needsClarification, true);
    assert.match(resWithout.result.spokenResponse ?? '', /which topic/i);
    assert.equal(withoutConv.state.tutorCalls.length, 0);
  });

  it('20. resolves full Phase 4 Tamil and Tanglish voice commands across pages', async () => {
    const h = createHarness();

    await h.run('Settings-ku po');
    assert.equal(h.state.page, 'settings');

    await h.run('Voice settings open pannu');
    assert.equal(h.state.page, 'settings');
    assert.equal(h.state.settingsSection, 'voice');

    await h.run('En language change pannanum');
    assert.equal(h.state.page, 'settings');
    assert.equal(h.state.settingsSection, 'languages');

    await h.run('Home-க்கு போ');
    assert.equal(h.state.page, 'home');

    await h.run('அமைப்புகளைத் திற');
    assert.equal(h.state.page, 'settings');

    await h.run('பின்செல்');
    assert.equal(h.state.page, 'home');

    await h.run('Dark theme podu');
    assert.equal(h.state.settings.theme, 'dark');

    await h.run('Daily goal 30 minutes set pannu');
    assert.equal(h.state.settings.dailyGoalMinutes, 30);

    await h.run('தமிழில் விளக்கவும்');
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');

    const callsBefore = h.state.tutorCalls.length;
    await h.run('இன்னும் எளிமையாக சொல்லு');
    assert.equal(h.state.tutorCalls.length, callsBefore + 1);

    await h.run('Konjam simple ah sollu');
    assert.equal(h.state.tutorCalls.length, callsBefore + 2);

    const spokenBefore = h.state.spokenLog.length;
    await h.run('மீண்டும் சொல்லு');
    assert.equal(h.state.spokenLog.length, spokenBefore + 1);

    await h.run('Repeat pannu');
    assert.equal(h.state.spokenLog.length, spokenBefore + 2);

    await h.run('என் பழைய பாடத்தைத் திற');
    assert.equal(h.state.activeConversationId, 'conv-physics');
    assert.equal(h.state.page, 'tutor');

    await h.run('Enter Blint Mode');
    assert.equal(h.state.page, 'blint');
    await h.run('Blint mode exit pannu');
    assert.equal(h.state.page, 'tutor');

    await h.run('Quiz start pannu');
    assert.equal(h.state.page, 'explore');
    assert.equal(h.state.isQuizOpen, true);
  });

  it('21. supports Phase 8 Settings controls, quiz restart, and destructive confirmations for settings/all-data/saved-concept', async () => {
    const h = createHarness();

    await h.run('Switch personality to calm');
    assert.equal(h.state.settings.personality, 'calm');

    await h.run('Use step-by-step teaching style');
    assert.equal(h.state.settings.teachingStyle, 'step-by-step');

    await h.run('Use analogy-first style');
    assert.equal(h.state.settings.teachingStyle, 'analogy-first');

    await h.run('Use balanced explanations');
    assert.equal(h.state.settings.explanationLength, 'balanced');

    await h.run('Use prose format');
    assert.equal(h.state.settings.responseFormat, 'prose');

    await h.run('Turn off auto speak');
    assert.equal(h.state.settings.autoSpeak, false);

    await h.run('Turn on auto speak');
    assert.equal(h.state.settings.autoSpeak, true);

    await h.run('Use push-to-talk');
    assert.equal(h.state.settings.voiceInputMode, 'push-to-talk');

    await h.run('Use tap to speak');
    assert.equal(h.state.settings.voiceInputMode, 'tap');

    await h.run('Hide sidebar in blint');
    assert.equal(h.state.settings.blintDistractionFree, true);

    await h.run('Turn off live captions');
    assert.equal(h.state.settings.alwaysShowTranscripts, false);

    await h.run('Turn on live captions');
    assert.equal(h.state.settings.alwaysShowTranscripts, true);

    await h.run('Set default subject to biology');
    assert.equal(h.state.activeSubject, 'biology');
    assert.ok(h.state.settings.preferredSubjects.includes('biology'));

    // Quiz restart
    await h.run('Give me a quiz on Physics');
    assert.equal(h.state.isQuizOpen, true);
    await h.run('Next question');
    assert.equal(h.state.quizQuestionIndex, 1);
    const restarted = await h.run('Restart quiz');
    assert.equal(restarted.result.executed, true);
    assert.equal(h.state.quizRestartCount, 1);
    assert.equal(h.state.quizQuestionIndex, 0);
    await h.run('Finish quiz');

    // Reset settings confirmation gate
    const reqResetSettings = await h.run('Reset settings to defaults');
    assert.equal(reqResetSettings.result.executed, false);
    assert.equal(h.state.resetSettingsCount, 0);
    assert.equal(h.state.pendingConfirmation?.kind, 'reset_settings');
    await h.run('Confirm');
    assert.equal(h.state.resetSettingsCount, 1);

    // Delete saved concept confirmation gate
    const reqDeleteConcept = await h.run('Delete saved concept');
    assert.equal(reqDeleteConcept.result.executed, false);
    assert.equal(h.state.removedConceptIds.length, 0);
    assert.equal(h.state.pendingConfirmation?.kind, 'delete_saved_concept');
    await h.run('Confirm');
    assert.deepEqual(h.state.removedConceptIds, ['sc1']);

    // Reset all app data confirmation gate
    const reqResetAll = await h.run('Reset all data');
    assert.equal(reqResetAll.result.executed, false);
    assert.equal(h.state.pendingConfirmation?.kind, 'reset_all_data');
    await h.run('Confirm');
    assert.equal(h.state.resetSettingsCount, 2);
    assert.equal(h.state.resetProgressCount, 1);
    assert.equal(h.state.clearHistoryCount, 1);
  });

  it('22. exposes discoverable VoiceActionRegistry with context-aware page suggestions', () => {
    assert.ok(VOICE_ACTION_REGISTRY.length >= 30);
    assert.equal(findVoiceActionById('nav.settings')?.name, 'Open Settings');
    assert.equal(findVoiceActionById('settings.reset_all')?.requiresConfirmation, true);

    const h = createHarness({ initialPage: 'home' });
    const homeActions = getAvailableVoiceActions(h.getContext());
    assert.ok(homeActions.some((a) => a.id === 'nav.settings'));
    assert.ok(!homeActions.some((a) => a.id === 'explore.quiz_controls'));

    const homeSuggestions = getSuggestedCommandsForPage(h.getContext());
    assert.equal(homeSuggestions.length, 6);

    // Quiz open overrides suggestions with quiz commands
    h.state.page = 'explore';
    h.state.isQuizOpen = true;
    const quizSuggestions = getSuggestedCommandsForPage(h.getContext());
    assert.ok(quizSuggestions.includes('Option A'));
    assert.ok(quizSuggestions.includes('Restart quiz'));

    // Pending confirmation overrides suggestions with Confirm / Cancel
    h.state.pendingConfirmation = {
      id: 'confirm-test-1',
      kind: 'clear_history',
      prompt: 'Clear history?',
      createdAt: Date.now(),
    };
    assert.deepEqual(getSuggestedCommandsForPage(h.getContext()), ['Confirm', 'Cancel']);
  });

  it('23. normalizes BCP-47 underscores (ta_IN -> ta-IN) and never mislabels English as Tamil', () => {
    const fakeVoice = (name: string, lang: string, uri: string): SpeechSynthesisVoice =>
      ({
        name,
        lang,
        voiceURI: uri,
        default: false,
        localService: true,
      }) as SpeechSynthesisVoice;

    const underscoreVoices = [
      fakeVoice('English US', 'en_US', 'en-us-1'),
      fakeVoice('Tamil India', 'ta_IN', 'ta-in-1'),
    ];
    const tamilMatch = selectBestVoiceForLanguage(underscoreVoices, 'ta-IN');
    assert.equal(tamilMatch.exactOrPrefixMatch, true);
    assert.equal(tamilMatch.voice?.voiceURI, 'ta-in-1');

    const englishOnlyVoices = [fakeVoice('English US', 'en-US', 'en-us-1')];
    const missingTamil = selectBestVoiceForLanguage(englishOnlyVoices, 'ta-IN');
    assert.equal(missingTamil.exactOrPrefixMatch, false);
    assert.equal(missingTamil.voice, null);
  });

  it('24. recovers safely from corrupted or tampered localStorage payloads without throwing', () => {
    const store = new Map<string, string>();
    const originalWindow = (globalThis as Record<string, unknown>).window;
    (globalThis as Record<string, unknown>).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    };

    try {
      // Tampered settings with invalid enums and out-of-range numbers
      store.set(
        'speak2learn_v2_settings',
        JSON.stringify({
          theme: 'neon-invalid',
          explanationLanguage: 'xx-XX',
          speechRate: 99,
          dailyGoalMinutes: -50,
          highContrast: 'yes',
          personality: 'evil-bot',
        })
      );
      const settings = loadSettings();
      assert.equal(settings.theme, DEFAULT_SETTINGS.theme);
      assert.equal(settings.explanationLanguage, DEFAULT_SETTINGS.explanationLanguage);
      assert.equal(settings.speechRate, DEFAULT_SETTINGS.speechRate);
      assert.equal(settings.dailyGoalMinutes, DEFAULT_SETTINGS.dailyGoalMinutes);
      assert.equal(settings.highContrast, DEFAULT_SETTINGS.highContrast);
      assert.equal(settings.personality, DEFAULT_SETTINGS.personality);

      // Malformed JSON for conversations and learning progress
      store.set('speak2learn_v2_conversations', '{broken-json');
      store.set('speak2learn_v2_learning', JSON.stringify({ totalStudyMinutes: -10, goals: 'not-array' }));

      const conversations = loadConversations();
      assert.deepEqual(conversations, []);

      const progress = loadLearningProgress();
      assert.equal(progress.totalStudyMinutes, 0);
      assert.deepEqual(progress.goals, []);
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = originalWindow;
      }
    }
  });

  it('25. v2.3 routes Tamil & Tanglish topic questions (Gravity தமிழில் விளக்கவும், Physics பற்றி சொல்லு, நல்லா இருக்கியா?) directly to AI Tutor', async () => {
    const h = createHarness({ initialPage: 'home' });

    const r1 = await h.run('Gravity தமிழில் விளக்கவும்.');
    assert.equal(r1.result.executed, true);
    assert.equal(r1.command.intents[0]?.category, 'learning');
    assert.equal(h.state.page, 'tutor');
    assert.equal(h.state.tutorCalls.at(-1)?.explanationLanguageOverride, 'ta-IN');
    assert.equal(h.state.settings.interfaceLanguage, 'en-US');

    h.state.page = 'home';
    const r2 = await h.run('Physics பற்றி சொல்லு.');
    assert.equal(r2.result.executed, true);
    assert.equal(r2.command.intents[0]?.category, 'learning');
    assert.equal(h.state.page, 'tutor');
    assert.equal(h.state.tutorCalls.at(-1)?.explanationLanguageOverride, 'ta-IN');

    h.state.page = 'home';
    const r3 = await h.run('நல்லா இருக்கியா?');
    assert.equal(r3.result.executed, true);
    assert.equal(r3.command.intents[0]?.category, 'learning');
    assert.equal(h.state.page, 'tutor');
    assert.equal(h.state.tutorCalls.at(-1)?.explanationLanguageOverride, 'ta-IN');
  });

  it('26. v2.3 keeps Tell me about Physics (Tutor) distinct from Open Physics (Explore) and keeps follow-ups in place', async () => {
    const h = createHarness({ initialPage: 'home' });

    const askPhysics = await h.run('Tell me about Physics.');
    assert.equal(askPhysics.command.intents[0]?.category, 'learning');
    assert.equal(h.state.page, 'tutor');

    const openPhysics = await h.run('Open Physics.');
    assert.equal(openPhysics.command.intents[0]?.category, 'explore');
    assert.equal(h.state.page, 'explore');
    assert.equal(h.state.exploreSubject, 'physics');

    h.state.page = 'blint';
    const followUp = await h.run('Make it simpler.');
    assert.equal(followUp.command.intents[0]?.category, 'learning');
    assert.equal(h.state.page, 'blint');
    assert.equal(h.state.tutorCalls.at(-1)?.modeContext, 'blint');
  });

  it('27. v2.3 strictly separates all 5 language voice commands and clarifies ambiguous language requests', async () => {
    const h = createHarness({ initialPage: 'home' });

    // Interface language ONLY
    await h.run('Change interface language to Tamil.');
    assert.equal(h.state.settings.interfaceLanguage, 'ta-IN');
    assert.equal(h.state.settings.explanationLanguage, 'en-US');
    assert.equal(h.state.settings.recognitionLanguage, 'en-US');
    assert.equal(h.state.settings.tutorVoiceLanguage, 'en-US');
    assert.equal(h.state.settings.learningLanguage, null);

    // Speech recognition language ONLY
    await h.run('Recognize Tamil speech.');
    assert.equal(h.state.settings.recognitionLanguage, 'ta-IN');
    assert.equal(h.state.settings.explanationLanguage, 'en-US');
    assert.equal(h.state.settings.tutorVoiceLanguage, 'en-US');

    // Tutor voice language ONLY
    await h.run('Speak using a Tamil voice.');
    assert.equal(h.state.settings.tutorVoiceLanguage, 'ta-IN');
    assert.equal(h.state.settings.explanationLanguage, 'en-US');

    // Ambiguous request asks clarification without mutating explanationLanguage
    const ambiguous = await h.run('Change the language to Spanish.');
    assert.equal(ambiguous.command.intents[0]?.category, 'clarification');
    assert.equal(h.state.settings.explanationLanguage, 'en-US');
    assert.equal(h.state.settings.interfaceLanguage, 'ta-IN');
  });

  it('28. v2.4 executes Tanglish & Tamil navigation, quiz, and tutor follow-up voice commands', async () => {
    const h = createHarness({ initialPage: 'home' });

    const rSettings = await h.run('Settings open pannu');
    assert.equal(rSettings.result.executed, true);
    assert.equal(h.state.page, 'settings');

    const rHistory = await h.run('History open pannu');
    assert.equal(rHistory.result.executed, true);
    assert.equal(h.state.page, 'history');

    const rQuiz = await h.run('Quiz start pannu');
    assert.equal(rQuiz.result.executed, true);
    assert.equal(h.state.isQuizOpen, true);

    const rPhysics = await h.run('Physics explain pannu');
    assert.equal(rPhysics.result.executed, true);
    assert.equal(h.state.page, 'tutor');
    assert.equal(h.state.tutorCalls.at(-1)?.message.toLowerCase().includes('physics'), true);

    const rSimpler = await h.run('Innum simple ah sollu');
    assert.equal(rSimpler.result.executed, true);
    assert.equal(rSimpler.command.intents[0]?.category, 'learning');

    const rExampleTanglish = await h.run('Example kudu');
    assert.equal(rExampleTanglish.result.executed, true);
    assert.equal(rExampleTanglish.command.intents[0]?.category, 'learning');

    const rExampleTamil = await h.run('ஒரு உதாரணம் கொடு');
    assert.equal(rExampleTamil.result.executed, true);
    assert.equal(rExampleTamil.command.intents[0]?.category, 'learning');
  });

  it('29. v2.4 executes Tamil & Tanglish language-switch commands without cross-corrupting interfaceLanguage', async () => {
    const h = createHarness({ initialPage: 'tutor' });

    const rSpeakTamil = await h.run('தமிழில் பேசு');
    assert.equal(rSpeakTamil.result.executed, true);
    assert.equal(h.state.settings.tutorVoiceLanguage, 'ta-IN');
    assert.equal(h.state.settings.interfaceLanguage, 'en-US');

    const rExplainTamil = await h.run('Tamil la explain pannu');
    assert.equal(rExplainTamil.result.executed, true);
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');
    assert.equal(h.state.settings.interfaceLanguage, 'en-US');

    const rEnglishSollu = await h.run('English la sollu');
    assert.equal(rEnglishSollu.result.executed, true);
    assert.equal(h.state.settings.explanationLanguage, 'en-US');
    assert.equal(h.state.settings.interfaceLanguage, 'en-US');
  });

  it('30. v2.4 executes Tamil/Tanglish/English playback, repeat, replay, speed, and volume commands', async () => {
    const h = createHarness({ initialPage: 'tutor' });
    h.state.settings.speechRate = 1.0;
    h.state.settings.speechVolume = 0.8;

    const rStop = await h.run('Stop speaking');
    assert.equal(rStop.result.executed, true);
    assert.equal(h.state.stopSpeakingCount, 1);

    const rStopTamil = await h.run('நிறுத்து');
    assert.equal(rStopTamil.result.executed, true);
    assert.equal(h.state.stopSpeakingCount, 2);

    const rRepeat = await h.run('Repeat');
    assert.equal(rRepeat.result.executed, true);
    assert.equal(rRepeat.command.intents[0]?.category, 'audio');
    if (rRepeat.command.intents[0]?.category === 'audio') {
      assert.equal(rRepeat.command.intents[0].action.type, 'repeat');
    }

    const rReplay = await h.run('Replay');
    assert.equal(rReplay.result.executed, true);
    assert.equal(rReplay.command.intents[0]?.category, 'audio');
    if (rReplay.command.intents[0]?.category === 'audio') {
      assert.equal(rReplay.command.intents[0].action.type, 'repeat');
    }

    const rRepeatTamil = await h.run('மீண்டும் சொல்லு');
    assert.equal(rRepeatTamil.result.executed, true);
    assert.equal(rRepeatTamil.command.intents[0]?.category, 'audio');
    if (rRepeatTamil.command.intents[0]?.category === 'audio') {
      assert.equal(rRepeatTamil.command.intents[0].action.type, 'repeat');
    }

    const rSlow = await h.run('Voice slow pannu');
    assert.equal(rSlow.result.executed, true);
    assert.ok(h.state.settings.speechRate < 1.0);

    const rateAfterSlow = h.state.settings.speechRate;
    const rFast = await h.run('Voice speed increase pannu');
    assert.equal(rFast.result.executed, true);
    assert.ok(h.state.settings.speechRate > rateAfterSlow);

    const rVolUpTamil = await h.run('சத்தத்தை அதிகப்படுத்து');
    assert.equal(rVolUpTamil.result.executed, true);
    assert.equal(rVolUpTamil.command.intents[0]?.category, 'settings');
    if (rVolUpTamil.command.intents[0]?.category === 'settings') {
      assert.equal(rVolUpTamil.command.intents[0].action.type, 'speech_volume');
    }
    assert.ok(h.state.settings.speechVolume > 0.8);
  });

  it('31. Priority 4 — switches ALL application languages cleanly on natural English, Tamil, and Tanglish commands', async () => {
    const phrases = [
      'change all language to Tamil',
      'Change the whole application into Tamil',
      'Make everything Tamil',
      'Switch my language to Tamil',
      'தமிழில் மாற்று',
      'எல்லாத்தையும் தமிழில் மாற்று',
      'தமிழுக்கு மாத்து',
      'Language Tamil ah change pannu',
    ];

    for (const phrase of phrases) {
      const h = createHarness({ initialPage: 'home' });
      h.state.settings.preferredVoiceURI = 'old-english-voice';

      const res = await h.run(phrase);
      assert.equal(res.result.executed, true, `Expected "${phrase}" to execute immediately`);
      assert.equal(res.result.needsClarification, undefined, `Expected no clarification for "${phrase}"`);
      assert.equal(h.state.settings.interfaceLanguage, 'ta-IN', `interfaceLanguage failed for "${phrase}"`);
      assert.equal(h.state.settings.explanationLanguage, 'ta-IN', `explanationLanguage failed for "${phrase}"`);
      assert.equal(h.state.settings.tutorVoiceLanguage, 'ta-IN', `tutorVoiceLanguage failed for "${phrase}"`);
      assert.equal(h.state.settings.recognitionLanguage, 'ta-IN', `recognitionLanguage failed for "${phrase}"`);
      assert.equal(h.state.settings.preferredVoiceURI, '', `preferredVoiceURI should clear for "${phrase}"`);
      assert.equal(res.result.spokenLanguageCode, 'ta-IN');
      assert.match(res.result.spokenResponse ?? '', /தமிழில்/);
    }
  });

  it('32. Priority 2 — executes Read This Page, Pause Reading, Resume Reading, and Stop Reading in English & Tamil', async () => {
    const h = createHarness({ initialPage: 'explore' });
    let readPageCalls = 0;
    h.deps.readCurrentPage = () => {
      readPageCalls += 1;
      return { started: true, segmentCount: 4 };
    };

    const readPhrases = [
      'Read this page',
      'Read the important things here',
      'இந்தப் பக்கத்தைப் படி',
      'இந்த page படிச்சு சொல்லு',
      'இதுல முக்கியமானது சொல்லு',
    ];

    for (const phrase of readPhrases) {
      const res = await h.run(phrase);
      assert.equal(res.result.executed, true, `Expected "${phrase}" to execute`);
      assert.equal(res.command.intents[0]?.category, 'audio');
    }
    assert.equal(readPageCalls, readPhrases.length);

    const pauseRes = await h.run('Pause reading');
    assert.equal(pauseRes.result.executed, true);
    assert.equal(h.state.pauseCount, 1);

    const resumeRes = await h.run('Resume reading');
    assert.equal(resumeRes.result.executed, true);
    assert.equal(h.state.resumeCount, 1);

    const stopRes = await h.run('Stop reading');
    assert.equal(stopRes.result.executed, true);
    assert.equal(h.state.stopSpeakingCount, 1);

    const stopTamilRes = await h.run('படிப்பதை நிறுத்து');
    assert.equal(stopTamilRes.result.executed, true);
    assert.equal(h.state.stopSpeakingCount, 2);
  });

  it('33. Priority 3, 5 & 6 — understands natural navigation, progress, conversational questions, and Tamil/English follow-ups without generic clarification errors', async () => {
    const h = createHarness({ initialPage: 'home' });

    const navSettings1 = await h.run('Can you take me to settings?');
    assert.equal(navSettings1.result.executed, true);
    assert.equal(h.state.page, 'settings');

    await h.run('Go to Home');
    const navSettings2 = await h.run('I want to change my settings');
    assert.equal(navSettings2.result.executed, true);
    assert.equal(h.state.page, 'settings');

    await h.run('Go to Home');
    const navSettingsTamil = await h.run('அமைப்புகளை திற');
    assert.equal(navSettingsTamil.result.executed, true);
    assert.equal(h.state.page, 'settings');

    const progressEn = await h.run('What is my progress?');
    assert.equal(progressEn.result.executed, true);
    assert.equal(h.state.page, 'learning');

    const progressTa = await h.run('நான் எவ்வளவு கற்றிருக்கேன்?');
    assert.equal(progressTa.result.executed, true);
    assert.equal(progressTa.command.intents[0]?.category, 'progress');

    const greet = await h.run('Hi');
    assert.equal(greet.result.executed, true);
    assert.equal(greet.command.intents[0]?.category, 'learning');

    const simpleFollowUpEn = await h.run('Can you explain this more simply?');
    assert.equal(simpleFollowUpEn.result.executed, true);
    assert.equal(simpleFollowUpEn.command.intents[0]?.category, 'learning');

    const simpleFollowUpTa = await h.run('நான் புரிஞ்சுக்கல, இன்னும் easy-ஆ சொல்லு');
    assert.equal(simpleFollowUpTa.result.executed, true);
    assert.equal(simpleFollowUpTa.command.intents[0]?.category, 'learning');
    assert.equal(h.state.settings.explanationLanguage, 'ta-IN');
  });

  it('34. Priority 1 & 7 — uses "Blind Mode" in all spoken/status feedback and handles "Open Blind Mood" STT variation', async () => {
    const h = createHarness({ initialPage: 'home' });

    const enter = await h.run('Open Blind Mood');
    assert.equal(enter.result.executed, true);
    assert.equal(h.state.page, 'blint');
    assert.match(enter.result.spokenResponse ?? '', /Blind Mode/i);
    assert.doesNotMatch(enter.result.spokenResponse ?? '', /Blint/i);
    assert.doesNotMatch(enter.result.statusLabel, /Blint/i);

    const exit = await h.run('Exit Blind Mode');
    assert.equal(exit.result.executed, true);
    assert.match(exit.result.spokenResponse ?? '', /Blind Mode/i);
    assert.doesNotMatch(exit.result.spokenResponse ?? '', /Blint/i);
  });

  it('35. Priority 3 — invokes optional AI intent fallback on low-confidence unresolved utterances and degrades safely when unavailable', async () => {
    const h = createHarness({ initialPage: 'home' });
    let aiCalls = 0;
    h.deps.resolveIntentWithAi = async () => {
      aiCalls += 1;
      return {
        category: 'navigation',
        priority: 4,
        confidence: 0.9,
        action: { type: 'navigate', page: 'settings' },
      };
    };

    // Short ambiguous stub ("open") triggers AI fallback and resolves cleanly
    const resolved = await h.run('open');
    assert.equal(aiCalls, 1);
    assert.equal(resolved.result.executed, true);
    assert.equal(h.state.page, 'settings');

    // When AI fallback fails/throws, degrades cleanly without crashing
    h.deps.resolveIntentWithAi = async () => {
      throw new Error('Network offline');
    };
    const degraded = await h.run('change');
    assert.equal(degraded.result.executed, false);
    assert.equal(degraded.result.needsClarification, true);
  });
});



