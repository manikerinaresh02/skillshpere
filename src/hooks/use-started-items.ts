import { useCallback, useState } from 'react';

// Remembers, in this browser, which learning items the user has started.
export const useStartedItems = (storageKey: string) => {
  const [started, setStarted] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      const parsed = saved ? JSON.parse(saved) : [];
      return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
    } catch {
      return new Set();
    }
  });

  const markStarted = useCallback((id: string) => {
    setStarted(prev => {
      if (prev.has(id)) return prev;
      const next = new Set(prev).add(id);
      try {
        localStorage.setItem(storageKey, JSON.stringify([...next]));
      } catch {
        // Storage can be full or disabled; the in-memory state still works.
      }
      return next;
    });
  }, [storageKey]);

  return { started, markStarted };
};
