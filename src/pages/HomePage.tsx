import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  AudioWaveform,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  History,
  Languages,
  MessageSquare,
  Mic,
  Plus,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useGlobalVoice } from '../context/VoiceAssistantContext';
import { EXPLORE_TOPICS } from '../data/exploreData';
import { getLanguageOption, getSubjectLabel } from '../data/languages';
import { useI18n } from '../i18n/useI18n';
import { computeCurrentStreak } from '../store/storage';

const HERO_VOICE_EXAMPLES = [
  'Teach me Physics in Tamil',
  'Open Explore Learning',
  'Show my progress',
  'Enable dark mode',
] as const;

const GOAL_PRESETS = [
  { title: 'Learn for 15 minutes today', minutes: 15 },
  { title: 'Explore one new science or tech topic', minutes: 10 },
  { title: 'Practice speaking 3 phrases in a new language', minutes: 10 },
] as const;

export function HomePage() {
  const {
    navigate,
    settings,
    conversations,
    learningProgress,
    resumeConversation,
    launchTopicInMode,
    addGoal,
    toggleGoal,
    deleteGoal,
  } = useApp();

  const {
    isListening,
    isSpeaking,
    sttSupported,
    interimTranscript,
    lastActionLabel,
    startListening,
    stopListening,
    stopSpeaking,
    executeVoiceCommand,
    setPanelOpen,
  } = useGlobalVoice();

  const { t } = useI18n();
  const [quickPrompt, setQuickPrompt] = useState('');
  const [newGoalTitle, setNewGoalTitle] = useState('');

  const explainLang = getLanguageOption(settings.explanationLanguage);
  const learningLang = settings.learningLanguage
    ? getLanguageOption(settings.learningLanguage)
    : null;
  const streakDays = computeCurrentStreak(learningProgress.activeDates);
  const recentConversations = conversations.slice(0, 3);

  // Honest recommendations: match preferred subjects or explored topics if present, else beginner starters
  const hasPersonalHistory =
    settings.preferredSubjects.length > 0 || learningProgress.topicsExplored.length > 0;
  const recommendedTopics = hasPersonalHistory
    ? EXPLORE_TOPICS.filter(
        (topic) =>
          settings.preferredSubjects.includes(topic.subject) ||
          !learningProgress.topicsExplored.includes(topic.title)
      ).slice(0, 3)
    : EXPLORE_TOPICS.filter((topic) => topic.difficulty === 'beginner').slice(0, 3);

  const handleQuickAsk = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = quickPrompt.trim();
    if (!cleaned) {
      navigate('tutor');
      return;
    }
    setQuickPrompt('');
    launchTopicInMode(cleaned, 'tutor', 'any');
  };

  const handleHeroVoiceButton = () => {
    if (isListening) {
      stopListening();
      return;
    }
    if (isSpeaking) {
      stopSpeaking(true);
    }
    if (sttSupported && settings.voiceEnabled) {
      startListening({ openPanel: true });
    } else {
      setPanelOpen(true);
    }
  };

  const handleAddGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newGoalTitle.trim()) return;
    addGoal(newGoalTitle.trim());
    setNewGoalTitle('');
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Universal Voice-First Hero & Quick Entry */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-medium text-teal-800 dark:text-teal-400">
              {t('tutor.explainInLabel')}: {explainLang.name}
              {learningLang && learningLang.code !== explainLang.code
                ? ` · ${t('tutor.learningLabel')}: ${learningLang.name}`
                : ''}{' '}
              · {settings.difficulty}
            </p>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance] dark:text-white">
              {t('home.greeting')}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
              {t('home.subtitle')}
            </p>

            {/* Live voice feedback bar when active */}
            {(isListening || interimTranscript) && (
              <p
                aria-live="polite"
                className="rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200"
              >
                {interimTranscript
                  ? `${t('voice.listening')} “${interimTranscript}”`
                  : t('voice.listening')}
              </p>
            )}
          </div>

          {/* Prominent Hero Voice Control + Secondary Actions */}
          <div className="flex flex-col items-start gap-3 sm:items-end shrink-0">
            <button
              type="button"
              onClick={handleHeroVoiceButton}
              aria-pressed={isListening}
              className={`inline-flex min-h-[54px] cursor-pointer items-center gap-3 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors whitespace-nowrap ${
                isListening
                  ? 'bg-red-600 hover:bg-red-700'
                  : isSpeaking
                    ? 'bg-sky-700 hover:bg-sky-800'
                    : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-700 dark:hover:bg-teal-600'
              }`}
            >
              {isListening ? (
                <Square className="h-5 w-5 fill-current" aria-hidden="true" />
              ) : isSpeaking ? (
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Mic className="h-5 w-5" aria-hidden="true" />
              )}
              <span>
                {isListening
                  ? t('voice.stopListening')
                  : isSpeaking
                    ? t('voice.stopSpeaking')
                    : t('voice.tapToSpeak')}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate('tutor')}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <MessageSquare className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>{t('home.startTutor')}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('blint')}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <AudioWaveform className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>{t('home.enterBlint')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Clickable Voice Command Examples */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {t('home.voiceTipsTitle')}:
          </span>
          {HERO_VOICE_EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => void executeVoiceCommand(example)}
              className="min-h-[34px] cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 transition-colors"
            >
              “{example}”
            </button>
          ))}
          {lastActionLabel && lastActionLabel !== 'Tap and speak.' && lastActionLabel !== t('voice.ready') && (
            <span className="ml-auto text-xs text-teal-700 dark:text-teal-400">
              {lastActionLabel}
            </span>
          )}
        </div>

        {/* Ask Anything Quick Entry Bar */}
        <form onSubmit={handleQuickAsk} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="home-quick-ask" className="sr-only">
            {t('home.quickVoicePrompt')}
          </label>
          <input
            id="home-quick-ask"
            type="text"
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            placeholder={t('home.askAnythingPlaceholder')}
            className="min-h-[46px] flex-1 rounded-lg border border-slate-300 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-teal-700 focus:bg-white focus-visible:ring-2 focus-visible:ring-teal-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-white dark:placeholder:text-slate-400 dark:focus:border-teal-500 dark:focus-visible:ring-teal-400"
          />
          <button
            type="submit"
            className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
          >
            <span>{t('common.askTutor')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </section>

      {/* Honest Learning Statistics Row (Real Tracked Data Only) */}
      <section aria-label={t('nav.learning')}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('learning.sessions')}
            </p>
            <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {conversations.length}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('learning.topicsExplored')}
            </p>
            <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {learningProgress.topicsExplored.length}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('learning.studyTime')}
            </p>
            <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {learningProgress.totalStudyMinutes} min
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('learning.dayStreak')}
            </p>
            <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {streakDays}d
            </p>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section aria-labelledby="quick-actions-heading" className="space-y-4">
        <h2
          id="quick-actions-heading"
          className="font-display text-lg font-semibold text-slate-900 dark:text-white"
        >
          {t('home.quickActions')}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => navigate('tutor')}
            className="flex min-h-[76px] cursor-pointer items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-teal-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500 transition-colors"
          >
            <MessageSquare className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t('nav.tutor')}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {t('tutor.subtitle')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('blint')}
            className="flex min-h-[76px] cursor-pointer items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-teal-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500 transition-colors"
          >
            <AudioWaveform className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t('nav.blint')}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {t('blint.subtitle')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('explore')}
            className="flex min-h-[76px] cursor-pointer items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-teal-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500 transition-colors"
          >
            <Compass className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t('nav.explore')}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {t('explore.subtitle')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('languages')}
            className="flex min-h-[76px] cursor-pointer items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-teal-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500 transition-colors"
          >
            <Languages className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t('nav.languages')}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {t('languages.subtitle')}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Two-column body: Continue Learning + Daily Goals */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Continue Learning */}
        <section
          aria-labelledby="continue-learning-heading"
          className="space-y-4 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-4">
            <h2
              id="continue-learning-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              {t('home.recentSessions')}
            </h2>
            {conversations.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('history')}
                className="cursor-pointer text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                {t('home.viewAllHistory')}
              </button>
            )}
          </div>

          {recentConversations.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start gap-3.5">
                <History className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {t('home.noRecentSessions')}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      launchTopicInMode('What is gravity?', 'tutor', 'physics')
                    }
                    className="mt-1 inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 transition-colors"
                  >
                    <span>{t('common.startLearning')}: “What is gravity?”</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {recentConversations.map((conv) => {
                const lastMessage = conv.messages[conv.messages.length - 1];
                const langObj = getLanguageOption(conv.explanationLanguage);
                return (
                  <div
                    key={conv.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {conv.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {conv.modeContext === 'blint' ? t('nav.blint') : t('nav.tutor')} ·{' '}
                        {langObj.name} · {getSubjectLabel(conv.subject)} ·{' '}
                        {t('history.messagesCount', { count: conv.messages.length })}
                      </p>
                      {lastMessage && (
                        <p className="line-clamp-1 text-xs text-slate-600 dark:text-slate-300">
                          {lastMessage.content}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => resumeConversation(conv.id)}
                      className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-teal-500 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{t('common.resume')}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Daily Learning Goals */}
        <section
          aria-labelledby="daily-goals-heading"
          className="space-y-4 lg:col-span-5"
        >
          <h2
            id="daily-goals-heading"
            className="font-display text-lg font-semibold text-slate-900 dark:text-white"
          >
            {t('home.dailyGoals')}
          </h2>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <form onSubmit={handleAddGoal} className="flex gap-2">
              <label htmlFor="new-goal-input" className="sr-only">
                {t('home.addGoalPlaceholder')}
              </label>
              <input
                id="new-goal-input"
                type="text"
                value={newGoalTitle}
                onChange={(e) => setNewGoalTitle(e.target.value)}
                placeholder={t('home.addGoalPlaceholder')}
                maxLength={120}
                className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-600 focus:border-teal-700 focus:bg-white focus-visible:ring-2 focus-visible:ring-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 dark:focus-visible:ring-teal-400"
              />
              <button
                type="submit"
                disabled={!newGoalTitle.trim()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('common.add')}</span>
              </button>
            </form>

            {learningProgress.goals.length === 0 ? (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  No goals set yet. Add one above or pick a quick starter:
                </p>
                <div className="flex flex-col gap-1.5">
                  {GOAL_PRESETS.map((preset) => (
                    <button
                      key={preset.title}
                      type="button"
                      onClick={() => addGoal(preset.title, preset.minutes)}
                      className="flex min-h-[38px] cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 dark:border-slate-800 dark:text-slate-200 dark:hover:border-teal-500 transition-colors"
                    >
                      <span>{preset.title}</span>
                      <Plus className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ul className="space-y-2">
                {learningProgress.goals.map((goal) => (
                  <li
                    key={goal.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => toggleGoal(goal.id)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                    >
                      {goal.completed ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="h-4 w-4 shrink-0 text-slate-400"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`truncate text-xs font-medium ${
                          goal.completed
                            ? 'line-through text-slate-600 dark:text-slate-400'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {goal.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGoal(goal.id)}
                      aria-label={`Remove goal ${goal.title}`}
                      className="rounded p-1 text-slate-600 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Honest Learning Recommendations */}
      <section aria-labelledby="recommendations-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              id="recommendations-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              {t('home.quickTopics')}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t('home.voiceTipsBody')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('explore')}
            className="cursor-pointer text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
          >
            {t('nav.explore')}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {recommendedTopics.map((topic) => (
            <div
              key={topic.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-2">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {getSubjectLabel(topic.subject)} · {topic.difficulty} · ~{topic.estimatedMinutes}{' '}
                  min
                </p>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {topic.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {topic.summary}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    launchTopicInMode(topic.starterQuestion, 'tutor', topic.subject)
                  }
                  className="inline-flex min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600 transition-colors"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('common.askTutor')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    launchTopicInMode(topic.starterQuestion, 'blint', topic.subject)
                  }
                  className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
                >
                  {t('explore.blint')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
