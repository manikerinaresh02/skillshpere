// Learning analytics computed from the user's own records in Supabase.

import type { AssessmentResult, LearningActivity, LearningItem } from '@/services/learning';

export interface AnalyticsSummary {
  totalMinutes: number;
  activeDays: number;
  streak: number;
  completedItems: number;
  assessmentsTaken: number;
  averageScore: number | null;
  // One bucket per day (or per week for long ranges), oldest first.
  timeline: { label: string; start: string; minutes: number }[];
  bucket: 'day' | 'week';
  timeBySkill: { skill: string; minutes: number }[];
  scoreTrends: { skill: string; first: number; latest: number; change: number; attempts: number; points: { date: string; score: number }[] }[];
  skillGaps: { skill: string; score: number | null; gap: number; priority: 'high' | 'medium' | 'low' }[];
}

export const TARGET_SCORE = 80;
const DAY = 24 * 60 * 60 * 1000;

// Local calendar day, so "today" matches the user's clock.
export const localDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const startOfLocalDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

// Consecutive days with activity, ending today (or yesterday, if nothing yet today).
export const learningStreak = (activity: LearningActivity[], now: Date): number => {
  const days = new Set(activity.map(a => localDay(new Date(a.occurredAt))));
  let cursor = startOfLocalDay(now);
  if (!days.has(localDay(cursor))) cursor = new Date(cursor.getTime() - DAY);
  let streak = 0;
  while (days.has(localDay(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }
  return streak;
};

export const summarize = (
  input: { activity: LearningActivity[]; results: AssessmentResult[]; items: LearningItem[]; trackedSkills: string[] },
  rangeDays: number,
  now: Date = new Date(),
): AnalyticsSummary => {
  const today = startOfLocalDay(now);
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (rangeDays - 1));
  const inRange = (iso: string) => new Date(iso).getTime() >= from.getTime();

  const activity = input.activity.filter(a => inRange(a.occurredAt));
  const results = input.results.filter(r => inRange(r.completedAt));

  const bucket: 'day' | 'week' = rangeDays > 90 ? 'week' : 'day';
  const step = bucket === 'day' ? 1 : 7;
  const timeline: AnalyticsSummary['timeline'] = [];
  for (let offset = 0; offset < rangeDays; offset += step) {
    const start = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
    timeline.push({
      start: localDay(start),
      label: start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      minutes: 0,
    });
  }
  for (const a of activity) {
    const index = Math.floor((startOfLocalDay(new Date(a.occurredAt)).getTime() - from.getTime()) / (step * DAY));
    const slot = timeline[Math.min(Math.max(index, 0), timeline.length - 1)];
    if (slot) slot.minutes += a.minutes;
  }

  const bySkill = new Map<string, number>();
  for (const a of activity) {
    if (a.skill) bySkill.set(a.skill, (bySkill.get(a.skill) ?? 0) + a.minutes);
  }

  const resultsBySkill = new Map<string, AssessmentResult[]>();
  for (const r of [...results].sort((a, b) => a.completedAt.localeCompare(b.completedAt))) {
    resultsBySkill.set(r.skill, [...(resultsBySkill.get(r.skill) ?? []), r]);
  }

  // Gaps use every result, not only those in range: the latest score is what counts.
  const latestAllTime = new Map<string, number>();
  for (const r of [...input.results].sort((a, b) => a.completedAt.localeCompare(b.completedAt))) latestAllTime.set(r.skill, r.score);

  return {
    totalMinutes: activity.reduce((sum, a) => sum + a.minutes, 0),
    activeDays: new Set(activity.map(a => localDay(new Date(a.occurredAt)))).size,
    streak: learningStreak(input.activity, now),
    completedItems: input.items.filter(i => i.status === 'completed' && i.completedAt && inRange(i.completedAt)).length,
    assessmentsTaken: results.length,
    averageScore: results.length ? Math.round(results.reduce((sum, r) => sum + r.score, 0) / results.length) : null,
    timeline,
    bucket,
    timeBySkill: [...bySkill.entries()]
      .map(([skill, minutes]) => ({ skill, minutes }))
      .sort((a, b) => b.minutes - a.minutes),
    scoreTrends: [...resultsBySkill.entries()]
      .map(([skill, list]) => ({
        skill,
        first: list[0].score,
        latest: list[list.length - 1].score,
        change: list[list.length - 1].score - list[0].score,
        attempts: list.length,
        points: list.map(r => ({ date: r.completedAt, score: r.score })),
      }))
      .sort((a, b) => b.attempts - a.attempts || a.skill.localeCompare(b.skill)),
    skillGaps: input.trackedSkills
      .map(skill => {
        const score = latestAllTime.get(skill) ?? null;
        return {
          skill,
          score,
          gap: Math.max(0, TARGET_SCORE - (score ?? 0)),
          priority: (score === null || score < 50 ? 'high' : score < 70 ? 'medium' : 'low') as 'high' | 'medium' | 'low',
        };
      })
      .filter(g => g.score === null || g.score < TARGET_SCORE)
      .sort((a, b) => b.gap - a.gap),
  };
};
