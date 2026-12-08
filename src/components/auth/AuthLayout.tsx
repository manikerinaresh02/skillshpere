import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/Logo';
import { SkillDemandPreview } from '@/components/marketing/SkillDemandPreview';

const POINTS = [
  'See which skills employers are hiring for',
  'Test your level and track your progress',
  'Learn with study groups and live sessions',
];

/** Split-screen frame for the sign-in, sign-up and password pages. */
export const AuthLayout = ({ children }: { children: ReactNode }) => (
  <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <aside className="hidden border-r border-border bg-deep lg:flex lg:flex-col lg:justify-between lg:p-12">
      <Logo />

      <div className="max-w-md">
        <h2 className="mb-5 [text-wrap:balance] text-[32px] leading-[1.15] tracking-[-0.01em]">Build the skills that get you hired</h2>
        <ul className="mb-10 space-y-2.5">
          {POINTS.map(point => (
            <li key={point} className="flex items-center gap-2.5 text-muted-foreground">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              {point}
            </li>
          ))}
        </ul>
        <SkillDemandPreview compact className="[@media(max-height:760px)]:hidden" />
      </div>

      <p className="text-[13px] text-subtle">© {new Date().getFullYear()} SkillSphere</p>
    </aside>

    <main className="flex items-center justify-center px-4 py-10 sm:px-8">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center lg:hidden">
          <Logo size={28} wordmarkClassName="text-xl" />
        </div>
        {children}
      </div>
    </main>
  </div>
);
