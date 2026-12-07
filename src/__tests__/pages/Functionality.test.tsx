import { screen, fireEvent, waitFor, act } from '@testing-library/react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { friendlyAuthError } from '@/contexts/AuthContext';
import Contact from '@/pages/Contact';
import Login from '@/pages/Login';
import ForgotPassword from '@/pages/ForgotPassword';
import Privacy from '@/pages/Privacy';
import { Footer } from '@/components/Footer';
import { SkillsSection } from '@/components/SkillsSection';
import { renderWithProviders } from '../../test/renderWithProviders';
import { enabledProviders, fetchEnabledProviders } from '../../test/supabaseMock';
import { resetProviderCache } from '@/components/auth/SocialSignIn';

// SkillCard draws d3 charts, which Jest can't load (ESM-only); they're irrelevant here.
jest.mock('@/components/SkillCard', () => ({ SkillCard: () => null }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const mockedSupabase = supabase as unknown as {
  from: jest.Mock;
  auth: { signInWithPassword: jest.Mock; signInWithOAuth: jest.Mock; resetPasswordForEmail: jest.Mock };
};

beforeAll(() => {
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => {});
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture || (() => false);
  window.scrollTo = () => {};
});

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(enabledProviders, { email: true, github: true, google: true });
  resetProviderCache();
});

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
};

describe('Footer', () => {
  it('only contains links that go somewhere', () => {
    renderWithProviders(<Footer />);
    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThan(5);
    for (const link of links) {
      expect(link.getAttribute('href')).not.toBe('#');
    }
    expect(screen.getAllByRole('link', { name: 'Privacy Policy' })[0]).toHaveAttribute('href', '/privacy');
    expect(screen.getAllByRole('link', { name: 'Terms of Service' })[0]).toHaveAttribute('href', '/terms');
  });
});

describe('Privacy page', () => {
  it('renders the policy with a cookies section', () => {
    renderWithProviders(<Privacy />);
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument();
    expect(document.getElementById('cookies')).toBeInTheDocument();
  });
});

describe('Contact page', () => {
  const fillForm = () => {
    fireEvent.change(screen.getByLabelText('First Name'), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByLabelText('Last Name'), { target: { value: 'Lovelace' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.com' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Hello there' } });
  };

  it('saves the message to Supabase and confirms it was sent', async () => {
    const insert = jest.fn(async () => ({ error: null }));
    mockedSupabase.from.mockReturnValueOnce({ insert });
    renderWithProviders(<Contact />, { route: '/contact?subject=sales' });

    fillForm();
    fireEvent.click(screen.getByRole('button', { name: /send message/i }));

    await screen.findByText('Message sent. We usually reply within 24 hours.');
    expect(mockedSupabase.from).toHaveBeenCalledWith('contact_messages');
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      first_name: 'Ada',
      last_name: 'Lovelace',
      email: 'ada@example.com',
      subject: 'sales',
      message: 'Hello there',
    }));
    // The form is cleared after sending.
    expect(screen.getByLabelText('First Name')).toHaveValue('');
  });

  it('keeps what was typed and shows no confirmation when sending fails', async () => {
    const { toast } = jest.requireMock('sonner');
    mockedSupabase.from.mockReturnValueOnce({ insert: jest.fn(async () => ({ error: { message: 'boom' } })) });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    renderWithProviders(<Contact />);

    fillForm();
    fireEvent.click(screen.getByRole('button', { name: /send message/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.queryByText('Message sent. We usually reply within 24 hours.')).not.toBeInTheDocument();
    expect(screen.getByLabelText('First Name')).toHaveValue('Ada');
  });
});

describe('Login page', () => {
  it('signs in with GitHub without submitting the password form', async () => {
    renderWithProviders(<Login />, { route: '/login' });

    fireEvent.click(await screen.findByRole('button', { name: 'GitHub' }));

    await waitFor(() => expect(mockedSupabase.auth.signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'github' })
    ));
    expect(mockedSupabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('hides sign-in methods that are switched off in Supabase', async () => {
    enabledProviders.github = false;
    renderWithProviders(<Login />, { route: '/login' });
    expect(await screen.findByRole('button', { name: 'Google' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'GitHub' })).not.toBeInTheDocument();
  });

  it('shows no "continue with" section when only email sign-in is on', async () => {
    Object.assign(enabledProviders, { github: false, google: false });
    renderWithProviders(<Login />, { route: '/login' });
    await waitFor(() => expect(fetchEnabledProviders).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByText('Or continue with')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Google' })).not.toBeInTheDocument();
  });

  it('shows a friendly message for wrong credentials', async () => {
    mockedSupabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: {},
      error: new Error('Invalid login credentials'),
    });
    renderWithProviders(<Login />, { route: '/login' });

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    });

    expect(await screen.findByText('Incorrect email or password.')).toBeInTheDocument();
  });
});

describe('Forgot password page', () => {
  it('requests a reset email that links back to the reset page', async () => {
    renderWithProviders(<ForgotPassword />, { route: '/forgot-password' });

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send Reset Link' }));

    expect(await screen.findByText('Check your email')).toBeInTheDocument();
    expect(mockedSupabase.auth.resetPasswordForEmail).toHaveBeenCalledWith(
      'ada@example.com',
      { redirectTo: `${window.location.origin}/reset-password` }
    );
  });
});

describe('Skills section', () => {
  it('"Analyze My Skills" opens the assessment tab of the dashboard', () => {
    renderWithProviders(
      <Routes>
        <Route path="/" element={<SkillsSection />} />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Analyze My Skills' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/dashboard?tab=skills');
  });
});

describe('friendlyAuthError', () => {
  it.each([
    ['Invalid login credentials', 'Incorrect email or password.'],
    ['Email not confirmed', 'Please confirm your email address first. Check your inbox for the confirmation link.'],
    ['User already registered', 'An account with this email already exists. Try signing in instead.'],
    ['Something unexpected', 'Something unexpected'],
  ])('maps "%s"', (input, expected) => {
    expect(friendlyAuthError(input)).toBe(expected);
  });
});
