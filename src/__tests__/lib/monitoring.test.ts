import { scrubUrl } from '@/lib/scrubUrl';

describe('error report URL scrubbing', () => {
  it('removes sign-in tokens from page addresses', () => {
    expect(scrubUrl('https://x.app/dashboard#access_token=abc.def&refresh_token=xyz&type=signup'))
      .toBe('https://x.app/dashboard#access_token=[removed]&refresh_token=[removed]&type=signup');
    expect(scrubUrl('https://x.app/reset-password?code=123-456')).toBe('https://x.app/reset-password?code=[removed]');
    expect(scrubUrl('https://x.app/login?token_hash=t1&type=recovery')).toBe('https://x.app/login?token_hash=[removed]&type=recovery');
  });

  it('leaves ordinary addresses alone', () => {
    expect(scrubUrl('https://x.app/dashboard?tab=market')).toBe('https://x.app/dashboard?tab=market');
  });
});
