import React, { useEffect, useRef, useState } from 'react';

interface CountUpProps {
  value: string;
  duration?: number;
  className?: string;
}

/**
 * React Bits-style CountUp: animates leading numeric values smoothly on viewport entry,
 * preserving suffixes like "%" or " Days" and leaving non-numeric labels ("Free") intact.
 */
export const CountUp: React.FC<CountUpProps> = ({
  value,
  duration = 1100,
  className = '',
}) => {
  const match = value.match(/^(\d+(?:\.\d+)?)(.*)$/);
  const numericTarget = match ? parseFloat(match[1]) : null;
  const suffix = match ? match[2] : '';

  const ref = useRef<HTMLSpanElement | null>(null);
  const [display, setDisplay] = useState<string>(value);
  const hasAnimated = useRef(false);

  useEffect(() => {
    setDisplay(value);
    hasAnimated.current = false;
  }, [value]);

  useEffect(() => {
    if (numericTarget === null || !ref.current) return;
    const el = ref.current;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || hasAnimated.current) return;
        hasAnimated.current = true;
        observer.disconnect();

        const start = performance.now();
        const isDecimal = String(match?.[1] ?? '').includes('.');

        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          const current = numericTarget * eased;
          setDisplay(`${isDecimal ? current.toFixed(1) : Math.round(current)}${suffix}`);
          if (t < 1) {
            requestAnimationFrame(tick);
          } else {
            setDisplay(value);
          }
        };

        requestAnimationFrame(tick);
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [numericTarget, suffix, duration, value]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
};
