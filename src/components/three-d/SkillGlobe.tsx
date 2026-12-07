import { cn } from '@/lib/utils';

const MERIDIANS = [0, 30, 60, 90, 120, 150];
const LATITUDES = [-0.66, -0.33, 0, 0.33, 0.66];
const TAGS = [
  { label: 'Python', angle: 0, y: -0.45 },
  { label: 'React', angle: 72, y: 0.35 },
  { label: 'SQL', angle: 144, y: -0.1 },
  { label: 'AWS', angle: 216, y: 0.5 },
  { label: 'TypeScript', angle: 288, y: -0.3 },
];

/**
 * A slowly turning wireframe globe with skill tags orbiting it, drawn with CSS
 * 3D transforms. Purely decorative. It holds still when reduce-motion is on.
 */
export const SkillGlobe = ({ size = 260, className, showTags = true }: { size?: number; className?: string; showTags?: boolean }) => {
  const r = size / 2;
  return (
    <div
      aria-hidden
      className={cn('relative select-none', className)}
      style={{ width: size, height: size, perspective: size * 4 }}
    >
      {/* Glow and core behind the wireframe */}
      <div className="absolute inset-[-25%] rounded-full bg-primary/20 blur-3xl" />
      <div
        className="absolute inset-[18%] rounded-full"
        style={{
          background:
            'radial-gradient(circle at 35% 30%, hsl(var(--primary-glow) / 0.9), hsl(var(--primary) / 0.55) 45%, hsl(var(--background) / 0) 72%)',
          filter: 'blur(2px)',
        }}
      />

      <div className="globe-spin absolute inset-0" style={{ transformStyle: 'preserve-3d' }}>
        {MERIDIANS.map(deg => (
          <div
            key={`m${deg}`}
            className="absolute inset-0 rounded-full border border-primary/40"
            style={{ transform: `rotateY(${deg}deg)` }}
          />
        ))}
        {LATITUDES.map(y => {
          const scale = Math.sqrt(1 - y * y);
          return (
            <div
              key={`l${y}`}
              className={`absolute inset-0 rounded-full border ${y === 0 ? 'border-secondary/60' : 'border-secondary/25'}`}
              style={{ transform: `translateY(${y * r}px) rotateX(90deg) scale(${scale})` }}
            />
          );
        })}

        {showTags && TAGS.map(tag => (
          <div
            key={tag.label}
            className="absolute left-1/2 top-1/2"
            style={{
              transformStyle: 'preserve-3d',
              transform: `translateY(${tag.y * r}px) rotateY(${tag.angle}deg) translateZ(${r * 1.2}px)`,
            }}
          >
            <span
              className="block -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-border/70 bg-card/90 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-lg"
              style={{ backfaceVisibility: 'hidden' }}
            >
              <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-secondary align-middle" />
              {tag.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
