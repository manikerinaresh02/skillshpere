import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { LearningPath } from '../../components/dashboard/LearningPath';
import { clearResourceCache } from '@/services/learning';
import { clearMarketCache } from '@/services/marketData';
import { renderWithProviders } from '../../test/renderWithProviders';
import { resetMockData, setTableRows, signInTestUser, writes } from '../../test/supabaseMock';
import { resourceRows } from '../../test/fixtures';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const item = (resourceId: string, status: string, progress: number, updatedAt: string) => ({
  user_id: 'user-1', resource_id: resourceId, status, progress, started_at: '2026-11-01T00:00:00Z',
  completed_at: status === 'completed' ? '2026-12-01T00:00:00Z' : null, updated_at: updatedAt,
});

beforeEach(() => {
  jest.clearAllMocks();
  resetMockData();
  clearResourceCache();
  clearMarketCache();
  signInTestUser({ interests: 'React' });
  setTableRows('learning_resources', resourceRows);
});

const entry = (title: string) => {
  const card = screen.getByRole('heading', { name: title }).closest('[data-testid="learning-item"]');
  if (!card) throw new Error(`No item "${title}"`);
  return within(card as HTMLElement);
};

describe('LearningPath', () => {
  it('points to recommendations when the path is empty', async () => {
    renderWithProviders(<LearningPath />);
    expect(await screen.findByText('Your learning path is empty')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse recommendations' })).toHaveAttribute('href', '/dashboard?tab=ai');
  });

  describe('with items', () => {
    beforeEach(() => {
      setTableRows('user_learning_items', [
        item('react-learn', 'completed', 100, '2026-12-01T00:00:00Z'),
        item('react-escape-hatches', 'in_progress', 40, '2026-12-05T00:00:00Z'),
        item('react-ts-cheatsheet', 'planned', 0, '2026-12-04T00:00:00Z'),
      ]);
      setTableRows('learning_activity', [
        { id: 'a1', resource_id: 'react-escape-hatches', skill: 'react', kind: 'study', minutes: 90, occurred_at: '2026-12-05T10:00:00Z' },
        { id: 'a2', resource_id: null, skill: 'react', kind: 'assessment', minutes: 5, occurred_at: '2026-12-05T11:00:00Z' },
      ]);
    });

    it('groups items by status with progress and logged time', async () => {
      renderWithProviders(<LearningPath />);
      await screen.findByText('My Learning Path');
      expect(within(screen.getByRole('region', { name: 'In Progress' })).getByText('React Escape Hatches')).toBeInTheDocument();
      expect(within(screen.getByRole('region', { name: 'Up Next' })).getByText('React TypeScript Cheatsheet')).toBeInTheDocument();
      expect(within(screen.getByRole('region', { name: 'Completed' })).getByText('Learn React')).toBeInTheDocument();
      expect(entry('React Escape Hatches').getByText('40%')).toBeInTheDocument();
      expect(entry('React Escape Hatches').getByText('1.5h logged')).toBeInTheDocument();
      // 12h done + 40% of 5h, out of 12 + 5 + 4 hours.
      expect(screen.getByText('67%')).toBeInTheDocument();
      expect(screen.getByText('1.5h')).toBeInTheDocument();
    });

    it('starts, completes, reopens and removes items', async () => {
      renderWithProviders(<LearningPath />);
      await screen.findByText('My Learning Path');

      fireEvent.click(entry('React TypeScript Cheatsheet').getByRole('button', { name: 'Start' }));
      await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
        table: 'user_learning_items', method: 'update', payload: { status: 'in_progress' },
        filters: [['user_id', 'user-1'], ['resource_id', 'react-ts-cheatsheet']],
      })));

      fireEvent.click(entry('React Escape Hatches').getByRole('button', { name: 'Mark complete' }));
      await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({ method: 'update', payload: { status: 'completed' } })));

      fireEvent.click(entry('Learn React').getByRole('button', { name: 'Reopen' }));
      await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({ method: 'update', payload: { status: 'in_progress', progress: 90 } })));

      fireEvent.click(entry('Learn React').getByRole('button', { name: 'Remove Learn React' }));
      await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({ table: 'user_learning_items', method: 'delete' })));
    });

    it('logs time and progress', async () => {
      renderWithProviders(<LearningPath />);
      await screen.findByText('My Learning Path');
      fireEvent.click(entry('React Escape Hatches').getByRole('button', { name: 'Log time' }));

      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByLabelText('Progress (%)')).toHaveValue(40);
      fireEvent.change(within(dialog).getByLabelText('Minutes spent'), { target: { value: '45' } });
      fireEvent.change(within(dialog).getByLabelText('Progress (%)'), { target: { value: '100' } });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

      await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
        table: 'learning_activity', method: 'insert',
        payload: expect.objectContaining({ user_id: 'user-1', minutes: 45, resource_id: 'react-escape-hatches', skill: 'react', kind: 'study' }),
      })));
      // Reaching 100% completes the item.
      expect(writes).toContainEqual(expect.objectContaining({ method: 'update', payload: { progress: 100, status: 'completed' } }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('rejects invalid minutes', async () => {
      const { toast } = jest.requireMock('sonner');
      renderWithProviders(<LearningPath />);
      await screen.findByText('My Learning Path');
      fireEvent.click(entry('React Escape Hatches').getByRole('button', { name: 'Log time' }));
      const dialog = await screen.findByRole('dialog');
      const minutes = within(dialog).getByLabelText('Minutes spent') as HTMLInputElement;
      fireEvent.change(minutes, { target: { value: '0' } });
      // The browser's own validation stops the form...
      expect(minutes.validity.valid).toBe(false);
      // ...and the component checks again if the form is submitted anyway.
      fireEvent.submit(minutes.closest('form')!);
      expect(toast.error).toHaveBeenCalledWith('Enter between 1 and 1440 minutes.');
      expect(writes.find(w => w.table === 'learning_activity')).toBeUndefined();
    });
  });
});
