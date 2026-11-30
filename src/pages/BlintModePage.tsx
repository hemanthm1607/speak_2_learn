import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  LogOut,
  Maximize2,
  MessageSquareText,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useGlobalVoice } from '../context/VoiceAssistantContext';
import { getLanguageOption, LANGUAGE_OPTIONS } from '../data/languages';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { useI18n } from '../i18n/useI18n';
import type { DifficultyLevel, TeachingStyle, TutorPersonality } from '../types/tutor';

const BLINT_PERSONALITIES: readonly { value: TutorPersonality; label: string }[] = [
  { value: 'socratic', label: 'Socratic' },
  { value: 'calm', label: 'Calm' },
  { value: 'friendly', label: 'Friendly' },
  { value: 'encouraging', label: 'Encouraging' },
  { value: 'curious', label: 'Curious' },
  { value: 'direct', label: 'Direct' },
  { value: 'playful', label: 'Playful' },
];

const BLINT_STYLES: readonly { value: TeachingStyle; label: string }[] = [
  { value: 'socratic', label: 'Interactive Q&A' },
  { value: 'conversational', label: 'Conversational' },
  { value: 'analogy-first', label: 'Analogy-First' },
  { value: 'step-by-step', label: 'Step-by-Step' },
];

export function BlintModePage() {
  const {
    settings,
    updateSettings,
    serverMode,
    activeConversation,
    activeSubject,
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
    goBack,
    pendingAutoPrompt,
    consumePendingAutoPrompt,
    blintTranscriptOpen: transcriptOpen,
    setBlintTranscriptOpen: setTranscriptOpen,
    blintControlsOpen: controlsOpen,
    setBlintControlsOpen: setControlsOpen,
    blintSessionFocus: sessionFocus,
    setBlintSessionFocus: setSessionFocus,
  } = useApp();

  const { t } = useI18n();
  const [textDraft, setTextDraft] = useState('');
  const transcriptDrawerRef = useRef<HTMLDivElement | null>(null);
  const controlsDrawerRef = useRef<HTMLDivElement | null>(null);
  const closeTranscript = useCallback(() => setTranscriptOpen(false), [setTranscriptOpen]);
  const closeControls = useCallback(() => setControlsOpen(false), [setControlsOpen]);

  useDialogFocusTrap(transcriptOpen, transcriptDrawerRef, closeTranscript);
  useDialogFocusTrap(controlsOpen, controlsDrawerRef, closeControls);

  // Preserve active conversation context across Tutor and Blint Mode seamlessly
  const messages = activeConversation ? activeConversation.messages : [];

  const latestUserMsg = [...messages].reverse().find((m) => m.role === 'user') ?? null;
  const latestTutorMsg = [...messages].reverse().find((m) => m.role === 'assistant') ?? null;

  const voice = useGlobalVoice();

  const handleAsk = useCallback(
    async (question: string, source: 'voice' | 'text'): Promise<boolean> => {
      voice.stopSpeaking(false);
      voice.setProcessingState(true);
      try {
        const replyMsg = await sendTutorMessage({
          message: question,
          source,
          modeContext: 'blint',
          sessionFocus: sessionFocus.trim() || undefined,
        });
        if (
          replyMsg &&
          settings.blintAutoSpeak &&
          settings.voiceEnabled &&
          voice.ttsSupported
        ) {
          voice.speakText(replyMsg.content, replyMsg.languageCode, replyMsg.id, {
            resumeHandsFreeAfter: source === 'voice' && settings.blintHandsFree,
          });
        }
        return Boolean(replyMsg);
      } finally {
        voice.setProcessingState(false);
      }
    },
    [
      sendTutorMessage,
      sessionFocus,
      settings.blintAutoSpeak,
      settings.blintHandsFree,
      settings.voiceEnabled,
      voice,
    ]
  );

  const handleRetry = useCallback(async () => {
    voice.stopSpeaking(false);
    voice.setProcessingState(true);
    try {
      const replyMsg = await retryLastTutorMessage();
      if (replyMsg && settings.blintAutoSpeak && settings.voiceEnabled && voice.ttsSupported) {
        voice.speakText(replyMsg.content, replyMsg.languageCode, replyMsg.id);
      }
    } finally {
      voice.setProcessingState(false);
    }
  }, [retryLastTutorMessage, settings.blintAutoSpeak, settings.voiceEnabled, voice]);

  const handleSwitchToDemo = useCallback(async () => {
    voice.stopSpeaking(false);
    voice.setProcessingState(true);
    try {
      const replyMsg = await switchToLocalDemoAndRetry();
      if (replyMsg && settings.blintAutoSpeak && settings.voiceEnabled && voice.ttsSupported) {
        voice.speakText(replyMsg.content, replyMsg.languageCode, replyMsg.id);
      }
    } finally {
      voice.setProcessingState(false);
    }
  }, [settings.blintAutoSpeak, settings.voiceEnabled, switchToLocalDemoAndRetry, voice]);

  useEffect(() => {
    if (pendingAutoPrompt && pendingAutoPrompt.modeContext === 'blint') {
      const promptToRun = pendingAutoPrompt.prompt;
      consumePendingAutoPrompt();
      void handleAsk(promptToRun, 'text');
    }
  }, [consumePendingAutoPrompt, handleAsk, pendingAutoPrompt]);

  const handleExitBlint = () => {
    voice.stopListening();
    voice.stopSpeaking(false);
    updateSettings({ blintDistractionFree: false });
    if (!goBack()) {
      navigate('home');
    }
  };

  const handleOrbClick = () => {
    if (voice.isListening) {
      voice.stopListening();
      return;
    }
    if (voice.isSpeaking && settings.allowVoiceInterruption) {
      voice.stopSpeaking(true);
      voice.startListening();
      return;
    }
    voice.startListening();
  };

  const handleTextSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = textDraft.trim();
    if (!cleaned || isSending) return;
    const ok = await handleAsk(cleaned, 'text');
    if (ok) {
      setTextDraft('');
    }
  };

  const explainLang = getLanguageOption(settings.explanationLanguage);
  const micLang = getLanguageOption(settings.recognitionLanguage);
  const effectiveMode = settings.preferLocalDemoMode ? 'demo' : serverMode;

  const orbStatusLabel = (() => {
    if (!settings.voiceEnabled) return t('voice.voiceOff');
    if (!voice.sttSupported) return t('voice.unsupported');
    if (voice.isListening) return t('voice.listening');
    if (isSending) return t('voice.understanding');
    if (voice.isPaused) return t('voice.paused');
    if (voice.isSpeaking) return t('voice.speaking');
    if (voice.legacyVoiceState === 'permission-required') return t('voice.permissionDenied');
    return settings.blintHandsFree
      ? `${t('voice.ready')} · ${t('blint.handsFreeOn')}`
      : t('voice.ready');
  })();

  const isOrbActive = voice.isListening || voice.isSpeaking;

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-slate-950 text-slate-100">
      {/* Focused Blint Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="font-display text-lg font-semibold tracking-tight text-white">
            {t('blint.title')}
          </h1>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-xs text-slate-400">
            {explainLang.name} · {settings.blintPersonality} ·{' '}
            {effectiveMode === 'live' ? t('tutor.liveAiBadge') : t('tutor.demoModeBadge')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTranscriptOpen(!transcriptOpen)}
            aria-expanded={transcriptOpen}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap"
          >
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {transcriptOpen ? t('blint.hideTranscript') : t('blint.showTranscript')} ({messages.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              updateSettings({ blintDistractionFree: !settings.blintDistractionFree })
            }
            aria-pressed={settings.blintDistractionFree}
            className="hidden sm:inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap"
          >
            {settings.blintDistractionFree ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('blint.showSidebar')}</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('blint.focusView')}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setControlsOpen(true)}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-teal-500 transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('nav.settings')}</span>
          </button>

          <button
            type="button"
            onClick={handleExitBlint}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('blint.exitBlint')}</span>
          </button>
        </div>
      </div>

      {/* Notices & Recovery Actions */}
      {(tutorError || voice.voiceNotice || voice.voiceWarning) && (
        <div className="mx-auto mt-4 w-full max-w-2xl px-4">
          <div
            role={tutorError ? 'alert' : 'status'}
            className="flex flex-col gap-2.5 rounded-lg border border-amber-800/80 bg-amber-950/70 px-4 py-3 text-xs text-amber-100"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <p className="leading-relaxed">{tutorError ?? voice.voiceNotice ?? voice.voiceWarning}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearTutorError();
                  voice.clearVoiceNotice();
                }}
                aria-label={t('common.dismiss')}
                className="rounded p-1 text-amber-300 hover:bg-amber-900/50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {tutorError && (tutorErrorMeta?.canRetry || tutorErrorMeta?.suggestDemoMode) && (
              <div className="flex flex-wrap items-center gap-2 pl-6">
                {tutorErrorMeta?.canRetry && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => void handleRetry()}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md bg-amber-700 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('common.retry')}</span>
                  </button>
                )}
                {tutorErrorMeta?.suggestDemoMode && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => void handleSwitchToDemo()}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md border border-amber-500/60 bg-slate-900 px-3 py-1 text-xs font-semibold text-amber-100 hover:bg-slate-800 disabled:opacity-50"
                  >
                    <span>{t('errors.switchToDemo')}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Immersive Voice-First Stage */}
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-between gap-8 px-4 py-8 sm:px-8 sm:py-10">
        {/* Session focus header */}
        <div className="w-full text-center space-y-2">
          {sessionFocus.trim() && (
            <p className="text-xs font-medium text-teal-400">
              {t('blint.sessionFocusLabel')}: {sessionFocus}
            </p>
          )}
          {!latestTutorMsg && !latestUserMsg && (
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl [text-wrap:balance]">
                {t('blint.subtitle')}
              </h2>
              <p className="mx-auto max-w-lg text-sm leading-relaxed text-slate-400">
                {t('blint.speakPrompt')}
              </p>
            </div>
          )}
        </div>

        {/* Central Interactive Voice Resonance Orb */}
        <div className="flex flex-col items-center gap-5">
          <div className="relative flex items-center justify-center">
            {/* Concentric acoustic ring — animates ONLY when genuinely listening or speaking */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute h-44 w-44 rounded-full border transition-colors ${
                voice.isListening
                  ? 'blint-orb-active border-red-500/60 bg-red-500/10'
                  : voice.isSpeaking
                    ? 'blint-orb-active border-sky-400/60 bg-sky-500/10'
                    : 'border-slate-800 bg-slate-900/40'
              }`}
            />

            <button
              type="button"
              onClick={handleOrbClick}
              disabled={!settings.voiceEnabled || !voice.sttSupported || isSending}
              aria-pressed={voice.isListening}
              aria-label={voice.isListening ? 'Stop listening' : 'Tap to speak in Blind Mode'}
              className={`relative z-10 flex h-32 w-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-full border-2 text-white shadow-lg transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
                voice.isListening
                  ? 'border-red-400 bg-red-600 hover:bg-red-700'
                  : voice.isSpeaking
                    ? 'border-sky-400 bg-sky-700 hover:bg-sky-600'
                    : 'border-teal-400/70 bg-teal-700 hover:bg-teal-600'
              }`}
            >
              {!settings.voiceEnabled || !voice.sttSupported ? (
                <MicOff className="h-8 w-8" aria-hidden="true" />
              ) : voice.isListening ? (
                <Square className="h-7 w-7 fill-current" aria-hidden="true" />
              ) : voice.isSpeaking ? (
                <Volume2 className="h-8 w-8" aria-hidden="true" />
              ) : (
                <Mic className="h-8 w-8" aria-hidden="true" />
              )}
              <span className="text-xs font-semibold tracking-wide">
                {voice.isListening
                  ? 'Stop'
                  : voice.isSpeaking
                    ? 'Interrupt'
                    : 'Speak'}
              </span>
            </button>
          </div>

          {/* Explicit accessible voice status & playback controls */}
          <div className="flex flex-col items-center gap-2.5 text-center" aria-live="polite">
            <p className="text-sm font-medium text-slate-200">{orbStatusLabel}</p>
            <p className="text-xs text-slate-400">
              Mic: {micLang.name} · Style: {settings.blintTeachingStyle} · Level:{' '}
              {settings.difficulty}
            </p>

            {isOrbActive && voice.isListening && (
              <p className="max-w-lg rounded-lg border border-slate-800 bg-slate-900 px-4 py-2 text-sm text-teal-200">
                {voice.interimTranscript || 'Listening for your voice...'}
              </p>
            )}

            {voice.isSpeaking && (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={voice.isPaused ? voice.resumeSpeaking : voice.pauseSpeaking}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  {voice.isPaused ? (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('common.resume')}</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('common.pause')}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => voice.stopSpeaking(true)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-sky-700 bg-sky-950/70 px-3.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-900/70"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>{t('voice.stopSpeaking')}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Active Spoken Explanation Display */}
        <div className="w-full space-y-4">
          {latestTutorMsg ? (
            <article className="rounded-xl border border-slate-800 bg-slate-900/85 p-5 sm:p-6">
              {latestUserMsg && (
                <p className="mb-3 border-b border-slate-800 pb-2.5 text-xs text-slate-400">
                  {t('tutor.you')}: <span className="text-slate-200">“{latestUserMsg.content}”</span>
                </p>
              )}
              <div
                lang={latestTutorMsg.languageCode}
                dir={getLanguageOption(latestTutorMsg.languageCode).direction}
                className="whitespace-pre-line text-base leading-relaxed text-slate-100 sm:text-lg"
              >
                {latestTutorMsg.content}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  {voice.ttsSupported && (
                    <button
                      type="button"
                      onClick={() =>
                        voice.speakText(
                          latestTutorMsg.content,
                          latestTutorMsg.languageCode,
                          latestTutorMsg.id
                        )
                      }
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-teal-500"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('common.replay')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      saveConcept({
                        title:
                          latestTutorMsg.detectedTopic ||
                          latestUserMsg?.content.slice(0, 50) ||
                          'Blind Mode Note',
                        summary: latestTutorMsg.content.slice(0, 320),
                        subject: activeSubject,
                        languageCode: latestTutorMsg.languageCode,
                      })
                    }
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-teal-500"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('tutor.saveConcept')}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    voice.stopListening();
                    voice.stopSpeaking(false);
                    startNewConversation('blint');
                  }}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-slate-400 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('blint.freshSession')}</span>
                </button>
              </div>
            </article>
          ) : null}

          {/* Quick Interactive Blint Prompts */}
          <div className="flex flex-wrap justify-center gap-2">
            {(latestTutorMsg?.suggestedFollowUps?.length
              ? latestTutorMsg.suggestedFollowUps
              : [
                  'Explain gravity with an analogy',
                  'Teach me photosynthesis and quiz me',
                  'Teach me Python basics',
                  'Explain gravity in Tamil',
                ]
            ).map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isSending}
                onClick={() => void handleAsk(chip, 'text')}
                className="min-h-[38px] cursor-pointer rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-teal-500 hover:text-white transition-colors disabled:opacity-45"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Discreet Accessible Text Fallback */}
          <form onSubmit={(e) => void handleTextSubmit(e)} className="flex items-center gap-2">
            <label htmlFor="blint-text-input" className="sr-only">
              {t('blint.typeFallbackPlaceholder')}
            </label>
            <input
              id="blint-text-input"
              type="text"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              placeholder={t('blint.typeFallbackPlaceholder')}
              disabled={isSending}
              className="min-h-[44px] flex-1 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2 text-sm text-white placeholder:text-slate-400 focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400"
            />
            <button
              type="submit"
              disabled={!textDraft.trim() || isSending}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-40 whitespace-nowrap"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{t('common.send')}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Transcript Slide-Over Drawer */}
      {transcriptOpen && (
        <div
          ref={transcriptDrawerRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-label="Blind Mode session transcript"
        >
          <div className="flex-1" onClick={closeTranscript} aria-hidden="true" />
          <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h2 className="font-display text-base font-semibold text-white">
                Session Transcript
              </h2>
              <button
                type="button"
                onClick={closeTranscript}
                aria-label="Close transcript"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {messages.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Your spoken and typed conversation will appear here as you learn.
                </p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg p-3.5 text-sm ${
                      m.role === 'user'
                        ? 'bg-teal-900/50 text-teal-50'
                        : 'border border-slate-800 bg-slate-950/60 text-slate-200'
                    }`}
                  >
                    <p className="mb-1 text-xs font-semibold text-slate-400">
                      {m.role === 'user' ? 'You' : 'Blind Mode Tutor'} · {m.timestamp}
                    </p>
                    <p
                      lang={m.languageCode}
                      dir={getLanguageOption(m.languageCode).direction}
                      className="whitespace-pre-line leading-relaxed"
                    >
                      {m.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Blint Dedicated Controls Drawer */}
      {controlsOpen && (
        <div
          ref={controlsDrawerRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-label="Blind Mode configuration"
        >
          <div className="flex-1" onClick={closeControls} aria-hidden="true" />
          <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h2 className="font-display text-base font-semibold text-white">
                Blind Mode Controls
              </h2>
              <button
                type="button"
                onClick={closeControls}
                aria-label="Close Blind Mode controls"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
              <div className="space-y-1.5">
                <label htmlFor="blint-focus-input" className="block text-xs font-semibold text-slate-300">
                  Session Focus (Optional)
                </label>
                <input
                  id="blint-focus-input"
                  type="text"
                  value={sessionFocus}
                  onChange={(e) => setSessionFocus(e.target.value)}
                  maxLength={160}
                  placeholder="e.g., Physics exam review, English fluency"
                  className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-teal-500 focus-visible:ring-2 focus-visible:ring-teal-400"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="blint-lang-select" className="block text-xs font-semibold text-slate-300">
                  Explanation Language
                </label>
                <select
                  id="blint-lang-select"
                  value={settings.explanationLanguage}
                  onChange={(e) =>
                    updateSettings({
                      explanationLanguage: e.target.value,
                    })
                  }
                  className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name} ({lang.nativeName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-300">
                  Tutor Personality
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {BLINT_PERSONALITIES.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      aria-pressed={settings.blintPersonality === p.value}
                      onClick={() => updateSettings({ blintPersonality: p.value })}
                      className={`min-h-[34px] cursor-pointer rounded-md border px-3 py-1 text-xs font-medium ${
                        settings.blintPersonality === p.value
                          ? 'border-teal-500 bg-teal-700 text-white'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-300">
                  Teaching Style
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {BLINT_STYLES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      aria-pressed={settings.blintTeachingStyle === s.value}
                      onClick={() => updateSettings({ blintTeachingStyle: s.value })}
                      className={`min-h-[36px] cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium ${
                        settings.blintTeachingStyle === s.value
                          ? 'border-teal-500 bg-teal-700 text-white'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-300">
                  Learning Level
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['beginner', 'intermediate', 'advanced'] as DifficultyLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={settings.difficulty === lvl}
                      onClick={() => updateSettings({ difficulty: lvl })}
                      className={`min-h-[36px] cursor-pointer rounded-md border px-2 py-1.5 text-xs font-medium capitalize ${
                        settings.difficulty === lvl
                          ? 'border-teal-500 bg-teal-700 text-white'
                          : 'border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-800 pt-4">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-200">Auto-Speak Replies</p>
                    <p className="text-xs text-slate-400">Read explanations aloud automatically</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.blintAutoSpeak}
                    onChange={(e) => updateSettings({ blintAutoSpeak: e.target.checked })}
                    className="h-4 w-4 accent-teal-500"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-200">Hands-Free Continuation</p>
                    <p className="text-xs text-slate-400">
                      Listen again automatically after tutor finishes speaking
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.blintHandsFree}
                    onChange={(e) => updateSettings({ blintHandsFree: e.target.checked })}
                    className="h-4 w-4 accent-teal-500"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-300">
                    <label htmlFor="blint-speech-rate">Speaking Speed</label>
                    <span className="tabular-nums">{settings.speechRate.toFixed(2)}x</span>
                  </div>
                  <input
                    id="blint-speech-rate"
                    type="range"
                    min={0.75}
                    max={1.35}
                    step={0.05}
                    value={settings.speechRate}
                    aria-valuetext={`${settings.speechRate.toFixed(2)}x speed`}
                    onChange={(e) =>
                      updateSettings({ speechRate: Number.parseFloat(e.target.value) })
                    }
                    className="w-full accent-teal-500"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
