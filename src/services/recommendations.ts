// Rule-based recommendations: scores the learning-resource catalog against the
// user's tracked skills, their assessment results, their learning path and live
// job-market demand. Every reason shown to the user comes from that data.

import { MARKET_COUNTRIES, RELATED_SKILLS, skillLabel } from '@/lib/skills';
import { formatCount, formatSalary, type SkillMarketStats } from '@/services/marketData';
import {
  latestResultBySkill,
  type AssessmentResult,
  type ItemStatus,
  type LearningItem,
  type LearningResource,
  type Level,
} from '@/services/learning';

export interface RecommendationInput {
  resources: LearningResource[];
  userSkills: string[]; // canonical names
  results: AssessmentResult[];
  items: LearningItem[];
  feedback: Map<string, boolean>;
  market: SkillMarketStats[] | null;
  country: string;
  currency: string;
}

export interface Recommendation {
  resource: LearningResource;
  score: number;
  confidence: number; // 0..1
  priority: 'high' | 'medium' | 'low';
  focusSkill: string;
  targetLevel: Level;
  reasons: string[];
  marketValue: number | null;
  status: ItemStatus | null;
  feedback: boolean | null;
}

export interface LearningPathSuggestion {
  id: string;
  skill: string;
  title: string;
  description: string;
  steps: LearningResource[];
  hours: number;
  completedSteps: number;
  targetLevel: Level;
}

const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];

export const levelForScore = (score: number | undefined): Level | null => {
  if (score === undefined) return null;
  if (score >= 75) return 'advanced';
  if (score >= 50) return 'intermediate';
  return 'beginner';
};

const MAX_PER_SKILL = 3;

const context = (input: RecommendationInput) => {
  const tracked = new Set(input.userSkills);
  const latest = latestResultBySkill(input.results);
  const market = new Map((input.market ?? []).map(s => [s.skill, s]));
  const maxJobs = Math.max(1, ...(input.market ?? []).map(s => s.jobCount));
  const items = new Map(input.items.map(item => [item.resourceId, item]));
  const relatedFrom = new Map<string, string>();
  for (const skill of input.userSkills) {
    for (const related of RELATED_SKILLS[skill] ?? []) {
      if (!tracked.has(related) && !relatedFrom.has(related)) relatedFrom.set(related, skill);
    }
  }
  const targetLevel = (skill: string): Level => {
    if (!tracked.has(skill)) return 'beginner';
    return levelForScore(latest.get(skill)?.score) ?? 'intermediate';
  };
  return { tracked, latest, market, maxJobs, items, relatedFrom, targetLevel };
};

export const recommend = (input: RecommendationInput, limit = 9): Recommendation[] => {
  const ctx = context(input);
  const countryName = MARKET_COUNTRIES[input.country]?.name ?? input.country.toUpperCase();
  const helpfulSkills = new Set(
    input.resources.filter(r => input.feedback.get(r.id) === true).flatMap(r => r.skills),
  );
  const hasSkills = input.userSkills.length > 0;
  const scored: Recommendation[] = [];

  for (const resource of input.resources) {
    const item = ctx.items.get(resource.id);
    if (item?.status === 'completed') continue;
    if (input.feedback.get(resource.id) === false) continue;

    const trackedSkills = resource.skills.filter(skill => ctx.tracked.has(skill));
    const gapSkills = resource.skills.filter(skill => ctx.relatedFrom.has(skill));
    if (hasSkills && trackedSkills.length === 0 && gapSkills.length === 0) continue;

    const focusSkill = trackedSkills[0] ?? gapSkills[0] ?? resource.skills[0];
    const targetLevel = hasSkills ? ctx.targetLevel(focusSkill) : 'beginner';
    const reasons: string[] = [];
    let score = 0;

    if (trackedSkills.length) {
      score += 35 + Math.min(10, (trackedSkills.length - 1) * 5);
      const latest = ctx.latest.get(focusSkill);
      reasons.push(latest
        ? `You track ${skillLabel(focusSkill)} and scored ${latest.score}% on its assessment.`
        : `You track ${skillLabel(focusSkill)}.`);
      if (latest && latest.score < 60) score += 10;
    } else if (gapSkills.length) {
      score += 20;
      reasons.push(`${skillLabel(focusSkill)} is often asked for alongside ${skillLabel(ctx.relatedFrom.get(focusSkill)!)}.`);
    }

    // Market demand of the most in-demand skill the resource teaches.
    const demand = resource.skills
      .map(skill => ctx.market.get(skill))
      .filter((s): s is SkillMarketStats => !!s)
      .sort((a, b) => b.jobCount - a.jobCount)[0];
    if (demand) {
      score += 25 * (demand.jobCount / ctx.maxJobs);
      const salary = demand.meanSalary !== null ? `, average advertised salary ${formatSalary(demand.meanSalary, input.currency)}` : '';
      reasons.push(`${formatCount(demand.jobCount)} open ${demand.label} jobs in ${countryName}${salary}.`);
    } else if (!hasSkills) {
      continue; // Without skills or market data there's nothing to base a pick on.
    }

    const levelGap = Math.abs(LEVELS.indexOf(resource.level) - LEVELS.indexOf(targetLevel));
    score += levelGap === 0 ? 20 : levelGap === 1 ? 8 : -10;
    if (levelGap === 0) reasons.push(`Pitched at your ${targetLevel} level.`);

    if (item?.status === 'in_progress') score += 10;
    else if (item?.status === 'planned') score += 5;
    if (resource.skills.some(skill => helpfulSkills.has(skill))) score += 5;
    if (resource.isFree) score += 3;

    const rounded = Math.max(0, Math.round(score));
    scored.push({
      resource,
      score: rounded,
      confidence: Math.min(0.99, rounded / 100),
      priority: rounded >= 70 ? 'high' : rounded >= 45 ? 'medium' : 'low',
      focusSkill,
      targetLevel,
      reasons,
      marketValue: demand?.meanSalary ?? null,
      status: item?.status ?? null,
      feedback: input.feedback.get(resource.id) ?? null,
    });
  }

  scored.sort((a, b) => b.score - a.score || a.resource.hours - b.resource.hours || a.resource.id.localeCompare(b.resource.id));

  // Keep the list varied: at most a few picks per skill.
  const perSkill = new Map<string, number>();
  const picked: Recommendation[] = [];
  for (const rec of scored) {
    const count = perSkill.get(rec.focusSkill) ?? 0;
    if (count >= MAX_PER_SKILL) continue;
    perSkill.set(rec.focusSkill, count + 1);
    picked.push(rec);
    if (picked.length >= limit) break;
  }
  return picked;
};

// Ordered paths for the skills most worth working on next: the user's weakest
// tracked skills first, then the most in-demand related skills.
export const suggestLearningPaths = (input: RecommendationInput, count = 2): LearningPathSuggestion[] => {
  const ctx = context(input);
  const teaches = (skill: string) => input.resources.filter(r => r.skills.includes(skill));
  const demandOf = (skill: string) => ctx.market.get(skill)?.jobCount ?? 0;

  const trackedFocus = [...input.userSkills]
    .filter(skill => teaches(skill).length >= 2)
    .sort((a, b) => (ctx.latest.get(a)?.score ?? 101) - (ctx.latest.get(b)?.score ?? 101) || demandOf(b) - demandOf(a));
  const gapFocus = [...ctx.relatedFrom.keys()]
    .filter(skill => teaches(skill).length >= 2)
    .sort((a, b) => demandOf(b) - demandOf(a));
  const fallback = input.userSkills.length ? [] : [...(input.market ?? [])]
    .sort((a, b) => b.jobCount - a.jobCount)
    .map(s => s.skill)
    .filter(skill => teaches(skill).length >= 2);

  const focus = [...new Set([...trackedFocus, ...gapFocus, ...fallback])].slice(0, count);

  return focus.map(skill => {
    const target = ctx.targetLevel(skill);
    const all = teaches(skill)
      .filter(r => input.feedback.get(r.id) !== false)
      .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.hours - b.hours);
    let steps = all.filter(r => LEVELS.indexOf(r.level) >= LEVELS.indexOf(target)).slice(0, 4);
    if (steps.length < 2) steps = all.slice(-4);
    const label = skillLabel(skill);
    const completedSteps = steps.filter(r => ctx.items.get(r.id)?.status === 'completed').length;
    return {
      id: `path-${skill.replace(/[^a-z0-9]+/g, '-')}`,
      skill,
      title: target === 'beginner' ? `Get started with ${label}` : `${label}: from ${target} to advanced`,
      description: ctx.tracked.has(skill)
        ? `${steps.length} resources chosen for your current ${label} level.`
        : `${label} is in demand alongside your skills. ${steps.length} resources to learn it, easiest first.`,
      steps,
      hours: steps.reduce((sum, r) => sum + r.hours, 0),
      completedSteps,
      targetLevel: target,
    };
  });
};
