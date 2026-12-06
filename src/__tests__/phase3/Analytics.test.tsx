import { render, screen, within } from '@testing-library/react';
import { LearningAnalytics } from '../../components/analytics/LearningAnalytics';

// LearningAnalytics renders built-in sample analytics rather than calling the
// analytics service, so these tests check the real rendered output.

const renderLoaded = async () => {
  render(<LearningAnalytics />);
  await screen.findByText('Learning Analytics');
};

const section = (title: string) => {
  const card = screen.getByText(title).closest('.glass-card');
  if (!card) throw new Error(`No card for "${title}"`);
  return within(card as HTMLElement);
};

describe('LearningAnalytics Component', () => {
  it('renders the header and time frame selector', async () => {
    await renderLoaded();

    expect(screen.getByText('Track your learning progress and performance')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveTextContent('30 days');
  });

  it('renders the overview metrics', async () => {
    await renderLoaded();

    expect(screen.getByText('Total Hours')).toBeInTheDocument();
    expect(screen.getByText('Learning Streak')).toBeInTheDocument();
    expect(screen.getByText('Learning Velocity')).toBeInTheDocument();
    expect(screen.getByText('Skills Tracked')).toBeInTheDocument();
    expect(screen.getByText('Total Hours').parentElement).toHaveTextContent('156h');
    expect(screen.getByText('Learning Streak').parentElement).toHaveTextContent('12 days');
    expect(screen.getByText('Learning Velocity').parentElement).toHaveTextContent('8.5x');
    expect(screen.getByText('Skills Tracked').parentElement).toHaveTextContent('2');
  });

  it('renders progress for each tracked skill', async () => {
    await renderLoaded();

    const skills = section('Skills Progress');
    expect(skills.getByText('React Development')).toBeInTheDocument();
    expect(skills.getByText('JavaScript')).toBeInTheDocument();
    expect(skills.getAllByRole('progressbar')).toHaveLength(2);
    expect(skills.getByText('45h spent')).toBeInTheDocument();
    expect(skills.getByText('60h spent')).toBeInTheDocument();
  });

  it('renders performance trends', async () => {
    await renderLoaded();

    const trends = section('Performance Trends');
    expect(trends.getByText('React Development')).toBeInTheDocument();
    expect(trends.getByText('+15.2%')).toBeInTheDocument();
  });

  it('renders skill gaps with priority', async () => {
    await renderLoaded();

    const gaps = section('Skill Gaps');
    expect(gaps.getByText('TypeScript')).toBeInTheDocument();
    expect(gaps.getByText('high priority')).toBeInTheDocument();
    expect(gaps.getByText('40% gap')).toBeInTheDocument();
  });

  it('renders the time distribution by category', async () => {
    await renderLoaded();

    const time = section('Time Distribution');
    expect(time.getByText('Frontend Development')).toBeInTheDocument();
    expect(time.getByText('Backend Development')).toBeInTheDocument();
    expect(time.getByText('Data Science')).toBeInTheDocument();
    expect(time.getByText('80h')).toBeInTheDocument();
    expect(time.getByText('51%')).toBeInTheDocument();
  });
});
