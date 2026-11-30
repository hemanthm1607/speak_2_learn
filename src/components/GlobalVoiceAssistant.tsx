import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  AudioWaveform,
  BookOpen,
  Check,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  Radio,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useGlobalVoice } from '../context/VoiceAssistantContext';
import { getLanguageOption } from '../data/languages';
import { useI18n } from '../i18n/useI18n';
import type { TranslationKey } from '../i18n/translations';
import type { PageId } from '../types/tutor';
import type { GlobalVoiceState } from '../voice/voiceTypes';

const PAGE_LABEL_KEYS: Record<PageId, TranslationKey> = {
  home: 'nav.home',
  tutor: 'nav.tutor',
  blint: 'nav.blint',
  explore: 'nav.explore',
  languages: 'nav.languages',
  learning: 'nav.learning',
  history: 'nav.history',
  settings: 'nav.settings',
};

export function GlobalVoiceAssistant() {
  const { currentPage, settings, updateSettings } = useApp();
  const { t } = useI18n();
  const {
    sttSupported,
    globalVoiceState,
    isListening,
    isSpeaking,
    isPaused,
    isReadingPage,
    isProcessingCommand,
    interimTranscript,
    lastTranscript,
    lastActionLabel,
    lastSpokenFeedback,
    voiceNotice,
    voiceWarning,
    panelOpen,
    setPanelOpen,
    pendingConfirmation,
    confirmPendingAction,
    cancelPendingAction,
    suggestedCommands,
    startListening,
    stopListening,
    executeVoiceCommand,
    readCurrentPage,
    pauseSpeaking,
    resumeSpeaking,
    stopSpeaking,
    clearVoiceNotice,
  } = useGlobalVoice();

  const [typedCommand, setTypedCommand] = useState('');

  const handsFreeActive =
    currentPage === 'blint' ? settings.blintHandsFree : settings.handsFreeMode;
  const micLang = getLanguageOption(settings.recognitionLanguage);

  const getStateCopy = (
    state: GlobalVoiceState
  ): { shortLabel: string; panelHeadline: string } => {
    switch (state) {
      case 'listening':
        return { shortLabel: t('voice.listening'), panelHeadline: t('voice.listening') };
      case 'processing':
        return { shortLabel: t('voice.understanding'), panelHeadline: t('voice.understanding') };
      case 'executing':
        return {
          shortLabel: t('voice.understanding'),
          panelHeadline: lastActionLabel || t('voice.understanding'),
        };
      case 'speaking':
        return { shortLabel: t('voice.speaking'), panelHeadline: t('voice.speaking') };
      case 'paused':
        return { shortLabel: t('voice.paused'), panelHeadline: t('voice.paused') };
      case 'permission-denied':
        return {
          shortLabel: t('voice.tapToSpeak'),
          panelHeadline: t('voice.permissionDenied'),
        };
      case 'unsupported':
        return {
          shortLabel: t('voice.tapToSpeak'),
          panelHeadline: t('voice.unsupported'),
        };
      case 'error':
        return {
          shortLabel: t('voice.tapToSpeak'),
          panelHeadline: t('voice.unavailable'),
        };
      case 'ready':
        return {
          shortLabel: handsFreeActive ? t('voice.handsFree') : t('voice.ready'),
          panelHeadline: t('voice.ready'),
        };
      case 'idle':
      default:
        return { shortLabel: t('voice.voiceOff'), panelHeadline: t('voice.voiceOff') };
    }
  };

  const { shortLabel, panelHeadline } = getStateCopy(globalVoiceState);

  // Offset above bottom voice dock on Tutor / Blint pages so it NEVER blocks input or buttons
  const floatingPositionClass =
    currentPage === 'tutor' || currentPage === 'blint'
      ? 'bottom-28 right-4 sm:bottom-28 sm:right-6'
      : 'bottom-5 right-4 sm:bottom-6 sm:right-6';

  const handlePrimaryOrbAction = () => {
    if (isListening) {
      stopListening();
      return;
    }
    if (isSpeaking && settings.allowVoiceInterruption) {
      stopSpeaking(true);
      if (sttSupported && settings.voiceEnabled) {
        startListening({ openPanel: true });
      }
      return;
    }
    if (sttSupported && settings.voiceEnabled) {
      startListening({ openPanel: true });
    } else {
      setPanelOpen(true);
    }
  };

  const handleFloatingButtonClick = () => {
    if (!panelOpen) {
      setPanelOpen(true);
      if (sttSupported && settings.voiceEnabled && !isListening && !isSpeaking) {
        startListening({ openPanel: true });
      }
      return;
    }
    handlePrimaryOrbAction();
  };

  const handleTypedCommandSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = typedCommand.trim();
    if (!cleaned || isProcessingCommand) return;
    setTypedCommand('');
    void executeVoiceCommand(cleaned);
  };

  const toggleHandsFree = () => {
    const next = !handsFreeActive;
    updateSettings({ handsFreeMode: next, blintHandsFree: next });
  };

  const floatingTone = (() => {
    if (isListening) {
      return 'bg-red-600 text-white border-red-300 ring-4 ring-red-500/25 hover:bg-red-700';
    }
    if (isSpeaking) {
      return 'bg-sky-700 text-white border-sky-300 ring-4 ring-sky-500/20 hover:bg-sky-800';
    }
    if (globalVoiceState === 'error' || globalVoiceState === 'permission-denied') {
      return 'bg-amber-700 text-white border-amber-300 ring-4 ring-amber-500/20 hover:bg-amber-800';
    }
    return 'bg-teal-700 text-white border-teal-400 ring-4 ring-teal-600/20 hover:bg-teal-800 dark:bg-teal-700 dark:border-teal-400 dark:hover:bg-teal-600';
  })();

  return (
    <>
      {/* Expandable Global Voice Assistant Panel (floating on desktop, compact bottom sheet on mobile) */}
      {panelOpen && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label={t('voice.assistantTitle')}
          data-page-reader-ignore="true"
          className="fixed inset-x-3 bottom-20 z-50 mx-auto w-auto max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-24 sm:w-[390px] dark:border-slate-700 dark:bg-slate-900"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {t('voice.assistantTitle')}
              </h2>
              <p className="truncate text-[11px] text-slate-600 dark:text-slate-400">
                {t('voice.micLabel')}: {micLang.name} · Alt+M · Esc
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label={t('common.close')}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-4 p-4">
            {/* Pending Destructive Action Confirmation (Voice + Button) */}
            {pendingConfirmation && (
              <div
                role="alert"
                className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100"
              >
                <p className="font-semibold">{t('voice.confirmRequired')}</p>
                <p className="leading-relaxed">{pendingConfirmation.prompt}</p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void confirmPendingAction()}
                    className="inline-flex min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('common.confirm')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={cancelPendingAction}
                    className="inline-flex min-h-[36px] flex-1 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </div>
            )}

            {/* Central Interactive Voice Orb + Live State */}
            <div className="flex flex-col items-center gap-3 py-1 text-center">
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute h-24 w-24 rounded-full border transition-colors ${
                    isListening
                      ? 'blint-orb-active border-red-500/60 bg-red-500/10'
                      : isSpeaking
                        ? 'blint-orb-active border-sky-500/60 bg-sky-500/10'
                        : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40'
                  }`}
                />
                <button
                  type="button"
                  onClick={handlePrimaryOrbAction}
                  disabled={isProcessingCommand}
                  aria-pressed={isListening}
                  aria-label={isListening ? t('voice.stopListening') : t('voice.tapToSpeak')}
                  className={`relative z-10 flex h-18 w-18 cursor-pointer items-center justify-center rounded-full border-2 shadow-md transition-transform active:scale-95 disabled:opacity-60 ${floatingTone}`}
                >
                  {isProcessingCommand ? (
                    <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                  ) : !sttSupported || !settings.voiceEnabled ? (
                    <MicOff className="h-7 w-7" aria-hidden="true" />
                  ) : isListening ? (
                    <Square className="h-6 w-6 fill-current" aria-hidden="true" />
                  ) : isSpeaking ? (
                    <Volume2 className="h-7 w-7" aria-hidden="true" />
                  ) : (
                    <Mic className="h-7 w-7" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="space-y-1" aria-live="polite">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {panelHeadline}
                </p>
                {isSpeaking && (
                  <div className="flex items-end justify-center gap-1 pt-1" aria-hidden="true">
                    <span className="voice-bar h-3 w-1 rounded-full bg-sky-600 dark:bg-sky-400" />
                    <span className="voice-bar h-5 w-1 rounded-full bg-sky-600 dark:bg-sky-400" />
                    <span className="voice-bar h-4 w-1 rounded-full bg-sky-600 dark:bg-sky-400" />
                    <span className="voice-bar h-5 w-1 rounded-full bg-sky-600 dark:bg-sky-400" />
                    <span className="voice-bar h-3 w-1 rounded-full bg-sky-600 dark:bg-sky-400" />
                  </div>
                )}
              </div>
            </div>

            {/* Live Transcript / Last Action Readout */}
            {(interimTranscript || lastTranscript || lastSpokenFeedback) && (
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/70">
                {(interimTranscript || lastTranscript) && (
                  <p className="text-slate-700 dark:text-slate-200">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">
                      {t('voice.liveTranscript')}:{' '}
                    </span>
                    “{interimTranscript || lastTranscript}”
                  </p>
                )}
                {lastActionLabel && (
                  <p className="text-teal-800 dark:text-teal-400 font-medium">
                    {lastActionLabel}
                  </p>
                )}
                {lastSpokenFeedback && lastSpokenFeedback !== lastActionLabel && (
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {lastSpokenFeedback}
                  </p>
                )}
              </div>
            )}

            {/* Error / Permission / Voice Notices */}
            {(voiceNotice || voiceWarning) && (
              <div
                role="status"
                className="flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                  <p>{voiceNotice ?? voiceWarning}</p>
                </div>
                <button
                  type="button"
                  onClick={clearVoiceNotice}
                  aria-label={t('common.dismiss')}
                  className="rounded p-0.5 text-amber-700 hover:bg-amber-100 dark:text-amber-300"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Quick Voice Transport Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => readCurrentPage()}
                aria-pressed={isReadingPage}
                aria-label={isReadingPage ? t('voice.stopReading') : t('voice.readPageAria')}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  isReadingPage
                    ? 'border-sky-700 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {isReadingPage ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>{t('voice.stopReading')}</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('voice.readPage')}</span>
                  </>
                )}
              </button>

              {(isSpeaking || isListening || isPaused) && (
                <button
                  type="button"
                  onClick={() => {
                    if (isListening) stopListening();
                    if (isSpeaking || isPaused) stopSpeaking(true);
                  }}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300 whitespace-nowrap"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>{t('common.stop')}</span>
                </button>
              )}

              {(isSpeaking || isPaused) && (
                <button
                  type="button"
                  onClick={isPaused ? resumeSpeaking : pauseSpeaking}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                >
                  {isPaused ? (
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
              )}

              <button
                type="button"
                aria-pressed={handsFreeActive}
                onClick={toggleHandsFree}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  handsFreeActive
                    ? 'border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {t('voice.handsFree')}: {handsFreeActive ? t('common.on') : t('common.off')}
                </span>
              </button>
            </div>

            {/* Accessible Text Fallback for Any Voice Command */}
            <form onSubmit={handleTypedCommandSubmit} className="flex items-center gap-2">
              <label htmlFor="global-voice-command-input" className="sr-only">
                {t('voice.commandPlaceholder')}
              </label>
              <input
                id="global-voice-command-input"
                type="text"
                value={typedCommand}
                onChange={(e) => setTypedCommand(e.target.value)}
                placeholder={t('voice.commandPlaceholder')}
                disabled={isProcessingCommand}
                className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-600 focus:border-teal-700 focus:bg-white focus-visible:ring-2 focus-visible:ring-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 dark:focus-visible:ring-teal-400"
              />
              <button
                type="submit"
                disabled={!typedCommand.trim() || isProcessingCommand}
                aria-label={t('common.send')}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-teal-700 dark:hover:bg-teal-600 shrink-0"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            {/* Context-Aware Clickable Example Commands from Voice Action Registry */}
            <div className="space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t('voice.suggestedCommands', { page: t(PAGE_LABEL_KEYS[currentPage]) })}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestedCommands.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    disabled={isProcessingCommand}
                    onClick={() => void executeVoiceCommand(cmd)}
                    className="cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 transition-colors"
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Prominent Persistent Global Floating Voice & Read-This-Page Bar (visible on all 8 pages) */}
      <div
        data-page-reader-ignore="true"
        className={`fixed z-40 flex flex-wrap items-center justify-end gap-2 ${floatingPositionClass}`}
      >
        {isReadingPage ? (
          <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-sky-400 bg-white p-1 shadow-xl dark:border-sky-500 dark:bg-slate-900">
            <button
              type="button"
              onClick={isPaused ? resumeSpeaking : pauseSpeaking}
              aria-label={isPaused ? t('common.resume') : t('common.pause')}
              title={isPaused ? t('common.resume') : t('common.pause')}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 whitespace-nowrap"
            >
              {isPaused ? (
                <>
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('common.resume')}</span>
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('common.pause')}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => stopSpeaking(true)}
              aria-label={t('voice.stopReading')}
              title={`${t('voice.stopReading')} — Esc`}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
            >
              <Square className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>{t('voice.stopReading')}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => readCurrentPage()}
            aria-label={t('voice.readPageAria')}
            title={`${t('voice.readPage')} — Alt+R`}
            className="inline-flex min-h-[54px] cursor-pointer items-center gap-2 rounded-full border-2 border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-xl transition-transform hover:border-teal-600 hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:border-teal-400 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t('voice.readPage')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleFloatingButtonClick}
          aria-expanded={panelOpen}
          aria-label={`${t('voice.assistantTitle')}: ${shortLabel}`}
          title={`${t('voice.assistantTitle')} (${shortLabel}) — Alt+M`}
          className={`group relative inline-flex min-h-[54px] cursor-pointer items-center gap-2.5 rounded-full border-2 px-5 py-3 text-sm font-semibold shadow-xl transition-transform active:scale-95 whitespace-nowrap ${floatingTone}`}
        >
          {isProcessingCommand ? (
            <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
          ) : isListening ? (
            <Square className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
          ) : isSpeaking ? (
            <AudioWaveform className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : !sttSupported || !settings.voiceEnabled ? (
            <MicOff className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <span>{shortLabel}</span>
        </button>
      </div>
    </>
  );
}
