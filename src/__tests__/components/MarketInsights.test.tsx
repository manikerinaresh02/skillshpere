import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MarketInsights } from '../../components/dashboard/MarketInsights';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader';
import { supabase } from '@/integrations/supabase/client';
import { clearMarketCache } from '@/services/marketData';
import { clearResourceCache } from '@/services/learning';
import { renderWithProviders } from '../../test/renderWithProviders';
import { resetMockData, setTableRows, signInTestUser, writes } from '../../test/supabaseMock';
import { sampleSnapshot } from '../../test/fixtures';
import { useAuth } from '@/contexts/AuthContext';

const invoke = supabase.functions.invoke as jest.Mock;

beforeAll(() => {
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture || (() => false);
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture || (() => {});
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => {});
});

beforeEach(() => {
  jest.clearAllMocks();
  resetMockData();
  clearMarketCache();
  clearResourceCache();
  signInTestUser({ interests: 'React,Python' });
  invoke.mockResolvedValue({ data: sampleSnapshot(), error: null });
});

const card = (title: string) => {
  const element = screen.getByText(title).closest('.glass-card');
  if (!element) throw new Error(`No card for "${title}"`);
  return within(element as HTMLElement);
};

const renderLoaded = async () => {
  renderWithProviders(<MarketInsights />);
  await screen.findByText('IT job ads');
};

describe('MarketInsights', () => {
  it('asks the market-data function for the user\'s skills and country', async () => {
    await renderLoaded();
    expect(invoke).toHaveBeenCalledWith('market-data', { body: { country: 'us', skills: ['react', 'python'] } });
  });

  it('shows live overview numbers', async () => {
    await renderLoaded();
    expect(card('IT job ads').getByText('152.3K')).toBeInTheDocument();
    expect(card('IT job ads').getByText('+4.2% in 30 days')).toBeInTheDocument();
    expect(card('Average advertised salary').getByText('$118.5K')).toBeInTheDocument();
    expect(card('Jobs matching your skills').getByText('5.3K')).toBeInTheDocument();
    expect(card('Top hiring company').getAllByText('Acme Corp').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Jobs by Adzuna' })).toHaveAttribute('href', 'https://www.adzuna.com');
  });

  it('lists the latest matching jobs with links to the ads', async () => {
    await renderLoaded();
    const jobs = card('Latest jobs matching your skills');
    expect(jobs.getByText('Senior React Engineer')).toBeInTheDocument();
    expect(jobs.getByText('Austin, Texas')).toBeInTheDocument();
    expect(jobs.getByText('$130K – $160K')).toBeInTheDocument();
    expect(jobs.getByText('Company not listed')).toBeInTheDocument();
    expect(jobs.getByText('estimated by Adzuna')).toBeInTheDocument();
    const links = jobs.getAllByRole('link', { name: /view job/i });
    expect(links[0]).toHaveAttribute('href', 'https://www.adzuna.com/details/1');
    expect(links[0]).toHaveAttribute('target', '_blank');
  });

  it('shows the skills in demand, marking the user\'s own', async () => {
    await renderLoaded();
    const cards = screen.getAllByTestId('skill-demand-card');
    expect(cards).toHaveLength(4);
    const python = within(cards[0]);
    expect(python.getByText('Python')).toBeInTheDocument();
    expect(python.getByText('Your skill')).toBeInTheDocument();
    expect(python.getByText('41,000')).toBeInTheDocument();
    expect(python.getByText('$125,000')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Not enough history yet')).toBeInTheDocument();
    expect(within(cards[2]).getByText('-1.5% in 30 days')).toBeInTheDocument();
    expect(card('Top hiring companies').getByText('410')).toBeInTheDocument();
  });

  it('shows each chart as a table and filters skills', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'Show table' }));
    const trends = card('Market trends');
    expect(trends.getByRole('cell', { name: 'Python' })).toBeInTheDocument();
    expect(trends.getByRole('cell', { name: '41,000' })).toBeInTheDocument();

    fireEvent.change(trends.getByLabelText('Search skills'), { target: { value: 'dock' } });
    expect(trends.queryByRole('cell', { name: 'Python' })).not.toBeInTheDocument();
    expect(trends.getByRole('cell', { name: 'Docker' })).toBeInTheDocument();

    fireEvent.click(trends.getByRole('button', { name: 'Salary ranges' }));
    expect(trends.getByRole('cell', { name: '$120,000' })).toBeInTheDocument();

    fireEvent.click(trends.getByRole('button', { name: 'Salary trends' }));
    expect(trends.getByRole('cell', { name: '$124,000' })).toBeInTheDocument();

    fireEvent.click(trends.getByRole('button', { name: 'Job trends' }));
    expect(trends.getByRole('cell', { name: '40,500' })).toBeInTheDocument();
  });

  it('explains when the job-count history is too short to chart', async () => {
    invoke.mockResolvedValue({ data: sampleSnapshot({ skills: sampleSnapshot().skills.map(s => ({ ...s, history: [] })) }), error: null });
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'Job trends' }));
    expect(screen.getByText(/The trend appears once there are two days of data/)).toBeInTheDocument();
  });

  it('notes skills that are still being fetched', async () => {
    invoke.mockResolvedValue({ data: sampleSnapshot({ pending: ['go', 'rust'] }), error: null });
    await renderLoaded();
    expect(screen.getByText(/Still collecting data for 2 skills/)).toBeInTheDocument();
  });

  it('explains how to set up live data when the function is not configured', async () => {
    invoke.mockResolvedValue({ data: null, error: { message: 'Edge Function returned a non-2xx status code', context: { json: async () => ({ error: 'not_configured' }) } } });
    renderWithProviders(<MarketInsights />);
    expect(await screen.findByText("Live market data isn't set up yet")).toBeInTheDocument();
  });

  it('offers a retry when the data is unavailable', async () => {
    invoke.mockResolvedValueOnce({ data: null, error: new Error('Failed to fetch') });
    renderWithProviders(<MarketInsights />);
    expect(await screen.findByText("Couldn't load market data")).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('IT job ads')).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it('saves a new country and reloads the data for it', async () => {
    await renderLoaded();
    const trigger = screen.getByRole('combobox', { name: 'Job market country' });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: 'United Kingdom' }));

    await waitFor(() => expect(invoke).toHaveBeenCalledWith('market-data', { body: { country: 'gb', skills: ['react', 'python'] } }));
    const saved = writes.find(w => w.table === 'profiles');
    expect(saved?.payload).toMatchObject({ preferences: expect.objectContaining({ marketCountry: 'gb' }) });
  });
});

describe('DashboardHeader stats', () => {
  const Header = () => {
    const { user } = useAuth();
    return <DashboardHeader user={user} />;
  };

  it('shows matching jobs, salary for the user\'s skills and logged learning time', async () => {
    const now = Date.now();
    setTableRows('learning_activity', [
      { id: 'a1', resource_id: null, skill: 'react', kind: 'study', minutes: 90, occurred_at: new Date(now - 60 * 60 * 1000).toISOString() },
      { id: 'a2', resource_id: null, skill: 'python', kind: 'study', minutes: 60, occurred_at: new Date(now - 20 * 24 * 60 * 60 * 1000).toISOString() },
    ]);
    renderWithProviders(<Header />);

    expect(await screen.findByText('5.3K')).toBeInTheDocument();
    // Mean of React ($121,000) and Python ($125,000).
    expect(screen.getByText('$123K')).toBeInTheDocument();
    expect(await screen.findByText('2.5h')).toBeInTheDocument();
    expect(screen.getByText('1.5h this week')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument(); // skills tracked
  });
});
