import { render, screen, within, fireEvent } from '@testing-library/react';
import { MarketInsights } from '../../components/dashboard/MarketInsights';

// MarketInsights renders its own built-in sample data, so these tests check
// what the component actually shows rather than mocking a service it does not use.

const section = (title: string) => {
  const card = screen.getByText(title).closest('.glass-card');
  if (!card) throw new Error(`No card found for section "${title}"`);
  return within(card as HTMLElement);
};

describe('MarketInsights Component', () => {
  it('renders the market overview cards', async () => {
    render(<MarketInsights />);

    expect(await screen.findByText('Active Jobs')).toBeInTheDocument();
    expect(screen.getByText('2.3K')).toBeInTheDocument();
    expect(screen.getByText('Avg. Salary')).toBeInTheDocument();
    expect(screen.getByText('$92K')).toBeInTheDocument();
    expect(screen.getByText('Growth Rate')).toBeInTheDocument();
    expect(screen.getByText('Companies')).toBeInTheDocument();
    expect(screen.getByText('450+')).toBeInTheDocument();
  });

  it('renders the trending jobs section', async () => {
    render(<MarketInsights />);
    await screen.findByText('Trending Jobs');

    const jobs = section('Trending Jobs');
    expect(jobs.getByText('Senior React Developer')).toBeInTheDocument();
    expect(jobs.getByText('TechCorp')).toBeInTheDocument();
    expect(jobs.getByText('San Francisco, CA')).toBeInTheDocument();
    expect(jobs.getByText('Frontend Development')).toBeInTheDocument();
    expect(jobs.getByText('$115,000')).toBeInTheDocument();
    expect(jobs.getByText('+15.2%')).toBeInTheDocument();
  });

  it('renders the top skills in demand section with trending badges', async () => {
    render(<MarketInsights />);
    await screen.findByText('Top Skills in Demand');

    const skills = section('Top Skills in Demand');
    for (const name of ['React', 'Node.js', 'Python', 'AWS']) {
      expect(skills.getByText(name)).toBeInTheDocument();
    }
    // Every sample skill is rising, so each one gets a badge.
    expect(skills.getAllByText('Trending')).toHaveLength(4);
    expect(skills.getByText('95%')).toBeInTheDocument();
    expect(skills.getByText('+12.5%')).toBeInTheDocument();
  });

  it('renders the salary insights section', async () => {
    render(<MarketInsights />);
    await screen.findByText('Salary Insights');

    const salaries = section('Salary Insights');
    expect(salaries.getByText('React')).toBeInTheDocument();
    expect(salaries.getByText('Frontend Development • Entry Level')).toBeInTheDocument();
    expect(salaries.getByText('$65,000')).toBeInTheDocument();
    expect(salaries.getByText('$95,000 - $130,000')).toBeInTheDocument();
  });

  it('shows skill search only on the Skill Demand chart', async () => {
    render(<MarketInsights />);
    await screen.findByText('Market Trends Visualization');

    expect(screen.queryByPlaceholderText('Search skills...')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Skill Demand' }));
    expect(screen.getByPlaceholderText('Search skills...')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Job Trends' }));
    expect(screen.queryByPlaceholderText('Search skills...')).not.toBeInTheDocument();
  });

  it('shows a no-results message for an unmatched skill search and clears it', async () => {
    render(<MarketInsights />);
    await screen.findByText('Market Trends Visualization');

    fireEvent.click(screen.getByRole('button', { name: 'Skill Demand' }));
    const search = screen.getByPlaceholderText('Search skills...');

    fireEvent.change(search, { target: { value: 'not-a-real-skill' } });
    expect(screen.getByText('No skills found')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
    expect(screen.queryByText('No skills found')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search skills...')).toHaveValue('');
  });
});
