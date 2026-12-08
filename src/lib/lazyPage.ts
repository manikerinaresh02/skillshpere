import { lazy, type ComponentType } from 'react';

const RELOAD_KEY = 'skillsphere:chunk-reload';

/**
 * Loads a page only when it is first visited, so the first visit downloads less.
 *
 * After a new deploy, a tab that was already open may ask for a page file that
 * no longer exists. In that case the page reloads once to pick up the new files
 * instead of crashing.
 */
export const lazyPage = <T extends ComponentType<object>>(load: () => Promise<{ default: T }>) =>
  lazy(async () => {
    try {
      const page = await load();
      sessionStorage.removeItem(RELOAD_KEY);
      return page;
    } catch (err) {
      if (!sessionStorage.getItem(RELOAD_KEY)) {
        sessionStorage.setItem(RELOAD_KEY, '1');
        window.location.reload();
        // Keep showing the loading screen while the page reloads.
        return new Promise<never>(() => {});
      }
      throw err;
    }
  });
