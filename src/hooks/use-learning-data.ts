import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLiveRefresh } from '@/hooks/use-realtime';
import {
  fetchActivity,
  fetchAssessmentResults,
  fetchFeedback,
  fetchLearningItems,
  fetchResources,
  type AssessmentResult,
  type LearningActivity,
  type LearningItem,
  type LearningResource,
} from '@/services/learning';

export interface LearningData {
  resources: LearningResource[];
  items: LearningItem[];
  activity: LearningActivity[];
  results: AssessmentResult[];
  feedback: Map<string, boolean>;
}

const EMPTY: LearningData = { resources: [], items: [], activity: [], results: [], feedback: new Map() };

// Everything the learning widgets need about the signed-in user, from Supabase.
export const useLearningData = () => {
  const { user, isInitializing } = useAuth();
  const userId = user?.id;
  const [data, setData] = useState<LearningData>(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (isInitializing) return;
    if (!userId) {
      setData(EMPTY);
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    setError(null);
    Promise.all([
      fetchResources(),
      fetchLearningItems(userId),
      fetchActivity(userId),
      fetchAssessmentResults(userId),
      fetchFeedback(userId),
    ])
      .then(([resources, items, activity, results, feedback]) => {
        if (!cancelled) setData({ resources, items, activity, results, feedback });
      })
      .catch(err => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load your learning data.');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, reloadToken, isInitializing]);

  const reload = useCallback(() => setReloadToken(token => token + 1), []);

  // Changes made in another tab or on another device show up here too.
  useLiveRefresh(
    userId ? `learning:${userId}` : null,
    userId
      ? [
          { table: 'user_learning_items', filter: `user_id=eq.${userId}` },
          { table: 'learning_activity', filter: `user_id=eq.${userId}` },
          { table: 'skill_assessment_results', filter: `user_id=eq.${userId}` },
        ]
      : [],
    reload,
  );

  return { ...data, userId, isLoading, error, reload, setData };
};
