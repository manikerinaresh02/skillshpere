import type { MarketSnapshot } from '../../supabase/functions/_shared/market-types';

// A market snapshot shaped exactly like the market-data function's response.
export const sampleSnapshot = (overrides: Partial<MarketSnapshot> = {}): MarketSnapshot => ({
  source: 'adzuna',
  country: 'us',
  currency: 'USD',
  generatedAt: new Date().toISOString(),
  overview: { jobCount: 152340, meanSalary: 118500, change30d: 4.2 },
  skills: [
    {
      skill: 'python', label: 'Python', jobCount: 41000, meanSalary: 125000,
      percentiles: { p25: 95000, p50: 120000, p75: 150000, p90: 180000 },
      change30d: 3.1, history: [{ day: '2026-12-05', jobCount: 40500 }, { day: '2026-12-06', jobCount: 41000 }],
      fetchedAt: new Date().toISOString(),
    },
    {
      skill: 'react', label: 'React', jobCount: 23000, meanSalary: 121000,
      percentiles: { p25: 90000, p50: 115000, p75: 140000, p90: 165000 },
      change30d: null, history: [{ day: '2026-12-06', jobCount: 23000 }],
      fetchedAt: new Date().toISOString(),
    },
    {
      skill: 'typescript', label: 'TypeScript', jobCount: 18000, meanSalary: 128000,
      percentiles: null, change30d: -1.5, history: [], fetchedAt: new Date().toISOString(),
    },
    {
      skill: 'docker', label: 'Docker', jobCount: 15000, meanSalary: 130000,
      percentiles: null, change30d: null, history: [], fetchedAt: new Date().toISOString(),
    },
  ],
  salaryTrends: [
    { skill: 'python', label: 'Python', points: [{ month: '2026-10', salary: 121000 }, { month: '2026-11', salary: 124000 }] },
  ],
  jobs: [
    {
      id: 'job-1', title: 'Senior React Engineer', company: 'Acme Corp', location: 'Austin, Texas', category: 'IT Jobs',
      created: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), salaryMin: 130000, salaryMax: 160000,
      salaryIsPredicted: false, url: 'https://www.adzuna.com/details/1', matchedSkills: ['react'],
    },
    {
      id: 'job-2', title: 'Data Engineer', company: null, location: null, category: 'IT Jobs',
      created: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(), salaryMin: 110000, salaryMax: 110000,
      salaryIsPredicted: true, url: 'https://www.adzuna.com/details/2', matchedSkills: ['python'],
    },
  ],
  matchingJobCount: 5321,
  companies: [
    { name: 'Acme Corp', jobCount: 410, averageSalary: 125000 },
    { name: 'Globex', jobCount: 220, averageSalary: null },
  ],
  pending: [],
  ...overrides,
});

// learning_resources rows as Supabase returns them.
export const resourceRows = [
  { id: 'react-learn', title: 'Learn React', provider: 'react.dev', url: 'https://react.dev/learn', description: 'Official React course.', type: 'course', skills: ['react', 'javascript'], level: 'beginner', hours: 12, is_free: true },
  { id: 'react-escape-hatches', title: 'React Escape Hatches', provider: 'react.dev', url: 'https://react.dev/learn/escape-hatches', description: 'Refs and effects.', type: 'resource', skills: ['react'], level: 'intermediate', hours: 5, is_free: true },
  { id: 'react-ts-cheatsheet', title: 'React TypeScript Cheatsheet', provider: 'Community', url: 'https://react-typescript-cheatsheet.netlify.app/', description: 'Typing React.', type: 'resource', skills: ['react', 'typescript'], level: 'intermediate', hours: 4, is_free: true },
  { id: 'ts-handbook', title: 'The TypeScript Handbook', provider: 'TypeScript', url: 'https://www.typescriptlang.org/docs/handbook/intro.html', description: 'Official TS guide.', type: 'resource', skills: ['typescript'], level: 'beginner', hours: 8, is_free: true },
  { id: 'type-challenges', title: 'Type Challenges', provider: 'GitHub', url: 'https://github.com/type-challenges/type-challenges', description: 'Type puzzles.', type: 'project', skills: ['typescript'], level: 'advanced', hours: 20, is_free: true },
  { id: 'python-tutorial', title: 'The Python Tutorial', provider: 'Python.org', url: 'https://docs.python.org/3/tutorial/', description: 'Official Python tutorial.', type: 'resource', skills: ['python'], level: 'beginner', hours: 15, is_free: true },
  { id: 'docker-get-started', title: 'Docker Get Started', provider: 'Docker', url: 'https://docs.docker.com/get-started/', description: 'Containers 101.', type: 'resource', skills: ['docker'], level: 'beginner', hours: 4, is_free: true },
  { id: 'ml-specialization', title: 'Machine Learning Specialization', provider: 'DeepLearning.AI', url: 'https://www.coursera.org/specializations/machine-learning-introduction', description: 'ML foundations.', type: 'course', skills: ['machine learning', 'python'], level: 'intermediate', hours: 90, is_free: false },
];
