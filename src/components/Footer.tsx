import React from 'react';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onOpenDashboard?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenDashboard }) => {
  return (
    <footer className="bg-[#101A10] border-t border-white/[0.08] py-3.5 px-5 sm:px-8">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[11.5px] text-white/50">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="sm" showWordmark={false} className="scale-75 origin-left opacity-80" />
          <span className="font-semibold text-white/80">
            Field<span className="text-[#9DBB86]">Shift</span>
          </span>
          <span className="text-white/25">·</span>
          <span>Smart Crop Rotation Advisor</span>
        </div>

        <div className="flex items-center gap-5">
          <a href="#hero" className="hover:text-white/90 transition-colors">
            Home
          </a>
          {onOpenDashboard ? (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="hover:text-white/90 transition-colors cursor-pointer"
            >
              Dashboard
            </button>
          ) : (
            <a href="#dashboard" className="hover:text-white/90 transition-colors">
              Dashboard
            </a>
          )}
        </div>
      </div>
    </footer>
  );
};
