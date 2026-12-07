import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { SkillGlobe } from '@/components/three-d/SkillGlobe';
import { TiltCard } from '@/components/three-d/TiltCard';

const POINTS = [
  'See which skills employers are hiring for',
  'Test your level and track your progress',
  'Learn with study groups and live sessions',
];

/** Split-screen frame for the sign-in, sign-up and password pages. */
export const AuthLayout = ({ children }: { children: ReactNode }) => (
  <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <aside className="relative hidden overflow-hidden border-r border-border/60 bg-card/40 lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
      <div className="pointer-events-none absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-primary/20 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-secondary/10 blur-3xl" aria-hidden />

      <Logo size={38} className="relative" />

      <div className="relative max-w-md">
        {/* Full size on tall screens, smaller on laptops with short windows. */}
        <SkillGlobe size={220} className="mb-14 ml-16 [@media(max-height:799px)]:hidden" />
        <SkillGlobe size={150} className="mb-9 ml-12 hidden [@media(max-height:799px)]:block" />
        <h2 className="mb-6 text-4xl font-extrabold leading-tight xl:text-5xl">
          Build the skills <span className="text-gradient">that get you hired</span>
        </h2>
        <ul className="space-y-4">
          {POINTS.map(point => (
            <li key={point} className="flex items-start gap-3 text-muted-foreground">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
              {point}
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-sm text-muted-foreground">© {new Date().getFullYear()} SkillSphere</p>
    </aside>

    <main className="relative flex items-center justify-center px-4 py-10 sm:px-8">
      <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-primary/10 blur-3xl lg:hidden" aria-hidden />
      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-8 lg:hidden">
          <SkillGlobe size={110} className="mt-6" />
          <Logo size={38} wordmarkClassName="text-2xl" />
        </div>
        <TiltCard>{children}</TiltCard>
      </div>
    </main>
  </div>
);
