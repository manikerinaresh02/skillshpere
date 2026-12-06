// Stand-in for the Supabase client in Jest. `import.meta.env` (used by the
// real client) isn't available there, and tests must never hit the network.
// Tests can override any method with jest.spyOn / mockImplementation.

type AuthCallback = (event: string, session: unknown) => void;
const listeners = new Set<AuthCallback>();

const queryResult = { data: null, error: null };
const query = () => {
  const builder: Record<string, unknown> = {};
  for (const method of ['select', 'insert', 'update', 'upsert', 'delete', 'eq', 'order', 'limit']) {
    builder[method] = jest.fn(() => builder);
  }
  builder.single = jest.fn(async () => queryResult);
  builder.maybeSingle = jest.fn(async () => queryResult);
  builder.then = (resolve: (value: typeof queryResult) => unknown) => Promise.resolve(queryResult).then(resolve);
  return builder;
};

export const supabase = {
  auth: {
    onAuthStateChange: jest.fn((callback: AuthCallback) => {
      listeners.add(callback);
      // Mirror Supabase: report the (empty) initial session right away.
      setTimeout(() => callback('INITIAL_SESSION', null), 0);
      return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } };
    }),
    getSession: jest.fn(async () => ({ data: { session: null }, error: null })),
    signInWithPassword: jest.fn(async () => ({ data: {}, error: null })),
    signInWithOAuth: jest.fn(async () => ({ data: {}, error: null })),
    signUp: jest.fn(async () => ({ data: { session: null }, error: null })),
    signOut: jest.fn(async () => ({ error: null })),
    resetPasswordForEmail: jest.fn(async () => ({ data: {}, error: null })),
    updateUser: jest.fn(async () => ({ data: {}, error: null })),
    mfa: {
      getAuthenticatorAssuranceLevel: jest.fn(async () => ({ data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null })),
      listFactors: jest.fn(async () => ({ data: { all: [], totp: [] }, error: null })),
      enroll: jest.fn(),
      challengeAndVerify: jest.fn(),
      unenroll: jest.fn(async () => ({ error: null })),
    },
  },
  from: jest.fn(() => query()),
  storage: {
    from: jest.fn(() => ({
      upload: jest.fn(async () => ({ data: {}, error: null })),
      getPublicUrl: jest.fn(() => ({ data: { publicUrl: '' } })),
    })),
  },
};
