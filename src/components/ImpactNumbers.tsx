import React from 'react';
import { HealthResponse } from '../api/fieldshiftApi';
import { FARMER_COPY, FarmerLang } from '../i18n/farmerTranslations';
import { BlurText } from './reactbits/BlurText';
import { CountUp } from './reactbits/CountUp';
import { SpotlightCard } from './reactbits/SpotlightCard';

interface ImpactNumbersProps {
  health: HealthResponse | null;
  lang: FarmerLang;
}

export const ImpactNumbers: React.FC<ImpactNumbersProps> = ({ health, lang }) => {
  const copy = (FARMER_COPY[lang] ?? FARMER_COPY.en).impact;
  const metrics = copy.metrics.map((item, idx) => {
    if (idx === 0 && health) {
      return { ...item, value: String(health.database.parcels_registered) };
    }
    return item;
  });

  return (
    <section id="impact" className="bg-white py-12 sm:py-16 px-5 sm:px-8 border-t border-neutral-100">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-neutral-950">
              <BlurText text={copy.headingDark} delay={45} />{' '}
              <span className="text-neutral-400">
                <BlurText text={copy.headingLight} delay={55} />
              </span>
            </h2>
          </div>

          <div className="lg:col-span-6 lg:max-w-md lg:ml-auto">
            <p className="text-xs sm:text-sm leading-relaxed text-neutral-600">
              {copy.subtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-7 pt-10 sm:pt-12">
          {metrics.map((item) => (
            <SpotlightCard
              key={item.label}
              spotlightColor="rgba(83, 165, 50, 0.14)"
              className="rounded-2xl p-4 sm:p-5 border border-neutral-100 bg-neutral-50/40 hover:border-emerald-200/80 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] text-neutral-950">
                  <CountUp value={item.value} />
                </div>
                <div className="text-xs sm:text-[13px] font-medium text-neutral-600">
                  {item.label}
                </div>
              </div>
            </SpotlightCard>
          ))}
        </div>
      </div>
    </section>
  );
};
