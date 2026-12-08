// Must stay first: fixes the page an email sign-in link landed on before the
// Supabase client reads its tokens.
import './lib/authLanding'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'
import { initMonitoring } from './lib/monitoring'
import './index.css'

// Error tracking (only when VITE_SENTRY_DSN is set).
initMonitoring();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

// If anything below crashes, show a recovery screen instead of a blank page.
const crashScreen = (
  <div className="min-h-screen flex items-center justify-center bg-background p-6 text-center">
    <div className="max-w-md space-y-4">
      <h1 className="text-2xl font-medium text-foreground">Something went wrong</h1>
      <p className="text-muted-foreground">
        SkillSphere hit an unexpected error. Reloading the page usually fixes it.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground"
      >
        Reload page
      </button>
    </div>
  </div>
);

createRoot(rootElement).render(
  <ErrorBoundary fallback={crashScreen}>
    <App />
  </ErrorBoundary>
);
