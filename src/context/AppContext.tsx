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
import {
  DEFAULT_LEARNING_PROGRESS,
  DEFAULT_SETTINGS,
  getTodayDateKey,
  loadConversations,
  loadLearningProgress,
  loadSettings,
  saveConversations,
  saveLearningProgress,
  saveSettings,
} from '../store/storage';
import { EXPLORE_TOPICS, type ExploreTopic } from '../data/exploreData';
import { ApiClientError, apiClient } from '../services/apiClient';
import { translate } from '../i18n/translations';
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
  ToastItem,
  TutorMode,
  TutorModeContext,
} from '../types/tutor';

const VALID_PAGES: readonly PageId[] = [
  'home',
  'tutor',
  'blint',
  'explore',
  'languages',
  'learning',
  'history',
  'settings',
];

function parsePageFromHash(): PageId {
  if (typeof window === 'undefined') return 'home';
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if ((VALID_PAGES as readonly string[]).includes(raw)) {
    return raw as PageId;
  }
  return 'home';
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatClockTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function deriveTitleFromMessage(message: string): string {
  const cleaned = message.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 46) return cleaned;
  return `${cleaned.slice(0, 44).trimEnd()}…`;
}

export interface SendMessageOptions {
  message: string;
  source: 'voice' | 'text';
  modeContext: TutorModeContext;
  subjectOverride?: SubjectId;
  sessionFocus?: string;
  explanationLanguageOverride?: string;
  preferredModeOverride?: 'live' | 'demo';
}

export interface TutorErrorMeta {
  canRetry: boolean;
  suggestDemoMode: boolean;
}

export interface AppContextValue {
  currentPage: PageId;
  navigate: (page: PageId) => void;
  goBack: () => boolean;
  goForward: () => boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  settingsSection: SettingsSectionId;
  setSettingsSection: (section: SettingsSectionId) => void;
  serverMode: TutorMode;
  serverModel: string;
  serverTtsConfigured: boolean;
  serverTtsProvider: string;
  conversations: ConversationRecord[];
  activeConversationId: string | null;
  activeConversation: ConversationRecord | null;
  activeSubject: SubjectId;
  setActiveSubject: (subject: SubjectId) => void;
  isSending: boolean;
  tutorError: string | null;
  tutorErrorMeta: TutorErrorMeta | null;
  clearTutorError: () => void;
  retryLastTutorMessage: () => Promise<ChatMessage | null>;
  switchToLocalDemoAndRetry: () => Promise<ChatMessage | null>;
  pendingAutoPrompt: {
    prompt: string;
    modeContext: TutorModeContext;
    subject?: SubjectId;
  } | null;
  consumePendingAutoPrompt: () => void;
  startNewConversation: (modeContext?: TutorModeContext, subject?: SubjectId) => void;
  resumeConversation: (conversationId: string) => void;
  launchTopicInMode: (
    prompt: string,
    modeContext: TutorModeContext,
    subject?: SubjectId
  ) => void;
  sendTutorMessage: (options: SendMessageOptions) => Promise<ChatMessage | null>;
  renameConversation: (conversationId: string, newTitle: string) => void;
  toggleBookmarkConversation: (conversationId: string) => void;
  deleteConversation: (conversationId: string) => void;
  clearAllConversations: () => void;
  historySearchQuery: string;
  setHistorySearchQuery: (query: string) => void;
  // Shared Explore & Quiz state (voice + UI synchronized)
  exploreQuery: string;
  setExploreQuery: (query: string) => void;
  exploreSubject: SubjectId | 'all';
  setExploreSubject: (subject: SubjectId | 'all') => void;
  exploreDifficulty: DifficultyLevel | 'all';
  setExploreDifficulty: (difficulty: DifficultyLevel | 'all') => void;
  activeQuizTopic: ExploreTopic | null;
  quizIndex: number;
  quizSelectedOption: number | null;
  quizCorrectCount: number;
  quizFinished: boolean;
  openExploreQuiz: (topic: ExploreTopic) => void;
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
  restartExploreQuiz: () => {
    restarted: boolean;
    firstQuestion?: string;
  };
  closeExploreQuiz: () => void;
  // Shared Language Learning state
  languageTab: LanguagePracticeTab;
  setLanguageTab: (tab: LanguagePracticeTab) => void;
  activePhraseIndex: number;
  setActivePhraseIndex: (index: number) => void;
  // Shared Blint Mode state
  blintTranscriptOpen: boolean;
  setBlintTranscriptOpen: (open: boolean) => void;
  blintControlsOpen: boolean;
  setBlintControlsOpen: (open: boolean) => void;
  blintSessionFocus: string;
  setBlintSessionFocus: (focus: string) => void;
  // Learning Progress
  learningProgress: LearningProgressData;
  addGoal: (title: string, targetMinutes?: number) => void;
  toggleGoal: (goalId: string) => void;
  deleteGoal: (goalId: string) => void;
  saveConcept: (concept: Omit<SavedConcept, 'id' | 'savedAt'>) => void;
  removeConcept: (conceptId: string) => void;
  recordQuizResult: (
    subject: SubjectId,
    topicTitle: string,
    correctCount: number,
    totalQuestions?: number
  ) => void;
  recordPhrasePracticed: (languageCode: string) => void;
  resetLearningProgress: () => void;
  toasts: ToastItem[];
  showToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const initialPage = useMemo(() => parsePageFromHash(), []);
  const [currentPage, setCurrentPage] = useState<PageId>(initialPage);
  const [navStack, setNavStack] = useState<PageId[]>([initialPage]);
  const [navIndex, setNavIndex] = useState<number>(0);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [settingsSection, setSettingsSection] = useState<SettingsSectionId>('general');
  const [conversations, setConversations] = useState<ConversationRecord[]>(() =>
    loadConversations()
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeSubject, setActiveSubject] = useState<SubjectId>('any');
  const [historySearchQuery, setHistorySearchQuery] = useState<string>('');
  const [exploreQuery, setExploreQuery] = useState<string>('');
  const [exploreSubject, setExploreSubject] = useState<SubjectId | 'all'>('all');
  const [exploreDifficulty, setExploreDifficulty] = useState<DifficultyLevel | 'all'>('all');
  const [activeQuizTopic, setActiveQuizTopic] = useState<ExploreTopic | null>(null);
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [quizSelectedOption, setQuizSelectedOption] = useState<number | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState<number>(0);
  const [quizFinished, setQuizFinished] = useState<boolean>(false);
  const [languageTab, setLanguageTab] = useState<LanguagePracticeTab>('vocabulary');
  const [activePhraseIndex, setActivePhraseIndex] = useState<number>(0);
  const [blintTranscriptOpen, setBlintTranscriptOpen] = useState<boolean>(false);
  const [blintControlsOpen, setBlintControlsOpen] = useState<boolean>(false);
  const [blintSessionFocus, setBlintSessionFocus] = useState<string>('');
  const [learningProgress, setLearningProgress] = useState<LearningProgressData>(() =>
    loadLearningProgress()
  );
  const [serverMode, setServerMode] = useState<TutorMode>('demo');
  const [serverModel, setServerModel] = useState<string>('local-demo-engine');
  const [serverTtsConfigured, setServerTtsConfigured] = useState<boolean>(false);
  const [serverTtsProvider, setServerTtsProvider] = useState<string>('none');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [tutorErrorMeta, setTutorErrorMeta] = useState<TutorErrorMeta | null>(null);
  const lastFailedRequestRef = useRef<SendMessageOptions | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pendingAutoPrompt, setPendingAutoPrompt] = useState<{
    prompt: string;
    modeContext: TutorModeContext;
    subject?: SubjectId;
  } | null>(null);

  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;
  const activeConvIdRef = useRef(activeConversationId);
  activeConvIdRef.current = activeConversationId;
  const navStackRef = useRef(navStack);
  navStackRef.current = navStack;
  const navIndexRef = useRef(navIndex);
  navIndexRef.current = navIndex;
  const activeQuizRef = useRef({
    topic: activeQuizTopic,
    index: quizIndex,
    selected: quizSelectedOption,
    correct: quizCorrectCount,
    finished: quizFinished,
  });
  activeQuizRef.current = {
    topic: activeQuizTopic,
    index: quizIndex,
    selected: quizSelectedOption,
    correct: quizCorrectCount,
    finished: quizFinished,
  };
  const abortControllerRef = useRef<AbortController | null>(null);
  const isSendingRef = useRef<boolean>(false);
  const lastSubmittedPromptRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });

  const showToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const applyHashAndScroll = useCallback((page: PageId) => {
    setCurrentPage(page);
    if (typeof window !== 'undefined') {
      const targetHash = `#${page}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  // Deterministic route history navigation (avoids duplicate consecutive stack loops)
  const navigate = useCallback(
    (page: PageId) => {
      const currentStack = navStackRef.current;
      const idx = navIndexRef.current;
      if (currentStack[idx] !== page) {
        const truncated = currentStack.slice(0, idx + 1);
        const nextStack = [...truncated, page].slice(-30);
        const nextIndex = nextStack.length - 1;
        navStackRef.current = nextStack;
        navIndexRef.current = nextIndex;
        setNavStack(nextStack);
        setNavIndex(nextIndex);
      }
      applyHashAndScroll(page);
    },
    [applyHashAndScroll]
  );

  const goBack = useCallback((): boolean => {
    const idx = navIndexRef.current;
    if (idx <= 0) return false;
    const nextIdx = idx - 1;
    const targetPage = navStackRef.current[nextIdx];
    if (!targetPage) return false;
    navIndexRef.current = nextIdx;
    setNavIndex(nextIdx);
    applyHashAndScroll(targetPage);
    return true;
  }, [applyHashAndScroll]);

  const goForward = useCallback((): boolean => {
    const idx = navIndexRef.current;
    if (idx >= navStackRef.current.length - 1) return false;
    const nextIdx = idx + 1;
    const targetPage = navStackRef.current[nextIdx];
    if (!targetPage) return false;
    navIndexRef.current = nextIdx;
    setNavIndex(nextIdx);
    applyHashAndScroll(targetPage);
    return true;
  }, [applyHashAndScroll]);

  useEffect(() => {
    const handleHashChange = () => {
      const target = parsePageFromHash();
      setCurrentPage(target);
      const stack = navStackRef.current;
      const idx = navIndexRef.current;
      if (stack[idx] !== target) {
        const nextStack = [...stack.slice(0, idx + 1), target].slice(-30);
        const nextIdx = nextStack.length - 1;
        navStackRef.current = nextStack;
        navIndexRef.current = nextIdx;
        setNavStack(nextStack);
        setNavIndex(nextIdx);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Apply theme & accessibility DOM classes cleanly
  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const useDark =
        settings.theme === 'dark' || (settings.theme === 'system' && mediaQuery.matches);
      root.classList.toggle('dark', useDark);
    };

    applyTheme();
    mediaQuery.addEventListener?.('change', applyTheme);

    root.classList.toggle('text-scale-lg', settings.textScale === 'large');
    root.classList.toggle('text-scale-xl', settings.textScale === 'xlarge');
    root.classList.toggle('high-contrast', settings.highContrast);
    root.classList.toggle('reduce-motion', settings.reducedMotion);
    root.classList.toggle('enhanced-focus', settings.enhancedFocus);
    root.lang = settings.interfaceLanguage.split('-')[0] || 'en';
    root.dir = settings.interfaceLanguage.startsWith('ar') ? 'rtl' : 'ltr';

    return () => {
      mediaQuery.removeEventListener?.('change', applyTheme);
    };
  }, [
    settings.enhancedFocus,
    settings.highContrast,
    settings.interfaceLanguage,
    settings.reducedMotion,
    settings.textScale,
    settings.theme,
  ]);

  // Persist settings, conversations, and learning progress safely
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveLearningProgress(learningProgress);
  }, [learningProgress]);

  // Fetch backend AI status safely through centralized apiClient
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    apiClient
      .getStatus({
        interfaceLanguage: settings.interfaceLanguage,
        signal: controller.signal,
      })
      .then((data) => {
        if (active && data) {
          setServerMode(data.mode === 'live' ? 'live' : 'demo');
          setServerModel(data.model || 'local-demo-engine');
          setServerTtsConfigured(Boolean(data.tts?.serverConfigured));
          setServerTtsProvider(data.tts?.provider ?? 'none');
        }
      })
      .catch(() => {
        // Keep demo mode default safely without surfacing boot errors
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  // Track real active study minutes on learning pages when tab is visible
  useEffect(() => {
    const learningPages: PageId[] = ['tutor', 'blint', 'explore', 'languages'];
    if (!learningPages.includes(currentPage)) return;

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        const today = getTodayDateKey();
        setLearningProgress((prev) => ({
          ...prev,
          totalStudyMinutes: prev.totalStudyMinutes + 1,
          activeDates: prev.activeDates.includes(today)
            ? prev.activeDates
            : [...prev.activeDates, today],
        }));
      }
    }, 60_000);

    return () => window.clearInterval(interval);
  }, [currentPage]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS });
    showToast('Settings restored to defaults.', 'info');
  }, [showToast]);

  const startNewConversation = useCallback(
    (_modeContext?: TutorModeContext, subject?: SubjectId) => {
      abortControllerRef.current?.abort();
      setActiveConversationId(null);
      setTutorError(null);
      isSendingRef.current = false;
      setIsSending(false);
      if (subject) {
        setActiveSubject(subject);
      }
    },
    []
  );

  const resumeConversation = useCallback(
    (conversationId: string) => {
      const target = conversationsRef.current.find((c) => c.id === conversationId);
      if (!target) return;
      setActiveConversationId(target.id);
      setActiveSubject(target.subject);
      setTutorError(null);
      if (target.modeContext === 'blint') {
        navigate('blint');
      } else {
        navigate('tutor');
      }
    },
    [navigate]
  );

  const launchTopicInMode = useCallback(
    (prompt: string, modeContext: TutorModeContext, subject: SubjectId = 'any') => {
      abortControllerRef.current?.abort();
      setActiveConversationId(null);
      setActiveSubject(subject);
      setTutorError(null);
      setPendingAutoPrompt({ prompt, modeContext, subject });
      navigate(modeContext === 'blint' ? 'blint' : 'tutor');
    },
    [navigate]
  );

  const consumePendingAutoPrompt = useCallback(() => {
    setPendingAutoPrompt(null);
  }, []);

  const sendTutorMessage = useCallback(
    async ({
      message,
      source,
      modeContext,
      subjectOverride,
      sessionFocus,
      explanationLanguageOverride,
      preferredModeOverride,
    }: SendMessageOptions): Promise<ChatMessage | null> => {
      const trimmed = message.trim();
      if (!trimmed || isSendingRef.current || isSending) return null;

      // Debounce accidental rapid double-submits of the exact same prompt (e.g., double-click or echo)
      const dedupeKey = `${modeContext}|${trimmed.toLowerCase()}`;
      const nowMs = Date.now();
      if (
        !preferredModeOverride &&
        lastSubmittedPromptRef.current.key === dedupeKey &&
        nowMs - lastSubmittedPromptRef.current.at < 1500
      ) {
        return null;
      }
      lastSubmittedPromptRef.current = { key: dedupeKey, at: nowMs };
      isSendingRef.current = true;

      setTutorError(null);
      setTutorErrorMeta(null);
      const effectiveSubject = subjectOverride ?? activeSubject;
      const effectiveExplainLang = explanationLanguageOverride ?? settings.explanationLanguage;
      const now = new Date();
      const nowIso = now.toISOString();

      let conversationId = activeConvIdRef.current;
      let existingConv = conversationId
        ? conversationsRef.current.find((c) => c.id === conversationId) ?? null
        : null;

      const createdNewConversation = !existingConv;
      if (existingConv && existingConv.modeContext !== modeContext) {
        existingConv = { ...existingConv, modeContext };
      }

      const userMessage: ChatMessage = {
        id: createId('user'),
        role: 'user',
        content: trimmed,
        timestamp: formatClockTime(now),
        languageCode: settings.recognitionLanguage,
        inputSource: source,
      };

      const priorHistory = existingConv
        ? existingConv.messages.slice(-16).map((m) => ({
            role: m.role,
            content: m.content,
          }))
        : [];

      if (!existingConv) {
        conversationId = createId('conv');
        const newConv: ConversationRecord = {
          id: conversationId,
          title: deriveTitleFromMessage(trimmed),
          modeContext,
          subject: effectiveSubject,
          explanationLanguage: effectiveExplainLang,
          learningLanguage: settings.learningLanguage,
          messages: [userMessage],
          createdAt: nowIso,
          updatedAt: nowIso,
          bookmarked: false,
          topics: [],
        };
        setActiveConversationId(conversationId);
        activeConvIdRef.current = conversationId;
        setConversations((prev) => [newConv, ...prev]);
      } else {
        const targetId = existingConv.id;
        setConversations((prev) =>
          prev
            .map((conv) =>
              conv.id === targetId
                ? {
                    ...conv,
                    modeContext,
                    messages: [...conv.messages, userMessage],
                    updatedAt: nowIso,
                    subject: effectiveSubject,
                  }
                : conv
            )
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        );
      }

      setIsSending(true);
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const personality =
        modeContext === 'blint' ? settings.blintPersonality : settings.personality;
      const teachingStyle =
        modeContext === 'blint' ? settings.blintTeachingStyle : settings.teachingStyle;
      const effectivePreferredMode: 'live' | 'demo' =
        preferredModeOverride ?? (settings.preferLocalDemoMode ? 'demo' : 'live');

      const rollbackOptimisticUserMessage = () => {
        const targetId = conversationId;
        if (!targetId) return;
        setConversations((prev) => {
          if (createdNewConversation) {
            return prev.filter((c) => c.id !== targetId);
          }
          return prev.map((conv) =>
            conv.id === targetId
              ? { ...conv, messages: conv.messages.filter((m) => m.id !== userMessage.id) }
              : conv
          );
        });
        if (createdNewConversation && activeConvIdRef.current === targetId) {
          setActiveConversationId(null);
          activeConvIdRef.current = null;
        }
      };

      try {
        const payload = await apiClient.sendTutorMessage(
          {
            message: trimmed,
            explanationLanguage: effectiveExplainLang,
            learningLanguage: settings.learningLanguage,
            subject: effectiveSubject,
            history: priorHistory,
            personality,
            teachingStyle,
            explanationLength: settings.explanationLength,
            difficulty: settings.difficulty,
            responseFormat: settings.responseFormat,
            modeContext,
            sessionFocus: sessionFocus ?? (blintSessionFocus.trim() || undefined),
            preferredMode: effectivePreferredMode,
          },
          {
            interfaceLanguage: settings.interfaceLanguage,
            signal: controller.signal,
            timeoutMs: 30_000,
          }
        );

        if (!payload || typeof payload.reply !== 'string' || !payload.reply.trim()) {
          throw new ApiClientError({
            message: translate(settings.interfaceLanguage, 'errors.emptyResponse'),
            kind: 'empty-response',
            canRetry: true,
          });
        }

        lastFailedRequestRef.current = null;
        const replyLang = payload.responseLanguage ?? settings.explanationLanguage;
        const replyMode: TutorMode = payload.mode === 'live' ? 'live' : 'demo';
        setServerMode(replyMode);
        if (payload.model) setServerModel(payload.model);

        if (replyLang !== settings.explanationLanguage) {
          setSettings((prev) => ({
            ...prev,
            explanationLanguage: replyLang,
          }));
        }

        const assistantMessage: ChatMessage = {
          id: createId('tutor'),
          role: 'assistant',
          content: payload.reply,
          timestamp: formatClockTime(new Date()),
          languageCode: replyLang,
          mode: replyMode,
          model: payload.model,
          detectedTopic: payload.detectedTopic ?? null,
          suggestedFollowUps: Array.isArray(payload.suggestedFollowUps)
            ? payload.suggestedFollowUps
            : [],
          notice: payload.notice,
        };

        const targetConvId = conversationId;
        const replyIso = new Date().toISOString();
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== targetConvId) return conv;
            const nextTopics =
              payload.detectedTopic && !conv.topics.includes(payload.detectedTopic)
                ? [...conv.topics, payload.detectedTopic]
                : conv.topics;
            return {
              ...conv,
              explanationLanguage: replyLang,
              messages: [...conv.messages, assistantMessage],
              updatedAt: replyIso,
              topics: nextTopics,
            };
          })
        );

        // Update genuine learning progress data
        const today = getTodayDateKey();
        setLearningProgress((prev) => {
          const nextTopics =
            payload.detectedTopic && !prev.topicsExplored.includes(payload.detectedTopic)
              ? [...prev.topicsExplored, payload.detectedTopic]
              : prev.topicsExplored;
          const nextLangs = prev.languagesUsed.includes(replyLang)
            ? prev.languagesUsed
            : [...prev.languagesUsed, replyLang];
          const nextActiveDates = prev.activeDates.includes(today)
            ? prev.activeDates
            : [...prev.activeDates, today];
          const nextSubjectCounts = { ...prev.subjectCounts };
          if (effectiveSubject !== 'any') {
            nextSubjectCounts[effectiveSubject] =
              (nextSubjectCounts[effectiveSubject] ?? 0) + 1;
          }
          return {
            ...prev,
            activeDates: nextActiveDates,
            topicsExplored: nextTopics,
            languagesUsed: nextLangs,
            subjectCounts: nextSubjectCounts,
            voiceTurnsCount:
              source === 'voice' ? prev.voiceTurnsCount + 1 : prev.voiceTurnsCount,
          };
        });

        return assistantMessage;
      } catch (error: unknown) {
        rollbackOptimisticUserMessage();

        if (error instanceof ApiClientError && error.kind === 'aborted') {
          return null;
        }
        if (error instanceof DOMException && error.name === 'AbortError') {
          return null;
        }

        lastFailedRequestRef.current = {
          message: trimmed,
          source,
          modeContext,
          subjectOverride,
          sessionFocus,
          explanationLanguageOverride,
        };

        if (error instanceof ApiClientError) {
          setTutorError(error.message);
          setTutorErrorMeta({
            canRetry: error.canRetry,
            suggestDemoMode: error.suggestDemoMode && !settings.preferLocalDemoMode,
          });
        } else {
          setTutorError(translate(settings.interfaceLanguage, 'errors.network'));
          setTutorErrorMeta({
            canRetry: true,
            suggestDemoMode: !settings.preferLocalDemoMode,
          });
        }
        return null;
      } finally {
        isSendingRef.current = false;
        setIsSending(false);
      }
    },
    [activeSubject, blintSessionFocus, isSending, settings]
  );

  const retryLastTutorMessage = useCallback(async (): Promise<ChatMessage | null> => {
    const failed = lastFailedRequestRef.current;
    if (!failed) return null;
    return sendTutorMessage(failed);
  }, [sendTutorMessage]);

  const switchToLocalDemoAndRetry = useCallback(async (): Promise<ChatMessage | null> => {
    setSettings((prev) => ({ ...prev, preferLocalDemoMode: true }));
    showToast(translate(settings.interfaceLanguage, 'errors.switchedToDemo'), 'info');
    const failed = lastFailedRequestRef.current;
    if (!failed) {
      setTutorError(null);
      setTutorErrorMeta(null);
      return null;
    }
    return sendTutorMessage({ ...failed, preferredModeOverride: 'demo' });
  }, [sendTutorMessage, settings.interfaceLanguage, showToast]);

  const renameConversation = useCallback(
    (conversationId: string, newTitle: string) => {
      const cleaned = newTitle.trim();
      if (!cleaned) return;
      setConversations((prev) =>
        prev.map((c) => (c.id === conversationId ? { ...c, title: cleaned } : c))
      );
      showToast('Conversation renamed.', 'success');
    },
    [showToast]
  );

  const toggleBookmarkConversation = useCallback((conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId ? { ...c, bookmarked: !c.bookmarked } : c
      )
    );
  }, []);

  const deleteConversation = useCallback(
    (conversationId: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (activeConvIdRef.current === conversationId) {
        setActiveConversationId(null);
      }
      showToast('Conversation removed.', 'info');
    },
    [showToast]
  );

  const clearAllConversations = useCallback(() => {
    setConversations([]);
    setActiveConversationId(null);
    showToast('All conversation history cleared.', 'info');
  }, [showToast]);

  const addGoal = useCallback(
    (title: string, targetMinutes?: number) => {
      const cleaned = title.trim();
      if (!cleaned) return;
      setLearningProgress((prev) => ({
        ...prev,
        goals: [
          {
            id: createId('goal'),
            title: cleaned,
            targetMinutes,
            completed: false,
            createdAt: new Date().toISOString(),
          },
          ...prev.goals,
        ],
      }));
      showToast('Learning goal added.', 'success');
    },
    [showToast]
  );

  const toggleGoal = useCallback((goalId: string) => {
    setLearningProgress((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, completed: !g.completed } : g
      ),
    }));
  }, []);

  const deleteGoal = useCallback((goalId: string) => {
    setLearningProgress((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
    }));
  }, []);

  const saveConcept = useCallback(
    (concept: Omit<SavedConcept, 'id' | 'savedAt'>) => {
      setLearningProgress((prev) => {
        const duplicate = prev.savedConcepts.some(
          (item) => item.title.toLowerCase() === concept.title.toLowerCase()
        );
        if (duplicate) return prev;
        return {
          ...prev,
          savedConcepts: [
            {
              ...concept,
              id: createId('concept'),
              savedAt: new Date().toISOString(),
            },
            ...prev.savedConcepts,
          ],
        };
      });
      showToast('Saved to My Learning.', 'success');
    },
    [showToast]
  );

  const removeConcept = useCallback(
    (conceptId: string) => {
      setLearningProgress((prev) => ({
        ...prev,
        savedConcepts: prev.savedConcepts.filter((c) => c.id !== conceptId),
      }));
      showToast('Removed from saved concepts.', 'info');
    },
    [showToast]
  );

  const recordQuizResult = useCallback(
    (
      subject: SubjectId,
      topicTitle: string,
      correctCount: number,
      totalQuestions?: number
    ) => {
      const today = getTodayDateKey();
      const safeQuestions =
        typeof totalQuestions === 'number' && Number.isFinite(totalQuestions) && totalQuestions > 0
          ? Math.floor(totalQuestions)
          : 0;
      setLearningProgress((prev) => {
        const nextTopics = prev.topicsExplored.includes(topicTitle)
          ? prev.topicsExplored
          : [...prev.topicsExplored, topicTitle];
        const nextSubjectCounts = { ...prev.subjectCounts };
        nextSubjectCounts[subject] = (nextSubjectCounts[subject] ?? 0) + 1;
        return {
          ...prev,
          activeDates: prev.activeDates.includes(today)
            ? prev.activeDates
            : [...prev.activeDates, today],
          topicsExplored: nextTopics,
          subjectCounts: nextSubjectCounts,
          quizzesCompleted: prev.quizzesCompleted + 1,
          quizCorrectTotal: prev.quizCorrectTotal + correctCount,
          quizQuestionsTotal: (prev.quizQuestionsTotal ?? 0) + safeQuestions,
        };
      });
    },
    []
  );

  const recordPhrasePracticed = useCallback((languageCode: string) => {
    const today = getTodayDateKey();
    setLearningProgress((prev) => ({
      ...prev,
      activeDates: prev.activeDates.includes(today)
        ? prev.activeDates
        : [...prev.activeDates, today],
      languagePhrasesPracticed: prev.languagePhrasesPracticed + 1,
      languagesUsed: prev.languagesUsed.includes(languageCode)
        ? prev.languagesUsed
        : [...prev.languagesUsed, languageCode],
    }));
  }, []);

  const resetLearningProgress = useCallback(() => {
    setLearningProgress({ ...DEFAULT_LEARNING_PROGRESS });
    showToast('Learning progress has been reset.', 'info');
  }, [showToast]);

  const openExploreQuiz = useCallback((topic: ExploreTopic) => {
    setActiveQuizTopic(topic);
    setQuizIndex(0);
    setQuizSelectedOption(null);
    setQuizCorrectCount(0);
    setQuizFinished(false);
  }, []);

  const openExploreQuizBySubject = useCallback(
    (subject?: SubjectId) => {
      const target = subject
        ? EXPLORE_TOPICS.find((t) => t.subject === subject) ?? EXPLORE_TOPICS[0]
        : EXPLORE_TOPICS.find((t) =>
            exploreSubject === 'all' ? true : t.subject === exploreSubject
          ) ?? EXPLORE_TOPICS[0];
      if (!target) return { opened: false };
      openExploreQuiz(target);
      return {
        opened: true,
        topicTitle: target.title,
        firstQuestion: target.quiz[0]?.question,
      };
    },
    [exploreSubject, openExploreQuiz]
  );

  const answerExploreQuiz = useCallback((optionIndex: number) => {
    const { topic, index, selected } = activeQuizRef.current;
    if (!topic || selected !== null) return { answered: false };
    const currentQ = topic.quiz[index];
    if (!currentQ || optionIndex < 0 || optionIndex >= currentQ.options.length) {
      return { answered: false };
    }
    setQuizSelectedOption(optionIndex);
    const isCorrect = optionIndex === currentQ.correctIndex;
    if (isCorrect) {
      setQuizCorrectCount((prev) => prev + 1);
    }
    return { answered: true, isCorrect, explanation: currentQ.explanation };
  }, []);

  const nextExploreQuizQuestion = useCallback(() => {
    const { topic, index, correct, finished } = activeQuizRef.current;
    if (!topic || finished) return { hasNext: false };
    if (index + 1 < topic.quiz.length) {
      const nextIdx = index + 1;
      setQuizIndex(nextIdx);
      setQuizSelectedOption(null);
      return {
        hasNext: true,
        nextQuestion: topic.quiz[nextIdx]?.question,
      };
    }
    setQuizFinished(true);
    recordQuizResult(topic.subject, topic.title, correct, topic.quiz.length);
    const score = `${correct} out of ${topic.quiz.length}`;
    showToast(`Quiz finished: ${correct}/${topic.quiz.length} correct.`, 'success');
    return { hasNext: false, finishedScore: score };
  }, [recordQuizResult, showToast]);

  const restartExploreQuiz = useCallback(() => {
    const { topic } = activeQuizRef.current;
    if (!topic) return { restarted: false };
    openExploreQuiz(topic);
    return {
      restarted: true,
      firstQuestion: topic.quiz[0]?.question,
    };
  }, [openExploreQuiz]);

  const closeExploreQuiz = useCallback(() => {
    setActiveQuizTopic(null);
    setQuizSelectedOption(null);
    setQuizFinished(false);
  }, []);

  const activeConversation = useMemo(
    () =>
      activeConversationId
        ? conversations.find((c) => c.id === activeConversationId) ?? null
        : null,
    [activeConversationId, conversations]
  );

  const value: AppContextValue = {
    currentPage,
    navigate,
    goBack,
    goForward,
    canGoBack: navIndex > 0,
    canGoForward: navIndex < navStack.length - 1,
    settings,
    updateSettings,
    resetSettings,
    settingsSection,
    setSettingsSection,
    serverMode,
    serverModel,
    serverTtsConfigured,
    serverTtsProvider,
    conversations,
    activeConversationId,
    activeConversation,
    activeSubject,
    setActiveSubject,
    isSending,
    tutorError,
    tutorErrorMeta,
    clearTutorError: () => {
      setTutorError(null);
      setTutorErrorMeta(null);
    },
    retryLastTutorMessage,
    switchToLocalDemoAndRetry,
    pendingAutoPrompt,
    consumePendingAutoPrompt,
    startNewConversation,
    resumeConversation,
    launchTopicInMode,
    sendTutorMessage,
    renameConversation,
    toggleBookmarkConversation,
    deleteConversation,
    clearAllConversations,
    historySearchQuery,
    setHistorySearchQuery,
    exploreQuery,
    setExploreQuery,
    exploreSubject,
    setExploreSubject,
    exploreDifficulty,
    setExploreDifficulty,
    activeQuizTopic,
    quizIndex,
    quizSelectedOption,
    quizCorrectCount,
    quizFinished,
    openExploreQuiz,
    openExploreQuizBySubject,
    answerExploreQuiz,
    nextExploreQuizQuestion,
    restartExploreQuiz,
    closeExploreQuiz,
    languageTab,
    setLanguageTab,
    activePhraseIndex,
    setActivePhraseIndex,
    blintTranscriptOpen,
    setBlintTranscriptOpen,
    blintControlsOpen,
    setBlintControlsOpen,
    blintSessionFocus,
    setBlintSessionFocus,
    learningProgress,
    addGoal,
    toggleGoal,
    deleteGoal,
    saveConcept,
    removeConcept,
    recordQuizResult,
    recordPhrasePracticed,
    resetLearningProgress,
    toasts,
    showToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
