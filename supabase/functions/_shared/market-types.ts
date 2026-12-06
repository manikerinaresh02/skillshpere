// Shape of the market-data Edge Function's response. Shared with the web app,
// so it must not import anything (see skills.ts).

export interface SalaryPercentiles {
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

export interface SkillMarketStats {
  skill: string; // canonical name
  label: string;
  jobCount: number;
  meanSalary: number | null;
  percentiles: SalaryPercentiles | null;
  // Change in job count over roughly the last 30 days, in percent. Null until
  // enough daily snapshots exist.
  change30d: number | null;
  // Daily job counts recorded by SkillSphere, oldest first.
  history: { day: string; jobCount: number }[];
  fetchedAt: string;
}

export interface SalaryTrend {
  skill: string;
  label: string;
  // Average advertised salary per month, oldest first ("2026-01").
  points: { month: string; salary: number }[];
}

export interface JobPosting {
  id: string;
  title: string;
  company: string | null;
  location: string | null;
  category: string | null;
  created: string;
  salaryMin: number | null;
  salaryMax: number | null;
  // Adzuna estimates a salary when the ad doesn't state one.
  salaryIsPredicted: boolean;
  url: string;
  matchedSkills: string[];
}

export interface HiringCompany {
  name: string;
  jobCount: number;
  averageSalary: number | null;
}

export interface MarketSnapshot {
  source: 'adzuna';
  country: string;
  currency: string;
  generatedAt: string;
  overview: {
    // All IT job ads in the country.
    jobCount: number | null;
    meanSalary: number | null;
    change30d: number | null;
  };
  skills: SkillMarketStats[];
  salaryTrends: SalaryTrend[];
  // Recent ads that mention at least one of the user's skills.
  jobs: JobPosting[];
  matchingJobCount: number | null;
  companies: HiringCompany[];
  // Skills that couldn't be fetched this time (API quota), to retry later.
  pending: string[];
}
