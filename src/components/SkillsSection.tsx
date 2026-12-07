import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, ClipboardCheck, LineChart, Trophy, Users, Video } from 'lucide-react';
import { Button } from './ui/button';
import { Reveal } from './motion/Reveal';

const STEPS = [
  {
    step: '01',
    title: 'See what the market wants',
    text: 'Job counts, salaries and skill demand from live job ads in your country, refreshed daily.',
  },
  {
    step: '02',
    title: 'Measure where you stand',
    text: 'Short skill assessments score your level and show the gaps worth closing first.',
  },
  {
    step: '03',
    title: 'Follow your learning path',
    text: 'Free courses and projects picked for your skills and goals, with progress you can track.',
  },
];

const FEATURES = [
  { icon: LineChart, title: 'Market insights', text: 'Demand, salary ranges and trends for the skills you track.', tone: 'primary' },
  { icon: ClipboardCheck, title: 'Skill assessments', text: 'Quick tests that save your scores and track improvement.', tone: 'secondary' },
  { icon: BookOpen, title: 'Recommendations', text: 'A curated catalog of free courses ranked for you.', tone: 'primary' },
  { icon: Users, title: 'Study groups', text: 'Chat in real time and share files with people learning the same thing.', tone: 'secondary' },
  { icon: Video, title: 'Live sessions', text: 'Schedule a session, invite others and talk it through together.', tone: 'primary' },
  { icon: Trophy, title: 'Achievements', text: 'Streaks and milestones that reward steady progress.', tone: 'secondary' },
] as const;

export const SkillsSection = () => {
  const navigate = useNavigate();

  return (
    <section id="skills" className="section relative scroll-mt-20 overflow-hidden">
      <div className="container relative z-10 mx-auto px-6">
        <Reveal className="mx-auto mb-14 max-w-2xl text-center">
          <span className="eyebrow mb-5">How it works</span>
          <h2 className="mb-4 text-3xl font-extrabold sm:text-4xl lg:text-5xl">
            From job ads to a <span className="text-gradient">plan you can follow</span>
          </h2>
          <p className="text-lg text-muted-foreground">
            SkillSphere connects what employers are hiring for with what you know today.
          </p>
        </Reveal>

        <div className="mb-20 grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal key={s.step} delay={i * 0.1} className="glass-card card-hover rounded-2xl p-7">
              <span className="font-poppins text-sm font-bold text-primary">{s.step}</span>
              <h3 className="mb-2 mt-3 text-xl font-semibold">{s.title}</h3>
              <p className="leading-relaxed text-muted-foreground">{s.text}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <h2 className="text-2xl font-bold sm:text-3xl">Everything in one dashboard</h2>
        </Reveal>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 0.08} className="glass-card card-hover flex gap-4 rounded-2xl p-6">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  f.tone === 'primary' ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary'
                }`}
              >
                <f.icon className="h-5 w-5" />
              </span>
              <div>
                <h3 className="mb-1 font-semibold">{f.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{f.text}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-20">
          <div className="glass-card relative mx-auto max-w-3xl overflow-hidden rounded-3xl p-10 text-center">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" aria-hidden />
            <h3 className="relative mb-3 text-2xl font-bold sm:text-3xl">Where do your skills stand?</h3>
            <p className="relative mx-auto mb-7 max-w-lg text-muted-foreground">
              Take a short assessment and get recommendations tailored to your career goals.
            </p>
            <Button
              onClick={() => navigate('/dashboard?tab=skills')}
              size="lg"
              className="btn-primary group relative h-12 rounded-xl px-7 text-base"
            >
              Analyze My Skills
              <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
};
