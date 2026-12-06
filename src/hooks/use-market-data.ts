import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_MARKET_COUNTRY, MARKET_COUNTRIES } from '@/lib/skills';
import { fetchMarketSnapshot, MarketDataError, type MarketSnapshot } from '@/services/marketData';

export interface MarketDataState {
  snapshot: MarketSnapshot | null;
  isLoading: boolean;
  error: MarketDataError | null;
  country: string;
  setCountry: (country: string) => Promise<void>;
  refresh: () => void;
}

// Live job-market data for the signed-in user's tracked skills and chosen country.
export const useMarketData = (): MarketDataState => {
  const { user, updateProfile, isInitializing } = useAuth();
  const saved = user?.preferences.marketCountry;
  const country = saved && MARKET_COUNTRIES[saved] ? saved : DEFAULT_MARKET_COUNTRY;
  const skillsKey = (user?.interests ?? []).join('\u0000');

  const [snapshot, setSnapshot] = useState<MarketSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<MarketDataError | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    // Wait for the session and profile, so the first request uses the user's skills.
    if (isInitializing) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    const skills = skillsKey ? skillsKey.split('\u0000') : [];
    fetchMarketSnapshot(country, skills, { force: reloadToken > 0 })
      .then(data => {
        if (!cancelled) setSnapshot(data);
      })
      .catch(err => {
        if (cancelled) return;
        setError(err instanceof MarketDataError ? err : new MarketDataError('unavailable', 'Live job-market data is unavailable right now.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [country, skillsKey, reloadToken, isInitializing]);

  const setCountry = useCallback(async (next: string) => {
    if (!user || next === country || !MARKET_COUNTRIES[next]) return;
    await updateProfile({ preferences: { ...user.preferences, marketCountry: next } });
  }, [user, country, updateProfile]);

  const refresh = useCallback(() => setReloadToken(token => token + 1), []);

  return { snapshot, isLoading, error, country, setCountry, refresh };
};
