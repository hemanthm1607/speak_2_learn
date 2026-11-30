import { useCallback, useEffect, useRef, useState } from 'react';
import { getLanguageOption } from '../data/languages.ts';
import type { VoiceState } from '../types/tutor';
import {
  resolveBrowserVoice,
  unlockBrowserAudioContext,
  VoiceEngine,
  type SpeakSegment,
  type VoiceDiagnostics,
  type VoiceLike,
  type VoicePlaybackTier,
} from '../voice/voiceEngine.ts';

interface BrowserSpeechRecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionResultList {
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionResult;
}

interface BrowserSpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: BrowserSpeechRecognitionResultList;
}

interface BrowserSpeechRecognitionErrorEvent extends Event {
  readonly error: string;
  readonly message?: string;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
}

export interface UseVoiceAssistantOptions {
  voiceEnabled?: boolean;
  recognitionLang: string;
  speechRate: number;
  speechPitch?: number;
  speechVolume?: number;
  interfaceLanguage?: string;
  preferredVoiceURI?: string;
  handsFreeMode?: boolean;
  allowInterruption?: boolean;
  serverTtsConfigured?: boolean;
  serverTtsProvider?: string;
  onFinalTranscript: (transcript: string) => void;
}

export interface VoiceMatchResult {
  voice: SpeechSynthesisVoice | null;
  exactOrPrefixMatch: boolean;
  isPreferredOverride: boolean;
  tier?: VoicePlaybackTier;
}

export interface UseVoiceAssistantResult {
  sttSupported: boolean;
  ttsSupported: boolean;
  voiceState: VoiceState;
  isListening: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isLoadingAudio: boolean;
  speakingMessageId: string | null;
  activePlaybackTier: VoicePlaybackTier | null;
  activeProviderLabel: string | null;
  interimTranscript: string;
  voiceNotice: string | null;
  voiceWarning: string | null;
  availableVoices: SpeechSynthesisVoice[];
  hasNativeVoiceFor: (langCode: string) => boolean;
  getVoiceDiagnostics: (targetLang: string) => VoiceDiagnostics;
  startListening: (langOverride?: string) => void;
  stopListening: () => void;
  speakText: (
    text: string,
    langCode: string,
    messageId?: string,
    options?: { resumeHandsFreeAfter?: boolean }
  ) => void;
  speakSegments: (
    segments: SpeakSegment[],
    messageId?: string,
    options?: { resumeHandsFreeAfter?: boolean }
  ) => void;
  replayLastSpoken: () => void;
  pauseSpeaking: () => void;
  resumeSpeaking: () => void;
  stopSpeaking: (markInterrupted?: boolean) => void;
  testVoice: (langCode: string, voiceURI?: string) => void;
  clearVoiceNotice: () => void;
  setProcessingState: (processing: boolean) => void;
}

function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithSpeech;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

/**
 * Strict BCP-47 voice matcher backed by the centralized VoiceEngine resolver.
 * Preserves full backward compatibility while adding Tamil regional & safe name matching.
 * Never falsely claims an English voice is a native Tamil voice.
 */
export function selectBestVoiceForLanguage(
  voices: SpeechSynthesisVoice[],
  targetLang: string,
  preferredVoiceURI?: string
): VoiceMatchResult {
  const match = resolveBrowserVoice(
    voices as unknown as VoiceLike[],
    targetLang,
    preferredVoiceURI
  );
  return {
    voice: (match.voice as SpeechSynthesisVoice | null) ?? null,
    exactOrPrefixMatch: match.exactOrPrefixMatch,
    isPreferredOverride: match.isPreferredOverride,
    tier: match.tier,
  };
}

export function useVoiceAssistant({
  voiceEnabled = true,
  recognitionLang,
  speechRate,
  speechPitch = 1.0,
  speechVolume = 1.0,
  interfaceLanguage = 'en-US',
  preferredVoiceURI = '',
  handsFreeMode = false,
  allowInterruption = true,
  serverTtsConfigured = false,
  serverTtsProvider = 'none',
  onFinalTranscript,
}: UseVoiceAssistantOptions): UseVoiceAssistantResult {
  const sttSupported = getSpeechRecognitionConstructor() !== null;
  const browserTtsSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';
  const htmlAudioSupported = typeof window !== 'undefined' && typeof Audio !== 'undefined';
  // Audio playback is available whenever browser speech OR server TTS + HTMLAudio exists
  const ttsSupported = browserTtsSupported || (serverTtsConfigured && htmlAudioSupported);

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [wasInterrupted, setWasInterrupted] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [activePlaybackTier, setActivePlaybackTier] = useState<VoicePlaybackTier | null>(null);
  const [activeProviderLabel, setActiveProviderLabel] = useState<string | null>(null);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const submittedForTurnRef = useRef(false);
  const finalBufferRef = useRef('');
  const latestOnFinalRef = useRef(onFinalTranscript);
  const handsFreeTimerRef = useRef<number | null>(null);
  const interruptedTimerRef = useRef<number | null>(null);
  const handsFreeRef = useRef(handsFreeMode);
  const isSpeakingRef = useRef(false);
  const isPausedRef = useRef(false);
  const startListeningRef = useRef<(langOverride?: string) => void>(() => {});
  const sttSupportedRef = useRef(sttSupported);

  latestOnFinalRef.current = onFinalTranscript;
  handsFreeRef.current = handsFreeMode;
  isSpeakingRef.current = isSpeaking;
  isPausedRef.current = isPaused;
  sttSupportedRef.current = sttSupported;

  // Single authoritative VoiceEngine instance per hook lifecycle
  const voiceEngineRef = useRef<VoiceEngine | null>(null);
  if (!voiceEngineRef.current) {
    voiceEngineRef.current = new VoiceEngine({
      onStateChange: (state) => {
        isSpeakingRef.current = state.isSpeaking;
        isPausedRef.current = state.isPaused;
        setIsSpeaking(state.isSpeaking);
        setIsPaused(state.isPaused);
        setIsLoadingAudio(state.isLoadingAudio);
        setSpeakingMessageId(state.speakingMessageId);
        setActivePlaybackTier(state.activeTier);
        if (state.providerLabel) {
          setActiveProviderLabel(state.providerLabel);
        }
      },
      onWarning: (warning) => {
        setVoiceWarning(warning);
      },
      onComplete: ({ resumeHandsFreeAfter }) => {
        if (resumeHandsFreeAfter && handsFreeRef.current && sttSupportedRef.current) {
          if (handsFreeTimerRef.current !== null) {
            window.clearTimeout(handsFreeTimerRef.current);
          }
          handsFreeTimerRef.current = window.setTimeout(() => {
            if (handsFreeRef.current) {
              startListeningRef.current();
            }
          }, 650);
        }
      },
    });
  }

  // Subscribe to browser voice list changes (handles delayed voiceschanged cleanly)
  useEffect(() => {
    if (!browserTtsSupported) return;
    const synth = window.speechSynthesis;

    const loadVoices = () => {
      const loaded = synth.getVoices();
      if (loaded.length > 0) {
        setVoices(loaded);
      }
    };

    loadVoices();
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', loadVoices);
    } else {
      synth.onvoiceschanged = loadVoices;
    }

    return () => {
      if (typeof synth.removeEventListener === 'function') {
        synth.removeEventListener('voiceschanged', loadVoices);
      } else if (synth.onvoiceschanged === loadVoices) {
        synth.onvoiceschanged = null;
      }
    };
  }, [browserTtsSupported]);

  const clearTimers = useCallback(() => {
    if (handsFreeTimerRef.current !== null) {
      window.clearTimeout(handsFreeTimerRef.current);
      handsFreeTimerRef.current = null;
    }
    if (interruptedTimerRef.current !== null) {
      window.clearTimeout(interruptedTimerRef.current);
      interruptedTimerRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(
    (markInterrupted = false) => {
      const currentlySpeaking = isSpeakingRef.current || isPausedRef.current;
      clearTimers();
      voiceEngineRef.current?.stop();
      if (markInterrupted && currentlySpeaking) {
        setWasInterrupted(true);
        interruptedTimerRef.current = window.setTimeout(() => {
          setWasInterrupted(false);
          interruptedTimerRef.current = null;
        }, 1800);
      }
    },
    [clearTimers]
  );

  const pauseSpeaking = useCallback(() => {
    voiceEngineRef.current?.pause();
  }, []);

  const resumeSpeaking = useCallback(() => {
    voiceEngineRef.current?.resume();
  }, []);

  const cleanupRecognition = useCallback(() => {
    const active = recognitionRef.current;
    if (active) {
      active.onstart = null;
      active.onresult = null;
      active.onerror = null;
      active.onend = null;
      try {
        active.abort();
      } catch {
        // Ignore abort errors on already stopped instances
      }
      recognitionRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    clearTimers();
    const active = recognitionRef.current;
    if (active) {
      try {
        active.stop();
      } catch {
        cleanupRecognition();
      }
    }
    setIsListening(false);
  }, [cleanupRecognition, clearTimers]);

  const startListening = useCallback(
    (langOverride?: string) => {
      unlockBrowserAudioContext();
      if (!voiceEnabled) {
        setVoiceNotice(
          'Voice controls are currently disabled in Settings. Enable voice or type below.'
        );
        return;
      }

      setVoiceNotice(null);
      setPermissionDenied(false);

      const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
      if (!SpeechRecognitionCtor) {
        setVoiceNotice(
          'Voice input is not supported in this browser. Type your question below instead.'
        );
        return;
      }

      if (allowInterruption || isSpeakingRef.current || isPausedRef.current) {
        stopSpeaking(isSpeakingRef.current || isPausedRef.current);
      }
      cleanupRecognition();

      const recognition = new SpeechRecognitionCtor();
      recognition.lang = langOverride ?? recognitionLang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      submittedForTurnRef.current = false;
      finalBufferRef.current = '';
      setInterimTranscript('');

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceNotice(null);
        setPermissionDenied(false);
      };

      recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
        let interim = '';
        let finalChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalChunk += transcript;
          } else {
            interim += transcript;
          }
        }

        if (finalChunk) {
          finalBufferRef.current = `${finalBufferRef.current} ${finalChunk}`.trim();
        }

        const displayTranscript = `${finalBufferRef.current} ${interim}`.trim();
        setInterimTranscript(displayTranscript);
      };

      recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
        setIsListening(false);
        setInterimTranscript('');

        switch (event.error) {
          case 'not-allowed':
          case 'service-not-allowed':
            setPermissionDenied(true);
            setVoiceNotice(
              'Microphone access is blocked. Allow microphone permission in your browser settings, or type your question below.'
            );
            break;
          case 'no-speech':
            setVoiceNotice(
              'No speech was detected. Tap the microphone and speak clearly, or type below.'
            );
            break;
          case 'audio-capture':
            setVoiceNotice(
              'No microphone was detected on this device. You can type your question below.'
            );
            break;
          case 'network':
            setVoiceNotice(
              'Browser speech recognition could not connect right now. Try again or type below.'
            );
            break;
          case 'aborted':
            break;
          default:
            setVoiceNotice(
              'Voice recognition could not complete. Try speaking again or type your question below.'
            );
        }
        cleanupRecognition();
      };

      recognition.onend = () => {
        setIsListening(false);
        const captured = finalBufferRef.current.trim();
        setInterimTranscript('');
        cleanupRecognition();

        if (captured && !submittedForTurnRef.current) {
          submittedForTurnRef.current = true;
          latestOnFinalRef.current(captured);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        cleanupRecognition();
        setIsListening(false);
        setVoiceNotice(
          'Could not start microphone listening. Check browser permissions or type below.'
        );
      }
    },
    [allowInterruption, cleanupRecognition, recognitionLang, stopSpeaking, voiceEnabled]
  );

  startListeningRef.current = startListening;

  const hasNativeVoiceFor = useCallback(
    (langCode: string) => {
      const currentVoices =
        voices.length > 0
          ? voices
          : browserTtsSupported
            ? window.speechSynthesis.getVoices()
            : [];
      return selectBestVoiceForLanguage(currentVoices, langCode).exactOrPrefixMatch;
    },
    [browserTtsSupported, voices]
  );

  const getVoiceDiagnostics = useCallback(
    (targetLang: string): VoiceDiagnostics => {
      return (
        voiceEngineRef.current?.getDiagnostics(
          targetLang,
          serverTtsConfigured,
          serverTtsProvider,
          preferredVoiceURI
        ) ?? {
          browserSpeechSupported: browserTtsSupported,
          totalBrowserVoices: voices.length,
          tamilBrowserVoices: [],
          targetLanguage: targetLang,
          resolvedBrowserTier: 'offline-fallback',
          matchedVoiceName: null,
          matchedVoiceLang: null,
          serverTtsConfigured,
          serverTtsProvider,
          lastPlaybackTier: null,
          lastProviderLabel: null,
          lastError: null,
        }
      );
    },
    [browserTtsSupported, preferredVoiceURI, serverTtsConfigured, serverTtsProvider, voices.length]
  );

  const speakText = useCallback(
    (
      text: string,
      langCode: string,
      messageId?: string,
      options?: { resumeHandsFreeAfter?: boolean }
    ) => {
      if (!voiceEnabled) return;
      unlockBrowserAudioContext();
      clearTimers();

      void voiceEngineRef.current?.speak({
        text,
        languageCode: langCode,
        messageId,
        rate: speechRate,
        pitch: speechPitch,
        volume: speechVolume,
        preferredVoiceURI,
        interfaceLanguage,
        resumeHandsFreeAfter: options?.resumeHandsFreeAfter,
      });
    },
    [
      clearTimers,
      interfaceLanguage,
      preferredVoiceURI,
      speechPitch,
      speechRate,
      speechVolume,
      voiceEnabled,
    ]
  );

  const speakSegments = useCallback(
    (
      segments: SpeakSegment[],
      messageId?: string,
      options?: { resumeHandsFreeAfter?: boolean }
    ) => {
      if (!voiceEnabled || segments.length === 0) return;
      unlockBrowserAudioContext();
      clearTimers();

      void voiceEngineRef.current?.speakSegments(segments, {
        messageId,
        rate: speechRate,
        pitch: speechPitch,
        volume: speechVolume,
        preferredVoiceURI,
        interfaceLanguage,
        resumeHandsFreeAfter: options?.resumeHandsFreeAfter,
      });
    },
    [
      clearTimers,
      interfaceLanguage,
      preferredVoiceURI,
      speechPitch,
      speechRate,
      speechVolume,
      voiceEnabled,
    ]
  );

  const replayLastSpoken = useCallback(() => {
    if (!voiceEnabled) return;
    unlockBrowserAudioContext();
    clearTimers();
    void voiceEngineRef.current?.replayLast();
  }, [clearTimers, voiceEnabled]);

  const testVoice = useCallback(
    (langCode: string, voiceURI?: string) => {
      unlockBrowserAudioContext();
      clearTimers();
      const langMeta = getLanguageOption(langCode);
      void voiceEngineRef.current?.speak({
        text: langMeta.sampleSentence,
        languageCode: langCode,
        rate: speechRate,
        pitch: speechPitch,
        volume: speechVolume,
        preferredVoiceURI: voiceURI ?? preferredVoiceURI,
        interfaceLanguage,
      });
    },
    [clearTimers, interfaceLanguage, preferredVoiceURI, speechPitch, speechRate, speechVolume]
  );

  // Strictly run cleanup on actual unmount only
  const unmountCleanupRef = useRef(() => {
    cleanupRecognition();
    stopSpeaking(false);
  });
  unmountCleanupRef.current = () => {
    cleanupRecognition();
    stopSpeaking(false);
  };

  useEffect(() => {
    return () => {
      unmountCleanupRef.current();
    };
  }, []);

  const clearVoiceNotice = useCallback(() => {
    setVoiceNotice(null);
    setVoiceWarning(null);
    setPermissionDenied(false);
  }, []);

  const voiceState: VoiceState = permissionDenied
    ? 'permission-required'
    : voiceNotice
      ? 'error'
      : isListening
        ? 'listening'
        : isProcessing || isLoadingAudio
          ? 'generating'
          : isPaused
            ? 'paused'
            : isSpeaking
              ? 'speaking'
              : wasInterrupted
                ? 'interrupted'
                : 'idle';

  return {
    sttSupported,
    ttsSupported,
    voiceState,
    isListening,
    isSpeaking,
    isPaused,
    isLoadingAudio,
    speakingMessageId,
    activePlaybackTier,
    activeProviderLabel,
    interimTranscript,
    voiceNotice,
    voiceWarning,
    availableVoices: voices,
    hasNativeVoiceFor,
    getVoiceDiagnostics,
    startListening,
    stopListening,
    speakText,
    speakSegments,
    replayLastSpoken,
    pauseSpeaking,
    resumeSpeaking,
    stopSpeaking,
    testVoice,
    clearVoiceNotice,
    setProcessingState: setIsProcessing,
  };
}
