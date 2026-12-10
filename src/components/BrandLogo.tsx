import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'emblem' | 'mark';
  showWordmark?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-8 h-8', icon: 'w-8 h-8', text: 'text-[15px] sm:text-base' },
  md: { box: 'w-9 h-9', icon: 'w-9 h-9', text: 'text-base' },
  lg: { box: 'w-12 h-12', icon: 'w-12 h-12', text: 'text-xl' },
} as const;

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  variant = 'emblem',
  showWordmark = true,
  className = '',
  wordmarkClassName = 'text-neutral-950',
}) => {
  const dims = SIZE_MAP[size];
  const isEmblem = variant === 'emblem';

  const orbitStroke = isEmblem ? '#FFFFFF' : '#132518';
  const nodeFill = isEmblem ? '#B6CE9F' : '#356B2B';
  const leafFill = isEmblem ? '#B6CE9F' : '#356B2B';
  const veinStroke = isEmblem ? '#132518' : '#FFFFFF';
  const furrowStroke = isEmblem ? '#5CA14B' : '#8BB472';

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        className={`${dims.box} rounded-full shrink-0 flex items-center justify-center ${
          isEmblem ? 'bg-[#132518] shadow-inner' : ''
        }`}
      >
        <svg
          viewBox="0 0 32 32"
          className={dims.icon}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M 6.8 14.6 A 9.5 9.5 0 0 1 21.4 9.3"
            stroke={orbitStroke}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="24.1" cy="12.1" r="1.7" fill={nodeFill} />
          <path
            d="M 9.6 21.8 C 9.6 15.5, 14.3 12.1, 20.6 12.3 C 20.4 18.5, 16.9 22.1, 9.6 21.8 Z"
            fill={leafFill}
          />
          <path
            d="M 9.6 21.8 Q 13.8 17.9 17.4 15.4"
            stroke={veinStroke}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M 10.6 24.4 C 14.3 22.3, 19.3 22.3, 23.2 24.1"
            stroke={furrowStroke}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {showWordmark && (
        <span className={`font-bold tracking-tight ${dims.text} ${wordmarkClassName}`}>
          Field<span className="text-[#356B2B]">Shift</span>
        </span>
      )}
    </span>
  );
};
