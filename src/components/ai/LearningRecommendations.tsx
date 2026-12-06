import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { AlertCircle, BookOpen, Brain, Code, ExternalLink, PlayCircle, Star, ThumbsDown, ThumbsUp, TrendingUp } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLearningData } from '@/hooks/use-learning-data';
import { useMarketData } from '@/hooks/use-market-data';
import { normalizeSkills, skillLabel } from '@/lib/skills';
import { addLearningItems, saveFeedback, type ResourceType } from '@/services/learning';
import { formatSalary } from '@/services/marketData';
import { recommend, suggestLearningPaths, type LearningPathSuggestion, type Recommendation } from '@/services/recommendations';

type Filter = 'all' | ResourceType;
const FILTERS: Filter[] = ['all', 'course', 'project', 'resource'];

const typeIcon = (type: string) => {
  if (type === 'course') return <BookOpen className="w-4 h-4" />;
  if (type === 'project') return <Code className="w-4 h-4" />;
  if (type === 'resource') return <Star className="w-4 h-4" />;
  return <Brain className="w-4 h-4" />;
};

const levelClass: Record<string, string> = {
  beginner: 'bg-green-500/15 text-green-400 border-green-500/30',
  intermediate: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  advanced: 'bg-red-500/15 text-red-400 border-red-500/30',
};

export const LearningRecommendations = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { resources, items, results, feedback, isLoading, error, userId, reload, setData } = useLearningData();
  const { snapshot, country, error: marketError } = useMarketData();
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState<string | null>(null);

  const userSkills = useMemo(() => normalizeSkills(user?.interests ?? []), [user?.interests]);
  const input = useMemo(() => ({
    resources,
    userSkills,
    results,
    items,
    feedback,
    market: snapshot?.skills ?? null,
    country,
    currency: snapshot?.currency ?? 'USD',
  }), [resources, userSkills, results, items, feedback, snapshot, country]);

  const recommendations = useMemo(() => recommend(input, 12), [input]);
  const paths = useMemo(() => suggestLearningPaths(input), [input]);
  const filtered = recommendations.filter(rec => filter === 'all' || rec.resource.type === filter);
  const itemStatus = new Map(items.map(item => [item.resourceId, item.status]));
  const currency = snapshot?.currency ?? 'USD';

  const start = async (rec: Recommendation) => {
    if (!userId) return;
    if (rec.status) {
      navigate('/dashboard?tab=learning');
      return;
    }
    // Open the resource straight away: browsers block pop-ups opened after an await.
    window.open(rec.resource.url, '_blank', 'noopener,noreferrer');
    setBusy(rec.resource.id);
    try {
      await addLearningItems(userId, [{ resourceId: rec.resource.id, status: 'in_progress' }]);
      toast.success(`"${rec.resource.title}" added to your learning path.`);
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add it to your learning path.');
    } finally {
      setBusy(null);
    }
  };

  const startPath = async (path: LearningPathSuggestion) => {
    if (!userId) return;
    setBusy(path.id);
    try {
      const firstOpen = path.steps.findIndex(step => itemStatus.get(step.id) !== 'completed');
      await addLearningItems(userId, path.steps.map((step, index) => ({
        resourceId: step.id,
        status: index === firstOpen ? 'in_progress' : 'planned',
      })));
      toast.success(`"${path.title}" added to your learning path.`);
      navigate('/dashboard?tab=learning');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add the path.');
    } finally {
      setBusy(null);
    }
  };

  const giveFeedback = async (resourceId: string, helpful: boolean) => {
    if (!userId) return;
    const previous = feedback.get(resourceId);
    // Show it straight away; the list re-ranks on the next visit.
    setData(prev => ({ ...prev, feedback: new Map(prev.feedback).set(resourceId, helpful) }));
    try {
      await saveFeedback(userId, resourceId, helpful);
      if (!helpful) toast.success("Thanks. We won't recommend that again.");
    } catch (err) {
      setData(prev => {
        const next = new Map(prev.feedback);
        if (previous === undefined) next.delete(resourceId);
        else next.set(resourceId, previous);
        return { ...prev, feedback: next };
      });
      toast.error(err instanceof Error ? err.message : 'Could not save your feedback.');
    }
  };

  if (error) {
    return (
      <div className="space-y-6 text-center py-12">
        <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
        <h3 className="text-lg font-semibold mb-2">Error Loading Recommendations</h3>
        <p className="text-muted-foreground">{error}</p>
        <Button onClick={reload} className="mt-4">Try Again</Button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
        {[...Array(6)].map((_, i) => (
          <Card key={i} className="glass-card">
            <CardContent className="p-6">
              <div className="animate-pulse">
                <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                <div className="h-8 bg-muted rounded w-1/2"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground flex items-center space-x-2">
          <Brain className="w-6 h-6 text-primary" />
          <span>Recommendations</span>
        </h2>
        <p className="text-muted-foreground">
          Picked for {userSkills.length ? `your skills (${userSkills.map(skillLabel).join(', ')})` : 'in-demand skills'}, your
          assessment results and live job-market demand.
        </p>
        {userSkills.length === 0 && (
          <p className="text-sm text-muted-foreground mt-1">
            <Link to="/dashboard" className="text-primary hover:underline">Add the skills you have</Link> to get recommendations for you.
          </p>
        )}
        {marketError && (
          <p className="text-sm text-muted-foreground mt-1">Live market data is unavailable, so job demand isn't used right now.</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type">
        {FILTERS.map(type => (
          <Button key={type} variant={filter === type ? 'default' : 'outline'} size="sm" onClick={() => setFilter(type)} className="capitalize">
            {typeIcon(type)}
            <span className="ml-2">{type}</span>
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card className="glass-card">
          <CardContent className="p-8 text-center text-muted-foreground">
            {recommendations.length === 0
              ? 'No recommendations yet. Add skills to your profile or take an assessment.'
              : `No ${filter} recommendations right now.`}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(rec => {
            const { resource } = rec;
            const current = feedback.get(resource.id) ?? null;
            return (
              <motion.div key={resource.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
                <Card className="glass-card h-full flex flex-col" data-testid="recommendation-card">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        {typeIcon(resource.type)}
                        <Badge variant="outline" className={`capitalize ${levelClass[resource.level]}`}>{resource.level}</Badge>
                        {!resource.isFree && <Badge variant="outline">Paid</Badge>}
                      </div>
                      <div className="flex items-center space-x-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label="Helpful"
                          aria-pressed={current === true}
                          onClick={() => giveFeedback(resource.id, true)}
                        >
                          <ThumbsUp className={`w-4 h-4 ${current === true ? 'text-green-500' : 'text-muted-foreground'}`} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label="Not helpful"
                          aria-pressed={current === false}
                          onClick={() => giveFeedback(resource.id, false)}
                        >
                          <ThumbsDown className={`w-4 h-4 ${current === false ? 'text-red-500' : 'text-muted-foreground'}`} />
                        </Button>
                      </div>
                    </div>
                    <CardTitle className="text-lg">{resource.title}</CardTitle>
                    <p className="text-xs text-muted-foreground">{resource.provider}</p>
                    <p className="text-sm text-muted-foreground">{resource.description}</p>
                  </CardHeader>
                  <CardContent className="space-y-4 mt-auto">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Match</span>
                      <span className="font-semibold">{Math.round(rec.confidence * 100)}%</span>
                    </div>
                    <Progress value={rec.confidence * 100} className="h-2" aria-label="Match" />
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Estimated time</span>
                        <span className="font-semibold">{resource.hours}h</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Avg. salary for {skillLabel(rec.focusSkill)}</span>
                        <span className="font-semibold">{formatSalary(rec.marketValue, currency)}</span>
                      </div>
                    </div>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {rec.reasons.map(reason => <li key={reason}>{reason}</li>)}
                    </ul>
                    <div className="flex flex-wrap gap-1">
                      {resource.skills.map(skill => (
                        <Badge key={skill} variant="secondary" className="text-xs">{skillLabel(skill)}</Badge>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Button className="flex-1" size="sm" variant={rec.status ? 'outline' : 'default'} onClick={() => start(rec)} disabled={busy === resource.id}>
                        <BookOpen className="w-4 h-4 mr-2" />
                        {rec.status ? 'Continue' : 'Start Learning'}
                      </Button>
                      <Button asChild size="sm" variant="ghost" aria-label={`Open ${resource.title}`}>
                        <a href={resource.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="w-4 h-4" /></a>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {paths.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-xl font-semibold flex items-center space-x-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            <span>Recommended Learning Paths</span>
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {paths.map(path => {
              const added = path.steps.every(step => itemStatus.has(step.id));
              const progress = path.steps.length ? Math.round((path.completedSteps / path.steps.length) * 100) : 0;
              return (
                <Card key={path.id} className="glass-card" data-testid="learning-path-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Brain className="w-5 h-5 text-primary" />
                      <span>{path.title}</span>
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">{path.description}</p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-semibold">{path.completedSteps} of {path.steps.length} done</span>
                    </div>
                    <Progress value={progress} className="h-2" aria-label="Path progress" />
                    <ol className="space-y-1 text-sm list-decimal list-inside">
                      {path.steps.map(step => (
                        <li key={step.id} className={itemStatus.get(step.id) === 'completed' ? 'line-through text-muted-foreground' : ''}>
                          {step.title} <span className="text-xs text-muted-foreground capitalize">· {step.level} · {step.hours}h</span>
                        </li>
                      ))}
                    </ol>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Total time</span>
                      <span className="font-semibold">{path.hours}h</span>
                    </div>
                    <Button className="w-full" size="sm" variant={added ? 'outline' : 'default'} disabled={busy === path.id}
                      onClick={() => (added ? navigate('/dashboard?tab=learning') : startPath(path))}>
                      <PlayCircle className="w-4 h-4 mr-2" />
                      {added ? 'Continue Path' : 'Start Path'}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
