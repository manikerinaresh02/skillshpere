import { createElement, type HTMLAttributes, type ReactNode } from 'react';

interface RevealProps extends HTMLAttributes<HTMLElement> {
  /** Element to render, a div by default. */
  as?: 'div' | 'li' | 'section';
  /** Kept for existing call sites; sections no longer animate on scroll. */
  delay?: number;
  y?: number;
  children?: ReactNode;
}

/**
 * A section wrapper. Content used to fly in on scroll; pages now have one short
 * entrance on load instead, so this renders the content as it is.
 */
export const Reveal = ({ as = 'div', delay: _delay, y: _y, children, ...rest }: RevealProps) =>
  createElement(as, rest, children);
