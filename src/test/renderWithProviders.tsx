import { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';

// Renders a component inside the router and auth provider it expects in the app.
export const renderWithProviders = (ui: ReactElement, { route = '/' }: { route?: string } = {}) =>
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{ui}</MemoryRouter>
    </AuthProvider>
  );
