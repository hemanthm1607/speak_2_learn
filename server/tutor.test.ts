import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { generateDemoTutorReply } from './demoTutor.ts';
import { createApp } from '../server.ts';

test('Demo Tutor responds naturally to greetings without forcing subject selection', () => {
  const result = generateDemoTutorReply({
    message: 'Hi, how are you?',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });

  assert.equal(result.mode, 'demo');
  assert.equal(result.responseLanguage, 'en-US');
  assert.match(result.reply, /Speak2Learn/i);
  assert.doesNotMatch(result.reply, /please select a subject/i);
  assert.ok(result.notice && result.notice.includes('Local Demonstration Mode'));
});

test('Demo Tutor supports contextual follow-ups: gravity -> explain in Tamil -> example -> simpler', () => {
  const step1 = generateDemoTutorReply({
    message: 'What is gravity?',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.equal(step1.detectedTopic, 'Gravity');
  assert.match(step1.reply, /force of attraction/i);

  const history1 = [
    { role: 'user' as const, content: 'What is gravity?' },
    { role: 'assistant' as const, content: step1.reply },
  ];

  const step2 = generateDemoTutorReply({
    message: 'Explain in Tamil',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: history1,
  });
  assert.equal(step2.responseLanguage, 'ta-IN');
  assert.equal(step2.detectedTopic, 'Gravity');
  assert.match(step2.reply, /ஈர்ப்பு விசை/);

  const history2 = [
    ...history1,
    { role: 'user' as const, content: 'Explain in Tamil' },
    { role: 'assistant' as const, content: step2.reply },
  ];

  const step3 = generateDemoTutorReply({
    message: 'Give me an example',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: history2,
  });
  assert.equal(step3.detectedTopic, 'Gravity');
  assert.match(step3.reply, /ball|river|tides/i);

  const step4 = generateDemoTutorReply({
    message: 'Explain it more simply',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: history2,
  });
  assert.equal(step4.detectedTopic, 'Gravity');
  assert.match(step4.reply, /rubber band/i);

  const step5 = generateDemoTutorReply({
    message: 'ஒரு எளிய உதாரணம் கொடுங்கள்',
    explanationLanguage: 'ta-IN',
    learningLanguage: null,
    subject: 'any',
    history: history2,
  });
  assert.equal(step5.detectedTopic, 'Gravity');
  assert.equal(step5.responseLanguage, 'ta-IN');
  assert.match(step5.reply, /பந்தை|ஆற்று நீர்/);

  const step6 = generateDemoTutorReply({
    message: 'What should I learn next?',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: history2,
  });
  assert.equal(step6.detectedTopic, 'Gravity');
  assert.match(step6.reply, /Newton/i);
});

test('Demo Tutor supports distinct learningLanguage and explanationLanguage practice', () => {
  const result = generateDemoTutorReply({
    message: 'Teach me a polite classroom phrase',
    explanationLanguage: 'en-US',
    learningLanguage: 'es-ES',
    subject: 'any',
    history: [],
  });

  assert.equal(result.mode, 'demo');
  assert.equal(result.responseLanguage, 'en-US');
  assert.match(result.reply, /Spanish/i);
  assert.match(result.reply, /Pronunciation guide/i);
});

test('Express API starts without GEMINI_API_KEY, validates inputs, and serves demo tutor responses', async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const app = createApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    // 1. Health endpoint
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string; mode: string; aiConfigured: boolean };
    assert.equal(health.status, 'ok');
    assert.equal(health.aiConfigured, false);
    assert.equal(health.mode, 'demo');

    // 2. Status endpoint
    const statusRes = await fetch(`${baseUrl}/api/status`);
    assert.equal(statusRes.status, 200);
    const status = (await statusRes.json()) as { mode: string; languages: unknown[] };
    assert.equal(status.mode, 'demo');
    assert.ok(status.languages.length >= 8);

    // 3. Empty message validation
    const emptyRes = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    // 4. Valid educational question
    const tutorRes = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Explain photosynthesis',
        explanationLanguage: 'hi-IN',
        learningLanguage: null,
        subject: 'biology',
        history: [],
      }),
    });
    assert.equal(tutorRes.status, 200);
    const tutorBody = (await tutorRes.json()) as {
      reply: string;
      mode: string;
      responseLanguage: string;
    };
    assert.equal(tutorBody.mode, 'demo');
    assert.equal(tutorBody.responseLanguage, 'hi-IN');
    assert.match(tutorBody.reply, /प्रकाश संश्लेषण/);

    // 5. Blint Mode & preference validation (including graceful fallback on invalid enums)
    const blintRes = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Why is the sky blue?',
        explanationLanguage: 'en-US',
        learningLanguage: null,
        subject: 'everyday-science',
        personality: 'socratic',
        teachingStyle: 'socratic',
        explanationLength: 'concise',
        difficulty: 'beginner',
        responseFormat: 'conversational',
        modeContext: 'blint',
        sessionFocus: 'Light scattering',
        history: [],
      }),
    });
    assert.equal(blintRes.status, 200);
    const blintBody = (await blintRes.json()) as {
      reply: string;
      detectedTopic?: string;
      suggestedFollowUps: string[];
    };
    assert.equal(blintBody.detectedTopic, 'Everyday Science: Why the Sky Is Blue');
    assert.match(blintBody.reply, /blue light/i);
    assert.match(blintBody.reply, /\?/);
    assert.ok(blintBody.suggestedFollowUps.some((s) => /question|analogy/i.test(s)));

    // 6. Invalid enum fields should safely fall back without crashing
    const fallbackRes = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Tell me about the Silk Road',
        explanationLanguage: 'en-US',
        subject: 'history',
        personality: 'invalid-style',
        teachingStyle: 'not-real',
        modeContext: 'unknown-mode',
        history: [],
      }),
    });
    assert.equal(fallbackRes.status, 200);
    const fallbackBody = (await fallbackRes.json()) as {
      reply: string;
      detectedTopic?: string;
    };
    assert.equal(fallbackBody.detectedTopic, 'World History & The Silk Road');
    assert.match(fallbackBody.reply, /Silk Road/i);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    }
  }
});

test('Demo Tutor v2 covers History, Geography, Technology, Everyday Science, quizzes, and topic switching', () => {
  const geo = generateDemoTutorReply({
    message: 'How does the water cycle work?',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'geography',
    history: [],
  });
  assert.equal(geo.detectedTopic, 'Geography & The Water Cycle');
  assert.match(geo.reply, /evaporates|condense/i);

  const tech = generateDemoTutorReply({
    message: 'How does the Internet work?',
    explanationLanguage: 'ta-IN',
    learningLanguage: null,
    subject: 'technology',
    history: [],
  });
  assert.equal(tech.responseLanguage, 'ta-IN');
  assert.match(tech.reply, /இணையம்/);

  const quiz = generateDemoTutorReply({
    message: 'Quiz me on this',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'geography',
    history: [
      { role: 'user', content: 'How does the water cycle work?' },
      { role: 'assistant', content: geo.reply },
    ],
  });
  assert.match(quiz.reply, /clouds|Quick check/i);

  const switchRes = generateDemoTutorReply({
    message: 'Can we talk about something else?',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [
      { role: 'user', content: 'How does the water cycle work?' },
      { role: 'assistant', content: geo.reply },
    ],
  });
  assert.equal(switchRes.mode, 'demo');
  assert.ok(switchRes.reply.length > 20);
});

test('Express API reports v2.4.0, returns JSON 404 on unknown /api/* routes, and returns clean JSON 400 on bad payloads', async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const app = createApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as {
      version: string;
      tts: { serverConfigured: boolean; provider: string };
    };
    assert.equal(health.version, '2.4.0');
    assert.equal(health.tts.serverConfigured, false);
    assert.equal(health.tts.provider, 'none');

    const statusRes = await fetch(`${baseUrl}/api/status`);
    assert.equal(statusRes.status, 200);
    const status = (await statusRes.json()) as {
      version: string;
      tts: { serverConfigured: boolean; provider: string; supportedLanguages: string[] };
    };
    assert.equal(status.version, '2.4.0');
    assert.equal(status.tts.serverConfigured, false);
    assert.equal(status.tts.provider, 'none');
    assert.ok(status.tts.supportedLanguages.includes('ta-IN'));

    // BUG 1 Regression Check: Unknown /api/* GET and POST MUST return JSON 404, NEVER HTML <!doctype html>
    for (const method of ['GET', 'POST'] as const) {
      const notFoundRes = await fetch(`${baseUrl}/api/nonexistent-endpoint`, { method });
      assert.equal(notFoundRes.status, 404);
      assert.match(notFoundRes.headers.get('content-type') ?? '', /application\/json/i);
      const rawText = await notFoundRes.text();
      assert.doesNotMatch(rawText, /<!doctype|<html/i);
      const parsed = JSON.parse(rawText) as { error: string; code: string };
      assert.equal(parsed.code, 'API_NOT_FOUND');
    }

    // Explicit preferredMode: 'demo' returns local demo reply cleanly even if API key were present
    const demoPrefRes = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Explain gravity',
        explanationLanguage: 'en-US',
        preferredMode: 'demo',
      }),
    });
    assert.equal(demoPrefRes.status, 200);
    const demoPrefBody = (await demoPrefRes.json()) as { mode: string; detectedTopic?: string };
    assert.equal(demoPrefBody.mode, 'demo');
    assert.equal(demoPrefBody.detectedTopic, 'Gravity');

    // Malformed JSON must return clean JSON 400 (never HTML stack trace)
    const badJsonRes = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"message": "hello", broken}',
    });
    assert.equal(badJsonRes.status, 400);
    assert.match(badJsonRes.headers.get('content-type') ?? '', /application\/json/i);
    const badJsonBody = (await badJsonRes.json()) as { error: string };
    assert.equal(badJsonBody.error, 'Invalid JSON request body.');

    // Over-length message (> 2000 chars) must return 400
    const tooLongRes = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'a'.repeat(2005) }),
    });
    assert.equal(tooLongRes.status, 400);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    }
  }
});

test('Demo Tutor detects inflected native-script language switches while preserving active topic', () => {
  const step1 = generateDemoTutorReply({
    message: 'What is gravity?',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'physics',
    history: [],
  });
  const history = [
    { role: 'user' as const, content: 'What is gravity?' },
    { role: 'assistant' as const, content: step1.reply },
  ];

  const tamilSwitch = generateDemoTutorReply({
    message: 'தமிழில் விளக்கவும்',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'physics',
    history,
  });
  assert.equal(tamilSwitch.responseLanguage, 'ta-IN');
  assert.equal(tamilSwitch.detectedTopic, 'Gravity');
  assert.match(tamilSwitch.reply, /ஈர்ப்பு விசை/);

  const hindiSwitch = generateDemoTutorReply({
    message: 'हिंदी में समझाओ',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'physics',
    history,
  });
  assert.equal(hindiSwitch.responseLanguage, 'hi-IN');
  assert.equal(hindiSwitch.detectedTopic, 'Gravity');
});

test('Demo Tutor handles all 16 required v2.3 chat prompts naturally (English + Tamil + follow-ups)', () => {
  const gravityHistory = [
    { role: 'user' as const, content: 'Explain gravity.' },
    {
      role: 'assistant' as const,
      content: 'Gravity is the force of attraction between objects with mass.',
    },
  ];

  // 1. Hi
  const r1 = generateDemoTutorReply({
    message: 'Hi',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.ok(r1.reply.length > 15);

  // 2. How are you?
  const r2 = generateDemoTutorReply({
    message: 'How are you?',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.match(r2.reply, /Speak2Learn|ready to help/i);

  // 3. Tell me about Physics.
  const r3 = generateDemoTutorReply({
    message: 'Tell me about Physics.',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.equal(r3.detectedTopic, 'Physics');
  assert.match(r3.reply, /matter|energy|motion|forces/i);

  // 4. Explain gravity.
  const r4 = generateDemoTutorReply({
    message: 'Explain gravity.',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.equal(r4.detectedTopic, 'Gravity');

  // 5. Explain gravity in Tamil.
  const r5 = generateDemoTutorReply({
    message: 'Explain gravity in Tamil.',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.equal(r5.responseLanguage, 'ta-IN');
  assert.equal(r5.detectedTopic, 'Gravity');
  assert.match(r5.reply, /ஈர்ப்பு விசை/);

  // 6. Make it simpler.
  const r6 = generateDemoTutorReply({
    message: 'Make it simpler.',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'physics',
    history: gravityHistory,
  });
  assert.equal(r6.detectedTopic, 'Gravity');

  // 7. Give an example.
  const r7 = generateDemoTutorReply({
    message: 'Give an example.',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'physics',
    history: gravityHistory,
  });
  assert.equal(r7.detectedTopic, 'Gravity');

  // 8. Explain it again.
  const r8 = generateDemoTutorReply({
    message: 'Explain it again.',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'physics',
    history: gravityHistory,
  });
  assert.equal(r8.detectedTopic, 'Gravity');

  // 9. Tell me about Newton's laws.
  const r9 = generateDemoTutorReply({
    message: "Tell me about Newton's laws.",
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.match(r9.detectedTopic ?? '', /Newton['’]s Laws of Motion/);
  assert.match(r9.reply, /inertia|F = ma|reaction/i);

  // 10. I want to learn English.
  const r10 = generateDemoTutorReply({
    message: 'I want to learn English.',
    explanationLanguage: 'ta-IN',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.equal(r10.responseLanguage, 'ta-IN');
  assert.match(r10.reply, /English/);

  // 11. Teach me Python.
  const r11 = generateDemoTutorReply({
    message: 'Teach me Python.',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.equal(r11.detectedTopic, 'Python Programming');

  // 12. What should I learn next?
  const r12 = generateDemoTutorReply({
    message: 'What should I learn next?',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'physics',
    history: gravityHistory,
  });
  assert.match(r12.reply, /Newton/i);

  // 13. Let's talk about something else.
  const r13 = generateDemoTutorReply({
    message: "Let's talk about something else.",
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'physics',
    history: gravityHistory,
  });
  assert.ok(r13.reply.length > 20);

  // 14. நல்லா இருக்கியா?
  const r14 = generateDemoTutorReply({
    message: 'நல்லா இருக்கியா?',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.equal(r14.responseLanguage, 'ta-IN');
  assert.match(r14.reply, /நல்லா இருக்கேன்|வணக்கம்|Speak2Learn/);

  // 15. Physics பற்றி சொல்லு.
  const r15 = generateDemoTutorReply({
    message: 'Physics பற்றி சொல்லு.',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.equal(r15.responseLanguage, 'ta-IN');
  assert.equal(r15.detectedTopic, 'Physics');
  assert.match(r15.reply, /இயற்பியல்/);

  // 16. Gravity தமிழில் விளக்கவும்.
  const r16 = generateDemoTutorReply({
    message: 'Gravity தமிழில் விளக்கவும்.',
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'any',
    history: [],
  });
  assert.equal(r16.responseLanguage, 'ta-IN');
  assert.equal(r16.detectedTopic, 'Gravity');
  assert.match(r16.reply, /ஈர்ப்பு விசை/);
});

test('v2.4 POST /api/tts validates inputs cleanly and returns structured JSON 503 when unconfigured (never HTML)', async () => {
  const originalGemini = process.env.GEMINI_API_KEY;
  const originalCloud = process.env.GOOGLE_CLOUD_TTS_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_CLOUD_TTS_API_KEY;

  const app = createApp({ ttsRateLimitPerMin: 20 });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    // Empty text -> 400
    const emptyRes = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '   ', languageCode: 'ta-IN' }),
    });
    assert.equal(emptyRes.status, 400);
    const emptyBody = (await emptyRes.json()) as { code: string; error: string };
    assert.equal(emptyBody.code, 'BAD_REQUEST');
    assert.match(emptyBody.error, /empty/i);

    // Oversized text (>1200 chars) -> 400
    const longRes = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'அ'.repeat(1250), languageCode: 'ta-IN' }),
    });
    assert.equal(longRes.status, 400);
    const longBody = (await longRes.json()) as { code: string; error: string };
    assert.equal(longBody.code, 'BAD_REQUEST');
    assert.match(longBody.error, /1200/);

    // Invalid language code -> 400
    const badLangRes = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Hello', languageCode: 'xx-YY' }),
    });
    assert.equal(badLangRes.status, 400);
    const badLangBody = (await badLangRes.json()) as { code: string; error: string };
    assert.equal(badLangBody.code, 'BAD_REQUEST');
    assert.match(badLangBody.error, /Unsupported language/i);

    // Valid Tamil request when no TTS key is set -> honest JSON 503
    const validRes = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'இயற்பியல் என்பது பொருள் மற்றும் ஆற்றல் பற்றிய அறிவியல்.',
        languageCode: 'ta-IN',
        rate: 1.0,
        pitch: 1.0,
      }),
    });
    assert.equal(validRes.status, 503);
    assert.match(validRes.headers.get('content-type') ?? '', /application\/json/i);
    const validBody = (await validRes.json()) as { code: string; error: string };
    assert.equal(validBody.code, 'TTS_PROVIDER_UNCONFIGURED');
    assert.ok(validBody.error.length > 10);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    if (originalGemini !== undefined) process.env.GEMINI_API_KEY = originalGemini;
    if (originalCloud !== undefined) process.env.GOOGLE_CLOUD_TTS_API_KEY = originalCloud;
  }
});

test('v2.4 Security hardening: enforces headers, blocks untrusted Origins with 403, and rate-limits /api/tts with 429', async () => {
  const originalGemini = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const app = createApp({ ttsRateLimitPerMin: 2 });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    // Security headers present (and no X-Frame-Options that would break iframe preview)
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.match(healthRes.headers.get('permissions-policy') ?? '', /camera=\(\)/);
    assert.equal(healthRes.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
    assert.equal(healthRes.headers.get('x-frame-options'), null);

    // Crawler / SEO robots.txt endpoint returns plain-text 200 OK (never SPA HTML)
    const robotsRes = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    assert.match(robotsRes.headers.get('content-type') ?? '', /text\/plain/i);
    const robotsBody = await robotsRes.text();
    assert.match(robotsBody, /User-agent:\s*\*/);
    assert.match(robotsBody, /Allow:\s*\//);

    // Production mode enables strict Content-Security-Policy without breaking audio or fonts
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const prodHealthRes = await fetch(`${baseUrl}/api/health`);
      const csp = prodHealthRes.headers.get('content-security-policy') ?? '';
      assert.match(csp, /default-src 'self'/);
      assert.match(csp, /media-src 'self' blob: data:/);
      assert.match(csp, /object-src 'none'/);
    } finally {
      if (prevNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevNodeEnv;
      }
    }

    // Untrusted cross-origin request rejected with 403 JSON
    const evilRes = await fetch(`${baseUrl}/api/tutor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({ message: 'What is Physics?' }),
    });
    assert.equal(evilRes.status, 403);
    const evilBody = (await evilRes.json()) as { code: string };
    assert.equal(evilBody.code, 'FORBIDDEN_ORIGIN');

    // Rate limiting on /api/tts triggers 429 + Retry-After on 3rd request when limit is 2
    const payload = JSON.stringify({ text: 'வணக்கம்.', languageCode: 'ta-IN' });
    const req1 = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    const req2 = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    const req3 = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    assert.equal(req1.status, 503);
    assert.equal(req2.status, 503);
    assert.equal(req3.status, 429);
    assert.ok(Number(req3.headers.get('retry-after')) >= 1);
    const req3Body = (await req3.json()) as { code: string };
    assert.equal(req3Body.code, 'RATE_LIMITED');
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    if (originalGemini !== undefined) process.env.GEMINI_API_KEY = originalGemini;
  }
});

test('v2.4 Multi-turn Physics Tamil/English/Tanglish conversation stays context-aware across all turns', () => {
  // Turn 1: "What is Physics?" with Explain in: Tamil, Learning: English, Subject: Physics
  const t1 = generateDemoTutorReply({
    message: 'What is Physics?',
    explanationLanguage: 'ta-IN',
    learningLanguage: 'en-US',
    subject: 'physics',
    history: [],
  });
  assert.equal(t1.responseLanguage, 'ta-IN');
  assert.equal(t1.detectedTopic, 'Physics');
  assert.match(t1.reply, /இயற்பியல்/);

  const h1 = [
    { role: 'user' as const, content: 'What is Physics?' },
    { role: 'assistant' as const, content: t1.reply },
  ];

  // Turn 2: Tanglish "Example kudu"
  const t2 = generateDemoTutorReply({
    message: 'Example kudu',
    explanationLanguage: 'ta-IN',
    learningLanguage: 'en-US',
    subject: 'physics',
    history: h1,
  });
  assert.equal(t2.responseLanguage, 'ta-IN');
  assert.equal(t2.detectedTopic, 'Physics');

  const h2 = [
    ...h1,
    { role: 'user' as const, content: 'Example kudu' },
    { role: 'assistant' as const, content: t2.reply },
  ];

  // Turn 3: Tanglish "Innum simple ah sollu"
  const t3 = generateDemoTutorReply({
    message: 'Innum simple ah sollu',
    explanationLanguage: 'ta-IN',
    learningLanguage: 'en-US',
    subject: 'physics',
    history: h2,
  });
  assert.equal(t3.responseLanguage, 'ta-IN');
  assert.equal(t3.detectedTopic, 'Physics');

  // Turn 4: Tanglish switch to English "English la sollu"
  const t4 = generateDemoTutorReply({
    message: 'English la sollu',
    explanationLanguage: 'ta-IN',
    learningLanguage: 'en-US',
    subject: 'physics',
    history: h2,
  });
  assert.equal(t4.responseLanguage, 'en-US');
  assert.equal(t4.detectedTopic, 'Physics');
  assert.match(t4.reply, /Physics|matter|energy/i);

  // Turn 5: Tamil "ஒரு உதாரணம் கொடு"
  const t5 = generateDemoTutorReply({
    message: 'ஒரு உதாரணம் கொடு',
    explanationLanguage: 'ta-IN',
    learningLanguage: 'en-US',
    subject: 'physics',
    history: h2,
  });
  assert.equal(t5.responseLanguage, 'ta-IN');
  assert.equal(t5.detectedTopic, 'Physics');
});

test('POST /api/voice-intent validates payload and degrades safely when GEMINI_API_KEY is unconfigured', async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const app = createApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    // Empty transcript -> 400 BAD_REQUEST
    const badRes = await fetch(`${baseUrl}/api/voice-intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: '   ', currentPage: 'home', interfaceLanguage: 'en-US' }),
    });
    assert.equal(badRes.status, 400);

    // Valid transcript without API key -> 200 { resolved: false, reason: 'unavailable' }
    const okRes = await fetch(`${baseUrl}/api/voice-intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: 'Make everything Tamil please',
        currentPage: 'home',
        interfaceLanguage: 'en-US',
      }),
    });
    assert.equal(okRes.status, 200);
    const body = (await okRes.json()) as { resolved: boolean; reason?: string };
    assert.equal(body.resolved, false);
    assert.equal(body.reason, 'unavailable');
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    }
  }
});





