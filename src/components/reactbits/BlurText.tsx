import React, { useEffect, useRef, useState } from 'react';

interface BlurTextProps {
  text: string;
  className?: string;
  delay?: number;
  direction?: 'top' | 'bottom';
  duration?: number;
}

/**
 * React Bits-style BlurText: reveals words from soft blur + slight offset into crisp focus.
 * Splits only on whitespace so Indic scripts (Devanagari/Gurmukhi) keep ligatures intact.
 */
export const BlurText: React.FC<BlurTextProps> = ({
  text,
  className = '',
  delay = 65,
  direction = 'bottom',
  duration = 520,
}) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const words = text.split(/\s+/).filter(Boolean);
  const translateStart = direction === 'top' ? '-12px' : '12px';

  return (
    <span ref={ref} className={`inline-flex flex-wrap gap-x-[0.26em] ${className}`}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          style={{
            transitionProperty: 'opacity, filter, transform',
            transitionDuration: `${duration}ms`,
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            transitionDelay: `${idx * delay}ms`,
            opacity: inView ? 1 : 0,
            filter: inView ? 'blur(0px)' : 'blur(8px)',
            transform: inView ? 'translate3d(0, 0, 0)' : `translate3d(0, ${translateStart}, 0)`,
          }}
          className="inline-block will-change-[opacity,filter,transform]"
        >
          {word}
        </span>
      ))}
    </span>
  );
};
