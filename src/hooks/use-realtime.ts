import { useEffect, useRef, useState } from 'react';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

// Supabase Realtime: database changes (filtered by RLS) and presence.

export interface ChangeSpec {
  table: string;
  event?: '*' | 'INSERT' | 'UPDATE' | 'DELETE';
  // PostgREST-style filter, e.g. "group_id=eq.<uuid>".
  filter?: string;
}

export type ChangePayload = RealtimePostgresChangesPayload<Record<string, unknown>>;

// Each subscription gets its own channel, so two widgets watching the same
// tables don't share (and tear down) one channel.
let channelCount = 0;

export const subscribeToChanges = (
  name: string,
  specs: ChangeSpec[],
  onChange: (payload: ChangePayload) => void,
  onStatus?: (status: string) => void,
) => {
  const channel = supabase.channel(`${name}#${++channelCount}`);
  for (const spec of specs) {
    channel.on(
      'postgres_changes',
      { event: spec.event ?? '*', schema: 'public', table: spec.table, ...(spec.filter ? { filter: spec.filter } : {}) } as never,
      onChange as never,
    );
  }
  channel.subscribe(status => onStatus?.(status));
  return () => {
    supabase.removeChannel(channel);
  };
};

// Calls `refresh` (debounced) whenever one of the tables changes, and again
// after a dropped connection comes back, so nothing missed stays stale.
export const useLiveRefresh = (name: string | null, specs: ChangeSpec[], refresh: () => void) => {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const key = JSON.stringify(specs);

  useEffect(() => {
    if (!name) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscribedBefore = false;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => refreshRef.current(), 250);
    };
    const unsubscribe = subscribeToChanges(name, JSON.parse(key) as ChangeSpec[], schedule, status => {
      if (status !== 'SUBSCRIBED') return;
      if (subscribedBefore) schedule();
      subscribedBefore = true;
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [name, key]);
};

// Who is in a room right now (Realtime presence). Returns their user ids.
export const usePresence = (room: string | null, userId: string | null | undefined) => {
  const [online, setOnline] = useState<string[]>([]);

  useEffect(() => {
    if (!room || !userId) {
      setOnline([]);
      return;
    }
    const channel = supabase.channel(`presence:${room}`, { config: { presence: { key: userId } } });
    const sync = () => setOnline(Object.keys(channel.presenceState()).sort());
    channel
      .on('presence', { event: 'sync' }, sync)
      .subscribe(async status => {
        if (status === 'SUBSCRIBED') await channel.track({ userId, at: new Date().toISOString() });
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [room, userId]);

  return online;
};
