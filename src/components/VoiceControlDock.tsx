import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { getLanguageOption } from '../data/languages';
import { useI18n } from '../i18n/useI18n';
import type { VoiceInputMode, VoiceState } from '../types/tutor';

interface VoiceControlDockProps {
  explanationLanguage: string;
  recognitionLanguage: string;
  sttSupported: boolean;
  voiceEnabled: boolean;
  voiceInputMode: VoiceInputMode;
  handsFreeMode: boolean;
  alwaysShowTranscripts: boolean;
  voiceState: VoiceState;
  isListening: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isLoading: boolean;
  interimTranscript: string;
  voiceNotice: string | null;
  voiceWarning: string | null;
  onStartListening: () => void;
  onStopListening: () => void;
  onPauseSpeaking: () => void;
  onResumeSpeaking: () => void;
  onStopSpeaking: () => void;
  onToggleHandsFree: () => void;
  onClearVoiceNotice: () => void;
  onSubmitText: (text: string) => Promise<boolean> | void;
}

export function VoiceControlDock({
  explanationLanguage,
  recognitionLanguage,
  sttSupported,
  voiceEnabled,
  voiceInputMode,
  handsFreeMode,
  alwaysShowTranscripts,
  voiceState,
  isListening,
  isSpeaking,
  isPaused,
  isLoading,
  interimTranscript,
  voiceNotice,
  voiceWarning,
  onStartListening,
  onStopListening,
  onPauseSpeaking,
  onResumeSpeaking,
  onStopSpeaking,
  onToggleHandsFree,
  onClearVoiceNotice,
  onSubmitText,
}: VoiceControlDockProps) {
  const [draft, setDraft] = useState('');
  const { t } = useI18n();
  const activeExplainLang = getLanguageOption(explanationLanguage);
  const activeMicLang = getLanguageOption(recognitionLanguage);

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || isLoading) return;
    const result = await onSubmitText(cleaned);
    // Preserve the user's draft text if sending failed (result === false)
    if (result !== false) {
      setDraft('');
    }
  };

  const stateDescription = (() => {
    if (!voiceEnabled) return t('voice.voiceOff');
    switch (voiceState) {
      case 'permission-required':
        return t('voice.permissionDenied');
      case 'listening':
        return t('voice.listening');
      case 'processing':
      case 'generating':
        return t('voice.understanding');
      case 'paused':
        return t('voice.paused');
      case 'speaking':
        return t('voice.speaking');
      case 'interrupted':
        return t('voice.ready');
      case 'error':
        return t('voice.unavailable');
      default:
        return sttSupported ? t('voice.ready') : t('voice.unsupported');
    }
  })();

  const isPushToTalk = voiceInputMode === 'push-to-talk';
  const micDisabled = !voiceEnabled || !sttSupported || isLoading;

  return (
    <div className="border-t border-slate-200 bg-white px-4 py-4 sm:px-6 sm:py-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto max-w-3xl space-y-3.5">
        {(voiceNotice || voiceWarning) && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
              <p>{voiceNotice ?? voiceWarning}</p>
            </div>
            <button
              type="button"
              onClick={onClearVoiceNotice}
              aria-label={t('common.dismiss')}
              className="rounded p-1 text-amber-800 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50 transition-colors"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {isListening && alwaysShowTranscripts && (
          <div
            aria-live="polite"
            className="rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-sm text-teal-950 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-100"
          >
            <span className="font-semibold text-teal-800 dark:text-teal-300">
              {t('voice.liveTranscript')}:{' '}
            </span>
            <span>{interimTranscript || t('voice.listening')}</span>
          </div>
        )}

        {/* Primary Voice Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3.5">
            {isPushToTalk ? (
              <button
                type="button"
                disabled={micDisabled}
                onPointerDown={() => {
                  if (!micDisabled) onStartListening();
                }}
                onPointerUp={() => {
                  if (isListening) onStopListening();
                }}
                onPointerLeave={() => {
                  if (isListening) onStopListening();
                }}
                onPointerCancel={() => {
                  if (isListening) onStopListening();
                }}
                onKeyDown={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && !isListening && !micDisabled) {
                    e.preventDefault();
                    onStartListening();
                  }
                }}
                onKeyUp={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && isListening) {
                    e.preventDefault();
                    onStopListening();
                  }
                }}
                aria-pressed={isListening}
                aria-label={isListening ? t('voice.stopListening') : t('voice.holdToSpeak')}
                className={`inline-flex min-h-[50px] min-w-[168px] cursor-pointer select-none items-center justify-center gap-2.5 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-50 ${
                  isListening
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-700 dark:hover:bg-teal-600'
                }`}
              >
                <Mic className="h-5 w-5" aria-hidden="true" />
                <span>{isListening ? t('voice.stopListening') : t('voice.holdToSpeak')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={isListening ? onStopListening : onStartListening}
                disabled={micDisabled}
                aria-pressed={isListening}
                aria-label={isListening ? t('voice.stopListening') : t('voice.tapToSpeak')}
                className={`inline-flex min-h-[50px] min-w-[168px] cursor-pointer items-center justify-center gap-2.5 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-50 ${
                  isListening
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-700 dark:hover:bg-teal-600'
                }`}
              >
                {!voiceEnabled || !sttSupported ? (
                  <>
                    <MicOff className="h-5 w-5" aria-hidden="true" />
                    <span>{voiceEnabled ? t('voice.tapToSpeak') : t('voice.voiceOff')}</span>
                  </>
                ) : isListening ? (
                  <>
                    <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>{t('voice.stopListening')}</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5" aria-hidden="true" />
                    <span>{t('voice.tapToSpeak')}</span>
                  </>
                )}
              </button>
            )}

            {/* Explicit accessible voice state + genuine active waveform */}
            <div className="flex items-center gap-2.5" aria-live="polite">
              {isListening && (
                <div className="flex h-5 items-center gap-1" aria-hidden="true">
                  <span
                    className="voice-bar h-4 w-1 rounded-full bg-red-600"
                    style={{ animationDelay: '0ms' }}
                  />
                  <span
                    className="voice-bar h-5 w-1 rounded-full bg-red-600"
                    style={{ animationDelay: '160ms' }}
                  />
                  <span
                    className="voice-bar h-3.5 w-1 rounded-full bg-red-600"
                    style={{ animationDelay: '320ms' }}
                  />
                  <span
                    className="voice-bar h-4.5 w-1 rounded-full bg-red-600"
                    style={{ animationDelay: '480ms' }}
                  />
                </div>
              )}

              {(isSpeaking || isPaused) && !isListening && (
                <Volume2 className="h-4 w-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              )}

              {isLoading && !isListening && (
                <Loader2
                  className="h-4 w-4 animate-spin text-teal-700 dark:text-teal-400"
                  aria-hidden="true"
                />
              )}

              <div className="text-xs leading-tight">
                <p className="font-semibold text-slate-900 dark:text-white">{stateDescription}</p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  {t('voice.micLabel')}: {activeMicLang.name} ·{' '}
                  {isPushToTalk ? t('voice.pushToTalk') : t('voice.tapToSpeak')}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {sttSupported && voiceEnabled && (
              <button
                type="button"
                onClick={onToggleHandsFree}
                aria-pressed={handsFreeMode}
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  handsFreeMode
                    ? 'border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <span>
                  {t('voice.handsFree')}: {handsFreeMode ? t('common.on') : t('common.off')}
                </span>
              </button>
            )}

            {isSpeaking && (
              <>
                <button
                  type="button"
                  onClick={isPaused ? onResumeSpeaking : onPauseSpeaking}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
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
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>{t('voice.stopSpeaking')}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Accessible text input fallback */}
        <form onSubmit={(e) => void handleFormSubmit(e)} className="flex items-center gap-2.5">
          <label htmlFor="question-text-input" className="sr-only">
            {t('tutor.inputPlaceholder')}
          </label>
          <input
            id="question-text-input"
            type="text"
            dir={activeExplainLang.direction}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('tutor.inputPlaceholder')}
            disabled={isLoading}
            maxLength={2000}
            className="min-h-[44px] flex-1 rounded-lg border border-slate-300 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-600 focus:border-teal-700 focus:bg-white focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800/80 dark:text-white dark:placeholder:text-slate-400 dark:focus:border-teal-500 dark:focus:bg-slate-800 dark:focus-visible:ring-teal-400"
          />
          <button
            type="submit"
            disabled={!draft.trim() || isLoading}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{t('common.send')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
