import { render, screen, fireEvent } from '@testing-library/react';
import { Achievements } from '../../components/gamification/Achievements';

// Achievements renders built-in sample achievements and stats rather than
// calling the gamification service, so these tests check the real output.

const renderLoaded = async () => {
  render(<Achievements />);
  await screen.findByRole('heading', { name: 'First Steps' });
};

// The category filters are clickable badges rather than buttons.
const filterTab = (label: string) => screen.getByText(label, { selector: 'span' });

const statValue = (label: string) => screen.getByText(label).previousElementSibling;

const achievementTitles = () =>
  ['First Steps', 'Learning Streak', 'Skill Master', 'Social Butterfly'].filter((name) =>
    screen.queryByRole('heading', { name })
  );

describe('Achievements Component', () => {
  it('renders the user progress summary', async () => {
    await renderLoaded();

    expect(screen.getByText('Your Progress')).toBeInTheDocument();
    expect(statValue('Level')).toHaveTextContent('8');
    expect(statValue('Total Points')).toHaveTextContent('425');
    expect(statValue('Day Streak')).toHaveTextContent('12');
    expect(screen.getByText('Experience to Next Level')).toBeInTheDocument();
    expect(screen.getByText('Experience to Next Level').parentElement).toHaveTextContent('1200/1400');
  });

  it('renders unlocked, in-progress and completion counts', async () => {
    await renderLoaded();

    expect(statValue('Unlocked')).toHaveTextContent('2');
    expect(statValue('In Progress')).toHaveTextContent('2');
    expect(statValue('Completion')).toHaveTextContent('50%');
  });

  it('renders every achievement by default', async () => {
    await renderLoaded();

    expect(achievementTitles()).toEqual(['First Steps', 'Learning Streak', 'Skill Master', 'Social Butterfly']);
  });

  it('shows unlock dates for unlocked achievements only', async () => {
    await renderLoaded();

    expect(screen.getByText(`Unlocked ${new Date('2024-01-15T10:00:00Z').toLocaleDateString()}`)).toBeInTheDocument();
    expect(screen.getAllByText(/^Unlocked \d/)).toHaveLength(2);
  });

  it('shows progress and requirements for locked achievements', async () => {
    await renderLoaded();

    const card = screen.getByRole('heading', { name: 'Skill Master' }).closest('.glass-card') as HTMLElement;
    expect(card).toHaveTextContent('60/100');
    expect(card).toHaveTextContent('3/5');
    expect(card).toHaveTextContent('200');
    expect(card).toHaveTextContent('epic');
    expect(card).not.toHaveTextContent('Unlocked');
  });

  it('filters achievements by category', async () => {
    await renderLoaded();

    fireEvent.click(filterTab('Social'));
    expect(achievementTitles()).toEqual(['Social Butterfly']);

    fireEvent.click(filterTab('Streak'));
    expect(achievementTitles()).toEqual(['Learning Streak']);

    fireEvent.click(filterTab('All'));
    expect(achievementTitles()).toHaveLength(4);
  });

  it('shows an empty state for a category with no achievements', async () => {
    await renderLoaded();

    fireEvent.click(filterTab('Milestone'));
    expect(achievementTitles()).toEqual([]);
    expect(screen.getByText('No achievements found')).toBeInTheDocument();
    expect(screen.getByText('No milestone achievements available')).toBeInTheDocument();
  });
});
