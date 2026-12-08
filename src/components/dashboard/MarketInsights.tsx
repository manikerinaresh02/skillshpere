import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertCircle, Building, Calendar, DollarSign, ExternalLink, MapPin, RefreshCw, Search, Settings, Table2, TrendingDown,
  TrendingUp, Users,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMarketData } from '@/hooks/use-market-data';
import { MARKET_COUNTRIES, normalizeSkills } from '@/lib/skills';
import { useAuth } from '@/contexts/AuthContext';
import { formatCount, formatSalary, type MarketSnapshot } from '@/services/marketData';
import { AXIS_STROKE, GRID_STROKE, MUTED_MARK, SEQUENTIAL_BLUE, SERIES_COLORS, tooltipStyle } from './chartTheme';

type ChartView = 'demand' | 'salaries' | 'salaryTrend' | 'jobTrend';

const CHART_VIEWS: { id: ChartView; label: string }[] = [
  { id: 'demand', label: 'Skill demand' },
  { id: 'salaries', label: 'Salary ranges' },
  { id: 'salaryTrend', label: 'Salary trends' },
  { id: 'jobTrend', label: 'Job trends' },
];

const relativeTime = (iso: string) => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
};

const ChangeLabel = ({ value, fallback }: { value: number | null; fallback: string }) => {
  if (value === null) return <span className="text-muted-foreground">{fallback}</span>;
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={`flex items-center ${up ? 'text-secondary' : 'text-destructive'}`}>
      <Icon className="w-4 h-4 mr-1" aria-hidden />
      {up ? '+' : ''}{value}% in 30 days
    </span>
  );
};

const StatCard = ({ label, value, icon, footer, delay }: {
  label: string; value: string; icon: React.ReactNode; footer: React.ReactNode; delay: number;
}) => (
  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: delay / 2 }}>
    <Card className="glass-card h-full">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted-foreground">{label}</p>
          <span className="shrink-0">{icon}</span>
        </div>
        <p className="mt-2 text-[28px] leading-none font-medium tabular-nums text-foreground truncate">{value}</p>
        <div className="mt-3 text-[13px]">{footer}</div>
      </CardContent>
    </Card>
  </motion.div>
);

// Rows keyed by x value with one column per series, as recharts expects.
const mergeSeries = <T,>(series: { label: string; points: T[] }[], x: (p: T) => string, y: (p: T) => number) => {
  const rows = new Map<string, Record<string, string | number>>();
  for (const s of series) {
    for (const point of s.points) {
      const key = x(point);
      const row = rows.get(key) ?? { x: key };
      row[s.label] = y(point);
      rows.set(key, row);
    }
  }
  return [...rows.values()].sort((a, b) => String(a.x).localeCompare(String(b.x)));
};

const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const dayLabel = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

const MarketCharts = ({ snapshot, userSkills }: { snapshot: MarketSnapshot; userSkills: string[] }) => {
  const [view, setView] = useState<ChartView>('demand');
  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const currency = snapshot.currency;
  const mine = useMemo(() => new Set(userSkills), [userSkills]);

  const demand = snapshot.skills
    .filter(s => s.label.toLowerCase().includes(search.trim().toLowerCase()))
    .filter(s => !onlyMine || mine.has(s.skill))
    .sort((a, b) => b.jobCount - a.jobCount);

  const salaries = snapshot.skills
    .filter(s => s.percentiles)
    .sort((a, b) => (b.percentiles!.p50 - a.percentiles!.p50))
    .slice(0, 10);

  const salaryTrendRows = mergeSeries(snapshot.salaryTrends, p => p.month, p => p.salary);

  // Job-count history: the user's skills first, otherwise the busiest skills.
  const historySkills = [...snapshot.skills]
    .sort((a, b) => Number(mine.has(b.skill)) - Number(mine.has(a.skill)) || b.jobCount - a.jobCount)
    .slice(0, SERIES_COLORS.length);
  const jobTrendRows = mergeSeries(historySkills.map(s => ({ label: s.label, points: s.history })), p => p.day, p => p.jobCount);
  const historyDays = jobTrendRows.length;

  const salaryTick = (value: number) => formatSalary(value, currency, true);

  const table = (() => {
    if (view === 'demand') {
      return { head: ['Skill', 'Open jobs', 'Average salary'], rows: demand.map(s => [s.label, formatCount(s.jobCount), formatSalary(s.meanSalary, currency)]) };
    }
    if (view === 'salaries') {
      return {
        head: ['Skill', '25th percentile', 'Median', '75th percentile'],
        rows: salaries.map(s => [s.label, formatSalary(s.percentiles!.p25, currency), formatSalary(s.percentiles!.p50, currency), formatSalary(s.percentiles!.p75, currency)]),
      };
    }
    const rows = view === 'salaryTrend' ? salaryTrendRows : jobTrendRows;
    const labels = view === 'salaryTrend' ? snapshot.salaryTrends.map(t => t.label) : historySkills.map(s => s.label);
    return {
      head: [view === 'salaryTrend' ? 'Month' : 'Day', ...labels],
      rows: rows.map(row => [
        view === 'salaryTrend' ? monthLabel(String(row.x)) : dayLabel(String(row.x)),
        ...labels.map(label => (row[label] === undefined ? '—'
          : view === 'salaryTrend' ? formatSalary(Number(row[label]), currency) : formatCount(Number(row[label])))),
      ]),
    };
  })();

  const empty = (message: string) => (
    <div className="h-full flex items-center justify-center text-center text-muted-foreground px-6">{message}</div>
  );

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <TrendingUp className="h-[18px] w-[18px] text-subtle" />
          <span>Market trends</span>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Live job ads in {MARKET_COUNTRIES[snapshot.country]?.name ?? snapshot.country.toUpperCase()}, salaries in {currency}.
        </p>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {CHART_VIEWS.map(option => (
            <Button key={option.id} size="sm" variant={view === option.id ? 'default' : 'outline'} onClick={() => setView(option.id)}>
              {option.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setShowTable(t => !t)} aria-pressed={showTable}>
            <Table2 className="w-4 h-4 mr-2" />
            {showTable ? 'Show chart' : 'Show table'}
          </Button>
        </div>

        {view === 'demand' && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search skills..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" aria-label="Search skills" />
            </div>
            <div className="flex items-center gap-2">
              <Switch id="only-my-skills" checked={onlyMine} onCheckedChange={setOnlyMine} disabled={mine.size === 0} />
              <Label htmlFor="only-my-skills">Only my skills</Label>
            </div>
          </div>
        )}

        {showTable ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b border-border">
                  {table.head.map(h => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {table.rows.map(row => (
                  <tr key={row[0]} className="border-b border-border">
                    {row.map((cell, i) => <td key={i} className="py-2 pr-4">{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            {table.rows.length === 0 && <p className="text-muted-foreground py-4">No data yet.</p>}
          </div>
        ) : (
          <div className="h-80">
            {view === 'demand' && (demand.length === 0 ? empty('No skills match your search.') : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={demand.slice(0, 15)} layout="vertical" margin={{ left: 16, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} horizontal={false} />
                  <XAxis type="number" stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} tickFormatter={v => formatCount(v, true)} />
                  <YAxis dataKey="label" type="category" stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} width={110} />
                  <Tooltip {...tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.05)' }} formatter={(value: number) => [formatCount(value), 'Open jobs']} />
                  <Bar dataKey="jobCount" name="Open jobs" radius={[0, 4, 4, 0]} barSize={14}>
                    {demand.slice(0, 15).map(s => <Cell key={s.skill} fill={mine.has(s.skill) ? SERIES_COLORS[0] : MUTED_MARK} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ))}
            {view === 'salaries' && (salaries.length === 0 ? empty('Salary distributions are still being collected. Check back shortly.') : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salaries.map(s => ({ label: s.label, ...s.percentiles }))} barGap={2}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="label" stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} interval={0} angle={-30} textAnchor="end" height={60} />
                  <YAxis stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} tickFormatter={salaryTick} width={70} />
                  <Tooltip {...tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.05)' }} formatter={(value: number) => formatSalary(value, currency)} />
                  <Legend />
                  <Bar dataKey="p25" name="25th percentile" fill={SEQUENTIAL_BLUE[0]} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="p50" name="Median" fill={SEQUENTIAL_BLUE[1]} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="p75" name="75th percentile" fill={SEQUENTIAL_BLUE[2]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ))}
            {view === 'salaryTrend' && (salaryTrendRows.length === 0 ? empty('Salary history is still being collected. Check back shortly.') : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={salaryTrendRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="x" stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} tickFormatter={monthLabel} />
                  <YAxis stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} tickFormatter={salaryTick} width={70} domain={['auto', 'auto']} />
                  <Tooltip {...tooltipStyle} labelFormatter={monthLabel} formatter={(value: number) => formatSalary(value, currency)} />
                  <Legend />
                  {snapshot.salaryTrends.map((trend, i) => (
                    <Line key={trend.skill} type="monotone" dataKey={trend.label} stroke={SERIES_COLORS[i]} strokeWidth={2} dot={false} activeDot={{ r: 4 }} connectNulls />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            ))}
            {view === 'jobTrend' && (historyDays < 2 ? empty(
              'SkillSphere records the number of open jobs every day. The trend appears once there are two days of data. Check back tomorrow.',
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={jobTrendRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="x" stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} tickFormatter={dayLabel} />
                  <YAxis stroke={AXIS_STROKE} tickLine={false} axisLine={false} fontSize={12} tickFormatter={v => formatCount(v, true)} width={60} />
                  <Tooltip {...tooltipStyle} labelFormatter={dayLabel} formatter={(value: number) => formatCount(value)} />
                  <Legend />
                  {historySkills.map((s, i) => (
                    <Line key={s.skill} type="monotone" dataKey={s.label} stroke={SERIES_COLORS[i]} strokeWidth={2} dot={historyDays < 10} activeDot={{ r: 4 }} connectNulls />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            ))}
          </div>
        )}
        {view === 'demand' && !showTable && mine.size > 0 && (
          <p className="text-xs text-muted-foreground mt-2">Your skills are highlighted in blue.</p>
        )}
      </CardContent>
    </Card>
  );
};

export const MarketInsights = () => {
  const { user } = useAuth();
  const { snapshot, isLoading, error, country, setCountry, refresh } = useMarketData();
  const userSkills = useMemo(() => normalizeSkills(user?.interests ?? []), [user?.interests]);

  const changeCountry = async (next: string) => {
    try {
      await setCountry(next);
    } catch {
      toast.error('Could not change the country. Please try again.');
    }
  };

  const header = (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div>
        <h2 className="text-2xl font-medium text-foreground flex items-center space-x-2">
          <TrendingUp className="h-[18px] w-[18px] text-subtle" />
          <span>Job market insights</span>
        </h2>
        <p className="text-sm text-muted-foreground">
          <a href="https://www.adzuna.com" target="_blank" rel="noopener noreferrer" className="hover:underline">Jobs by Adzuna</a>
          {snapshot && <> · updated {relativeTime(snapshot.skills[0]?.fetchedAt ?? snapshot.generatedAt)}</>}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Select value={country} onValueChange={changeCountry}>
          <SelectTrigger className="w-48" aria-label="Job market country">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(MARKET_COUNTRIES).map(([code, info]) => (
              <SelectItem key={code} value={code}>{info.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={refresh} disabled={isLoading} aria-label="Refresh market data">
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </Button>
      </div>
    </div>
  );

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <Card className="glass-card">
          <CardContent className="p-8 text-center space-y-3">
            {error.code === 'not_configured' ? (
              <>
                <Settings className="h-6 w-6 text-subtle mx-auto" />
                <h3 className="text-lg font-semibold">Live market data isn't set up yet</h3>
                <p className="text-muted-foreground max-w-xl mx-auto">
                  This dashboard reads live job ads from Adzuna. An administrator needs to deploy the
                  <code className="mx-1">market-data</code> Edge Function and add the Adzuna API keys. The README explains how.
                </p>
              </>
            ) : (
              <>
                <AlertCircle className="h-6 w-6 text-subtle mx-auto" />
                <h3 className="text-lg font-semibold">Couldn't load market data</h3>
                <p className="text-muted-foreground">{error.message}</p>
                <Button onClick={refresh}>Try again</Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading && !snapshot) {
    return (
      <div className="space-y-6" aria-busy="true">
        {header}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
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
      </div>
    );
  }

  if (!snapshot) return null;
  const { currency } = snapshot;
  const topSkills = [...snapshot.skills].sort((a, b) => b.jobCount - a.jobCount).slice(0, 6);
  const maxJobs = Math.max(1, ...snapshot.skills.map(s => s.jobCount));

  return (
    <div className="space-y-6">
      {header}

      {snapshot.pending.length > 0 && (
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          Still collecting data for {snapshot.pending.length} skill{snapshot.pending.length === 1 ? '' : 's'} (the job data provider limits requests). Refresh in a minute to see them.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="IT job ads"
          value={formatCount(snapshot.overview.jobCount, true)}
          icon={<Users className="h-[18px] w-[18px] text-subtle" />}
          footer={<ChangeLabel value={snapshot.overview.change30d} fallback="Trend after 30 days of data" />}
          delay={0}
        />
        <StatCard
          label="Average advertised salary"
          value={formatSalary(snapshot.overview.meanSalary, currency, true)}
          icon={<DollarSign className="h-[18px] w-[18px] text-subtle" />}
          footer={<span className="text-muted-foreground">Across all IT job ads</span>}
          delay={0.1}
        />
        <StatCard
          label="Jobs matching your skills"
          value={formatCount(snapshot.matchingJobCount, true)}
          icon={<TrendingUp className="h-[18px] w-[18px] text-subtle" />}
          footer={snapshot.matchingJobCount === null
            ? <Link to="/dashboard" className="text-primary hover:underline">Add skills to see matches</Link>
            : <span className="text-muted-foreground">Mention at least one of your skills</span>}
          delay={0.2}
        />
        <StatCard
          label="Top hiring company"
          value={snapshot.companies[0]?.name ?? '—'}
          icon={<Building className="h-[18px] w-[18px] text-subtle" />}
          footer={<span className="text-muted-foreground">
            {snapshot.companies[0] ? `${formatCount(snapshot.companies[0].jobCount)} open IT jobs` : 'No data yet'}
          </span>}
          delay={0.3}
        />
      </div>

      <MarketCharts snapshot={snapshot} userSkills={userSkills} />

      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Calendar className="w-5 h-5" />
            <span>{userSkills.length ? 'Latest jobs matching your skills' : 'Latest IT Jobs'}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {snapshot.jobs.length === 0 ? (
            <p className="text-muted-foreground">No recent job ads found.</p>
          ) : (
            <ul className="space-y-3">
              {snapshot.jobs.map(job => (
                <li key={job.id} className="p-4 rounded-lg border border-border hover:bg-raised transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="font-semibold text-foreground">{job.title}</h4>
                      <p className="text-sm text-muted-foreground">{job.company ?? 'Company not listed'}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
                        {job.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{job.location}</span>}
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />Posted {relativeTime(job.created)}</span>
                      </div>
                      {job.matchedSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {job.matchedSkills.map(skill => (
                            <Badge key={skill} variant="secondary" className="text-xs">
                              {snapshot.skills.find(s => s.skill === skill)?.label ?? skill}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="sm:text-right shrink-0 space-y-2">
                      {(job.salaryMin || job.salaryMax) && (
                        <div className="text-sm font-semibold">
                          {job.salaryMin && job.salaryMax && job.salaryMin !== job.salaryMax
                            ? `${formatSalary(job.salaryMin, currency, true)} – ${formatSalary(job.salaryMax, currency, true)}`
                            : formatSalary(job.salaryMax ?? job.salaryMin, currency, true)}
                          {job.salaryIsPredicted && <span className="block text-xs font-normal text-muted-foreground">estimated by Adzuna</span>}
                        </div>
                      )}
                      <Button asChild size="sm" variant="outline">
                        <a href={job.url} target="_blank" rel="noopener noreferrer">
                          View job <ExternalLink className="w-3 h-3 ml-1" />
                        </a>
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="glass-card lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <TrendingUp className="w-5 h-5" />
              <span>Top Skills in Demand</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {topSkills.map(skill => (
                <div key={skill.skill} className="p-4 rounded-lg border border-border" data-testid="skill-demand-card">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-foreground">{skill.label}</h4>
                    {userSkills.includes(skill.skill) && <Badge variant="secondary" className="text-xs">Your skill</Badge>}
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Open jobs</span>
                      <span className="font-semibold">{formatCount(skill.jobCount)}</span>
                    </div>
                    <Progress value={(skill.jobCount / maxJobs) * 100} className="h-2" aria-label={`${skill.label} demand relative to the most in-demand skill`} />
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Average salary</span>
                      <span className="font-semibold">{formatSalary(skill.meanSalary, currency)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">30-day change</span>
                      <ChangeLabel value={skill.change30d} fallback="Not enough history yet" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Building className="w-5 h-5" />
              <span>Top hiring companies</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {snapshot.companies.length === 0 ? (
              <p className="text-muted-foreground">No data yet.</p>
            ) : (
              <ol className="space-y-3">
                {snapshot.companies.slice(0, 6).map((company, index) => (
                  <li key={company.name} className="flex items-center justify-between text-sm">
                    <span className="truncate"><span className="text-muted-foreground mr-2">{index + 1}.</span>{company.name}</span>
                    <span className="text-right shrink-0 ml-2">
                      <span className="font-semibold">{formatCount(company.jobCount)}</span>
                      <span className="text-muted-foreground"> jobs</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
