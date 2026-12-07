import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import ResetPassword from '@/pages/ResetPassword';
import { supabase } from '@/integrations/supabase/client';
import { renderWithProviders } from '../../test/renderWithProviders';
import { resetMockData, signInTestUser } from '../../test/supabaseMock';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const auth = supabase.auth as unknown as {
  updateUser: jest.Mock;
  mfa: { getAuthenticatorAssuranceLevel: jest.Mock; listFactors: jest.Mock; challengeAndVerify: jest.Mock };
};

const fillPasswords = (value: string) => {
  fireEvent.change(screen.getByLabelText('New password'), { target: { value } });
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value } });
};

beforeEach(() => {
  jest.clearAllMocks();
  resetMockData();
  // Default: no 2-step verification (tests below override this).
  auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null });
  auth.mfa.listFactors.mockResolvedValue({ data: { all: [], totp: [] }, error: null });
  auth.updateUser.mockResolvedValue({ data: {}, error: null });
  // The reset link signs the user in with a recovery session.
  signInTestUser();
});

describe('ResetPassword', () => {
  it('updates the password for an account without 2-step verification', async () => {
    renderWithProviders(<ResetPassword />, { route: '/reset-password' });
    await screen.findByLabelText('New password');
    expect(screen.queryByLabelText('Verification code')).not.toBeInTheDocument();
    fillPasswords('new-password-123');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
    });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new-password-123' });
    expect(await screen.findByText('Password updated')).toBeInTheDocument();
  });

  describe('with 2-step verification on', () => {
    beforeEach(() => {
      auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: 'aal1', nextLevel: 'aal2' }, error: null });
      auth.mfa.listFactors.mockResolvedValue({ data: { all: [], totp: [{ id: 'f1', status: 'verified' }] }, error: null });
    });

    it('asks for the authenticator code and verifies it before changing the password', async () => {
      auth.mfa.challengeAndVerify.mockResolvedValue({ data: {}, error: null });
      renderWithProviders(<ResetPassword />, { route: '/reset-password' });
      const code = await screen.findByLabelText('Verification code');
      fillPasswords('new-password-123');
      fireEvent.change(code, { target: { value: '12 34 56' } });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
      });
      expect(auth.mfa.challengeAndVerify).toHaveBeenCalledWith({ factorId: 'f1', code: '123456' });
      expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new-password-123' });
      expect(auth.mfa.challengeAndVerify.mock.invocationCallOrder[0]).toBeLessThan(auth.updateUser.mock.invocationCallOrder[0]);
      expect(await screen.findByText('Password updated')).toBeInTheDocument();
    });

    it('keeps the password unchanged when the code is wrong', async () => {
      auth.mfa.challengeAndVerify.mockResolvedValue({ data: null, error: new Error('Invalid TOTP code entered') });
      renderWithProviders(<ResetPassword />, { route: '/reset-password' });
      const code = await screen.findByLabelText('Verification code');
      fillPasswords('new-password-123');
      fireEvent.change(code, { target: { value: '000000' } });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
      });
      expect(await screen.findByRole('alert')).toHaveTextContent('That code is not valid');
      expect(auth.updateUser).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Verification code')).toHaveValue('');
    });
  });

  it('asks for a code if Supabase says one is needed', async () => {
    auth.updateUser.mockResolvedValueOnce({ data: null, error: new Error('AAL2 session is required to update email or password when MFA is enabled.') });
    renderWithProviders(<ResetPassword />, { route: '/reset-password' });
    await screen.findByLabelText('New password');
    fillPasswords('new-password-123');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the 6-digit code from your authenticator app');
    await waitFor(() => expect(screen.getByLabelText('Verification code')).toBeInTheDocument());
  });
});
