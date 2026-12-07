import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Achievements } from '../../components/gamification/Achievements';
import { clearResourceCache } from '@/services/learning';
import { buildStats, evaluateAchievements, levelFor, longestStreak } from '@/services/achievements';
import { renderWithProviders } from '../../test/renderWithProviders';
import { emitChange, resetMockData, setTableRows, signInTestUser, writes } from '../../test/supabaseMock';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const daysAgo = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

const activity = (days: number, minutes: number) => ({
  id: `a${days}`, resource_id: null, skill: 'react', kind: 'study', minutes, occurred_at: daysAgo(days),
});

beforeEach(() => {
  jest.clearAllMocks();
  resetMockData();
  clearResourceCache();
  signInTestUser({ interests: 'React' });
});

const achievement = (title: string) => {
  const element = screen.getAllByTestId('achievement-card').find(c => within(c).queryByRole('heading', { name: title }));
  if (!element) throw new Error(`No achievement "${title}"`);
  return within(element);
};

describe('achievement rules', () => {
  it('finds the longest run of learning days', () => {
    const items = [0, 1, 2, 5, 6].map(d => ({ id: `${d}`, resourceId: null, skill: null, kind: 'study' as const, minutes: 10, occurredAt: daysAgo(d) }));
    expect(longestStreak(items)).toBe(3);
    expect(longestStreak([])).toBe(0);
  });

  it('keeps an unlocked achievement unlocked and adds the milestone', () => {
    const stats = buildStats({ items: [], activity: [], results: [] }, {
      groupsJoined: 0, groupsCreated: 0, messagesSent: 0, sessionsJoined: 0, sessionsHosted: 0,
    });
    const list = evaluateAchievements(stats, new Map([['finisher', '2026-11-01T00:00:00Z']]));
    expect(list.find(a => a.id === 'finisher')).toMatchObject({ reached: true, current: 0, unlockedAt: '2026-11-01T00:00:00Z' });
    expect(list[list.length - 1]).toMatchObject({ id: 'all-rounder', current: 1, reached: false });
  });

  it('turns points into levels', () => {
    expect(levelFor(0)).toEqual({ level: 1, pointsIntoLevel: 0, pointsPerLevel: 250 });
    expect(levelFor(620)).toEqual({ level: 3, pointsIntoLevel: 120, pointsPerLevel: 250 });
  });
});

describe('Achievements', () => {
  it('starts with everything locked for a new user', async () => {
    renderWithProviders(<Achievements />);
    expect(await screen.findByText('Your Progress')).toBeInTheDocument();
    expect(screen.getByText('0/20')).toBeInTheDocument();
    expect(achievement('Finisher').getByText('0/1 completed')).toBeInTheDocument();
    expect(screen.queryByText(/^Unlocked /)).not.toBeInTheDocument();
    expect(writes).toHaveLength(0);
  });

  describe('with activity', () => {
    beforeEach(() => {
      setTableRows('user_learning_items', [
        { user_id: 'user-1', resource_id: 'react-learn', status: 'completed', progress: 100, started_at: daysAgo(10), completed_at: daysAgo(2), updated_at: daysAgo(2) },
        { user_id: 'user-1', resource_id: 'react-escape-hatches', status: 'in_progress', progress: 30, started_at: daysAgo(3), completed_at: null, updated_at: daysAgo(1) },
      ]);
      setTableRows('learning_activity', [activity(0, 30), activity(1, 20), activity(2, 15)]);
      setTableRows('skill_assessment_results', [
        { id: 'r1', assessment_id: 'react', skill: 'react', score: 83, correct_answers: 5, total_questions: 6, time_taken_seconds: 200, proficiency: 'advanced', completed_at: daysAgo(1) },
      ]);
      setTableRows('study_group_members', [{ group_id: 'g1', role: 'admin' }]);
      setTableRows('user_achievements', [{ achievement_id: 'first-steps', unlocked_at: '2026-11-01T12:00:00Z' }]);
    });

    it('works out progress from real data and saves new unlocks', async () => {
      const { toast } = jest.requireMock('sonner');
      renderWithProviders(<Achievements />);
      await screen.findByText('Your Progress');

      // Already saved: keeps its original date.
      expect(achievement('First Steps').getByText(`Unlocked ${new Date('2026-11-01T12:00:00Z').toLocaleDateString()}`)).toBeInTheDocument();
      expect(achievement('First Hour').getByText('60/60 minutes')).toBeInTheDocument();
      expect(achievement('Deep Diver').getByText('65/600 minutes')).toBeInTheDocument();
      expect(achievement('On a Roll').getByText('3/3 days')).toBeInTheDocument();
      expect(achievement('Expert').getByText('83/90 % best score')).toBeInTheDocument();

      await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({ table: 'user_achievements', method: 'upsert' })));
      const saved = (writes.find(w => w.table === 'user_achievements')!.payload as { achievement_id: string }[]).map(r => r.achievement_id);
      expect(saved.sort()).toEqual(['finisher', 'first-hour', 'founder', 'sharp', 'streak-3', 'team-player', 'tested']);
      expect(toast.success).toHaveBeenCalledWith('You unlocked 7 achievements!');

      // 8 unlocked: 25+50+25+50+100+50+25+75 points.
      expect(await screen.findByText('8/20')).toBeInTheDocument();
      expect(screen.getByText('Total Points').previousElementSibling).toHaveTextContent('400');
      expect(screen.getByText('Day Streak').previousElementSibling).toHaveTextContent('3');
      expect(screen.getByText('Level').previousElementSibling).toHaveTextContent('2');
    });

    it('filters by category', async () => {
      renderWithProviders(<Achievements />);
      await screen.findByText('Your Progress');
      fireEvent.click(screen.getByRole('button', { name: 'Social' }));
      expect(screen.getByRole('button', { name: 'Social' })).toHaveAttribute('aria-pressed', 'true');
      const titles = screen.getAllByTestId('achievement-card').map(c => c.querySelector('h3')?.textContent);
      expect(titles).toEqual(['Team Player', 'Social Butterfly', 'Founder', 'Conversation Starter', 'Live Learner', 'Host']);
    });

    it('updates when the user joins a session elsewhere', async () => {
      renderWithProviders(<Achievements />);
      await screen.findByText('Your Progress');
      expect(achievement('Live Learner').getByText('0/1 sessions')).toBeInTheDocument();
      setTableRows('live_session_participants', [{ session_id: 's1', role: 'participant' }]);
      act(() => emitChange('live_session_participants', 'INSERT', { session_id: 's1', user_id: 'user-1', role: 'participant' }));
      expect(await achievement('Live Learner').findByText('1/1 sessions')).toBeInTheDocument();
    });
  });
});
