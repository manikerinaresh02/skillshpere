import { Suspense, lazy, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  AlertCircle, Building, Calendar, DollarSign, ExternalLink, MapPin, RefreshCw, Settings, TrendingDown,
  TrendingUp, Users,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMarketData } from '@/hooks/use-market-data';
import { MARKET_COUNTRIES, normalizeSkills } from '@/lib/skills';
import { useAuth } from '@/contexts/AuthContext';
import { formatCount, formatSalary } from '@/services/marketData';

// Charts load separately so the stat cards show without waiting for the chart library.
const MarketCharts = lazy(() => import('./MarketCharts'));

const ChartsLoading = () => (
  <Card className="glass-card" aria-busy="true">
    <CardContent className="p-6">
      <div className="h-5 w-40 rounded bg-raised" />
      <div className="mt-6 h-72 rounded-lg bg-raised/60" />
    </CardContent>
  </Card>
);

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

      <Suspense fallback={<ChartsLoading />}>
        <MarketCharts snapshot={snapshot} userSkills={userSkills} />
      </Suspense>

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
              <span>Top skills in demand</span>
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
