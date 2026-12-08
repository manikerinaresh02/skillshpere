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
  <section className="pb-12 pt-32">
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="container mx-auto max-w-6xl px-6"
    >
      <p className="eyebrow mb-4">{eyebrow}</p>
      <h1 className="mb-4 max-w-3xl [text-wrap:balance] text-[36px] leading-[1.1] tracking-[-0.02em] sm:text-[48px]">{title}</h1>
      <p className="max-w-2xl text-lg leading-[1.6] text-muted-foreground">{description}</p>
      {children}
    </motion.div>
  </section>
);
