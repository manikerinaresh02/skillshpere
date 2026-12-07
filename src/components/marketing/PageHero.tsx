import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface PageHeroProps {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  children?: ReactNode;
}

/** Heading block at the top of the marketing pages. */
export const PageHero = ({ eyebrow, title, description, children }: PageHeroProps) => (
  <section className="relative overflow-hidden pb-12 pt-32 text-center">
    <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
    <div className="pointer-events-none absolute left-1/2 top-10 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" aria-hidden />
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="container relative mx-auto max-w-3xl px-6"
    >
      <span className="eyebrow mb-6">{eyebrow}</span>
      <h1 className="mb-5 text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">{title}</h1>
      <p className="mx-auto max-w-2xl text-lg leading-relaxed text-muted-foreground">{description}</p>
      {children}
    </motion.div>
  </section>
);
