import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatedValue } from '@/components/motion/AnimatedValue';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Bell, Settings, Plus } from 'lucide-react';
import { User } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { parseList } from '@/components/profile/options';
import { useMarketData } from '@/hooks/use-market-data';
import { useLearningData } from '@/hooks/use-learning-data';
import { normalizeSkills } from '@/lib/skills';
import { formatCount, formatSalary } from '@/services/marketData';

const SUGGESTED_SKILLS = ['React', 'TypeScript', 'Python', 'AWS', 'Docker', 'Kubernetes', 'Node.js', 'GraphQL', 'SQL', 'Machine Learning'];

interface DashboardHeaderProps {
  user: User | null;
}

export const DashboardHeader = ({ user }: DashboardHeaderProps) => {
  const { updateProfile } = useAuth();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newSkills, setNewSkills] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const name = user?.name || 'there';
  const firstName = name.split(' ')[0];
  const skills = user?.interests ?? [];
  const subtitle = [user && user.role !== 'User' ? user.role : null, user?.company].filter(Boolean).join(' at ');

  const { snapshot, isLoading: marketLoading, error: marketError } = useMarketData();
  const { activity, isLoading: learningLoading } = useLearningData();
  const tracked = new Set(normalizeSkills(skills));
  const salaries = (snapshot?.skills ?? [])
    .filter(s => tracked.has(s.skill) && s.meanSalary !== null)
    .map(s => s.meanSalary as number);
  const avgSalary = salaries.length ? Math.round(salaries.reduce((a, b) => a + b, 0) / salaries.length) : null;
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const totalMinutes = activity.reduce((sum, a) => sum + a.minutes, 0);
  const weekMinutes = activity.filter(a => new Date(a.occurredAt).getTime() >= weekAgo).reduce((sum, a) => sum + a.minutes, 0);
  const hours = (minutes: number) => `${Math.round((minutes / 60) * 10) / 10}h`;
  const marketValue = (value: string) => (marketLoading ? '…' : marketError ? '—' : value);

  const stats = [
    { label: 'Skills tracked', value: String(skills.length), note: skills.length ? 'from your profile' : 'add one to start' },
    {
      label: 'Matching job ads',
      value: marketValue(formatCount(snapshot?.matchingJobCount, true)),
      note: marketError ? 'market data unavailable' : skills.length ? 'live ads mentioning your skills' : 'add skills to see matches',
    },
    {
      label: 'Average advertised salary',
      value: marketValue(formatSalary(avgSalary, snapshot?.currency ?? 'USD', true)),
      note: marketError ? 'market data unavailable' : avgSalary === null ? 'add skills to see salaries' : 'across your skills',
    },
    {
      label: 'Learning hours',
      value: learningLoading ? '…' : hours(totalMinutes),
      note: totalMinutes ? `${hours(weekMinutes)} this week` : 'log time in Learning Path',
    },
  ];

  const addSkills = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const toAdd = parseList(newSkills).filter(skill => !skills.some(s => s.toLowerCase() === skill.toLowerCase()));
    if (toAdd.length === 0) {
      toast.error(newSkills.trim() ? 'You are already tracking those skills.' : 'Enter at least one skill.');
      return;
    }
    setIsSaving(true);
    try {
      await updateProfile({ interests: [...skills, ...toAdd] });
      toast.success(toAdd.length === 1 ? `Now tracking ${toAdd[0]}.` : `Now tracking ${toAdd.length} new skills.`);
      setNewSkills('');
      setIsAddOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add skills.');
    } finally {
      setIsSaving(false);
    }
  };

  const removeSkill = async (skill: string) => {
    try {
      await updateProfile({ interests: skills.filter(s => s !== skill) });
      toast.success(`Stopped tracking ${skill}.`);
    } catch {
      toast.error('Could not remove that skill.');
    }
  };

  const initials = name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() || 'U';

  return (
    <div>
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar className="h-10 w-10 shrink-0">
              <AvatarImage src={user?.avatar} alt={name} />
              <AvatarFallback className="bg-raised text-sm text-muted-foreground">{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="text-xl text-foreground">Overview</h1>
              <p className="truncate text-sm text-muted-foreground">
                {[firstName !== 'there' ? name : null, subtitle].filter(Boolean).join(' · ') || (
                  <Link to="/profile" className="text-primary hover:underline">Complete your profile</Link>
                )}
              </p>
            </div>
          </div>

          {/* On phones the two links shrink to icons so the row never wraps. */}
          <div className="flex shrink-0 items-center gap-1">
            <Button asChild variant="ghost" size="sm" className="w-8 px-0 text-muted-foreground hover:text-foreground lg:w-auto lg:px-3">
              <Link to="/profile?tab=notifications" aria-label="Notifications" title="Notifications">
                <Bell className="h-4 w-4 lg:mr-2" strokeWidth={1.5} />
                <span className="hidden lg:inline">Notifications</span>
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="w-8 px-0 text-muted-foreground hover:text-foreground lg:w-auto lg:px-3">
              <Link to="/profile?tab=settings" aria-label="Settings" title="Settings">
                <Settings className="h-4 w-4 lg:mr-2" strokeWidth={1.5} />
                <span className="hidden lg:inline">Settings</span>
              </Link>
            </Button>
            <Button size="sm" className="btn-primary ml-1" onClick={() => setIsAddOpen(true)}>
              <Plus className="h-4 w-4 sm:mr-1.5" strokeWidth={1.5} />
              <span className="sr-only sm:not-sr-only">Add skill</span>
            </Button>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-2 sm:mt-6 sm:gap-3 md:grid-cols-4">
          {stats.map(stat => (
            <div key={stat.label} className="rounded-xl bg-raised p-3.5 sm:p-4">
              <dt className="mb-2 text-[13px] text-muted-foreground">{stat.label}</dt>
              <dd className="mb-1 text-[24px] leading-none tabular-nums text-foreground sm:text-[28px]">
                <AnimatedValue value={stat.value} />
              </dd>
              <dd className="meta">{stat.note}</dd>
            </div>
          ))}
        </dl>

        {skills.length > 0 && (
          <div className="mt-6 border-t border-border pt-5">
            <p className="mb-2 text-[13px] text-muted-foreground">Skills you track</p>
            <ul className="flex flex-wrap gap-1.5">
              {skills.map(skill => (
                <li key={skill} className="flex items-center gap-1 rounded-md border border-border py-0.5 pl-2 pr-1 text-[13px] text-foreground">
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    className="rounded px-1 text-subtle hover:text-destructive"
                    aria-label={`Stop tracking ${skill}`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent>
          <form onSubmit={addSkills}>
            <DialogHeader>
              <DialogTitle>Add skills to track</DialogTitle>
              <DialogDescription>
                Tracked skills are saved to your profile and used to personalise your dashboard.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-4">
              <Label htmlFor="newSkills">Skills</Label>
              <Input
                id="newSkills"
                autoFocus
                placeholder="e.g. React, Docker"
                value={newSkills}
                onChange={(e) => setNewSkills(e.target.value)}
                disabled={isSaving}
              />
              <p className="text-xs text-muted-foreground">Separate several skills with commas</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_SKILLS.filter(s => !skills.includes(s)).slice(0, 8).map(skill => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => setNewSkills(prev => (prev.trim() ? `${prev.replace(/,\s*$/, '')}, ${skill}` : skill))}
                    className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground hover:bg-raised"
                  >
                    + {skill}
                  </button>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)} disabled={isSaving}>Cancel</Button>
              <Button type="submit" className="btn-primary" disabled={isSaving}>{isSaving ? 'Saving…' : 'Add'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}; 