import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { AlertCircle, Award, BookOpen, CheckCircle, RefreshCw, Star, Target, TrendingUp, Trophy, Users, Zap } from 'lucide-react';
import { useLearningData } from '@/hooks/use-learning-data';
import { useLiveRefresh } from '@/hooks/use-realtime';
import { fetchCollaborationCounts } from '@/services/collaboration';
import {
  buildStats, evaluateAchievements, fetchUnlocked, levelFor, saveUnlocked,
  type AchievementCategory, type CollaborationCounts, type Rarity,
} from '@/services/achievements';

const RARITY_STYLES: Record<Rarity, string> = {
  legendary: 'text-purple-300 bg-purple-500/15 border-purple-500/30',
  epic: 'text-blue-300 bg-blue-500/15 border-blue-500/30',
  rare: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
  common: 'text-muted-foreground bg-muted border-border',
};

const CATEGORIES: { value: 'all' | AchievementCategory; label: string; icon: JSX.Element }[] = [
  { value: 'all', label: 'All', icon: <Trophy className="w-4 h-4" /> },
  { value: 'learning', label: 'Learning', icon: <BookOpen className="w-4 h-4" /> },
  { value: 'skill', label: 'Skill', icon: <Target className="w-4 h-4" /> },
  { value: 'streak', label: 'Streak', icon: <Zap className="w-4 h-4" /> },
  { value: 'social', label: 'Social', icon: <Users className="w-4 h-4" /> },
  { value: 'milestone', label: 'Milestone', icon: <Award className="w-4 h-4" /> },
];

const categoryIcon = (category: AchievementCategory) => CATEGORIES.find(c => c.value === category)?.icon ?? <Trophy className="w-4 h-4" />;

export const Achievements = () => {
  const learning = useLearningData();
  const { userId } = learning;
  const [counts, setCounts] = useState<CollaborationCounts | null>(null);
  const [unlocked, setUnlocked] = useState<Map<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<'all' | AchievementCategory>('all');
  const saving = useRef(false);

  const loadExtra = useCallback(async () => {
    if (!userId) return;
    try {
      const [c, u] = await Promise.all([fetchCollaborationCounts(userId), fetchUnlocked(userId)]);
      setCounts(c);
      setUnlocked(u);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your achievements.');
    }
  }, [userId]);

  useEffect(() => {
    loadExtra();
  }, [loadExtra]);

  useLiveRefresh(
    userId ? `achievements:${userId}` : null,
    userId
      ? [
          { table: 'study_group_members', filter: `user_id=eq.${userId}` },
          { table: 'live_session_participants', filter: `user_id=eq.${userId}` },
          { table: 'study_group_messages', event: 'INSERT', filter: `user_id=eq.${userId}` },
          { table: 'user_achievements', filter: `user_id=eq.${userId}` },
        ]
      : [],
    loadExtra,
  );

  const isLoading = learning.isLoading || (!!userId && (!counts || !unlocked) && !error);

  const { items, activity, results } = learning;
  const stats = useMemo(() => (counts ? buildStats({ items, activity, results }, counts) : null), [items, activity, results, counts]);
  const achievements = useMemo(() => (stats && unlocked ? evaluateAchievements(stats, unlocked) : []), [stats, unlocked]);

  // Save achievements reached for the first time, and celebrate them.
  useEffect(() => {
    if (!userId || !unlocked || saving.current) return;
    const fresh = achievements.filter(a => a.reached && !unlocked.has(a.id));
    if (fresh.length === 0) return;
    saving.current = true;
    const stamp = new Date().toISOString();
    saveUnlocked(userId, fresh.map(a => a.id))
      .then(() => {
        setUnlocked(prev => {
          const next = new Map(prev);
          fresh.forEach(a => next.set(a.id, stamp));
          return next;
        });
        if (fresh.length === 1) toast.success(`Achievement unlocked: ${fresh[0].icon} ${fresh[0].title}`);
        else toast.success(`You unlocked ${fresh.length} achievements!`);
      })
      .catch(err => console.error(err))
      .finally(() => {
        saving.current = false;
      });
  }, [achievements, unlocked, userId]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
        {[0, 1, 2].map(i => (
          <Card key={i} className="glass-card">
            <CardContent className="p-6">
              <div className="animate-pulse space-y-2">
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-8 bg-muted rounded w-1/2" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!userId) return <p className="text-muted-foreground">Sign in to track achievements.</p>;

  const loadProblem = error ?? learning.error;
  if (loadProblem && achievements.length === 0) {
    return (
      <div role="alert" className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-2">
        <AlertCircle className="w-5 h-5 text-destructive" />
        <p className="text-sm text-destructive flex-1">{loadProblem}</p>
        <Button variant="outline" size="sm" onClick={() => { learning.reload(); loadExtra(); }}>
          <RefreshCw className="w-4 h-4 mr-1" /> Try again
        </Button>
      </div>
    );
  }

  const reached = achievements.filter(a => a.reached);
  const inProgress = achievements.filter(a => !a.reached && a.current > 0);
  const points = reached.reduce((sum, a) => sum + a.points, 0);
  const { level, pointsIntoLevel, pointsPerLevel } = levelFor(points);
  const filtered = achievements.filter(a => category === 'all' || a.category === category);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Trophy className="w-6 h-6 text-primary" />
          <span>Achievements</span>
        </h2>
        <p className="text-muted-foreground">Earned from your learning, assessments, groups and live sessions</p>
      </div>

      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Star className="w-5 h-5" /><span>Your Progress</span></CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold">{level}</div>
              <div className="text-sm text-muted-foreground">Level</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{points.toLocaleString()}</div>
              <div className="text-sm text-muted-foreground">Total Points</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{reached.length}/{achievements.length}</div>
              <div className="text-sm text-muted-foreground">Achievements</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{stats?.currentStreak ?? 0}</div>
              <div className="text-sm text-muted-foreground">Day Streak</div>
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-center justify-between text-sm mb-2">
              <span>Points to level {level + 1}</span>
              <span>{pointsIntoLevel}/{pointsPerLevel}</span>
            </div>
            <Progress value={(pointsIntoLevel / pointsPerLevel) * 100} className="h-2" aria-label={`Level ${level} progress`} />
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-2 overflow-x-auto scrollbar-hide" role="group" aria-label="Filter achievements">
        {CATEGORIES.map(tab => (
          <Button
            key={tab.value}
            size="sm"
            variant={category === tab.value ? 'default' : 'outline'}
            aria-pressed={category === tab.value}
            onClick={() => setCategory(tab.value)}
            className="gap-2"
          >
            {tab.icon}
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="glass-card">
          <CardContent className="p-6 text-center">
            <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
            <div className="text-2xl font-bold">{reached.length}</div>
            <div className="text-sm text-muted-foreground">Unlocked</div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-6 text-center">
            <Target className="w-8 h-8 text-blue-400 mx-auto mb-2" />
            <div className="text-2xl font-bold">{inProgress.length}</div>
            <div className="text-sm text-muted-foreground">In Progress</div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-6 text-center">
            <TrendingUp className="w-8 h-8 text-purple-400 mx-auto mb-2" />
            <div className="text-2xl font-bold">{achievements.length ? Math.round((reached.length / achievements.length) * 100) : 0}%</div>
            <div className="text-sm text-muted-foreground">Completion</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map(achievement => (
          <Card
            key={achievement.id}
            data-testid="achievement-card"
            className={`glass-card ${achievement.reached ? 'ring-2 ring-emerald-500/30' : ''}`}
          >
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <span className={`text-2xl ${achievement.reached ? '' : 'grayscale opacity-60'}`} aria-hidden="true">{achievement.icon}</span>
                  <Badge variant="outline" className="text-xs gap-1">{categoryIcon(achievement.category)}{achievement.category}</Badge>
                </div>
                <Badge variant="outline" className={`text-xs capitalize ${RARITY_STYLES[achievement.rarity]}`}>{achievement.rarity}</Badge>
              </div>
              <CardTitle className="text-lg">{achievement.title}</CardTitle>
              <p className="text-sm text-muted-foreground">{achievement.description}</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-medium">{achievement.current}/{achievement.target} {achievement.unit}</span>
              </div>
              <Progress
                value={(achievement.reached ? 1 : achievement.current / achievement.target) * 100}
                className="h-2"
                aria-label={`${achievement.title} progress`}
              />
              {achievement.reached && (
                <div className="flex items-center gap-2 text-sm text-emerald-400">
                  <CheckCircle className="w-4 h-4" />
                  <span>
                    {achievement.unlockedAt ? `Unlocked ${new Date(achievement.unlockedAt).toLocaleDateString()}` : 'Unlocked'}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Points</span>
                <span className="font-bold text-primary">{achievement.points}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
