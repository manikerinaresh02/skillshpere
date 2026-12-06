// Stand-in for the Supabase client in Jest. `import.meta.env` (used by the
// real client) isn't available there, and tests must never hit the network.
//
// Reads return the rows set with setTableRows(table, rows); writes succeed and
// are recorded in `writes`. Tests can still override any method with
// jest.spyOn / mockImplementation, and signInTestUser() starts a session.

type AuthCallback = (event: string, session: unknown) => void;
const listeners = new Set<AuthCallback>();

const tables = new Map<string, unknown[]>();
let currentSession: unknown = null;

export interface RecordedWrite {
  table: string;
  method: 'insert' | 'update' | 'upsert' | 'delete';
  payload: unknown;
  filters: [string, unknown][];
}
export const writes: RecordedWrite[] = [];

export const setTableRows = (table: string, rows: unknown[]) => {
  tables.set(table, rows);
};

export const resetMockData = () => {
  tables.clear();
  writes.length = 0;
  currentSession = null;
};

// Makes the next AuthProvider start signed in, with a profile row.
export const signInTestUser = (profile: Record<string, unknown> = {}) => {
  const id = (profile.id as string) ?? 'user-1';
  currentSession = { user: { id, email: 'ada@example.com', user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } };
  setTableRows('profiles', [{
    id,
    first_name: 'Ada',
    last_name: 'Lovelace',
    username: 'ada',
    job_title: null,
    company: null,
    experience: null,
    interests: null,
    avatar: null,
    bio: null,
    preferences: {},
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...profile,
  }]);
  return id;
};

const query = (table: string) => {
  const builder: Record<string, unknown> = {};
  let write: RecordedWrite | null = null;
  const filters: [string, unknown][] = [];

  for (const method of ['select', 'order', 'limit']) {
    builder[method] = jest.fn(() => builder);
  }
  for (const method of ['eq', 'in', 'gte']) {
    builder[method] = jest.fn((column: string, value: unknown) => {
      filters.push([column, value]);
      return builder;
    });
  }
  for (const method of ['insert', 'update', 'upsert', 'delete'] as const) {
    builder[method] = jest.fn((payload?: unknown) => {
      write = { table, method, payload, filters };
      writes.push(write);
      return builder;
    });
  }

  // An upsert/update of a single row followed by .select().single() returns the
  // row as saved, like PostgREST. The change is kept for later reads.
  const applyWrite = () => {
    const rows = tables.get(table);
    const current = write;
    if (!current || !rows?.length || current.method === 'delete' || current.method === 'insert') return;
    if (current.payload && typeof current.payload === 'object' && !Array.isArray(current.payload)) {
      rows[0] = { ...(rows[0] as object), ...(current.payload as object) };
    }
  };
  const result = () => (write ? { data: null, error: null } : { data: tables.get(table) ?? [], error: null });
  const first = () => {
    applyWrite();
    return { data: (tables.get(table) ?? [])[0] ?? null, error: null };
  };
  builder.single = jest.fn(async () => first());
  builder.maybeSingle = jest.fn(async () => first());
  builder.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result()).then(resolve, reject);
  return builder;
};

export const supabase = {
  auth: {
    onAuthStateChange: jest.fn((callback: AuthCallback) => {
      listeners.add(callback);
      // Mirror Supabase: report the initial session right away.
      setTimeout(() => callback('INITIAL_SESSION', currentSession), 0);
      return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } };
    }),
    getSession: jest.fn(async () => ({ data: { session: currentSession }, error: null })),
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
  from: jest.fn((table: string) => query(table)),
  functions: {
    invoke: jest.fn(async () => ({ data: null, error: new Error('functions.invoke is not mocked in this test') })),
  },
  storage: {
    from: jest.fn(() => ({
      upload: jest.fn(async () => ({ data: {}, error: null })),
      getPublicUrl: jest.fn(() => ({ data: { publicUrl: '' } })),
    })),
  },
};
