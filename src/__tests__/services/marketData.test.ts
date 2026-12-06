import { marketService, JobTrend, SalaryData, SkillDemand } from '../../services/marketData';
import { apiClient } from '../../utils/api';

// The market service currently serves built-in sample data rather than calling
// a backend. Mock the API client anyway so a test can never hit the network.
jest.mock('../../utils/api', () => ({
  apiClient: {
    get: jest.fn(),
  },
}));

const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;

describe('Market Data Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  describe('getJobTrends', () => {
    it('returns job trends with the expected shape', async () => {
      const result = await marketService.getJobTrends();

      expect(result.length).toBeGreaterThan(0);
      for (const trend of result) {
        expect(trend).toHaveProperty('id');
        expect(trend).toHaveProperty('title');
        expect(trend).toHaveProperty('category');
        expect(typeof trend.growth).toBe('number');
        expect(typeof trend.demand).toBe('number');
        expect(trend.salary.min).toBeLessThanOrEqual(trend.salary.median);
        expect(trend.salary.median).toBeLessThanOrEqual(trend.salary.max);
        expect(Array.isArray(trend.skills)).toBe(true);
      }
    });

    it('does not call the backend', async () => {
      await marketService.getJobTrends();
      expect(mockedApiClient.get).not.toHaveBeenCalled();
    });
  });

  describe('getSalaryData', () => {
    it('returns salary data with the expected shape', async () => {
      const result = await marketService.getSalaryData();

      expect(result).toHaveLength(5);
      for (const entry of result) {
        expect(entry).toHaveProperty('skill');
        expect(entry).toHaveProperty('experience');
        expect(entry).toHaveProperty('location');
        expect(entry.salary).toHaveProperty('min');
        expect(entry.salary).toHaveProperty('max');
        expect(entry.salary).toHaveProperty('median');
        expect(entry.salary).toHaveProperty('percentiles');
        expect(entry.salary.min).toBeLessThanOrEqual(entry.salary.max);
      }
    });

    it('does not call the backend', async () => {
      await marketService.getSalaryData();
      expect(mockedApiClient.get).not.toHaveBeenCalled();
    });
  });

  describe('getSkillDemand', () => {
    it('returns skill demand data with the expected shape', async () => {
      const result = await marketService.getSkillDemand();

      expect(result).toHaveLength(5);
      expect(result.map((s) => s.skill)).toEqual(['React', 'Python', 'AWS', 'TypeScript', 'Node.js']);
      for (const entry of result) {
        expect(entry).toHaveProperty('category');
        expect(typeof entry.demand).toBe('number');
        expect(typeof entry.growth).toBe('number');
        expect(typeof entry.marketValue).toBe('number');
        expect(typeof entry.jobCount).toBe('number');
        expect(typeof entry.averageSalary).toBe('number');
        expect(Array.isArray(entry.topCompanies)).toBe(true);
        expect(typeof entry.trending).toBe('boolean');
      }
    });
  });

  describe('getMarketInsights', () => {
    it('should fetch comprehensive market insights', async () => {
      const mockJobTrends: JobTrend[] = [
        {
          id: '1',
          title: 'React Developer',
          category: 'Frontend Development',
          growth: 15.2,
          demand: 92,
          salary: { min: 80000, max: 150000, median: 115000 },
          skills: ['React', 'TypeScript'],
          location: 'San Francisco, CA',
          postedDate: '2024-01-15',
          company: 'TechCorp'
        }
      ];
      const mockSalaryData: SalaryData[] = [
        {
          skill: 'React',
          experience: '3-5 years',
          location: 'San Francisco, CA',
          salary: {
            min: 80000,
            max: 150000,
            median: 115000,
            percentiles: {
              p25: 95000,
              p50: 115000,
              p75: 135000,
              p90: 150000
            }
          },
          demand: 92,
          growth: 15.2,
          lastUpdated: '2024-01-15'
        }
      ];
      const mockSkillDemand: SkillDemand[] = [
        {
          skill: 'React',
          category: 'Frontend Development',
          demand: 92,
          growth: 15.2,
          marketValue: 115000,
          jobCount: 15420,
          averageSalary: 115000,
          topCompanies: ['Google', 'Meta', 'Netflix', 'Airbnb'],
          trending: true,
          lastUpdated: '2024-01-15'
        }
      ];

      // Mock the individual service calls
      jest.spyOn(marketService, 'getJobTrends').mockResolvedValueOnce(mockJobTrends);
      jest.spyOn(marketService, 'getSalaryData').mockResolvedValueOnce(mockSalaryData);
      jest.spyOn(marketService, 'getSkillDemand').mockResolvedValueOnce(mockSkillDemand);

      const result = await marketService.getMarketInsights();

      expect(result).toHaveProperty('topSkills');
      expect(result).toHaveProperty('trendingJobs');
      expect(result).toHaveProperty('salaryInsights');
      expect(result).toHaveProperty('marketOverview');
      expect(result.marketOverview).toHaveProperty('totalJobs');
      expect(result.marketOverview).toHaveProperty('averageSalary');
      expect(result.marketOverview).toHaveProperty('growthRate');
      expect(result.marketOverview).toHaveProperty('topCategories');
    });

    it('should handle errors in market insights', async () => {
      jest.spyOn(marketService, 'getJobTrends').mockRejectedValueOnce(new Error('API Error'));

      await expect(marketService.getMarketInsights()).rejects.toThrow('API Error');
    });
  });
}); 