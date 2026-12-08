import { cn } from '@/lib/utils';

/**
 * A preview of the Market tab: how often each skill shows up in job ads, with
 * the skills the learner tracks in coral. Illustrative numbers, labelled as an
 * example, because this sits on pages people see before they sign in.
 */
const ROWS = [
  { skill: 'Python', share: 38, ads: 4812, mine: false },
  { skill: 'SQL', share: 31, ads: 3927, mine: true },
  { skill: 'JavaScript', share: 29, ads: 3664, mine: false },
  { skill: 'React', share: 22, ads: 2781, mine: true },
  { skill: 'AWS', share: 19, ads: 2405, mine: false },
  { skill: 'TypeScript', share: 14, ads: 1773, mine: true },
];

const MAX_SHARE = 40;

export const SkillDemandPreview = ({ compact = false, className }: { compact?: boolean; className?: string }) => {
  const rows = compact ? ROWS.slice(0, 4) : ROWS;
  return (
    <figure
      className={cn('overflow-hidden rounded-2xl border border-border bg-card', className)}
      aria-label="Example of the skill demand chart"
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-border" />
          <span className="h-2 w-2 rounded-full bg-border" />
          <span className="h-2 w-2 rounded-full bg-border" />
        </div>
        <span className="meta">Example data</span>
      </div>

      <div className={cn(compact ? 'p-5' : 'p-5 sm:p-6')}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-foreground">Skill demand · United States</p>
            <p className="mt-1 text-[13px] text-muted-foreground">Share of 12,640 software job ads, last 30 days</p>
          </div>
          {!compact && (
            <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-primary" />
              Your skills
            </span>
          )}
        </div>

        <ul className={cn(compact ? 'space-y-3' : 'space-y-4')}>
          {rows.map(row => (
            <li key={row.skill} className="grid grid-cols-[76px_1fr_auto] items-center gap-3 sm:grid-cols-[84px_1fr_auto]">
              <span className={cn('text-sm', row.mine ? 'text-foreground' : 'text-muted-foreground')}>{row.skill}</span>
              <span className="h-2 overflow-hidden rounded-[4px] bg-raised">
                <span
                  className={cn('block h-full rounded-[4px]', row.mine ? 'bg-primary' : 'bg-foreground/25')}
                  style={{ width: `${(row.share / MAX_SHARE) * 100}%` }}
                />
              </span>
              <span className="meta whitespace-nowrap text-right sm:w-[136px]">
                <span className="text-foreground/80">{row.share}%</span><span className="hidden sm:inline"> · {row.ads.toLocaleString('en-US')} ads</span>
              </span>
            </li>
          ))}
        </ul>

        {!compact && (
          <div className="mt-6 flex flex-col gap-3 rounded-xl bg-raised px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div>
              <p className="text-sm text-foreground">Biggest gap for you: AWS</p>
              <p className="meta mt-0.5">Mentioned in 2,405 of these ads</p>
            </div>
            <span className="self-start shrink-0 rounded-lg border border-border px-3 py-1.5 text-[13px] text-foreground sm:self-auto">Take the AWS test</span>
          </div>
        )}
      </div>
    </figure>
  );
};
