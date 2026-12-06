import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { LearningRecommendations } from '../../components/ai/LearningRecommendations';
import { supabase } from '@/integrations/supabase/client';
import { clearMarketCache } from '@/services/marketData';
import { clearResourceCache } from '@/services/learning';
import { renderWithProviders } from '../../test/renderWithProviders';
import { resetMockData, setTableRows, signInTestUser, writes } from '../../test/supabaseMock';
import { resourceRows, sampleSnapshot } from '../../test/fixtures';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const invoke = supabase.functions.invoke as jest.Mock;

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
};

beforeEach(() => {
  jest.clearAllMocks();
  resetMockData();
  clearMarketCache();
  clearResourceCache();
  signInTestUser({ interests: 'React' });
  setTableRows('learning_resources', resourceRows);
  invoke.mockResolvedValue({ data: sampleSnapshot(), error: null });
  jest.spyOn(window, 'open').mockImplementation(() => null);
});

afterEach(() => {
  jest.restoreAllMocks();
});

const renderLoaded = async () => {
  renderWithProviders(
    <Routes>
      <Route path="/" element={<LearningRecommendations />} />
      <Route path="*" element={<LocationProbe />} />
    </Routes>,
  );
  await screen.findByText(/Picked for your skills \(React\)/);
  await waitFor(() => expect(screen.getAllByTestId('recommendation-card').length).toBeGreaterThan(0));
  // Wait for market data to be folded in.
  await screen.findAllByText(/open React jobs in United States/);
};

const recCard = (title: string) => {
  const card = screen.getByText(title, { selector: 'h3' }).closest('[data-testid="recommendation-card"]');
  if (!card) throw new Error(`No card for "${title}"`);
  return within(card as HTMLElement);
};

describe('LearningRecommendations', () => {
  it('recommends catalog resources for the user\'s skills with reasons from real data', async () => {
    await renderLoaded();
    const titles = screen.getAllByTestId('recommendation-card').map(card => card.querySelector('h3')?.textContent);
    expect(titles).toEqual(expect.arrayContaining(['Learn React', 'React Escape Hatches', 'The TypeScript Handbook']));
    expect(titles).not.toContain('The Python Tutorial');

    const card = recCard('React Escape Hatches');
    expect(card.getByText('You track React.')).toBeInTheDocument();
    expect(card.getByText('23,000 open React jobs in United States, average advertised salary $121,000.')).toBeInTheDocument();
    expect(card.getByText('$121,000')).toBeInTheDocument();
    expect(card.getByText('5h')).toBeInTheDocument();
    expect(card.getByRole('link', { name: 'Open React Escape Hatches' })).toHaveAttribute('href', 'https://react.dev/learn/escape-hatches');
  });

  it('filters by type', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: /project/ }));
    const titles = screen.getAllByTestId('recommendation-card').map(card => card.querySelector('h3')?.textContent);
    expect(titles).toEqual(['Type Challenges']);

    fireEvent.click(screen.getByRole('button', { name: /course/ }));
    expect(screen.getAllByTestId('recommendation-card').map(card => card.querySelector('h3')?.textContent)).toEqual(['Learn React']);

    fireEvent.click(screen.getByRole('button', { name: /all/ }));
    expect(screen.getAllByTestId('recommendation-card').length).toBeGreaterThan(2);
  });

  it('saves helpful feedback and hides resources marked not helpful', async () => {
    await renderLoaded();
    fireEvent.click(recCard('Learn React').getByRole('button', { name: 'Helpful' }));
    expect(recCard('Learn React').getByRole('button', { name: 'Helpful' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
      table: 'recommendation_feedback', method: 'upsert', payload: { user_id: 'user-1', resource_id: 'react-learn', helpful: true },
    })));

    fireEvent.click(recCard('React Escape Hatches').getByRole('button', { name: 'Not helpful' }));
    await waitFor(() => expect(screen.queryByText('React Escape Hatches', { selector: 'h3' })).not.toBeInTheDocument());
    expect(writes).toContainEqual(expect.objectContaining({ table: 'recommendation_feedback', payload: expect.objectContaining({ resource_id: 'react-escape-hatches', helpful: false }) }));
  });

  it('starts a resource: opens it and adds it to the learning path', async () => {
    await renderLoaded();
    fireEvent.click(recCard('Learn React').getByRole('button', { name: 'Start Learning' }));
    expect(window.open).toHaveBeenCalledWith('https://react.dev/learn', '_blank', 'noopener,noreferrer');
    await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
      table: 'user_learning_items', method: 'upsert', payload: [{ user_id: 'user-1', resource_id: 'react-learn', status: 'in_progress' }],
    })));
  });

  it('shows "Continue" for resources already on the learning path', async () => {
    setTableRows('user_learning_items', [{ user_id: 'user-1', resource_id: 'react-learn', status: 'in_progress', progress: 40, started_at: '2026-12-01T00:00:00Z', completed_at: null, updated_at: '2026-12-01T00:00:00Z' }]);
    await renderLoaded();
    fireEvent.click(recCard('Learn React').getByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/dashboard?tab=learning');
    expect(window.open).not.toHaveBeenCalled();
  });

  it('suggests learning paths and adds every step when one is started', async () => {
    await renderLoaded();
    const paths = screen.getAllByTestId('learning-path-card');
    expect(paths.length).toBeGreaterThan(0);
    const react = within(paths[0]);
    expect(react.getByText('React: from intermediate to advanced')).toBeInTheDocument();
    expect(react.getByText('0 of 2 done')).toBeInTheDocument();

    fireEvent.click(react.getByRole('button', { name: 'Start Path' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/dashboard?tab=learning'));
    const saved = writes.find(w => w.table === 'user_learning_items');
    expect(saved?.payload).toEqual([
      { user_id: 'user-1', resource_id: 'react-ts-cheatsheet', status: 'in_progress' },
      { user_id: 'user-1', resource_id: 'react-escape-hatches', status: 'planned' },
    ]);
  });

  it('still recommends from skills when market data is unavailable', async () => {
    invoke.mockResolvedValue({ data: null, error: new Error('offline') });
    renderWithProviders(<LearningRecommendations />);
    expect(await screen.findByText(/Live market data is unavailable/)).toBeInTheDocument();
    expect(screen.getAllByTestId('recommendation-card').length).toBeGreaterThan(0);
  });

  it('asks for skills when none are tracked', async () => {
    resetMockData();
    signInTestUser({ interests: null });
    setTableRows('learning_resources', resourceRows);
    renderWithProviders(<LearningRecommendations />);
    expect(await screen.findByText(/to get recommendations for you/)).toBeInTheDocument();
    // In-demand beginner picks still appear.
    expect(await screen.findByText('The Python Tutorial', { selector: 'h3' })).toBeInTheDocument();
  });
});
