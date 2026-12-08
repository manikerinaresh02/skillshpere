import { fireEvent, screen, within } from '@testing-library/react';
import { LearningAnalytics } from '../../components/analytics/LearningAnalytics';
import { clearResourceCache } from '@/services/learning';
import { clearMarketCache } from '@/services/marketData';
import { renderWithProviders } from '../../test/renderWithProviders';
import { resetMockData, setTableRows, signInTestUser } from '../../test/supabaseMock';

beforeAll(() => {
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture || (() => false);
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture || (() => {});
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => {});
});

const daysAgo = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

beforeEach(() => {
  jest.clearAllMocks();
  resetMockData();
  clearResourceCache();
  clearMarketCache();
  signInTestUser({ interests: 'React,Python,Kubernetes' });
});

const card = (title: string) => {
  const element = screen.getByText(title).closest('.glass-card');
  if (!element) throw new Error(`No card for "${title}"`);
  return within(element as HTMLElement);
};

describe('LearningAnalytics', () => {
  it('guides new users when there is no activity', async () => {
    renderWithProviders(<LearningAnalytics />);
    expect(await screen.findByText('No learning activity yet')).toBeInTheDocument();
    expect(screen.getByText('0h')).toBeInTheDocument();
    expect(screen.getByText('0 days')).toBeInTheDocument();
  });

  describe('with activity', () => {
    beforeEach(() => {
      setTableRows('learning_activity', [
        { id: 'a1', resource_id: null, skill: 'react', kind: 'study', minutes: 60, occurred_at: daysAgo(0) },
        { id: 'a2', resource_id: null, skill: 'python', kind: 'study', minutes: 30, occurred_at: daysAgo(1) },
        { id: 'a3', resource_id: null, skill: 'react', kind: 'assessment', minutes: 6, occurred_at: daysAgo(1, 12) },
        { id: 'a4', resource_id: null, skill: 'python', kind: 'study', minutes: 120, occurred_at: daysAgo(45) },
      ]);
      setTableRows('skill_assessment_results', [
        { id: 'r2', assessment_id: 'react', skill: 'react', score: 83, correct_answers: 5, total_questions: 6, time_taken_seconds: 300, proficiency: 'advanced', completed_at: daysAgo(1, 12) },
        { id: 'r1', assessment_id: 'react', skill: 'react', score: 50, correct_answers: 3, total_questions: 6, time_taken_seconds: 300, proficiency: 'intermediate', completed_at: daysAgo(5) },
        { id: 'r0', assessment_id: 'python', skill: 'python', score: 33, correct_answers: 2, total_questions: 6, time_taken_seconds: 300, proficiency: 'beginner', completed_at: daysAgo(60) },
      ]);
      setTableRows('user_learning_items', [
        { user_id: 'user-1', resource_id: 'react-learn', status: 'completed', progress: 100, started_at: daysAgo(10), completed_at: daysAgo(2), updated_at: daysAgo(2) },
      ]);
    });

    it('summarises the last 30 days', async () => {
      renderWithProviders(<LearningAnalytics />);
      await screen.findByText('1.6h');
      expect(screen.getByText('2 days')).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument(); // items completed
      expect(screen.getByText('67%')).toBeInTheDocument(); // (83 + 50) / 2
      expect(screen.getByText('Average score (2 assessments)')).toBeInTheDocument();
      expect(screen.getByText('2 active days in this period.')).toBeInTheDocument();
    });

    it('shows score changes, time by skill and skill gaps', async () => {
      renderWithProviders(<LearningAnalytics />);
      await screen.findByText('1.6h');
      const scores = card('Assessment scores');
      expect(scores.getByText('83%')).toBeInTheDocument();
      expect(scores.getByText('+33 pts')).toBeInTheDocument();

      const time = card('Time by skill');
      expect(time.getByText('React')).toBeInTheDocument();
      expect(time.getByText('1.1h')).toBeInTheDocument();

      const gaps = screen.getAllByTestId('skill-gap').map(gap => gap.textContent);
      expect(gaps).toHaveLength(2);
      expect(gaps[0]).toContain('Kubernetes');
      expect(gaps[0]).toContain('No assessment for this skill yet.');
      expect(gaps[1]).toContain('Python');
      expect(gaps[1]).toContain('33%');
      expect(gaps[1]).toContain('47 pts');
    });

    it('changes the time range', async () => {
      renderWithProviders(<LearningAnalytics />);
      await screen.findByText('1.6h');
      const trigger = screen.getByRole('combobox', { name: 'Time range' });
      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      fireEvent.click(await screen.findByRole('option', { name: '90 days' }));
      expect(await screen.findByText('3.6h')).toBeInTheDocument();
      expect(screen.getByText('Average score (3 assessments)')).toBeInTheDocument();
    });

    it('shows the data as tables', async () => {
      renderWithProviders(<LearningAnalytics />);
      await screen.findByText('1.6h');
      fireEvent.click(screen.getByRole('button', { name: 'Show tables' }));
      const minutes = card('Minutes learned per day');
      expect(minutes.getByRole('cell', { name: '60' })).toBeInTheDocument();
      expect(minutes.getByRole('cell', { name: '36' })).toBeInTheDocument();
    });
  });
});
