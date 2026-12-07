import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertCircle, BookOpen, CheckCircle, Clock, ExternalLink, PlayCircle, RotateCcw, Timer, Trash2 } from 'lucide-react';
import { useLearningData } from '@/hooks/use-learning-data';
import { skillLabel } from '@/lib/skills';
import {
  logActivity,
  removeLearningItem,
  updateLearningItem,
  type ItemStatus,
  type LearningItem,
  type LearningResource,
} from '@/services/learning';

interface Entry {
  item: LearningItem;
  resource: LearningResource;
  minutes: number;
}

const SECTIONS: { status: ItemStatus; title: string }[] = [
  { status: 'in_progress', title: 'In Progress' },
  { status: 'planned', title: 'Up Next' },
  { status: 'completed', title: 'Completed' },
];

const hours = (minutes: number) => `${Math.round((minutes / 60) * 10) / 10}h`;

export const LearningPath = () => {
  const { resources, items, activity, isLoading, error, userId, reload } = useLearningData();
  const [logging, setLogging] = useState<Entry | null>(null);
  const [minutes, setMinutes] = useState('30');
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const entries = useMemo(() => {
    const byId = new Map(resources.map(r => [r.id, r]));
    const minutesByResource = new Map<string, number>();
    for (const a of activity) {
      if (a.resourceId) minutesByResource.set(a.resourceId, (minutesByResource.get(a.resourceId) ?? 0) + a.minutes);
    }
    return items
      .filter(item => byId.has(item.resourceId))
      .map(item => ({ item, resource: byId.get(item.resourceId)!, minutes: minutesByResource.get(item.resourceId) ?? 0 }))
      .sort((a, b) => b.item.updatedAt.localeCompare(a.item.updatedAt));
  }, [resources, items, activity]);

  const totalHours = entries.reduce((sum, e) => sum + e.resource.hours, 0);
  const doneHours = entries.reduce((sum, e) => sum + e.resource.hours * (e.item.progress / 100), 0);
  const overall = totalHours ? Math.round((doneHours / totalHours) * 100) : 0;
  const completed = entries.filter(e => e.item.status === 'completed').length;
  const loggedMinutes = entries.reduce((sum, e) => sum + e.minutes, 0);

  const run = async (key: string, action: () => Promise<void>, success: string) => {
    if (!userId) return;
    setBusy(key);
    try {
      await action();
      toast.success(success);
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  const setStatus = (entry: Entry, status: ItemStatus) =>
    run(entry.resource.id, () => updateLearningItem(userId!, entry.resource.id, {
      status,
      ...(status === 'planned' ? { progress: 0 } : {}),
      ...(status === 'in_progress' && entry.item.status === 'completed' ? { progress: 90 } : {}),
    }), status === 'completed' ? `Completed "${entry.resource.title}". Well done!` : `Updated "${entry.resource.title}".`);

  const remove = (entry: Entry) =>
    run(entry.resource.id, () => removeLearningItem(userId!, entry.resource.id), `Removed "${entry.resource.title}".`);

  const openLog = (entry: Entry) => {
    setLogging(entry);
    setMinutes('30');
    setProgress(String(entry.item.progress));
  };

  const saveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logging || !userId) return;
    const mins = Number(minutes);
    const pct = progress.trim() === '' ? logging.item.progress : Number(progress);
    if (!Number.isFinite(mins) || mins < 1 || mins > 1440) {
      toast.error('Enter between 1 and 1440 minutes.');
      return;
    }
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      toast.error('Progress must be between 0 and 100.');
      return;
    }
    const entry = logging;
    await run(entry.resource.id, async () => {
      await logActivity(userId, { minutes: mins, resourceId: entry.resource.id, skill: entry.resource.skills[0] });
      await updateLearningItem(userId, entry.resource.id, {
        progress: Math.round(pct),
        status: pct >= 100 ? 'completed' : entry.item.status === 'completed' ? 'completed' : 'in_progress',
      });
    }, `Logged ${mins} minutes on "${entry.resource.title}".`);
    setLogging(null);
  };

  if (isLoading) {
    return (
      <Card className="glass-card" aria-busy="true">
        <CardContent className="p-6">
          <div className="animate-pulse">
            <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
            <div className="h-8 bg-muted rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="glass-card">
        <CardContent className="p-8 text-center space-y-3">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
          <p className="text-muted-foreground">{error}</p>
          <Button onClick={reload}>Try Again</Button>
        </CardContent>
      </Card>
    );
  }

  if (entries.length === 0) {
    return (
      <Card className="glass-card">
        <CardContent className="p-10 text-center space-y-4">
          <BookOpen className="w-12 h-12 text-muted-foreground mx-auto" />
          <h3 className="text-lg font-semibold">Your learning path is empty</h3>
          <p className="text-muted-foreground">Start a recommended course, project or learning path and it will appear here.</p>
          <Button asChild><Link to="/dashboard?tab=ai">Browse recommendations</Link></Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <BookOpen className="w-5 h-5 text-primary" />
            <span>My Learning Path</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div><div className="text-2xl font-bold">{entries.length}</div><div className="text-sm text-muted-foreground">Items</div></div>
            <div><div className="text-2xl font-bold">{completed}</div><div className="text-sm text-muted-foreground">Completed</div></div>
            <div><div className="text-2xl font-bold">{hours(loggedMinutes)}</div><div className="text-sm text-muted-foreground">Time logged</div></div>
            <div><div className="text-2xl font-bold">{overall}%</div><div className="text-sm text-muted-foreground">Overall progress</div></div>
          </div>
          <Progress value={overall} className="h-2" aria-label="Overall progress" />
          <p className="text-xs text-muted-foreground">Overall progress is weighted by each item's estimated hours.</p>
        </CardContent>
      </Card>

      {SECTIONS.map(section => {
        const list = entries.filter(e => e.item.status === section.status);
        if (list.length === 0) return null;
        return (
          <section key={section.status} className="space-y-3" aria-label={section.title}>
            <h3 className="text-lg font-semibold">{section.title} <span className="text-muted-foreground">({list.length})</span></h3>
            {list.map(entry => {
              const { item, resource } = entry;
              const isBusy = busy === resource.id;
              return (
                <motion.div key={resource.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                  <Card className="glass-card" data-testid="learning-item">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                        <div className="min-w-0">
                          <h4 className="font-semibold flex items-center gap-2">
                            {item.status === 'completed' && <CheckCircle className="w-4 h-4 text-secondary shrink-0" />}
                            {resource.title}
                          </h4>
                          <p className="text-sm text-muted-foreground">{resource.provider} · <span className="capitalize">{resource.type}</span> · <span className="capitalize">{resource.level}</span></p>
                          <div className="flex flex-wrap gap-1 mt-2">
                            {resource.skills.map(skill => <Badge key={skill} variant="secondary" className="text-xs">{skillLabel(skill)}</Badge>)}
                          </div>
                        </div>
                        <div className="text-sm text-muted-foreground md:text-right shrink-0 space-y-1">
                          <div className="flex items-center gap-1 md:justify-end"><Clock className="w-3 h-3" />About {resource.hours}h</div>
                          <div className="flex items-center gap-1 md:justify-end"><Timer className="w-3 h-3" />{hours(entry.minutes)} logged</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Progress value={item.progress} className="h-2 flex-1" aria-label={`${resource.title} progress`} />
                        <span className="text-sm font-semibold w-10 text-right">{item.progress}%</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline">
                          <a href={resource.url} target="_blank" rel="noopener noreferrer">Open <ExternalLink className="w-3 h-3 ml-1" /></a>
                        </Button>
                        {item.status === 'planned' && (
                          <Button size="sm" onClick={() => setStatus(entry, 'in_progress')} disabled={isBusy}>
                            <PlayCircle className="w-4 h-4 mr-1" />Start
                          </Button>
                        )}
                        {item.status !== 'planned' && (
                          <Button size="sm" variant="outline" onClick={() => openLog(entry)} disabled={isBusy}>
                            <Timer className="w-4 h-4 mr-1" />Log time
                          </Button>
                        )}
                        {item.status === 'in_progress' && (
                          <Button size="sm" onClick={() => setStatus(entry, 'completed')} disabled={isBusy}>
                            <CheckCircle className="w-4 h-4 mr-1" />Mark complete
                          </Button>
                        )}
                        {item.status === 'completed' && (
                          <Button size="sm" variant="outline" onClick={() => setStatus(entry, 'in_progress')} disabled={isBusy}>
                            <RotateCcw className="w-4 h-4 mr-1" />Reopen
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => remove(entry)} disabled={isBusy} aria-label={`Remove ${resource.title}`}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </section>
        );
      })}

      <Dialog open={!!logging} onOpenChange={open => !open && setLogging(null)}>
        <DialogContent>
          <form onSubmit={saveLog}>
            <DialogHeader>
              <DialogTitle>Log learning time</DialogTitle>
              <DialogDescription>{logging?.resource.title}</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="log-minutes">Minutes spent</Label>
                <Input id="log-minutes" type="number" min={1} max={1440} value={minutes} onChange={e => setMinutes(e.target.value)} autoFocus />
              </div>
              <div className="space-y-2">
                <Label htmlFor="log-progress">Progress (%)</Label>
                <Input id="log-progress" type="number" min={0} max={100} value={progress} onChange={e => setProgress(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLogging(null)}>Cancel</Button>
              <Button type="submit" disabled={busy !== null}>Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
