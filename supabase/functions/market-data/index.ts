// Live job-market data for the dashboard, from the Adzuna jobs API.
//
// POST { country?: "us", skills?: ["React", "Python"] } -> MarketSnapshot
//
// Secrets (supabase secrets set ...): ADZUNA_APP_ID, ADZUNA_APP_KEY.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// Only signed-in users can call it: the caller's session token is checked
// below, because the platform's JWT check also lets the public key through.

import { createClient } from '@supabase/supabase-js';
import {
  buildMarketSnapshot,
  createAdzunaClient,
  parseMarketRequest,
  type CachedEntry,
  type MarketStore,
  type SnapshotRow,
} from '../_shared/market-core.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const adzunaAppId = Deno.env.get('ADZUNA_APP_ID') ?? '';
const adzunaAppKey = Deno.env.get('ADZUNA_APP_KEY') ?? '';

const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

const store: MarketStore = {
  async getMany(keys) {
    const { data, error } = await admin.from('market_cache').select('key, data, fetched_at').in('key', keys);
    if (error) throw error;
    const entries = new Map<string, CachedEntry>();
    for (const row of data ?? []) entries.set(row.key, { data: row.data, fetchedAt: row.fetched_at });
    return entries;
  },
  async setMany(entries) {
    const { error } = await admin
      .from('market_cache')
      .upsert(entries.map(e => ({ key: e.key, data: e.data, fetched_at: e.fetchedAt })));
    if (error) throw error;
  },
  async saveSnapshots(rows) {
    const { error } = await admin.from('market_skill_snapshots').upsert(
      rows.map(r => ({ country: r.country, skill: r.skill, day: r.day, job_count: r.jobCount, mean_salary: r.meanSalary })),
    );
    if (error) throw error;
  },
  async getSnapshots(country, skills, sinceDay) {
    const { data, error } = await admin
      .from('market_skill_snapshots')
      .select('country, skill, day, job_count, mean_salary')
      .eq('country', country)
      .in('skill', skills)
      .gte('day', sinceDay)
      .order('day');
    if (error) throw error;
    return (data ?? []).map((r): SnapshotRow => ({
      country: r.country,
      skill: r.skill,
      day: r.day,
      jobCount: r.job_count,
      meanSalary: r.mean_salary === null ? null : Number(r.mean_salary),
    }));
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  // Each call can spend Adzuna quota, so require a real signed-in user.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: auth, error: authError } = token
    ? await admin.auth.getUser(token)
    : { data: { user: null }, error: null };
  if (authError || !auth.user) {
    return json({ error: 'unauthorized', message: 'Sign in to load market data.' }, 401);
  }

  if (!adzunaAppId || !adzunaAppKey) {
    return json({
      error: 'not_configured',
      message: 'Set the ADZUNA_APP_ID and ADZUNA_APP_KEY secrets for the market-data function.',
    }, 503);
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // An empty or invalid body means the defaults.
  }

  try {
    const snapshot = await buildMarketSnapshot({
      request: parseMarketRequest(body),
      store,
      adzuna: createAdzunaClient(adzunaAppId, adzunaAppKey, fetch),
      log: message => console.warn(message),
    });
    return json(snapshot);
  } catch (err) {
    console.error('market-data failed', err);
    return json({ error: 'internal_error', message: 'Could not load market data.' }, 500);
  }
});
