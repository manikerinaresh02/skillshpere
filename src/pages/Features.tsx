import { Navigation } from '@/components/Navigation';
import { Footer } from '@/components/Footer';
import { PageHero } from '@/components/marketing/PageHero';
import { CtaBanner } from '@/components/marketing/CtaBanner';
import { Reveal } from '@/components/motion/Reveal';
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
    title: 'Achievements & analytics',
    description: 'Streaks, milestones and charts that show how your learning adds up over time.',
    benefits: ['Learning streaks', 'Weekly activity charts', 'Badges as you progress'],
  },
];

const PLATFORM = [
  { icon: RefreshCw, title: 'Updates in real time', description: 'Chat, groups and sessions update without reloading.' },
  { icon: KeyRound, title: 'Secure sign-in', description: 'Email confirmation and optional 2-step verification.' },
  { icon: Globe, title: 'Several countries', description: 'Market data for the UK, US, India and more.' },
  { icon: Smartphone, title: 'Works on your phone', description: 'Every page adapts to small screens.' },
  { icon: BarChart3, title: 'Your data stays yours', description: 'Row-level security keeps each account private.' },
];

const Features = () => (
  <div className="min-h-screen">
    <Navigation />

    <PageHero
      eyebrow="Features"
      title={
        <>
          Everything you need to <span className="text-gradient">grow your skills</span>
        </>
      }
      description="Market data, assessments, recommendations and people to learn with, in one place."
    />

    <section className="container mx-auto px-6 py-12">
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature, index) => {
          const teal = index % 2 === 1;
          return (
            <Reveal
              key={feature.title}
              delay={(index % 3) * 0.08}
              className="glass-card card-hover flex h-full flex-col rounded-2xl p-7"
            >
              <span
                className={`mb-5 flex h-12 w-12 items-center justify-center rounded-xl ${
                  teal ? 'bg-secondary/10 text-secondary' : 'bg-primary/10 text-primary'
                }`}
              >
                <feature.icon className="h-6 w-6" />
              </span>
              <h2 className="mb-2 text-xl font-semibold">{feature.title}</h2>
              <p className="mb-5 leading-relaxed text-muted-foreground">{feature.description}</p>
              <ul className="mt-auto space-y-2">
                {feature.benefits.map(benefit => (
                  <li key={benefit} className="flex items-center gap-2 text-sm text-foreground/90">
                    <Check className={`h-4 w-4 shrink-0 ${teal ? 'text-secondary' : 'text-primary'}`} />
                    {benefit}
                  </li>
                ))}
              </ul>
            </Reveal>
          );
        })}
      </div>
    </section>

    <section className="container mx-auto px-6 py-16">
      <Reveal className="mx-auto mb-10 max-w-2xl text-center">
        <h2 className="mb-3 text-3xl font-extrabold sm:text-4xl">Built to be dependable</h2>
        <p className="text-lg text-muted-foreground">The details that make it pleasant to use every day.</p>
      </Reveal>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {PLATFORM.map((item, index) => (
          <Reveal key={item.title} delay={index * 0.06} className="rounded-2xl border border-border/60 bg-card/40 p-5">
            <item.icon className="mb-3 h-5 w-5 text-secondary" />
            <h3 className="mb-1 text-sm font-semibold">{item.title}</h3>
            <p className="text-sm text-muted-foreground">{item.description}</p>
          </Reveal>
        ))}
      </div>
    </section>

    <CtaBanner />
    <Footer />
  </div>
);

export default Features;
