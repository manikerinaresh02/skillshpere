import { levelForScore, recommend, suggestLearningPaths, type RecommendationInput } from '@/services/recommendations';
import type { AssessmentResult, LearningResource } from '@/services/learning';
import { resourceRows, sampleSnapshot } from '../../test/fixtures';

const resources: LearningResource[] = resourceRows.map(r => ({
  id: r.id, title: r.title, provider: r.provider, url: r.url, description: r.description,
  type: r.type as LearningResource['type'], skills: r.skills, level: r.level as LearningResource['level'], hours: r.hours, isFree: r.is_free,
}));

const result = (skill: string, score: number, completedAt = '2026-12-01T00:00:00Z'): AssessmentResult => ({
  id: `${skill}-${score}`, assessmentId: skill, skill, score, correctAnswers: 0, totalQuestions: 6, timeTakenSeconds: 60,
  proficiency: 'beginner', completedAt,
});

const input = (overrides: Partial<RecommendationInput> = {}): RecommendationInput => ({
  resources,
  userSkills: ['react'],
  results: [],
  items: [],
  feedback: new Map(),
  market: sampleSnapshot().skills,
  country: 'us',
  currency: 'USD',
  ...overrides,
});

describe('levelForScore', () => {
  it('maps assessment scores to levels', () => {
    expect(levelForScore(undefined)).toBeNull();
    expect(levelForScore(30)).toBe('beginner');
    expect(levelForScore(60)).toBe('intermediate');
    expect(levelForScore(90)).toBe('advanced');
  });
});

describe('recommend', () => {
  it('recommends resources for tracked skills and related skills only', () => {
    const recs = recommend(input());
    const ids = recs.map(r => r.resource.id);
    expect(ids).toEqual(expect.arrayContaining(['react-learn', 'react-escape-hatches', 'react-ts-cheatsheet', 'ts-handbook']));
    // Python and Docker aren't related to React.
    expect(ids).not.toContain('python-tutorial');
    expect(ids).not.toContain('docker-get-started');
  });

  it('prefers the level matching the latest assessment score', () => {
    const beginner = recommend(input({ results: [result('react', 30)] }));
    expect(beginner[0].resource.id).toBe('react-learn');
    expect(beginner[0].reasons[0]).toBe('You track React and scored 30% on its assessment.');

    const intermediate = recommend(input({ results: [result('react', 30, '2026-11-01T00:00:00Z'), result('react', 65, '2026-12-02T00:00:00Z')].reverse() }));
    expect(intermediate[0].resource.level).toBe('intermediate');
    expect(intermediate[0].targetLevel).toBe('intermediate');
  });

  it('explains picks with real market numbers', () => {
    const rec = recommend(input()).find(r => r.resource.id === 'react-escape-hatches')!;
    expect(rec.reasons).toContain('23,000 open React jobs in United States, average advertised salary $121,000.');
    expect(rec.marketValue).toBe(121000);
    expect(rec.confidence).toBeGreaterThan(0);
    expect(rec.confidence).toBeLessThan(1);
  });

  it('suggests related skills with a reason', () => {
    const ts = recommend(input()).find(r => r.resource.id === 'ts-handbook')!;
    expect(ts.focusSkill).toBe('typescript');
    expect(ts.reasons[0]).toBe('TypeScript is often asked for alongside React.');
  });

  it('drops completed items and resources marked not helpful', () => {
    const recs = recommend(input({
      items: [{ resourceId: 'react-learn', status: 'completed', progress: 100, startedAt: '', completedAt: '', updatedAt: '' }],
      feedback: new Map([['react-escape-hatches', false]]),
    }));
    const ids = recs.map(r => r.resource.id);
    expect(ids).not.toContain('react-learn');
    expect(ids).not.toContain('react-escape-hatches');
  });

  it('marks items already on the learning path', () => {
    const recs = recommend(input({
      items: [{ resourceId: 'react-ts-cheatsheet', status: 'in_progress', progress: 20, startedAt: '', completedAt: null, updatedAt: '' }],
    }));
    expect(recs.find(r => r.resource.id === 'react-ts-cheatsheet')?.status).toBe('in_progress');
  });

  it('falls back to in-demand beginner material when no skills are tracked', () => {
    const recs = recommend(input({ userSkills: [] }));
    expect(recs.length).toBeGreaterThan(0);
    expect(recs[0].resource.id).toBe('python-tutorial'); // Python has the most jobs
    expect(recs.every(r => r.reasons.some(reason => reason.includes('open')))).toBe(true);
  });

  it('works without market data', () => {
    const recs = recommend(input({ market: null }));
    expect(recs.length).toBeGreaterThan(0);
    expect(recs[0].marketValue).toBeNull();
    expect(recommend(input({ market: null, userSkills: [] }))).toEqual([]);
  });

  it('limits picks per skill and in total', () => {
    expect(recommend(input(), 2)).toHaveLength(2);
    const counts = new Map<string, number>();
    for (const rec of recommend(input({ userSkills: ['react', 'typescript'] }))) counts.set(rec.focusSkill, (counts.get(rec.focusSkill) ?? 0) + 1);
    for (const count of counts.values()) expect(count).toBeLessThanOrEqual(3);
  });
});

describe('suggestLearningPaths', () => {
  it('builds an ordered path for the weakest tracked skill first', () => {
    const paths = suggestLearningPaths(input({ userSkills: ['react', 'typescript'], results: [result('typescript', 40), result('react', 90)] }));
    expect(paths[0].skill).toBe('typescript');
    expect(paths[0].title).toBe('Get started with TypeScript');
    expect(paths[0].steps.map(s => s.level)).toEqual(['beginner', 'intermediate', 'advanced']);
    expect(paths[0].hours).toBe(8 + 4 + 20);
    expect(paths[1].skill).toBe('react');
  });

  it('counts completed steps', () => {
    const paths = suggestLearningPaths(input({
      items: [{ resourceId: 'react-learn', status: 'completed', progress: 100, startedAt: '', completedAt: '', updatedAt: '' }],
      results: [result('react', 10)],
    }));
    const react = paths.find(p => p.skill === 'react')!;
    expect(react.completedSteps).toBe(1);
    expect(react.steps[0].id).toBe('react-learn');
  });
});
