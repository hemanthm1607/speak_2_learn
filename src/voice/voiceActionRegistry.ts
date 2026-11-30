import type { PageId } from '../types/tutor.ts';
import type { VoiceContextSnapshot } from './voiceTypes.ts';

export type VoiceActionCategory =
  | 'navigation'
  | 'audio'
  | 'settings'
  | 'tutor'
  | 'blint'
  | 'explore'
  | 'languages'
  | 'learning'
  | 'history'
  | 'safety';

export interface VoiceActionDefinition {
  id: string;
  name: string;
  category: VoiceActionCategory;
  contexts: readonly PageId[] | 'global';
  requiresConfirmation: boolean;
  examplePhrase: string;
  aliases: readonly string[];
  isAvailable?: (context: VoiceContextSnapshot) => boolean;
}

export const VOICE_ACTION_REGISTRY: readonly VoiceActionDefinition[] = [
  // Navigation
  {
    id: 'nav.home',
    name: 'Open Home',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Go to Home',
    aliases: ['Open Home', 'Return to main page', 'Dashboard', 'Home-ku po', 'முகப்பு'],
  },
  {
    id: 'nav.tutor',
    name: 'Open AI Tutor',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Open AI Tutor',
    aliases: ['Start learning', 'Ask Tutor', 'Take me to tutor', 'Tutor open pannu'],
  },
  {
    id: 'nav.blint',
    name: 'Enter Blind Mode',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Enter Blind Mode',
    aliases: ['Open Blind Mode', 'Open Blint Mode', 'Start voice learning', 'Blind ku po', 'Blint ku po'],
  },
  {
    id: 'nav.exit_blint',
    name: 'Exit Blind Mode',
    category: 'navigation',
    contexts: ['blint'],
    requiresConfirmation: false,
    examplePhrase: 'Exit Blind Mode',
    aliases: ['Return to normal mode', 'Leave Blind Mode', 'Blind mode exit pannu', 'Blint mode exit pannu'],
  },
  {
    id: 'nav.explore',
    name: 'Open Explore Learning',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Open Explore Learning',
    aliases: ['Explore subjects', 'Show learning categories', 'Explore open pannu'],
  },
  {
    id: 'nav.languages',
    name: 'Open Language Learning',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Open Language Learning',
    aliases: ['Practice languages', 'Language page open pannu', 'மொழி கற்றல்'],
  },
  {
    id: 'nav.learning',
    name: 'Open My Learning',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Show my progress',
    aliases: ['Open My Learning', 'Take me to my progress', 'Progress kaatu', 'என் கற்றல்'],
  },
  {
    id: 'nav.history',
    name: 'Open History',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Open my learning history',
    aliases: ['Show history', 'Past conversations', 'History open pannu', 'வரலாறு'],
  },
  {
    id: 'nav.settings',
    name: 'Open Settings',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Open Settings',
    aliases: ['Take me to settings', 'Settings-ku po', 'அமைப்புகளைத் திற'],
  },
  {
    id: 'nav.settings.voice',
    name: 'Open Voice Settings',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Open my voice settings',
    aliases: ['Audio settings', 'Speech settings', 'Voice settings open pannu'],
  },
  {
    id: 'nav.settings.languages',
    name: 'Open Language Settings',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Show me the language settings',
    aliases: ['Where can I change the language?', 'Actually, I want to change the language', 'En language change pannanum'],
  },
  {
    id: 'nav.back',
    name: 'Go Back',
    category: 'navigation',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Go back',
    aliases: ['Previous page', 'Return to previous page', 'Pinnadi po', 'பின்செல்'],
  },

  // Audio controls
  {
    id: 'audio.stop',
    name: 'Stop Speaking',
    category: 'audio',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Stop speaking',
    aliases: ['Stop', 'Be quiet', 'Voice stop pannu', 'நிறுத்து'],
  },
  {
    id: 'audio.pause',
    name: 'Pause / Resume Voice',
    category: 'audio',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Pause speaking',
    aliases: ['Pause', 'Resume', 'Continue speaking'],
  },
  {
    id: 'audio.repeat',
    name: 'Repeat Last Response',
    category: 'audio',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Repeat that',
    aliases: ['Say that again', 'Repeat pannu', 'மீண்டும் சொல்லு'],
    isAvailable: (ctx) => Boolean(ctx.lastAssistantReply) || ctx.isQuizOpen || ctx.currentPage === 'languages',
  },
  {
    id: 'audio.read_page',
    name: 'Read This Page',
    category: 'audio',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Read this page',
    aliases: ['Read the page', 'Read the important things here', 'இந்தப் பக்கத்தைப் படி', 'இந்த page படிச்சு சொல்லு'],
  },
  {
    id: 'audio.hands_free',
    name: 'Toggle Hands-Free Mode',
    category: 'audio',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Turn on hands-free mode',
    aliases: ['Enable hands-free', 'Turn off hands-free'],
  },

  // Settings controls
  {
    id: 'settings.theme',
    name: 'Switch Theme',
    category: 'settings',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Enable dark mode',
    aliases: ['Enable light mode', 'Use system theme', 'Dark theme podu'],
  },
  {
    id: 'settings.all_languages',
    name: 'Switch All App Languages',
    category: 'settings',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Change all language to Tamil',
    aliases: ['Make everything Tamil', 'Switch my language to Tamil', 'தமிழில் மாற்று', 'எல்லாத்தையும் தமிழில் மாற்று'],
  },
  {
    id: 'settings.explanation_language',
    name: 'Change Explanation Language',
    category: 'settings',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Explain in Tamil',
    aliases: ['Switch explanation language to Hindi', 'தமிழில் விளக்கவும்'],
  },
  {
    id: 'settings.tutor_voice_language',
    name: 'Change Tutor Voice Language',
    category: 'settings',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Speak in Tamil',
    aliases: ['Set tutor voice language to Spanish', 'Change voice language to English'],
  },
  {
    id: 'settings.learning_language',
    name: 'Change Target Learning Language',
    category: 'settings',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'I want to learn Japanese',
    aliases: ['Set learning language to French', 'Learn Spanish'],
  },
  {
    id: 'settings.recognition_language',
    name: 'Change Speech Recognition Language',
    category: 'settings',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Set microphone language to Tamil',
    aliases: ['Listen to Hindi', 'Change recognition language to English'],
  },
  {
    id: 'settings.interface_language',
    name: 'Change Interface Language',
    category: 'settings',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Change interface language to Tamil',
    aliases: ['Set app language to Spanish', 'Switch UI language to Arabic'],
  },
  {
    id: 'settings.speed',
    name: 'Adjust Speech Speed',
    category: 'settings',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Speak slower',
    aliases: ['Speak faster', 'Use normal speed', 'மெதுவாக பேசு'],
  },
  {
    id: 'settings.test_voice',
    name: 'Test Tutor Voice',
    category: 'settings',
    contexts: ['settings', 'tutor', 'blint'],
    requiresConfirmation: false,
    examplePhrase: 'Test my voice',
    aliases: ['Sample voice', 'Test voice'],
  },
  {
    id: 'settings.personality',
    name: 'Change Tutor Personality',
    category: 'settings',
    contexts: ['settings', 'tutor', 'blint'],
    requiresConfirmation: false,
    examplePhrase: 'Switch personality to calm',
    aliases: ['Use friendly personality', 'Set tutor personality to socratic', 'Be more playful'],
  },
  {
    id: 'settings.teaching_style',
    name: 'Change Teaching Style',
    category: 'settings',
    contexts: ['settings', 'tutor', 'blint'],
    requiresConfirmation: false,
    examplePhrase: 'Use step-by-step teaching style',
    aliases: ['Use analogy-first style', 'Use socratic style', 'Conversational style'],
  },
  {
    id: 'settings.difficulty',
    name: 'Set Learning Difficulty',
    category: 'settings',
    contexts: ['settings', 'tutor', 'explore'],
    requiresConfirmation: false,
    examplePhrase: 'Set difficulty to beginner',
    aliases: ['Set difficulty to intermediate', 'Set difficulty to advanced'],
  },
  {
    id: 'settings.daily_goal',
    name: 'Set Daily Learning Goal',
    category: 'settings',
    contexts: ['settings', 'learning', 'home'],
    requiresConfirmation: false,
    examplePhrase: 'Set daily goal to 30 minutes',
    aliases: ['Daily goal 30 minutes set pannu', 'Set my daily goal to 20 minutes'],
  },
  {
    id: 'settings.accessibility',
    name: 'Accessibility Controls',
    category: 'settings',
    contexts: 'global',
    requiresConfirmation: false,
    examplePhrase: 'Make text bigger',
    aliases: ['Turn on high contrast', 'Reduce animations', 'Make everything easier to read'],
  },
  {
    id: 'settings.reset',
    name: 'Reset Settings',
    category: 'safety',
    contexts: ['settings'],
    requiresConfirmation: true,
    examplePhrase: 'Reset settings to defaults',
    aliases: ['Reset my settings', 'Restore default settings'],
  },
  {
    id: 'settings.reset_all',
    name: 'Reset All App Data',
    category: 'safety',
    contexts: ['settings'],
    requiresConfirmation: true,
    examplePhrase: 'Reset all data',
    aliases: ['Factory reset', 'Clear all app data'],
  },

  // Tutor & Follow-up
  {
    id: 'tutor.ask',
    name: 'Ask AI Tutor Anything',
    category: 'tutor',
    contexts: ['home', 'tutor', 'blint', 'explore'],
    requiresConfirmation: false,
    examplePhrase: 'Explain photosynthesis simply',
    aliases: ['Explain gravity in Tamil', 'What is algebra?', 'Gravity explain pannu Tamil la'],
  },
  {
    id: 'tutor.simpler',
    name: 'Explain Simpler',
    category: 'tutor',
    contexts: ['tutor', 'blint'],
    requiresConfirmation: false,
    examplePhrase: 'Make it simpler',
    aliases: ['Konjam simple ah sollu', 'இன்னும் எளிமையாக சொல்லு'],
    isAvailable: (ctx) => Boolean(ctx.activeConversation && ctx.activeConversation.messages.length > 0),
  },
  {
    id: 'tutor.example',
    name: 'Request Real-World Example',
    category: 'tutor',
    contexts: ['tutor', 'blint'],
    requiresConfirmation: false,
    examplePhrase: 'Give me a real-world example',
    aliases: ['Give me an example', 'Summarize this lesson'],
    isAvailable: (ctx) => Boolean(ctx.activeConversation && ctx.activeConversation.messages.length > 0),
  },

  // Blint Mode
  {
    id: 'blint.transcript',
    name: 'Show or Hide Transcript',
    category: 'blint',
    contexts: ['blint'],
    requiresConfirmation: false,
    examplePhrase: 'Show transcript',
    aliases: ['Hide transcript', 'Transcript kaatu'],
  },
  {
    id: 'blint.save_concept',
    name: 'Save Current Concept',
    category: 'blint',
    contexts: ['blint', 'tutor'],
    requiresConfirmation: false,
    examplePhrase: 'Save this concept',
    aliases: ['Save this note', 'Save this explanation'],
    isAvailable: (ctx) => Boolean(ctx.lastAssistantReply),
  },
  {
    id: 'blint.end_session',
    name: 'Start Fresh Session',
    category: 'blint',
    contexts: ['blint', 'tutor'],
    requiresConfirmation: false,
    examplePhrase: 'Start fresh session',
    aliases: ['End session', 'Reset session'],
  },

  // Explore & Quiz
  {
    id: 'explore.filter',
    name: 'Filter Explore by Subject',
    category: 'explore',
    contexts: ['home', 'explore'],
    requiresConfirmation: false,
    examplePhrase: 'Show physics',
    aliases: ['Explore biology', 'Start beginner mathematics learning path'],
  },
  {
    id: 'explore.quiz',
    name: 'Start a Practice Quiz',
    category: 'explore',
    contexts: ['home', 'explore', 'tutor'],
    requiresConfirmation: false,
    examplePhrase: 'Start a quiz on physics',
    aliases: ['Start a quiz', 'Quiz start pannu', 'Give me a quiz on biology'],
  },
  {
    id: 'explore.quiz_controls',
    name: 'Control Active Quiz',
    category: 'explore',
    contexts: ['explore'],
    requiresConfirmation: false,
    examplePhrase: 'Next question',
    aliases: ['Option A', 'Explain the answer', 'Repeat the question', 'Restart quiz', 'Finish quiz'],
    isAvailable: (ctx) => ctx.isQuizOpen,
  },

  // Language Learning
  {
    id: 'languages.phrase',
    name: 'Play or Advance Phrase',
    category: 'languages',
    contexts: ['languages'],
    requiresConfirmation: false,
    examplePhrase: 'Next phrase',
    aliases: ['Repeat phrase', 'Check my pronunciation'],
  },
  {
    id: 'languages.roleplay',
    name: 'Start Conversation Role-Play',
    category: 'languages',
    contexts: ['languages', 'home', 'tutor'],
    requiresConfirmation: false,
    examplePhrase: 'Practice ordering food in Spanish',
    aliases: ['Start role-play', 'Teach me 5 Japanese words'],
  },

  // My Learning
  {
    id: 'learning.streak',
    name: 'Check Learning Streak',
    category: 'learning',
    contexts: ['learning', 'home'],
    requiresConfirmation: false,
    examplePhrase: 'What is my learning streak?',
    aliases: ['How much time did I study?', 'Read my daily goals', 'Show my saved concepts'],
  },
  {
    id: 'learning.reset',
    name: 'Reset Learning Progress',
    category: 'safety',
    contexts: ['learning', 'settings'],
    requiresConfirmation: true,
    examplePhrase: 'Reset my learning progress',
    aliases: ['Reset progress', 'Clear my progress'],
  },

  // History
  {
    id: 'history.continue',
    name: 'Continue Last Lesson',
    category: 'history',
    contexts: ['home', 'history', 'tutor'],
    requiresConfirmation: false,
    examplePhrase: 'Continue my last lesson',
    aliases: ['Open my last conversation', 'என் பழைய பாடத்தைத் திற'],
    isAvailable: (ctx) => ctx.conversations.length > 0,
  },
  {
    id: 'history.bookmark',
    name: 'Bookmark Current Conversation',
    category: 'history',
    contexts: ['tutor', 'blint', 'history'],
    requiresConfirmation: false,
    examplePhrase: 'Bookmark this conversation',
    aliases: ['Star this conversation', 'Save this conversation'],
    isAvailable: (ctx) => Boolean(ctx.activeConversation || ctx.conversations.length > 0),
  },
  {
    id: 'history.clear',
    name: 'Clear All History',
    category: 'safety',
    contexts: ['history', 'settings'],
    requiresConfirmation: true,
    examplePhrase: 'Clear my history',
    aliases: ['Delete all conversations', 'Clear all history'],
  },
];

export function getAvailableVoiceActions(
  context: VoiceContextSnapshot
): VoiceActionDefinition[] {
  return VOICE_ACTION_REGISTRY.filter((action) => {
    const contextMatches =
      action.contexts === 'global' || action.contexts.includes(context.currentPage);
    if (!contextMatches) return false;
    if (action.isAvailable && !action.isAvailable(context)) return false;
    return true;
  });
}

export function findVoiceActionById(id: string): VoiceActionDefinition | undefined {
  return VOICE_ACTION_REGISTRY.find((action) => action.id === id);
}

/**
 * Returns 6 high-value, executable, context-aware voice commands tailored to the
 * user's current page and live state (quiz open, active conversation, etc.).
 */
export function getSuggestedCommandsForPage(context: VoiceContextSnapshot): string[] {
  if (context.pendingConfirmation) {
    return ['Confirm', 'Cancel'];
  }

  if (context.isQuizOpen) {
    return [
      'Option A',
      'Next question',
      'Repeat the question',
      'Explain the answer',
      'Restart quiz',
      'Finish quiz',
    ];
  }

  switch (context.currentPage) {
    case 'home':
      return [
        'Explain photosynthesis simply',
        'Enter Blind Mode',
        'Read this page',
        'Start a quiz on physics',
        'Change all language to Tamil',
        'Enable dark mode',
      ];
    case 'tutor':
      return context.activeConversation && context.activeConversation.messages.length > 0
        ? [
            'Make it simpler',
            'Give me a real-world example',
            'Explain in Tamil',
            'Save this concept',
            'Speak slower',
            'Open Settings',
          ]
        : [
            'Explain gravity in Tamil',
            'What is algebra?',
            'Enter Blind Mode',
            'Read this page',
            'Speak slower',
            'Show me the language settings',
          ];
    case 'blint':
      return [
        'Read this page',
        context.blintTranscriptOpen ? 'Hide transcript' : 'Show transcript',
        'Make it simpler',
        'Save this concept',
        'Speak slower',
        'Exit Blind Mode',
      ];
    case 'explore':
      return [
        'Show physics',
        'Start a quiz on biology',
        'Search for water cycle',
        'Set difficulty to beginner',
        'Open AI Tutor',
        'Go back',
      ];
    case 'languages':
      return [
        'Next phrase',
        'Repeat phrase',
        'Check my pronunciation',
        'Practice ordering food in Spanish',
        'Teach me 5 Japanese words',
        'Show me the language settings',
      ];
    case 'learning':
      return [
        'What is my learning streak?',
        'How much time did I study?',
        'Read my daily goals',
        'Set daily goal to 30 minutes',
        'Show my saved concepts',
        'Open Explore Learning',
      ];
    case 'history':
      return [
        'Continue my last lesson',
        'Bookmark this conversation',
        'Find my physics conversation',
        'Open AI Tutor',
        'Show my progress',
        'Go back',
      ];
    case 'settings':
      return [
        'Enable dark mode',
        'Test my voice',
        'Speak slower',
        'Switch personality to calm',
        'Make text bigger',
        'Exit Settings',
      ];
  }
}
