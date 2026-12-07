import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Reveal } from '@/components/motion/Reveal';

/** Closing call to action shared by the marketing pages. */
export const CtaBanner = ({
  title = 'Ready to plan your next skill?',
  text = 'Create a free account, add the skills you have, and see where the market is heading.',
}: { title?: string; text?: string }) => (
  <section className="container mx-auto px-6 pb-24">
    <Reveal className="glass-card relative mx-auto max-w-4xl overflow-hidden rounded-3xl px-8 py-14 text-center">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[28rem] -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-24 right-0 h-40 w-72 rounded-full bg-secondary/10 blur-3xl" aria-hidden />
      <h2 className="relative mb-4 text-3xl font-extrabold sm:text-4xl">{title}</h2>
      <p className="relative mx-auto mb-8 max-w-xl text-lg text-muted-foreground">{text}</p>
      <div className="relative flex flex-col justify-center gap-3 sm:flex-row">
        <Button asChild size="lg" className="btn-primary group h-12 rounded-xl px-7 text-base">
          <Link to="/register">
            Get started free
            <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="h-12 rounded-xl bg-card/40 px-7 text-base">
          <Link to="/dashboard">Open dashboard</Link>
        </Button>
      </div>
    </Reveal>
  </section>
);
