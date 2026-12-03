import React from 'react';
import { IMPACT_METRICS } from '../data/nasaChallengeData';

export const ImpactNumbers: React.FC = () => {
  return (
    <section id="impact" className="bg-white py-12 sm:py-16 px-5 sm:px-8 border-t border-neutral-100">
      <div className="max-w-6xl mx-auto">
        {/* Top Row: Two-Tone Heading + Short Explanation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-neutral-950">
              Challenge Impact{' '}
              <span className="text-neutral-400">in Numbers</span>
            </h2>
          </div>

          <div className="lg:col-span-6 lg:max-w-md lg:ml-auto">
            <p className="text-xs sm:text-sm leading-relaxed text-neutral-500">
              Combining open NASA Earth observations with local soil profiles
              and grower priorities drives measurable resilience—protecting
              aquifers, living soils, and long-term harvests.
            </p>
          </div>
        </div>

        {/* Bottom Row: 4-Column Bold Metric Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10 pt-10 sm:pt-12">
          {IMPACT_METRICS.map((item) => (
            <div key={item.label} className="space-y-1.5">
              <div className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] text-neutral-950">
                {item.value}
              </div>
              <div className="text-xs sm:text-[13px] font-medium text-neutral-500">
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
