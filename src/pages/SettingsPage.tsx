import { useCallback, useRef, useState } from 'react';
import { RotateCcw, Trash2, Volume2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useGlobalVoice } from '../context/VoiceAssistantContext';
import {
  getLanguageOption,
  LANGUAGE_OPTIONS,
  SUBJECT_OPTIONS,
} from '../data/languages';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import type { TranslationKey } from '../i18n/translations';
import { useI18n } from '../i18n/useI18n';
import type {
  DifficultyLevel,
  ExplanationLength,
  ResponseFormat,
  SettingsSectionId,
  SubjectId,
  TeachingStyle,
  TextScaleOption,
  ThemePreference,
  TutorPersonality,
  VoiceInputMode,
} from '../types/tutor';

const SECTIONS: readonly { id: SettingsSectionId; labelKey: TranslationKey }[] = [
  { id: 'general', labelKey: 'settings.secGeneral' },
  { id: 'tutor', labelKey: 'settings.secTutor' },
  { id: 'voice', labelKey: 'settings.secVoice' },
  { id: 'languages', labelKey: 'settings.secLanguages' },
  { id: 'learning', labelKey: 'settings.secLearning' },
  { id: 'blint', labelKey: 'settings.secBlint' },
  { id: 'accessibility', labelKey: 'settings.secAccessibility' },
  { id: 'privacy', labelKey: 'settings.secPrivacy' },
  { id: 'about', labelKey: 'settings.secAbout' },
];

export function SettingsPage() {
  const {
    settings,
    updateSettings,
    resetSettings,
    settingsSection: activeSection,
    setSettingsSection: setActiveSection,
    serverMode,
    serverModel,
    serverTtsConfigured,
    serverTtsProvider,
    conversations,
    clearAllConversations,
    resetLearningProgress,
  } = useApp();

  const [confirmAction, setConfirmAction] = useState<
    null | 'history' | 'progress' | 'settings' | 'all'
  >(null);
  const confirmDialogRef = useRef<HTMLDivElement | null>(null);
  const closeConfirmDialog = useCallback(() => setConfirmAction(null), []);

  const voice = useGlobalVoice();
  const { t } = useI18n();

  useDialogFocusTrap(Boolean(confirmAction), confirmDialogRef, closeConfirmDialog);

  const matchingVoices = voice.availableVoices.filter((v) => {
    const prefix = settings.tutorVoiceLanguage.replace(/_/g, '-').split('-')[0].toLowerCase();
    return v.lang.replace(/_/g, '-').toLowerCase().startsWith(prefix);
  });

  const tamilDiagnostics = voice.getVoiceDiagnostics('ta-IN');
  const currentVoiceLangMeta = getLanguageOption(settings.tutorVoiceLanguage);

  const togglePreferredSubject = (subjectId: SubjectId) => {
    const exists = settings.preferredSubjects.includes(subjectId);
    updateSettings({
      preferredSubjects: exists
        ? settings.preferredSubjects.filter((s) => s !== subjectId)
        : [...settings.preferredSubjects, subjectId],
    });
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="space-y-1.5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          {t('settings.title')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {t('settings.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Settings Section Navigation */}
        <nav
          aria-label={t('settings.title')}
          className="flex flex-wrap gap-1.5 lg:col-span-3 lg:flex-col"
        >
          {SECTIONS.map((section) => {
            const active = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => setActiveSection(section.id)}
                className={`min-h-[40px] cursor-pointer rounded-lg px-3.5 py-2 text-left text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-700 text-white dark:bg-teal-700'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:border-transparent lg:bg-transparent dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {t(section.labelKey)}
              </button>
            );
          })}
        </nav>

        {/* Active Settings Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6 lg:col-span-9 dark:border-slate-800 dark:bg-slate-900">
          {/* 1. GENERAL */}
          {activeSection === 'general' && (
            <section className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t('settings.secGeneral')}
              </h2>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {t('settings.themeLabel')}
                </span>
                <div className="grid max-w-md grid-cols-3 gap-2">
                  {(
                    [
                      { value: 'light', label: t('settings.themeLight') },
                      { value: 'dark', label: t('settings.themeDark') },
                      { value: 'system', label: t('settings.themeSystem') },
                    ] as { value: ThemePreference; label: string }[]
                  ).map((themeOpt) => (
                    <button
                      key={themeOpt.value}
                      type="button"
                      aria-pressed={settings.theme === themeOpt.value}
                      onClick={() => updateSettings({ theme: themeOpt.value })}
                      className={`min-h-[42px] cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        settings.theme === themeOpt.value
                          ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-700'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {themeOpt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-w-md space-y-1.5">
                <label
                  htmlFor="settings-ui-lang"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  {t('settings.langInterface')}
                </label>
                <select
                  id="settings-ui-lang"
                  value={settings.interfaceLanguage}
                  onChange={(e) => updateSettings({ interfaceLanguage: e.target.value })}
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name} ({l.nativeName})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {t('settings.langInterfaceDesc')}
                </p>
              </div>
            </section>
          )}

          {/* 2. AI TUTOR */}
          {activeSection === 'tutor' && (
            <section className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t('settings.tutorPrefsHeading')}
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="set-personality" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t('settings.personalityLabel')}
                  </label>
                  <select
                    id="set-personality"
                    value={settings.personality}
                    onChange={(e) =>
                      updateSettings({ personality: e.target.value as TutorPersonality })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {(
                      ['friendly', 'calm', 'encouraging', 'curious', 'socratic', 'direct', 'playful'] as TutorPersonality[]
                    ).map((p) => (
                      <option key={p} value={p}>
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-style" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t('settings.teachingStyleLabel')}
                  </label>
                  <select
                    id="set-style"
                    value={settings.teachingStyle}
                    onChange={(e) =>
                      updateSettings({ teachingStyle: e.target.value as TeachingStyle })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="conversational">Conversational</option>
                    <option value="step-by-step">Step-by-Step</option>
                    <option value="analogy-first">Analogy-First</option>
                    <option value="socratic">Socratic Questions</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-length" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t('settings.explanationLengthLabel')}
                  </label>
                  <select
                    id="set-length"
                    value={settings.explanationLength}
                    onChange={(e) =>
                      updateSettings({
                        explanationLength: e.target.value as ExplanationLength,
                      })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="concise">Concise (quick listening)</option>
                    <option value="balanced">Balanced (default)</option>
                    <option value="detailed">Detailed (with extra examples)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-difficulty" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t('settings.difficultyLabel')}
                  </label>
                  <select
                    id="set-difficulty"
                    value={settings.difficulty}
                    onChange={(e) =>
                      updateSettings({ difficulty: e.target.value as DifficultyLevel })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="beginner">{t('common.beginner')}</option>
                    <option value="intermediate">{t('common.intermediate')}</option>
                    <option value="advanced">{t('common.advanced')}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-format" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t('settings.responseFormatLabel')}
                  </label>
                  <select
                    id="set-format"
                    value={settings.responseFormat}
                    onChange={(e) =>
                      updateSettings({ responseFormat: e.target.value as ResponseFormat })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="prose">Voice-Friendly Prose</option>
                    <option value="structured">Structured Numbered Points</option>
                  </select>
                </div>
              </div>

              {/* Explicit Local Demonstration Tutor Engine Toggle (v2.3) */}
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {t('settings.preferDemoLabel')}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {t('settings.preferDemoDesc')}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.preferLocalDemoMode}
                    onChange={(e) => updateSettings({ preferLocalDemoMode: e.target.checked })}
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>
              </div>
            </section>
          )}

          {/* 3. VOICE */}
          {activeSection === 'voice' && (
            <section className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t('settings.voiceHeading')}
              </h2>

              <div className="space-y-3.5">
                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {t('settings.enableVoice')}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {t('settings.enableVoiceDesc')}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.voiceEnabled}
                    onChange={(e) => updateSettings({ voiceEnabled: e.target.checked })}
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {t('settings.autoSpeak')}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {t('settings.autoSpeakDesc')}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoSpeak}
                    onChange={(e) => updateSettings({ autoSpeak: e.target.checked })}
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {t('settings.voiceConfirmations')}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {t('settings.voiceConfirmationsDesc')}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.voiceConfirmationsEnabled}
                    onChange={(e) =>
                      updateSettings({ voiceConfirmationsEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {t('settings.handsFreeLabel')}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {t('settings.handsFreeDesc')}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.handsFreeMode}
                    onChange={(e) => updateSettings({ handsFreeMode: e.target.checked })}
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {t('settings.interruptionLabel')}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {t('settings.interruptionDesc')}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.allowVoiceInterruption}
                    onChange={(e) =>
                      updateSettings({ allowVoiceInterruption: e.target.checked })
                    }
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2 dark:border-slate-800">
                <div className="space-y-1.5">
                  <label htmlFor="set-input-mode" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t('settings.inputModeLabel')}
                  </label>
                  <select
                    id="set-input-mode"
                    value={settings.voiceInputMode}
                    onChange={(e) =>
                      updateSettings({ voiceInputMode: e.target.value as VoiceInputMode })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="tap">{t('voice.tapToSpeak')}</option>
                    <option value="push-to-talk">{t('voice.pushToTalk')}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                    <label htmlFor="set-speech-rate">{t('settings.speakingSpeed')}</label>
                    <span className="tabular-nums">{settings.speechRate.toFixed(2)}x</span>
                  </div>
                  <input
                    id="set-speech-rate"
                    type="range"
                    min={0.7}
                    max={1.5}
                    step={0.05}
                    value={settings.speechRate}
                    aria-valuetext={`${settings.speechRate.toFixed(2)}x`}
                    onChange={(e) =>
                      updateSettings({ speechRate: Number.parseFloat(e.target.value) })
                    }
                    className="mt-2 w-full accent-teal-700"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                    <label htmlFor="set-speech-pitch">{t('settings.speakingPitch')}</label>
                    <span className="tabular-nums">{settings.speechPitch.toFixed(2)}x</span>
                  </div>
                  <input
                    id="set-speech-pitch"
                    type="range"
                    min={0.7}
                    max={1.3}
                    step={0.05}
                    value={settings.speechPitch}
                    aria-valuetext={`${settings.speechPitch.toFixed(2)}x`}
                    onChange={(e) =>
                      updateSettings({ speechPitch: Number.parseFloat(e.target.value) })
                    }
                    className="mt-2 w-full accent-teal-700"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                    <label htmlFor="set-speech-volume">{t('settings.speakingVolume')}</label>
                    <span className="tabular-nums">{Math.round(settings.speechVolume * 100)}%</span>
                  </div>
                  <input
                    id="set-speech-volume"
                    type="range"
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    value={settings.speechVolume}
                    aria-valuetext={`${Math.round(settings.speechVolume * 100)} percent`}
                    onChange={(e) =>
                      updateSettings({ speechVolume: Number.parseFloat(e.target.value) })
                    }
                    className="mt-2 w-full accent-teal-700"
                  />
                </div>
              </div>

              {/* Browser Voice Picker & Real Voice Tester */}
              <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="min-w-[220px] flex-1 space-y-1.5">
                    <label htmlFor="set-voice-uri" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {t('settings.langTutorVoice')}: {currentVoiceLangMeta.name} (
                      {settings.tutorVoiceLanguage})
                    </label>
                    <select
                      id="set-voice-uri"
                      value={settings.preferredVoiceURI}
                      onChange={(e) => updateSettings({ preferredVoiceURI: e.target.value })}
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="">
                        Automatic 4-Tier Match ({matchingVoices.length})
                      </option>
                      {matchingVoices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={!voice.ttsSupported || !settings.voiceEnabled}
                    onClick={() =>
                      voice.testVoice(settings.tutorVoiceLanguage, settings.preferredVoiceURI)
                    }
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-45 whitespace-nowrap"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t('settings.testVoice')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!settings.voiceEnabled}
                    onClick={() => voice.testVoice('ta-IN')}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 disabled:opacity-45 whitespace-nowrap"
                  >
                    <Volume2 className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    <span>{t('settings.testTamilVoice')}</span>
                  </button>
                </div>

                {voice.voiceWarning && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    {voice.voiceWarning}
                  </p>
                )}

                {/* Audio & Tamil Voice Diagnostics Panel */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-800/50">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {t('settings.voiceDiagnosticsTitle')}
                  </p>
                  <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-slate-600 dark:text-slate-400">
                        {t('settings.diagBrowserVoices')}
                      </dt>
                      <dd className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                        {tamilDiagnostics.totalBrowserVoices}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-600 dark:text-slate-400">
                        {t('settings.diagTamilVoices')}
                      </dt>
                      <dd className="font-medium text-slate-800 dark:text-slate-200">
                        {tamilDiagnostics.tamilBrowserVoices.length > 0
                          ? tamilDiagnostics.tamilBrowserVoices
                              .map((v) => `${v.name} (${v.lang})`)
                              .join(', ')
                          : '0 (browser OS voice pack not installed)'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-600 dark:text-slate-400">
                        {t('settings.diagServerTts')}
                      </dt>
                      <dd className="font-medium text-slate-800 dark:text-slate-200">
                        {serverTtsConfigured
                          ? `${t('settings.diagConfigured')} (${serverTtsProvider})`
                          : t('settings.diagNotConfigured')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-600 dark:text-slate-400">
                        {t('settings.diagActiveTier')}
                      </dt>
                      <dd className="font-medium text-slate-800 dark:text-slate-200">
                        {tamilDiagnostics.resolvedBrowserTier}
                        {voice.activeProviderLabel ? ` · ${voice.activeProviderLabel}` : ''}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </section>
          )}

          {/* 4. LANGUAGES */}
          {activeSection === 'languages' && (
            <section className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t('settings.secLanguages')}
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t('languages.matrixTitle')}
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(
                  [
                    {
                      id: 'lang-explain',
                      label: t('settings.langExplain'),
                      desc: t('settings.langExplainDesc'),
                      key: 'explanationLanguage' as const,
                      allowNone: false,
                    },
                    {
                      id: 'lang-learning',
                      label: t('settings.langLearning'),
                      desc: t('settings.langLearningDesc'),
                      key: 'learningLanguage' as const,
                      allowNone: true,
                    },
                    {
                      id: 'lang-ui',
                      label: t('settings.langInterface'),
                      desc: t('settings.langInterfaceDesc'),
                      key: 'interfaceLanguage' as const,
                      allowNone: false,
                    },
                    {
                      id: 'lang-stt',
                      label: t('settings.langRecognition'),
                      desc: t('settings.langRecognitionDesc'),
                      key: 'recognitionLanguage' as const,
                      allowNone: false,
                    },
                    {
                      id: 'lang-tts',
                      label: t('settings.langTutorVoice'),
                      desc: t('settings.langTutorVoiceDesc'),
                      key: 'tutorVoiceLanguage' as const,
                      allowNone: false,
                    },
                  ] as const
                ).map((field) => (
                  <div key={field.id} className="space-y-1.5">
                    <label
                      htmlFor={field.id}
                      className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {field.label}
                    </label>
                    <select
                      id={field.id}
                      value={settings[field.key] ?? 'none'}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (field.key === 'learningLanguage') {
                          updateSettings({
                            learningLanguage: val === 'none' ? null : val,
                          });
                        } else {
                          updateSettings({ [field.key]: val });
                        }
                      }}
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {field.allowNone && <option value="none">{t('tutor.none')}</option>}
                      {LANGUAGE_OPTIONS.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.name} ({l.nativeName})
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {field.desc}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 5. LEARNING */}
          {activeSection === 'learning' && (
            <section className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t('settings.learningHeading')}
              </h2>

              <div className="max-w-md space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <label htmlFor="set-daily-minutes">Daily Learning Target</label>
                  <span className="tabular-nums">{settings.dailyGoalMinutes} minutes/day</span>
                </div>
                <input
                  id="set-daily-minutes"
                  type="range"
                  min={5}
                  max={90}
                  step={5}
                  value={settings.dailyGoalMinutes}
                  aria-valuetext={`${settings.dailyGoalMinutes} minutes per day`}
                  onChange={(e) =>
                    updateSettings({ dailyGoalMinutes: Number.parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-teal-700"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Preferred Subjects (Used for honest Home recommendations)
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUBJECT_OPTIONS.filter((s) => s.id !== 'any').map((subj) => {
                    const active = settings.preferredSubjects.includes(subj.id);
                    return (
                      <button
                        key={subj.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => togglePreferredSubject(subj.id)}
                        className={`min-h-[36px] cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {subj.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* 6. BLIND MODE */}
          {activeSection === 'blint' && (
            <section className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Blind Mode Defaults
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="set-blint-pers" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Default Blind Mode Personality
                  </label>
                  <select
                    id="set-blint-pers"
                    value={settings.blintPersonality}
                    onChange={(e) =>
                      updateSettings({
                        blintPersonality: e.target.value as TutorPersonality,
                      })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {(
                      ['socratic', 'calm', 'friendly', 'encouraging', 'curious', 'direct', 'playful'] as TutorPersonality[]
                    ).map((p) => (
                      <option key={p} value={p}>
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-blint-style" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Default Blind Mode Teaching Style
                  </label>
                  <select
                    id="set-blint-style"
                    value={settings.blintTeachingStyle}
                    onChange={(e) =>
                      updateSettings({
                        blintTeachingStyle: e.target.value as TeachingStyle,
                      })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="socratic">Interactive Q&A (Socratic)</option>
                    <option value="conversational">Conversational</option>
                    <option value="analogy-first">Analogy-First</option>
                    <option value="step-by-step">Step-by-Step</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      Auto-Speak in Blind Mode
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Read Blind Mode tutor responses aloud automatically.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.blintAutoSpeak}
                    onChange={(e) => updateSettings({ blintAutoSpeak: e.target.checked })}
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      Hands-Free Mode in Blind Mode
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Resume listening after each spoken Blind Mode response when initiated by voice.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.blintHandsFree}
                    onChange={(e) => updateSettings({ blintHandsFree: e.target.checked })}
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      Hide Sidebar in Blind Focus View
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Remove navigation chrome when entering Blind Mode for deeper concentration.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.blintDistractionFree}
                    onChange={(e) =>
                      updateSettings({ blintDistractionFree: e.target.checked })
                    }
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>
              </div>
            </section>
          )}

          {/* 7. ACCESSIBILITY */}
          {activeSection === 'accessibility' && (
            <section className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Accessibility Preferences
              </h2>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Text Size
                </span>
                <div className="grid max-w-md grid-cols-3 gap-2">
                  {(
                    [
                      { value: 'normal', label: 'Standard' },
                      { value: 'large', label: 'Large' },
                      { value: 'xlarge', label: 'Extra Large' },
                    ] as { value: TextScaleOption; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={settings.textScale === opt.value}
                      onClick={() => updateSettings({ textScale: opt.value })}
                      className={`min-h-[42px] cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold ${
                        settings.textScale === opt.value
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3.5">
                {[
                  {
                    key: 'reducedMotion' as const,
                    title: 'Reduce Motion',
                    desc: 'Disables voice orb breathing and UI transitions.',
                  },
                  {
                    key: 'highContrast' as const,
                    title: 'Higher Text Contrast',
                    desc: 'Increases primary ink contrast for easier reading.',
                  },
                  {
                    key: 'alwaysShowTranscripts' as const,
                    title: 'Always Show Live Speech Captions',
                    desc: 'Displays live interim recognized speech while speaking.',
                  },
                  {
                    key: 'enhancedFocus' as const,
                    title: 'Enhanced Keyboard Focus Outlines',
                    desc: 'Renders thicker focus rings for keyboard-only navigation.',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings[item.key]}
                      onChange={(e) => updateSettings({ [item.key]: e.target.checked })}
                      className="h-4 w-4 accent-teal-700"
                    />
                  </label>
                ))}
              </div>
            </section>
          )}

          {/* 8. PRIVACY */}
          {activeSection === 'privacy' && (
            <section className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t('settings.privacyHeading')}
              </h2>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600 space-y-2 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <p>
                  <strong className="text-slate-900 dark:text-white">Local-Only Storage:</strong>{' '}
                  Your conversations, settings, goals, and saved concepts are stored exclusively in
                  your browser’s localStorage. Speak2Learn does not require an account or upload
                  your history to a third-party database.
                </p>
                <p>
                  <strong className="text-slate-900 dark:text-white">Microphone Control:</strong>{' '}
                  The microphone never activates silently. Browser speech recognition runs only
                  after you press a speak button and grant browser microphone permission.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmAction('history')}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-red-400 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('settings.clearHistory')} ({conversations.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmAction('progress')}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-red-400 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('settings.resetLearning')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmAction('settings')}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('settings.restoreDefaults')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmAction('all')}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('settings.resetAll')}</span>
                </button>
              </div>
            </section>
          )}

          {/* 9. ABOUT */}
          {activeSection === 'about' && (
            <section className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t('settings.aboutTitle')}
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {t('settings.aboutBody')}
              </p>

              <dl className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 text-xs sm:grid-cols-2 dark:border-slate-800">
                <div>
                  <dt className="font-semibold text-slate-800 dark:text-slate-200">Tutor Backend</dt>
                  <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
                    {settings.preferLocalDemoMode
                      ? t('nav.modeDemo')
                      : serverMode === 'live'
                        ? `${t('nav.modeLive')} (${serverModel})`
                        : t('nav.modeDemo')}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-800 dark:text-slate-200">
                    Browser Voice Support
                  </dt>
                  <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
                    STT: {voice.sttSupported ? 'Supported' : 'Text fallback'} · TTS:{' '}
                    {voice.ttsSupported
                      ? `${voice.availableVoices.length} voices detected`
                      : 'Unavailable'}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-800 dark:text-slate-200">Stack</dt>
                  <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
                    React 19 · TypeScript · Tailwind CSS v4 · Express · Node.js 22 · Docker
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-800 dark:text-slate-200">Help & Tips</dt>
                  <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
                    Say “Explain in Tamil”, “Give me an example”, or “Quiz me” anytime during a
                    lesson.
                  </dd>
                </div>
              </dl>
            </section>
          )}
        </div>
      </div>

      {/* Confirmation Dialog for Destructive Privacy Actions */}
      {confirmAction && (
        <div
          ref={confirmDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-confirm-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h2
              id="settings-confirm-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              {t('dialogs.confirmAction')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {confirmAction === 'history'
                ? t('dialogs.clearHistoryBody', { count: conversations.length })
                : confirmAction === 'progress'
                  ? t('dialogs.resetProgressBody')
                  : confirmAction === 'all'
                    ? t('dialogs.resetAllBody')
                    : t('dialogs.resetSettingsBody')}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeConfirmDialog}
                className="min-h-[40px] cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction === 'history') clearAllConversations();
                  if (confirmAction === 'progress') resetLearningProgress();
                  if (confirmAction === 'settings') resetSettings();
                  if (confirmAction === 'all') {
                    clearAllConversations();
                    resetLearningProgress();
                    resetSettings();
                  }
                  setConfirmAction(null);
                }}
                className="min-h-[40px] cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                {t('common.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
