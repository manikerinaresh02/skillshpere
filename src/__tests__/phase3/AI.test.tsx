import { screen, fireEvent } from '@testing-library/react';
import { LearningRecommendations } from '../../components/ai/LearningRecommendations';
import { renderWithProviders } from '../../test/renderWithProviders';

// LearningRecommendations renders built-in sample recommendations rather than
// calling the AI service, so these tests check the real rendered output.

const renderLoaded = async () => {
  renderWithProviders(<LearningRecommendations />);
  await screen.findByText('Advanced React Patterns');
};

const recommendationCard = (title: string) => {
  const card = screen.getByText(title).closest('.glass-card');
  if (!card) throw new Error(`No card for "${title}"`);
  return card as HTMLElement;
};

describe('LearningRecommendations Component', () => {
  it('renders the AI recommendations', async () => {
    await renderLoaded();

    expect(screen.getByText('AI-Powered Recommendations')).toBeInTheDocument();
    expect(screen.getByText('Advanced React Patterns')).toBeInTheDocument();
    expect(screen.getByText('Build a Full-Stack E-commerce App')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Start Learning' })).toHaveLength(2);
  });

  it('shows confidence, time and market value for each recommendation', async () => {
    await renderLoaded();

    const card = recommendationCard('Advanced React Patterns');
    expect(card).toHaveTextContent('95%');
    expect(card).toHaveTextContent('15h');
    expect(card).toHaveTextContent('$120,000');
    expect(card).toHaveTextContent('advanced');
  });

  it('filters recommendations by type', async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'project' }));
    expect(screen.queryByText('Advanced React Patterns')).not.toBeInTheDocument();
    expect(screen.getByText('Build a Full-Stack E-commerce App')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'course' }));
    expect(screen.getByText('Advanced React Patterns')).toBeInTheDocument();
    expect(screen.queryByText('Build a Full-Stack E-commerce App')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'assessment' }));
    expect(screen.queryByRole('button', { name: 'Start Learning' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'all' }));
    expect(screen.getAllByRole('button', { name: 'Start Learning' })).toHaveLength(2);
  });

  it('records helpful and not-helpful feedback', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    await renderLoaded();

    const card = recommendationCard('Advanced React Patterns');
    const thumbsUp = card.querySelector('.lucide-thumbs-up') as Element;
    const thumbsDown = card.querySelector('.lucide-thumbs-down') as Element;

    fireEvent.click(thumbsUp);
    expect(thumbsUp).toHaveClass('text-green-500');
    expect(thumbsDown).not.toHaveClass('text-red-500');

    fireEvent.click(thumbsDown);
    expect(card.querySelector('.lucide-thumbs-down')).toHaveClass('text-red-500');
    expect(card.querySelector('.lucide-thumbs-up')).not.toHaveClass('text-green-500');
  });

  it('displays the recommended learning paths', async () => {
    await renderLoaded();

    expect(screen.getByText('Recommended Learning Paths')).toBeInTheDocument();
    expect(screen.getByText('React to Full-Stack Developer')).toBeInTheDocument();
    expect(screen.getByText('50h')).toBeInTheDocument();
    expect(screen.getByText('Target Skills:')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start Path' })).toBeInTheDocument();
  });
});
