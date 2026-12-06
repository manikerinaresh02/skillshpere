import { supabase } from '@/integrations/supabase/client';

export type ResourceType = 'course' | 'project' | 'resource';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type ItemStatus = 'planned' | 'in_progress' | 'completed';
export type Proficiency = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export interface LearningResource {
  id: string;
  title: string;
  provider: string;
  url: string;
  description: string;
  type: ResourceType;
  skills: string[];
  level: Level;
  hours: number;
  isFree: boolean;
}

export interface LearningItem {
  resourceId: string;
  status: ItemStatus;
  progress: number;
  startedAt: string;
  completedAt: string | null;
  updatedAt: string;
}

export interface LearningActivity {
  id: string;
  resourceId: string | null;
  skill: string | null;
  kind: 'study' | 'assessment';
  minutes: number;
  occurredAt: string;
}

export interface AssessmentResult {
  id: string;
  assessmentId: string;
  skill: string;
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  timeTakenSeconds: number;
  proficiency: Proficiency;
  completedAt: string;
}

const fail = (action: string, error: { message?: string } | null) => {
  if (error) throw new Error(`Could not ${action}: ${error.message ?? 'unknown error'}`);
};

// The catalog changes rarely; load it once per page load.
let resourcesPromise: Promise<LearningResource[]> | null = null;

export const fetchResources = (): Promise<LearningResource[]> => {
  if (!resourcesPromise) {
    resourcesPromise = (async () => {
      const { data, error } = await supabase.from('learning_resources').select('*').order('title');
      fail('load learning resources', error);
      return (data ?? []).map(r => ({
        id: r.id,
        title: r.title,
        provider: r.provider,
        url: r.url,
        description: r.description,
        type: r.type as ResourceType,
        skills: r.skills,
        level: r.level as Level,
        hours: Number(r.hours),
        isFree: r.is_free,
      }));
    })();
    resourcesPromise.catch(() => {
      resourcesPromise = null;
    });
  }
  return resourcesPromise;
};

// For tests.
export const clearResourceCache = () => {
  resourcesPromise = null;
};

export const fetchLearningItems = async (userId: string): Promise<LearningItem[]> => {
  const { data, error } = await supabase.from('user_learning_items').select('*').eq('user_id', userId);
  fail('load your learning path', error);
  return (data ?? []).map(r => ({
    resourceId: r.resource_id,
    status: r.status as ItemStatus,
    progress: r.progress,
    startedAt: r.started_at,
    completedAt: r.completed_at,
    updatedAt: r.updated_at,
  }));
};

// Adds resources to the learning path. Items already there keep their status.
export const addLearningItems = async (userId: string, items: { resourceId: string; status: ItemStatus }[]) => {
  if (items.length === 0) return;
  const { error } = await supabase.from('user_learning_items').upsert(
    items.map(item => ({ user_id: userId, resource_id: item.resourceId, status: item.status })),
    { onConflict: 'user_id,resource_id', ignoreDuplicates: true },
  );
  fail('add to your learning path', error);
};

export const updateLearningItem = async (
  userId: string,
  resourceId: string,
  changes: { status?: ItemStatus; progress?: number },
) => {
  const { error } = await supabase
    .from('user_learning_items')
    .update(changes)
    .eq('user_id', userId)
    .eq('resource_id', resourceId);
  fail('update your learning path', error);
};

export const removeLearningItem = async (userId: string, resourceId: string) => {
  const { error } = await supabase.from('user_learning_items').delete().eq('user_id', userId).eq('resource_id', resourceId);
  fail('remove the item', error);
};

export const logActivity = async (
  userId: string,
  activity: { minutes: number; resourceId?: string | null; skill?: string | null; kind?: 'study' | 'assessment' },
) => {
  const { error } = await supabase.from('learning_activity').insert({
    user_id: userId,
    minutes: Math.max(1, Math.min(1440, Math.round(activity.minutes))),
    resource_id: activity.resourceId ?? null,
    skill: activity.skill ?? null,
    kind: activity.kind ?? 'study',
  });
  fail('log your learning time', error);
};

export const fetchActivity = async (userId: string): Promise<LearningActivity[]> => {
  const { data, error } = await supabase
    .from('learning_activity')
    .select('*')
    .eq('user_id', userId)
    .order('occurred_at', { ascending: false })
    .limit(2000);
  fail('load your learning activity', error);
  return (data ?? []).map(r => ({
    id: r.id,
    resourceId: r.resource_id,
    skill: r.skill,
    kind: r.kind as 'study' | 'assessment',
    minutes: r.minutes,
    occurredAt: r.occurred_at,
  }));
};

export const fetchAssessmentResults = async (userId: string): Promise<AssessmentResult[]> => {
  const { data, error } = await supabase
    .from('skill_assessment_results')
    .select('*')
    .eq('user_id', userId)
    .order('completed_at', { ascending: false })
    .limit(500);
  fail('load your assessment results', error);
  return (data ?? []).map(r => ({
    id: r.id,
    assessmentId: r.assessment_id,
    skill: r.skill,
    score: r.score,
    correctAnswers: r.correct_answers,
    totalQuestions: r.total_questions,
    timeTakenSeconds: r.time_taken_seconds,
    proficiency: r.proficiency as Proficiency,
    completedAt: r.completed_at,
  }));
};

export const saveAssessmentResult = async (
  userId: string,
  result: Omit<AssessmentResult, 'id' | 'completedAt'>,
) => {
  const { error } = await supabase.from('skill_assessment_results').insert({
    user_id: userId,
    assessment_id: result.assessmentId,
    skill: result.skill,
    score: result.score,
    correct_answers: result.correctAnswers,
    total_questions: result.totalQuestions,
    time_taken_seconds: result.timeTakenSeconds,
    proficiency: result.proficiency,
  });
  fail('save your result', error);
};

export const fetchFeedback = async (userId: string): Promise<Map<string, boolean>> => {
  const { data, error } = await supabase.from('recommendation_feedback').select('resource_id, helpful').eq('user_id', userId);
  fail('load your feedback', error);
  return new Map((data ?? []).map(r => [r.resource_id, r.helpful]));
};

export const saveFeedback = async (userId: string, resourceId: string, helpful: boolean) => {
  const { error } = await supabase
    .from('recommendation_feedback')
    .upsert({ user_id: userId, resource_id: resourceId, helpful }, { onConflict: 'user_id,resource_id' });
  fail('save your feedback', error);
};

// Latest result per skill (results arrive newest first).
export const latestResultBySkill = (results: AssessmentResult[]): Map<string, AssessmentResult> => {
  const latest = new Map<string, AssessmentResult>();
  for (const result of results) if (!latest.has(result.skill)) latest.set(result.skill, result);
  return latest;
};
