# Speak2Learn v2.2 — 3-Minute Hackathon Video Demonstration Script

**Target Duration:** 2 minutes 45 seconds (strictly under the 3-minute limit)  
**Requirements:** Chrome or Edge browser open to `http://localhost:3000` (works with or without a `GEMINI_API_KEY`—zero secret setup required).

---

## Pre-Recording Checklist

- Start the app with `docker compose up --build` (or `npm run dev`) and confirm `http://localhost:3000` loads cleanly.
- Verify microphone permission is granted for `localhost:3000` in Chrome/Edge.
- Keep **Auto-Speak Responses** enabled in **Settings → Voice & Audio** and system audio audible.
- Use a clean browser window at 1280×720 or 1920×1080 resolution with no distracting tabs.

---

## Timed Script

### 0:00 – 0:20 | Problem & Voice-First Home Hero
**Visual:** Open `http://localhost:3000` on the **Home** dashboard showing *"Your AI learning companion. Just speak."* and the prominent **Start Voice Learning** button plus the persistent bottom-right Global Voice Assistant.  
**Narration:**
> "Millions of students hesitate to ask questions in class because of language barriers, typing friction, and intimidating interfaces. This is **Speak2Learn v2.2**—a universally voice-controlled, multilingual AI learning companion where you don't just chat by voice, you control the entire application naturally by speaking."

### 0:20 – 0:55 | Universal Compound & Tanglish Voice Control
**Action:**
1. Click **Start Voice Learning** (or press `Alt+M`) on Home and say a compound command: *"Open AI Tutor and explain Newton's laws in Tamil."*
2. Show Speak2Learn navigating automatically to **AI Tutor**, switching Explanation Language to **Tamil (தமிழ்)** without touching other language settings, and speaking the explanation aloud.
3. Say *"Stop"* (or press `Escape`) to demonstrate Priority-1 instant voice interruption.
4. Click the Global Voice Assistant and say *"Open my voice settings"* or a Tanglish command like *"Dark mode enable pannu"* followed by *"Save this concept."*

**Narration:**
> "Notice how one spoken sentence navigates to AI Tutor, updates the explanation language to Tamil while keeping all five language settings independent, and answers aloud. Saying 'Stop' interrupts immediately, and Speak2Learn even understands natural Tamil and Tanglish commands like 'Dark mode enable pannu' from any page."

### 0:55 – 1:30 | Blint Mode — Voice-Controlled Immersive Studio
**Action:**
1. Say *"Enter Blint Mode"* via the persistent Global Voice Assistant (no mouse click needed).
2. Point out the calm, distraction-free workspace and central **Voice Resonance Orb** carrying over the exact same active conversation.
3. Click the orb and ask: *"Give me a real-life example."*
4. Say *"Show transcript"* to open the slide-over transcript by voice, then say *"Exit Blint Mode."*

**Narration:**
> "Saying 'Enter Blint Mode' transitions seamlessly while preserving your active conversation and persistent voice assistant. You can ask for examples, open or hide transcripts by voice, and exit hands-free."

### 1:30 – 2:05 | Language Learning Center & Explore Quizzes
**Action:**
1. Open **Language Learning** to show the 5 independent language controls (Explanation, Learning, Speech Recognition, Interface, and Tutor Voice) plus clicking **Listen** on a phrase card.
2. Open **Explore Learning**, filter or click a topic card (e.g., *Why Is the Sky Blue?* or *Photosynthesis*), and answer one interactive quiz question to show instant feedback and real progress recording.

**Narration:**
> "In **Language Learning**, students independently control their explanation language, target language, speech recognition, interface, and tutor voice—practicing real phrases and role-plays. In **Explore Learning**, they can launch any of 12 subjects or any custom topic directly into voice tutoring or test themselves with quick quizzes."

### 2:05 – 2:30 | My Learning, History Export & Settings Accessibility
**Action:**
1. Briefly open **My Learning** to show real tracked metrics and the saved Gravity concept.
2. Open **Conversation History** to show search, bookmarking, and one-click **Export Markdown**.
3. Open **Settings** and toggle **Dark** theme (or show **Test Voice** and **Accessibility** text-size / high-contrast controls).

**Narration:**
> "Every session is saved locally with zero account friction—students track real progress, export transcripts as Markdown, switch themes, test browser voices, and adjust accessibility controls like text size and high contrast."

### 2:30 – 2:45 | Reliability, Docker & Closing Impact
**Visual:** Return to **Home** or **Blint Mode**.  
**Narration:**
> "Speak2Learn runs locally via Docker Compose on port 3000 with zero API keys required using a transparent Local Demo Engine, and connects to server-side Gemini AI when configured. Thank you!"
