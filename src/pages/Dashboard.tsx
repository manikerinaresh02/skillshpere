import { Suspense, useRef } from 'react';
import { lazyPage } from '@/lib/lazyPage';
import { useSearchParams } from 'react-router-dom';
import { useTiltCards } from '@/hooks/use-tilt-cards';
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
  Sparkles
} from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const contentRef = useRef<HTMLDivElement>(null);
  useTiltCards(contentRef);

  const tabs = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <BarChart3 className="w-4 h-4" />,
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
      icon: <TrendingUp className="w-4 h-4" />,
      component: (<ErrorBoundary><MarketInsights /></ErrorBoundary>)
    },
    {
      id: 'skills',
      label: 'Assessment',
      icon: <Brain className="w-4 h-4" />,
      component: (<ErrorBoundary><SkillAssessment /></ErrorBoundary>)
    },
    {
      id: 'collaboration',
      label: 'Study Groups',
      icon: <Users className="w-4 h-4" />,
      component: (<ErrorBoundary><StudyGroup /></ErrorBoundary>)
    },
    {
      id: 'live-sessions',
      label: 'Live Sessions',
      icon: <Video className="w-4 h-4" />,
      component: (<ErrorBoundary><LiveSession /></ErrorBoundary>)
    },
    {
      id: 'ai',
      label: 'Recommendations',
      icon: <Sparkles className="w-4 h-4" />,
      component: (<ErrorBoundary><LearningRecommendations /></ErrorBoundary>)
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: <Activity className="w-4 h-4" />,
      component: (<ErrorBoundary><LearningAnalytics /></ErrorBoundary>)
    },
    {
      id: 'achievements',
      label: 'Achievements',
      icon: <Trophy className="w-4 h-4" />,
      component: (<ErrorBoundary><Achievements /></ErrorBoundary>)
    },
    {
      id: 'learning',
      label: 'Learning Path',
      icon: <BookOpen className="w-4 h-4" />,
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
      <div className="container mx-auto px-4 sm:px-6 pb-12 pt-20 sm:pt-24">
        <nav
          aria-label="Dashboard sections"
          className="sticky top-16 z-30 -mx-4 mb-6 border-b border-border/60 bg-background/80 px-4 backdrop-blur-xl sm:mx-0 sm:mb-8 sm:rounded-2xl sm:border sm:bg-card/60 sm:px-1.5"
        >
          <div className="flex gap-1 overflow-x-auto py-1.5 scrollbar-hide">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-200 xl:px-4 ${
                    active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="dashboard-tab"
                      className="absolute inset-0 rounded-xl border border-primary/30 bg-primary/10"
                      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                    />
                  )}
                  <span className={`relative ${active ? 'text-primary' : ''}`}>{tab.icon}</span>
                  <span className="relative">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div ref={contentRef}>
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 14, rotateX: 5, transformPerspective: 1200 }}
          animate={{ opacity: 1, y: 0, rotateX: 0, transformPerspective: 1200 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: '50% 0%' }}
        >
          <Suspense fallback={<TabLoading />}>{activeComponent}</Suspense>
        </motion.div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Dashboard; 