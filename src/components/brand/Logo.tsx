import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface LogoProps {
  /** Mark size in pixels. */
  size?: number;
  /** Link target; pass null for a plain (non-link) logo. */
  to?: string | null;
  className?: string;
  wordmarkClassName?: string;
}

/** The SkillSphere mark (same artwork as the favicon) and the name. */
export const Logo = ({ size = 24, to = '/', className, wordmarkClassName }: LogoProps) => {
  const content = (
    <>
      <img src="/favicon.svg" alt="" width={size} height={size} className="shrink-0 rounded-[22%]" />
      <span className={cn('text-[17px] font-semibold leading-none text-foreground', wordmarkClassName)}>SkillSphere</span>
    </>
  );
  const classes = cn('inline-flex items-center gap-2', className);
  return to === null ? (
    <span className={classes}>{content}</span>
  ) : (
    <Link to={to} className={classes} aria-label="SkillSphere home">
      {content}
    </Link>
  );
};
