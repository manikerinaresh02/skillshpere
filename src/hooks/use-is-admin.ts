import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchIsAdmin } from '@/services/contactInbox';

// One lookup per user per page load, shared by every component that asks.
const cache = new Map<string, Promise<boolean>>();

/** True when the signed-in user has the admin role. */
export const useIsAdmin = () => {
  const { user } = useAuth();
  const userId = user?.id;
  const [state, setState] = useState<{ userId?: string; isAdmin: boolean }>({ isAdmin: false });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    let request = cache.get(userId);
    if (!request) {
      request = fetchIsAdmin(userId).catch(() => {
        cache.delete(userId);
        return false;
      });
      cache.set(userId, request);
    }
    request.then(isAdmin => {
      if (!cancelled) setState({ userId, isAdmin });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const known = !!userId && state.userId === userId;
  return { isAdmin: known && state.isAdmin, isLoading: !!userId && !known };
};

/** For tests. */
export const resetAdminCache = () => cache.clear();
