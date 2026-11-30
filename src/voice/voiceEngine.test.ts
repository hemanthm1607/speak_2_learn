import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ApiClientError } from '../services/apiClient.ts';
import type { TtsApiResponse } from '../types/tutor.ts';
import {
  prepareSpeechText,
  resolveBrowserVoice,
  splitSpeechChunks,
  VoiceEngine,
  waitForBrowserVoices,
  type AudioElementLike,
  type SpeechSynthesisLike,
  type SpeechSynthesisUtteranceLike,
  type VoiceLike,
  type VoicePlaybackTier,
} from './voiceEngine.ts';

interface MockUtterance extends SpeechSynthesisUtteranceLike {
  readonly id: number;
}

function createMockSynthesis(options?: {
  voices?: VoiceLike[];
  autoComplete?: boolean;
  failWithError?: string;
  hangForever?: boolean;
}) {
  let voices = options?.voices ? [...options.voices] : [];
  const listeners = new Set<() => void>();
  const spoken: MockUtterance[] = [];
  let utteranceCounter = 0;
  let cancelCount = 0;
  let pauseCount = 0;
  let resumeCount = 0;

  const synth: SpeechSynthesisLike & {
    setVoices: (next: VoiceLike[]) => void;
    spoken: MockUtterance[];
    getCounts: () => { cancelCount: number; pauseCount: number; resumeCount: number };
    finishLast: () => void;
  } = {
    speaking: false,
    pending: false,
    paused: false,
    spoken,
    getVoices: () => voices,
    setVoices: (next: VoiceLike[]) => {
      voices = [...next];
      for (const listener of listeners) listener();
      if (typeof synth.onvoiceschanged === 'function') synth.onvoiceschanged();
    },
    getCounts: () => ({ cancelCount, pauseCount, resumeCount }),
    finishLast: () => {
      const last = spoken[spoken.length - 1];
      if (!last) return;
      synth.speaking = false;
      last.onend?.();
    },
    speak: (utterance: SpeechSynthesisUtteranceLike) => {
      spoken.push(utterance as MockUtterance);
      synth.speaking = true;
      synth.paused = false;

      if (options?.hangForever) {
        return;
      }

      queueMicrotask(() => {
        if (!synth.speaking) return;
        utterance.onstart?.();
        if (options?.failWithError) {
          synth.speaking = false;
          utterance.onerror?.({ error: options.failWithError });
          return;
        }
        if (options?.autoComplete !== false) {
          synth.speaking = false;
          utterance.onend?.();
        }
      });
    },
    cancel: () => {
      cancelCount += 1;
      synth.speaking = false;
      synth.pending = false;
      synth.paused = false;
    },
    pause: () => {
      pauseCount += 1;
      synth.paused = true;
    },
    resume: () => {
      resumeCount += 1;
      synth.paused = false;
    },
    addEventListener: (_event: string, listener: () => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_event: string, listener: () => void) => {
      listeners.delete(listener);
    },
    onvoiceschanged: null,
  };

  const createUtterance = (text: string): MockUtterance => ({
    id: ++utteranceCounter,
    text,
    lang: '',
    rate: 1,
    pitch: 1,
    volume: 1,
    voice: null,
    onstart: null,
    onend: null,
    onerror: null,
  });

  return { synth, createUtterance };
}

function createMockAudioFactory(options?: {
  autoEnd?: boolean;
  rejectPlayWith?: Error;
  triggerOnError?: boolean;
}) {
  const created: Array<
    AudioElementLike & { playCalls: number; pauseCalls: number; triggerEnd: () => void }
  > = [];

  const createAudioElement = () => {
    const audio: AudioElementLike & {
      playCalls: number;
      pauseCalls: number;
      triggerEnd: () => void;
    } = {
      src: '',
      playbackRate: 1,
      volume: 1,
      paused: true,
      currentTime: 0,
      playCalls: 0,
      pauseCalls: 0,
      onplay: null,
      onended: null,
      onerror: null,
      triggerEnd: () => {
        audio.paused = true;
        audio.onended?.();
      },
      play: () => {
        audio.playCalls += 1;
        if (options?.rejectPlayWith) {
          return Promise.reject(options.rejectPlayWith);
        }
        audio.paused = false;
        audio.onplay?.();
        if (options?.triggerOnError) {
          queueMicrotask(() => audio.onerror?.());
        } else if (options?.autoEnd !== false) {
          queueMicrotask(() => {
            if (!audio.paused) {
              audio.paused = true;
              audio.onended?.();
            }
          });
        }
        return Promise.resolve();
      },
      pause: () => {
        audio.pauseCalls += 1;
        audio.paused = true;
      },
    };
    created.push(audio);
    return audio;
  };

  return { created, createAudioElement };
}

const SAMPLE_WAV_BASE64 = Buffer.from('RIFF....WAVEfmt ').toString('base64');

describe('Speak2Learn v2.4 Centralized Voice Engine (4-Tier Tamil & Multilingual TTS)', () => {
  it('1. Selects native Tamil (ta-IN) browser voice as Tier 1 and speaks Tamil text cleanly', async () => {
    const tamilVoice: VoiceLike = {
      name: 'Microsoft Pallavi Online (Natural) - Tamil (India)',
      lang: 'ta-IN',
      voiceURI: 'ta-in-pallavi',
      localService: false,
    };
    const { synth, createUtterance } = createMockSynthesis({
      voices: [
        { name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' },
        tamilVoice,
      ],
    });

    const completions: VoicePlaybackTier[] = [];
    const warnings: Array<string | null> = [];
    const engine = new VoiceEngine(
      {
        onWarning: (w) => warnings.push(w),
        onComplete: (m) => completions.push(m.tier),
      },
      {
        getSynthesis: () => synth,
        createUtterance,
        cancelDelayMs: 0,
      }
    );

    const tier = await engine.speak({
      text: 'இயற்பியல் என்பது பொருள் மற்றும் ஆற்றல் பற்றிய அறிவியல்.',
      languageCode: 'ta-IN',
      messageId: 'msg-1',
      rate: 0.95,
      pitch: 1.05,
      volume: 0.9,
    });

    assert.equal(tier, 'native-browser');
    assert.equal(completions[0], 'native-browser');
    assert.equal(warnings.filter(Boolean).length, 0);
    assert.equal(synth.spoken.length, 1);
    assert.equal(synth.spoken[0].voice?.voiceURI, 'ta-in-pallavi');
    assert.equal(synth.spoken[0].lang, 'ta-IN');
    assert.equal(synth.spoken[0].rate, 0.95);
    assert.equal(synth.spoken[0].pitch, 1.05);
    assert.equal(synth.spoken[0].volume, 0.9);
  });

  it('2. Normalizes and matches regional Tamil voice tags (ta, ta-LK, ta-MY, ta_IN)', () => {
    const lkMatch = resolveBrowserVoice(
      [{ name: 'Tamil Sri Lanka', lang: 'ta-LK', voiceURI: 'ta-lk' }],
      'ta-IN'
    );
    assert.equal(lkMatch.tier, 'native-browser');
    assert.equal(lkMatch.voice?.voiceURI, 'ta-lk');

    const underscoreMatch = resolveBrowserVoice(
      [{ name: 'Android Tamil', lang: 'ta_IN', voiceURI: 'ta-android' }],
      'ta-IN'
    );
    assert.equal(underscoreMatch.tier, 'native-browser');
    assert.equal(underscoreMatch.voice?.voiceURI, 'ta-android');

    const baseMatch = resolveBrowserVoice(
      [{ name: 'Valluvar', lang: 'ta', voiceURI: 'ta-base' }],
      'ta-IN'
    );
    assert.equal(baseMatch.tier, 'native-browser');
    assert.equal(baseMatch.voice?.voiceURI, 'ta-base');
  });

  it('3. Selects verified multilingual neural browser voice as Tier 2 and NEVER mislabels plain English voices as Tamil', () => {
    const englishOnly: VoiceLike[] = [
      { name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' },
      { name: 'Samantha', lang: 'en-US', voiceURI: 'samantha' },
      { name: 'Microsoft David', lang: 'en-US', voiceURI: 'david' },
    ];
    const resolvedEnglish = resolveBrowserVoice(englishOnly, 'ta-IN');
    assert.equal(resolvedEnglish.voice, null);
    assert.equal(resolvedEnglish.tier, 'server-tts');

    const withMultilingual: VoiceLike[] = [
      ...englishOnly,
      {
        name: 'Microsoft Ava Multilingual Online (Natural) - English (United States)',
        lang: 'en-US',
        voiceURI: 'ava-multilingual',
      },
    ];
    const resolvedMulti = resolveBrowserVoice(withMultilingual, 'ta-IN');
    assert.equal(resolvedMulti.tier, 'multilingual-browser');
    assert.equal(resolvedMulti.voice?.voiceURI, 'ava-multilingual');
  });

  it('4. Routes missing Tamil browser voice automatically to Tier 3 Server TTS, plays audio, and serves Replay from client cache', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' }],
    });
    const audioFactory = createMockAudioFactory({ autoEnd: true });
    let serverCalls = 0;
    const revokedUrls: string[] = [];

    const engine = new VoiceEngine(
      {},
      {
        getSynthesis: () => synth,
        createUtterance,
        createAudioElement: audioFactory.createAudioElement,
        createObjectURL: () => `blob:mock-${audioFactory.created.length + 1}`,
        revokeObjectURL: (url) => revokedUrls.push(url),
        synthesizeServerSpeech: async (payload): Promise<TtsApiResponse> => {
          serverCalls += 1;
          assert.equal(payload.languageCode, 'ta-IN');
          return {
            audioBase64: SAMPLE_WAV_BASE64,
            mimeType: 'audio/wav',
            provider: 'gemini-tts',
            voiceName: 'Aoede',
            languageCode: 'ta-IN',
            cached: false,
          };
        },
        cancelDelayMs: 0,
      }
    );

    const tier1 = await engine.speak({
      text: 'இயற்பியல் (Physics) என்பது இயற்கையின் விதிகளைப் படிக்கும் அறிவியல்.',
      languageCode: 'ta-IN',
      messageId: 'physics-ta-1',
      rate: 1.1,
      volume: 0.85,
    });

    assert.equal(tier1, 'server-tts');
    assert.equal(serverCalls, 1);
    assert.equal(synth.spoken.length, 0);
    assert.equal(audioFactory.created.length, 1);
    assert.equal(audioFactory.created[0].playbackRate, 1.1);
    assert.equal(audioFactory.created[0].volume, 0.85);
    assert.equal(revokedUrls.length, 1);

    // Replay should hit client-side cache without calling server TTS again
    const replayTier = await engine.replayLast();
    assert.equal(replayTier, 'server-tts');
    assert.equal(serverCalls, 1);
    assert.equal(audioFactory.created.length, 2);
  });

  it('5. Falls back honestly to Tier 4 Offline Fallback when browser has no Tamil voice AND server TTS is unconfigured (never hangs in Speaking)', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' }],
    });

    const states: Array<{ isSpeaking: boolean; isLoadingAudio: boolean }> = [];
    let finalWarning: string | null = null;

    const engine = new VoiceEngine(
      {
        onStateChange: (s) =>
          states.push({ isSpeaking: s.isSpeaking, isLoadingAudio: s.isLoadingAudio }),
        onWarning: (w) => {
          finalWarning = w;
        },
      },
      {
        getSynthesis: () => synth,
        createUtterance,
        synthesizeServerSpeech: async () => {
          throw new ApiClientError({
            kind: 'http-error',
            status: 503,
            code: 'TTS_PROVIDER_UNCONFIGURED',
            message: 'Server TTS provider not configured.',
          });
        },
        cancelDelayMs: 0,
      }
    );

    const tier = await engine.speak({
      text: 'இயற்பியல் என்பது பொருள் மற்றும் ஆற்றல் பற்றிய அறிவியல்.',
      languageCode: 'ta-IN',
      messageId: 'msg-offline',
    });

    assert.equal(tier, 'offline-fallback');
    assert.equal(synth.spoken.length, 0);
    assert.equal(states.at(-1)?.isSpeaking, false);
    assert.equal(states.at(-1)?.isLoadingAudio, false);
    assert.ok(finalWarning && /Tamil/i.test(finalWarning));
    assert.ok(finalWarning && /GEMINI_API_KEY|voice pack/i.test(finalWarning));
  });

  it('6. Waits for delayed voiceschanged event to discover cold-start Tamil voices', async () => {
    const { synth } = createMockSynthesis({ voices: [] });

    setTimeout(() => {
      synth.setVoices([
        { name: 'Google தமிழ்', lang: 'ta-IN', voiceURI: 'google-ta-in' },
      ]);
    }, 25);

    const voices = await waitForBrowserVoices(synth, 300);
    assert.equal(voices.length, 1);
    assert.equal(voices[0].lang, 'ta-IN');
  });

  it('7. Supports Pause, Resume, and Stop cleanly for both browser synthesis and server-TTS audio', async () => {
    // 7a. Browser synthesis pause/resume/stop
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'Tamil Voice', lang: 'ta-IN', voiceURI: 'ta-1' }],
      autoComplete: false,
    });
    const browserEngine = new VoiceEngine(
      {},
      { getSynthesis: () => synth, createUtterance, cancelDelayMs: 0 }
    );

    const browserPromise = browserEngine.speak({
      text: 'வணக்கம் நண்பா.',
      languageCode: 'ta-IN',
      messageId: 'm-browser',
    });
    await new Promise((r) => setTimeout(r, 15));

    assert.equal(browserEngine.pause(), true);
    assert.equal(synth.paused, true);
    assert.equal(browserEngine.resume(), true);
    assert.equal(synth.paused, false);
    browserEngine.stop();
    synth.finishLast();
    await browserPromise;

    // 7b. Server TTS HTMLAudioElement pause/resume/stop
    const noTamil = createMockSynthesis({
      voices: [{ name: 'English', lang: 'en-US', voiceURI: 'en' }],
    });
    const audioFactory = createMockAudioFactory({ autoEnd: false });
    const serverEngine = new VoiceEngine(
      {},
      {
        getSynthesis: () => noTamil.synth,
        createUtterance: noTamil.createUtterance,
        createAudioElement: audioFactory.createAudioElement,
        createObjectURL: () => 'blob:mock-pause',
        revokeObjectURL: () => {},
        synthesizeServerSpeech: async () => ({
          audioBase64: SAMPLE_WAV_BASE64,
          mimeType: 'audio/wav',
          provider: 'gemini-tts',
          voiceName: 'Aoede',
          languageCode: 'ta-IN',
          cached: false,
        }),
        cancelDelayMs: 0,
      }
    );

    const serverPromise = serverEngine.speak({
      text: 'வணக்கம்.',
      languageCode: 'ta-IN',
      messageId: 'm-server',
    });
    await new Promise((r) => setTimeout(r, 15));

    assert.equal(serverEngine.pause(), true);
    assert.equal(audioFactory.created[0].paused, true);
    assert.equal(serverEngine.resume(), true);
    assert.equal(audioFactory.created[0].paused, false);
    audioFactory.created[0].triggerEnd();
    assert.equal(await serverPromise, 'server-tts');
  });

  it('8. Rapid double-click Listen cancels the first session cleanly without overlapping audio', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'Tamil Voice', lang: 'ta-IN', voiceURI: 'ta-1' }],
      autoComplete: true,
    });
    const completions: number[] = [];
    const engine = new VoiceEngine(
      { onComplete: (m) => completions.push(m.sessionId) },
      { getSynthesis: () => synth, createUtterance, cancelDelayMs: 25 }
    );

    const p1 = engine.speak({ text: 'முதல் வாக்கியம்.', languageCode: 'ta-IN' });
    const p2 = engine.speak({ text: 'இரண்டாவது வாக்கியம்.', languageCode: 'ta-IN' });

    const [, secondTier] = await Promise.all([p1, p2]);
    assert.equal(secondTier, 'native-browser');
    assert.equal(completions.length, 1);
    assert.equal(synth.spoken.length, 1);
    assert.equal(synth.spoken[0].text, 'இரண்டாவது வாக்கியம்.');
  });

  it('9. Handles empty/whitespace text safely without calling browser or server TTS', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'Tamil Voice', lang: 'ta-IN', voiceURI: 'ta-1' }],
    });
    let serverCalled = false;
    const engine = new VoiceEngine(
      {},
      {
        getSynthesis: () => synth,
        createUtterance,
        synthesizeServerSpeech: async () => {
          serverCalled = true;
          throw new Error('Should not be called');
        },
        cancelDelayMs: 0,
      }
    );

    const tier = await engine.speak({ text: '   \n\t  ', languageCode: 'ta-IN' });
    assert.equal(tier, 'offline-fallback');
    assert.equal(synth.spoken.length, 0);
    assert.equal(serverCalled, false);
  });

  it('10. Normalizes Tamil Unicode (NFC), cleans markdown, and preserves mixed Tamil/English phrasing', () => {
    const raw = '**இயற்பியல் (Physics)** — `F = ma`!\n\n- பொருள் மற்றும் ஆற்றல் பற்றிப் படிக்கும் அறிவியல்.';
    const prepared = prepareSpeechText(raw);
    assert.doesNotMatch(prepared, /\*\*|`/);
    assert.match(prepared, /இயற்பியல், Physics,/);
    assert.match(prepared, /F = ma/);

    const longTamil =
      'இயற்பியல் என்பது பொருள் மற்றும் ஆற்றல் பற்றிய அறிவியல். ' +
      'ஈர்ப்பு விசை பூமியில் அனைத்தையும் கீழே இழுக்கிறது. ' +
      'நியூட்டனின் விதிகள் இயக்கத்தை விளக்குகின்றன. ' +
      'ஒளி மற்றும் ஒலி அலைகளாகப் பயணிக்கின்றன.';
    const chunks = splitSpeechChunks(longTamil, 110);
    assert.ok(chunks.length >= 2);
    for (const chunk of chunks) {
      assert.ok(chunk.length <= 120);
      assert.equal(chunk, chunk.normalize('NFC'));
    }
  });

  it('11. Browser speech onerror mid-playback falls back cleanly to Tier 3 Server TTS', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'Broken Tamil Voice', lang: 'ta-IN', voiceURI: 'broken-ta' }],
      failWithError: 'synthesis-failed',
    });
    const audioFactory = createMockAudioFactory({ autoEnd: true });

    const engine = new VoiceEngine(
      {},
      {
        getSynthesis: () => synth,
        createUtterance,
        createAudioElement: audioFactory.createAudioElement,
        createObjectURL: () => 'blob:fallback-audio',
        revokeObjectURL: () => {},
        synthesizeServerSpeech: async () => ({
          audioBase64: SAMPLE_WAV_BASE64,
          mimeType: 'audio/wav',
          provider: 'gemini-tts',
          voiceName: 'Aoede',
          languageCode: 'ta-IN',
          cached: false,
        }),
        cancelDelayMs: 0,
      }
    );

    const tier = await engine.speak({
      text: 'இயற்பியல் அறிவியல்.',
      languageCode: 'ta-IN',
    });

    assert.equal(tier, 'server-tts');
    assert.equal(synth.spoken.length, 1);
    assert.equal(audioFactory.created.length, 1);
  });

  it('12. Chunk watchdog prevents stuck Speaking state when browser utterance never fires onend', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'Stuck Tamil Voice', lang: 'ta-IN', voiceURI: 'stuck-ta' }],
      hangForever: true,
    });
    const states: boolean[] = [];

    const engine = new VoiceEngine(
      { onStateChange: (s) => states.push(s.isSpeaking) },
      {
        getSynthesis: () => synth,
        createUtterance,
        synthesizeServerSpeech: async () => {
          throw new ApiClientError({
            kind: 'http-error',
            status: 503,
            code: 'TTS_PROVIDER_UNCONFIGURED',
            message: 'Unconfigured',
          });
        },
        chunkWatchdogMs: 40,
        cancelDelayMs: 0,
      }
    );

    const tier = await engine.speak({
      text: 'வணக்கம்.',
      languageCode: 'ta-IN',
    });

    assert.equal(tier, 'offline-fallback');
    assert.equal(states.at(-1), false);
  });

  it('13. Handles browser autoplay restriction (NotAllowedError) cleanly without throwing', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'English', lang: 'en-US', voiceURI: 'en' }],
    });
    const autoplayErr = Object.assign(new Error('play() failed because user did not interact'), {
      name: 'NotAllowedError',
    });
    const audioFactory = createMockAudioFactory({ rejectPlayWith: autoplayErr });
    let warning: string | null = null;

    const engine = new VoiceEngine(
      { onWarning: (w) => { warning = w; } },
      {
        getSynthesis: () => synth,
        createUtterance,
        createAudioElement: audioFactory.createAudioElement,
        createObjectURL: () => 'blob:autoplay-test',
        revokeObjectURL: () => {},
        synthesizeServerSpeech: async () => ({
          audioBase64: SAMPLE_WAV_BASE64,
          mimeType: 'audio/wav',
          provider: 'gemini-tts',
          voiceName: 'Aoede',
          languageCode: 'ta-IN',
          cached: false,
        }),
        cancelDelayMs: 0,
      }
    );

    const tier = await engine.speak({ text: 'வணக்கம்.', languageCode: 'ta-IN' });
    assert.equal(tier, 'offline-fallback');
    assert.ok(warning && /autoplay/i.test(warning));
  });

  it('14. Reports accurate Tamil voice diagnostics for both native-present and server-only states', () => {
    const { synth } = createMockSynthesis({
      voices: [
        { name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' },
        { name: 'Microsoft Pallavi', lang: 'ta-IN', voiceURI: 'pallavi' },
      ],
    });
    const engineWithTamil = new VoiceEngine({}, { getSynthesis: () => synth });
    const d1 = engineWithTamil.getDiagnostics('ta-IN', false, 'none');
    assert.equal(d1.browserSpeechSupported, true);
    assert.equal(d1.totalBrowserVoices, 2);
    assert.equal(d1.tamilBrowserVoices.length, 1);
    assert.equal(d1.resolvedBrowserTier, 'native-browser');
    assert.equal(d1.matchedVoiceName, 'Microsoft Pallavi');

    const { synth: noTamilSynth } = createMockSynthesis({
      voices: [{ name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' }],
    });
    const engineNoTamil = new VoiceEngine({}, { getSynthesis: () => noTamilSynth });
    const d2 = engineNoTamil.getDiagnostics('ta-IN', true, 'gemini-tts');
    assert.equal(d2.tamilBrowserVoices.length, 0);
    assert.equal(d2.resolvedBrowserTier, 'server-tts');
    assert.equal(d2.serverTtsConfigured, true);

    const d3 = engineNoTamil.getDiagnostics('ta-IN', false, 'none');
    assert.equal(d3.resolvedBrowserTier, 'offline-fallback');
  });

  it('15. Respects explicit preferredVoiceURI only when language-compatible (rejects incompatible English URI for Tamil)', () => {
    const voices: VoiceLike[] = [
      { name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' },
      { name: 'Microsoft Valluvar', lang: 'ta-IN', voiceURI: 'ta-valluvar' },
    ];
    const ignored = resolveBrowserVoice(voices, 'ta-IN', 'en-us');
    assert.equal(ignored.tier, 'native-browser');
    assert.equal(ignored.voice?.voiceURI, 'ta-valluvar');
    assert.equal(ignored.isPreferredOverride, false);

    const honored = resolveBrowserVoice(voices, 'ta-IN', 'ta-valluvar');
    assert.equal(honored.voice?.voiceURI, 'ta-valluvar');
    assert.equal(honored.isPreferredOverride, true);
  });

  it('16. Works even when browser window.speechSynthesis is completely absent (null) by routing directly to Server TTS', async () => {
    const audioFactory = createMockAudioFactory({ autoEnd: true });
    const engine = new VoiceEngine(
      {},
      {
        getSynthesis: () => null,
        createAudioElement: audioFactory.createAudioElement,
        createObjectURL: () => 'blob:no-synth',
        revokeObjectURL: () => {},
        synthesizeServerSpeech: async () => ({
          audioBase64: SAMPLE_WAV_BASE64,
          mimeType: 'audio/wav',
          provider: 'google-cloud-tts',
          voiceName: 'ta-IN-Standard-A',
          languageCode: 'ta-IN',
          cached: false,
        }),
        cancelDelayMs: 0,
      }
    );

    const tier = await engine.speak({ text: 'வணக்கம் தமிழ்.', languageCode: 'ta-IN' });
    assert.equal(tier, 'server-tts');
    assert.equal(audioFactory.created.length, 1);
  });

  it('17. Switches cleanly between English (Tier 1) and Tamil (Tier 3 Server TTS) in alternating turns', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' }],
    });
    const audioFactory = createMockAudioFactory({ autoEnd: true });
    const engine = new VoiceEngine(
      {},
      {
        getSynthesis: () => synth,
        createUtterance,
        createAudioElement: audioFactory.createAudioElement,
        createObjectURL: () => 'blob:mixed-turns',
        revokeObjectURL: () => {},
        synthesizeServerSpeech: async () => ({
          audioBase64: SAMPLE_WAV_BASE64,
          mimeType: 'audio/wav',
          provider: 'gemini-tts',
          voiceName: 'Aoede',
          languageCode: 'ta-IN',
          cached: false,
        }),
        cancelDelayMs: 0,
      }
    );

    const enTier = await engine.speak({ text: 'Physics studies matter and energy.', languageCode: 'en-US' });
    assert.equal(enTier, 'native-browser');
    assert.equal(synth.spoken.length, 1);

    const taTier = await engine.speak({ text: 'இயற்பியல் என்பது பொருள் மற்றும் ஆற்றல் பற்றிய அறிவியல்.', languageCode: 'ta-IN' });
    assert.equal(taTier, 'server-tts');
    assert.equal(audioFactory.created.length, 1);
  });

  it('18. Preserves playback across Pause longer than chunkWatchdogMs and resumes cleanly without timing out', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' }],
      autoComplete: false,
    });
    const states: Array<{ isSpeaking: boolean; isPaused: boolean }> = [];
    const engine = new VoiceEngine(
      {
        onStateChange: (s) => states.push({ isSpeaking: s.isSpeaking, isPaused: s.isPaused }),
      },
      {
        getSynthesis: () => synth,
        createUtterance,
        cancelDelayMs: 0,
        chunkWatchdogMs: 60,
      }
    );

    const speakPromise = engine.speak({
      text: 'This is a long spoken sentence that will be paused and resumed cleanly.',
      languageCode: 'en-US',
      messageId: 'pause-watchdog-test',
    });

    await new Promise((r) => setTimeout(r, 10));
    engine.pause();
    assert.equal(states.at(-1)?.isPaused, true);

    // Stay paused LONGER than chunkWatchdogMs (60ms) — watchdog must NOT fire while paused!
    await new Promise((r) => setTimeout(r, 110));
    assert.equal(states.at(-1)?.isPaused, true);

    engine.resume();
    assert.equal(states.at(-1)?.isPaused, false);
    assert.equal(states.at(-1)?.isSpeaking, true);

    // Finish utterance cleanly
    synth.spoken[0]?.onend?.();
    const tier = await speakPromise;
    assert.equal(tier, 'native-browser');
    assert.equal(states.at(-1)?.isSpeaking, false);
  });

  it('19. Plays multi-language segments sequentially without overlap via speakSegments()', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [
        { name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' },
        { name: 'Microsoft Pallavi', lang: 'ta-IN', voiceURI: 'ta-pallavi' },
      ],
      autoComplete: true,
    });
    const engine = new VoiceEngine(
      {},
      { getSynthesis: () => synth, createUtterance, cancelDelayMs: 0 }
    );

    const tier = await engine.speakSegments(
      [
        { text: 'Welcome to Explore Learning.', languageCode: 'en-US' },
        { text: 'இயற்பியல் மற்றும் அறிவியல்.', languageCode: 'ta-IN' },
      ],
      { messageId: '__page_reader__' }
    );

    assert.equal(tier, 'native-browser');
    assert.equal(synth.spoken.length, 2);
    assert.equal(synth.spoken[0].lang, 'en-US');
    assert.equal(synth.spoken[0].voice?.voiceURI, 'en-us');
    assert.equal(synth.spoken[1].lang, 'ta-IN');
    assert.equal(synth.spoken[1].voice?.voiceURI, 'ta-pallavi');
  });

  it('20. Splits long server-TTS texts (>1200 chars) into sequential chunks instead of truncating', async () => {
    const { synth, createUtterance } = createMockSynthesis({
      voices: [{ name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' }],
    });
    const audioFactory = createMockAudioFactory({ autoEnd: true });
    const receivedChunks: string[] = [];

    const engine = new VoiceEngine(
      {},
      {
        getSynthesis: () => synth,
        createUtterance,
        createAudioElement: audioFactory.createAudioElement,
        createObjectURL: () => `blob:long-${audioFactory.created.length + 1}`,
        revokeObjectURL: () => {},
        synthesizeServerSpeech: async (payload): Promise<TtsApiResponse> => {
          receivedChunks.push(payload.text);
          return {
            audioBase64: SAMPLE_WAV_BASE64,
            mimeType: 'audio/wav',
            provider: 'gemini-tts',
            voiceName: 'Aoede',
            languageCode: 'ta-IN',
            cached: false,
          };
        },
        cancelDelayMs: 0,
      }
    );

    const longTamilText = Array.from(
      { length: 24 },
      (_, i) => `பகுதி ${i + 1}: ஈர்ப்பு விசை என்பது நிறை கொண்ட அனைத்துப் பொருட்களுக்கும் இடையே செயல்படும் இயற்கை விசையாகும்.`
    ).join(' ');
    assert.ok(longTamilText.length > 1500);

    const tier = await engine.speak({
      text: longTamilText,
      languageCode: 'ta-IN',
      messageId: 'long-server-tts',
    });

    assert.equal(tier, 'server-tts');
    assert.ok(receivedChunks.length >= 2, `Expected >=2 chunks, got ${receivedChunks.length}`);
    assert.ok(
      receivedChunks.every((c) => c.length <= 1000),
      'Every chunk should fit safely within server TTS payload limits'
    );
    assert.match(receivedChunks.join(' '), /பகுதி 24:/);
  });
});

