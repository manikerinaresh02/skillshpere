import { learningStreak, summarize } from '@/services/analytics';
import type { AssessmentResult, LearningActivity } from '@/services/learning';

const NOW = new Date(2026, 11, 6, 15, 0); // 6 Dec 2026, 3pm local time

const at = (daysAgo: number, hour = 10) => new Date(2026, 11, 6 - daysAgo, hour).toISOString();

const activity = (daysAgo: number, minutes: number, skill: string | null = 'react'): LearningActivity => ({
  id: `${daysAgo}-${minutes}`, resourceId: null, skill, kind: 'study', minutes, occurredAt: at(daysAgo),
});

const result = (daysAgo: number, skill: string, score: number): AssessmentResult => ({
  id: `${skill}-${daysAgo}`, assessmentId: skill, skill, score, correctAnswers: 0, totalQuestions: 6, timeTakenSeconds: 60,
  proficiency: 'beginner', completedAt: at(daysAgo),
});

describe('learningStreak', () => {
  it('counts consecutive days ending today', () => {
    expect(learningStreak([activity(0, 10), activity(1, 10), activity(2, 10), activity(4, 10)], NOW)).toBe(3);
  });

  it('still counts a streak that ended yesterday', () => {
    expect(learningStreak([activity(1, 10), activity(2, 10)], NOW)).toBe(2);
  });

  it('is zero after a missed day', () => {
    expect(learningStreak([activity(2, 10)], NOW)).toBe(0);
    expect(learningStreak([], NOW)).toBe(0);
  });
});

describe('summarize', () => {
  const data = {
    activity: [activity(0, 30), activity(0, 15, 'python'), activity(3, 60), activity(40, 120, 'python')],
    results: [result(1, 'react', 80), result(10, 'react', 50), result(60, 'python', 40)],
    items: [
      { resourceId: 'a', status: 'completed' as const, progress: 100, startedAt: at(20), completedAt: at(2), updatedAt: at(2) },
      { resourceId: 'b', status: 'completed' as const, progress: 100, startedAt: at(90), completedAt: at(50), updatedAt: at(50) },
      { resourceId: 'c', status: 'in_progress' as const, progress: 50, startedAt: at(5), completedAt: null, updatedAt: at(1) },
    ],
    trackedSkills: ['react', 'python', 'docker'],
  };

  it('totals the selected range only', () => {
    const summary = summarize(data, 30, NOW);
    expect(summary.totalMinutes).toBe(105);
    expect(summary.activeDays).toBe(2);
    expect(summary.completedItems).toBe(1);
    expect(summary.assessmentsTaken).toBe(2);
    expect(summary.averageScore).toBe(65);
    expect(summary.streak).toBe(1);
  });

  it('builds a daily timeline for short ranges and weekly for a year', () => {
    const month = summarize(data, 30, NOW);
    expect(month.bucket).toBe('day');
    expect(month.timeline).toHaveLength(30);
    expect(month.timeline[29].minutes).toBe(45);
    expect(month.timeline[26].minutes).toBe(60);

    const year = summarize(data, 365, NOW);
    expect(year.bucket).toBe('week');
    expect(year.timeline).toHaveLength(53);
    expect(year.timeline.reduce((sum, t) => sum + t.minutes, 0)).toBe(225);
  });

  it('splits time by skill', () => {
    expect(summarize(data, 90, NOW).timeBySkill).toEqual([
      { skill: 'python', minutes: 135 },
      { skill: 'react', minutes: 90 },
    ]);
  });

  it('shows how scores changed', () => {
    const [react] = summarize(data, 30, NOW).scoreTrends;
    expect(react).toMatchObject({ skill: 'react', first: 50, latest: 80, change: 30, attempts: 2 });
  });

  it('lists tracked skills below the target, using the latest score ever', () => {
    const gaps = summarize(data, 7, NOW).skillGaps;
    expect(gaps).toEqual([
      { skill: 'docker', score: null, gap: 80, priority: 'high' },
      { skill: 'python', score: 40, gap: 40, priority: 'high' },
    ]);
  });
});
