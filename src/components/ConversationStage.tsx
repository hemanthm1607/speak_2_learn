import { useEffect, useRef } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Loader2,
  Mic,
  RotateCcw,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  getLanguageOption,
  getStarterPrompts,
  SUBJECT_OPTIONS,
} from '../data/languages';
import { useI18n } from '../i18n/useI18n';
import type { ChatMessage, SubjectId, TutorMode } from '../types/tutor';

interface ConversationStageProps {
  messages: ChatMessage[];
  explanationLanguage: string;
  learningLanguage: string | null;
  subject: SubjectId;
  serverMode: TutorMode;
  isLoading: boolean;
  errorMessage: string | null;
  canRetry?: boolean;
  suggestDemoMode?: boolean;
  isSpeaking: boolean;
  isLoadingAudio?: boolean;
  speakingMessageId: string | null;
  ttsSupported: boolean;
  onDismissError: () => void;
  onRetryError?: () => void;
  onSwitchToDemo?: () => void;
  onAskQuestion: (question: string, source: 'voice' | 'text') => void;
  onSpeakMessage: (message: ChatMessage) => void;
  onStopSpeaking: () => void;
  onSaveConcept?: (message: ChatMessage) => void;
}

export function ConversationStage({
  messages,
  explanationLanguage,
  learningLanguage,
  subject,
  serverMode,
  isLoading,
  errorMessage,
  canRetry,
  suggestDemoMode,
  isSpeaking,
  isLoadingAudio = false,
  speakingMessageId,
  ttsSupported,
  onDismissError,
  onRetryError,
  onSwitchToDemo,
  onAskQuestion,
  onSpeakMessage,
  onStopSpeaking,
  onSaveConcept,
}: ConversationStageProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const { t } = useI18n();
  const activeLang = getLanguageOption(explanationLanguage);
  const learningLangObj = learningLanguage ? getLanguageOption(learningLanguage) : null;
  const activeSubject =
    SUBJECT_OPTIONS.find((item) => item.id === subject) ?? SUBJECT_OPTIONS[0];
  const starters = getStarterPrompts(subject, explanationLanguage);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isLoading]);

  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;

  return (
    <section
      id="tutor-stage"
      aria-label={t('tutor.title')}
      className="flex min-h-0 flex-1 flex-col"
    >
      {/* Quiet unboxed session metadata strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 text-xs text-slate-600 sm:px-6 dark:border-slate-800 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            {t('tutor.explainInLabel')}:{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {activeLang.name}
            </strong>
            {activeLang.nativeName !== activeLang.name ? ` (${activeLang.nativeName})` : ''}
          </span>
          {learningLangObj && learningLangObj.code !== activeLang.code && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span>
                {t('tutor.learningLabel')}:{' '}
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {learningLangObj.name}
                </strong>
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span>
            {t('tutor.subjectLabel')}: {activeSubject.label}
          </span>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-400">
          {serverMode === 'live' ? (
            <span>{t('nav.modeLive')}</span>
          ) : (
            <span>{t('nav.modeDemo')}</span>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mx-5 mt-4 flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 sm:mx-6 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                aria-hidden="true"
              />
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              aria-label={t('common.dismiss')}
              className="rounded p-1 text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900/50 transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {(canRetry || suggestDemoMode) && (
            <div className="flex flex-wrap items-center gap-2 pl-6">
              {canRetry && onRetryError && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onRetryError}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('common.retry')}</span>
                </button>
              )}
              {suggestDemoMode && onSwitchToDemo && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onSwitchToDemo}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-900 hover:bg-red-100 dark:border-red-800 dark:bg-slate-900 dark:text-red-200 dark:hover:bg-red-950 disabled:opacity-50"
                >
                  <span>{t('errors.switchToDemo')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div
        className="flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8"
        aria-live="polite"
        aria-relevant="additions"
      >
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col justify-center py-4">
            <div className="space-y-4">
              <p className="text-sm font-medium text-teal-800 dark:text-teal-400">
                {t('nav.tagline')}
              </p>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance] dark:text-white">
                {t('tutor.welcomeHeading')}
              </h2>
              <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                {t('tutor.welcomeSubheading')}
              </p>
            </div>

            <div className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {t('tutor.tryAsking')}
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {starters.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    dir={activeLang.direction}
                    onClick={() => onAskQuestion(prompt, 'text')}
                    disabled={isLoading}
                    className="group flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-800 hover:border-teal-600 hover:bg-teal-50/40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-teal-500 dark:hover:bg-teal-950/30 transition-colors disabled:opacity-50"
                  >
                    <span className="leading-snug">{prompt}</span>
                    <span
                      aria-hidden="true"
                      className="text-slate-400 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors shrink-0"
                    >
                      →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            {messages.map((message) => {
              const isUser = message.role === 'user';
              const msgLang = getLanguageOption(message.languageCode);
              const isThisMessageSpeaking = isSpeaking && speakingMessageId === message.id;

              return (
                <article
                  key={message.id}
                  aria-label={isUser ? t('tutor.you') : t('tutor.tutorLabel')}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`w-full max-w-[92%] sm:max-w-[85%] rounded-xl px-5 py-4 ${
                      isUser
                        ? 'bg-slate-900 text-white dark:bg-teal-700'
                        : 'border border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <div
                      className={`mb-2 flex items-center justify-between gap-3 text-xs ${
                        isUser
                          ? 'text-slate-200 dark:text-teal-100'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {isUser ? t('tutor.you') : t('tutor.tutorLabel')}
                        </span>
                        {isUser && message.inputSource === 'voice' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Mic className="h-3 w-3" aria-hidden="true" />
                              {t('tutor.voiceInputTag')}
                            </span>
                          </>
                        )}
                        {!isUser && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{msgLang.name}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {message.mode === 'live'
                                ? t('tutor.liveAiBadge')
                                : t('tutor.demoModeBadge')}
                            </span>
                          </>
                        )}
                      </div>

                      <time className="tabular-nums">{message.timestamp}</time>
                    </div>

                    <div
                      lang={msgLang.code}
                      dir={msgLang.direction}
                      className={`whitespace-pre-line text-[15px] leading-relaxed sm:text-base ${
                        isUser ? 'text-white' : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {message.content}
                    </div>

                    {!isUser && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                          {ttsSupported ? (
                            isLoadingAudio && speakingMessageId === message.id ? (
                              <button
                                type="button"
                                onClick={onStopSpeaking}
                                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-200 transition-colors"
                              >
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                <span>{t('voice.preparingAudio')}</span>
                              </button>
                            ) : isThisMessageSpeaking ? (
                              <button
                                type="button"
                                onClick={onStopSpeaking}
                                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-200 transition-colors"
                              >
                                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                                <span>{t('voice.stopSpeaking')}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onSpeakMessage(message)}
                                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors"
                              >
                                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{t('common.listen')}</span>
                              </button>
                            )
                          ) : (
                            <span className="text-xs text-slate-600 dark:text-slate-400">
                              {t('voice.unsupported')}
                            </span>
                          )}

                          {onSaveConcept && (
                            <button
                              type="button"
                              onClick={() => onSaveConcept(message)}
                              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 transition-colors"
                            >
                              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t('tutor.saveConcept')}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {!isUser &&
                    message.id === lastAssistantId &&
                    message.suggestedFollowUps &&
                    message.suggestedFollowUps.length > 0 &&
                    !isLoading && (
                      <div
                        aria-label={t('tutor.tryAsking')}
                        className="mt-3 flex flex-wrap gap-2"
                      >
                        {message.suggestedFollowUps.map((followUp) => (
                          <button
                            key={followUp}
                            type="button"
                            onClick={() => onAskQuestion(followUp, 'text')}
                            className="min-h-[36px] cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 transition-colors"
                          >
                            {followUp}
                          </button>
                        ))}
                      </div>
                    )}
                </article>
              );
            })}

            {isLoading && (
              <div
                role="status"
                className="flex max-w-md items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                <Loader2 className="h-4 w-4 animate-spin text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>{t('tutor.thinking')}</span>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>
    </section>
  );
}
