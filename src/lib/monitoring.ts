/**
 * Error tracking with Sentry. It stays off unless VITE_SENTRY_DSN is set, and
 * the Sentry code is only downloaded when it is on.
 *
 * Nothing personal is sent: no IP address, no email, and sign-in tokens are
 * removed from page addresses before an error report leaves the browser.
 */
import { scrubUrl } from './scrubUrl';

type SentryModule = typeof import('@sentry/react');

const DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;

let sentry: Promise<SentryModule | null> | null = null;


export const initMonitoring = () => {
  if (!DSN || sentry) return;
  sentry = import('@sentry/react')
    .then(Sentry => {
      Sentry.init({
        dsn: DSN,
        environment: import.meta.env.MODE,
        // Send no personal data: no automatic user details, cookies, headers or bodies.
        dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
        // Errors only: no performance tracing or session replay.
        tracesSampleRate: 0,
        beforeSend(event) {
          if (event.request?.url) event.request.url = scrubUrl(event.request.url);
          return event;
        },
        beforeBreadcrumb(crumb) {
          if (crumb.data?.from) crumb.data.from = scrubUrl(String(crumb.data.from));
          if (crumb.data?.to) crumb.data.to = scrubUrl(String(crumb.data.to));
          if (crumb.data?.url) crumb.data.url = scrubUrl(String(crumb.data.url));
          return crumb;
        },
      });
      return Sentry;
    })
    .catch(() => null);
};

/** Reports an error caught by the app (for example by an error boundary). */
export const reportError = (error: unknown, context?: Record<string, unknown>) => {
  sentry?.then(Sentry => Sentry?.captureException(error, context ? { extra: context } : undefined));
};

/** Tags reports with the signed-in user's id (never their email), or clears it. */
export const setMonitoringUser = (id: string | null) => {
  sentry?.then(Sentry => Sentry?.setUser(id ? { id } : null));
};
