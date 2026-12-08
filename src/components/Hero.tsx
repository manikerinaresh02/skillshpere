import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Button } from './ui/button';
import { SkillDemandPreview } from './marketing/SkillDemandPreview';

const enter = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
};

export const Hero = () => (
  <section className="flex min-h-[100svh] items-center pb-16 pt-28 lg:pt-24">
    <div className="container mx-auto px-6">
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        <motion.div {...enter}>
          <h1 className="mb-6 [text-wrap:balance] text-[40px] leading-[1.06] tracking-[-0.02em] sm:text-[56px] xl:text-[64px] xl:tracking-[-0.03em]">
            Learn the skills employers are hiring for
          </h1>
          <p className="mb-8 max-w-[36rem] text-lg leading-[1.6] text-muted-foreground">
            SkillSphere reads live job ads to show which skills are in demand where you live, tests where you stand,
            and turns the gap into a learning path, with study groups to keep you going
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg" className="btn-primary h-12 rounded-[10px] px-6 text-[15px]">
              <Link to="/register">Get started free</Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="h-12 rounded-[10px] px-5 text-[15px] text-muted-foreground hover:text-foreground">
              <a href="#skills">See how it works</a>
            </Button>
          </div>
        </motion.div>

        <motion.div {...enter} transition={{ ...enter.transition, delay: 0.06 }}>
          <SkillDemandPreview />
        </motion.div>
      </div>
    </div>
  </section>
);
