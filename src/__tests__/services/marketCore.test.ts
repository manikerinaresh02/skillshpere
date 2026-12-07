import {
  AdzunaError,
  buildMarketSnapshot,
  changeOver30Days,
  companiesFromLeaderboard,
  createAdzunaClient,
  jobsFromSearch,
  parseMarketRequest,
  percentilesFromHistogram,
  salaryPointsFromHistory,
  skillQuery,
  type CachedEntry,
  type MarketStore,
  type SnapshotRow,
} from '../../../supabase/functions/_shared/market-core';
import { DEFAULT_MARKET_SKILLS, normalizeSkill, normalizeSkills, skillLabel } from '../../../supabase/functions/_shared/skills';

const noWait = async () => {};
const NOW = new Date('2026-12-06T12:00:00Z');

class MemoryStore implements MarketStore {
  cache = new Map<string, CachedEntry>();
  snapshots: SnapshotRow[] = [];
  async getMany(keys: string[]) {
    return new Map(keys.filter(k => this.cache.has(k)).map(k => [k, this.cache.get(k)!]));
  }
  async setMany(entries: { key: string; data: unknown; fetchedAt: string }[]) {
    for (const e of entries) this.cache.set(e.key, { data: e.data, fetchedAt: e.fetchedAt });
  }
  async saveSnapshots(rows: SnapshotRow[]) {
    for (const row of rows) {
      this.snapshots = this.snapshots.filter(r => !(r.country === row.country && r.skill === row.skill && r.day === row.day));
      this.snapshots.push(row);
    }
  }
  async getSnapshots(country: string, skills: string[], sinceDay: string) {
    return this.snapshots.filter(r => r.country === country && skills.includes(r.skill) && r.day >= sinceDay);
  }
}

// A fake Adzuna that answers like the real API, with counts derived from the query.
const fakeAdzuna = () => {
  const calls: { path: string; params: Record<string, string> }[] = [];
  const get = jest.fn(async (_country: string, path: string, params: Record<string, string>) => {
    calls.push({ path, params });
    const term = params.what ?? params.what_phrase ?? params.what_or ?? 'all';
    if (path === 'search/1' && params.results_per_page === '10') {
      return {
        count: 321,
        mean: 99000,
        results: [{
          id: 42,
          title: 'Senior <strong>React</strong> Engineer',
          description: 'Build UIs with React and TypeScript.',
          company: { display_name: 'Acme' },
          location: { display_name: 'Austin, Texas' },
          category: { label: 'IT Jobs' },
          created: '2026-12-05T10:00:00Z',
          salary_min: 120000,
          salary_max: 150000,
          salary_is_predicted: '0',
          redirect_url: 'https://www.adzuna.com/details/42',
        }],
      };
    }
    if (path === 'search/1') return term === 'all' ? { count: 50000, mean: 100000, results: [] } : { count: term.length * 1000, mean: 100000 + term.length, results: [] };
    if (path === 'histogram') return { histogram: { '20000': 0, '40000': 10, '60000': 20, '80000': 10 } };
    if (path === 'history') return { month: { '2026-10': 98000.4, '2026-11': 101000.6 } };
    if (path === 'top_companies') return { leaderboard: [{ canonical_name: 'Acme', count: 120, average_salary: 110000 }] };
    throw new Error(`unexpected ${path}`);
  });
  return { get, calls };
};

describe('salary trend fallback', () => {
  it('uses IT-wide salary history when Adzuna has none per skill', async () => {
    const adzuna = fakeAdzuna();
    const get = jest.fn(async (country: string, path: string, params: Record<string, string>) =>
      path === 'history' && (params.what || params.what_phrase) ? { what: params.what, month: {} } : adzuna.get(country, path, params));
    const snapshot = await buildMarketSnapshot({ wait: noWait,
      request: { country: 'in', skills: ['react'] }, store: new MemoryStore(), adzuna: get, now: NOW, callsPerRequest: 100,
    });
    expect(snapshot.salaryTrends).toEqual([
      { skill: 'it-jobs', label: 'All IT jobs', points: [{ month: '2026-10', salary: 98000 }, { month: '2026-11', salary: 101001 }] },
    ]);
  });
});

describe('skills helpers', () => {
  it('normalises aliases and keeps unknown skills', () => {
    expect(normalizeSkill(' React.js ')).toBe('react');
    expect(normalizeSkill('NodeJS')).toBe('node.js');
    expect(normalizeSkill('k8s')).toBe('kubernetes');
    expect(normalizeSkill('Elixir')).toBe('elixir');
    expect(normalizeSkills(['React', 'react.js', '', 'TS'])).toEqual(['react', 'typescript']);
    expect(skillLabel('node.js')).toBe('Node.js');
    expect(skillLabel('elixir')).toBe('Elixir');
  });
});

describe('parseMarketRequest', () => {
  it('keeps a supported country and cleans the skills', () => {
    expect(parseMarketRequest({ country: 'GB', skills: ['React', 'react', 42, 'x'.repeat(41), 'Docker'] }))
      .toEqual({ country: 'gb', skills: ['react', 'docker'] });
  });

  it('falls back to the default country and caps the number of skills', () => {
    const parsed = parseMarketRequest({ country: 'zz', skills: Array.from({ length: 20 }, (_, i) => `skill${i}`) });
    expect(parsed.country).toBe('us');
    expect(parsed.skills).toHaveLength(8);
    expect(parseMarketRequest(null)).toEqual({ country: 'us', skills: [] });
  });
});

describe('Adzuna response helpers', () => {
  it('searches phrases and ambiguous names sensibly', () => {
    expect(skillQuery('react')).toEqual({ what: 'react' });
    expect(skillQuery('go')).toEqual({ what: 'golang' });
    expect(skillQuery('machine learning')).toEqual({ what_phrase: 'machine learning' });
    expect(skillQuery('node.js')).toEqual({ what_phrase: 'node js' });
  });

  it('computes salary percentiles from a histogram', () => {
    // 40 ads: 10 in 40-60k, 20 in 60-80k, 10 in 80k+ (width taken from the previous bucket).
    expect(percentilesFromHistogram({ histogram: { '20000': 0, '40000': 10, '60000': 20, '80000': 10 } }))
      .toEqual({ p25: 60000, p50: 70000, p75: 80000, p90: 92000 });
    expect(percentilesFromHistogram({ histogram: {} })).toBeNull();
    expect(percentilesFromHistogram(undefined)).toBeNull();
  });

  it('reads monthly salary history in order', () => {
    expect(salaryPointsFromHistory({ month: { '2026-11': 2, '2026-09': 1.4, bad: 3, '2026-10': 0 } }))
      .toEqual([{ month: '2026-09', salary: 1 }, { month: '2026-11', salary: 2 }]);
  });

  it('turns search results into job postings and drops unsafe links', () => {
    const jobs = jobsFromSearch({
      results: [
        { id: 1, title: '<b>Go</b> developer', description: 'Golang services', redirect_url: 'https://x.test/1', salary_is_predicted: '1' },
        { id: 2, title: 'Phishing', redirect_url: 'javascript:alert(1)' },
      ],
    }, ['go', 'react']);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ id: '1', title: 'Go developer', salaryIsPredicted: true, matchedSkills: ['go'] });
  });

  it('reads the top companies leaderboard', () => {
    expect(companiesFromLeaderboard({ leaderboard: [{ canonical_name: 'Acme', count: 5, average_salary: 1 }, { canonical_name: '', count: 3 }] }))
      .toEqual([{ name: 'Acme', jobCount: 5, averageSalary: 1 }]);
  });

  it('computes the 30-day change only when old enough data exists', () => {
    expect(changeOver30Days([{ day: '2026-12-01', jobCount: 10 }, { day: '2026-12-06', jobCount: 20 }], NOW)).toBeNull();
    expect(changeOver30Days([{ day: '2026-11-01', jobCount: 100 }, { day: '2026-12-06', jobCount: 125 }], NOW)).toBe(25);
  });
});

describe('createAdzunaClient', () => {
  it('builds the request URL with credentials and reports HTTP errors', async () => {
    const fetchImpl = jest.fn(async () => ({ ok: true, json: async () => ({ count: 1 }) })) as unknown as typeof fetch;
    const get = createAdzunaClient('id', 'key', fetchImpl);
    await expect(get('gb', 'search/1', { what: 'react' })).resolves.toEqual({ count: 1 });
    const url = new URL((fetchImpl as jest.Mock).mock.calls[0][0]);
    expect(url.pathname).toBe('/v1/api/jobs/gb/search/1');
    expect(url.searchParams.get('app_id')).toBe('id');
    expect(url.searchParams.get('app_key')).toBe('key');
    expect(url.searchParams.get('what')).toBe('react');

    const failing = createAdzunaClient('id', 'key', (async () => ({ ok: false, status: 429 })) as unknown as typeof fetch);
    await expect(failing('us', 'histogram', {})).rejects.toMatchObject({ status: 429 });

    const explained = createAdzunaClient('id', 'secret-key', (async () => ({
      ok: false, status: 401, text: async () => '{"exception":"AUTH_FAIL","doc":"... app_key=secret-key"}',
    })) as unknown as typeof fetch);
    await expect(explained('us', 'search/1', {})).rejects.toThrow('HTTP 401: {"exception":"AUTH_FAIL","doc":"... app_key=***"}');
  });
});

describe('buildMarketSnapshot', () => {
  it('fetches live data, caches it and records today\'s snapshot', async () => {
    const store = new MemoryStore();
    const adzuna = fakeAdzuna();

    const snapshot = await buildMarketSnapshot({ wait: noWait,
      request: { country: 'us', skills: ['react', 'rust'] },
      store,
      adzuna: adzuna.get,
      now: NOW,
      callsPerRequest: 100,
    });

    expect(snapshot.country).toBe('us');
    expect(snapshot.currency).toBe('USD');
    expect(snapshot.overview).toEqual({ jobCount: 50000, meanSalary: 100000, change30d: null });
    expect(snapshot.matchingJobCount).toBe(321);
    expect(snapshot.jobs[0]).toMatchObject({ title: 'Senior React Engineer', company: 'Acme', matchedSkills: ['react'] });
    expect(snapshot.companies[0].name).toBe('Acme');
    // User skills come first, then the default skills.
    expect(snapshot.skills.map(s => s.skill).slice(0, 3)).toEqual(['react', 'rust', 'javascript']);
    expect(snapshot.skills).toHaveLength(2 + DEFAULT_MARKET_SKILLS.length - 1); // react is also a default
    expect(snapshot.skills[0]).toMatchObject({ label: 'React', jobCount: 5000, percentiles: { p50: 70000 } });
    expect(snapshot.salaryTrends).toHaveLength(4);
    expect(snapshot.pending).toEqual([]);

    // The jobs feed ORs the user's skills together.
    expect(adzuna.calls.find(c => c.params.results_per_page === '10')?.params.what_or).toBe('react rust');
    expect(store.snapshots.find(r => r.skill === 'react')).toMatchObject({ day: '2026-12-06', jobCount: 5000 });
    expect(store.cache.get('usage:2026-12-06')?.data).toEqual({ calls: adzuna.calls.length });
  });

  it('serves fresh cache without calling Adzuna again', async () => {
    const store = new MemoryStore();
    const first = fakeAdzuna();
    await buildMarketSnapshot({ wait: noWait, request: { country: 'us', skills: [] }, store, adzuna: first.get, now: NOW, callsPerRequest: 100 });

    const second = fakeAdzuna();
    const later = new Date(NOW.getTime() + 60 * 60 * 1000);
    const snapshot = await buildMarketSnapshot({ wait: noWait, request: { country: 'us', skills: [] }, store, adzuna: second.get, now: later });
    expect(second.get).not.toHaveBeenCalled();
    expect(snapshot.skills).toHaveLength(DEFAULT_MARKET_SKILLS.length);
    expect(snapshot.matchingJobCount).toBeNull();
  });

  it('stays within the per-request budget and reports skills still to fetch', async () => {
    const store = new MemoryStore();
    const adzuna = fakeAdzuna();
    const snapshot = await buildMarketSnapshot({ wait: noWait, request: { country: 'us', skills: [] }, store, adzuna: adzuna.get, now: NOW, callsPerRequest: 5 });
    expect(adzuna.get).toHaveBeenCalledTimes(5);
    // Overview + feed + 3 skills fit in 5 calls.
    expect(snapshot.skills).toHaveLength(3);
    expect(snapshot.pending).toHaveLength(DEFAULT_MARKET_SKILLS.length - 3);
  });

  it('respects the daily allowance', async () => {
    const store = new MemoryStore();
    store.cache.set('usage:2026-12-06', { data: { calls: 230 }, fetchedAt: NOW.toISOString() });
    const adzuna = fakeAdzuna();
    const snapshot = await buildMarketSnapshot({ wait: noWait, request: { country: 'us', skills: [] }, store, adzuna: adzuna.get, now: NOW });
    expect(adzuna.get).not.toHaveBeenCalled();
    expect(snapshot.skills).toEqual([]);
  });

  it('retries a rate limit once, then stops and falls back to stale cache', async () => {
    const store = new MemoryStore();
    const stale = new Date(NOW.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();
    store.cache.set('search:us:python', { data: { count: 777, mean: 90000 }, fetchedAt: stale });
    const get = jest.fn(async () => { throw new AdzunaError(429, 'Too many requests'); });
    const wait = jest.fn(async () => {});

    const snapshot = await buildMarketSnapshot({ wait, request: { country: 'us', skills: [] }, store, adzuna: get, now: NOW });
    // One pair of calls, each retried once after a pause; nothing after.
    expect(get).toHaveBeenCalledTimes(4);
    expect(wait).toHaveBeenCalledWith(2500);
    expect(snapshot.skills).toEqual([expect.objectContaining({ skill: 'python', jobCount: 777, fetchedAt: stale })]);
  });

  it('recovers from a passing 503 and asks histograms with plain words', async () => {
    const store = new MemoryStore();
    const adzuna = fakeAdzuna();
    let failed = false;
    const get = jest.fn(async (country: string, path: string, params: Record<string, string>) => {
      if (!failed && path === 'search/1') {
        failed = true;
        throw new AdzunaError(503, 'Service unavailable');
      }
      return adzuna.get(country, path, params);
    });
    const snapshot = await buildMarketSnapshot({ wait: noWait, request: { country: 'us', skills: ['machine learning'] }, store, adzuna: get, now: NOW, callsPerRequest: 100 });
    expect(snapshot.skills.find(s => s.skill === 'machine learning')?.jobCount).not.toBeNull();
    expect(get).toHaveBeenCalledWith('us', 'histogram', expect.objectContaining({ what: 'machine learning' }));
    expect(get).not.toHaveBeenCalledWith('us', 'histogram', expect.objectContaining({ what_phrase: expect.anything() }));
    expect(store.cache.has('errors:us')).toBe(false);
  });

  it('works out the 30-day change from stored snapshots', async () => {
    const store = new MemoryStore();
    store.snapshots.push({ country: 'us', skill: 'react', day: '2026-11-01', jobCount: 4000, meanSalary: null });
    const snapshot = await buildMarketSnapshot({ wait: noWait, request: { country: 'us', skills: ['react'] }, store, adzuna: fakeAdzuna().get, now: NOW, callsPerRequest: 100 });
    const react = snapshot.skills.find(s => s.skill === 'react')!;
    expect(react.history).toEqual([{ day: '2026-11-01', jobCount: 4000 }, { day: '2026-12-06', jobCount: 5000 }]);
    expect(react.change30d).toBe(25);
  });
});
