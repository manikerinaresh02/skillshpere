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
  <section className="pb-20 pt-28 sm:pt-32 lg:pb-28 lg:pt-40">
    <div className="container mx-auto px-6">
      <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16 xl:gap-24">
        <motion.div {...enter}>
          <h1 className="mb-6 text-[40px] leading-[1.05] tracking-[-0.025em] sm:text-[56px] xl:text-[60px]">
            Learn the skills <br className="hidden sm:block" />
            employers are <br className="hidden sm:block" />
            hiring for
          </h1>
          <p className="mb-8 max-w-[36rem] text-lg leading-[1.6] text-muted-foreground">
            See which skills show up in real job ads where you live, test where you stand, and get a learning
            path for the gaps that matter most.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg" className="btn-primary h-12 rounded-[10px] px-6 text-[15px]">
              <Link to="/register">Get started free</Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="h-12 rounded-[10px] px-5 text-[15px] text-muted-foreground hover:text-foreground">
              <a href="#skills">See how it works</a>
            </Button>
          </div>
          <p className="meta mt-6">Free · no card needed · job data from Adzuna</p>
        </motion.div>

        <motion.div {...enter} transition={{ ...enter.transition, delay: 0.06 }}>
          <SkillDemandPreview />
        </motion.div>
      </div>
    </div>
  </section>
);
