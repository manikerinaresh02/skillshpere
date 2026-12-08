/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_SUPABASE_PROJECT_ID: string;
  /** Sentry project DSN. Leave unset to turn error tracking off. */
  readonly VITE_SENTRY_DSN?: string;
}
