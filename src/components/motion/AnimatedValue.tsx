import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

const NUMBER = /^([^\d-]*)(-?[\d,]*\.?\d+)(.*)$/s;

/**
 * Shows a value such as "42", "$58,300" or "12.5h", counting the number up from
 * zero the first time it appears. Text without a number is shown as is.
 */
export const AnimatedValue = ({ value }: { value: string | number }) => {
  const text = String(value);
  const match = NUMBER.exec(text);
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(match && !reduce ? `${match[1]}0${match[3]}` : text);
  const done = useRef(false);

  useEffect(() => {
    if (!match || reduce || done.current) {
      setShown(text);
      return;
    }
    const [, prefix, num, suffix] = match;
    const target = parseFloat(num.replace(/,/g, ''));
    const decimals = (num.split('.')[1] ?? '').length;
    const grouped = num.includes(',');
    const controls = animate(0, target, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: v => {
        const n = grouped
          ? v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
          : v.toFixed(decimals);
        setShown(`${prefix}${n}${suffix}`);
      },
      onComplete: () => {
        done.current = true;
        setShown(text);
      },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, reduce]);

  // Screen readers (and tests) get the final value; the count-up is visual only.
  if (shown === text) return <span className="tabular-nums">{text}</span>;
  return (
    <span className="tabular-nums">
      <span className="sr-only">{text}</span>
      <span aria-hidden>{shown}</span>
    </span>
  );
};
