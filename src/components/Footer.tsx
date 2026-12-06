import React from 'react';
import { ExternalLink } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-white border-t border-neutral-100 py-10 px-5 sm:px-8">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-full bg-[#132518] text-white flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M7 16c0-4.5 3.5-8 9-8 0 5.5-3.5 9-9 9Z" fill="#356B2B" fillOpacity="0.25" stroke="#B6CE9F" />
              <path d="M4 13a8.5 8.5 0 0 1 14-5.5" strokeLinecap="round" stroke="#FFFFFF" strokeOpacity="0.85" />
            </svg>
          </span>
          <div>
            <div className="text-sm font-bold text-neutral-950">FieldShift</div>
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
          <a href="#impact" className="hover:text-neutral-950 transition-colors">
            Impact
          </a>
          <a href="#simulator" className="hover:text-neutral-950 transition-colors">
            Rotation Lab
          </a>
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
