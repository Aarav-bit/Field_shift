import React, { useEffect, useState } from 'react';
import { ArrowRight, LayoutDashboard, RefreshCw } from 'lucide-react';
import { FARMER_COPY, FarmerLang, FarmerProfile } from '../i18n/farmerTranslations';
import { Magnet } from './reactbits/Magnet';

interface HeroProps {
  lang: FarmerLang;
  farmerProfile: FarmerProfile | null;
  onOpenLogin: () => void;
  onOpenDashboard: () => void;
}

interface StageItem {
  step: string;
  shortName: string;
  shortLabel: string;
  crop: string;
  caption: string;
  image: string;
  color: string;
}

const GLASS_CARD_STYLE =
  'rounded-2xl bg-gradient-to-br from-white/[0.13] via-white/[0.06] to-white/[0.02] border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-md';

const StageCenterpiece: React.FC<{ stages: StageItem[]; stageIdx: number }> = ({
  stages,
  stageIdx,
}) => {
  return (
    <div className="relative flex items-center justify-center w-44 h-44 xl:w-56 xl:h-56 mx-auto select-none">
      {/* Subtle warm ambient glow behind ring */}
      <div
        className="absolute inset-6 rounded-full opacity-35 blur-2xl pointer-events-none transition-colors duration-700"
        style={{ backgroundColor: stages[stageIdx].color }}
      />

      {/* Segmented Botanical Ring Rotating Smoothly in a Loop */}
      <svg
        viewBox="0 0 240 240"
        className="relative z-0 w-full h-full drop-shadow-[0_12px_28px_rgba(0,0,0,0.4)]"
      >
        {/* Soft inner translucent track */}
        <circle
          cx="120"
          cy="120"
          r="82"
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="12"
        />

        {/* Continuous Smoothly Rotating Segmented Ring (no extra bead) */}
        <g className="fieldshift-orbit" style={{ transformOrigin: '120px 120px' }}>
          <circle
            cx="120"
            cy="120"
            r="82"
            fill="none"
            stroke="#8CB45C"
            strokeWidth="12"
            strokeDasharray="248 516"
            transform="rotate(-70 120 120)"
          />
          <circle
            cx="120"
            cy="120"
            r="82"
            fill="none"
            stroke="#D49B35"
            strokeWidth="12"
            strokeDasharray="106 516"
            transform="rotate(107 120 120)"
          />
          <circle
            cx="120"
            cy="120"
            r="82"
            fill="none"
            stroke="#B5CA82"
            strokeWidth="12"
            strokeDasharray="82 516"
            transform="rotate(185 120 120)"
          />
          <circle
            cx="120"
            cy="120"
            r="82"
            fill="none"
            stroke="#E5C672"
            strokeWidth="12"
            strokeDasharray="62 516"
            transform="rotate(246 120 120)"
          />
        </g>
      </svg>

      {/* Protruding Real Transparent-PNG Crop Cutout Layered Cleanly Over the Ring */}
      <div className="fieldshift-float absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
        {stages.map((stage, idx) => {
          const isActive = idx === stageIdx;
          return (
            <img
              key={stage.step}
              src={stage.image}
              alt={stage.crop}
              draggable={false}
              className={`absolute w-[116%] h-[116%] max-w-none object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.58)] transition-all duration-700 ease-out ${
                isActive
                  ? 'opacity-100 scale-100 translate-y-0'
                  : 'opacity-0 scale-95 translate-y-2'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};

export const Hero: React.FC<HeroProps> = ({
  lang,
  farmerProfile,
  onOpenLogin,
  onOpenDashboard,
}) => {
  const copy = FARMER_COPY[lang] ?? FARMER_COPY.en;
  const bento = copy.heroBento;
  const stages = bento.stages;
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setStageIdx((prev) => (prev + 1) % stages.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, [stages.length]);

  const currentStage = stages[stageIdx] ?? stages[0];

  return (
    <section
      id="hero"
      className="relative flex-1 min-h-screen lg:min-h-0 lg:h-full flex flex-col justify-center overflow-hidden bg-[#1D2818]"
    >
      {/* Full-bleed sunlit botanical crop backdrop */}
      <img
        src="/images/hero-aerial-crops.jpg"
        alt="Aerial view of lush green sustainable crop rows"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.05] blur-[6px]"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(42, 58, 25, 0.56) 0%, rgba(16, 26, 14, 0.84) 100%)',
        }}
      />

      {/* Centered Editorial Glass Showcase Frame (fit-to-screen Home Page) */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 my-auto py-2">
        <div className="rounded-[24px] bg-gradient-to-br from-[#344225]/58 via-[#26321B]/64 to-[#1A2413]/72 backdrop-blur-2xl border border-white/20 shadow-[0_32px_90px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.22)] p-3 sm:p-4">
          {/* Top Bar Inside Glass Frame */}
          <div className="flex items-center justify-center pb-2 border-b border-white/15">
            <h1 className="text-lg sm:text-xl lg:text-2xl font-semibold tracking-[-0.02em] text-white text-center drop-shadow-sm">
              {copy.hero.titleLine1} {copy.hero.titleLine2} {copy.hero.titleLine3}
            </h1>
          </div>

          {/* 3-Column Frosted Glass Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 xl:gap-3 mt-2.5 xl:mt-3 items-stretch">
            {/* LEFT COLUMN: Farmer Benefits Card + Dashboard Photo Card */}
            <div className="lg:col-span-3 flex flex-col gap-2.5 xl:gap-3">
              <div className={`${GLASS_CARD_STYLE} p-3 xl:p-3.5 flex-1 flex flex-col justify-between`}>
                <div className="text-[11px] font-medium text-white/75 border-b border-white/15 pb-1.5 xl:pb-2 text-center">
                  {bento.helpsTitle}
                </div>

                <div className="space-y-1.5 xl:space-y-2.5 my-1.5 xl:my-2.5">
                  {bento.benefits.map((benefit, bIdx) => (
                    <div
                      key={benefit.title}
                      className={
                        bIdx < bento.benefits.length - 1
                          ? 'border-b border-white/10 pb-1.5 xl:pb-2'
                          : undefined
                      }
                    >
                      <div className="text-xs sm:text-sm font-semibold text-white">
                        {benefit.title}
                      </div>
                      <p className="text-[10.5px] text-white/65 mt-0.5 leading-snug">
                        {benefit.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenDashboard}
                aria-label={bento.openDashboardBtn}
                className="relative group rounded-2xl overflow-hidden border border-white/25 shadow-lg h-24 xl:h-36 text-left cursor-pointer shrink-0"
              >
                <img
                  src="/images/bento-sunrise-rows.jpg"
                  alt="Green sunlit crop rows at sunrise"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#E2EBD7]">
                      {bento.advisoryTag}
                    </div>
                    <div className="text-sm font-bold text-white drop-shadow flex items-center gap-1.5">
                      <LayoutDashboard className="w-4 h-4 text-[#B6CE9F]" />
                      {bento.dashboardLabel}
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-white text-[#132518] flex items-center justify-center shadow transition-transform duration-300 group-hover:translate-x-0.5">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </button>
            </div>

            {/* CENTER FOCAL COLUMN: Animated FieldShift Loop with Real Crop PNG Cutouts */}
            <div className={`lg:col-span-6 ${GLASS_CARD_STYLE} p-4 sm:p-5 flex flex-col justify-between`}>
              <div className="flex items-center justify-between text-xs font-medium text-white/80 border-b border-white/15 pb-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#E2EBD7]">
                  <RefreshCw className="w-3.5 h-3.5 animate-[spin_9s_linear_infinite]" />
                  {bento.cycleHeading}
                </span>
                <span>{bento.cycleSub}</span>
              </div>

              <div className="relative my-2 grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                {/* Left Editorial Callout matching Reference Composition */}
                <div
                  key={currentStage.step}
                  className="fieldshift-fade sm:col-span-4 text-center sm:text-left flex flex-col items-center sm:items-start justify-center"
                >
                  <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#E2EBD7]">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: currentStage.color }}
                    />
                    {bento.cyclePrefix} {currentStage.step}
                  </div>
                  <div className="mt-1 text-3xl sm:text-4xl font-light tracking-tight text-white">
                    {currentStage.shortName}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-[#E5EEDB]">
                    {currentStage.crop}
                  </div>
                  <p className="text-[11.5px] text-white/70 mt-1.5 leading-snug max-w-[180px]">
                    {currentStage.caption}
                  </p>
                </div>

                {/* Overlapping Rotating Ring + Transparent Crop PNG Centerpiece */}
                <div className="sm:col-span-8 flex items-center justify-center py-1">
                  <StageCenterpiece stages={stages} stageIdx={stageIdx} />
                </div>
              </div>

              {/* 4-Step Continuous Loop Progress Strip (zero raw stats) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-white/15">
                {stages.map((st, idx) => {
                  const active = idx === stageIdx;
                  return (
                    <button
                      key={st.step}
                      type="button"
                      onClick={() => setStageIdx(idx)}
                      className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                        active
                          ? 'bg-white/[0.13] border-white/30 shadow-sm'
                          : 'bg-white/[0.03] border-white/10 opacity-65 hover:opacity-95'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: st.color }}
                        />
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/75">
                          {st.step}
                        </span>
                      </div>
                      <div className="mt-1 text-[11.5px] font-semibold text-white leading-tight truncate">
                        {st.shortLabel}
                      </div>
                      <div className="mt-1.5 h-0.5 w-full bg-white/15 rounded-full overflow-hidden">
                        {active && (
                          <div
                            key={`bar-${stageIdx}`}
                            className="h-full w-full rounded-full fieldshift-bar"
                            style={{ backgroundColor: st.color }}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* RIGHT COLUMN: Simple Advice Card + Precision Tractor Photo + Farmer Access Portal */}
            <div className="lg:col-span-3 flex flex-col gap-2.5 xl:gap-3">
              <div className={`${GLASS_CARD_STYLE} p-3 xl:p-3.5`}>
                <div className="text-[11px] font-medium text-white/75 border-b border-white/15 pb-1.5 text-center">
                  {bento.builtForTitle}
                </div>
                <div className="mt-2.5">
                  <div className="text-sm font-semibold text-white">
                    {bento.adviceTitle}
                  </div>
                  <p className="text-[10.5px] text-white/65 mt-1 leading-snug">
                    {bento.adviceDesc}
                  </p>
                </div>
              </div>

              <div className="relative rounded-2xl overflow-hidden border border-white/25 shadow-lg h-24 xl:h-32 shrink-0">
                <img
                  src="/images/bento-precision-tractor.jpg"
                  alt="Precision farming tractor over green crop rows"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
              </div>

              <div className={`${GLASS_CARD_STYLE} p-3 xl:p-3.5 flex-1 flex flex-col justify-between`}>
                <div>
                  <div className="text-[11px] font-medium text-white/75 border-b border-white/15 pb-1.5 text-center">
                    {bento.portalTitle}
                  </div>
                  <div className="mt-2.5 text-base font-semibold text-white">
                    {farmerProfile
                      ? `${copy.hero.loggedInPrefix} ${farmerProfile.name.split(/\s+/)[0]}`
                      : `${bento.zoneReadyTitlePrefix} 1 ${bento.zoneReadyTitleSuffix}`}
                  </div>
                  <p className="text-[10.5px] text-white/65 mt-1 leading-snug">
                    {bento.portalDesc}
                  </p>
                </div>

                <div className="mt-3 space-y-2">
                  <Magnet className="w-full" magnetStrength={4}>
                    <button
                      type="button"
                      onClick={onOpenDashboard}
                      className="w-full h-9 rounded-full bg-[#477D39] hover:bg-[#528F42] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-md transition-colors cursor-pointer"
                    >
                      <span>{bento.openDashboardBtn}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </Magnet>
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="w-full h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/20 text-white/90 text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    {copy.hero.farmerCta}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
