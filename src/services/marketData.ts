import { supabase } from '@/integrations/supabase/client';
import { normalizeSkills } from '@/lib/skills';
import type { MarketSnapshot } from '../../supabase/functions/_shared/market-types';

export type {
  HiringCompany,
  JobPosting,
  MarketSnapshot,
  SalaryPercentiles,
  SalaryTrend,
  SkillMarketStats,
} from '../../supabase/functions/_shared/market-types';

export class MarketDataError extends Error {
  constructor(public code: 'not_configured' | 'unavailable', message: string) {
    super(message);
    this.name = 'MarketDataError';
  }
}

// Several dashboard widgets need the same snapshot; share one request and keep
// the answer for a few minutes (the Edge Function caches Adzuna for hours anyway).
const CLIENT_TTL = 5 * 60 * 1000;
const cache = new Map<string, { at: number; promise: Promise<MarketSnapshot> }>();

const readErrorBody = async (error: unknown): Promise<{ error?: string; message?: string }> => {
  // supabase-js puts the HTTP response on FunctionsHttpError.context.
  const context = (error as { context?: { clone?: () => unknown; json?: () => Promise<unknown> } })?.context;
  if (!context || typeof context.json !== 'function') return {};
  try {
    const response = (typeof context.clone === 'function' ? context.clone() : context) as { json: () => Promise<unknown> };
    const body = await response.json();
    return body && typeof body === 'object' ? body as { error?: string; message?: string } : {};
  } catch {
    return {};
  }
};

const request = async (country: string, skills: string[]): Promise<MarketSnapshot> => {
  const { data, error } = await supabase.functions.invoke<MarketSnapshot>('market-data', {
    body: { country, skills },
  });
  if (error) {
    const body = await readErrorBody(error);
    if (body.error === 'not_configured') {
      throw new MarketDataError('not_configured', 'Live job-market data has not been set up yet.');
    }
    throw new MarketDataError('unavailable', 'Live job-market data is unavailable right now. Please try again later.');
  }
  if (!data || data.source !== 'adzuna') {
    throw new MarketDataError('unavailable', 'Received an unexpected response from the market-data service.');
  }
  return data;
};

export const fetchMarketSnapshot = (
  country: string,
  skills: readonly string[],
  { force = false }: { force?: boolean } = {},
): Promise<MarketSnapshot> => {
  const normalized = normalizeSkills(skills).slice(0, 8);
  const key = `${country}|${[...normalized].sort().join(',')}`;
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < CLIENT_TTL) return hit.promise;

  const promise = request(country, normalized);
  cache.set(key, { at: Date.now(), promise });
  // Don't keep failures around: the next call should retry.
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
};

export const clearMarketCache = () => cache.clear();

const CURRENCY_LOCALES: Record<string, string> = { INR: 'en-IN', GBP: 'en-GB', EUR: 'de-DE' };

export const formatSalary = (value: number | null | undefined, currency: string, compact = false) => {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat(CURRENCY_LOCALES[currency] ?? 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: compact ? 1 : 0,
    notation: compact ? 'compact' : 'standard',
  }).format(value);
};

export const formatCount = (value: number | null | undefined, compact = false) => {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('en-US', { notation: compact ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(value);
};
