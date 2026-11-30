import type { LanguageOption, PageId, SubjectId } from '../types/tutor';

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  {
    code: 'en-US',
    shortCode: 'en',
    name: 'English',
    nativeName: 'English',
    direction: 'ltr',
    sampleSentence: 'Hello! I am Speak2Learn, ready to help you learn clearly.',
  },
  {
    code: 'ta-IN',
    shortCode: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    direction: 'ltr',
    sampleSentence: 'வணக்கம்! நான் Speak2Learn, உங்கள் கற்றல் தோழன்.',
  },
  {
    code: 'hi-IN',
    shortCode: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    direction: 'ltr',
    sampleSentence: 'नमस्ते! मैं Speak2Learn हूँ, आपकी सीखने में मदद के लिए तैयार।',
  },
  {
    code: 'es-ES',
    shortCode: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    direction: 'ltr',
    sampleSentence: '¡Hola! Soy Speak2Learn, listo para ayudarte a aprender.',
  },
  {
    code: 'fr-FR',
    shortCode: 'fr',
    name: 'French',
    nativeName: 'Français',
    direction: 'ltr',
    sampleSentence: 'Bonjour ! Je suis Speak2Learn, prêt à vous accompagner.',
  },
  {
    code: 'de-DE',
    shortCode: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    direction: 'ltr',
    sampleSentence: 'Hallo! Ich bin Speak2Learn, bereit zum gemeinsamen Lernen.',
  },
  {
    code: 'ja-JP',
    shortCode: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    direction: 'ltr',
    sampleSentence: 'こんにちは！Speak2Learnです。一緒に楽しく学びましょう。',
  },
  {
    code: 'ar-SA',
    shortCode: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    direction: 'rtl',
    sampleSentence: 'مرحباً! أنا Speak2Learn، جاهز لمساعدتك على التعلم بسهولة.',
  },
] as const;

export interface SubjectOption {
  id: SubjectId;
  label: string;
  shortLabel: string;
}

export const SUBJECT_OPTIONS: readonly SubjectOption[] = [
  { id: 'any', label: 'Any Topic', shortLabel: 'Any' },
  { id: 'mathematics', label: 'Mathematics', shortLabel: 'Math' },
  { id: 'physics', label: 'Physics', shortLabel: 'Physics' },
  { id: 'chemistry', label: 'Chemistry', shortLabel: 'Chemistry' },
  { id: 'biology', label: 'Biology', shortLabel: 'Biology' },
  { id: 'computer-science', label: 'Computer Science', shortLabel: 'CS' },
  { id: 'english', label: 'English', shortLabel: 'English' },
  { id: 'general-knowledge', label: 'General Knowledge', shortLabel: 'General' },
  { id: 'history', label: 'History', shortLabel: 'History' },
  { id: 'geography', label: 'Geography', shortLabel: 'Geography' },
  { id: 'technology', label: 'Technology', shortLabel: 'Tech' },
  { id: 'everyday-science', label: 'Everyday Science', shortLabel: 'Everyday' },
  { id: 'other', label: 'Other Topics', shortLabel: 'Other' },
] as const;

export interface LocalizedUiCopy {
  nav: Record<PageId, string>;
  welcomeHeading: string;
  welcomeSubheading: string;
  tapToSpeak: string;
  holdToSpeak: string;
  stopListening: string;
  inputPlaceholder: string;
  sendLabel: string;
  readyLabel: string;
  listeningLabel: string;
  processingLabel: string;
  speakingLabel: string;
  pausedLabel: string;
  listenButton: string;
  stopSpeechButton: string;
  tryAskingLabel: string;
}

const UI_COPY_BY_SHORT_CODE: Record<string, LocalizedUiCopy> = {
  en: {
    nav: {
      home: 'Home',
      tutor: 'AI Tutor',
      blint: 'Blind Mode',
      explore: 'Explore Learning',
      languages: 'Language Learning',
      learning: 'My Learning',
      history: 'History',
      settings: 'Settings',
    },
    welcomeHeading: 'Ask any question out loud, in your language.',
    welcomeSubheading:
      'Press the microphone to talk naturally with your tutor, or type a question below. No subject setup required.',
    tapToSpeak: 'Tap to Speak',
    holdToSpeak: 'Hold to Speak',
    stopListening: 'Stop Listening',
    inputPlaceholder: 'Or type anything you want to ask (e.g., "Explain gravity simply")...',
    sendLabel: 'Send',
    readyLabel: 'Ready to listen',
    listeningLabel: 'Listening — speak naturally',
    processingLabel: 'Tutor is thinking...',
    speakingLabel: 'Tutor is speaking',
    pausedLabel: 'Speech paused',
    listenButton: 'Listen',
    stopSpeechButton: 'Stop voice',
    tryAskingLabel: 'Try asking out loud or click a starter question',
  },
  ta: {
    nav: {
      home: 'முகப்பு',
      tutor: 'AI ஆசிரியர்',
      blint: 'Blind பயன்முறை',
      explore: 'பாடங்கள்',
      languages: 'மொழி கற்றல்',
      learning: 'எனது கற்றல்',
      history: 'வரலாறு',
      settings: 'அமைப்புகள்',
    },
    welcomeHeading: 'உங்கள் மொழியில் எந்தக் கேள்வியையும் பேசி கேளுங்கள்.',
    welcomeSubheading:
      'மைக்ரோஃபோனை அழுத்தி இயல்பாகப் பேசுங்கள் அல்லது கீழே தட்டச்சு செய்யுங்கள். எளிமையான தமிழ் விளக்கம் உடனே கிடைக்கும்.',
    tapToSpeak: 'பேச அழுத்தவும்',
    holdToSpeak: 'அழுத்திப் பேசவும்',
    stopListening: 'நிறுத்தவும்',
    inputPlaceholder: 'அல்லது கேள்வியைத் தட்டச்சு செய்யவும் (எ.கா. "ஈர்ப்பு விசை என்றால் என்ன?")...',
    sendLabel: 'அனுப்பு',
    readyLabel: 'கேட்கத் தயார்',
    listeningLabel: 'கவனிக்கிறது — இப்போது பேசுங்கள்',
    processingLabel: 'பதில் தயாராகிறது...',
    speakingLabel: 'ஆசிரியர் பேசுகிறார்',
    pausedLabel: 'குரல் இடைநிறுத்தம்',
    listenButton: 'கேட்க',
    stopSpeechButton: 'குரலை நிறுத்து',
    tryAskingLabel: 'இவற்றில் ஒன்றைக் கேட்கலாம் அல்லது சொந்தமாகப் பேசலாம்',
  },
  hi: {
    nav: {
      home: 'होम',
      tutor: 'AI ट्यूटर',
      blint: 'Blind मोड',
      explore: 'विषय खोजें',
      languages: 'भाषा सीखें',
      learning: 'मेरी प्रगति',
      history: 'इतिहास',
      settings: 'सेटिंग्स',
    },
    welcomeHeading: 'अपनी भाषा में बोलकर कोई भी सवाल पूछें।',
    welcomeSubheading:
      'माइक्रोफ़ोन दबाकर स्वाभाविक रूप से बात करें या नीचे टाइप करें। कठिन विषय भी सरल शब्दों में समझें।',
    tapToSpeak: 'बोलने के लिए दबाएँ',
    holdToSpeak: 'दबाकर बोलें',
    stopListening: 'सुनना बंद करें',
    inputPlaceholder: 'या यहाँ प्रश्न लिखें (जैसे, "गुरुत्वाकर्षण क्या है?")...',
    sendLabel: 'भेजें',
    readyLabel: 'सुनने के लिए तैयार',
    listeningLabel: 'सुन रहा है — अभी बोलें',
    processingLabel: 'ट्यूटर सोच रहा है...',
    speakingLabel: 'ट्यूटर बोल रहा है',
    pausedLabel: 'आवाज़ रुकी है',
    listenButton: 'सुनें',
    stopSpeechButton: 'आवाज़ रोकें',
    tryAskingLabel: 'बोलकर पूछें या नीचे दिए किसी सवाल पर क्लिक करें',
  },
  es: {
    nav: {
      home: 'Inicio',
      tutor: 'Tutor IA',
      blint: 'Modo Blind',
      explore: 'Explorar',
      languages: 'Idiomas',
      learning: 'Mi Aprendizaje',
      history: 'Historial',
      settings: 'Ajustes',
    },
    welcomeHeading: 'Haz cualquier pregunta en voz alta, en tu idioma.',
    welcomeSubheading:
      'Pulsa el micrófono para hablar con naturalidad con tu tutor o escribe tu pregunta abajo.',
    tapToSpeak: 'Tocar para hablar',
    holdToSpeak: 'Mantén para hablar',
    stopListening: 'Detener escucha',
    inputPlaceholder: 'O escribe tu pregunta aquí (ej., "¿Qué es la gravedad?")...',
    sendLabel: 'Enviar',
    readyLabel: 'Listo para escuchar',
    listeningLabel: 'Escuchando — habla ahora',
    processingLabel: 'El tutor está pensando...',
    speakingLabel: 'El tutor está hablando',
    pausedLabel: 'Voz en pausa',
    listenButton: 'Escuchar',
    stopSpeechButton: 'Detener voz',
    tryAskingLabel: 'Prueba preguntar en voz alta o elige un tema inicial',
  },
  fr: {
    nav: {
      home: 'Accueil',
      tutor: 'Tuteur IA',
      blint: 'Mode Blind',
      explore: 'Explorer',
      languages: 'Langues',
      learning: 'Mon Parcours',
      history: 'Historique',
      settings: 'Paramètres',
    },
    welcomeHeading: 'Posez n’importe quelle question à voix haute, dans votre langue.',
    welcomeSubheading:
      'Appuyez sur le micro pour parler naturellement à votre tuteur ou écrivez votre question ci-dessous.',
    tapToSpeak: 'Appuyer pour parler',
    holdToSpeak: 'Maintenir pour parler',
    stopListening: 'Arrêter l’écoute',
    inputPlaceholder: 'Ou écrivez votre question ici (ex. : « Qu’est-ce que la gravité ? »)...',
    sendLabel: 'Envoyer',
    readyLabel: 'Prêt à écouter',
    listeningLabel: 'Écoute en cours — parlez',
    processingLabel: 'Le tuteur réfléchit...',
    speakingLabel: 'Le tuteur parle',
    pausedLabel: 'Voix en pause',
    listenButton: 'Écouter',
    stopSpeechButton: 'Arrêter la voix',
    tryAskingLabel: 'Essayez à voix haute ou cliquez sur un exemple',
  },
  de: {
    nav: {
      home: 'Startseite',
      tutor: 'KI-Tutor',
      blint: 'Blind-Modus',
      explore: 'Entdecken',
      languages: 'Sprachen',
      learning: 'Mein Lernen',
      history: 'Verlauf',
      settings: 'Einstellungen',
    },
    welcomeHeading: 'Stell jede Frage laut, in deiner Sprache.',
    welcomeSubheading:
      'Tippe auf das Mikrofon, um natürlich mit deinem Tutor zu sprechen, oder gib deine Frage unten ein.',
    tapToSpeak: 'Zum Sprechen tippen',
    holdToSpeak: 'Gedrückt halten',
    stopListening: 'Zuhören stoppen',
    inputPlaceholder: 'Oder gib deine Frage ein (z. B. „Was ist Schwerkraft?“)...',
    sendLabel: 'Senden',
    readyLabel: 'Bereit zum Zuhören',
    listeningLabel: 'Hört zu — sprich jetzt',
    processingLabel: 'Tutor denkt nach...',
    speakingLabel: 'Tutor spricht',
    pausedLabel: 'Sprache pausiert',
    listenButton: 'Anhören',
    stopSpeechButton: 'Stimme stoppen',
    tryAskingLabel: 'Sprich einfach los oder wähle eine Beispielfrage',
  },
  ja: {
    nav: {
      home: 'ホーム',
      tutor: 'AIチューター',
      blint: 'Blindモード',
      explore: '学習を探す',
      languages: '語学学習',
      learning: '学習の記録',
      history: '会話履歴',
      settings: '設定',
    },
    welcomeHeading: '自分の言葉で、声に出して何でも質問しよう。',
    welcomeSubheading:
      'マイクボタンを押して話しかけるか、下の入力欄に質問を入力してください。',
    tapToSpeak: '話しかける',
    holdToSpeak: '長押しで話す',
    stopListening: '録音を止める',
    inputPlaceholder: 'または質問を入力（例：「重力とは何ですか？」）...',
    sendLabel: '送信',
    readyLabel: '音声入力の準備完了',
    listeningLabel: '聞き取り中 — お話しください',
    processingLabel: '考えています...',
    speakingLabel: '音声で説明中',
    pausedLabel: '一時停止中',
    listenButton: '音声で聞く',
    stopSpeechButton: '音声を止める',
    tryAskingLabel: '声で質問するか、下のトピックを選んでみてください',
  },
  ar: {
    nav: {
      home: 'الرئيسية',
      tutor: 'المعلم الذكي',
      blint: 'وضع Blind',
      explore: 'استكشاف',
      languages: 'تعلم اللغات',
      learning: 'تقدمي',
      history: 'السجل',
      settings: 'الإعدادات',
    },
    welcomeHeading: 'اطرح أي سؤال بصوتك، بلغتك المفضلة.',
    welcomeSubheading:
      'اضغط على الميكروفون للتحدث بشكل طبيعي مع المعلم، أو اكتب سؤالك في الأسفل.',
    tapToSpeak: 'اضغط للتحدث',
    holdToSpeak: 'اضغط مع الاستمرار',
    stopListening: 'إيقاف الاستماع',
    inputPlaceholder: 'أو اكتب سؤالك هنا (مثلاً: "ما هي الجاذبية؟")...',
    sendLabel: 'إرسال',
    readyLabel: 'جاهز للاستماع',
    listeningLabel: 'يستمع الآن — تحدث',
    processingLabel: 'المعلم يفكر...',
    speakingLabel: 'المعلم يتحدث',
    pausedLabel: 'الصوت متوقف مؤقتاً',
    listenButton: 'استمع',
    stopSpeechButton: 'إيقاف الصوت',
    tryAskingLabel: 'جرّب التحدث أو اختر سؤالاً للبدء',
  },
};

export function getLanguageOption(code: string): LanguageOption {
  return (
    LANGUAGE_OPTIONS.find((item) => item.code === code) ?? LANGUAGE_OPTIONS[0]
  );
}

export function getLocalizedUiCopy(languageCode: string): LocalizedUiCopy {
  const lang = getLanguageOption(languageCode);
  return UI_COPY_BY_SHORT_CODE[lang.shortCode] ?? UI_COPY_BY_SHORT_CODE.en;
}

export function getSubjectLabel(subjectId: SubjectId): string {
  return SUBJECT_OPTIONS.find((s) => s.id === subjectId)?.label ?? 'Any Topic';
}

const SUBJECT_STARTERS_EN: Record<SubjectId, string[]> = {
  any: [
    'What is gravity?',
    'Explain photosynthesis simply',
    'Teach me Python basics',
    'Why is the sky blue?',
  ],
  mathematics: [
    'How do I solve 2x + 4 = 12?',
    'Explain algebra like a balance scale',
    'What is algebra used for?',
    'Quiz me on solving simple equations',
  ],
  physics: [
    'What is gravity?',
    'Give me an everyday example of gravity',
    'Explain gravity in Tamil',
    'Quiz me on gravity',
  ],
  chemistry: [
    'What are atoms and molecules?',
    'What is water (H2O) made of?',
    'Give me an easy analogy for atoms',
    'Quiz me on atoms',
  ],
  biology: [
    'Explain photosynthesis simply',
    'Give me a real-life example of photosynthesis',
    'Explain photosynthesis in Hindi',
    'Quiz me on photosynthesis',
  ],
  'computer-science': [
    'Teach me Python basics',
    'Show me a tiny Python loop example',
    'Explain Python using a simple analogy',
    'Quiz me on Python variables',
  ],
  english: [
    'Explain English past, present, and future tenses',
    'Give me examples of verb tenses',
    'Explain English tenses in Tamil',
    'Quiz me on verb tenses',
  ],
  'general-knowledge': [
    'Why is the sky blue?',
    'How does the Internet work?',
    'Tell me about the Silk Road',
    'How does the water cycle work?',
  ],
  history: [
    'Tell me about the Silk Road',
    'How did paper-making spread along the Silk Road?',
    'Give me a simple analogy for the Silk Road',
    'Quiz me on the Silk Road',
  ],
  geography: [
    'How does the water cycle work?',
    'Give me an everyday example of condensation',
    'Explain the water cycle simply',
    'Quiz me on the water cycle',
  ],
  technology: [
    'How do the Internet and AI work?',
    'Explain the Internet using a simple analogy',
    'How does a webpage load so quickly?',
    'Quiz me on how the Internet works',
  ],
  'everyday-science': [
    'Why is the sky blue?',
    'Why are sunsets orange and red?',
    'Explain sky color simply',
    'Quiz me on light scattering',
  ],
  other: [
    'Hi, how are you?',
    'What should I learn next?',
    'Help me study smarter for exams',
    'Can we practice conversational Spanish?',
  ],
};

const GENERAL_STARTERS_BY_LANG: Record<string, string[]> = {
  ta: [
    'ஈர்ப்பு விசை என்றால் என்ன?',
    'ஒளிச்சேர்க்கை எப்படி நடக்கிறது?',
    'பைதான் அடிப்படைகளைக் கற்றுக்கொடுங்கள்',
    'வானம் ஏன் நீலமாகத் தெரிகிறது?',
  ],
  hi: [
    'गुरुत्वाकर्षण क्या है?',
    'प्रकाश संश्लेषण को सरल भाषा में समझाएँ',
    'पायथन की बेसिक्स सिखाएँ',
    'आसमान नीला क्यों दिखता है?',
  ],
  es: [
    '¿Qué es la gravedad?',
    'Explica la fotosíntesis de forma sencilla',
    'Enséñame Python básico',
    '¿Por qué el cielo es azul?',
  ],
  fr: [
    'Qu’est-ce que la gravité ?',
    'Explique la photosynthèse simplement',
    'Apprends-moi les bases de Python',
    'Pourquoi le ciel est-il bleu ?',
  ],
  de: [
    'Was ist Schwerkraft?',
    'Erkläre Fotosynthese einfach',
    'Erkläre mir die Grundlagen von Python',
    'Warum ist der Himmel blau?',
  ],
  ja: [
    '重力とは何ですか？',
    '光合成を簡単に教えてください',
    'Pythonの基本を教えてください',
    '空はなぜ青いのですか？',
  ],
  ar: [
    'ما هي الجاذبية؟',
    'اشرح البناء الضوئي ببساطة',
    'علّمني أساسيات لغة بايثون',
    'لماذا تبدو السماء زرقاء؟',
  ],
};

export function getStarterPrompts(
  subject: SubjectId,
  explanationLanguageCode: string
): string[] {
  const lang = getLanguageOption(explanationLanguageCode);
  if (subject === 'any' && lang.shortCode !== 'en') {
    return GENERAL_STARTERS_BY_LANG[lang.shortCode] ?? SUBJECT_STARTERS_EN.any;
  }
  return SUBJECT_STARTERS_EN[subject] ?? SUBJECT_STARTERS_EN.any;
}
