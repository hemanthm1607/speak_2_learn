import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioWaveform, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { ConversationStage } from '../components/ConversationStage';
import { VoiceControlDock } from '../components/VoiceControlDock';
import { useApp } from '../context/AppContext';
import { useGlobalVoice } from '../context/VoiceAssistantContext';
import {
  getLanguageOption,
  getStarterPrompts,
  LANGUAGE_OPTIONS,
  SUBJECT_OPTIONS,
} from '../data/languages';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { useI18n } from '../i18n/useI18n';
import type { ChatMessage, TeachingStyle, TutorPersonality } from '../types/tutor';

const PERSONALITY_OPTIONS: readonly { value: TutorPersonality; label: string }[] = [
  { value: 'friendly', label: 'Friendly' },
  { value: 'calm', label: 'Calm' },
  { value: 'encouraging', label: 'Encouraging' },
  { value: 'curious', label: 'Curious' },
  { value: 'socratic', label: 'Socratic' },
  { value: 'direct', label: 'Direct' },
  { value: 'playful', label: 'Playful' },
];

const STYLE_OPTIONS: readonly { value: TeachingStyle; label: string }[] = [
  { value: 'conversational', label: 'Conversational' },
  { value: 'step-by-step', label: 'Step-by-Step' },
  { value: 'analogy-first', label: 'Analogy-First' },
  { value: 'socratic', label: 'Socratic Questions' },
];

export function TutorPage() {
  const {
    settings,
    updateSettings,
    serverMode,
    activeConversation,
    activeSubject,
    setActiveSubject,
    isSending,
    tutorError,
    tutorErrorMeta,
    clearTutorError,
    startNewConversation,
    sendTutorMessage,
    retryLastTutorMessage,
    switchToLocalDemoAndRetry,
    saveConcept,
    navigate,
    pendingAutoPrompt,
    consumePendingAutoPrompt,
  } = useApp();

  const { t } = useI18n();
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const mobilePanelRef = useRef<HTMLDivElement | null>(null);
  const closeMobilePanel = useCallback(() => setMobilePanelOpen(false), []);

  useDialogFocusTrap(mobilePanelOpen, mobilePanelRef, closeMobilePanel);

  const messages = activeConversation ? activeConversation.messages : [];
  const voice = useGlobalVoice();

  const handleAsk = useCallback(
    async (question: string, source: 'voice' | 'text'): Promise<boolean> => {
      voice.stopSpeaking(false);
      voice.setProcessingState(true);
      try {
        const replyMsg = await sendTutorMessage({
          message: question,
          source,
          modeContext: 'tutor',
        });
        if (replyMsg && settings.autoSpeak && settings.voiceEnabled && voice.ttsSupported) {
          voice.speakText(replyMsg.content, replyMsg.languageCode, replyMsg.id, {
            resumeHandsFreeAfter: source === 'voice' && settings.handsFreeMode,
          });
        }
        return Boolean(replyMsg);
      } finally {
        voice.setProcessingState(false);
      }
    },
    [sendTutorMessage, settings.autoSpeak, settings.handsFreeMode, settings.voiceEnabled, voice]
  );

  const handleRetry = useCallback(async () => {
    voice.stopSpeaking(false);
    voice.setProcessingState(true);
    try {
      const replyMsg = await retryLastTutorMessage();
      if (replyMsg && settings.autoSpeak && settings.voiceEnabled && voice.ttsSupported) {
        voice.speakText(replyMsg.content, replyMsg.languageCode, replyMsg.id);
      }
    } finally {
      voice.setProcessingState(false);
    }
  }, [retryLastTutorMessage, settings.autoSpeak, settings.voiceEnabled, voice]);

  const handleSwitchToDemo = useCallback(async () => {
    voice.stopSpeaking(false);
    voice.setProcessingState(true);
    try {
      const replyMsg = await switchToLocalDemoAndRetry();
      if (replyMsg && settings.autoSpeak && settings.voiceEnabled && voice.ttsSupported) {
        voice.speakText(replyMsg.content, replyMsg.languageCode, replyMsg.id);
      }
    } finally {
      voice.setProcessingState(false);
    }
  }, [settings.autoSpeak, settings.voiceEnabled, switchToLocalDemoAndRetry, voice]);

  // Handle auto-launched prompts from Home / Explore / Languages
  useEffect(() => {
    if (
      pendingAutoPrompt &&
      (pendingAutoPrompt.modeContext === 'tutor' ||
        pendingAutoPrompt.modeContext === 'language-practice')
    ) {
      const promptToRun = pendingAutoPrompt.prompt;
      consumePendingAutoPrompt();
      void handleAsk(promptToRun, 'text');
    }
  }, [consumePendingAutoPrompt, handleAsk, pendingAutoPrompt]);

  const handleNewSession = () => {
    voice.stopListening();
    voice.stopSpeaking(false);
    voice.clearVoiceNotice();
    startNewConversation('tutor');
  };

  const handleSaveMessageConcept = (message: ChatMessage) => {
    const firstSentence = message.content.split(/[.!?。\n]/)[0]?.trim() || 'Saved explanation';
    saveConcept({
      title: message.detectedTopic || firstSentence.slice(0, 56),
      summary: message.content.slice(0, 320),
      subject: activeSubject,
      languageCode: message.languageCode,
    });
  };

  const starters = getStarterPrompts(activeSubject, settings.explanationLanguage);
  const explainLangObj = getLanguageOption(settings.explanationLanguage);

  const controlsPanel = (
    <div className="flex h-full flex-col divide-y divide-slate-200 overflow-y-auto bg-slate-50/70 dark:divide-slate-800 dark:bg-slate-900/60">
      <div className="flex items-center justify-between px-5 py-4 lg:hidden">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          {t('tutor.controlsHeading')}
        </h2>
        <button
          type="button"
          onClick={closeMobilePanel}
          aria-label={t('common.close')}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Language quick selectors */}
      <section className="space-y-3.5 p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          {t('tutor.languageControls')}
        </h2>

        <div className="space-y-1">
          <label
            htmlFor="tutor-explain-lang"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {t('settings.langExplain')}
          </label>
          <select
            id="tutor-explain-lang"
            value={settings.explanationLanguage}
            onChange={(e) =>
              updateSettings({
                explanationLanguage: e.target.value,
              })
            }
            className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus-visible:ring-2 focus-visible:ring-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus-visible:ring-teal-400"
          >
            {LANGUAGE_OPTIONS.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name} ({lang.nativeName})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="tutor-learning-lang"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {t('settings.langLearning')}
          </label>
          <select
            id="tutor-learning-lang"
            value={settings.learningLanguage ?? 'none'}
            onChange={(e) =>
              updateSettings({
                learningLanguage: e.target.value === 'none' ? null : e.target.value,
              })
            }
            className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus-visible:ring-2 focus-visible:ring-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus-visible:ring-teal-400"
          >
            <option value="none">{t('tutor.none')}</option>
            {LANGUAGE_OPTIONS.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name} ({lang.nativeName})
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {t('tutor.explainInLabel')}: {explainLangObj.name}
          </p>
        </div>
      </section>

      {/* Tutor Style Adaptation */}
      <section className="space-y-3.5 p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          {t('tutor.adaptationHeading')}
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <div className="space-y-1">
            <label
              htmlFor="tutor-personality-select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t('settings.personalityLabel')}
            </label>
            <select
              id="tutor-personality-select"
              value={settings.personality}
              onChange={(e) =>
                updateSettings({ personality: e.target.value as TutorPersonality })
              }
              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {PERSONALITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="tutor-style-select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t('settings.teachingStyleLabel')}
            </label>
            <select
              id="tutor-style-select"
              value={settings.teachingStyle}
              onChange={(e) =>
                updateSettings({ teachingStyle: e.target.value as TeachingStyle })
              }
              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {STYLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Optional Subject Focus + Starters */}
      <section className="space-y-3 p-5">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Optional Subject Focus
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Ask anything without choosing a subject, or filter starter ideas below.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SUBJECT_OPTIONS.slice(0, 9).map((subj) => {
            const active = activeSubject === subj.id;
            return (
              <button
                key={subj.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveSubject(subj.id)}
                className={`min-h-[32px] cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-700 dark:bg-teal-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {subj.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5 pt-1">
          {starters.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isSending}
              onClick={() => {
                setMobilePanelOpen(false);
                void handleAsk(prompt, 'text');
              }}
              className="min-h-[38px] w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 transition-colors disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </section>
    </div>
  );

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-1 flex-col lg:h-screen lg:min-h-0">
      {/* Page Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0">
          <h1 className="truncate font-display text-lg font-semibold text-slate-900 dark:text-white">
            {activeConversation && activeConversation.modeContext !== 'blint'
              ? activeConversation.title
              : t('tutor.title')}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePanelOpen(true)}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('nav.settings')}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('blint')}
            className="hidden sm:inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
          >
            <AudioWaveform className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>{t('home.enterBlint')}</span>
          </button>

          <button
            type="button"
            onClick={handleNewSession}
            disabled={messages.length === 0}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('common.newChat')}</span>
          </button>
        </div>
      </div>

      {/* Two-zone Tutor Workspace */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col bg-white lg:border-r lg:border-slate-200 dark:bg-slate-950 dark:lg:border-slate-800">
          <ConversationStage
            messages={messages}
            explanationLanguage={settings.explanationLanguage}
            learningLanguage={settings.learningLanguage}
            subject={activeSubject}
            serverMode={settings.preferLocalDemoMode ? 'demo' : serverMode}
            isLoading={isSending}
            errorMessage={tutorError}
            canRetry={Boolean(tutorErrorMeta?.canRetry)}
            suggestDemoMode={Boolean(tutorErrorMeta?.suggestDemoMode)}
            isSpeaking={voice.isSpeaking}
            isLoadingAudio={voice.isLoadingAudio}
            speakingMessageId={voice.speakingMessageId}
            ttsSupported={voice.ttsSupported}
            onDismissError={clearTutorError}
            onRetryError={() => void handleRetry()}
            onSwitchToDemo={() => void handleSwitchToDemo()}
            onAskQuestion={(q, src) => void handleAsk(q, src)}
            onSpeakMessage={(m) => voice.speakText(m.content, m.languageCode, m.id)}
            onStopSpeaking={() => voice.stopSpeaking(true)}
            onSaveConcept={handleSaveMessageConcept}
          />

          <VoiceControlDock
            explanationLanguage={settings.explanationLanguage}
            recognitionLanguage={settings.recognitionLanguage}
            sttSupported={voice.sttSupported}
            voiceEnabled={settings.voiceEnabled}
            voiceInputMode={settings.voiceInputMode}
            handsFreeMode={settings.handsFreeMode}
            alwaysShowTranscripts={settings.alwaysShowTranscripts}
            voiceState={voice.legacyVoiceState}
            isListening={voice.isListening}
            isSpeaking={voice.isSpeaking}
            isPaused={voice.isPaused}
            isLoading={isSending}
            interimTranscript={voice.interimTranscript}
            voiceNotice={voice.voiceNotice}
            voiceWarning={voice.voiceWarning}
            onStartListening={() => voice.startListening()}
            onStopListening={voice.stopListening}
            onPauseSpeaking={voice.pauseSpeaking}
            onResumeSpeaking={voice.resumeSpeaking}
            onStopSpeaking={() => voice.stopSpeaking(true)}
            onToggleHandsFree={() =>
              updateSettings({ handsFreeMode: !settings.handsFreeMode })
            }
            onClearVoiceNotice={voice.clearVoiceNotice}
            onSubmitText={(text) => handleAsk(text, 'text')}
          />
        </div>

        <div className="hidden w-[320px] shrink-0 xl:w-[340px] lg:block">
          {controlsPanel}
        </div>
      </div>

      {/* Mobile Tutor Controls Drawer */}
      {mobilePanelOpen && (
        <div
          ref={mobilePanelRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Tutor controls"
        >
          <div
            className="flex-1"
            onClick={closeMobilePanel}
            aria-hidden="true"
          />
          <div className="h-full w-full max-w-sm bg-white shadow-xl dark:bg-slate-900">
            {controlsPanel}
          </div>
        </div>
      )}
    </div>
  );
}
