import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { StudyGroup } from '../../components/collaboration/StudyGroup';
import { LiveSession } from '../../components/collaboration/LiveSession';
import { supabase } from '@/integrations/supabase/client';
import { deleteStudyGroup } from '@/services/collaboration';
import { renderWithProviders } from '../../test/renderWithProviders';
import { emitChange, resetMockData, setPresence, setTableRows, signInTestUser, writes } from '../../test/supabaseMock';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

// Radix Select relies on browser APIs that jsdom does not implement.
beforeAll(() => {
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture || (() => false);
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture || (() => {});
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => {});
});

const profile = (id: string, first: string, last: string, extra: Record<string, unknown> = {}) => ({
  id, first_name: first, last_name: last, username: null, avatar: null, job_title: null, interests: null, ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  resetMockData();
  signInTestUser({ interests: 'React' });
  // The signed-in user's profile must stay first: AuthContext reads the first row.
  setTableRows('profiles', [
    { ...profile('user-1', 'Ada', 'Lovelace'), preferences: {}, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
    profile('user-2', 'Grace', 'Hopper', { job_title: 'Engineer', interests: 'Python,SQL' }),
    profile('user-3', 'Alan', 'Turing'),
  ]);
  jest.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

const card = (testId: string, title: string) => {
  const element = screen.getAllByTestId(testId).find(c => within(c).queryByRole('heading', { name: title }));
  if (!element) throw new Error(`No card "${title}"`);
  return within(element);
};

const chooseOption = async (trigger: HTMLElement, option: string) => {
  trigger.focus();
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: option }));
};

describe('StudyGroup', () => {
  const groups = [
    {
      id: 'g1', name: 'React Club', description: 'Learning React together every week.', category: 'Frontend Development',
      max_members: 3, tags: ['react'], meeting_schedule: 'Tuesdays at 7 PM', next_meeting: null, creator_id: 'user-2',
      created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
    },
    {
      id: 'g2', name: 'Data Crew', description: 'Pandas, SQL and statistics practice.', category: 'Data Science',
      max_members: 10, tags: ['python', 'sql'], meeting_schedule: null, next_meeting: null, creator_id: 'user-3',
      created_at: '2026-11-20T00:00:00Z', updated_at: '2026-11-20T00:00:00Z',
    },
  ];
  const members = [
    { group_id: 'g1', user_id: 'user-2', role: 'admin', joined_at: '2026-12-01T00:00:00Z' },
    { group_id: 'g2', user_id: 'user-3', role: 'admin', joined_at: '2026-11-20T00:00:00Z' },
    { group_id: 'g2', user_id: 'user-1', role: 'member', joined_at: '2026-11-21T00:00:00Z' },
  ];

  beforeEach(() => {
    setTableRows('study_groups', groups);
    setTableRows('study_group_members', members);
  });

  it('lists groups from Supabase with their members', async () => {
    renderWithProviders(<StudyGroup />);
    expect(await screen.findByRole('heading', { name: 'React Club' })).toBeInTheDocument();
    const react = card('group-card', 'React Club');
    expect(react.getByText('1/3 members')).toBeInTheDocument();
    expect(react.getByText('Tuesdays at 7 PM')).toBeInTheDocument();
    expect(react.getByRole('button', { name: 'Join Group' })).toBeEnabled();

    const data = card('group-card', 'Data Crew');
    expect(data.getByText('2/10 members')).toBeInTheDocument();
    expect(data.getByRole('button', { name: /Open Chat/ })).toBeInTheDocument();
    expect(data.getByRole('button', { name: /Leave/ })).toBeInTheDocument();
  });

  it('filters by search and by my groups', async () => {
    renderWithProviders(<StudyGroup />);
    await screen.findByRole('heading', { name: 'React Club' });
    fireEvent.change(screen.getByLabelText('Search groups'), { target: { value: 'sql' } });
    expect(screen.queryByRole('heading', { name: 'React Club' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Data Crew' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search groups'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Only my groups' }));
    expect(screen.getAllByTestId('group-card')).toHaveLength(1);

    fireEvent.change(screen.getByLabelText('Search groups'), { target: { value: 'kotlin' } });
    expect(screen.getByText('No groups match your filters')).toBeInTheDocument();
  });

  it('validates and creates a group', async () => {
    const { toast } = jest.requireMock('sonner');
    renderWithProviders(<StudyGroup />);
    await screen.findByRole('heading', { name: 'React Club' });
    fireEvent.click(screen.getByRole('button', { name: 'Create Group' }));

    fireEvent.change(screen.getByLabelText('Group name *'), { target: { value: 'Go' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Create Group' }).slice(-1)[0]);
    expect(screen.getByRole('alert')).toHaveTextContent('at least 3 characters');
    expect(writes).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Group name *'), { target: { value: 'Go Gophers' } });
    fireEvent.change(screen.getByLabelText('Description *'), { target: { value: 'Learning Go from the tour onwards.' } });
    await chooseOption(screen.getByRole('combobox', { name: 'Category' }), 'Backend Development');
    fireEvent.change(screen.getByLabelText('Tags'), { target: { value: 'Go, backend, go' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Create Group' }).slice(-1)[0]);

    await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
      table: 'study_groups',
      method: 'insert',
      payload: expect.objectContaining({
        name: 'Go Gophers', category: 'Backend Development', max_members: 10, tags: ['go', 'backend'], creator_id: 'user-1',
      }),
    })));
    expect(toast.success).toHaveBeenCalledWith('Created "Go Gophers". You\'re its admin.');
  });

  it('joins a group', async () => {
    renderWithProviders(<StudyGroup />);
    await screen.findByRole('heading', { name: 'React Club' });
    fireEvent.click(card('group-card', 'React Club').getByRole('button', { name: 'Join Group' }));
    // The database now has the membership, so the reload after joining sees it.
    setTableRows('study_group_members', [...members, { group_id: 'g1', user_id: 'user-1', role: 'member', joined_at: '2026-12-06T00:00:00Z' }]);
    await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
      table: 'study_group_members', method: 'insert', payload: { group_id: 'g1', user_id: 'user-1' },
    })));
    // The chat opens, and stays open.
    const room = await screen.findByRole('dialog');
    expect(within(room).getByRole('heading', { name: 'React Club' })).toBeInTheDocument();
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 50)); });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('leaves a group after confirming', async () => {
    renderWithProviders(<StudyGroup />);
    await screen.findByRole('heading', { name: 'Data Crew' });
    fireEvent.click(card('group-card', 'Data Crew').getByRole('button', { name: /Leave/ }));
    expect(window.confirm).toHaveBeenCalledWith('Leave Data Crew?');
    await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
      table: 'study_group_members', method: 'delete', filters: [['group_id', 'g2'], ['user_id', 'user-1']],
    })));
  });

  it('removes a group\'s shared files before deleting it', async () => {
    setTableRows('study_group_messages', [{ file_path: 'g9/user-1/1-notes.txt' }, { file_path: 'g9/user-2/2-slides.pdf' }]);
    await deleteStudyGroup('g9');
    const storageFrom = supabase.storage.from as jest.Mock;
    const removeCalls = storageFrom.mock.results.flatMap(r => (r.value.remove as jest.Mock).mock.calls);
    expect(removeCalls).toEqual([[['g9/user-1/1-notes.txt', 'g9/user-2/2-slides.pdf']]]);
    expect(writes).toContainEqual(expect.objectContaining({ table: 'study_groups', method: 'delete', filters: [['id', 'g9']] }));
  });

  it('shows groups created by other people as they happen', async () => {
    renderWithProviders(<StudyGroup />);
    await screen.findByRole('heading', { name: 'React Club' });
    const created = { ...groups[1], id: 'g3', name: 'Kotlin Corner', category: 'Mobile Development', created_at: '2026-12-06T00:00:00Z' };
    setTableRows('study_groups', [created, ...groups]);
    act(() => emitChange('study_groups', 'INSERT', created));
    expect(await screen.findByRole('heading', { name: 'Kotlin Corner' })).toBeInTheDocument();
  });

  describe('group chat', () => {
    beforeEach(() => {
      setTableRows('study_group_messages', [
        { id: 'm1', group_id: 'g2', user_id: null, kind: 'system', body: 'Welcome to Data Crew!', file_path: null, file_name: null, file_type: null, file_size: null, created_at: '2026-11-20T00:00:00Z' },
        { id: 'm2', group_id: 'g2', user_id: 'user-3', kind: 'text', body: 'Has anyone tried window functions?', file_path: null, file_name: null, file_type: null, file_size: null, created_at: '2026-11-22T00:00:00Z' },
        { id: 'm3', group_id: 'g2', user_id: 'user-3', kind: 'file', body: 'Shared notes.pdf', file_path: 'g2/user-3/1-notes.pdf', file_name: 'notes.pdf', file_type: 'application/pdf', file_size: 2048, created_at: '2026-11-23T00:00:00Z' },
      ]);
    });

    const openChat = async () => {
      renderWithProviders(<StudyGroup />);
      await screen.findByRole('heading', { name: 'Data Crew' });
      fireEvent.click(card('group-card', 'Data Crew').getByRole('button', { name: /Open Chat/ }));
      const dialog = await screen.findByRole('dialog');
      await within(dialog).findByText('Has anyone tried window functions?');
      return within(dialog);
    };

    it('loads the history with names and files', async () => {
      const dialog = await openChat();
      expect(dialog.getByText('Welcome to Data Crew!')).toBeInTheDocument();
      expect(dialog.getAllByText(/Alan Turing/).length).toBeGreaterThan(0);
      expect(dialog.getByRole('button', { name: /notes\.pdf/ })).toBeInTheDocument();
      expect(dialog.getByText('(2.0 KB)')).toBeInTheDocument();
    });

    it('sends a message and receives others live', async () => {
      const dialog = await openChat();
      fireEvent.change(dialog.getByLabelText('Message'), { target: { value: 'Yes, they are great' } });
      fireEvent.click(dialog.getByRole('button', { name: 'Send message' }));
      await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
        table: 'study_group_messages', method: 'insert',
        payload: expect.objectContaining({ group_id: 'g2', user_id: 'user-1', kind: 'text', body: 'Yes, they are great' }),
      })));
      expect(await dialog.findByText('Yes, they are great')).toBeInTheDocument();
      expect(dialog.getByLabelText('Message')).toHaveValue('');

      act(() => emitChange('study_group_messages', 'INSERT', {
        id: 'm9', group_id: 'g2', user_id: 'user-3', kind: 'text', body: 'Same here!', file_path: null, file_name: null,
        file_type: null, file_size: null, created_at: new Date().toISOString(),
      }));
      expect(await dialog.findByText('Same here!')).toBeInTheDocument();

      // Messages for another group don't show up.
      act(() => emitChange('study_group_messages', 'INSERT', {
        id: 'm10', group_id: 'g1', user_id: 'user-2', kind: 'text', body: 'Other group', file_path: null, file_name: null,
        file_type: null, file_size: null, created_at: new Date().toISOString(),
      }));
      expect(dialog.queryByText('Other group')).not.toBeInTheDocument();
    });

    it('shows who is online', async () => {
      const dialog = await openChat();
      act(() => setPresence('group:g2', ['user-1', 'user-3']));
      expect(await dialog.findByText('2 members · 2 online now')).toBeInTheDocument();
      fireEvent.mouseDown(dialog.getByRole('tab', { name: 'Members' }));
      fireEvent.click(dialog.getByRole('tab', { name: 'Members' }));
      const members = await dialog.findAllByTestId('group-member');
      expect(members).toHaveLength(2);
      expect(within(members[0]).getByText('Alan Turing')).toBeInTheDocument();
      expect(within(members[0]).getByLabelText('Online')).toBeInTheDocument();
    });

    it('uploads attachments to storage before posting them', async () => {
      const dialog = await openChat();
      const file = new File(['hello'], 'my notes.txt', { type: 'text/plain' });
      fireEvent.change(dialog.getByLabelText('Attach a file'), { target: { files: [file] } });
      expect(dialog.getByText(/my notes\.txt/)).toBeInTheDocument();
      fireEvent.click(dialog.getByRole('button', { name: 'Send message' }));
      await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
        table: 'study_group_messages',
        payload: expect.objectContaining({ kind: 'file', file_name: 'my notes.txt', file_size: 5, body: 'Shared my notes.txt' }),
      })));
      expect(supabase.storage.from).toHaveBeenCalledWith('group-files');
      const saved = writes.find(w => w.table === 'study_group_messages')!.payload as { file_path: string };
      expect(saved.file_path).toMatch(/^g2\/user-1\/\d+-my_notes\.txt$/);
    });
  });
});

describe('LiveSession', () => {
  const minutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();
  const session = (overrides: Record<string, unknown>) => ({
    id: 's', title: 'Session', topic: 'Topic of the session', session_type: 'workshop', host_id: 'user-2',
    start_time: minutes(60), duration_minutes: 60, max_participants: 10, status: 'scheduled', tags: [],
    started_at: null, ended_at: null, created_at: minutes(-1000), ...overrides,
  });
  const sessions = [
    session({ id: 's1', title: 'Hooks Live', session_type: 'coding', start_time: minutes(-10), status: 'live', started_at: minutes(-10) }),
    session({ id: 's2', title: 'My Workshop', host_id: 'user-1', start_time: minutes(120) }),
    session({ id: 's3', title: 'SQL Office Hours', session_type: 'discussion', start_time: minutes(240) }),
    session({ id: 's4', title: 'Old Review', session_type: 'review', start_time: minutes(-3000), status: 'ended', ended_at: minutes(-2900) }),
  ];
  const participants = [
    { session_id: 's1', user_id: 'user-2', role: 'host', joined_at: minutes(-100) },
    { session_id: 's2', user_id: 'user-1', role: 'host', joined_at: minutes(-100) },
    { session_id: 's3', user_id: 'user-2', role: 'host', joined_at: minutes(-100) },
    { session_id: 's4', user_id: 'user-2', role: 'host', joined_at: minutes(-4000) },
  ];

  beforeEach(() => {
    setTableRows('live_sessions', sessions);
    setTableRows('live_session_participants', participants);
  });

  it('lists upcoming and recent sessions with their status', async () => {
    renderWithProviders(<LiveSession />);
    await screen.findByRole('heading', { name: 'Hooks Live' });
    expect(card('session-card', 'Hooks Live').getByText('Live now')).toBeInTheDocument();
    expect(card('session-card', 'Hooks Live').getByText('Grace Hopper')).toBeInTheDocument();
    expect(card('session-card', 'Hooks Live').getByRole('button', { name: 'Join Live' })).toBeInTheDocument();
    expect(card('session-card', 'My Workshop').getByText('You')).toBeInTheDocument();
    expect(card('session-card', 'My Workshop').getByRole('button', { name: /Start Session/ })).toBeInTheDocument();
    expect(card('session-card', 'SQL Office Hours').getByRole('button', { name: 'Register' })).toBeInTheDocument();

    const recent = within(screen.getByRole('region', { name: 'Recent sessions' }));
    expect(recent.getByRole('heading', { name: 'Old Review' })).toBeInTheDocument();
    expect(recent.getByText('Ended')).toBeInTheDocument();
  });

  it('registers for a scheduled session', async () => {
    renderWithProviders(<LiveSession />);
    await screen.findByRole('heading', { name: 'SQL Office Hours' });
    fireEvent.click(card('session-card', 'SQL Office Hours').getByRole('button', { name: 'Register' }));
    await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
      table: 'live_session_participants', method: 'insert', payload: { session_id: 's3', user_id: 'user-1' },
    })));
  });

  it('lets the host start their session', async () => {
    renderWithProviders(<LiveSession />);
    await screen.findByRole('heading', { name: 'My Workshop' });
    fireEvent.click(card('session-card', 'My Workshop').getByRole('button', { name: /Start Session/ }));
    await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
      table: 'live_sessions', method: 'update', payload: { status: 'live' }, filters: [['id', 's2']],
    })));
  });

  it('validates and creates a session', async () => {
    renderWithProviders(<LiveSession />);
    await screen.findByRole('heading', { name: 'Hooks Live' });
    fireEvent.click(screen.getByRole('button', { name: /Create Session/ }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Create Session' }).slice(-1)[0]);
    expect(screen.getByRole('alert')).toHaveTextContent('at least 3 characters');

    fireEvent.change(screen.getByLabelText('Session title'), { target: { value: 'Testing Library 101' } });
    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'Queries, events and async utilities' } });
    fireEvent.change(screen.getByLabelText('Duration (minutes)'), { target: { value: '45' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Create Session' }).slice(-1)[0]);
    await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
      table: 'live_sessions', method: 'insert',
      payload: expect.objectContaining({ title: 'Testing Library 101', duration_minutes: 45, max_participants: 20, session_type: 'workshop', host_id: 'user-1' }),
    })));
  });

  describe('in a live session', () => {
    beforeEach(() => {
      setTableRows('live_session_messages', [
        { id: 'c1', session_id: 's1', user_id: 'user-2', body: 'Welcome everyone!', created_at: minutes(-5) },
      ]);
    });

    const joinLive = async () => {
      renderWithProviders(<LiveSession />);
      await screen.findByRole('heading', { name: 'Hooks Live' });
      // The mock doesn't run triggers, so add the participant row ourselves.
      setTableRows('live_session_participants', [...participants, { session_id: 's1', user_id: 'user-1', role: 'participant', joined_at: minutes(0) }]);
      fireEvent.click(card('session-card', 'Hooks Live').getByRole('button', { name: 'Join Live' }));
      await screen.findByText('All sessions');
      fireEvent.click(screen.getByRole('button', { name: /^Chat/ }));
      await screen.findByText('Welcome everyone!');
    };

    it('joins, chats and sees messages from others live', async () => {
      await joinLive();
      expect(writes).toContainEqual(expect.objectContaining({
        table: 'live_session_participants', method: 'insert', payload: { session_id: 's1', user_id: 'user-1' },
      }));
      expect(screen.getAllByTestId('session-participant')).toHaveLength(2);

      fireEvent.change(screen.getByLabelText('Chat message'), { target: { value: 'Hi from Ada' } });
      fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
      await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({
        table: 'live_session_messages', method: 'insert', payload: { session_id: 's1', user_id: 'user-1', body: 'Hi from Ada' },
      })));
      expect(await screen.findByText('Hi from Ada')).toBeInTheDocument();

      act(() => emitChange('live_session_messages', 'INSERT', { id: 'c9', session_id: 's1', user_id: 'user-2', body: 'Great question', created_at: minutes(0) }));
      expect(await screen.findByText('Great question')).toBeInTheDocument();

      act(() => setPresence('session:s1', ['user-1', 'user-2']));
      expect(await screen.findByText('2 in the room now')).toBeInTheDocument();
    });

    it('returns to the list when the host ends the session', async () => {
      const { toast } = jest.requireMock('sonner');
      await joinLive();
      const ended = { ...sessions[0], status: 'ended', ended_at: minutes(0) };
      setTableRows('live_sessions', [ended, ...sessions.slice(1)]);
      act(() => emitChange('live_sessions', 'UPDATE', ended));
      await waitFor(() => expect(toast.info).toHaveBeenCalledWith('The host ended "Hooks Live".'));
      expect(screen.queryByText('All sessions')).not.toBeInTheDocument();
    });
  });
});
