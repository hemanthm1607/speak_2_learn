import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AudioWaveform,
  CheckCircle2,
  MessageSquare,
  Mic,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useGlobalVoice } from '../context/VoiceAssistantContext';
import { LANGUAGE_PRACTICE_PACKS, LANGUAGE_SCENARIOS } from '../data/exploreData';
import { getLanguageOption, LANGUAGE_OPTIONS } from '../data/languages';
import { useI18n } from '../i18n/useI18n';

export function LanguageLearningPage() {
  const {
    settings,
    updateSettings,
    learningProgress,
    recordPhrasePracticed,
    recordQuizResult,
    launchTopicInMode,
    showToast,
    languageTab: activeTab,
    setLanguageTab: setActiveTab,
    setActivePhraseIndex,
  } = useApp();

  const { t } = useI18n();
  const [practicingPhraseId, setPracticingPhraseId] = useState<string | null>(null);
  const [heardAttempt, setHeardAttempt] = useState<Record<string, string>>({});
  const [exerciseAnswers, setExerciseAnswers] = useState<Record<string, number>>({});

  // Default learning target to Tamil if currently unset and explaining in English, else English
  const targetLangCode =
    settings.learningLanguage ??
    (settings.explanationLanguage === 'en-US' ? 'ta-IN' : 'en-US');

  const explainLang = getLanguageOption(settings.explanationLanguage);
  const targetLang = getLanguageOption(targetLangCode);
  const pack =
    LANGUAGE_PRACTICE_PACKS[targetLang.code] ?? LANGUAGE_PRACTICE_PACKS['en-US'];

  const voice = useGlobalVoice();

  useEffect(() => {
    if (!voice.isListening && practicingPhraseId !== null) {
      setPracticingPhraseId(null);
    }
  }, [practicingPhraseId, voice.isListening]);

  const handleListenPhrase = (phraseId: string, text: string) => {
    const idx = pack.phrases.findIndex((p) => p.id === phraseId);
    if (idx >= 0) setActivePhraseIndex(idx);
    voice.speakText(text, targetLang.code, phraseId);
    recordPhrasePracticed(targetLang.code);
  };

  const handlePracticeSpeakPhrase = (phraseId: string) => {
    const idx = pack.phrases.findIndex((p) => p.id === phraseId);
    if (idx >= 0) setActivePhraseIndex(idx);
    if (voice.isListening && practicingPhraseId === phraseId) {
      voice.stopListening();
      setPracticingPhraseId(null);
      return;
    }
    setPracticingPhraseId(phraseId);
    voice.startListening({
      recognitionLangOverride: targetLang.code,
      onCustomCapture: (transcript) => {
        setHeardAttempt((prev) => ({ ...prev, [phraseId]: transcript }));
        recordPhrasePracticed(targetLang.code);
        showToast('Pronunciation attempt recorded.', 'success');
        setPracticingPhraseId(null);
      },
    });
  };

  const handleChooseExercise = (
    exerciseId: string,
    optionIndex: number,
    correctIndex: number
  ) => {
    if (exerciseAnswers[exerciseId] !== undefined) return;
    setExerciseAnswers((prev) => ({ ...prev, [exerciseId]: optionIndex }));
    recordQuizResult(
      'english',
      `${targetLang.name} Practice`,
      optionIndex === correctIndex ? 1 : 0,
      1
    );
  };

  const hasNativeVoice = voice.hasNativeVoiceFor(targetLang.code);

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="space-y-2">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          {t('languages.title')}
        </h1>
        <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          {t('languages.subtitle')}
        </p>
      </header>

      {/* Clearly Separated 5 Language Controls */}
      <section
        aria-labelledby="language-matrix-heading"
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="language-matrix-heading"
            className="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            {t('languages.matrixTitle')}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {t('languages.phrasesPracticed')}:{' '}
            <strong className="tabular-nums">{learningProgress.languagePhrasesPracticed}</strong> ·{' '}
            {t('languages.languagesExplored')}:{' '}
            <strong className="tabular-nums">{learningProgress.languagesUsed.length}</strong>
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <label htmlFor="llc-explain" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              1. {t('settings.langExplain')}
            </label>
            <select
              id="llc-explain"
              value={settings.explanationLanguage}
              onChange={(e) => updateSettings({ explanationLanguage: e.target.value })}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {t('settings.langExplainDesc')}
            </p>
          </div>

          <div className="space-y-1">
            <label htmlFor="llc-learning" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              2. {t('settings.langLearning')}
            </label>
            <select
              id="llc-learning"
              value={targetLangCode}
              onChange={(e) => updateSettings({ learningLanguage: e.target.value })}
              className="min-h-[40px] w-full rounded-lg border border-teal-600 bg-white px-2.5 text-xs font-medium text-slate-900 dark:border-teal-500 dark:bg-slate-800 dark:text-white"
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {t('settings.langLearningDesc')}
            </p>
          </div>

          <div className="space-y-1">
            <label htmlFor="llc-stt" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              3. {t('settings.langRecognition')}
            </label>
            <select
              id="llc-stt"
              value={settings.recognitionLanguage}
              onChange={(e) => updateSettings({ recognitionLanguage: e.target.value })}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.code})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {t('settings.langRecognitionDesc')}
            </p>
          </div>

          <div className="space-y-1">
            <label htmlFor="llc-ui" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              4. {t('settings.langInterface')}
            </label>
            <select
              id="llc-ui"
              value={settings.interfaceLanguage}
              onChange={(e) => updateSettings({ interfaceLanguage: e.target.value })}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {t('settings.langInterfaceDesc')}
            </p>
          </div>

          <div className="space-y-1">
            <label htmlFor="llc-tts" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              5. {t('settings.langTutorVoice')}
            </label>
            <select
              id="llc-tts"
              value={settings.tutorVoiceLanguage}
              onChange={(e) => updateSettings({ tutorVoiceLanguage: e.target.value })}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.code})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {t('settings.langTutorVoiceDesc')}
            </p>
          </div>
        </div>

        {/* Honest voice availability note */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <span>
            {t('tutor.learningLabel')}: <strong className="text-slate-900 dark:text-white">{targetLang.name}</strong> ·{' '}
            {t('tutor.explainInLabel')}: <strong className="text-slate-900 dark:text-white">{explainLang.name}</strong>
          </span>
          <span>
            {targetLang.name} ({t('voice.voiceLabel')}):{' '}
            <strong className="text-slate-900 dark:text-white">
              {hasNativeVoice ? t('languages.nativeVoiceYes') : t('languages.nativeVoiceNo')}
            </strong>
          </span>
        </div>
      </section>

      {(voice.voiceNotice || voice.voiceWarning) && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          <p>{voice.voiceNotice ?? voice.voiceWarning}</p>
        </div>
      )}

      {/* Practice Mode Tabs */}
      <div
        role="tablist"
        aria-label={t('languages.title')}
        className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800"
      >
        {(
          [
            { id: 'vocabulary', label: t('languages.tabVocabulary') },
            { id: 'conversations', label: t('languages.tabConversations') },
            { id: 'exercises', label: t('languages.tabExercises') },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[38px] cursor-pointer rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Vocabulary & Pronunciation */}
      {activeTab === 'vocabulary' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {pack.phrases.map((phrase) => {
            const isListeningThis = voice.isListening && practicingPhraseId === phrase.id;
            const isSpeakingThis = voice.isSpeaking && voice.speakingMessageId === phrase.id;
            const attempt = heardAttempt[phrase.id];

            return (
              <article
                key={phrase.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {targetLang.name} · {phrase.category}
                  </p>
                  <p
                    lang={targetLang.code}
                    dir={targetLang.direction}
                    className="font-display text-xl font-semibold text-slate-900 dark:text-white"
                  >
                    {phrase.targetPhrase}
                  </p>
                  <p className="font-mono text-xs text-teal-800 dark:text-teal-400">
                    {t('languages.pronunciation')}: {phrase.pronunciation}
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-200">
                    {t('languages.meaning')}: {phrase.englishMeaning}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {t('languages.grammarNote')}: {phrase.grammarTip}
                  </p>
                </div>

                {attempt && (
                  <div className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-950 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200">
                    <strong>{t('languages.youSaid')}:</strong> “{attempt}”
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      isSpeakingThis
                        ? voice.stopSpeaking(false)
                        : handleListenPhrase(phrase.id, phrase.targetPhrase)
                    }
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {isSpeakingThis ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        <span>{t('common.stop')}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('common.listen')}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!voice.sttSupported || !settings.voiceEnabled}
                    onClick={() => handlePracticeSpeakPhrase(phrase.id)}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-45 ${
                      isListeningThis
                        ? 'bg-red-600 text-white'
                        : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-700 dark:hover:bg-teal-600'
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isListeningThis ? t('languages.listeningPhrase') : t('languages.speakPhrase')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      updateSettings({ learningLanguage: targetLang.code });
                      launchTopicInMode(
                        `Help me practice using "${phrase.targetPhrase}" (${targetLang.name}) in a sentence and explain it in ${explainLang.name}.`,
                        'tutor',
                        'english'
                      );
                    }}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 dark:border-slate-700 dark:text-slate-200"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('common.askTutor')}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Tab 2: Conversation Simulations */}
      {activeTab === 'conversations' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {LANGUAGE_SCENARIOS.map((scenario) => (
            <div
              key={scenario.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-1.5">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {targetLang.name} · {t('tutor.explainInLabel')}: {explainLang.name}
                </p>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {scenario.title}
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {scenario.description}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ learningLanguage: targetLang.code });
                    launchTopicInMode(
                      scenario.promptTemplate(targetLang.name, explainLang.name),
                      'tutor',
                      'english'
                    );
                  }}
                  className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('languages.startInTutor')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ learningLanguage: targetLang.code });
                    launchTopicInMode(
                      scenario.promptTemplate(targetLang.name, explainLang.name),
                      'blint',
                      'english'
                    );
                  }}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 dark:border-slate-700 dark:text-slate-200"
                >
                  <AudioWaveform className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('languages.blintVoice')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Translation & Grammar Check */}
      {activeTab === 'exercises' && (
        <div className="space-y-4">
          {pack.exercises.some((ex) => exerciseAnswers[ex.id] !== undefined) && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setExerciseAnswers({})}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('languages.retryExercises')}</span>
              </button>
            </div>
          )}
          {pack.exercises.map((ex) => {
            const chosen = exerciseAnswers[ex.id];
            const revealed = chosen !== undefined;
            return (
              <div
                key={ex.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {t('languages.exerciseSubtitle', { lang: targetLang.name })}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {ex.promptEnglish}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ex.options.map((opt, idx) => {
                    const isCorrect = idx === ex.correctIndex;
                    const isPicked = chosen === idx;
                    let cls =
                      'border-slate-200 bg-white text-slate-800 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
                    if (revealed && isCorrect) {
                      cls =
                        'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200';
                    } else if (revealed && isPicked && !isCorrect) {
                      cls =
                        'border-red-500 bg-red-50 text-red-950 dark:border-red-500 dark:bg-red-950/40 dark:text-red-200';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={revealed}
                        onClick={() => handleChooseExercise(ex.id, idx, ex.correctIndex)}
                        className={`flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg border px-4 py-2 text-left text-xs font-medium ${cls}`}
                      >
                        <span lang={targetLang.code} dir={targetLang.direction}>{opt}</span>
                        {revealed && isCorrect && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
                {revealed && (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200">
                    {ex.grammarNote}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
