import { useMemo, useRef, type FormEvent } from 'react';
import {
  ArrowRight,
  AudioWaveform,
  BookmarkPlus,
  CheckCircle2,
  HelpCircle,
  MessageSquare,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EXPLORE_TOPICS } from '../data/exploreData';
import { getSubjectLabel, SUBJECT_OPTIONS } from '../data/languages';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { useI18n } from '../i18n/useI18n';
import type { DifficultyLevel } from '../types/tutor';

export function ExplorePage() {
  const {
    launchTopicInMode,
    saveConcept,
    settings,
    exploreQuery: query,
    setExploreQuery: setQuery,
    exploreSubject: selectedSubject,
    setExploreSubject: setSelectedSubject,
    exploreDifficulty: selectedDifficulty,
    setExploreDifficulty: setSelectedDifficulty,
    activeQuizTopic,
    quizIndex,
    quizSelectedOption: selectedOption,
    quizCorrectCount: correctCount,
    quizFinished,
    openExploreQuiz: handleOpenQuiz,
    answerExploreQuiz: handleAnswerOption,
    nextExploreQuizQuestion: handleNextQuestion,
    closeExploreQuiz,
  } = useApp();

  const { t } = useI18n();
  const quizModalRef = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(Boolean(activeQuizTopic), quizModalRef, closeExploreQuiz);

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXPLORE_TOPICS.filter((topic) => {
      if (selectedSubject !== 'all' && topic.subject !== selectedSubject) {
        return false;
      }
      if (selectedDifficulty !== 'all' && topic.difficulty !== selectedDifficulty) {
        return false;
      }
      if (!q) return true;
      return (
        topic.title.toLowerCase().includes(q) ||
        topic.summary.toLowerCase().includes(q) ||
        getSubjectLabel(topic.subject).toLowerCase().includes(q)
      );
    });
  }, [query, selectedDifficulty, selectedSubject]);

  const handleExploreCustomTopic = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;
    launchTopicInMode(`Explain ${cleaned} clearly with a simple example.`, 'tutor', 'any');
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="space-y-2">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          {t('explore.title')}
        </h1>
        <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          {t('explore.subtitle')}
        </p>
      </header>

      {/* Search & Custom Topic Launcher */}
      <form
        onSubmit={handleExploreCustomTopic}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="explore-search" className="sr-only">
            {t('common.search')}
          </label>
          <input
            id="explore-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('explore.searchPlaceholder')}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-slate-50/70 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-600 focus:border-teal-700 focus:bg-white focus-visible:ring-2 focus-visible:ring-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 dark:focus-visible:ring-teal-400"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label={t('common.allLevels')}
            value={selectedDifficulty}
            onChange={(e) =>
              setSelectedDifficulty(e.target.value as DifficultyLevel | 'all')
            }
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="all">{t('common.allLevels')}</option>
            <option value="beginner">{t('common.beginner')}</option>
            <option value="intermediate">{t('common.intermediate')}</option>
            <option value="advanced">{t('common.advanced')}</option>
          </select>

          {query.trim() && (
            <button
              type="submit"
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <span>{t('common.askTutor')} “{query.trim().slice(0, 18)}”</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </form>

      {/* 12 Subject Filter Controls */}
      <div
        role="group"
        aria-label={t('common.allSubjects')}
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          aria-pressed={selectedSubject === 'all'}
          onClick={() => setSelectedSubject('all')}
          className={`min-h-[36px] cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            selectedSubject === 'all'
              ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-700 dark:bg-teal-700'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
          }`}
        >
          {t('common.allSubjects')}
        </button>
        {SUBJECT_OPTIONS.filter((s) => s.id !== 'any').map((subj) => {
          const active = selectedSubject === subj.id;
          return (
            <button
              key={subj.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedSubject(subj.id)}
              className={`min-h-[36px] cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-700 dark:bg-teal-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {subj.label}
            </button>
          );
        })}
      </div>

      {/* Topic Grid */}
      {filteredTopics.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {t('explore.noMatchTitle', { query })}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {t('explore.noMatchBody')}
          </p>
          <button
            type="button"
            onClick={() =>
              launchTopicInMode(
                query.trim() ? `Explain ${query.trim()} clearly.` : 'What should I learn next?',
                'tutor',
                'any'
              )
            }
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>{t('explore.learnWithTutor')}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredTopics.map((topic) => (
            <article
              key={topic.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span>
                    {getSubjectLabel(topic.subject)} · {topic.difficulty} · ~{topic.estimatedMinutes}{' '}
                    min
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      saveConcept({
                        title: topic.title,
                        summary: topic.summary,
                        subject: topic.subject,
                        languageCode: settings.explanationLanguage,
                      })
                    }
                    aria-label={`Save ${topic.title} to My Learning`}
                    className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
                  >
                    <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {topic.title}
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {topic.summary}
                </p>

                <div className="space-y-1 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {t('explore.suggestedPath')}
                  </p>
                  <ol className="list-decimal space-y-0.5 pl-4 text-xs text-slate-600 dark:text-slate-300">
                    {topic.learningPath.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    launchTopicInMode(topic.starterQuestion, 'tutor', topic.subject)
                  }
                  className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-700 dark:hover:bg-teal-600 whitespace-nowrap"
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('common.askTutor')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    launchTopicInMode(topic.starterQuestion, 'blint', topic.subject)
                  }
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  <AudioWaveform className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('explore.blint')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenQuiz(topic)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('explore.quiz')}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Interactive Practice Quiz Modal */}
      {activeQuizTopic && (
        <div
          ref={quizModalRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quiz-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {t('explore.practiceQuiz')} · {getSubjectLabel(activeQuizTopic.subject)}
                </p>
                <h2
                  id="quiz-modal-title"
                  className="font-display text-lg font-semibold text-slate-900 dark:text-white"
                >
                  {activeQuizTopic.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeExploreQuiz}
                aria-label={t('common.close')}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {quizFinished ? (
              <div className="space-y-4 py-6 text-center">
                <CheckCircle2
                  className="mx-auto h-10 w-10 text-teal-600 dark:text-teal-400"
                  aria-hidden="true"
                />
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  {t('explore.score', { correct: correctCount, total: activeQuizTopic.quiz.length })}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {t('explore.quizRecorded')}
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleOpenQuiz(activeQuizTopic)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('explore.restartQuiz')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const topic = activeQuizTopic;
                      closeExploreQuiz();
                      launchTopicInMode(topic.starterQuestion, 'tutor', topic.subject);
                    }}
                    className="min-h-[40px] cursor-pointer rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    {t('explore.discussTutor')}
                  </button>
                  <button
                    type="button"
                    onClick={closeExploreQuiz}
                    className="min-h-[40px] cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  >
                    {t('common.done')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 pt-5">
                <p className="text-xs font-medium text-slate-600 tabular-nums dark:text-slate-400">
                  {t('explore.questionOf', {
                    current: quizIndex + 1,
                    total: activeQuizTopic.quiz.length,
                  })}
                </p>
                <p className="text-sm font-semibold leading-relaxed text-slate-900 dark:text-white">
                  {activeQuizTopic.quiz[quizIndex].question}
                </p>

                <div className="space-y-2">
                  {activeQuizTopic.quiz[quizIndex].options.map((opt, idx) => {
                    const isPicked = selectedOption === idx;
                    const isCorrect = idx === activeQuizTopic.quiz[quizIndex].correctIndex;
                    const reveal = selectedOption !== null;
                    let cls =
                      'border-slate-200 bg-white text-slate-800 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
                    if (reveal && isCorrect) {
                      cls =
                        'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200';
                    } else if (reveal && isPicked && !isCorrect) {
                      cls =
                        'border-red-500 bg-red-50 text-red-950 dark:border-red-500 dark:bg-red-950/40 dark:text-red-200';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={reveal}
                        onClick={() => handleAnswerOption(idx)}
                        className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-lg border px-4 py-2.5 text-left text-xs font-medium transition-colors ${cls}`}
                      >
                        <span>{opt}</span>
                        {reveal && isCorrect && (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            {t('explore.correct')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedOption !== null && (
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200">
                    <p>{activeQuizTopic.quiz[quizIndex].explanation}</p>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="min-h-[38px] cursor-pointer rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        {quizIndex + 1 < activeQuizTopic.quiz.length
                          ? t('explore.nextQuestion')
                          : t('explore.finishQuiz')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
