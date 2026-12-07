import { motion } from 'framer-motion';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatedValue } from '@/components/motion/AnimatedValue';
import { SkillGlobe } from '@/components/three-d/SkillGlobe';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
    { label: 'Skills Tracked', value: String(skills.length), note: skills.length ? 'from your profile' : 'add one above' },
    {
      label: 'Matching Jobs',
      value: marketValue(formatCount(snapshot?.matchingJobCount, true)),
      note: marketError ? 'market data unavailable' : skills.length ? 'live job ads with your skills' : 'add skills to see matches',
    },
    {
      label: 'Avg. Salary for Your Skills',
      value: marketValue(formatSalary(avgSalary, snapshot?.currency ?? 'USD', true)),
      note: marketError ? 'market data unavailable' : avgSalary === null ? 'add skills to see salaries' : 'advertised, from job ads',
    },
    {
      label: 'Learning Hours',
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-6">
        <div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-primary/15 blur-3xl" aria-hidden />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
          {/* User Info */}
          <div className="flex items-center space-x-4">
            <Avatar className="w-16 h-16 ring-2 ring-primary/40 ring-offset-2 ring-offset-card">
              <AvatarImage src={user?.avatar} alt={name} />
              <AvatarFallback className="bg-primary/10 text-primary font-bold text-xl">
                {name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() || 'U'}
              </AvatarFallback>
            </Avatar>

            <div>
              <h1 className="text-xl sm:text-2xl font-poppins font-bold text-foreground">
                Welcome back, <span className="text-gradient">{firstName}</span>
              </h1>
              <p className="text-muted-foreground">
                {subtitle || (
                  <Link to="/profile" className="text-primary hover:underline">Complete your profile</Link>
                )}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Button asChild variant="outline" size="sm" className="bg-card/50">
              <Link to="/profile?tab=notifications">
                <Bell className="w-4 h-4 mr-2" />
                Notifications
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="bg-card/50">
              <Link to="/profile?tab=settings">
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </Link>
            </Button>
            <Button className="btn-primary" onClick={() => setIsAddOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Skill
            </Button>
            <SkillGlobe size={64} showTags={false} className="ml-3 hidden xl:block" />
          </div>
        </div>

        {/* Quick Stats */}
        <div className="relative grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 + index * 0.06 }}
              data-tilt
              className="rounded-xl border border-border/60 bg-background/40 p-3 sm:p-4"
            >
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-1">
                {stat.label}
              </div>
              <div className="text-xl sm:text-2xl font-poppins font-bold text-foreground mb-1">
                <AnimatedValue value={stat.value} />
              </div>
              <div className="text-xs text-muted-foreground">
                {stat.note}
              </div>
            </motion.div>
          ))}
        </div>
        {skills.length > 0 && (
          <div className="relative mt-6 pt-6 border-t border-border/60">
            <p className="text-sm text-muted-foreground mb-2">Skills you're tracking</p>
            <div className="flex flex-wrap gap-2">
              {skills.map(skill => (
                <Badge key={skill} variant="outline" className="text-xs flex items-center gap-1">
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    className="ml-1 text-muted-foreground hover:text-destructive"
                    aria-label={`Stop tracking ${skill}`}
                  >
                    ×
                  </button>
                </Badge>
              ))}
            </div>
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
              <p className="text-xs text-muted-foreground">Separate several skills with commas.</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_SKILLS.filter(s => !skills.includes(s)).slice(0, 8).map(skill => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => setNewSkills(prev => (prev.trim() ? `${prev.replace(/,\s*$/, '')}, ${skill}` : skill))}
                    className="text-xs rounded-full border border-border px-3 py-1 hover:border-primary/40 hover:bg-primary/10"
                  >
                    + {skill}
                  </button>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)} disabled={isSaving}>Cancel</Button>
              <Button type="submit" className="btn-primary" disabled={isSaving}>{isSaving ? 'Saving...' : 'Add'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}; 