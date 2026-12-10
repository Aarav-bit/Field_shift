import React from 'react';
import { ExternalLink } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onOpenDashboard?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenDashboard }) => {
  return (
    <footer className="bg-white border-t border-neutral-100 py-10 px-5 sm:px-8">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <BrandLogo size="sm" showWordmark={false} />
          <div>
            <div className="text-sm font-bold text-neutral-950">
              Field<span className="text-[#356B2B]">Shift</span>
            </div>
            <div className="text-xs text-neutral-500">
              NASA Space Apps Challenge 2026 · Adapting Farms with NASA Data
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-neutral-500">
          <a href="#hero" className="hover:text-neutral-950 transition-colors">
            Home
          </a>
          <a href="#showcase" className="hover:text-neutral-950 transition-colors">
            Solutions
          </a>
          {onOpenDashboard ? (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="hover:text-neutral-950 transition-colors cursor-pointer"
            >
              Dashboard
            </button>
          ) : (
            <a href="#dashboard" className="hover:text-neutral-950 transition-colors">
              Dashboard
            </a>
          )}
          <a
            href="https://www.spaceappschallenge.org/2026/challenges/adapting-farms-with-nasa-data/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#2A5622] hover:underline"
          >
            Challenge Page
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </footer>
  );
};
