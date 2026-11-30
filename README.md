# Speak2Learn

**Voice-first, multilingual AI learning companion that helps students learn any topic naturally through voice conversation, understand difficult concepts in their preferred language, and study without hesitation.**

---

## 1. Project Overview

Speak2Learn v2.3 is a full-featured, **universally voice-controlled**, multilingual AI learning companion built around one guiding principle: *"Learning should feel like talking to someone who understands you, not operating an application."*

Every page and workflow in Speak2Learn can be operated using natural spoken language—in English, Tamil, Tanglish, or mixed phrasing—through a high-visibility persistent **Global Voice Assistant** backed by a strongly-typed **Universal Voice Command Engine** and centralized **Voice Action Registry** (`src/voice/`). Students can navigate all 8 pages, ask open-ended questions, switch languages mid-conversation, enter **Blind Mode**, take voice-controlled quizzes in **Explore Learning**, practice phrases and pronunciation in **Language Learning**, query real study metrics in **My Learning**, search or export past sessions in **History**, and adjust themes, voice speed, or accessibility preferences in **Settings**.

v2.3 introduces a hardened JSON API client (`src/services/apiClient.ts`) with guaranteed `/api/*` JSON isolation, draft-preserving chat error recovery with one-click **Retry** and **Use Local Demo Mode** controls, and centralized 8-language interface localization (`src/i18n/translations.ts`, including full Tamil UI coverage and Arabic RTL) strictly separated from explanation, learning, speech recognition, and tutor voice language settings.

The application runs immediately from a fresh clone or Docker Compose with **zero API keys and no `.env` file required**, using a transparent **Local Demonstration Tutor Engine**, and upgrades automatically to live server-side Gemini AI responses (`gemini-4-hydrogen`) when `GEMINI_API_KEY` is provided in the environment.

---

## 2. Problem Statement

Millions of students struggle to grasp school and university concepts not because they lack curiosity, but because:

- **Fear of asking questions:** Students often hesitate to interrupt a classroom or admit confusion.
- **Language barriers:** Textbooks and lectures are frequently delivered in a second language rather than the language a student thinks in most comfortably.
- **Typing friction:** Formulating complex academic questions on a keyboard—especially in non-Latin scripts like Tamil, Hindi, Arabic, or Japanese—slows down curiosity.
- **Rigid, cluttered interfaces:** Traditional study websites force rigid menus or walls of text instead of patient, adaptive conversational tutoring.

---

## 3. Solution & 8 Dedicated Pages

Speak2Learn organizes every workflow into 8 dedicated, responsive pages accessible from a collapsible desktop sidebar or slide-over mobile drawer:

1. **Home (Personal Learning Dashboard):** Personalized welcome, instant Quick Ask launcher, quick-action cards (Voice Tutor, Blind Mode, Language Practice, Explore Topics), **Continue Learning** from real saved conversations, persistent **Daily Learning Goals**, honest topic suggestions, and real tracked statistics.
2. **AI Tutor:** Open-ended conversational tutor supporting Tap-to-Speak, Push-to-Talk, Hands-Free conversation flow, Pause/Resume/Stop speech playback, inline tutor adaptation controls (personality, teaching style, explanation depth, difficulty, format), one-click contextual follow-ups, and **Save Concept**.
3. **Blind Mode:** Signature immersive, distraction-free voice-first studio featuring an interactive voice resonance orb reflecting real audio states, Socratic/interactive adaptation, session focus setting, Hands-Free continuation, slide-over Transcript & Blind Controls drawers, and instant one-click exit.
4. **Explore Learning:** 12 subject categories (Mathematics, Physics, Chemistry, Biology, Computer Science, English, History, Geography, Technology, Everyday Science, General Knowledge, Open Exploration), search + custom any-topic launcher into AI Tutor or Blind Mode, difficulty filter, 3-step learning paths, and interactive in-page practice quizzes with real score recording.
5. **Language Learning Center:** Clearly separates all 5 language controls (**Explanation Language**, **Language Being Learned**, **Speech Recognition Language**, **Interface Language**, and **Tutor Voice Language**), plus vocabulary audio & live voice pronunciation practice, interactive role-play conversation simulations, translation & grammar exercises, and full Tamil (`ta-IN`) and RTL Arabic (`ar-SA`) support.
6. **My Learning:** Honest, real-data progress tracking (questions asked, voice sessions, active study minutes, real consecutive-day streak, topics explored, quizzes completed, phrases practiced), subject activity breakdown, earned milestones, saved concepts library with audio replay & one-click revisit, and confirmed progress reset.
7. **Conversation History:** Searchable and filterable archive (by subject, language, bookmarks, and sort order) with full-context resume into AI Tutor or Blind Mode, inline rename, bookmarking, **Markdown (`.md`) transcript export**, individual deletion, and confirmed clear-all.
8. **Settings Center:** Complete 9-section configuration hub covering General & Theme (`Light` / `Dark` / `System`), AI Tutor Behavior, Voice & Audio (including real browser voice picker, **Test Voice**, and Tamil native voice availability diagnostics), Languages, Learning Preferences, Blind Mode Defaults, Accessibility, Privacy & Local Data Management, and About & Mode Diagnostics.

---

## 4. Target Users

- Secondary and university students studying STEM, coding, or humanities in a non-native language.
- First-generation and multilingual learners who understand concepts faster when explained in their home language (such as Tamil, Hindi, Spanish, or Arabic).
- Language learners practicing spoken phrases and conversational scenarios while receiving explanations in their comfort language.
- Students with typing fatigue, visual scaling needs, or accessibility preferences who benefit from voice-driven, high-contrast, keyboard-navigable study sessions.

---

## 5. Universal Voice Control & How Voice Interaction Works

1. **Persistent Global Voice Assistant (`Alt+M` / `Escape`):** A single application-level `VoiceAssistantProvider` owns one persistent Web Speech instance that survives page navigation without resetting. A floating voice launcher and expandable assistant panel remain accessible on all 8 pages, with a deterministic 10-state voice machine (`idle`, `ready`, `listening`, `processing`, `executing`, `speaking`, `paused`, `error`, `permission-denied`, `unsupported`).
2. **Universal Voice Command Engine (`src/voice/`):** Natural spoken commands control the entire product—including English, Tamil, and Tanglish phrases (e.g., *"Open AI Tutor and explain Newton's laws in Tamil"*, *"Dark mode enable pannu"*, *"Home ku po"*, *"En progress kaatu"*, *"Give me a quiz on Geography"*, *"Voice stop pannu"*).
3. **Priority, Safety & Confirmation Guards:** Emergency **Stop** executes at Priority 1 and bypasses duplicate-command suppression; contradictory requests (*"Enable dark mode and light mode"*) and ambiguous language switches (*"Switch to Tamil"*) ask for clarification instead of guessing; destructive actions (*"Reset learning progress"*, *"Delete this conversation"*, *"Clear history"*) require explicit voice or on-screen confirmation.
4. **Manual Activation, Echo Prevention & Resilient TTS:** The microphone never activates automatically on page load. Starting the mic interrupts active tutor speech immediately; tab visibility changes release the mic safely; resilient chunked TTS supports **Pause / Resume / Stop**, adjustable speed, strict BCP-47 voice matching, and optional spoken command confirmations.
5. **Graceful Fallbacks:** On browsers without `SpeechRecognition` (such as Firefox) or when microphone permissions are denied, Speak2Learn shows a clear notice and provides full keyboard/text command input inside the Global Voice Assistant and tutor pages.

---

## 6. Supported Technologies

- **Frontend:** React 19, TypeScript (strict, zero `any`), Vite 8, Tailwind CSS v4 (with class-based Light/Dark/System themes), Lucide Icons, Web Speech API (`SpeechRecognition` + `SpeechSynthesis`), schema-validated browser `localStorage`.
- **Backend:** Node.js 22, Express 4, `@google/genai` SDK (server-side only).
- **Testing:** Node.js built-in test runner (`node --test`) + TypeScript static verification (`tsc --noEmit`).
- **Containers:** Multi-stage Docker (`node:22-alpine`) + Docker Compose.

---

## 7. Architecture Overview

```text
┌──────────────────────────────────────────────────────────────┐
│                Browser Client (React 19 SPA)                 │
│  8 Dedicated Pages (Hash Routing) + AppContext + localStorage│
│  Web Speech API (STT/TTS, Push-to-Talk, Hands-Free, Blint)   │
└──────────────────────────────┬───────────────────────────────┘
                               │ HTTP / JSON (No secrets in client)
                               ▼
┌──────────────────────────────────────────────────────────────┐
│               Express Server (server.ts :3000)               │
│    GET /api/health  |  GET /api/status  |  POST /api/tutor   │
│    Strict Input Validation + Static Frontend Serving (dist/) │
└──────────────┬───────────────────────────────┬───────────────┘
               │ GEMINI_API_KEY set            │ No API key
               ▼                               ▼
┌──────────────────────────────┐  ┌────────────────────────────┐
│    server/geminiTutor.ts     │  │    server/demoTutor.ts     │
│  @google/genai (server-only) │  │  Local Multilingual Demo   │
│   Model: gemini-4-hydrogen   │  │  12 Subjects · 8 Languages │
└──────────────────────────────┘  └────────────────────────────┘
```

---

## 8. Project Structure

```text
speak2learn/
├── server.ts                  # Express server, validated API routes, Vite dev / prod static serving
├── server/
│   ├── languages.ts           # Canonical 8 languages, 12 subjects, tutor preference allowlists
│   ├── geminiTutor.ts         # Server-side @google/genai integration with adaptive prompting
│   ├── demoTutor.ts           # Transparent local multilingual, Blint & context-aware demo engine
│   └── tutor.test.ts          # Automated unit and HTTP API integration tests
├── src/
│   ├── App.tsx                # Root provider, AppShell, and 8-page view switch
│   ├── index.css              # Tailwind v4 dark variant, typography, accessibility & voice styles
│   ├── types/tutor.ts         # Strict TypeScript contracts (settings, history, learning, voice)
│   ├── data/
│   │   ├── languages.ts       # 8-language metadata, localized nav/UI copy, starter prompts
│   │   └── exploreData.ts     # 12 subject topics, learning paths, quizzes, language packs
│   ├── store/storage.ts       # Schema-validated localStorage persistence, streak & MD export
│   ├── voice/
│   │   ├── voiceTypes.ts          # Strict TypeScript contracts for intents, states, confirmations
│   │   ├── voiceActionRegistry.ts # Centralized discoverable voice actions & page-aware suggestions
│   │   ├── intentResolver.ts      # Natural-language, Tamil/Tanglish, compound & safety resolver
│   │   ├── voiceCommandEngine.ts  # Modular domain handlers, dedupe guard & sequential executor
│   │   └── voiceCommandEngine.test.ts # Automated voice command matrix & hardening unit tests
│   ├── hooks/
│   │   └── useVoiceAssistant.ts # Web Speech STT/TTS, Push-to-Talk, Hands-Free, Pause/Resume
│   ├── context/
│   │   ├── AppContext.tsx            # Hash routing + history, shared page state, conversations, goals
│   │   └── VoiceAssistantContext.tsx # Persistent single-instance Global Voice Assistant provider
│   ├── components/
│   │   ├── AppShell.tsx              # Collapsible desktop sidebar, mobile drawer, persistent voice mount
│   │   ├── GlobalVoiceAssistant.tsx  # Persistent floating mic launcher & expandable command panel
│   │   ├── ConversationStage.tsx     # Message thread, TTS replay, Save Concept, follow-ups
│   │   └── VoiceControlDock.tsx      # Primary voice dock, Push-to-Talk, Hands-Free, text fallback
│   └── pages/
│       ├── HomePage.tsx             # Personal learning dashboard & daily goals
│       ├── TutorPage.tsx            # Conversational AI Tutor + adaptation controls
│       ├── BlintModePage.tsx        # Immersive voice-first studio & resonance orb
│       ├── ExplorePage.tsx          # 12 subjects, custom topic launcher, interactive quizzes
│       ├── LanguageLearningPage.tsx # 5 separated language controls, pronunciation & role-play
│       ├── MyLearningPage.tsx       # Real tracked metrics, milestones & saved concepts
│       ├── HistoryPage.tsx          # Searchable archive, resume, rename, bookmark, MD export
│       └── SettingsPage.tsx         # 9-section settings center (theme, voice, a11y, privacy)
├── docs/
│   ├── DEMO_SCRIPT.md         # 3-minute hackathon video demonstration plan
│   └── PITCH_DECK.md          # Complete 15-slide hackathon pitch deck content
├── Dockerfile                 # Multi-stage non-root production container (Node 22 Alpine, USER node)
├── docker-compose.yml         # Zero-secret fresh-clone Docker Compose config (port 3000)
├── .dockerignore
├── .env.example               # Placeholder-only environment template
└── package.json
```

---

## 9. Prerequisites

- **For Docker Compose (recommended for evaluation):** Docker Engine and Docker Compose v2.
- **For Local Development:** Node.js `>= 22.18` and npm `>= 10`.
- **For Voice Features:** A modern Chromium-based browser (Chrome, Edge) or Safari on `http://localhost:3000` or HTTPS with microphone access.

---

## 10. Installation & Local Startup

```bash
git clone <your-public-repo-url>
cd speak2learn
npm install
```

No `.env` file or API key is required to install or launch Speak2Learn.

### Development Mode

```bash
npm run dev
```

Open: **http://localhost:3000**

### Production Build & Start Locally

```bash
npm run build
NODE_ENV=production npm start
```

Open: **http://localhost:3000**

---

## 11. Docker Setup Instructions

Speak2Learn launches cleanly from a fresh clone without creating a `.env` file:

```bash
docker compose up --build
```

Open: **http://localhost:3000**

To run in the background:

```bash
docker compose up --build -d
```

To enable live Gemini AI inside Docker (optional):

```bash
GEMINI_API_KEY="your_real_key" docker compose up --build
```

To stop and remove the container:

```bash
docker compose down
```

---

## 12. Environment Variables & `.env.example`

See `.env.example` for all supported variables:

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | No | *(empty)* | Enables live server-side Gemini AI (`gemini-4-hydrogen`). Kept strictly on the server and never sent to the browser. |
| `PORT` | No | `3000` | HTTP port exposed by the Express server. |
| `APP_URL` | No | `http://localhost:3000` | Optional public application URL reference. |

Never commit a real `.env` file containing secrets. `.gitignore` excludes `.env*` while keeping `.env.example`.

---

## 13. Demonstration Mode Explanation

When `GEMINI_API_KEY` is absent or left as the placeholder value:

- Speak2Learn starts normally and displays a clear **Local Demonstration Mode** notice and `Demo Tutor` label on responses.
- It never pretends local responses come from a live external AI API.
- Evaluators can test the complete voice-first and multi-page experience—greetings, Gravity, Photosynthesis, Python, Algebra, Fractions, Atoms, Newton's Laws, Electricity, English Tenses, Solar System, Silk Road (History), Water Cycle (Geography), Internet & AI (Technology), Why the Sky Is Blue (Everyday Science), Blint Socratic prompts, mid-conversation language switches (e.g., *"Explain in Tamil"*), real-life examples, simpler analogies, quizzes, and language-learning phrases across all 8 supported languages.

---

## 14. Privacy & Local Persistence

- Conversations, settings, daily goals, saved concepts, and learning statistics are stored locally in the browser (`localStorage` with schema validation and corrupted-data recovery).
- Zero analytics trackers or third-party data brokers are included.
- Students can export any conversation to Markdown, reset learning metrics, clear conversation history, or clear all local Speak2Learn data at any time from **Settings → Privacy**.

---

## 15. Limitations

- **Browser Speech Recognition Coverage:** `SpeechRecognition` is supported primarily in Chrome, Edge, and Safari; Firefox users automatically receive the accessible text fallback.
- **Installed OS Voice Packs:** Speech synthesis quality and native language voices (e.g., Tamil `ta-IN`, Hindi `hi-IN`, Japanese `ja-JP`, Arabic `ar-SA`) depend on voices installed in the user's browser/OS. Speak2Learn never mislabels an English voice as Tamil and shows a clear notice when a native voice pack is missing while displaying the full readable answer.
- **Local-Only Persistence:** Saved conversations and study progress stay in the user's current browser profile rather than syncing across devices (no cloud account database is required).
- **Local Demo Knowledge Scope:** Without `GEMINI_API_KEY`, niche questions outside the built-in curriculum topics receive an honest demo-mode response guiding the user to supported demo concepts or live API configuration.

---

## 16. Testing Instructions

```bash
# TypeScript static type check
npm run lint

# Automated backend API + Universal Voice Command Engine unit tests (31 tests)
npm test

# Production bundle build verification
npm run build
```

---

## 17. Future Improvements

- **Server-Side Neural Speech Fallback:** Optional neural STT/TTS audio streaming so regional languages like Tamil and Hindi sound equally crisp across every browser and OS.
- **Interactive Visual Diagrams:** Pair spoken explanations with step-by-step interactive diagrams for math equations and science concepts.
- **Optional Cross-Device Sync:** Opt-in student profiles for syncing saved concepts and conversation archives across phone and laptop.
- **Expanded Regional Languages:** Add Telugu, Bengali, Marathi, Swahili, and Portuguese curricula.
