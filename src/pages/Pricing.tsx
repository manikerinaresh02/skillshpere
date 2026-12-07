import { Link } from 'react-router-dom';
import { Check, Clock, Sparkles, Users } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { Footer } from '@/components/Footer';
import { PageHero } from '@/components/marketing/PageHero';
import { CtaBanner } from '@/components/marketing/CtaBanner';
import { Reveal } from '@/components/motion/Reveal';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const FREE_FEATURES = [
  'Live job-market insights for your skills',
  'Skill assessments with saved scores',
  'Course recommendations picked for you',
  'Learning path with progress and time tracking',
  'Study groups with real-time chat and file sharing',
  'Live sessions with registration and chat',
  'Learning analytics and achievements',
  '2-step verification for your account',
];

const FUTURE_PLANS = [
  {
    name: 'Pro',
    icon: Sparkles,
    description: 'For individuals who want more help with their job search.',
    ideas: ['Email alerts for new matching jobs', 'Saved jobs and applications', 'Longer salary and demand history'],
    cta: { label: 'Tell us what you need', to: '/contact?subject=feedback' },
  },
  {
    name: 'Teams',
    icon: Users,
    description: 'For classes, bootcamps and teams learning together.',
    ideas: ['Private spaces for a class or team', 'Progress overview for instructors', 'Group invitations by email'],
    cta: { label: 'Get in touch', to: '/contact?subject=partnership' },
  },
];

const FAQ = [
  {
    question: 'Is SkillSphere really free?',
    answer: 'Yes. Every feature in the dashboard today is free to use. There is no trial period and no card is needed to sign up.',
  },
  {
    question: 'Will I be charged later?',
    answer: 'No one is ever charged without choosing a paid plan themselves. SkillSphere has no payment system today.',
  },
  {
    question: 'When will Pro and Teams be available?',
    answer: "They don't have a date yet. We are deciding what to build based on feedback, so tell us what would help you.",
  },
  {
    question: 'Is my data private?',
    answer: 'Your profile, scores and learning activity are protected by database security rules so other users cannot read them.',
  },
];

const Pricing = () => (
  <div className="min-h-screen">
    <Navigation />

    <PageHero
      eyebrow="Pricing"
      title={<>Free while <span className="text-gradient">we grow</span></>}
      description="Every feature available today is free. Paid plans may come later, and we'll build them around what you tell us you need."
    />

    <section className="container mx-auto px-6 py-12">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Reveal className="relative">
          <div className="absolute -top-3 left-8 z-10">
            <Badge className="border-0 bg-gradient-primary px-3 py-1 text-primary-foreground shadow-glow">Available now</Badge>
          </div>
          <Card className="glass-card h-full rounded-2xl border-primary/40 ring-1 ring-primary/20">
            <CardContent className="flex h-full flex-col p-8">
              <h2 className="mb-1 text-2xl font-bold">Free</h2>
              <p className="mb-6 text-muted-foreground">Everything SkillSphere does today.</p>
              <div className="mb-8 flex items-baseline gap-2">
                <span className="font-poppins text-5xl font-extrabold tabular-nums">$0</span>
                <span className="text-muted-foreground">no card needed</span>
              </div>
              <ul className="mb-8 grid gap-3 sm:grid-cols-2">
                {FREE_FEATURES.map(feature => (
                  <li key={feature} className="flex items-start gap-3 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {feature}
                  </li>
                ))}
              </ul>
              <Button asChild size="lg" className="btn-primary mt-auto h-12 rounded-xl text-base">
                <Link to="/register">Get started free</Link>
              </Button>
            </CardContent>
          </Card>
        </Reveal>

        <div className="grid gap-6">
          {FUTURE_PLANS.map((plan, index) => (
            <Reveal key={plan.name} delay={0.1 + index * 0.08}>
              <Card className="h-full rounded-2xl border-border/60 bg-card/40">
                <CardContent className="p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                        <plan.icon className="h-5 w-5" />
                      </span>
                      <h2 className="text-xl font-bold">{plan.name}</h2>
                    </div>
                    <Badge variant="outline" className="gap-1 text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      Coming later
                    </Badge>
                  </div>
                  <p className="mb-4 text-sm text-muted-foreground">{plan.description}</p>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ideas we're exploring</p>
                  <ul className="mb-5 space-y-2">
                    {plan.ideas.map(idea => (
                      <li key={idea} className="flex items-start gap-2 text-sm text-foreground/90">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
                        {idea}
                      </li>
                    ))}
                  </ul>
                  <Button asChild variant="outline" className="w-full bg-card/60">
                    <Link to={plan.cta.to}>{plan.cta.label}</Link>
                  </Button>
                </CardContent>
              </Card>
            </Reveal>
          ))}
        </div>
      </div>
    </section>

    <section className="container mx-auto px-6 py-16">
      <Reveal className="mb-10 text-center">
        <h2 className="text-3xl font-extrabold sm:text-4xl">Frequently asked questions</h2>
      </Reveal>
      <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
        {FAQ.map((faq, index) => (
          <Reveal key={faq.question} delay={(index % 2) * 0.08}>
            <Card className="glass-card h-full rounded-2xl">
              <CardContent className="p-6">
                <h3 className="mb-2 font-semibold text-foreground">{faq.question}</h3>
                <p className="text-sm text-muted-foreground">{faq.answer}</p>
              </CardContent>
            </Card>
          </Reveal>
        ))}
      </div>
    </section>

    <CtaBanner title="Ready to get started?" />
    <Footer />
  </div>
);

export default Pricing;
