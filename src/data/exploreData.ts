import type { DifficultyLevel, SubjectId } from '../types/tutor';

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ExploreTopic {
  id: string;
  title: string;
  subject: SubjectId;
  difficulty: DifficultyLevel;
  summary: string;
  estimatedMinutes: number;
  learningPath: string[];
  starterQuestion: string;
  quiz: QuizQuestion[];
}

export const EXPLORE_TOPICS: readonly ExploreTopic[] = [
  {
    id: 'topic-gravity',
    title: 'Gravity & Planetary Orbits',
    subject: 'physics',
    difficulty: 'beginner',
    summary: 'Discover how mass creates gravitational pull, keeps us grounded, and drives Moon orbits and ocean tides.',
    estimatedMinutes: 8,
    learningPath: ['What is mass?', 'Earth’s gravitational pull', 'Orbits & ocean tides'],
    starterQuestion: 'What is gravity and why does it keep the Moon orbiting Earth?',
    quiz: [
      {
        id: 'g1',
        question: 'What property determines how strongly an object pulls on other objects via gravity?',
        options: ['Its color', 'Its mass', 'Its temperature', 'Its shape'],
        correctIndex: 1,
        explanation: 'Every object with mass exerts gravity—the greater the mass, the stronger the gravitational pull.',
      },
      {
        id: 'g2',
        question: 'Which everyday ocean phenomenon is caused largely by the Moon’s gravity?',
        options: ['Ocean tides', 'Saltiness', 'Wave color', 'Coral growth'],
        correctIndex: 0,
        explanation: 'The Moon’s gravitational pull creates rising and falling ocean tides on Earth.',
      },
    ],
  },
  {
    id: 'topic-algebra',
    title: 'Algebra & Balancing Equations',
    subject: 'mathematics',
    difficulty: 'beginner',
    summary: 'Master solving for unknown variables like x using the golden rule of equation balance.',
    estimatedMinutes: 10,
    learningPath: ['Variables as placeholders', 'Keeping both sides balanced', 'Solving two-step equations'],
    starterQuestion: 'Explain algebra simply and walk me through solving 2x + 4 = 12.',
    quiz: [
      {
        id: 'a1',
        question: 'In 2x + 4 = 12, what is the value of x?',
        options: ['x = 2', 'x = 4', 'x = 6', 'x = 8'],
        correctIndex: 1,
        explanation: 'Subtract 4 from both sides (2x = 8), then divide both sides by 2 to get x = 4.',
      },
      {
        id: 'a2',
        question: 'If you subtract 5 from the left side of an equation, what must you do to the right side?',
        options: ['Add 5', 'Multiply by 5', 'Subtract 5', 'Do nothing'],
        correctIndex: 2,
        explanation: 'Equations stay true only when the same operation is applied equally to both sides.',
      },
    ],
  },
  {
    id: 'topic-photosynthesis',
    title: 'Photosynthesis & Plant Energy',
    subject: 'biology',
    difficulty: 'beginner',
    summary: 'See how green leaves transform sunlight, water, and carbon dioxide into sugar and fresh oxygen.',
    estimatedMinutes: 7,
    learningPath: ['Inputs: water, CO2, sunlight', 'Role of chlorophyll', 'Outputs: glucose & oxygen'],
    starterQuestion: 'Explain photosynthesis step by step with a simple analogy.',
    quiz: [
      {
        id: 'p1',
        question: 'Which gas do green plants release into the air during photosynthesis?',
        options: ['Oxygen', 'Nitrogen', 'Helium', 'Argon'],
        correctIndex: 0,
        explanation: 'Plants convert water and carbon dioxide into glucose and release oxygen we breathe.',
      },
      {
        id: 'p2',
        question: 'What green pigment in leaves absorbs sunlight energy?',
        options: ['Hemoglobin', 'Chlorophyll', 'Keratin', 'Melanin'],
        correctIndex: 1,
        explanation: 'Chlorophyll captures light energy inside plant cells to power photosynthesis.',
      },
    ],
  },
  {
    id: 'topic-atoms',
    title: 'Atoms, Electrons & Molecules',
    subject: 'chemistry',
    difficulty: 'intermediate',
    summary: 'Understand protons, neutrons, electrons, and how atoms bond into everyday molecules like water.',
    estimatedMinutes: 10,
    learningPath: ['Inside the atomic nucleus', 'Electron shells', 'Bonding into molecules'],
    starterQuestion: 'What are atoms and how do they bond into molecules like H2O?',
    quiz: [
      {
        id: 'c1',
        question: 'Which particle in an atom carries a negative electrical charge?',
        options: ['Proton', 'Neutron', 'Electron', 'Nucleus'],
        correctIndex: 2,
        explanation: 'Electrons carry a negative charge and move around the positively charged nucleus.',
      },
      {
        id: 'c2',
        question: 'How many hydrogen atoms are in one water molecule (H2O)?',
        options: ['1', '2', '3', '4'],
        correctIndex: 1,
        explanation: 'The formula H2O means two hydrogen atoms bonded to one oxygen atom.',
      },
    ],
  },
  {
    id: 'topic-python',
    title: 'Python Fundamentals: Variables & Loops',
    subject: 'computer-science',
    difficulty: 'beginner',
    summary: 'Start thinking like a programmer with variables, conditions, and readable Python loops.',
    estimatedMinutes: 12,
    learningPath: ['Storing values in variables', 'Making choices with if', 'Repeating tasks with loops'],
    starterQuestion: 'Teach me Python basics with a small example I can understand quickly.',
    quiz: [
      {
        id: 'py1',
        question: 'In Python, if score = 10 and then score = score + 5, what is score?',
        options: ['10', '15', '105', 'Error'],
        correctIndex: 1,
        explanation: 'Python evaluates score + 5 (15) and stores the new result back in score.',
      },
      {
        id: 'py2',
        question: 'How many times does `for i in range(3):` run its loop body?',
        options: ['2 times', '3 times', '4 times', 'Infinite'],
        correctIndex: 1,
        explanation: 'range(3) produces 0, 1, and 2—running the loop body exactly 3 times.',
      },
    ],
  },
  {
    id: 'topic-english-tenses',
    title: 'English Verb Tenses in Conversation',
    subject: 'english',
    difficulty: 'beginner',
    summary: 'Build natural confidence using past, present, future, and continuous tenses in real speech.',
    estimatedMinutes: 8,
    learningPath: ['Past, present, future basics', 'Continuous actions', 'Spoken conversation drills'],
    starterQuestion: 'Explain English tenses simply with everyday speaking examples.',
    quiz: [
      {
        id: 'e1',
        question: 'Which sentence describes an action happening right now?',
        options: ['I walked home.', 'I will walk home.', 'I am walking home.', 'I walk every Monday.'],
        correctIndex: 2,
        explanation: '"I am walking home" uses the present continuous tense for an action in progress right now.',
      },
    ],
  },
  {
    id: 'topic-silk-road',
    title: 'The Silk Road & Cultural Exchange',
    subject: 'history',
    difficulty: 'intermediate',
    summary: 'Trace how ancient trade corridors carried silk, paper, mathematics, and science across Asia and Europe.',
    estimatedMinutes: 9,
    learningPath: ['Origins of Eurasian trade', 'Key cities & merchants', 'Spread of paper and science'],
    starterQuestion: 'Explain the Silk Road and how it changed world history.',
    quiz: [
      {
        id: 'h1',
        question: 'Besides silk and spices, what transformative invention spread westward via the Silk Road?',
        options: ['Paper-making', 'Jet engines', 'Microchips', 'Plastic'],
        correctIndex: 0,
        explanation: 'Paper-making originated in China and spread through Central Asia and the Middle East to Europe.',
      },
    ],
  },
  {
    id: 'topic-water-cycle',
    title: 'Earth’s Water Cycle & Weather',
    subject: 'geography',
    difficulty: 'beginner',
    summary: 'Follow water through evaporation, cloud condensation, rainfall, and rivers around our planet.',
    estimatedMinutes: 7,
    learningPath: ['Solar heating & evaporation', 'Cloud condensation', 'Precipitation & runoff'],
    starterQuestion: 'Explain how the water cycle works using everyday examples.',
    quiz: [
      {
        id: 'geo1',
        question: 'What is the process called when water vapor cools in the sky to form clouds?',
        options: ['Evaporation', 'Condensation', 'Erosion', 'Melting'],
        correctIndex: 1,
        explanation: 'Condensation turns cooling water vapor back into tiny liquid droplets that form clouds.',
      },
    ],
  },
  {
    id: 'topic-internet-ai',
    title: 'How the Internet & Modern AI Work',
    subject: 'technology',
    difficulty: 'intermediate',
    summary: 'Demystify data packets, DNS servers, and how machine learning finds patterns from examples.',
    estimatedMinutes: 11,
    learningPath: ['Packets & global networks', 'DNS & web requests', 'Pattern learning in AI'],
    starterQuestion: 'Explain how the Internet and AI work in plain language.',
    quiz: [
      {
        id: 't1',
        question: 'How does the Internet transmit large files like videos across networks?',
        options: [
          'As many small labeled packets',
          'Through a single physical wire dedicated to one user',
          'By mailing hard drives',
          'Only over Bluetooth',
        ],
        correctIndex: 0,
        explanation: 'Breaking data into small packets lets networks route traffic reliably and reassemble files quickly.',
      },
    ],
  },
  {
    id: 'topic-sky-blue',
    title: 'Why Is the Sky Blue & Sunsets Red?',
    subject: 'everyday-science',
    difficulty: 'advanced',
    summary: 'Explore Rayleigh scattering and why different wavelengths of sunlight paint daytime skies and sunsets.',
    estimatedMinutes: 8,
    learningPath: ['White light spectrum', 'Atmospheric scattering', 'Why sunset colors shift'],
    starterQuestion: 'Explain why the sky is blue and why sunsets turn orange and red.',
    quiz: [
      {
        id: 'es1',
        question: 'Which color wavelengths of sunlight scatter most strongly in Earth’s daytime atmosphere?',
        options: ['Shorter blue wavelengths', 'Longer red wavelengths', 'Infrared heat only', 'None scatter'],
        correctIndex: 0,
        explanation: 'Air molecules scatter shorter blue light waves far more strongly than longer red waves.',
      },
    ],
  },
  {
    id: 'topic-critical-study',
    title: 'Active Recall & Learning How to Learn',
    subject: 'general-knowledge',
    difficulty: 'intermediate',
    summary: 'Learn evidence-based study habits—explaining ideas aloud, spaced review, and self-quizzing.',
    estimatedMinutes: 6,
    learningPath: ['Explaining concepts in your own words', 'Spaced repetition', 'Testing yourself early'],
    starterQuestion: 'What is the best way to understand and remember difficult school topics?',
    quiz: [
      {
        id: 'gk1',
        question: 'Which study habit builds stronger long-term understanding?',
        options: [
          'Re-reading a page silently once',
          'Explaining the concept aloud in your own words',
          'Highlighting every sentence',
          'Cramming 5 minutes before class',
        ],
        correctIndex: 1,
        explanation: 'Explaining an idea out loud (the Feynman technique) immediately exposes gaps and strengthens recall.',
      },
    ],
  },
  {
    id: 'topic-open-curiosity',
    title: 'Ask About Any Career, Hobby, or Idea',
    subject: 'other',
    difficulty: 'advanced',
    summary: 'Speak2Learn is not restricted to school textbooks—explore music, personal finance, interviews, or curiosity.',
    estimatedMinutes: 5,
    learningPath: ['Pick any curiosity', 'Ask in your own language', 'Iterate with examples'],
    starterQuestion: 'Can we talk about how to prepare confidently for a technical or college interview?',
    quiz: [
      {
        id: 'o1',
        question: 'Do you need to choose a subject category before talking to Speak2Learn?',
        options: [
          'Yes, always required',
          'No — you can ask about any topic anytime',
          'Only on weekends',
          'Only in English',
        ],
        correctIndex: 1,
        explanation: 'Speak2Learn welcomes open-ended conversation on any topic in your preferred language.',
      },
    ],
  },
];

export interface LanguagePhraseCard {
  id: string;
  targetPhrase: string;
  pronunciation: string;
  englishMeaning: string;
  category: 'Greetings' | 'Classroom' | 'Daily Life' | 'Travel';
  grammarTip: string;
}

export interface TranslationExercise {
  id: string;
  promptEnglish: string;
  options: string[];
  correctIndex: number;
  grammarNote: string;
}

export interface LanguagePracticePack {
  languageCode: string;
  phrases: LanguagePhraseCard[];
  exercises: TranslationExercise[];
}

export const LANGUAGE_PRACTICE_PACKS: Record<string, LanguagePracticePack> = {
  'en-US': {
    languageCode: 'en-US',
    phrases: [
      {
        id: 'en-1',
        targetPhrase: 'Could you explain that with an example?',
        pronunciation: 'Kood yoo ik-splayn that with an ig-ZAM-pul?',
        englishMeaning: 'Polite classroom request for an everyday illustration.',
        category: 'Classroom',
        grammarTip: 'Using "Could you..." makes a request polite and natural in English.',
      },
      {
        id: 'en-2',
        targetPhrase: 'I am still learning, so please speak slowly.',
        pronunciation: 'Eye am stil LUR-ning, soh pleez speek SLOH-lee.',
        englishMeaning: 'Helpful sentence to ask a speaker to slow down.',
        category: 'Daily Life',
        grammarTip: '"I am learning" uses the present continuous tense for an ongoing journey.',
      },
      {
        id: 'en-3',
        targetPhrase: 'What is the difference between these two words?',
        pronunciation: 'Wut iz thuh DIF-ruhns bih-tween theez too wurdz?',
        englishMeaning: 'Asking to compare vocabulary clearly.',
        category: 'Classroom',
        grammarTip: '"Between" is used when comparing two distinct items.',
      },
    ],
    exercises: [
      {
        id: 'en-ex-1',
        promptEnglish: 'Which sentence politely asks a teacher to repeat a point?',
        options: [
          'Repeat it now.',
          'Could you please say that again?',
          'You said too fast.',
          'Why did you speak?',
        ],
        correctIndex: 1,
        grammarNote: '"Could you please..." is the standard polite modal form in English.',
      },
    ],
  },
  'ta-IN': {
    languageCode: 'ta-IN',
    phrases: [
      {
        id: 'ta-1',
        targetPhrase: 'வணக்கம், நீங்கள் எப்படி இருக்கிறீர்கள்?',
        pronunciation: 'Vanakkam, neengal eppadi irukkireergal?',
        englishMeaning: 'Hello, how are you? (polite)',
        category: 'Greetings',
        grammarTip: '"நீங்கள்" (neengal) is the respectful form of "you" in Tamil.',
      },
      {
        id: 'ta-2',
        targetPhrase: 'இதை இன்னும் எளிமையாக விளக்க முடியுமா?',
        pronunciation: 'Idhai innum elimaiyaga vilakka mudiyuma?',
        englishMeaning: 'Could you explain this more simply?',
        category: 'Classroom',
        grammarTip: 'Adding "-ஆ" (mudiyuma) turns a statement into a polite yes/no question.',
      },
      {
        id: 'ta-3',
        targetPhrase: 'மிக்க நன்றி, இப்போது நன்றாகப் புரிந்தது.',
        pronunciation: 'Mikka nandri, ippodhu nandraga purindhadhu.',
        englishMeaning: 'Thank you very much, now I understand well.',
        category: 'Daily Life',
        grammarTip: '"புரிந்தது" (purindhadhu) means "it became understood" (I understood).',
      },
    ],
    exercises: [
      {
        id: 'ta-ex-1',
        promptEnglish: 'Choose the polite Tamil greeting for "Hello":',
        options: ['வணக்கம் (Vanakkam)', 'நன்றி (Nandri)', 'தண்ணீர் (Thanneer)', 'புத்தகம் (Puththagam)'],
        correctIndex: 0,
        grammarNote: '"வணக்கம்" (Vanakkam) is the timeless respectful greeting in Tamil.',
      },
    ],
  },
  'hi-IN': {
    languageCode: 'hi-IN',
    phrases: [
      {
        id: 'hi-1',
        targetPhrase: 'नमस्ते, आप कैसे हैं?',
        pronunciation: 'Namaste, aap kaise hain?',
        englishMeaning: 'Hello, how are you? (polite)',
        category: 'Greetings',
        grammarTip: '"आप" (aap) is the polite form of "you" in Hindi.',
      },
      {
        id: 'hi-2',
        targetPhrase: 'क्या आप इसे आसान शब्दों में समझा सकते हैं?',
        pronunciation: 'Kyaa aap isey aasaan shabdon mein samjhaa sakte hain?',
        englishMeaning: 'Can you explain this in simple words?',
        category: 'Classroom',
        grammarTip: 'Starting with "क्या" (kyaa) forms a polite yes/no question.',
      },
      {
        id: 'hi-3',
        targetPhrase: 'बहुत धन्यवाद, अब मुझे समझ आ गया।',
        pronunciation: 'Bahut dhanyavaad, ab mujhe samajh aa gayaa.',
        englishMeaning: 'Thank you very much, now I understand.',
        category: 'Daily Life',
        grammarTip: '"समझ आ गया" literally means "understanding has arrived" (I got it).',
      },
    ],
    exercises: [
      {
        id: 'hi-ex-1',
        promptEnglish: 'Which Hindi phrase means "Thank you very much"?',
        options: ['नमस्ते', 'बहुत धन्यवाद', 'किताब', 'पानी'],
        correctIndex: 1,
        grammarNote: '"बहुत धन्यवाद" (Bahut dhanyavaad) expresses warm gratitude.',
      },
    ],
  },
  'es-ES': {
    languageCode: 'es-ES',
    phrases: [
      {
        id: 'es-1',
        targetPhrase: '¡Hola! ¿Cómo estás hoy?',
        pronunciation: 'OH-lah! KOH-moh ehs-TAHS oy?',
        englishMeaning: 'Hello! How are you today?',
        category: 'Greetings',
        grammarTip: 'Spanish uses inverted question marks (¿) at the start of questions.',
      },
      {
        id: 'es-2',
        targetPhrase: '¿Puedes explicarlo de forma más sencilla?',
        pronunciation: 'PWEH-des eks-plee-KAR-lo deh FOR-ma mahs sen-SEE-ya?',
        englishMeaning: 'Can you explain it in a simpler way?',
        category: 'Classroom',
        grammarTip: 'Attaching "-lo" to "explicar" means "to explain it."',
      },
      {
        id: 'es-3',
        targetPhrase: 'Muchas gracias, ahora lo entiendo bien.',
        pronunciation: 'MOO-chahs GRAH-syahs, ah-OH-rah lo en-TYEN-doh byen.',
        englishMeaning: 'Thank you very much, now I understand it well.',
        category: 'Daily Life',
        grammarTip: '"Entiendo" comes from the stem-changing verb "entender" (e → ie).',
      },
    ],
    exercises: [
      {
        id: 'es-ex-1',
        promptEnglish: 'How do you say "Thank you very much" in Spanish?',
        options: ['Buenos días', 'Muchas gracias', 'Hasta mañana', 'Por favor'],
        correctIndex: 1,
        grammarNote: '"Muchas gracias" is the standard phrase for warm thanks.',
      },
    ],
  },
  'fr-FR': {
    languageCode: 'fr-FR',
    phrases: [
      {
        id: 'fr-1',
        targetPhrase: 'Bonjour, comment allez-vous ?',
        pronunciation: 'Bohn-ZHOOR, koh-mahn tah-lay VOO?',
        englishMeaning: 'Hello, how are you? (polite)',
        category: 'Greetings',
        grammarTip: '"Vous" is used for polite or formal conversation in French.',
      },
      {
        id: 'fr-2',
        targetPhrase: 'Pouvez-vous expliquer cela plus simplement ?',
        pronunciation: 'Poo-vay voo eks-plee-kay suh-la ploo sam-pluh-mahn?',
        englishMeaning: 'Could you explain that more simply?',
        category: 'Classroom',
        grammarTip: 'Inverting "Pouvez-vous" creates a polite, clear question.',
      },
    ],
    exercises: [
      {
        id: 'fr-ex-1',
        promptEnglish: 'Which French greeting means "Hello / Good day"?',
        options: ['Merci', 'Bonjour', 'Au revoir', 'Livre'],
        correctIndex: 1,
        grammarNote: '"Bonjour" is used throughout the daytime in French.',
      },
    ],
  },
  'de-DE': {
    languageCode: 'de-DE',
    phrases: [
      {
        id: 'de-1',
        targetPhrase: 'Hallo, wie geht es dir?',
        pronunciation: 'HAH-loh, vee gayt es deer?',
        englishMeaning: 'Hello, how are you?',
        category: 'Greetings',
        grammarTip: 'Literally translates to "How goes it to you?"',
      },
      {
        id: 'de-2',
        targetPhrase: 'Kannst du das einfacher erklären?',
        pronunciation: 'Kahnst doo dahs AYN-fah-kher ehr-KLAIR-en?',
        englishMeaning: 'Can you explain that more simply?',
        category: 'Classroom',
        grammarTip: 'Modal verb "kannst" comes first in a yes/no question; "erklären" goes to the end.',
      },
    ],
    exercises: [
      {
        id: 'de-ex-1',
        promptEnglish: 'What does "einfacher" mean in German?',
        options: ['Faster', 'Simpler / Easier', 'Louder', 'Older'],
        correctIndex: 1,
        grammarNote: 'Adding "-er" to "einfach" forms the comparative "simpler."',
      },
    ],
  },
  'ja-JP': {
    languageCode: 'ja-JP',
    phrases: [
      {
        id: 'ja-1',
        targetPhrase: 'こんにちは、お元気ですか？',
        pronunciation: 'Konnichiwa, o-genki desu ka?',
        englishMeaning: 'Hello, how are you?',
        category: 'Greetings',
        grammarTip: 'Ending a polite sentence with "か" (ka) turns it into a question.',
      },
      {
        id: 'ja-2',
        targetPhrase: 'もっと簡単に説明してくれますか？',
        pronunciation: 'Motto kantan ni setsumei shite kuremasu ka?',
        englishMeaning: 'Could you explain it more simply?',
        category: 'Classroom',
        grammarTip: '"もっと" (motto) means "more" and "簡単に" (kantan ni) means "simply."',
      },
    ],
    exercises: [
      {
        id: 'ja-ex-1',
        promptEnglish: 'Which Japanese particle at the end of a polite sentence marks a question?',
        options: ['か (ka)', 'の (no)', 'と (to)', 'へ (e)'],
        correctIndex: 0,
        grammarNote: 'The particle か (ka) functions like a spoken question mark in Japanese.',
      },
    ],
  },
  'ar-SA': {
    languageCode: 'ar-SA',
    phrases: [
      {
        id: 'ar-1',
        targetPhrase: 'مرحباً، كيف حالك اليوم؟',
        pronunciation: 'Marhaban, kayfa haluka al-yawm?',
        englishMeaning: 'Hello, how are you today?',
        category: 'Greetings',
        grammarTip: 'Arabic reads right-to-left (RTL); "كيف" (kayfa) means "how."',
      },
      {
        id: 'ar-2',
        targetPhrase: 'هل يمكنك شرح ذلك بطريقة أبسط؟',
        pronunciation: 'Hal yumkinuka sharh dhalika bitariqah absat?',
        englishMeaning: 'Could you explain that in a simpler way?',
        category: 'Classroom',
        grammarTip: '"هل" (hal) starts a polite yes/no question in Modern Standard Arabic.',
      },
    ],
    exercises: [
      {
        id: 'ar-ex-1',
        promptEnglish: 'Which Arabic word means "Welcome / Hello"?',
        options: ['مرحباً (Marhaban)', 'كتاب (Kitab)', 'ماء (Ma’)', 'شمس (Shams)'],
        correctIndex: 0,
        grammarNote: '"مرحباً" (Marhaban) is a warm universal greeting across Arabic dialects.',
      },
    ],
  },
};

export interface ConversationScenario {
  id: string;
  title: string;
  description: string;
  promptTemplate: (learningLangName: string, explanationLangName: string) => string;
}

export const LANGUAGE_SCENARIOS: readonly ConversationScenario[] = [
  {
    id: 'scenario-greetings',
    title: 'Everyday Greetings & Introductions',
    description: 'Practice introducing yourself, asking someone how they are, and responding naturally.',
    promptTemplate: (learn, explain) =>
      `Let's practice a short beginner conversation in ${learn} about meeting someone for the first time. Give me one phrase to say aloud, its pronunciation, and explain it in ${explain}.`,
  },
  {
    id: 'scenario-classroom',
    title: 'Asking Questions in Class',
    description: 'Learn polite phrases for asking teachers to repeat, slow down, or give an example.',
    promptTemplate: (learn, explain) =>
      `Help me practice classroom phrases in ${learn} so I can politely ask questions during a lecture. Explain meanings and pronunciation in ${explain}.`,
  },
  {
    id: 'scenario-cafe',
    title: 'Ordering at a Cafe or Market',
    description: 'Build practical daily speaking fluency for ordering food, asking prices, and saying thank you.',
    promptTemplate: (learn, explain) =>
      `Let's role-play ordering a drink or snack in ${learn}. Start with a friendly line and explain what it means in ${explain}.`,
  },
  {
    id: 'scenario-travel',
    title: 'Asking for Directions & Travel',
    description: 'Practice essential travel vocabulary for stations, directions, and polite help.',
    promptTemplate: (learn, explain) =>
      `Teach me useful travel and directions phrases in ${learn}, with simple pronunciation tips explained in ${explain}.`,
  },
];
