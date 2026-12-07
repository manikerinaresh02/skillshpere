import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, CheckCircle2, Sparkles, Users } from 'lucide-react';
import { Button } from './ui/button';

const ease = [0.22, 1, 0.36, 1] as const;

const fadeUp = (delay: number) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease },
});

/** Example rows for the illustrative dashboard preview. */
const PREVIEW_ROWS = [
  { skill: 'Python', value: 92 },
  { skill: 'React', value: 78 },
  { skill: 'SQL', value: 71 },
  { skill: 'AWS', value: 64 },
];

const HIGHLIGHTS = [
  'Live job-market data',
  'Free skill assessments',
  'Study groups & live sessions',
];

/** Illustration of the dashboard: an example, not live numbers. */
const ProductPreview = () => (
  <div className="relative mx-auto w-full max-w-md">
    <div className="absolute -inset-6 rounded-[2rem] bg-gradient-primary opacity-20 blur-3xl" aria-hidden />

    <motion.div {...fadeUp(0.35)} className="glass-card relative rounded-2xl p-6">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <BarChart3 className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">Skill demand</p>
            <p className="text-xs text-muted-foreground">Share of matching job ads</p>
          </div>
        </div>
        <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">Example</span>
      </div>

      <ul className="space-y-4">
        {PREVIEW_ROWS.map((row, i) => (
          <li key={row.skill}>
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="text-foreground/90">{row.skill}</span>
              <span className="tabular-nums text-muted-foreground">{row.value}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <motion.div
                className="h-full rounded-full bg-gradient-primary"
                initial={{ width: 0 }}
                animate={{ width: `${row.value}%` }}
                transition={{ duration: 1.1, delay: 0.6 + i * 0.12, ease }}
              />
            </div>
          </li>
        ))}
      </ul>
    </motion.div>

    <motion.div
      {...fadeUp(0.8)}
      className="glass-card absolute -bottom-16 -left-6 hidden items-center gap-3 rounded-xl px-4 py-3 sm:flex"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary/15 text-secondary">
        <CheckCircle2 className="h-5 w-5" />
      </span>
      <div>
        <p className="text-xs text-muted-foreground">Assessment passed</p>
        <p className="text-sm font-semibold">JavaScript · 84%</p>
      </div>
    </motion.div>

    <motion.div
      {...fadeUp(0.95)}
      className="glass-card absolute -right-4 -top-6 hidden items-center gap-2 rounded-xl px-3 py-2 sm:flex"
    >
      <span className="relative flex h-2.5 w-2.5">
        <span className="animate-pulse-glow h-2.5 w-2.5 rounded-full bg-secondary" />
      </span>
      <Users className="h-4 w-4 text-muted-foreground" />
      <span className="text-xs font-medium">Study group live</span>
    </motion.div>
  </div>
);

export const Hero = () => (
  <section className="relative flex min-h-[100svh] items-center overflow-hidden pb-20 pt-28">
    <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
    <div className="pointer-events-none absolute -left-32 top-24 h-96 w-96 rounded-full bg-primary/15 blur-3xl" aria-hidden />
    <div className="pointer-events-none absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-secondary/10 blur-3xl" aria-hidden />

    <div className="container relative z-10 mx-auto px-6">
      <div className="grid items-center gap-16 lg:grid-cols-[1.1fr_1fr]">
        <div className="text-center lg:text-left">
          <motion.span {...fadeUp(0)} className="eyebrow mb-6">
            <Sparkles className="h-3.5 w-3.5" />
            Career intelligence for learners
          </motion.span>

          <motion.h1
            {...fadeUp(0.1)}
            className="mb-6 text-4xl font-extrabold leading-[1.08] sm:text-5xl lg:text-6xl xl:text-7xl"
          >
            Learn the skills <br className="hidden sm:block" />
            employers <span className="text-gradient">actually want</span>
          </motion.h1>

          <motion.p {...fadeUp(0.2)} className="mx-auto mb-8 max-w-xl text-lg leading-relaxed text-muted-foreground lg:mx-0">
            See which skills are in demand from real job ads, test where you stand, and follow a learning
            path built around your goals, with study groups to keep you going.
          </motion.p>

          <motion.div {...fadeUp(0.3)} className="flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
            <Button asChild size="lg" className="btn-primary group h-12 rounded-xl px-7 text-base">
              <Link to="/dashboard">
                Explore Dashboard
                <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => document.getElementById('skills')?.scrollIntoView({ behavior: 'smooth' })}
              className="h-12 rounded-xl border-border bg-card/40 px-7 text-base hover:bg-card"
            >
              See how it works
            </Button>
          </motion.div>

          <motion.ul
            {...fadeUp(0.4)}
            className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground lg:justify-start"
          >
            {HIGHLIGHTS.map(item => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-secondary" />
                {item}
              </li>
            ))}
          </motion.ul>
        </div>

        <ProductPreview />
      </div>
    </div>
  </section>
);
