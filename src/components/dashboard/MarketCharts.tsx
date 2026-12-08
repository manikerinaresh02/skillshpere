// The Market tab's charts. Kept in its own file so the chart library (recharts)
// downloads separately and the rest of the dashboard appears without waiting for it.
import { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Search, Table2, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { MARKET_COUNTRIES } from '@/lib/skills';
import { formatCount, formatSalary, type MarketSnapshot } from '@/services/marketData';
import { AXIS_STROKE, GRID_STROKE, MUTED_MARK, SEQUENTIAL_BLUE, SERIES_COLORS, tooltipStyle } from './chartTheme';

type ChartView = 'demand' | 'salaries' | 'salaryTrend' | 'jobTrend';

const CHART_VIEWS: { id: ChartView; label: string }[] = [
  { id: 'demand', label: 'Skill demand' },
  { id: 'salaries', label: 'Salary ranges' },
  { id: 'salaryTrend', label: 'Salary trends' },
  { id: 'jobTrend', label: 'Job trends' },
];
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
          <p className="text-xs text-muted-foreground mt-2">Your skills are highlighted in coral.</p>
        )}
      </CardContent>
    </Card>
  );
};


export default MarketCharts;
