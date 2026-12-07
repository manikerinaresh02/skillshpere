import { supabase } from '@/integrations/supabase/client';
import { localDay, learningStreak } from './analytics';
import type { AssessmentResult, LearningActivity, LearningItem } from './learning';

// Achievements are worked out from the user's own data (learning activity,
// assessments, groups, sessions). The first time one is reached it is saved
// in user_achievements, which keeps the unlock date.

export type AchievementCategory = 'learning' | 'skill' | 'streak' | 'social' | 'milestone';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface AchievementStats {
  itemsStarted: number;
  itemsCompleted: number;
  minutesLearned: number;
  assessmentsTaken: number;
  bestScore: number;
  skillsAt75: number;
  currentStreak: number;
  longestStreak: number;
  groupsJoined: number;
  groupsCreated: number;
  messagesSent: number;
  sessionsJoined: number;
  sessionsHosted: number;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: AchievementCategory;
  rarity: Rarity;
  points: number;
  target: number;
  unit: string;
  current: (stats: AchievementStats) => number;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  { id: 'first-steps', title: 'First Steps', description: 'Start your first course or project', icon: '🚀', category: 'learning', rarity: 'common', points: 25, target: 1, unit: 'started', current: s => s.itemsStarted },
  { id: 'finisher', title: 'Finisher', description: 'Complete a course or project', icon: '✅', category: 'learning', rarity: 'common', points: 50, target: 1, unit: 'completed', current: s => s.itemsCompleted },
  { id: 'bookworm', title: 'Bookworm', description: 'Complete 5 courses or projects', icon: '📚', category: 'learning', rarity: 'rare', points: 150, target: 5, unit: 'completed', current: s => s.itemsCompleted },
  { id: 'first-hour', title: 'First Hour', description: 'Log an hour of learning', icon: '⏱️', category: 'learning', rarity: 'common', points: 25, target: 60, unit: 'minutes', current: s => s.minutesLearned },
  { id: 'ten-hours', title: 'Deep Diver', description: 'Log 10 hours of learning', icon: '🌊', category: 'learning', rarity: 'rare', points: 150, target: 600, unit: 'minutes', current: s => s.minutesLearned },
  { id: 'fifty-hours', title: 'Dedicated', description: 'Log 50 hours of learning', icon: '🏔️', category: 'learning', rarity: 'epic', points: 400, target: 3000, unit: 'minutes', current: s => s.minutesLearned },
  { id: 'tested', title: 'Put to the Test', description: 'Complete a skill assessment', icon: '🎯', category: 'skill', rarity: 'common', points: 50, target: 1, unit: 'assessments', current: s => s.assessmentsTaken },
  { id: 'sharp', title: 'Sharp', description: 'Score 75% or more on an assessment', icon: '⚡', category: 'skill', rarity: 'rare', points: 100, target: 75, unit: '% best score', current: s => s.bestScore },
  { id: 'skill-master', title: 'Skill Master', description: 'Score 75% or more in 3 different skills', icon: '🏆', category: 'skill', rarity: 'epic', points: 250, target: 3, unit: 'skills', current: s => s.skillsAt75 },
  { id: 'expert', title: 'Expert', description: 'Score 90% or more on an assessment', icon: '🧠', category: 'skill', rarity: 'epic', points: 200, target: 90, unit: '% best score', current: s => s.bestScore },
  { id: 'streak-3', title: 'On a Roll', description: 'Learn 3 days in a row', icon: '🔥', category: 'streak', rarity: 'common', points: 50, target: 3, unit: 'days', current: s => s.longestStreak },
  { id: 'streak-7', title: 'Week Warrior', description: 'Learn 7 days in a row', icon: '📅', category: 'streak', rarity: 'rare', points: 150, target: 7, unit: 'days', current: s => s.longestStreak },
  { id: 'streak-30', title: 'Unstoppable', description: 'Learn 30 days in a row', icon: '💎', category: 'streak', rarity: 'legendary', points: 500, target: 30, unit: 'days', current: s => s.longestStreak },
  { id: 'team-player', title: 'Team Player', description: 'Join a study group', icon: '🤝', category: 'social', rarity: 'common', points: 25, target: 1, unit: 'groups', current: s => s.groupsJoined },
  { id: 'social-butterfly', title: 'Social Butterfly', description: 'Be a member of 3 study groups', icon: '🦋', category: 'social', rarity: 'rare', points: 75, target: 3, unit: 'groups', current: s => s.groupsJoined },
  { id: 'founder', title: 'Founder', description: 'Create a study group', icon: '🏗️', category: 'social', rarity: 'rare', points: 75, target: 1, unit: 'groups created', current: s => s.groupsCreated },
  { id: 'conversation', title: 'Conversation Starter', description: 'Send 10 messages in study groups', icon: '💬', category: 'social', rarity: 'common', points: 50, target: 10, unit: 'messages', current: s => s.messagesSent },
  { id: 'live-learner', title: 'Live Learner', description: 'Join a live session', icon: '🎥', category: 'social', rarity: 'common', points: 50, target: 1, unit: 'sessions', current: s => s.sessionsJoined },
  { id: 'host', title: 'Host', description: 'Host a live session', icon: '🎤', category: 'social', rarity: 'rare', points: 100, target: 1, unit: 'sessions hosted', current: s => s.sessionsHosted },
];

// Unlocking most of the others is an achievement of its own.
export const MILESTONE: Omit<AchievementDefinition, 'current'> = {
  id: 'all-rounder', title: 'All-Rounder', description: 'Unlock 10 other achievements', icon: '🌟',
  category: 'milestone', rarity: 'legendary', points: 500, target: 10, unit: 'achievements',
};

export const POINTS_PER_LEVEL = 250;

export interface AchievementProgress {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: AchievementCategory;
  rarity: Rarity;
  points: number;
  target: number;
  current: number;
  unit: string;
  reached: boolean;
  unlockedAt: string | null;
}

// Longest run of consecutive days with any learning activity.
export const longestStreak = (activity: LearningActivity[]): number => {
  const days = [...new Set(activity.map(a => localDay(new Date(a.occurredAt))))].sort();
  let best = 0;
  let run = 0;
  let previous: number | null = null;
  for (const day of days) {
    const [y, m, d] = day.split('-').map(Number);
    const time = Date.UTC(y, m - 1, d) / 86_400_000;
    run = previous !== null && time - previous === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = time;
  }
  return best;
};

export interface CollaborationCounts {
  groupsJoined: number;
  groupsCreated: number;
  messagesSent: number;
  sessionsJoined: number;
  sessionsHosted: number;
}

export const buildStats = (
  data: { items: LearningItem[]; activity: LearningActivity[]; results: AssessmentResult[] },
  counts: CollaborationCounts,
  now = new Date(),
): AchievementStats => {
  const bestBySkill = new Map<string, number>();
  for (const result of data.results) {
    bestBySkill.set(result.skill, Math.max(bestBySkill.get(result.skill) ?? 0, result.score));
  }
  return {
    itemsStarted: data.items.filter(i => i.status !== 'planned').length,
    itemsCompleted: data.items.filter(i => i.status === 'completed').length,
    minutesLearned: data.activity.reduce((sum, a) => sum + a.minutes, 0),
    assessmentsTaken: data.results.length,
    bestScore: Math.max(0, ...bestBySkill.values()),
    skillsAt75: [...bestBySkill.values()].filter(score => score >= 75).length,
    currentStreak: learningStreak(data.activity, now),
    longestStreak: longestStreak(data.activity),
    ...counts,
  };
};

export const evaluateAchievements = (stats: AchievementStats, unlocked: Map<string, string>): AchievementProgress[] => {
  const list: AchievementProgress[] = ACHIEVEMENTS.map(def => {
    const current = def.current(stats);
    return {
      id: def.id, title: def.title, description: def.description, icon: def.icon, category: def.category,
      rarity: def.rarity, points: def.points, target: def.target, unit: def.unit,
      current: Math.min(current, def.target),
      // Once unlocked, an achievement stays unlocked.
      reached: current >= def.target || unlocked.has(def.id),
      unlockedAt: unlocked.get(def.id) ?? null,
    };
  });
  const others = list.filter(a => a.reached).length;
  list.push({
    ...MILESTONE,
    current: Math.min(others, MILESTONE.target),
    reached: others >= MILESTONE.target || unlocked.has(MILESTONE.id),
    unlockedAt: unlocked.get(MILESTONE.id) ?? null,
  });
  return list;
};

export const levelFor = (points: number) => ({
  level: Math.floor(points / POINTS_PER_LEVEL) + 1,
  pointsIntoLevel: points % POINTS_PER_LEVEL,
  pointsPerLevel: POINTS_PER_LEVEL,
});

export const fetchUnlocked = async (userId: string): Promise<Map<string, string>> => {
  const { data, error } = await supabase
    .from('user_achievements')
    .select('achievement_id, unlocked_at')
    .eq('user_id', userId);
  if (error) throw new Error('Could not load your achievements.');
  return new Map((data ?? []).map(row => [row.achievement_id, row.unlocked_at]));
};

export const saveUnlocked = async (userId: string, ids: string[]) => {
  if (ids.length === 0) return;
  const { error } = await supabase
    .from('user_achievements')
    .upsert(ids.map(id => ({ user_id: userId, achievement_id: id })), { onConflict: 'user_id,achievement_id', ignoreDuplicates: true });
  if (error) throw new Error('Could not save your achievements.');
};
