// Builds a MarketSnapshot from the Adzuna jobs API, using a shared cache so the
// free API quota (about 25 calls a minute and 250 a day) is spent once for
// everyone. Pure logic: the HTTP client and the cache are passed in, so this runs
// the same in the Deno Edge Function and in Jest.

import {
  DEFAULT_MARKET_COUNTRY,
  DEFAULT_MARKET_SKILLS,
  MARKET_COUNTRIES,
  normalizeSkills,
  skillLabel,
} from './skills.ts';
import type {
  HiringCompany,
  JobPosting,
  MarketSnapshot,
  SalaryPercentiles,
  SalaryTrend,
  SkillMarketStats,
} from './market-types.ts';

// --- Collaborators --------------------------------------------------------------

export interface CachedEntry {
  data: unknown;
  fetchedAt: string;
}

export interface SnapshotRow {
  country: string;
  skill: string;
  day: string; // YYYY-MM-DD
  jobCount: number;
  meanSalary: number | null;
}

export interface MarketStore {
  getMany(keys: string[]): Promise<Map<string, CachedEntry>>;
  setMany(entries: { key: string; data: unknown; fetchedAt: string }[]): Promise<void>;
  saveSnapshots(rows: SnapshotRow[]): Promise<void>;
  getSnapshots(country: string, skills: string[], sinceDay: string): Promise<SnapshotRow[]>;
}

export class AdzunaError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'AdzunaError';
  }
}

export type AdzunaGet = (country: string, path: string, params: Record<string, string>) => Promise<unknown>;

export const createAdzunaClient = (
  appId: string,
  appKey: string,
  fetchImpl: typeof fetch,
): AdzunaGet => async (country, path, params) => {
  const url = new URL(`https://api.adzuna.com/v1/api/jobs/${country}/${path}`);
  url.searchParams.set('app_id', appId);
  url.searchParams.set('app_key', appKey);
  url.searchParams.set('content-type', 'application/json');
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);

  const response = await fetchImpl(url.toString(), { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    // Adzuna explains failures (bad key, limit reached...) in the body.
    let detail = '';
    try {
      detail = (await response.text()).split(appKey).join('***').replace(/\s+/g, ' ').slice(0, 200);
    } catch {
      // No readable body.
    }
    throw new AdzunaError(response.status, `Adzuna ${path} returned HTTP ${response.status}${detail ? `: ${detail}` : ''}`);
  }
  return response.json();
};

// --- Limits ---------------------------------------------------------------------

const HOUR = 60 * 60 * 1000;
export const TTL = {
  overview: 12 * HOUR,
  skill: 12 * HOUR,
  jobs: 6 * HOUR,
  companies: 24 * HOUR,
  history: 7 * 24 * HOUR,
  histogram: 7 * 24 * HOUR,
};
// Calls one request may make. Adzuna's free tier allows about 25 a minute.
export const CALLS_PER_REQUEST = 20;
// Stop a little under Adzuna's free daily allowance of 250.
export const CALLS_PER_DAY = 230;
export const MAX_USER_SKILLS = 8;
const SALARY_TREND_SKILLS = 4;
const HISTORY_DAYS = 90;
const IT_CATEGORY = 'it-jobs';
const OVERVIEW_SKILL = '__it__';

// --- Request parsing ------------------------------------------------------------

export interface MarketRequest {
  country: string;
  skills: string[];
}

export const parseMarketRequest = (body: unknown): MarketRequest => {
  const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const requested = typeof input.country === 'string' ? input.country.trim().toLowerCase() : '';
  const country = MARKET_COUNTRIES[requested] ? requested : DEFAULT_MARKET_COUNTRY;
  const rawSkills = Array.isArray(input.skills) ? input.skills : [];
  const skills = normalizeSkills(
    rawSkills.filter((s): s is string => typeof s === 'string' && s.trim().length > 0 && s.length <= 40),
  ).slice(0, MAX_USER_SKILLS);
  return { country, skills };
};

// --- Adzuna response helpers ----------------------------------------------------

// Words Adzuna would read differently from what the user means.
const SEARCH_TERMS: Record<string, string> = {
  'go': 'golang',
  'c': 'c programming',
};

export const skillQuery = (skill: string): Record<string, string> => {
  const term = SEARCH_TERMS[skill] ?? skill;
  // Phrases (and names with dots, which Adzuna splits) are searched as a phrase.
  return /[\s.]/.test(term) ? { what_phrase: term.replace(/\./g, ' ') } : { what: term };
};

// The histogram endpoint answers 400 to what_phrase, so it gets plain words.
export const histogramQuery = (skill: string): Record<string, string> => {
  const query = skillQuery(skill);
  return query.what_phrase ? { what: query.what_phrase } : query;
};

const asNumber = (value: unknown): number | null => {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

export const percentilesFromHistogram = (data: unknown): SalaryPercentiles | null => {
  const histogram = asRecord(asRecord(data).histogram);
  const buckets = Object.entries(histogram)
    .map(([lower, count]) => ({ lower: Number(lower), count: asNumber(count) ?? 0 }))
    .filter(b => Number.isFinite(b.lower) && b.count > 0)
    .sort((a, b) => a.lower - b.lower);
  const total = buckets.reduce((sum, b) => sum + b.count, 0);
  if (total === 0) return null;

  const allLowers = Object.keys(histogram).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  const widthOf = (lower: number) => {
    const index = allLowers.indexOf(lower);
    if (index >= 0 && index < allLowers.length - 1) return allLowers[index + 1] - lower;
    return index > 0 ? lower - allLowers[index - 1] : lower || 1;
  };

  const at = (q: number) => {
    const target = q * total;
    let cumulative = 0;
    for (const bucket of buckets) {
      if (cumulative + bucket.count >= target) {
        const fraction = (target - cumulative) / bucket.count;
        return roundTo(bucket.lower + fraction * widthOf(bucket.lower), 100);
      }
      cumulative += bucket.count;
    }
    const last = buckets[buckets.length - 1];
    return roundTo(last.lower + widthOf(last.lower), 100);
  };

  return { p25: at(0.25), p50: at(0.5), p75: at(0.75), p90: at(0.9) };
};

export const salaryPointsFromHistory = (data: unknown): { month: string; salary: number }[] =>
  Object.entries(asRecord(asRecord(data).month))
    .map(([month, salary]) => ({ month, salary: asNumber(salary) }))
    .filter((p): p is { month: string; salary: number } => /^\d{4}-\d{2}$/.test(p.month) && !!p.salary && p.salary > 0)
    .sort((a, b) => a.month.localeCompare(b.month))
    .map(p => ({ month: p.month, salary: Math.round(p.salary) }));

const stripTags = (text: string) => text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const mentionsSkill = (text: string, skill: string): boolean => {
  const haystack = text.toLowerCase();
  return [skill, SEARCH_TERMS[skill]].filter((term): term is string => !!term).some(term =>
    new RegExp(`(^|[^a-z0-9+#])${escapeRegExp(term.toLowerCase())}($|[^a-z0-9+#])`).test(haystack));
};

export const jobsFromSearch = (data: unknown, skills: string[]): JobPosting[] => {
  const results = asRecord(data).results;
  if (!Array.isArray(results)) return [];
  const jobs: JobPosting[] = [];
  for (const raw of results) {
    const r = asRecord(raw);
    const url = typeof r.redirect_url === 'string' ? r.redirect_url : '';
    if (!/^https:\/\//.test(url) || r.id === undefined) continue;
    const title = stripTags(String(r.title ?? 'Untitled job'));
    const description = stripTags(String(r.description ?? ''));
    const predicted = r.salary_is_predicted;
    jobs.push({
      id: String(r.id),
      title,
      company: typeof asRecord(r.company).display_name === 'string' ? String(asRecord(r.company).display_name) : null,
      location: typeof asRecord(r.location).display_name === 'string' ? String(asRecord(r.location).display_name) : null,
      category: typeof asRecord(r.category).label === 'string' ? String(asRecord(r.category).label) : null,
      created: typeof r.created === 'string' ? r.created : new Date(0).toISOString(),
      salaryMin: asNumber(r.salary_min),
      salaryMax: asNumber(r.salary_max),
      salaryIsPredicted: predicted === '1' || predicted === 1 || predicted === true,
      url,
      matchedSkills: skills.filter(skill => mentionsSkill(`${title} ${description}`, skill)),
    });
  }
  return jobs;
};

export const companiesFromLeaderboard = (data: unknown): HiringCompany[] => {
  const leaderboard = asRecord(data).leaderboard;
  if (!Array.isArray(leaderboard)) return [];
  return leaderboard
    .map(raw => {
      const r = asRecord(raw);
      return {
        name: String(r.canonical_name ?? r.display_name ?? '').trim(),
        jobCount: asNumber(r.count) ?? 0,
        averageSalary: asNumber(r.average_salary),
      };
    })
    .filter(c => c.name && c.jobCount > 0)
    .slice(0, 10);
};

const searchTotals = (data: unknown) => {
  const record = asRecord(data);
  return { count: asNumber(record.count), mean: asNumber(record.mean) };
};

// --- Trends from SkillSphere's own daily snapshots --------------------------------

const dayString = (date: Date) => date.toISOString().slice(0, 10);
const daysBefore = (date: Date, days: number) => new Date(date.getTime() - days * 24 * HOUR);

export const changeOver30Days = (history: { day: string; jobCount: number }[], now: Date): number | null => {
  if (history.length < 2) return null;
  const latest = history[history.length - 1];
  const cutoff = dayString(daysBefore(now, 28));
  const oldest = dayString(daysBefore(now, 60));
  const past = [...history].reverse().find(point => point.day <= cutoff && point.day >= oldest);
  if (!past || past.jobCount === 0) return null;
  return Math.round(((latest.jobCount - past.jobCount) / past.jobCount) * 1000) / 10;
};

// --- Building the snapshot --------------------------------------------------------

interface Task {
  key: string;
  ttl: number;
  fetch: () => Promise<unknown>;
}

export interface BuildOptions {
  request: MarketRequest;
  store: MarketStore;
  adzuna: AdzunaGet;
  now?: Date;
  callsPerRequest?: number;
  callsPerDay?: number;
  log?: (message: string) => void;
  // Pause between Adzuna calls; tests pass a no-op.
  wait?: (ms: number) => Promise<void>;
}

// Adzuna rejects bursts (HTTP 429) and sometimes hiccups (503), so calls go
// out two at a time with a short pause, and a 429/503 is retried once.
const CONCURRENCY = 2;
const PAUSE_MS = 400;
const RETRY_MS = 2500;
const RETRYABLE = [429, 500, 502, 503, 504];

export const buildMarketSnapshot = async (options: BuildOptions): Promise<MarketSnapshot> => {
  const { request, store, adzuna } = options;
  const now = options.now ?? new Date();
  const log = options.log ?? (() => {});
  const wait = options.wait ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const { country, skills: userSkills } = request;
  const today = dayString(now);

  const marketSkills = normalizeSkills([...userSkills, ...DEFAULT_MARKET_SKILLS]);
  const trendSkills = marketSkills.slice(0, SALARY_TREND_SKILLS);
  // The jobs feed searches with single words, which Adzuna can OR together.
  const feedTerms = userSkills.map(skill => SEARCH_TERMS[skill] ?? skill).filter(term => !/[\s.]/.test(term));
  // If every skill is a phrase, search for the first one alone.
  const feedQuery: Record<string, string> = feedTerms.length
    ? { what_or: feedTerms.join(' ') }
    : userSkills.length ? skillQuery(userSkills[0]) : {};
  const feedKey = `jobs:${country}:${Object.values(feedQuery).join(' ').split(' ').sort().join(',') || '*'}`;

  const tasks: Task[] = [];
  const add = (key: string, ttl: number, fetchFn: () => Promise<unknown>) => tasks.push({ key, ttl, fetch: fetchFn });

  add(`search:${country}:${OVERVIEW_SKILL}`, TTL.overview, () =>
    adzuna(country, 'search/1', { category: IT_CATEGORY, results_per_page: '1' }));
  add(feedKey, TTL.jobs, () =>
    adzuna(country, 'search/1', {
      category: IT_CATEGORY,
      results_per_page: '10',
      sort_by: 'date',
      max_days_old: '30',
      ...feedQuery,
    }));
  for (const skill of marketSkills) {
    add(`search:${country}:${skill}`, TTL.skill, () =>
      adzuna(country, 'search/1', { category: IT_CATEGORY, results_per_page: '1', ...skillQuery(skill) }));
  }
  add(`companies:${country}`, TTL.companies, () => adzuna(country, 'top_companies', { category: IT_CATEGORY }));
  for (const skill of trendSkills) {
    add(`history:${country}:${skill}`, TTL.history, () =>
      adzuna(country, 'history', { category: IT_CATEGORY, months: '12', ...skillQuery(skill) }));
  }
  // Adzuna often has no per-skill salary history (e.g. for India), so also
  // fetch it for IT jobs as a whole and fall back to that line.
  add(`history:${country}:${OVERVIEW_SKILL}`, TTL.history, () =>
    adzuna(country, 'history', { category: IT_CATEGORY, months: '12' }));
  for (const skill of marketSkills) {
    add(`histogram:${country}:${skill}`, TTL.histogram, () =>
      adzuna(country, 'histogram', { category: IT_CATEGORY, ...histogramQuery(skill) }));
  }

  const usageKey = `usage:${today}`;
  const cached = await store.getMany([...tasks.map(t => t.key), usageKey]);
  const usedToday = asNumber(asRecord(cached.get(usageKey)?.data).calls) ?? 0;
  let budget = Math.max(0, Math.min(
    options.callsPerRequest ?? CALLS_PER_REQUEST,
    (options.callsPerDay ?? CALLS_PER_DAY) - usedToday,
  ));
  let calls = 0;
  let stopFetching = false;
  const failures: { key: string; message: string; at: string }[] = [];

  const isFresh = (entry: CachedEntry | undefined, ttl: number) =>
    !!entry && now.getTime() - new Date(entry.fetchedAt).getTime() < ttl;

  const results = new Map<string, CachedEntry>();
  const fresh: { key: string; data: unknown; fetchedAt: string }[] = [];

  const due = tasks.filter(task => {
    const entry = cached.get(task.key);
    if (entry) results.set(task.key, entry);
    return !isFresh(entry, task.ttl);
  });
  let rateLimited = 0;
  for (let i = 0; i < due.length && !stopFetching; i += CONCURRENCY) {
    const batch: Task[] = [];
    for (const task of due.slice(i, i + CONCURRENCY)) {
      if (budget <= 0) break;
      budget -= 1;
      batch.push(task);
    }
    if (batch.length === 0) break;
    if (i > 0) await wait(PAUSE_MS);
    await Promise.all(batch.map(async task => {
      let retried = false;
      for (;;) {
        calls += 1;
        try {
          const data = await task.fetch();
          const entry = { data, fetchedAt: now.toISOString() };
          results.set(task.key, entry);
          fresh.push({ key: task.key, ...entry });
          return;
        } catch (err) {
          const status = err instanceof AdzunaError ? err.status : 0;
          if (!retried && RETRYABLE.includes(status) && budget > 0 && !stopFetching) {
            retried = true;
            budget -= 1;
            await wait(RETRY_MS);
            continue;
          }
          const message = err instanceof Error ? err.message : String(err);
          log(`${task.key}: ${message}`);
          failures.push({ key: task.key, message, at: now.toISOString() });
          // Bad credentials, or still rate-limited after retrying twice: stop
          // and serve what's cached.
          if (status === 401 || status === 403) stopFetching = true;
          if (status === 429 && ++rateLimited >= 2) stopFetching = true;
          return;
        }
      }
    }));
  }

  // Record today's job counts for the trend charts.
  const snapshotRows: SnapshotRow[] = [];
  for (const { key, data } of fresh) {
    const match = /^search:[a-z]{2}:(.+)$/.exec(key);
    if (!match) continue;
    const totals = searchTotals(data);
    if (totals.count === null) continue;
    snapshotRows.push({ country, skill: match[1], day: today, jobCount: totals.count, meanSalary: totals.mean });
  }

  await Promise.all([
    fresh.length || calls
      ? store.setMany([
        ...fresh,
        { key: usageKey, data: { calls: usedToday + calls }, fetchedAt: now.toISOString() },
        // The latest failures, kept so problems can be diagnosed from the database.
        ...(failures.length ? [{ key: `errors:${country}`, data: failures.slice(-10), fetchedAt: now.toISOString() }] : []),
      ])
      : Promise.resolve(),
    snapshotRows.length ? store.saveSnapshots(snapshotRows) : Promise.resolve(),
  ]);

  const snapshots = await store.getSnapshots(
    country,
    [OVERVIEW_SKILL, ...marketSkills],
    dayString(daysBefore(now, HISTORY_DAYS)),
  );
  const historyFor = (skill: string) =>
    snapshots
      .filter(row => row.skill === skill)
      .sort((a, b) => a.day.localeCompare(b.day))
      .map(row => ({ day: row.day, jobCount: row.jobCount }));

  const skills: SkillMarketStats[] = [];
  const pending: string[] = [];
  for (const skill of marketSkills) {
    const search = results.get(`search:${country}:${skill}`);
    const totals = searchTotals(search?.data);
    if (!search || totals.count === null) {
      pending.push(skill);
      continue;
    }
    const history = historyFor(skill);
    skills.push({
      skill,
      label: skillLabel(skill),
      jobCount: totals.count,
      meanSalary: totals.mean !== null ? Math.round(totals.mean) : null,
      percentiles: percentilesFromHistogram(results.get(`histogram:${country}:${skill}`)?.data),
      change30d: changeOver30Days(history, now),
      history,
      fetchedAt: search.fetchedAt,
    });
  }

  const salaryTrends: SalaryTrend[] = trendSkills
    .map(skill => ({
      skill,
      label: skillLabel(skill),
      points: salaryPointsFromHistory(results.get(`history:${country}:${skill}`)?.data),
    }))
    .filter(trend => trend.points.length > 0);
  if (salaryTrends.length === 0) {
    const points = salaryPointsFromHistory(results.get(`history:${country}:${OVERVIEW_SKILL}`)?.data);
    if (points.length > 0) salaryTrends.push({ skill: 'it-jobs', label: 'All IT jobs', points });
  }

  const overview = searchTotals(results.get(`search:${country}:${OVERVIEW_SKILL}`)?.data);
  const feed = results.get(feedKey)?.data;

  return {
    source: 'adzuna',
    country,
    currency: MARKET_COUNTRIES[country]?.currency ?? 'USD',
    generatedAt: now.toISOString(),
    overview: {
      jobCount: overview.count,
      meanSalary: overview.mean !== null ? Math.round(overview.mean) : null,
      change30d: changeOver30Days(historyFor(OVERVIEW_SKILL), now),
    },
    skills,
    salaryTrends,
    jobs: jobsFromSearch(feed, userSkills),
    matchingJobCount: userSkills.length ? searchTotals(feed).count : null,
    companies: companiesFromLeaderboard(results.get(`companies:${country}`)?.data),
    pending,
  };
};
