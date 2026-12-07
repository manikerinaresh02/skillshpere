import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface LogoProps {
  /** Icon size in pixels. */
  size?: number;
  /** Link target; pass null for a plain (non-link) logo. */
  to?: string | null;
  className?: string;
  wordmarkClassName?: string;
}

/** The SkillSphere mark (same artwork as the favicon) plus the word mark. */
export const Logo = ({ size = 36, to = '/', className, wordmarkClassName }: LogoProps) => {
  const content = (
    <>
      <img src="/favicon.svg" alt="" width={size} height={size} className="shrink-0 rounded-[28%] shadow-glow" />
      <span className={cn('font-poppins font-extrabold tracking-tight text-foreground text-xl', wordmarkClassName)}>
        Skill<span className="text-primary">Sphere</span>
      </span>
    </>
  );
  const classes = cn('inline-flex items-center gap-2.5', className);
  return to === null ? (
    <span className={classes}>{content}</span>
  ) : (
    <Link to={to} className={classes} aria-label="SkillSphere home">
      {content}
    </Link>
  );
};
