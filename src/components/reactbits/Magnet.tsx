import React, { useRef, useState } from 'react';

interface MagnetProps {
  children: React.ReactNode;
  magnetStrength?: number;
  disabled?: boolean;
  className?: string;
}

/**
 * React Bits-style Magnet: gently pulls the wrapped CTA toward the pointer on hover.
 */
export const Magnet: React.FC<MagnetProps> = ({
  children,
  magnetStrength = 4,
  disabled = false,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = (e.clientX - cx) / Math.max(1, magnetStrength);
    const dy = (e.clientY - cy) / Math.max(1, magnetStrength);
    setActive(true);
    setOffset({ x: Math.max(-10, Math.min(10, dx)), y: Math.max(-8, Math.min(8, dy)) });
  };

  const handleLeave = () => {
    setActive(false);
    setOffset({ x: 0, y: 0 });
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`inline-block ${className}`}
    >
      <div
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
          transition: active
            ? 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)'
            : 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
};
