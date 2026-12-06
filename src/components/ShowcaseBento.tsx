import React from 'react';
import { FARMER_COPY, FarmerLang } from '../i18n/farmerTranslations';
import { BlurText } from './reactbits/BlurText';
import { TiltedCard } from './reactbits/TiltedCard';

interface ShowcaseBentoProps {
  lang: FarmerLang;
}

export const ShowcaseBento: React.FC<ShowcaseBentoProps> = ({ lang }) => {
  const copy = (FARMER_COPY[lang] ?? FARMER_COPY.en).showcase;

  return (
    <section id="showcase" className="bg-white py-20 sm:py-24 px-5 sm:px-8">
      <div className="max-w-6xl mx-auto">
        {/* Centered Two-Tone Editorial Heading */}
        <div className="max-w-3xl mx-auto text-center mb-12 sm:mb-14">
          <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] leading-[1.2] text-neutral-950">
            <BlurText text={copy.headingDark} delay={45} />{' '}
            <span className="text-neutral-400">
              <BlurText text={copy.headingLight} delay={55} />
            </span>
          </h2>
        </div>

        {/* Asymmetric 2-Column Bento Photo Grid with React Bits TiltedCard */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Tall Card */}
          <TiltedCard
            rotateAmplitude={4}
            scaleOnHover={1.012}
            className="lg:col-span-5 rounded-3xl min-h-[400px] lg:min-h-[540px] shadow-sm"
          >
            <article className="relative w-full h-full min-h-[400px] lg:min-h-[540px] group">
              <img
                src="/images/bento-tall-farmland.jpg"
                alt="Aerial patchwork of sustainable crop rotation fields and farm pond"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

              <div className="absolute bottom-4 left-4 right-4 rounded-2xl backdrop-blur-md bg-[#121D15]/75 border border-white/15 p-4 sm:p-5 text-white">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#8CE667] mb-1.5">
                  {copy.cards[0].tag}
                </div>
                <p className="text-xs sm:text-[13.5px] leading-relaxed text-white/95">
                  {copy.cards[0].text}
                </p>
              </div>
            </article>
          </TiltedCard>

          {/* Right Column Stack */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {/* Top-Right Wide Card */}
            <TiltedCard
              rotateAmplitude={3.5}
              scaleOnHover={1.012}
              className="rounded-3xl min-h-[250px] sm:min-h-[260px] shadow-sm"
            >
              <article className="relative w-full h-full min-h-[250px] sm:min-h-[260px] group">
                <img
                  src="/images/bento-wide-harvest.jpg"
                  alt="Strip-cropped farmland showing green pastures and golden harvest strips"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

                <div className="absolute bottom-4 left-4 right-4 rounded-2xl backdrop-blur-md bg-[#121D15]/75 border border-white/15 p-4 sm:p-5 text-white">
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#8CE667] mb-1.5">
                    {copy.cards[1].tag}
                  </div>
                  <p className="text-xs sm:text-[13.5px] leading-relaxed text-white/95">
                    {copy.cards[1].text}
                  </p>
                </div>
              </article>
            </TiltedCard>

            {/* Bottom-Right Split Pair */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 flex-1">
              <TiltedCard
                rotateAmplitude={5}
                scaleOnHover={1.018}
                className="rounded-3xl min-h-[240px] sm:min-h-[260px] shadow-sm"
              >
                <article className="relative w-full h-full min-h-[240px] sm:min-h-[260px] group">
                  <img
                    src="/images/bento-sunrise-rows.jpg"
                    alt="Vibrant green crop rows illuminated by golden morning sunlight"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

                  <div className="absolute bottom-3.5 left-3.5 right-3.5 rounded-2xl backdrop-blur-md bg-[#121D15]/75 border border-white/15 p-4 text-white">
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#8CE667] mb-1">
                      {copy.cards[2].tag}
                    </div>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-white/95">
                      {copy.cards[2].text}
                    </p>
                  </div>
                </article>
              </TiltedCard>

              <TiltedCard
                rotateAmplitude={5}
                scaleOnHover={1.018}
                className="rounded-3xl min-h-[240px] sm:min-h-[260px] shadow-sm"
              >
                <article className="relative w-full h-full min-h-[240px] sm:min-h-[260px] group">
                  <img
                    src="/images/bento-precision-tractor.jpg"
                    alt="Precision farming tractor operating in golden sunlit crop rows"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

                  <div className="absolute bottom-3.5 left-3.5 right-3.5 rounded-2xl backdrop-blur-md bg-[#121D15]/75 border border-white/15 p-4 text-white">
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#8CE667] mb-1">
                      {copy.cards[3].tag}
                    </div>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-white/95">
                      {copy.cards[3].text}
                    </p>
                  </div>
                </article>
              </TiltedCard>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
