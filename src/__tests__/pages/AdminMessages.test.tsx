import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import AdminMessages from '@/pages/AdminMessages';
import { renderWithProviders } from '../../test/renderWithProviders';
import { resetMockData, setTableRows, signInTestUser, writes } from '../../test/supabaseMock';
import { resetAdminCache } from '@/hooks/use-is-admin';
import * as inbox from '@/services/contactInbox';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const message = (id: string, extra: Partial<inbox.ContactMessage> = {}): inbox.ContactMessage => ({
  id,
  first_name: 'Grace',
  last_name: 'Hopper',
  email: 'grace@example.com',
  company: null,
  subject: 'support',
  message: 'I cannot reset my password.',
  user_id: null,
  handled_at: null,
  created_at: '2026-12-01T10:00:00Z',
  ...extra,
});

let isAdmin: jest.SpyInstance;
let fetchMessages: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  resetMockData();
  resetAdminCache();
  signInTestUser();
  isAdmin = jest.spyOn(inbox, 'fetchIsAdmin').mockResolvedValue(true);
  fetchMessages = jest.spyOn(inbox, 'fetchContactMessages').mockResolvedValue([
    message('m1'),
    message('m2', { first_name: 'Alan', last_name: 'Turing', email: 'alan@example.com', subject: 'feedback', message: 'Love the market tab', handled_at: '2026-12-02T09:00:00Z' }),
  ]);
});

afterEach(() => jest.restoreAllMocks());

describe('Admin contact inbox', () => {
  it('turns away users who are not admins without loading messages', async () => {
    isAdmin.mockResolvedValue(false);
    renderWithProviders(<AdminMessages />, { route: '/admin/messages' });

    expect(await screen.findByRole('heading', { name: 'Admins only' })).toBeInTheDocument();
    expect(fetchMessages).not.toHaveBeenCalled();
  });

  it('shows new messages first and can switch to all or search', async () => {
    renderWithProviders(<AdminMessages />, { route: '/admin/messages' });

    expect(await screen.findByText('Grace Hopper')).toBeInTheDocument();
    expect(screen.getByText('1 new · 2 in total')).toBeInTheDocument();
    expect(screen.queryByText('Alan Turing')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getByText('Alan Turing')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search messages'), { target: { value: 'market' } });
    expect(screen.getByText('Alan Turing')).toBeInTheDocument();
    expect(screen.queryByText('Grace Hopper')).not.toBeInTheDocument();
  });

  it('offers a reply link addressed to the sender', async () => {
    renderWithProviders(<AdminMessages />, { route: '/admin/messages' });

    const reply = await screen.findByRole('link', { name: /reply by email/i });
    expect(reply.getAttribute('href')).toMatch(/^mailto:grace@example\.com\?subject=/);
  });

  it('marks a message as handled', async () => {
    const setHandled = jest.spyOn(inbox, 'setMessageHandled').mockResolvedValue('2026-12-08T00:00:00Z');
    renderWithProviders(<AdminMessages />, { route: '/admin/messages' });

    fireEvent.click(await screen.findByRole('button', { name: /mark as handled/i }));

    await waitFor(() => expect(setHandled).toHaveBeenCalledWith('m1', true));
    await waitFor(() => expect(screen.queryByText('Grace Hopper')).not.toBeInTheDocument());
    expect(screen.getByText('All caught up: no new messages.')).toBeInTheDocument();
  });

  it('deletes a message only after confirming', async () => {
    const remove = jest.spyOn(inbox, 'deleteContactMessage').mockResolvedValue();
    renderWithProviders(<AdminMessages />, { route: '/admin/messages' });

    fireEvent.click(await screen.findByRole('button', { name: /^delete$/i }));
    expect(remove).not.toHaveBeenCalled();

    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith('m1'));
    await waitFor(() => expect(screen.queryByText('Grace Hopper')).not.toBeInTheDocument());
  });
});

describe('contact inbox service', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('reports admin only when the user has the admin role', async () => {
    setTableRows('user_roles', [{ role: 'admin' }]);
    await expect(inbox.fetchIsAdmin('user-1')).resolves.toBe(true);
    setTableRows('user_roles', []);
    await expect(inbox.fetchIsAdmin('user-1')).resolves.toBe(false);
  });

  it('only changes the handled mark when updating a message', async () => {
    await inbox.setMessageHandled('m1', true).catch(() => {});
    const update = writes.find(w => w.table === 'contact_messages' && w.method === 'update');
    expect(Object.keys(update?.payload as object)).toEqual(['handled_at']);
    expect(update?.filters).toContainEqual(['id', 'm1']);
  });
});
