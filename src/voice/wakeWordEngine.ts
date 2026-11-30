export type WakeWordSensitivity = 'strict' | 'balanced' | 'relaxed';

export const DEFAULT_WAKE_WORD = 'Hey Speak2Learn';

export const WAKE_WORD_PRESETS: readonly string[] = [
  'Hey Speak2Learn',
  'Hey Tutor',
  'Hey Guru',
  'Vanakkam Tutor',
] as const;

export interface WakeWordValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export interface WakeWordDetectionResult {
  detected: boolean;
  matchedPhrase: string | null;
  trailingCommand: string;
  confidence: number;
}

export interface DetectWakeWordOptions {
  customPhrase?: string;
  sensitivity?: WakeWordSensitivity;
  includeBuiltInAliases?: boolean;
}

const BUILTIN_WAKE_ALIASES: readonly string[] = [
  'hey speak2learn',
  'ok speak2learn',
  'okay speak2learn',
  'hi speak2learn',
];

function normalizeForWakeMatch(raw: string): string {
  return raw
    .normalize('NFC')
    .toLowerCase()
    .replace(/[“”„"‘’`.,!?;:()[\]{}]/g, ' ')
    .replace(/\bspeak\s*(?:to|2|two)\s*learn\b/gi, 'speak2learn')
    .replace(/\bspeek\s*(?:to|2|two)?\s*learn\b/gi, 'speak2learn')
    .replace(/\bhey\s+speak\s+learn\b/gi, 'hey speak2learn')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateWakeWordPhrase(raw: string): WakeWordValidationResult {
  const trimmed = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      error: 'Wake word cannot be empty. Try a 2-word phrase like "Hey Tutor" or "Hey Guru".',
    };
  }
  if (trimmed.length < 3) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Wake word must be at least 3 characters long to prevent accidental triggers.',
    };
  }
  if (trimmed.length > 40) {
    return {
      valid: false,
      normalized: trimmed.slice(0, 40),
      error: 'Wake word must be 40 characters or fewer.',
    };
  }
  if (!/[\p{L}\p{N}]/u.test(trimmed)) {
    return {
      valid: false,
      normalized: '',
      error: 'Wake word must include letters or numbers.',
    };
  }
  const words = normalizeForWakeMatch(trimmed).split(' ').filter(Boolean);
  const longestWord = Math.max(0, ...words.map((w) => w.length));
  if (words.length === 1 && longestWord < 4) {
    return {
      valid: false,
      normalized: trimmed,
      error: 'Single-word wake phrases must be at least 4 characters (e.g., "Guru" or "Hey Tutor").',
    };
  }
  return {
    valid: true,
    normalized: trimmed,
  };
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }
  return prev[b.length];
}

function tokenMatches(spoken: string, target: string, sensitivity: WakeWordSensitivity): number {
  if (spoken === target) return 1.0;
  if (sensitivity === 'strict') return 0;

  // Common Web Speech API homophones for "hey" / "ok"
  const GREETING_EQUIV = new Set(['hey', 'hay', 'he', 'hi', 'a', 'ok', 'okay']);
  if (GREETING_EQUIV.has(target) && GREETING_EQUIV.has(spoken)) {
    return sensitivity === 'relaxed' ? 0.88 : 0.84;
  }

  // Only allow edit distance on words of length >= 4 so short words don't false-match
  const minLen = Math.min(spoken.length, target.length);
  const maxLen = Math.max(spoken.length, target.length);
  if (minLen < 4 || maxLen - minLen > 2) return 0;

  const dist = levenshteinDistance(spoken, target);
  if (sensitivity === 'balanced') {
    const allowed = target.length >= 8 ? 2 : 1;
    return dist <= allowed ? Math.max(0.75, 1 - dist / maxLen) : 0;
  }

  // Relaxed mode
  const allowed = target.length >= 7 ? 2 : 1;
  if (dist <= allowed) {
    return Math.max(0.72, 1 - dist / maxLen);
  }
  if (target.length >= 5 && spoken.startsWith(target.slice(0, 4))) {
    return 0.74;
  }
  return 0;
}

function buildCandidatePhrases(options: DetectWakeWordOptions): string[] {
  const candidates: string[] = [];
  const custom = options.customPhrase?.trim();
  if (custom) {
    const normCustom = normalizeForWakeMatch(custom);
    if (normCustom) candidates.push(normCustom);
  }
  if (options.includeBuiltInAliases !== false) {
    for (const alias of BUILTIN_WAKE_ALIASES) {
      if (!candidates.includes(alias)) {
        candidates.push(alias);
      }
    }
  }
  return candidates;
}

/**
 * Detects whether a spoken transcript contains the configured custom wake word
 * (or built-in Speak2Learn wake phrase) and extracts any trailing command spoken
 * in the same breath (one-shot activation: "Hey Guru, read this page").
 */
export function detectWakeWord(
  rawTranscript: string,
  options: DetectWakeWordOptions = {}
): WakeWordDetectionResult {
  const sensitivity = options.sensitivity ?? 'balanced';
  const normalized = normalizeForWakeMatch(rawTranscript);
  if (!normalized) {
    return { detected: false, matchedPhrase: null, trailingCommand: '', confidence: 0 };
  }

  const spokenTokens = normalized.split(' ').filter(Boolean);
  if (spokenTokens.length === 0) {
    return { detected: false, matchedPhrase: null, trailingCommand: '', confidence: 0 };
  }

  const candidates = buildCandidatePhrases(options);

  let bestMatch: {
    phrase: string;
    endIndex: number;
    confidence: number;
  } | null = null;

  for (const phrase of candidates) {
    const targetTokens = phrase.split(' ').filter(Boolean);
    if (targetTokens.length === 0 || spokenTokens.length < targetTokens.length) continue;

    // Scan window across transcript (supports natural lead-in like "um hey guru open settings")
    const maxStart = Math.min(spokenTokens.length - targetTokens.length, 4);
    for (let start = 0; start <= maxStart; start += 1) {
      let scoreSum = 0;
      let allMatched = true;

      for (let k = 0; k < targetTokens.length; k += 1) {
        const score = tokenMatches(spokenTokens[start + k], targetTokens[k], sensitivity);
        if (score <= 0) {
          allMatched = false;
          break;
        }
        scoreSum += score;
      }

      if (allMatched) {
        const avgConfidence = Number((scoreSum / targetTokens.length).toFixed(2));
        if (
          !bestMatch ||
          avgConfidence > bestMatch.confidence ||
          (avgConfidence === bestMatch.confidence && targetTokens.length > bestMatch.phrase.split(' ').length)
        ) {
          bestMatch = {
            phrase,
            endIndex: start + targetTokens.length,
            confidence: avgConfidence,
          };
        }
      }
    }
  }

  if (!bestMatch) {
    return { detected: false, matchedPhrase: null, trailingCommand: '', confidence: 0 };
  }

  // Extract trailing command preserving original casing/script where possible
  const trailingTokens = spokenTokens.slice(bestMatch.endIndex);
  const trailingCommand = trailingTokens.join(' ').trim();

  return {
    detected: true,
    matchedPhrase: bestMatch.phrase,
    trailingCommand,
    confidence: bestMatch.confidence,
  };
}

/**
 * Strips a leading custom wake word from a transcript before command intent resolution
 * so commands like "Hey Guru, open Settings" resolve cleanly even when triggered via tap/text.
 */
export function stripCustomWakeWordPrefix(
  rawTranscript: string,
  customPhrase?: string,
  sensitivity: WakeWordSensitivity = 'balanced'
): string {
  const custom = customPhrase?.trim();
  if (!custom) return rawTranscript;
  const detection = detectWakeWord(rawTranscript, {
    customPhrase: custom,
    sensitivity,
    includeBuiltInAliases: false,
  });
  if (detection.detected && detection.trailingCommand) {
    return detection.trailingCommand;
  }
  return rawTranscript;
}

/**
 * Plays a gentle, short Web Audio two-tone activation chime when the wake word triggers.
 * Gracefully no-ops in Node.js tests or muted/restricted environments.
 */
export function playWakeActivationChime(volume = 0.6): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    const safeVol = Math.min(0.25, Math.max(0.03, volume * 0.18));

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(safeVol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    gain.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.setValueAtTime(880.0, now + 0.09); // A5
    osc1.connect(gain);

    osc1.start(now);
    osc1.stop(now + 0.25);
    osc1.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // Ignore AudioContext chime failures in restricted browsers
  }
}
