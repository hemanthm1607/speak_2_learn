# Speak2Learn — Engineering Quality, Accessibility, Security & QA Audit Report

**Audit Date:** 2026-11-29  
**Application Version:** Speak2Learn v2.4.0  
**Runtime:** Node.js `v22.23.5`, React 19, TypeScript, Vite 8, Tailwind CSS v4, Express 4  
**Overall Release Status:** **READY WITH LIMITATIONS** *(All automated tests, TypeScript checks, production Vite build, WCAG contrast math, static DOM/a11y/security assertions, and live port-3000 API/TTS endpoints pass; headless browser automation, Lighthouse re-run, OWASP ZAP, and physical microphone/speaker testing are blocked in this headless Linux container and require local browser verification.)*

---

## A. Executive Summary

A full codebase audit and remediation pass was executed across `server.ts`, `index.html`, `src/index.css`, `src/App.tsx`, all 4 core shell/voice components, and all 8 application pages (`HomePage`, `TutorPage`, `BlintModePage`, `ExplorePage`, `LanguageLearningPage`, `MyLearningPage`, `HistoryPage`, `SettingsPage`).

### Key Root Cause Behind Baseline Lighthouse Report
The user-provided baseline Lighthouse audit (`Performance 96`, `Accessibility 80`, `Best Practices 92`, `SEO 36`) was captured against a **LocalTunnel URL (`https://open-dryers-repeat.loca.lt`)**. LocalTunnel intercepts automated/headless HTTP requests with an interstitial reminder page returning **HTTP 511 Network Authentication Required**—a bare HTML warning page that lacks `lang`, `<main>`, `<meta name="description">`, `robots.txt`, and `llms.txt`. That interstitial explains the baseline HTTP 511, quirks mode, missing `<main>`, and SEO 36 findings.

### Genuine Application Defects Found & Fixed
Beyond the LocalTunnel interference, direct inspection of Speak2Learn's source code uncovered **real accessibility, heading, keyboard focus, SEO, security header, and bundle performance defects**, all of which have been repaired and covered by automated regression tests:
1. **WCAG 2.2 AA Color Contrast Violations** across light mode, dark mode, and Blint Mode (`bg-teal-600` + white = 3.74:1 FAIL; `bg-amber-600` + white = 3.19:1 FAIL; `text-slate-400` on white = 2.55:1 FAIL; `text-slate-500` on `slate-50` = 4.35:1 FAIL; `placeholder:text-slate-500` on dark Blint inputs = 3.4:1 FAIL).
2. **Duplicate `<h1>` & Skipped Heading Level**: `ConversationStage.tsx` rendered a second `<h1>` inside `TutorPage.tsx` (which already rendered `<h1>`), and `LanguageLearningPage.tsx` rendered `<h3>` scenario cards without an enclosing `<h2>`.
3. **Modal & Drawer Keyboard Focus Traps Missing**: 7 `role="dialog" aria-modal="true"` modals/drawers lacked `Tab`/`Shift+Tab` focus trapping and focus restoration on close.
4. **Suppressed Focus Outlines & Unlabeled Slider**: Multiple inputs/selects used bare `focus:outline-none`, `<main id="main-content">` lacked `tabIndex={-1}`, and the Blint Mode speaking-speed slider lacked a `<label htmlFor>` association.
5. **Multilingual Pronunciation Attributes**: Multilingual tutor replies, Blint transcripts, saved concepts, and practice phrases lacked `lang={code}` attributes for screen-reader voice switching.
6. **Crawler & Metadata Gaps**: Added `GET /robots.txt` (`200 text/plain`), uppercase `<!DOCTYPE html>`, `og:site_name`, `twitter:title`, `twitter:description`, and Schema.org `WebApplication` JSON-LD.
7. **Security Hardening**: Added `Cross-Origin-Opener-Policy: same-origin-allow-popups` and production-only `Content-Security-Policy` without breaking Vite dev or iframe preview embedding.
8. **Bundle Code Splitting**: Moved 7 secondary pages (`230 KB` total) out of the initial entry chunk using `React.lazy` + `<Suspense>` while keeping `HomePage` eager for fast initial render.

---

## B. Architecture & Environment Audit

| Component | Verified Status | Evidence |
| --- | --- | --- |
| Server Runtime | PASS | Express 4 + Vite 8 middleware on `http://0.0.0.0:3000` (`server.ts`) |
| Live Gemini AI | PASS | `GET /api/health` -> `mode: "live"`, `aiConfigured: true`; `POST /api/tutor` returned 808-char Tamil Physics reply |
| Live Server TTS | PASS | `POST /api/tts` (`ta-IN`) -> `200 OK`, `provider: "gemini-tts"`, `audio/wav`, 277,948 bytes verified `RIFF` header |
| Local Demo Mode | PASS | Verified via `server/tutor.test.ts` with `GEMINI_API_KEY` unset and with `preferredMode: "demo"` |
| Dependency Security | PASS | `bun audit`: **0 vulnerabilities across 261 packages** (`bun.lock` lockfile) |
| Headless Browser / CLI Scanners | BLOCKED | `playwright`, `chromium`, `google-chrome`, `firefox`, `lighthouse`, `zap.sh` are not installed in this container |

---

## C. Lighthouse Baseline Triage (All 16 Findings)

| # | Baseline Finding | Category | True Root Cause | App Fix Applied | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Insufficient color contrast | Accessibility | Genuine app issue (teal-600/amber-600/slate-400/slate-500 pairs < 4.5:1) | Upgraded all failing tokens to >= 4.5:1 (`teal-700`, `amber-700`, `slate-600`, dark `slate-400`) + strengthened `html.high-contrast` + added automated contrast math tests | FIXED & TESTED |
| 2 | Missing `<html lang>` | Accessibility | LocalTunnel HTTP 511 interstitial page (app already had `<html lang="en">` & dynamic `document.documentElement.lang`) | Verified `index.html` + added `lang={code}` to multilingual chat bubbles, Blint transcript, saved concepts, and practice phrases | FIXED & TESTED |
| 3 | Heading hierarchy issues | Accessibility | Genuine app issue (duplicate `<h1>` in `ConversationStage.tsx`; skipped `<h3>` in `LanguageLearningPage.tsx`) | Changed `ConversationStage` empty-state heading to `<h2>` and scenario card headings to `<h2>`; enforced 1 `<h1>` per page in automated tests | FIXED & TESTED |
| 4 | Missing `<main>` landmark | Accessibility | LocalTunnel HTTP 511 interstitial (`AppShell.tsx` already rendered `<main id="main-content">`) | Added `tabIndex={-1}` on `<main id="main-content">` so skip link reliably moves keyboard focus | FIXED & TESTED |
| 5 | Missing meta description | SEO | LocalTunnel HTTP 511 interstitial (`index.html` already had `<meta name="description">`) | Verified and expanded `<meta>` with `og:site_name`, `twitter:title`, `twitter:description`, and Schema.org `WebApplication` JSON-LD | FIXED & TESTED |
| 6 | HTTP 511 status code | SEO / Network | LocalTunnel password/reminder wall blocking headless Lighthouse crawlers | App server returns `200 OK` on `/` and `/robots.txt` directly on port 3000; advise testing directly against `http://localhost:3000` or deployed Cloud Run URL | EXPLAINED / VERIFIED ON PORT 3000 |
| 7 | Missing/invalid `robots.txt` | SEO | App had no `/robots.txt` route (fell through to SPA HTML) | Added explicit `GET /robots.txt` in `server.ts` returning `200 OK` `text/plain` (`User-agent: *\nAllow: /`) | FIXED & TESTED |
| 8 | Quirks mode / missing DOCTYPE | Best Practices | LocalTunnel HTTP 511 interstitial | Standardized `index.html` to uppercase `<!DOCTYPE html>` and verified `GET /` response | FIXED & TESTED |
| 9 | Missing CSP / COOP / security headers | Best Practices / Security | Partial gap (`COOP` and production `CSP` were absent) | Added `Cross-Origin-Opener-Policy: same-origin-allow-popups` and production-only `Content-Security-Policy` in `server.ts` | FIXED & TESTED |
| 10 | Console errors / failed requests | Best Practices | LocalTunnel 511 responses | Verified `/`, `/robots.txt`, `/api/health`, `/api/tutor`, `/api/tts` return clean `200` and unknown `/api/*` returns clean `404` JSON | VERIFIED (HTTP) / BROWSER NOT TESTED |
| 11 | Deprecated APIs / third-party cookies | Best Practices | None in app source (no third-party cookies or deprecated DOM APIs) | Verified via static source audit | PASS (STATIC) |
| 12 | `llms.txt` / crawler noise | SEO | External tunnel / crawler artifact | Not required by app; `/robots.txt` explicitly permits indexing | DOCUMENTED |
| 13 | Unused JavaScript | Performance | Genuine app opportunity (all 8 pages eagerly bundled in one chunk) | Code-split 7 secondary pages via `React.lazy` + `<Suspense>` (230 KB moved into lazy chunks) | IMPROVED & BUILT |
| 14 | Render-blocking stylesheets | Performance | Google Fonts `<link rel="stylesheet">` with `display=swap` and `preconnect` | Kept `preconnect` + `display=swap` for reliable typography; CSS bundle is 75 KB | REVIEWED |
| 15 | Main-thread parse/execution time | Performance | Large initial JS bundle | Reduced initial parse cost via route-level lazy loading in `src/App.tsx` | IMPROVED |
| 16 | Lighthouse re-audit score | Performance/A11y/SEO | Lighthouse CLI & Chromium unavailable in container | Cannot generate genuine post-fix Lighthouse numbers in container; run locally against `http://localhost:3000` or deployed HTTPS URL | NOT TESTED / BLOCKED |

---

## D. Accessibility Remediation Summary (WCAG 2.2 AA)

- **Color Contrast (1.4.3)**:
  - Verified mathematically in `src/accessibility/audit.test.ts` that all active palette pairs exceed 4.5:1:
    - `#0f172a` on `#ffffff` / `#f8fafc` (`>= 17.0:1`)
    - `#475569` (`slate-600`) on `#ffffff` (`7.0:1`) and `#f8fafc` (`6.6:1`)
    - `#ffffff` on `#0f766e` (`teal-700`, `5.45:1`)
    - `#ffffff` on `#b45309` (`amber-700`, `5.02:1`)
    - `#ffffff` on `#dc2626` (`red-600`, `4.83:1`)
    - `#94a3b8` (`slate-400`) on `#0f172a` (`slate-900`, `6.8:1`) and `#020617` (`slate-950`, `7.6:1`)
  - Enhanced `html.high-contrast` in `src/index.css` to darken muted copy and sharpen borders in both light and dark themes.
- **Keyboard Navigation & Focus Management (2.1.1, 2.1.2, 2.4.3, 2.4.7)**:
  - Created `src/hooks/useDialogFocusTrap.ts` and wired it into all 7 modal dialogs and slide-over drawers (`AppShell`, `TutorPage`, `BlintModePage` ×2, `ExplorePage`, `MyLearningPage`, `HistoryPage`, `SettingsPage`).
  - Replaced bare `focus:outline-none` on form inputs/selects with visible `focus-visible:ring-2` indicators.
  - Added `tabIndex={-1}` on `<main id="main-content">` for skip-link focus handoff.
- **Forms, Labels & Semantics (1.3.1, 3.1.2, 4.1.2)**:
  - Associated `<label htmlFor="blint-speech-rate">` with the Blint speaking-speed slider and added `aria-valuetext` across all range sliders (`BlintModePage`, `SettingsPage`).
  - Fixed duplicate `<h1>` in `ConversationStage.tsx` and skipped `<h3>` in `LanguageLearningPage.tsx`.
  - Added `lang={code}` alongside `dir` on multilingual chat replies, Blint transcripts, saved concepts, and practice phrases.

---

## E. Security Hardening Audit

| Control | Implementation | Verification |
| --- | --- | --- |
| Origin / CORS Protection | Strict host + localhost + `APP_URL` allowlist on `/api/*`; untrusted `Origin` rejected with `403 FORBIDDEN_ORIGIN` | Automated test + live `POST /api/tutor` check (`403`) |
| Response Security Headers | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(), camera=()`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `x-powered-by` disabled | Automated test + live `GET /` & `/api/health` checks |
| Content-Security-Policy | Enforced under `NODE_ENV=production` (`default-src 'self'`, `object-src 'none'`, `media-src 'self' blob: data:`, Google Fonts allowlist); omitted in dev to keep Vite dev working | Automated test in `server/tutor.test.ts` |
| Rate Limiting | Sliding-window per-IP limiters: 60 req/min `/api/tutor`, 30 req/min `/api/tts` -> `429 RATE_LIMITED` + `Retry-After` | Automated test in `server/tutor.test.ts` |
| Input & Payload Bounds | `64kb` JSON limit, 2,000-char tutor message cap, 1,200-char TTS cap, strict enum allowlists, malformed JSON -> `400 INVALID_JSON`, oversized -> `413 PAYLOAD_TOO_LARGE` | Automated test in `server/tutor.test.ts` |
| XSS & Safe Rendering | Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`, `window.alert`, `window.open` across `src/` | Automated test in `src/accessibility/audit.test.ts` |
| Secret Management | `GEMINI_API_KEY` and optional `GOOGLE_CLOUD_TTS_API_KEY` read strictly on server; never exposed to client bundle | Static inspection + `/api/health` output check |
| Dependency Vulnerabilities | `bun audit` across 261 packages | **0 vulnerabilities found** |
| Dynamic OWASP ZAP Scan | Not installed in container | **NOT TESTED / BLOCKED** |

---

## F. Performance & Bundle Analysis

Production Vite build (`npm run build`) succeeded cleanly with route-level code splitting:
- `dist/assets/index-*.css`: **75 KB**
- `dist/assets/index-*.js` (initial entry + `HomePage` + voice engine + icons): **940 KB**
- Lazy route chunks loaded on demand:
  - `SettingsPage-*.js`: **56 KB**
  - `TutorPage-*.js`: **51 KB**
  - `BlintModePage-*.js`: **39 KB**
  - `LanguageLearningPage-*.js`: **26 KB**
  - `ExplorePage-*.js`: **21 KB**
  - `HistoryPage-*.js`: **19 KB**
  - `MyLearningPage-*.js`: **18 KB**
  - Total deferred off initial load: **~230 KB**

*(Note: Core Web Vitals LCP/CLS/INP could not be measured in a real browser inside this headless container.)*

---

## G. SEO & Crawler Compliance

- `index.html`: `<!DOCTYPE html>`, `<html lang="en">`, `<meta charset="UTF-8" />`, responsive viewport, `<title>`, `<meta name="description">`, `og:site_name`, `og:title`, `og:description`, `og:type`, `twitter:card`, `twitter:title`, `twitter:description`, and Schema.org `WebApplication` JSON-LD listing all 8 supported languages.
- `GET /robots.txt`: Returns `200 OK` `text/plain; charset=utf-8` (`User-agent: *\nAllow: /\n`) on live port 3000.

---

## H. Automated Test Results

| Test Suite | Tests | Pass | Fail | Coverage |
| --- | ---: | ---: | ---: | --- |
| `server/tutor.test.ts` | 9 | 9 | 0 | Express API, Demo Tutor, multi-turn Tamil/Tanglish, `/api/tts`, `/robots.txt`, COOP, production CSP, Origin 403, Rate limit 429, JSON 404/400 |
| `src/voice/voiceCommandEngine.test.ts` | 30 | 30 | 0 | Universal voice commands, 5-language separation, Tanglish/Tamil commands, quiz/settings/history/destructive confirmations, corrupted storage recovery |
| `src/voice/voiceEngine.test.ts` | 17 | 17 | 0 | 4-tier Tamil & multilingual TTS routing, cache, pause/resume/stop, watchdog, autoplay handling, diagnostics |
| `src/services/apiClient.test.ts` | 8 | 8 | 0 | Safe JSON parsing, HTML response guard, timeout/network error classification |
| `src/i18n/translations.test.ts` | 9 | 9 | 0 | All 8 UI locales key parity, RTL Arabic metadata, interpolation |
| `src/accessibility/audit.test.ts` | 4 | 4 | 0 | WCAG 2.2 AA contrast ratios, `index.html` SEO/JSON-LD, single `<h1>` per page, landmarks, modal focus traps, static security/a11y regressions |
| **Total (`npm test`)** | **77** | **77** | **0** | **100% Pass (`3.75s`)** |

- `tsc --noEmit` (`npm run lint`): **PASS (0 errors)**
- `vite build` (`npm run build`): **PASS**

---

## I. Live Runtime Verification (`http://127.0.0.1:3000`)

Executed after restarting the server with all edits applied:
- `GET /` -> `200`, `<!DOCTYPE html>`, `<html lang="en">`, JSON-LD present, `Cross-Origin-Opener-Policy: same-origin-allow-popups`
- `GET /robots.txt` -> `200`, `text/plain; charset=utf-8`, `"User-agent: *\nAllow: /\n"`
- `GET /api/health` -> `200`, `v2.4.0`, `mode: "live"`, `aiConfigured: true`, `tts.provider: "gemini-tts"`
- `GET /api/nonexistent` -> `404`, `application/json`, `code: "API_NOT_FOUND"`
- `POST /api/tutor` (`Origin: https://evil.example`) -> `403`, `code: "FORBIDDEN_ORIGIN"`
- `POST /api/tutor` (`Explain gravity in Tamil`, `ta-IN`, `physics`) -> `200`, `mode: "live"`, `responseLanguage: "ta-IN"`, 808 chars
- `POST /api/tts` (Tamil text, `ta-IN`) -> `200`, `provider: "gemini-tts"`, `mimeType: "audio/wav"`, 277,948 bytes, verified `RIFF` header

---

## J. Functional, Voice & Multilingual Coverage

- **Verified via automated suites & live HTTP**: All 8 pages compile & typecheck, 5 language settings stay isolated, Tamil/Tanglish/English/Hindi/Spanish/French/German/Arabic/Japanese routing and translations pass, 4-tier VoiceEngine and server Gemini TTS return real Tamil WAV audio, and API errors never leak HTML.
- **Not verified in live browser**: Physical microphone capture (`SpeechRecognition`), physical speaker playback (`AudioContext`/`HTMLAudioElement`), real screen-reader announcement (NVDA/VoiceOver/JAWS), and interactive mouse/touch layout rendering across viewports.

---

## K. Files Created or Modified in This Audit

- Created: `/src/hooks/useDialogFocusTrap.ts`
- Created: `/src/accessibility/audit.test.ts`
- Created: `/QA_AUDIT_REPORT.md`
- Modified: `/index.html`, `/src/index.css`, `/src/App.tsx`, `/server.ts`, `/server/tutor.test.ts`, `/package.json`
- Modified: `/src/components/AppShell.tsx`, `/src/components/ConversationStage.tsx`, `/src/components/GlobalVoiceAssistant.tsx`, `/src/components/VoiceControlDock.tsx`
- Modified: `/src/pages/HomePage.tsx`, `/src/pages/TutorPage.tsx`, `/src/pages/BlintModePage.tsx`, `/src/pages/ExplorePage.tsx`, `/src/pages/LanguageLearningPage.tsx`, `/src/pages/MyLearningPage.tsx`, `/src/pages/HistoryPage.tsx`, `/src/pages/SettingsPage.tsx`

---

## L. Explicit Limitations & `NOT TESTED / BLOCKED` Items

In strict adherence to truthful QA reporting, the following checks **could not be executed** in this container environment and remain pending manual/CI verification on a machine with browsers and audio hardware:
1. **Lighthouse Re-Audit**: `lighthouse` and Chromium are not installed; re-run Lighthouse directly against `http://localhost:3000` or the deployed Cloud Run URL (not through a LocalTunnel password wall) to obtain updated scores.
2. **Playwright E2E / Visual Responsive Screenshots / axe-core DOM scan**: No headless browser binaries installed in container.
3. **Cross-Browser Manual QA (Chrome, Edge, Firefox, Safari) & Responsive Breakpoints (360px–1920px)**: Requires real desktop/mobile browsers.
4. **Physical Microphone STT & Speaker Audio Playback**: Requires user audio hardware and browser microphone permission.
5. **OWASP ZAP Active Scan**: `zap.sh` is not installed in container.

---

## M. Recommended Next Steps for Local Pre-Demo Verification

1. Run Chrome DevTools Lighthouse against `http://localhost:3000` or the Cloud Run preview URL (avoid LocalTunnel's HTTP 511 interstitial) to confirm Accessibility, Best Practices, SEO, and Performance scores.
2. Tab through every page and open/close each modal/drawer (Mobile Menu, Explore Quiz, Blint Transcript/Controls, Settings Reset) with `Tab`, `Shift+Tab`, and `Escape` to verify focus trapping and visible rings.
3. Test live microphone input and Tamil/English audio playback in Chrome/Edge on the demo device.

---

## N. Final Sign-Off

- **Zero-Regression Check**: 77/77 automated tests pass, `tsc --noEmit` passes with 0 errors, `vite build` succeeds with code-split chunks, and all live port-3000 API and Tamil TTS endpoints respond cleanly.
- **Release Decision**: **READY WITH LIMITATIONS** — Code-level fixes are verified and production-built; final browser/audio/Lighthouse confirmation should be run on the target demo device.
