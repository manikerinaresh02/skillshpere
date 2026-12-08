import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, Award, BarChart3, CheckCircle, Clock, PieChart, Table2, Target, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { useLearningData } from '@/hooks/use-learning-data';
import { normalizeSkills, skillLabel } from '@/lib/skills';
import { ASSESSMENTS } from '@/data/assessments';
import { summarize, TARGET_SCORE } from '@/services/analytics';
import { AXIS_STROKE, GRID_STROKE, SERIES_COLORS, tooltipStyle } from '@/components/dashboard/chartTheme';

const hours = (minutes: number) => `${Math.round((minutes / 60) * 10) / 10}h`;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const StatTile = ({ icon, value, label, delay }: { icon: React.ReactNode; value: string; label: string; delay: number }) => (
  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay }}>
    <Card className="glass-card h-full">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted-foreground">{label}</p>
          <span className="text-subtle shrink-0">{icon}</span>
        </div>
        <p className="mt-2 text-[28px] leading-none font-medium tabular-nums text-foreground">{value}</p>
      </CardContent>
    </Card>
  </motion.div>
);

export const LearningAnalytics = () => {
  const { user } = useAuth();
  const { activity, results, items, isLoading, error, reload } = useLearningData();
  const [range, setRange] = useState('30');
  const [showTables, setShowTables] = useState(false);
  const trackedSkills = useMemo(() => normalizeSkills(user?.interests ?? []), [user?.interests]);

  const summary = useMemo(
    () => summarize({ activity, results, items, trackedSkills }, Number(range)),
    [activity, results, items, trackedSkills, range],
  );

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6" aria-busy="true">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="glass-card">
            <CardContent className="p-6"><div className="animate-pulse h-12 bg-muted rounded" /></CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card className="glass-card">
        <CardContent className="p-8 text-center space-y-3">
          <AlertCircle className="h-6 w-6 text-subtle mx-auto" />
          <p className="text-muted-foreground">{error}</p>
          <Button onClick={reload}>Try again</Button>
        </CardContent>
      </Card>
    );
  }

  const hasAnything = activity.length > 0 || results.length > 0 || items.length > 0;
  const trendSkills = summary.scoreTrends.slice(0, SERIES_COLORS.length);
  const scoreRows = (() => {
    const rows = new Map<string, Record<string, string | number>>();
    for (const trend of trendSkills) {
      for (const point of trend.points) {
        const row = rows.get(point.date) ?? { date: point.date };
        row[skillLabel(trend.skill)] = point.score;
        rows.set(point.date, row);
      }
    }
    return [...rows.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  })();
  const maxSkillMinutes = Math.max(1, ...summary.timeBySkill.map(s => s.minutes));
  const rangeLabel = { '7': 'last 7 days', '30': 'last 30 days', '90': 'last 90 days', '365': 'last year' }[range];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-medium text-foreground flex items-center space-x-2">
            <BarChart3 className="h-[18px] w-[18px] text-subtle" />
            <span>Learning analytics</span>
          </h2>
          <p className="text-muted-foreground">Your learning time, assessments and progress over the {rangeLabel}.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setShowTables(t => !t)} aria-pressed={showTables}>
            <Table2 className="w-4 h-4 mr-2" />{showTables ? 'Show charts' : 'Show tables'}
          </Button>
          <Select value={range} onValueChange={setRange}>
            <SelectTrigger className="w-32" aria-label="Time range"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 days</SelectItem>
              <SelectItem value="30">30 days</SelectItem>
              <SelectItem value="90">90 days</SelectItem>
              <SelectItem value="365">1 year</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {!hasAnything && (
        <Card className="glass-card">
          <CardContent className="p-8 text-center space-y-3">
            <BarChart3 className="h-6 w-6 text-subtle mx-auto" />
            <h3 className="text-lg font-medium">No learning activity yet</h3>
            <p className="text-muted-foreground">
              Take a <Link to="/dashboard?tab=skills" className="text-primary hover:underline">skill assessment</Link> or start a
              {' '}<Link to="/dashboard?tab=ai" className="text-primary hover:underline">recommended resource</Link> and log your time. Your analytics will appear here.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatTile icon={<Clock className="h-4 w-4" />} value={hours(summary.totalMinutes)} label="Time learning" delay={0} />
        <StatTile icon={<TrendingUp className="h-4 w-4" />} value={`${summary.streak} day${summary.streak === 1 ? '' : 's'}`} label="Current streak" delay={0.05} />
        <StatTile icon={<CheckCircle className="h-4 w-4" />} value={String(summary.completedItems)} label="Items completed" delay={0.1} />
        <StatTile
          icon={<Award className="h-4 w-4" />}
          value={summary.averageScore === null ? '—' : `${summary.averageScore}%`}
          label={`Average score (${summary.assessmentsTaken} assessment${summary.assessmentsTaken === 1 ? '' : 's'})`}
          delay={0.15}
        />
      </div>

      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Clock className="h-[18px] w-[18px] text-subtle" />
            <span>Minutes learned per {summary.bucket === 'day' ? 'day' : 'week'}</span>
          </CardTitle>
          <p className="text-sm text-muted-foreground">{summary.activeDays} active day{summary.activeDays === 1 ? '' : 's'} in this period.</p>
        </CardHeader>
        <CardContent>
          {showTables ? (
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-muted-foreground border-b border-border"><th className="py-2">{summary.bucket === 'day' ? 'Day' : 'Week of'}</th><th className="py-2">Minutes</th></tr></thead>
                <tbody>
                  {summary.timeline.filter(t => t.minutes > 0).map(t => (
                    <tr key={t.start} className="border-b border-border"><td className="py-1">{t.label}</td><td className="py-1">{t.minutes}</td></tr>
                  ))}
                </tbody>
              </table>
              {summary.totalMinutes === 0 && <p className="text-muted-foreground py-4">No time logged in this period.</p>}
            </div>
          ) : summary.totalMinutes === 0 ? (
            <p className="text-sm text-muted-foreground">No time logged in this period. Log time on a course in your <Link to="/dashboard?tab=learning" className="text-primary hover:underline">learning path</Link> and it will show here.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.timeline}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="label" stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} minTickGap={16} />
                  <YAxis stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} allowDecimals={false} width={40} />
                  <Tooltip {...tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.05)' }} formatter={(value: number) => [`${value} min`, 'Time learning']} />
                  <Bar dataKey="minutes" name="Minutes" fill={SERIES_COLORS[0]} radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <TrendingUp className="h-[18px] w-[18px] text-subtle" />
              <span>Assessment scores</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {summary.scoreTrends.length === 0 ? (
              <p className="text-muted-foreground">
                No assessments in this period. <Link to="/dashboard?tab=skills" className="text-primary hover:underline">Take one</Link> to track your progress.
              </p>
            ) : (
              <>
                {!showTables && scoreRows.length > 1 && (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={scoreRows}>
                        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                        <XAxis dataKey="date" stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} tickFormatter={shortDate} minTickGap={16} />
                        <YAxis stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} domain={[0, 100]} width={40} tickFormatter={v => `${v}%`} />
                        <Tooltip {...tooltipStyle} labelFormatter={shortDate} formatter={(value: number) => `${value}%`} />
                        <Legend />
                        {trendSkills.map((trend, i) => (
                          <Line key={trend.skill} type="monotone" dataKey={skillLabel(trend.skill)} stroke={SERIES_COLORS[i]} strokeWidth={2} dot={{ r: 4 }} connectNulls />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <ul className="space-y-2">
                  {summary.scoreTrends.map(trend => (
                    <li key={trend.skill} className="flex items-center justify-between p-3 rounded-lg border border-border text-sm">
                      <span className="font-medium">{skillLabel(trend.skill)}</span>
                      <span className="text-right">
                        <span className="font-semibold">{trend.latest}%</span>
                        {trend.attempts > 1 && (
                          <span className={`ml-2 ${trend.change > 0 ? 'text-secondary' : trend.change < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                            {trend.change > 0 ? '+' : ''}{trend.change} pts
                          </span>
                        )}
                        <span className="block text-xs text-muted-foreground">{trend.attempts} attempt{trend.attempts === 1 ? '' : 's'}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <PieChart className="h-[18px] w-[18px] text-subtle" />
              <span>Time by skill</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {summary.timeBySkill.length === 0 ? (
              <p className="text-muted-foreground">No time logged in this period.</p>
            ) : summary.timeBySkill.slice(0, 8).map(entry => (
              <div key={entry.skill} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{skillLabel(entry.skill)}</span>
                  <span>{hours(entry.minutes)} <span className="text-muted-foreground">({Math.round((entry.minutes / summary.totalMinutes) * 100)}%)</span></span>
                </div>
                <Progress value={(entry.minutes / maxSkillMinutes) * 100} className="h-2" aria-label={`${skillLabel(entry.skill)} time`} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Target className="h-[18px] w-[18px] text-subtle" />
            <span>Skill gaps</span>
          </CardTitle>
          <p className="text-sm text-muted-foreground">Your tracked skills below the {TARGET_SCORE}% target, by latest assessment score.</p>
        </CardHeader>
        <CardContent>
          {trackedSkills.length === 0 ? (
            <p className="text-muted-foreground"><Link to="/dashboard" className="text-primary hover:underline">Add the skills you track</Link> to see gaps.</p>
          ) : summary.skillGaps.length === 0 ? (
            <p className="text-muted-foreground">Every tracked skill is at or above {TARGET_SCORE}%</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {summary.skillGaps.map(gap => {
                const hasAssessment = ASSESSMENTS.some(a => a.skill === gap.skill);
                return (
                  <div key={gap.skill} className="p-4 rounded-lg border border-border space-y-2" data-testid="skill-gap">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{skillLabel(gap.skill)}</span>
                      <Badge variant="outline" className={gap.priority === 'high' ? 'text-foreground border-foreground/30' : ''}>
                        {gap.priority} priority
                      </Badge>
                    </div>
                    {gap.score === null ? (
                      <p className="text-sm text-muted-foreground">
                        {hasAssessment
                          ? <>Not assessed yet. <Link to="/dashboard?tab=skills" className="text-primary hover:underline">Take the assessment</Link>.</>
                          : 'No assessment for this skill yet.'}
                      </p>
                    ) : (
                      <>
                        <div className="flex items-center justify-between text-sm"><span>Latest score</span><span>{gap.score}%</span></div>
                        <Progress value={gap.score} className="h-2" aria-label={`${skillLabel(gap.skill)} score`} />
                        <div className="flex items-center justify-between text-sm"><span>To target</span><span className="font-semibold">{gap.gap} pts</span></div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
