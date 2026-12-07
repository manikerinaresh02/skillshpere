import { useEffect, type RefObject } from 'react';

const MAX_TILT = 4; // degrees
const MAX_HEIGHT = 420; // bigger cards (forms, chat, charts) stay still
const MAX_WIDTH = 720;
const SELECTOR = '.glass-card, [data-tilt]';
// Cards you type or choose answers in never move.
const FORM_FIELDS = 'input, textarea, select, [role="combobox"], [role="radiogroup"], [role="slider"]';

/**
 * Gives small cards inside `containerRef` a gentle 3D tilt towards the mouse,
 * with a soft light spot. One listener for the whole area, so cards need no
 * changes; add `data-tilt` to tilt something that isn't a `.glass-card`, or
 * `data-no-tilt` to opt a card out. Cards with form fields, and large cards,
 * stay still. Off on touch screens and with reduce-motion.
 */
export const useTiltCards = (containerRef: RefObject<HTMLElement>) => {
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window.matchMedia !== 'function') return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    let active: HTMLElement | null = null;
    let frame = 0;
    const timers = new WeakMap<HTMLElement, number>();

    const release = (el: HTMLElement) => {
      el.classList.remove('tilt-active');
      el.style.transition = 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = '';
      window.clearTimeout(timers.get(el));
      timers.set(el, window.setTimeout(() => {
        if (el !== active) el.style.transition = '';
      }, 460));
    };

    const onMove = (e: PointerEvent) => {
      if (!finePointer.matches || reduced.matches || e.pointerType !== 'mouse') return;
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(SELECTOR) ?? null;
      const card = target && container.contains(target) && !target.closest('[data-no-tilt]') ? target : null;
      if (card !== active) {
        if (active) release(active);
        active = null;
        if (card) {
          const { width, height } = card.getBoundingClientRect();
          if (width <= MAX_WIDTH && height <= MAX_HEIGHT && !card.querySelector(FORM_FIELDS)) active = card;
        }
      }
      if (!active) return;
      const el = active;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        el.classList.add('tilt-active');
        el.style.transition = 'transform 120ms ease-out';
        el.style.transform =
          `perspective(900px) rotateX(${(0.5 - y) * 2 * MAX_TILT}deg) rotateY(${(x - 0.5) * 2 * MAX_TILT}deg) translateY(-2px)`;
        el.style.setProperty('--mx', `${x * 100}%`);
        el.style.setProperty('--my', `${y * 100}%`);
      });
    };

    const onLeave = () => {
      cancelAnimationFrame(frame);
      if (active) release(active);
      active = null;
    };

    container.addEventListener('pointermove', onMove);
    container.addEventListener('pointerleave', onLeave);
    return () => {
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerleave', onLeave);
      cancelAnimationFrame(frame);
      if (active) release(active);
    };
  }, [containerRef]);
};
