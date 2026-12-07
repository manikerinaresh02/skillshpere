import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

const MAX_TILT = 6; // degrees

/**
 * Tilts its content a little towards the mouse pointer, with a soft light
 * reflection. Does nothing on touch screens or when reduce-motion is on.
 */
export const TiltCard = ({ children, className }: { children: ReactNode; className?: string }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const frame = useRef<number>();
  const reduce = useReducedMotion();
  const [finePointer, setFinePointer] = useState(false);

  useEffect(() => {
    const query = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    if (!query) return;
    setFinePointer(query.matches);
    const onChange = (e: MediaQueryListEvent) => setFinePointer(e.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => () => {
    if (frame.current) cancelAnimationFrame(frame.current);
  }, []);

  const enabled = finePointer && !reduce;
  if (!enabled) return <div className={className}>{children}</div>;

  const onMove = (e: React.PointerEvent) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      card.style.transition = 'transform 120ms ease-out';
      card.style.transform = `rotateX(${(0.5 - y) * 2 * MAX_TILT}deg) rotateY(${(x - 0.5) * 2 * MAX_TILT}deg)`;
      if (glareRef.current) {
        glareRef.current.style.opacity = '1';
        glareRef.current.style.background =
          `radial-gradient(500px circle at ${x * 100}% ${y * 100}%, hsl(0 0% 100% / 0.07), transparent 45%)`;
      }
    });
  };

  const onLeave = () => {
    if (frame.current) cancelAnimationFrame(frame.current);
    const card = cardRef.current;
    if (card) {
      card.style.transition = 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)';
      card.style.transform = 'rotateX(0deg) rotateY(0deg)';
    }
    if (glareRef.current) glareRef.current.style.opacity = '0';
  };

  return (
    <div className={cn('[perspective:1200px]', className)}>
      <div
        ref={cardRef}
        data-tilt-card
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="relative will-change-transform [transform-style:preserve-3d]"
      >
        {children}
        <div
          ref={glareRef}
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300"
        />
      </div>
    </div>
  );
};
