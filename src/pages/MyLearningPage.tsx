import { useCallback, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  MessageSquare,
  RotateCcw,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getLanguageOption, getSubjectLabel } from '../data/languages';
import { useGlobalVoice } from '../context/VoiceAssistantContext';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { useI18n } from '../i18n/useI18n';
import { computeCurrentStreak } from '../store/storage';
import { computeLearningMilestones } from '../voice/progressReporter';
import type { SubjectId } from '../types/tutor';

export function MyLearningPage() {
  const {
    conversations,
    learningProgress,
    removeConcept,
    launchTopicInMode,
    resetLearningProgress,
    navigate,
  } = useApp();

  const [confirmReset, setConfirmReset] = useState(false);
  const resetDialogRef = useRef<HTMLDivElement | null>(null);
  const closeResetDialog = useCallback(() => setConfirmReset(false), []);
  const voice = useGlobalVoice();
  const { t } = useI18n();

  useDialogFocusTrap(confirmReset, resetDialogRef, closeResetDialog);

  const streakDays = computeCurrentStreak(learningProgress.activeDates);
  const totalMessages = conversations.reduce((sum, c) => sum + c.messages.length, 0);

  const subjectEntries = (
    Object.entries(learningProgress.subjectCounts) as [SubjectId, number][]
  )
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  const maxSubjectCount = subjectEntries[0]?.[1] ?? 1;

  // Honest milestones earned strictly from real persisted activity (shared with voice progress report)
  const milestones = computeLearningMilestones(learningProgress, conversations);

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            {t('learning.title')}
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            {t('learning.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-red-400 hover:text-red-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('learning.resetProgress')}</span>
        </button>
      </header>

      {/* Real Activity Overview */}
      <section aria-label={t('learning.title')}>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: t('learning.sessions'), value: String(conversations.length) },
            { label: t('learning.messages'), value: String(totalMessages) },
            { label: t('learning.topicsExplored'), value: String(learningProgress.topicsExplored.length) },
            { label: t('learning.studyTime'), value: `${learningProgress.totalStudyMinutes} min` },
            { label: t('learning.dayStreak'), value: `${streakDays}d` },
            { label: t('learning.quizzesDone'), value: String(learningProgress.quizzesCompleted) },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-xs text-slate-600 dark:text-slate-400">{stat.label}</p>
              <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Two-Column: Subject Activity + Earned Milestones */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="subject-activity-heading"
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2
            id="subject-activity-heading"
            className="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            {t('learning.subjectActivity')}
          </h2>

          {subjectEntries.length === 0 ? (
            <div className="space-y-2 py-4">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {t('learning.noSubjectActivity')}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t('learning.noSubjectActivityHint')}
              </p>
              <button
                type="button"
                onClick={() => navigate('explore')}
                className="mt-2 inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <span>{t('learning.browseExplore')}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {subjectEntries.map(([subjectId, count]) => {
                const widthPercent = Math.max(10, Math.round((count / maxSubjectCount) * 100));
                return (
                  <div key={subjectId} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {getSubjectLabel(subjectId)}
                      </span>
                      <span className="tabular-nums text-slate-600 dark:text-slate-400">
                        {count} {count === 1 ? 'interaction' : 'interactions'}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-teal-600 dark:bg-teal-500"
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {learningProgress.topicsExplored.length > 0 && (
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Topics Explored
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {learningProgress.topicsExplored.join(' · ')}
              </p>
            </div>
          )}
        </section>

        <section
          aria-labelledby="milestones-heading"
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2
            id="milestones-heading"
            className="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            {t('learning.milestones')}
          </h2>
          <ul className="space-y-2.5">
            {milestones.map((item) => (
              <li
                key={item.id}
                className={`flex items-start gap-3 rounded-lg border p-3 ${
                  item.earned
                    ? 'border-teal-200 bg-teal-50/50 dark:border-teal-800/80 dark:bg-teal-950/30'
                    : 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/40'
                }`}
              >
                <Award
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    item.earned
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-400 dark:text-slate-600'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </p>
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {item.earned ? t('learning.earned') : t('learning.notYet')}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Saved Concepts Library */}
      <section aria-labelledby="saved-concepts-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            id="saved-concepts-heading"
            className="font-display text-lg font-semibold text-slate-900 dark:text-white"
          >
            {t('learning.savedConcepts', { count: learningProgress.savedConcepts.length })}
          </h2>
        </div>

        {learningProgress.savedConcepts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 flex items-start gap-3.5 dark:border-slate-800 dark:bg-slate-900">
            <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t('learning.noSavedConcepts')}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t('learning.noSavedConceptsHint')}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {learningProgress.savedConcepts.map((concept) => {
              const langObj = getLanguageOption(concept.languageCode);
              return (
                <article
                  key={concept.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="space-y-2">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {getSubjectLabel(concept.subject)} · {langObj.name} · Saved{' '}
                      {new Date(concept.savedAt).toLocaleDateString()}
                    </p>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {concept.title}
                    </h3>
                    <p
                      lang={langObj.code}
                      dir={langObj.direction}
                      className="text-xs leading-relaxed text-slate-600 dark:text-slate-300"
                    >
                      {concept.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      {voice.ttsSupported && (
                        <button
                          type="button"
                          onClick={() =>
                            voice.speakText(concept.summary, concept.languageCode, concept.id)
                          }
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('common.listen')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          launchTopicInMode(
                            `Let's review ${concept.title} and test my understanding.`,
                            'tutor',
                            concept.subject
                          )
                        }
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('learning.revisit')}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeConcept(concept.id)}
                      aria-label={`${t('common.delete')} ${concept.title}`}
                      className="rounded p-1.5 text-slate-600 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Reset Progress Confirmation Dialog */}
      {confirmReset && (
        <div
          ref={resetDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-progress-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h2
              id="reset-progress-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              {t('dialogs.resetProgressTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t('dialogs.resetProgressBody')}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeResetDialog}
                className="min-h-[40px] cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetLearningProgress();
                  setConfirmReset(false);
                }}
                className="min-h-[40px] cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                {t('learning.resetProgress')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
