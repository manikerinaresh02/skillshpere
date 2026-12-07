import { authLandingPath } from '@/lib/authLanding';

describe('authLandingPath', () => {
  const hash = (type: string) => `#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=${type}`;

  it('sends email sign-in links that land on the home page to the right page', () => {
    expect(authLandingPath('/', hash('signup'))).toBe('/dashboard');
    expect(authLandingPath('/', hash('magiclink'))).toBe('/dashboard');
    expect(authLandingPath('/', hash('recovery'))).toBe('/reset-password');
    expect(authLandingPath('/', hash('email_change'))).toBe('/profile?tab=security');
  });

  it('leaves everything else alone', () => {
    expect(authLandingPath('/dashboard', hash('signup'))).toBeNull();
    expect(authLandingPath('/', '')).toBeNull();
    expect(authLandingPath('/', '#features')).toBeNull();
    expect(authLandingPath('/', '#access_token=abc&type=unknown')).toBeNull();
    expect(authLandingPath('/', '#error=access_denied&error_description=Email+link+is+invalid')).toBeNull();
  });
});
