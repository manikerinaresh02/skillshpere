import { Link } from 'react-router-dom';
import { BookOpen, ClipboardCheck, LineChart, Trophy, Users, Video } from 'lucide-react';
import { Button } from './ui/button';
import { Reveal } from './motion/Reveal';

const STEPS = [
  {
    step: '1',
    title: 'See what the market wants',
    text: 'Job counts, salaries and skill demand from live job ads in your country, refreshed daily.',
  },
  {
    step: '2',
    title: 'Measure where you stand',
    text: 'Short assessments score your level and show which gaps are worth closing first.',
  },
  {
    step: '3',
    title: 'Follow your learning path',
    text: 'Free courses and projects picked for your skills and goals, with progress you can track.',
  },
];

const FEATURES = [
  { icon: LineChart, title: 'Market insights', text: 'Demand, salary ranges and trends for the skills you track' },
  { icon: ClipboardCheck, title: 'Skill assessments', text: 'Quick tests that save your scores so you can see improvement' },
  { icon: BookOpen, title: 'Recommendations', text: 'Free courses from a curated catalog, ranked for your gaps' },
  { icon: Users, title: 'Study groups', text: 'Real-time chat and file sharing with people learning the same thing' },
  { icon: Video, title: 'Live sessions', text: 'Schedule a session, invite others and talk it through together' },
  { icon: Trophy, title: 'Achievements', text: 'Streaks and milestones for steady progress' },
];

export const SkillsSection = () => (
  <section id="skills" className="scroll-mt-20 border-t border-border py-24">
    <div className="container mx-auto px-6">
      <Reveal className="mb-12 max-w-2xl">
        <h2 className="mb-3 text-[32px] leading-tight tracking-[-0.01em] sm:text-[40px]">From job ads to a plan you can follow</h2>
        <p className="text-lg text-muted-foreground">
          SkillSphere connects what employers are hiring for with what you know today.
        </p>
      </Reveal>

      <ol className="mb-24 grid gap-x-8 gap-y-10 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <Reveal as="li" key={s.step} delay={i * 0.05} className="border-t border-border pt-6">
            <span className="meta">Step {s.step}</span>
            <h3 className="mb-2 mt-3 text-lg text-foreground">{s.title}</h3>
            <p className="leading-relaxed text-muted-foreground">{s.text}</p>
          </Reveal>
        ))}
      </ol>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Reveal>
          <h2 className="mb-3 text-[28px] leading-tight">Everything in one dashboard</h2>
          <p className="text-muted-foreground">Six tools that share your skills, scores and progress, so each one knows what the others found.</p>
        </Reveal>
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {FEATURES.map(f => (
            <li key={f.title} className="flex gap-3 border-t border-border py-5">
              <f.icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-subtle" strokeWidth={1.5} />
              <div>
                <h3 className="mb-1 text-[15px] text-foreground">{f.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <Reveal className="mt-24 flex flex-col items-start justify-between gap-6 rounded-2xl border border-border bg-card p-8 sm:flex-row sm:items-center sm:p-10">
        <div>
          <h2 className="mb-2 text-2xl">Where do your skills stand?</h2>
          <p className="max-w-lg text-muted-foreground">Take a ten-minute assessment and get courses picked for the gaps it finds.</p>
        </div>
        <Button asChild size="lg" className="btn-primary h-12 shrink-0 rounded-[10px] px-6 text-[15px]">
          <Link to="/dashboard?tab=skills">Take an assessment</Link>
        </Button>
      </Reveal>
    </div>
  </section>
);
