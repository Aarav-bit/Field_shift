import React from 'react';

interface ShinyTextProps {
  text: string;
  speed?: number;
  className?: string;
  tone?: 'light' | 'emerald';
}

/**
 * React Bits-style ShinyText: smooth sweeping highlight sheen across label text.
 */
export const ShinyText: React.FC<ShinyTextProps> = ({
  text,
  speed = 4.5,
  className = '',
  tone = 'light',
}) => {
  const gradient =
    tone === 'emerald'
      ? 'linear-gradient(120deg, #234B1C 38%, #B6CE9F 50%, #234B1C 62%)'
      : 'linear-gradient(120deg, rgba(255,255,255,0.72) 38%, rgba(255,255,255,1) 50%, rgba(255,255,255,0.72) 62%)';

  return (
    <span
      className={`reactbits-shiny-text inline-block text-transparent ${className}`}
      style={
        {
          backgroundImage: gradient,
          '--shiny-speed': `${speed}s`,
        } as React.CSSProperties
      }
    >
      {text}
    </span>
  );
};
