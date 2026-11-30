import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function readFilesInDir(relDir: string): { file: string; content: string }[] {
  const fullDir = path.join(ROOT, relDir);
  return fs
    .readdirSync(fullDir)
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => ({
      file: `${relDir}/${f}`,
      content: fs.readFileSync(path.join(fullDir, f), 'utf8'),
    }));
}

test('WCAG 2.2 AA palette tokens meet >= 4.5:1 contrast across light, dark, and Blint themes', () => {
  const pairs: { label: string; fg: string; bg: string; minRatio: number }[] = [
    { label: 'Light body text (slate-900 on white)', fg: '#0f172a', bg: '#ffffff', minRatio: 4.5 },
    { label: 'Light body text (slate-900 on slate-50)', fg: '#0f172a', bg: '#f8fafc', minRatio: 4.5 },
    { label: 'Light muted text (slate-600 on white)', fg: '#475569', bg: '#ffffff', minRatio: 4.5 },
    { label: 'Light muted text (slate-600 on slate-50)', fg: '#475569', bg: '#f8fafc', minRatio: 4.5 },
    { label: 'Primary teal CTA (white on teal-700)', fg: '#ffffff', bg: '#0f766e', minRatio: 4.5 },
    { label: 'Warning/Error CTA (white on amber-700)', fg: '#ffffff', bg: '#b45309', minRatio: 4.5 },
    { label: 'Active recording CTA (white on red-600)', fg: '#ffffff', bg: '#dc2626', minRatio: 4.5 },
    { label: 'Speaking CTA (white on sky-700)', fg: '#ffffff', bg: '#0369a1', minRatio: 4.5 },
    { label: 'Dark/Blint body text (slate-100 on slate-950)', fg: '#f1f5f9', bg: '#020617', minRatio: 4.5 },
    { label: 'Dark/Blint muted text (slate-400 on slate-900)', fg: '#94a3b8', bg: '#0f172a', minRatio: 4.5 },
    { label: 'Dark/Blint muted text (slate-400 on slate-950)', fg: '#94a3b8', bg: '#020617', minRatio: 4.5 },
  ];

  for (const pair of pairs) {
    const ratio = contrastRatio(pair.fg, pair.bg);
    assert.ok(
      ratio >= pair.minRatio,
      `${pair.label} contrast ${ratio.toFixed(2)}:1 is below ${pair.minRatio}:1`
    );
  }
});

test('index.html meets HTML5, accessibility, and SEO metadata requirements', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<meta charset="UTF-8" \/>/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1\.0" \/>/);
  assert.match(html, /<title>Speak2Learn — Voice-First Multilingual AI Tutor<\/title>/);
  assert.match(html, /<meta\s+name="description"/);
  assert.match(html, /property="og:title"/);
  assert.match(html, /property="og:description"/);
  assert.match(html, /property="og:site_name"/);
  assert.match(html, /name="twitter:card"/);
  assert.match(html, /name="twitter:title"/);
  assert.match(html, /name="twitter:description"/);

  const jsonLdMatch = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/
  );
  assert.ok(jsonLdMatch, 'index.html must contain Schema.org JSON-LD');
  const structuredData = JSON.parse(jsonLdMatch[1]) as {
    '@type': string;
    name: string;
    inLanguage: string[];
  };
  assert.equal(structuredData['@type'], 'WebApplication');
  assert.equal(structuredData.name, 'Speak2Learn');
  assert.ok(structuredData.inLanguage.includes('ta'));
  assert.ok(structuredData.inLanguage.includes('en'));
});

test('Every page has exactly one h1, ConversationStage has no duplicate h1, and landmarks are accessible', () => {
  const pages = readFilesInDir('src/pages');
  assert.equal(pages.length, 8);

  for (const { file, content } of pages) {
    const h1Count = (content.match(/<h1[\s>]/g) ?? []).length;
    assert.equal(h1Count, 1, `${file} should render exactly 1 <h1>, found ${h1Count}`);
  }

  const stage = fs.readFileSync(
    path.join(ROOT, 'src/components/ConversationStage.tsx'),
    'utf8'
  );
  assert.equal(
    (stage.match(/<h1[\s>]/g) ?? []).length,
    0,
    'ConversationStage must not duplicate <h1> inside TutorPage'
  );

  const shell = fs.readFileSync(path.join(ROOT, 'src/components/AppShell.tsx'), 'utf8');
  assert.match(shell, /href="#main-content"/);
  assert.match(shell, /<main id="main-content" tabIndex=\{-1\}/);

  const blint = fs.readFileSync(path.join(ROOT, 'src/pages/BlintModePage.tsx'), 'utf8');
  assert.match(blint, /htmlFor="blint-speech-rate"/);
  assert.match(blint, /id="blint-speech-rate"/);
});

test('All modal dialogs use focus traps and UI avoids low-contrast white-on-teal-600/amber-600 or raw HTML hazards', () => {
  const allUiFiles = [
    ...readFilesInDir('src/pages'),
    ...readFilesInDir('src/components'),
  ];

  for (const { file, content } of allUiFiles) {
    // No unsafe HTML injection or forbidden iframe-breaking browser dialogs
    assert.doesNotMatch(content, /dangerouslySetInnerHTML/, `${file} uses dangerouslySetInnerHTML`);
    assert.doesNotMatch(content, /\binnerHTML\b/, `${file} uses innerHTML`);
    assert.doesNotMatch(content, /window\.alert\(/, `${file} uses window.alert`);
    assert.doesNotMatch(content, /window\.open\(/, `${file} uses window.open`);

    // Every aria-modal="true" dialog must import and invoke useDialogFocusTrap
    if (content.includes('aria-modal="true"')) {
      assert.match(
        content,
        /useDialogFocusTrap\(/,
        `${file} renders aria-modal="true" without useDialogFocusTrap`
      );
    }

    // Prevent regression to failing white-on-amber-600 or white-on-teal-600 normal text buttons
    assert.doesNotMatch(
      content,
      /bg-amber-600[^"'`]*text-white/,
      `${file} uses low-contrast bg-amber-600 with text-white`
    );
    assert.doesNotMatch(
      content,
      /bg-teal-600 text-white/,
      `${file} uses low-contrast bg-teal-600 with text-white`
    );
  }
});

test('Zero user-visible "Blint Mode" or "Blint Mood" spellings remain across translations, UI pages, and voice feedback', () => {
  const checkedFiles = [
    'src/i18n/translations.ts',
    'src/data/languages.ts',
    'src/pages/BlintModePage.tsx',
    'src/pages/SettingsPage.tsx',
    'src/voice/voiceCommandEngine.ts',
  ];

  for (const relPath of checkedFiles) {
    const content = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    // Strip single-line comments so internal comments don't cause false positives
    const withoutComments = content.replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(
      withoutComments,
      /Blint\s+(?:Mode|Mood|Defaults|Note|Tutor|Controls|session|configuration|distraction|navigation)/i,
      `${relPath} still contains user-visible "Blint" wording instead of "Blind"`
    );
  }
});

