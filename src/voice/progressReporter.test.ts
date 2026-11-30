import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProgressReport,
  computeLearningMilestones,
  computeProgressMetrics,
} from './progressReporter.ts';
import { EXPLORE_TOPICS } from '../data/exploreData.ts';
import { DEFAULT_LEARNING_PROGRESS, DEFAULT_SETTINGS } from '../store/storage.ts';
import type { AppSettings, ConversationRecord, LearningProgressData } from '../types/tutor.ts';

function createSettings(overrides: Partial<AppSettings> = {}): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...overrides,
  };
}

function createEmptyProgress(overrides: Partial<LearningProgressData> = {}): LearningProgressData {
  return {
    ...DEFAULT_LEARNING_PROGRESS,
    languagesUsed: [],
    topicsExplored: [],
    subjectCounts: {},
    savedConcepts: [],
    goals: [],
    activeDates: [],
    ...overrides,
  };
}

function createConversation(
  id: string,
  title: string,
  topic: string
): ConversationRecord {
  const now = new Date().toISOString();
  return {
    id,
    title,
    createdAt: now,
    updatedAt: now,
    explanationLanguage: 'en-US',
    learningLanguage: null,
    subject: 'physics',
    modeContext: 'tutor',
    bookmarked: false,
    topics: [topic],
    messages: [
      {
        id: `${id}-u1`,
        role: 'user',
        content: `Explain ${topic}`,
        timestamp: now,
        languageCode: 'en-US',
        inputSource: 'voice',
      },
      {
        id: `${id}-a1`,
        role: 'assistant',
        content: `${topic} works by...`,
        timestamp: now,
        languageCode: 'en-US',
        detectedTopic: topic,
      },
    ],
  };
}

test('empty progress returns encouraging starter guidance without fabricating any statistics', () => {
  const result = buildProgressReport({
    learningProgress: createEmptyProgress(),
    conversations: [],
    settings: createSettings({ difficulty: 'beginner', dailyGoalMinutes: 25 }),
    streakDays: 0,
    responseLanguage: 'en-US',
  });

  assert.equal(result.metrics.isEmpty, true);
  assert.equal(result.metrics.catalogTopicsCompleted, 0);
  assert.equal(result.metrics.catalogTopicsTotal, EXPLORE_TOPICS.length);
  assert.equal(result.metrics.catalogCompletionPercent, 0);
  assert.equal(result.metrics.quizAccuracyPercent, null);
  assert.match(result.spokenResponse, /start of your learning journey/i);
  assert.match(result.spokenResponse, /no completed lessons, quizzes, or study minutes/i);
  assert.match(result.spokenResponse, /25 minutes/);
  assert.ok(result.spokenResponse.includes(result.metrics.recommendedNextTopic.title));
});

test('computes exact real percentages, milestones, strengths, and next step consistent with dashboard', () => {
  const catalogFirstThree = EXPLORE_TOPICS.slice(0, 3).map((t) => t.title);
  const progress = createEmptyProgress({
    totalStudyMinutes: 35,
    voiceTurnsCount: 6,
    languagesUsed: ['en-US', 'ta-IN'],
    topicsExplored: [...catalogFirstThree, 'Custom Algebra Notes'],
    subjectCounts: {
      physics: 5,
      mathematics: 2,
      chemistry: 1,
    },
    quizzesCompleted: 2,
    quizCorrectTotal: 5,
    quizQuestionsTotal: 6,
    languagePhrasesPracticed: 4,
    savedConcepts: [
      {
        id: 'c1',
        title: 'Chlorophyll',
        summary: 'Pigment that absorbs sunlight',
        subject: 'biology',
        languageCode: 'en-US',
        savedAt: new Date().toISOString(),
      },
    ],
    goals: [
      { id: 'g1', title: 'Finish 2 science topics', targetMinutes: 20, completed: true, createdAt: '2026-01-01' },
      { id: 'g2', title: 'Practice 5 Tamil phrases', targetMinutes: 15, completed: false, createdAt: '2026-01-02' },
    ],
    activeDates: ['2026-05-01', '2026-05-02', '2026-05-03'],
  });
  const conversations = [
    createConversation('conv-1', 'How photosynthesis works', catalogFirstThree[0]),
    createConversation('conv-2', 'Newton laws overview', catalogFirstThree[1]),
  ];

  const milestones = computeLearningMilestones(progress, conversations);
  assert.equal(milestones.filter((m) => m.earned).length, 4);

  const report = buildProgressReport({
    learningProgress: progress,
    conversations,
    settings: createSettings({ difficulty: 'intermediate', dailyGoalMinutes: 20 }),
    streakDays: 3,
    responseLanguage: 'en-US',
  });

  const expectedCatalogPct = Math.round((3 / EXPLORE_TOPICS.length) * 100);
  assert.equal(report.metrics.isEmpty, false);
  assert.equal(report.metrics.catalogTopicsCompleted, 3);
  assert.equal(report.metrics.catalogCompletionPercent, expectedCatalogPct);
  assert.equal(report.metrics.totalTopicsExplored, 4);
  assert.equal(report.metrics.quizAccuracyPercent, 83); // Math.round(5/6 * 100)
  assert.equal(report.metrics.goalsCompleted, 1);
  assert.equal(report.metrics.goalsTotal, 2);
  assert.equal(report.metrics.goalsCompletionPercent, 50);
  assert.equal(report.metrics.milestonesEarned, 4);

  // Spoken response matches exact computed figures
  assert.ok(report.spokenResponse.includes(`3 out of ${EXPLORE_TOPICS.length}`));
  assert.ok(report.spokenResponse.includes(`${expectedCatalogPct}%`));
  assert.ok(report.spokenResponse.includes('35 minutes'));
  assert.ok(report.spokenResponse.includes('3-day streak'));
  assert.ok(report.spokenResponse.includes('5 out of 6'));
  assert.ok(report.spokenResponse.includes('83% accuracy'));
  assert.ok(report.spokenResponse.includes('1 of 2 personal learning goals'));
  assert.ok(report.spokenResponse.includes('4 of 4 milestones earned'));
  assert.ok(report.spokenResponse.includes('How photosynthesis works'));
  // Recommended next topic must NOT be one of the already completed topics
  assert.equal(catalogFirstThree.includes(report.metrics.recommendedNextTopic.title), false);
});

test('explicitly states quiz accuracy percentage is unavailable when legacy quiz data lacks total question count', () => {
  const progress = createEmptyProgress({
    totalStudyMinutes: 12,
    topicsExplored: [EXPLORE_TOPICS[0].title],
    quizzesCompleted: 2,
    quizCorrectTotal: 4,
    quizQuestionsTotal: 0, // Legacy stored progress before total question tracking
  });
  const conversations = [createConversation('c1', 'Biology Intro', EXPLORE_TOPICS[0].title)];

  const report = buildProgressReport({
    learningProgress: progress,
    conversations,
    settings: createSettings(),
    streakDays: 1,
    responseLanguage: 'en-US',
  });

  assert.equal(report.metrics.quizAccuracyPercent, null);
  assert.match(report.spokenResponse, /accuracy percentage is unavailable/i);
  assert.ok(report.spokenResponse.includes('4 correct answers'));
});

test('reflects real-time updates when user completes another lesson or quiz and supports natural Tamil output', () => {
  const baseProgress = createEmptyProgress({
    totalStudyMinutes: 15,
    topicsExplored: [EXPLORE_TOPICS[0].title],
    quizzesCompleted: 1,
    quizCorrectTotal: 2,
    quizQuestionsTotal: 4,
  });
  const conversations = [createConversation('c1', 'First Lesson', EXPLORE_TOPICS[0].title)];

  const before = computeProgressMetrics({
    learningProgress: baseProgress,
    conversations,
    settings: createSettings(),
    streakDays: 1,
  });

  const updatedProgress: LearningProgressData = {
    ...baseProgress,
    totalStudyMinutes: 30,
    topicsExplored: [EXPLORE_TOPICS[0].title, EXPLORE_TOPICS[1].title],
    quizzesCompleted: 2,
    quizCorrectTotal: 5,
    quizQuestionsTotal: 6,
  };

  const afterTamil = buildProgressReport({
    learningProgress: updatedProgress,
    conversations,
    settings: createSettings({ explanationLanguage: 'ta-IN' }),
    streakDays: 2,
    responseLanguage: 'ta-IN',
  });

  assert.equal(before.catalogTopicsCompleted, 1);
  assert.equal(afterTamil.metrics.catalogTopicsCompleted, 2);
  assert.equal(before.quizAccuracyPercent, 50);
  assert.equal(afterTamil.metrics.quizAccuracyPercent, 83);
  assert.equal(afterTamil.spokenLanguageCode, 'ta-IN');
  assert.ok(afterTamil.spokenResponse.includes('83%'));
  assert.ok(afterTamil.spokenResponse.includes('30 நிமிடம்'));
});
