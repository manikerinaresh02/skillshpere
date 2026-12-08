import { Suspense } from 'react';
import { lazyPage } from '@/lib/lazyPage';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Navigation } from '../components/Navigation';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { MarketInsights } from '../components/dashboard/MarketInsights';
// Tabs other than the overview load when first opened.
const SkillAssessment = lazyPage(() => import('../components/dashboard/SkillAssessment').then(m => ({ default: m.SkillAssessment })));
const StudyGroup = lazyPage(() => import('../components/collaboration/StudyGroup').then(m => ({ default: m.StudyGroup })));
const LiveSession = lazyPage(() => import('../components/collaboration/LiveSession').then(m => ({ default: m.LiveSession })));
const LearningRecommendations = lazyPage(() => import('../components/ai/LearningRecommendations').then(m => ({ default: m.LearningRecommendations })));
const LearningAnalytics = lazyPage(() => import('../components/analytics/LearningAnalytics').then(m => ({ default: m.LearningAnalytics })));
const Achievements = lazyPage(() => import('../components/gamification/Achievements').then(m => ({ default: m.Achievements })));
const LearningPath = lazyPage(() => import('../components/dashboard/LearningPath').then(m => ({ default: m.LearningPath })));

const TabLoading = () => (
  <div className="flex justify-center py-20" role="status" aria-label="Loading">
    <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
  </div>
);

import { Footer } from '../components/Footer';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useAuth } from '../contexts/AuthContext';
import {
  BarChart3,
  TrendingUp,
  Brain,
  BookOpen,
  Activity,
  Users,
  Trophy,
  Video,
  Compass
} from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabs = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <BarChart3 className="h-4 w-4" strokeWidth={1.5} />,
      component: (
        <div className="space-y-6">
          <ErrorBoundary><DashboardHeader user={user} /></ErrorBoundary>
          <ErrorBoundary><MarketInsights /></ErrorBoundary>
        </div>
      )
    },
    {
      id: 'market',
      label: 'Market',
      icon: <TrendingUp className="h-4 w-4" strokeWidth={1.5} />,
      component: (<ErrorBoundary><MarketInsights /></ErrorBoundary>)
    },
    {
      id: 'skills',
      label: 'Assessment',
      icon: <Brain className="h-4 w-4" strokeWidth={1.5} />,
      component: (<ErrorBoundary><SkillAssessment /></ErrorBoundary>)
    },
    {
      id: 'collaboration',
      label: 'Study groups',
      icon: <Users className="h-4 w-4" strokeWidth={1.5} />,
      component: (<ErrorBoundary><StudyGroup /></ErrorBoundary>)
    },
    {
      id: 'live-sessions',
      label: 'Live sessions',
      icon: <Video className="h-4 w-4" strokeWidth={1.5} />,
      component: (<ErrorBoundary><LiveSession /></ErrorBoundary>)
    },
    {
      id: 'ai',
      label: 'Recommendations',
      icon: <Compass className="h-4 w-4" strokeWidth={1.5} />,
      component: (<ErrorBoundary><LearningRecommendations /></ErrorBoundary>)
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: <Activity className="h-4 w-4" strokeWidth={1.5} />,
      component: (<ErrorBoundary><LearningAnalytics /></ErrorBoundary>)
    },
    {
      id: 'achievements',
      label: 'Achievements',
      icon: <Trophy className="h-4 w-4" strokeWidth={1.5} />,
      component: (<ErrorBoundary><Achievements /></ErrorBoundary>)
    },
    {
      id: 'learning',
      label: 'Learning path',
      icon: <BookOpen className="h-4 w-4" strokeWidth={1.5} />,
      component: (<ErrorBoundary><LearningPath /></ErrorBoundary>)
    }
  ];

  // The active tab lives in the URL (?tab=...) so it can be linked to and survives reloads.
  const requestedTab = searchParams.get('tab');
  const activeTab = tabs.some(tab => tab.id === requestedTab) ? requestedTab! : 'overview';
  const setActiveTab = (tabId: string) => {
    setSearchParams(tabId === 'overview' ? {} : { tab: tabId }, { replace: true });
  };

  const activeComponent = tabs.find(tab => tab.id === activeTab)?.component;

  return (
    <div className="min-h-screen">
      <Navigation />
      <div className="mx-auto flex max-w-[1600px] pt-14">
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 border-r border-border px-3 py-6 lg:block">
          <p className="mb-2 px-3 text-[13px] text-subtle">Dashboard</p>
          <nav aria-label="Dashboard sections" className="flex flex-col gap-0.5">
            {tabs.map(tab => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-9 items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors duration-150 ${
                    active
                      ? 'bg-raised text-foreground shadow-[inset_0_1px_0_hsl(0_0%_100%/0.06)]'
                      : 'text-muted-foreground hover:bg-raised/60 hover:text-foreground'
                  }`}
                >
                  <span className={active ? 'text-primary' : 'text-subtle'}>{tab.icon}</span>
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 px-4 pb-16 pt-4 sm:px-6 lg:px-8 lg:pt-8">
          <nav
            aria-label="Dashboard sections"
            className="sticky top-14 z-30 -mx-4 mb-5 border-b border-border bg-background px-4 sm:-mx-6 sm:px-6 lg:hidden"
          >
            <div className="flex gap-1 overflow-x-auto py-2 scrollbar-hide">
              {tabs.map(tab => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm transition-colors duration-150 ${
                      active ? 'bg-raised text-foreground' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </nav>

          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <Suspense fallback={<TabLoading />}>{activeComponent}</Suspense>
          </motion.div>
        </main>
      </div>
      <Footer />
    </div>
  );
};

export default Dashboard; 