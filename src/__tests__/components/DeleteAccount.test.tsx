import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import { DeleteAccountCard } from '@/components/profile/DeleteAccountCard';
import { deleteMyAccount } from '@/services/account';
import * as account from '@/services/account';
import { renderWithProviders } from '../../test/renderWithProviders';
import { resetMockData, setTableRows, signInTestUser, storageBucket, supabase } from '../../test/supabaseMock';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

beforeEach(() => {
  jest.clearAllMocks();
  resetMockData();
  signInTestUser();
});
afterEach(() => jest.restoreAllMocks());

describe('deleteMyAccount', () => {
  it('removes the user\'s files, then deletes the account', async () => {
    storageBucket('avatars').list.mockResolvedValueOnce({ data: [{ name: 'avatar-1.png' }, { name: 'avatar-2.jpg' }], error: null });
    setTableRows('study_groups', [{ id: 'g1' }]);
    setTableRows('study_group_messages', [{ file_path: 'g1/user-1/notes.pdf' }, { file_path: 'g1/user-2/slides.pdf' }]);

    await deleteMyAccount('user-1');

    expect(storageBucket('avatars').list).toHaveBeenCalledWith('user-1', expect.anything());
    expect(storageBucket('avatars').remove).toHaveBeenCalledWith(['user-1/avatar-1.png', 'user-1/avatar-2.jpg']);
    expect(storageBucket('group-files').remove).toHaveBeenCalledWith(['g1/user-1/notes.pdf', 'g1/user-2/slides.pdf']);
    expect(supabase.rpc).toHaveBeenCalledWith('delete_my_account');
    // Files go first: afterwards the user no longer has permission to remove them.
    expect(storageBucket('group-files').remove.mock.invocationCallOrder[0])
      .toBeLessThan((supabase.rpc as jest.Mock).mock.invocationCallOrder[0]);
  });

  it('still deletes the account when there are no files', async () => {
    await deleteMyAccount('user-1');
    expect(storageBucket('avatars').remove).not.toHaveBeenCalled();
    expect(storageBucket('group-files').remove).not.toHaveBeenCalled();
    expect(supabase.rpc).toHaveBeenCalledWith('delete_my_account');
  });

  it('explains when the database function is missing', async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: null, error: { message: 'Could not find the function public.delete_my_account without parameters' } });
    await expect(deleteMyAccount('user-1')).rejects.toThrow('Account deletion is not set up yet');
  });
});

describe('DeleteAccountCard', () => {
  const renderCard = () => renderWithProviders(
    <Routes>
      <Route path="/profile" element={<DeleteAccountCard />} />
      <Route path="/" element={<p>Home page</p>} />
    </Routes>,
    { route: '/profile' },
  );

  it('only deletes after the user types DELETE, then signs out and goes home', async () => {
    const remove = jest.spyOn(account, 'deleteMyAccount').mockResolvedValue();
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: /delete my account/i }));
    const confirm = within(await screen.findByRole('alertdialog'));
    const submit = confirm.getByRole('button', { name: /delete my account/i });
    expect(submit).toBeDisabled();

    fireEvent.change(confirm.getByLabelText(/type delete/i), { target: { value: 'delete' } });
    expect(submit).toBeDisabled();
    fireEvent.change(confirm.getByLabelText(/type delete/i), { target: { value: 'DELETE' } });
    expect(submit).toBeEnabled();

    fireEvent.click(submit);
    await waitFor(() => expect(remove).toHaveBeenCalledWith('user-1'));
    await screen.findByText('Home page');
    expect(supabase.auth.signOut).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Your account and data have been deleted.');
  });

  it('shows the error and keeps the user signed in when deletion fails', async () => {
    jest.spyOn(account, 'deleteMyAccount').mockRejectedValue(new Error('Your account could not be deleted: boom'));
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: /delete my account/i }));
    const confirm = within(await screen.findByRole('alertdialog'));
    fireEvent.change(confirm.getByLabelText(/type delete/i), { target: { value: 'DELETE' } });
    fireEvent.click(confirm.getByRole('button', { name: /delete my account/i }));

    expect(await confirm.findByRole('alert')).toHaveTextContent('boom');
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
  });
});
