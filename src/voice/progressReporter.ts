import { EXPLORE_TOPICS } from '../data/exploreData.ts';
import { getLanguageOption, getSubjectLabel } from '../data/languages.ts';
import type {
  AppSettings,
  ConversationRecord,
  DifficultyLevel,
  LearningProgressData,
  SubjectId,
} from '../types/tutor.ts';

export interface LearningMilestone {
  id: string;
  title: string;
  detail: string;
  earned: boolean;
}

export interface ProgressReportMetrics {
  isEmpty: boolean;
  catalogTopicsCompleted: number;
  catalogTopicsTotal: number;
  catalogCompletionPercent: number;
  totalTopicsExplored: number;
  sessionsCount: number;
  totalMessages: number;
  streakDays: number;
  studyMinutes: number;
  dailyGoalMinutes: number;
  dailyGoalPercent: number | null;
  quizzesCompleted: number;
  quizCorrectTotal: number;
  quizQuestionsTotal: number;
  quizAccuracyPercent: number | null;
  goalsTotal: number;
  goalsCompleted: number;
  goalsCompletionPercent: number | null;
  milestonesEarned: number;
  milestonesTotal: number;
  earnedMilestoneTitles: string[];
  savedConceptsCount: number;
  languagePhrasesPracticed: number;
  languagesUsed: string[];
  currentLevel: DifficultyLevel;
  topicsCompletedNames: string[];
  topicsInProgressNames: string[];
  recentActivityTitle: string | null;
  strengths: string[];
  areasToImprove: string[];
  recommendedNextTopic: {
    title: string;
    subject: SubjectId;
    difficulty: DifficultyLevel;
  };
}

export interface ProgressReportResult {
  metrics: ProgressReportMetrics;
  spokenResponse: string;
  spokenLanguageCode: string;
  statusLabel: string;
}

/**
 * Single source of truth for learning milestones used by both MyLearningPage
 * and the voice progress reporter so dashboard and spoken numbers always match.
 */
export function computeLearningMilestones(
  learningProgress: LearningProgressData,
  conversations: ConversationRecord[]
): LearningMilestone[] {
  return [
    {
      id: 'first-session',
      title: 'First Learning Session',
      detail: 'Complete at least 1 conversation with the tutor.',
      earned: conversations.length >= 1,
    },
    {
      id: 'voice-learner',
      title: 'Voice-First Learner',
      detail: 'Ask at least 1 question using your voice.',
      earned: learningProgress.voiceTurnsCount >= 1,
    },
    {
      id: 'multilingual',
      title: 'Multilingual Explorer',
      detail: 'Learn or practice across 2 or more languages.',
      earned: learningProgress.languagesUsed.length >= 2,
    },
    {
      id: 'quiz-taker',
      title: 'Active Self-Tester',
      detail: 'Finish at least 1 interactive practice quiz.',
      earned: learningProgress.quizzesCompleted >= 1,
    },
  ];
}

function formatStudyTimeEnglish(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  }
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) {
    return `${hrs} ${hrs === 1 ? 'hour' : 'hours'}`;
  }
  return `${hrs} ${hrs === 1 ? 'hour' : 'hours'} and ${rem} ${rem === 1 ? 'minute' : 'minutes'}`;
}

function formatStudyTimeTamil(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} நிமிடம்`;
  }
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) {
    return `${hrs} மணி நேரம்`;
  }
  return `${hrs} மணி நேரம் ${rem} நிமிடம்`;
}

export function computeProgressMetrics(params: {
  learningProgress: LearningProgressData;
  conversations: ConversationRecord[];
  settings: AppSettings;
  streakDays: number;
}): ProgressReportMetrics {
  const { learningProgress, conversations, settings, streakDays } = params;

  const catalogTopicsTotal = EXPLORE_TOPICS.length;
  const exploredLower = new Set(
    learningProgress.topicsExplored.map((t) => t.trim().toLowerCase())
  );

  const matchedCatalogTopics = EXPLORE_TOPICS.filter((topic) =>
    exploredLower.has(topic.title.toLowerCase())
  );
  const catalogTopicsCompleted = matchedCatalogTopics.length;
  const catalogCompletionPercent =
    catalogTopicsTotal > 0
      ? Math.round((catalogTopicsCompleted / catalogTopicsTotal) * 100)
      : 0;

  const totalTopicsExplored = learningProgress.topicsExplored.length;
  const sessionsCount = conversations.length;
  const totalMessages = conversations.reduce((sum, c) => sum + c.messages.length, 0);
  const studyMinutes = learningProgress.totalStudyMinutes;
  const dailyGoalMinutes = settings.dailyGoalMinutes;
  const dailyGoalPercent =
    dailyGoalMinutes > 0 ? Math.min(100, Math.round((studyMinutes / dailyGoalMinutes) * 100)) : null;

  const quizzesCompleted = learningProgress.quizzesCompleted;
  const quizCorrectTotal = learningProgress.quizCorrectTotal;
  const quizQuestionsTotal = learningProgress.quizQuestionsTotal ?? 0;
  const quizAccuracyPercent =
    quizQuestionsTotal > 0
      ? Math.min(100, Math.round((quizCorrectTotal / quizQuestionsTotal) * 100))
      : null;

  const goalsTotal = learningProgress.goals.length;
  const goalsCompleted = learningProgress.goals.filter((g) => g.completed).length;
  const goalsCompletionPercent =
    goalsTotal > 0 ? Math.round((goalsCompleted / goalsTotal) * 100) : null;

  const milestones = computeLearningMilestones(learningProgress, conversations);
  const earnedMilestones = milestones.filter((m) => m.earned);
  const savedConceptsCount = learningProgress.savedConcepts.length;
  const languagePhrasesPracticed = learningProgress.languagePhrasesPracticed;
  const languagesUsed = learningProgress.languagesUsed;

  const isEmpty =
    sessionsCount === 0 &&
    totalTopicsExplored === 0 &&
    studyMinutes === 0 &&
    quizzesCompleted === 0 &&
    languagePhrasesPracticed === 0 &&
    savedConceptsCount === 0 &&
    goalsCompleted === 0;

  // Currently active / recent topics from latest conversations
  const recentConv = conversations[0] ?? null;
  const recentActivityTitle = recentConv?.title ?? null;

  const topicsInProgressNames: string[] = [];
  for (const conv of conversations.slice(0, 3)) {
    const label = conv.topics[0] || conv.title;
    if (label && !topicsInProgressNames.includes(label)) {
      topicsInProgressNames.push(label);
    }
  }

  // Genuine strengths derived strictly from persisted stats
  const subjectEntries = (
    Object.entries(learningProgress.subjectCounts) as [SubjectId, number][]
  )
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  const strengths: string[] = [];
  if (subjectEntries.length > 0) {
    const [topSubject, topCount] = subjectEntries[0];
    strengths.push(
      `${getSubjectLabel(topSubject)} (${topCount} ${topCount === 1 ? 'activity' : 'activities'})`
    );
  }
  if (quizAccuracyPercent !== null && quizAccuracyPercent >= 75) {
    strengths.push(`strong quiz accuracy (${quizAccuracyPercent}%)`);
  }
  if (streakDays >= 2) {
    strengths.push(`consistent ${streakDays}-day study streak`);
  }
  if (languagesUsed.length >= 2) {
    strengths.push(`multilingual practice across ${languagesUsed.length} languages`);
  }
  if (languagePhrasesPracticed >= 3) {
    strengths.push(`active language phrase practice (${languagePhrasesPracticed} phrases)`);
  }

  // Genuine areas to improve derived strictly from gaps in persisted stats
  const areasToImprove: string[] = [];
  if (quizAccuracyPercent !== null && quizAccuracyPercent < 70) {
    areasToImprove.push(
      `reviewing quiz questions to raise your ${quizAccuracyPercent}% quiz accuracy`
    );
  } else if (quizzesCompleted === 0) {
    areasToImprove.push('trying a short practice quiz to check your understanding');
  }

  if (goalsTotal > 0 && goalsCompleted < goalsTotal) {
    const remaining = goalsTotal - goalsCompleted;
    areasToImprove.push(
      `finishing your ${remaining} remaining learning ${remaining === 1 ? 'goal' : 'goals'}`
    );
  }

  if (studyMinutes < dailyGoalMinutes) {
    areasToImprove.push(
      `reaching your ${dailyGoalMinutes}-minute daily study target`
    );
  }

  if (savedConceptsCount === 0 && sessionsCount > 0) {
    areasToImprove.push('saving key concepts so you can review them later');
  }

  // Recommended next topic from unexplored EXPLORE_TOPICS (matching user's difficulty first)
  const unexplored = EXPLORE_TOPICS.filter(
    (topic) => !exploredLower.has(topic.title.toLowerCase())
  );
  const preferredNext =
    unexplored.find((t) => t.difficulty === settings.difficulty) ??
    unexplored[0] ??
    EXPLORE_TOPICS[0];

  return {
    isEmpty,
    catalogTopicsCompleted,
    catalogTopicsTotal,
    catalogCompletionPercent,
    totalTopicsExplored,
    sessionsCount,
    totalMessages,
    streakDays,
    studyMinutes,
    dailyGoalMinutes,
    dailyGoalPercent,
    quizzesCompleted,
    quizCorrectTotal,
    quizQuestionsTotal,
    quizAccuracyPercent,
    goalsTotal,
    goalsCompleted,
    goalsCompletionPercent,
    milestonesEarned: earnedMilestones.length,
    milestonesTotal: milestones.length,
    earnedMilestoneTitles: earnedMilestones.map((m) => m.title),
    savedConceptsCount,
    languagePhrasesPracticed,
    languagesUsed,
    currentLevel: settings.difficulty,
    topicsCompletedNames: learningProgress.topicsExplored.slice(0, 4),
    topicsInProgressNames,
    recentActivityTitle,
    strengths,
    areasToImprove,
    recommendedNextTopic: {
      title: preferredNext.title,
      subject: preferredNext.subject,
      difficulty: preferredNext.difficulty,
    },
  };
}

/**
 * Generates a natural, encouraging, honest spoken progress report backed 100% by
 * actual stored Speak2Learn learning progress and conversation records.
 */
export function buildProgressReport(params: {
  learningProgress: LearningProgressData;
  conversations: ConversationRecord[];
  settings: AppSettings;
  streakDays: number;
  responseLanguage?: string;
}): ProgressReportResult {
  const metrics = computeProgressMetrics(params);
  const useTamil = Boolean(params.responseLanguage && params.responseLanguage.startsWith('ta'));
  const spokenLanguageCode = useTamil ? 'ta-IN' : 'en-US';

  if (metrics.isEmpty) {
    if (useTamil) {
      const spoken = `நீங்கள் இப்போதுதான் உங்கள் கற்றல் பயணத்தைத் தொடங்குகிறீர்கள் — இன்னும் பாட அமர்வுகள், வினாடி வினாக்கள் அல்லது படிப்பு நேரம் பதிவு செய்யப்படவில்லை. உங்கள் தற்போதைய நிலை ${metrics.currentLevel}. அடுத்த படியாக, "${metrics.recommendedNextTopic.title}" பாடத்தைத் தொடங்கலாம் அல்லது AI ஆசிரியரிடம் உங்கள் முதல் கேள்வியைக் கேட்கலாம்.`;
      return {
        metrics,
        spokenResponse: spoken,
        spokenLanguageCode,
        statusLabel: 'இன்னும் கற்றல் முன்னேற்றம் பதிவு செய்யப்படவில்லை.',
      };
    }

    const spoken = `You're right at the start of your learning journey — no completed lessons, quizzes, or study minutes are recorded yet. Your current level is set to ${metrics.currentLevel}, with a daily goal of ${metrics.dailyGoalMinutes} minutes. A great first step is to try "${metrics.recommendedNextTopic.title}" in Explore Learning or ask the AI Tutor your first question.`;
    return {
      metrics,
      spokenResponse: spoken,
      spokenLanguageCode,
      statusLabel: 'No learning progress recorded yet.',
    };
  }

  if (useTamil) {
    const parts: string[] = [];

    if (metrics.catalogTopicsCompleted > 0) {
      parts.push(
        `நீங்கள் ${metrics.catalogTopicsTotal} பாடங்களில் ${metrics.catalogTopicsCompleted} பாடங்களை (${metrics.catalogCompletionPercent}%) முடித்துள்ளீர்கள், மொத்தம் ${metrics.totalTopicsExplored} தலைப்புகளை ஆராய்ந்துள்ளீர்கள்.`
      );
    } else {
      parts.push(
        `இதுவரை ${metrics.sessionsCount} கற்றல் அமர்வுகளில் ${metrics.totalTopicsExplored} தலைப்புகளை ஆராய்ந்துள்ளீர்கள் (${metrics.catalogTopicsTotal} வழிகாட்டி பாடங்களில் ${metrics.catalogTopicsCompleted} முடிந்துள்ளது).`
      );
    }

    parts.push(
      `மொத்த படிப்பு நேரம் ${formatStudyTimeTamil(metrics.studyMinutes)}, தொடர் நாட்கள் ${metrics.streakDays}, மேலும் உங்கள் தற்போதைய நிலை ${metrics.currentLevel}.`
    );

    if (metrics.quizzesCompleted > 0) {
      if (metrics.quizAccuracyPercent !== null) {
        parts.push(
          `${metrics.quizzesCompleted} வினாடி வினாக்களை முடித்து ${metrics.quizQuestionsTotal} கேள்விகளில் ${metrics.quizCorrectTotal} சரியான பதில்கள் (${metrics.quizAccuracyPercent}% துல்லியம்) பெற்றுள்ளீர்கள்.`
        );
      } else {
        parts.push(
          `${metrics.quizzesCompleted} வினாடி வினாக்களை முடித்து ${metrics.quizCorrectTotal} சரியான பதில்கள் பெற்றுள்ளீர்கள்; மொத்த கேள்வி எண்ணிக்கை இல்லாததால் துல்லிய சதவீதம் தற்போது கிடைக்கவில்லை.`
        );
      }
    } else {
      parts.push('இன்னும் வினாடி வினா எதுவும் முடிக்கப்படவில்லை.');
    }

    if (metrics.milestonesEarned > 0) {
      parts.push(
        `${metrics.milestonesTotal} சாதனைகளில் ${metrics.milestonesEarned} சாதனைகளைப் பெற்றுள்ளீர்கள்.`
      );
    }

    if (metrics.recentActivityTitle) {
      parts.push(`சமீபத்தில் நீங்கள் "${metrics.recentActivityTitle}" பற்றி கற்றீர்கள்.`);
    }

    parts.push(
      `அடுத்த பரிந்துரைக்கப்பட்ட பாடம்: "${metrics.recommendedNextTopic.title}".`
    );

    return {
      metrics,
      spokenResponse: parts.join(' '),
      spokenLanguageCode,
      statusLabel: `முன்னேற்றம்: ${metrics.catalogTopicsCompleted}/${metrics.catalogTopicsTotal} பாடங்கள் (${metrics.catalogCompletionPercent}%) · ${metrics.studyMinutes} நிமிடம்`,
    };
  }

  // Natural, warm, honest English report
  const parts: string[] = [];

  if (metrics.catalogTopicsCompleted > 0) {
    parts.push(
      `You've completed ${metrics.catalogTopicsCompleted} out of ${metrics.catalogTopicsTotal} guided lessons (${metrics.catalogCompletionPercent}%), with ${metrics.totalTopicsExplored} ${metrics.totalTopicsExplored === 1 ? 'topic' : 'topics'} explored across ${metrics.sessionsCount} ${metrics.sessionsCount === 1 ? 'session' : 'sessions'}.`
    );
  } else {
    parts.push(
      `You've completed ${metrics.sessionsCount} learning ${metrics.sessionsCount === 1 ? 'session' : 'sessions'} and explored ${metrics.totalTopicsExplored} ${metrics.totalTopicsExplored === 1 ? 'topic' : 'topics'} so far, with 0 of ${metrics.catalogTopicsTotal} guided catalog lessons completed yet.`
    );
  }

  // Study time & streak
  const timeText = formatStudyTimeEnglish(metrics.studyMinutes);
  const streakText =
    metrics.streakDays > 0
      ? `a ${metrics.streakDays}-day streak`
      : 'no active streak yet';
  parts.push(
    `You've spent ${timeText} learning toward your ${metrics.dailyGoalMinutes}-minute daily goal, with ${streakText} at the ${metrics.currentLevel} level.`
  );

  // Quizzes & honest accuracy reporting
  if (metrics.quizzesCompleted > 0) {
    if (metrics.quizAccuracyPercent !== null) {
      parts.push(
        `On quizzes, you've finished ${metrics.quizzesCompleted} ${metrics.quizzesCompleted === 1 ? 'quiz' : 'quizzes'} and answered ${metrics.quizCorrectTotal} out of ${metrics.quizQuestionsTotal} questions correctly, for ${metrics.quizAccuracyPercent}% accuracy.`
      );
    } else {
      parts.push(
        `You've finished ${metrics.quizzesCompleted} ${metrics.quizzesCompleted === 1 ? 'quiz' : 'quizzes'} with ${metrics.quizCorrectTotal} correct answers; overall quiz accuracy percentage is unavailable because total question count wasn't recorded for earlier quizzes.`
      );
    }
  } else {
    parts.push(`You haven't completed any quizzes yet, so quiz accuracy isn't available yet.`);
  }

  // Goals, achievements & languages
  const extras: string[] = [];
  if (metrics.goalsTotal > 0) {
    extras.push(
      `${metrics.goalsCompleted} of ${metrics.goalsTotal} personal learning ${metrics.goalsTotal === 1 ? 'goal' : 'goals'} completed (${metrics.goalsCompletionPercent}%)`
    );
  }
  extras.push(
    `${metrics.milestonesEarned} of ${metrics.milestonesTotal} milestones earned`
  );
  if (metrics.savedConceptsCount > 0) {
    extras.push(
      `${metrics.savedConceptsCount} saved ${metrics.savedConceptsCount === 1 ? 'concept' : 'concepts'}`
    );
  }
  if (metrics.languagesUsed.length > 0) {
    const langNames = metrics.languagesUsed
      .slice(0, 3)
      .map((code) => getLanguageOption(code).name)
      .join(', ');
    extras.push(`practiced in ${langNames}`);
  }
  parts.push(`You also have ${extras.join(', ')}.`);

  // Recent activity
  if (metrics.recentActivityTitle) {
    parts.push(`Your most recent activity was "${metrics.recentActivityTitle}".`);
  }

  // Strengths & areas to improve
  if (metrics.strengths.length > 0 && metrics.areasToImprove.length > 0) {
    parts.push(
      `You're doing well with ${metrics.strengths[0]}, and a helpful focus next is ${metrics.areasToImprove[0]}.`
    );
  } else if (metrics.strengths.length > 0) {
    parts.push(`You're doing especially well with ${metrics.strengths[0]}.`);
  } else if (metrics.areasToImprove.length > 0) {
    parts.push(`A helpful next focus is ${metrics.areasToImprove[0]}.`);
  }

  // Actionable recommended next step
  parts.push(
    `Your recommended next lesson is "${metrics.recommendedNextTopic.title}" (${getSubjectLabel(metrics.recommendedNextTopic.subject)}).`
  );

  return {
    metrics,
    spokenResponse: parts.join(' '),
    spokenLanguageCode,
    statusLabel: `Progress: ${metrics.catalogTopicsCompleted}/${metrics.catalogTopicsTotal} lessons (${metrics.catalogCompletionPercent}%) · ${metrics.studyMinutes} min · ${metrics.streakDays}d streak`,
  };
}
