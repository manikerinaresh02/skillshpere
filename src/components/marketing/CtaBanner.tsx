import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

/** Closing call to action shared by the marketing pages. */
export const CtaBanner = ({
  title = 'Ready to plan your next skill?',
  text = 'Create a free account, add the skills you have, and see where the market is heading.',
}: { title?: string; text?: string }) => (
  <section className="container mx-auto max-w-6xl px-6 pb-24">
    <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-border bg-card p-8 sm:flex-row sm:items-center sm:p-10">
      <div>
        <h2 className="mb-2 text-2xl">{title}</h2>
        <p className="max-w-lg text-muted-foreground">{text}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button asChild size="lg" className="btn-primary h-12 rounded-[10px] px-6 text-[15px]">
          <Link to="/register">Get started free</Link>
        </Button>
        <Button asChild size="lg" variant="ghost" className="h-12 rounded-[10px] px-5 text-[15px] text-muted-foreground hover:text-foreground">
          <Link to="/dashboard">Open dashboard</Link>
        </Button>
      </div>
    </div>
  </section>
);
