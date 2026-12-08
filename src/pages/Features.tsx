import { Navigation } from '@/components/Navigation';
import { Footer } from '@/components/Footer';
import { PageHero } from '@/components/marketing/PageHero';
import { CtaBanner } from '@/components/marketing/CtaBanner';
import {
  BarChart3,
  BookOpen,
  Check,
  ClipboardCheck,
  Globe,
  KeyRound,
  LineChart,
  RefreshCw,
  Smartphone,
  Trophy,
  Users,
  Video,
} from 'lucide-react';

const FEATURES = [
  {
    icon: LineChart,
    title: 'Market insights',
    description: 'Job counts, salary ranges and demand for the skills you track, taken from live job ads.',
    benefits: ['Data from the Adzuna jobs API', 'Choose your country', 'Daily snapshots build a trend'],
  },
  {
    icon: ClipboardCheck,
    title: 'Skill assessments',
    description: 'Short multiple-choice tests that score your level and save the result to your profile.',
    benefits: ['Instant scoring', 'History of past attempts', 'Feeds your recommendations'],
  },
  {
    icon: BookOpen,
    title: 'Learning recommendations',
    description: 'Free courses, docs and projects ranked by your skills, test scores and job demand.',
    benefits: ['Curated free catalog', 'Thumbs up or down to tune it', 'Track time and progress'],
  },
  {
    icon: Users,
    title: 'Study groups',
    description: 'Create or join a group to chat in real time, share files and keep each other on track.',
    benefits: ['Real-time chat', 'Private file sharing', 'Group admins and size limits'],
  },
  {
    icon: Video,
    title: 'Live sessions',
    description: 'Schedule a session, let others register, then meet and chat while it is live.',
    benefits: ['Register ahead of time', 'Live chat', "See who's in the room"],
  },
  {
    icon: Trophy,
    title: 'Achievements and analytics',
    description: 'Streaks, milestones and charts that show how your learning adds up over time.',
    benefits: ['Learning streaks', 'Weekly activity charts', 'Badges as you progress'],
  },
];

const PLATFORM = [
  { icon: RefreshCw, title: 'Updates in real time', description: 'Chat, groups and sessions update without reloading' },
  { icon: KeyRound, title: 'Secure sign-in', description: 'Email confirmation and optional 2-step verification' },
  { icon: Globe, title: 'Several countries', description: 'Market data for the UK, US, India and more' },
  { icon: Smartphone, title: 'Works on your phone', description: 'Every page adapts to small screens' },
  { icon: BarChart3, title: 'Your data stays yours', description: 'Row-level security keeps each account private' },
];

const Features = () => (
  <div className="min-h-screen">
    <Navigation />

    <PageHero
      eyebrow="Features"
      title="Six tools built around real job ads"
      description="Market data, assessments, recommendations and people to learn with, sharing one profile so each tool knows what the others found."
    />

    <section className="container mx-auto max-w-6xl px-6 pb-16">
      <ul>
        {FEATURES.map(feature => (
          <li key={feature.title} className="grid gap-6 border-t border-border py-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="flex gap-4">
              <feature.icon className="mt-1 h-[18px] w-[18px] shrink-0 text-subtle" strokeWidth={1.5} />
              <div>
                <h2 className="mb-2 text-xl">{feature.title}</h2>
                <p className="max-w-xl leading-relaxed text-muted-foreground">{feature.description}</p>
              </div>
            </div>
            <ul className="space-y-2 md:pt-1">
              {feature.benefits.map(benefit => (
                <li key={benefit} className="flex items-center gap-2.5 text-sm text-foreground/90">
                  <Check className="h-4 w-4 shrink-0 text-subtle" strokeWidth={1.5} />
                  {benefit}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>

    <section className="container mx-auto max-w-6xl px-6 pb-20">
      <h2 className="mb-2 text-[28px]">Built to be dependable</h2>
      <p className="mb-8 text-muted-foreground">The details that make it pleasant to use every day</p>
      <div className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-5">
        {PLATFORM.map(item => (
          <div key={item.title} className="bg-card p-5">
            <item.icon className="mb-3 h-[18px] w-[18px] text-subtle" strokeWidth={1.5} />
            <h3 className="mb-1 text-sm text-foreground">{item.title}</h3>
            <p className="text-sm text-muted-foreground">{item.description}</p>
          </div>
        ))}
      </div>
    </section>

    <CtaBanner />
    <Footer />
  </div>
);

export default Features;
