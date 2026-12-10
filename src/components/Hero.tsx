import React, { useEffect, useState } from 'react';
import { ArrowRight, LayoutDashboard, RefreshCw, UserCheck } from 'lucide-react';
import { Navbar } from './Navbar';
import { HealthResponse, ZoneSummary } from '../api/fieldshiftApi';
import { FARMER_COPY, FarmerLang, FarmerProfile } from '../i18n/farmerTranslations';
import { Magnet } from './reactbits/Magnet';

interface HeroProps {
  health: HealthResponse | null;
  zones: ZoneSummary[];
  backendOnline: boolean;
  lang: FarmerLang;
  onChangeLang: (lang: FarmerLang) => void;
  farmerProfile: FarmerProfile | null;
  onOpenLogin: () => void;
  onOpenDashboard: () => void;
  onOpenBriefModal: () => void;
  onSelectZone: (zoneId: string) => void;
}

const SHIFT_STAGES = [
  {
    step: '01',
    shortLabel: 'Paddy Rice',
    crop: 'Paddy & Moisture Check',
    caption: 'Detects dry field corners early during monsoon sowing.',
    image: '/images/crops/rice.png',
    color: '#8CB45C',
  },
  {
    step: '02',
    shortLabel: 'Pulses Break',
    crop: 'Nitrogen Pulse Rotation',
    caption: 'Restores natural soil fertility and cuts chemical input.',
    image: '/images/crops/pulses-pod.png',
    color: '#B5CA82',
  },
  {
    step: '03',
    shortLabel: 'Maize Shift',
    crop: 'Water-Saving Maize',
    caption: 'Low-thirst crop shift that preserves root-zone moisture.',
    image: '/images/crops/maize.png',
    color: '#D49B35',
  },
  {
    step: '04',
    shortLabel: 'Wheat Harvest',
    crop: 'Stronger Wheat Yield',
    caption: 'Breaks pest carry-over for heavier, healthier winter grain.',
    image: '/images/crops/wheat.png',
    color: '#E5C672',
  },
];

const GLASS_CARD_STYLE =
  'rounded-2xl bg-gradient-to-br from-white/[0.13] via-white/[0.06] to-white/[0.02] border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-md';

const RingTorusLayer: React.FC<{ prefix: string; showBackdrop?: boolean }> = ({
  prefix,
  showBackdrop = false,
}) => (
  <>
    <defs>
      <radialGradient id={`portalDepth-${prefix}`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="rgba(7, 16, 8, 0.55)" />
        <stop offset="72%" stopColor="rgba(14, 28, 14, 0.25)" />
        <stop offset="100%" stopColor="rgba(14, 28, 14, 0)" />
      </radialGradient>
      <linearGradient id={`segLeaf-${prefix}`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#4F7B38" />
        <stop offset="55%" stopColor="#89B656" />
        <stop offset="100%" stopColor="#BED691" />
      </linearGradient>
      <linearGradient id={`segGold-${prefix}`} x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#9C6E1F" />
        <stop offset="55%" stopColor="#D8A438" />
        <stop offset="100%" stopColor="#F0D488" />
      </linearGradient>
      <linearGradient id={`segSage-${prefix}`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#5D8147" />
        <stop offset="55%" stopColor="#9BB87E" />
        <stop offset="100%" stopColor="#D3E3C0" />
      </linearGradient>
      <linearGradient id={`segStraw-${prefix}`} x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#A58D5E" />
        <stop offset="55%" stopColor="#D5BE88" />
        <stop offset="100%" stopColor="#EFE4BE" />
      </linearGradient>
      <linearGradient id={`bevelHighlight-${prefix}`} x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stopColor="rgba(255,255,255,0.58)" />
        <stop offset="45%" stopColor="rgba(255,255,255,0.12)" />
        <stop offset="100%" stopColor="rgba(255,255,255,0.34)" />
      </linearGradient>
    </defs>

    {showBackdrop && (
      <circle cx="120" cy="120" r="78" fill={`url(#portalDepth-${prefix})`} />
    )}

    <g className="fieldshift-orbit" style={{ transformOrigin: '120px 120px' }}>
      {/* Outer 3D rim depth groove */}
      <circle
        cx="120"
        cy="120"
        r="82"
        fill="none"
        stroke="rgba(6, 14, 7, 0.55)"
        strokeWidth="15"
      />
      {/* Four beveled botanical-gold torus segments with crisp hairline splits */}
      <circle
        cx="120"
        cy="120"
        r="82"
        fill="none"
        stroke={`url(#segLeaf-${prefix})`}
        strokeWidth="11.5"
        strokeDasharray="244 516"
        transform="rotate(-70 120 120)"
      />
      <circle
        cx="120"
        cy="120"
        r="82"
        fill="none"
        stroke={`url(#segGold-${prefix})`}
        strokeWidth="11.5"
        strokeDasharray="104 516"
        transform="rotate(105 120 120)"
      />
      <circle
        cx="120"
        cy="120"
        r="82"
        fill="none"
        stroke={`url(#segSage-${prefix})`}
        strokeWidth="11.5"
        strokeDasharray="82 516"
        transform="rotate(183 120 120)"
      />
      <circle
        cx="120"
        cy="120"
        r="82"
        fill="none"
        stroke={`url(#segStraw-${prefix})`}
        strokeWidth="11.5"
        strokeDasharray="62 516"
        transform="rotate(245 120 120)"
      />
      {/* Rounded 3D torus inner specular ridge & outer edge catchlight */}
      <circle
        cx="120"
        cy="120"
        r="79.5"
        fill="none"
        stroke={`url(#bevelHighlight-${prefix})`}
        strokeWidth="2.2"
      />
      <circle
        cx="120"
        cy="120"
        r="87.2"
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1"
      />
    </g>
  </>
);

const StageCenterpiece: React.FC<{ stageIdx: number }> = ({ stageIdx }) => {
  return (
    <div
      className="relative flex items-center justify-center w-60 h-60 sm:w-72 sm:h-72 mx-auto select-none"
      style={{ perspective: '900px' }}
    >
      {/* Subtle warm ambient glow behind the 3D hoop */}
      <div
        className="absolute inset-8 rounded-full opacity-35 blur-2xl pointer-events-none transition-colors duration-700"
        style={{ backgroundColor: SHIFT_STAGES[stageIdx].color }}
      />

      {/* LAYER 1 (z-0): Back of 3D Torus Ring (upper-right arc sits cleanly behind emerging crop) */}
      <svg
        viewBox="0 0 240 240"
        className="absolute inset-0 z-0 w-full h-full drop-shadow-[0_14px_28px_rgba(0,0,0,0.48)] pointer-events-none"
      >
        <RingTorusLayer prefix="back" showBackdrop />
      </svg>

      {/* LAYER 2 (z-10): Photographic Crop Cutout Passing Through the 3D Ring */}
      <div className="fieldshift-float absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
        {SHIFT_STAGES.map((stage, idx) => {
          const isActive = idx === stageIdx;
          return (
            <img
              key={stage.step}
              src={stage.image}
              alt={stage.crop}
              draggable={false}
              className={`absolute w-[114%] h-[114%] max-w-none object-contain drop-shadow-[0_22px_28px_rgba(0,0,0,0.72)] transition-all duration-700 ease-out ${
                isActive
                  ? 'opacity-100 scale-100 translate-y-0'
                  : 'opacity-0 scale-95 translate-y-3'
              }`}
            />
          );
        })}
      </div>

      {/* LAYER 2.5 (z-[15]): Soft Ambient-Occlusion Shadow Cast Strictly Onto Stem Crossing at 7:30 */}
      <svg
        viewBox="0 0 240 240"
        className="absolute inset-0 z-[15] w-full h-full pointer-events-none"
      >
        <defs>
          <linearGradient id="stemCrossingShadow" x1="25%" y1="55%" x2="55%" y2="88%">
            <stop offset="0%" stopColor="rgba(0,0,0,0)" />
            <stop offset="50%" stopColor="rgba(0,0,0,0.72)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </linearGradient>
        </defs>
        <circle
          cx="120"
          cy="120"
          r="82"
          fill="none"
          stroke="url(#stemCrossingShadow)"
          strokeWidth="22"
          strokeDasharray="95 516"
          transform="rotate(102 120 120)"
          style={{ filter: 'blur(5px)' }}
        />
      </svg>

      {/* LAYER 3 (z-20): Front-Lower-Left Ring Arc Overlapping Stem/Base Seamlessly */}
      <svg
        viewBox="0 0 240 240"
        className="absolute inset-0 z-20 w-full h-full pointer-events-none"
      >
        <defs>
          {/* Wedge masking strictly bottom-left rim (96deg to 188deg) over the stem crossing point (~135deg) */}
          <clipPath id="frontRingPassThroughClip">
            <path d="M120 120 L108 238 A118 118 0 0 1 3 104 Z" />
          </clipPath>
        </defs>
        <g clipPath="url(#frontRingPassThroughClip)">
          <RingTorusLayer prefix="front" />
        </g>
      </svg>
    </div>
  );
};

export const Hero: React.FC<HeroProps> = ({
  zones,
  backendOnline,
  lang,
  onChangeLang,
  farmerProfile,
  onOpenLogin,
  onOpenDashboard,
  onOpenBriefModal,
  onSelectZone,
}) => {
  const copy = FARMER_COPY[lang] ?? FARMER_COPY.en;
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setStageIdx((prev) => (prev + 1) % SHIFT_STAGES.length);
    }, 3600);
    return () => window.clearTimeout(id);
  }, [stageIdx]);

  const currentStage = SHIFT_STAGES[stageIdx];

  return (
    <section
      id="hero"
      className="relative min-h-[calc(100vh-52px)] flex flex-col justify-between overflow-hidden bg-[#1D2818]"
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

      {/* Top Navigation Bar */}
      <Navbar
        zones={zones}
        backendOnline={backendOnline}
        lang={lang}
        onChangeLang={onChangeLang}
        farmerProfile={farmerProfile}
        onOpenLogin={onOpenLogin}
        onOpenDashboard={onOpenDashboard}
        onSelectZone={onSelectZone}
      />

      {/* Centered Editorial Glass Showcase Frame */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 my-auto pt-5 pb-10 sm:pt-7 sm:pb-12">
        <div className="rounded-[28px] bg-gradient-to-br from-[#344225]/58 via-[#26321B]/64 to-[#1A2413]/72 backdrop-blur-2xl border border-white/20 shadow-[0_32px_90px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.22)] p-4 sm:p-6">
          {/* Top Bar Inside Glass Frame (Matching Symmetrical Pill + Centered Headline) */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-3 pb-4 border-b border-white/15">
            <button
              type="button"
              onClick={onOpenBriefModal}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white hover:bg-[#EEF4EC] text-[#132518] text-[10.5px] font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${backendOnline ? 'bg-[#356B2B]' : 'bg-neutral-400'}`} />
              {farmerProfile ? `${copy.hero.loggedInPrefix} ${farmerProfile.name}` : 'Zone 1 · Western UP'}
            </button>

            <h1 className="text-xl sm:text-2xl lg:text-[26px] font-semibold tracking-[-0.02em] text-white text-center drop-shadow-sm">
              {copy.hero.titleLine1} {copy.hero.titleLine2} {copy.hero.titleLine3}
            </h1>

            <div className="flex items-center gap-2">
              {farmerProfile ? (
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-[#132518] hover:bg-[#EEF4EC] text-[11px] font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#356B2B]" />
                  {farmerProfile.currentCrop} · Active
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenBriefModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/95 hover:bg-white text-[#132518] text-[10.5px] font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer"
                >
                  Rural Crop Advisory
                </button>
              )}
            </div>
          </div>

          {/* 3-Column Frosted Glass Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-4 items-stretch">
            {/* LEFT COLUMN: Farmer Benefits Card + Dashboard Photo Card */}
            <div className="lg:col-span-3 flex flex-col gap-4">
              <div className={`${GLASS_CARD_STYLE} p-4 sm:p-5 flex-1 flex flex-col justify-between`}>
                <div className="text-[11px] font-medium text-white/75 border-b border-white/15 pb-2.5 text-center">
                  How FieldShift Helps
                </div>

                <div className="space-y-4 my-4">
                  <div className="border-b border-white/10 pb-3">
                    <div className="text-sm font-semibold text-white">
                      Save Irrigation Water
                    </div>
                    <p className="text-[11px] text-white/65 mt-0.5 leading-snug">
                      Cut unnecessary pumping with root-zone moisture tracking.
                    </p>
                  </div>

                  <div className="border-b border-white/10 pb-3">
                    <div className="text-sm font-semibold text-white">
                      Spot Weak Corners Early
                    </div>
                    <p className="text-[11px] text-white/65 mt-0.5 leading-snug">
                      Check field quadrants before heat or dry spells spread.
                    </p>
                  </div>

                  <div>
                    <div className="text-sm font-semibold text-white">
                      Plan Smarter Rotations
                    </div>
                    <p className="text-[11px] text-white/65 mt-0.5 leading-snug">
                      Pick water-saving and soil-building seasonal crop cycles.
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenDashboard}
                aria-label="Open Farmer Dashboard"
                className="relative group rounded-2xl overflow-hidden border border-white/25 shadow-lg h-40 sm:h-44 text-left cursor-pointer shrink-0"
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
                      Field Advisory
                    </div>
                    <div className="text-sm font-bold text-white drop-shadow flex items-center gap-1.5">
                      <LayoutDashboard className="w-4 h-4 text-[#B6CE9F]" />
                      Dashboard
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-white text-[#132518] flex items-center justify-center shadow transition-transform duration-300 group-hover:translate-x-0.5">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </button>
            </div>

            {/* CENTER FOCAL COLUMN: Animated FieldShift Loop with Real Crop PNG Cutouts */}
            <div className={`lg:col-span-6 ${GLASS_CARD_STYLE} p-5 sm:p-6 flex flex-col justify-between`}>
              <div className="flex items-center justify-between text-xs sm:text-[13px] font-medium text-white/80 border-b border-white/15 pb-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#E2EBD7]">
                  <RefreshCw className="w-3.5 h-3.5 animate-[spin_9s_linear_infinite]" />
                  FieldShift Cycle
                </span>
                <span>Seasonal Crop Rotation</span>
              </div>

              <div className="relative my-3 grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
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
                    Cycle {currentStage.step}
                  </div>
                  <div className="mt-1 text-3xl sm:text-4xl font-light tracking-tight text-white">
                    {currentStage.shortLabel.split(' ')[0]}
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
                  <StageCenterpiece stageIdx={stageIdx} />
                </div>
              </div>

              {/* 4-Step Continuous Loop Progress Strip (zero raw stats) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-white/15">
                {SHIFT_STAGES.map((st, idx) => {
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

            {/* RIGHT COLUMN: Farmer Guidance + Precision Tractor Photo + Access Card */}
            <div className="lg:col-span-3 flex flex-col gap-4">
              <div className={`${GLASS_CARD_STYLE} p-4 sm:p-5`}>
                <div className="text-[11px] font-medium text-white/75 border-b border-white/15 pb-2 text-center">
                  Built for Every Farmer
                </div>
                <div className="mt-3 text-lg font-medium tracking-tight text-white">
                  Simple Village Advice
                </div>
                <p className="mt-1 text-[11px] text-white/65 leading-snug">
                  Plain-language weather, soil health, and next-crop guidance in your own local language.
                </p>
              </div>

              <div className="rounded-2xl overflow-hidden border border-white/25 shadow-lg h-40 sm:h-44 shrink-0">
                <img
                  src="/images/bento-precision-tractor.jpg"
                  alt="Precision farming tractor over green crop rows"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className={`${GLASS_CARD_STYLE} p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3`}>
                <div>
                  <div className="text-[11px] font-medium text-white/75 border-b border-white/15 pb-2 text-center">
                    Farmer Access Portal
                  </div>
                  <div className="mt-2.5 text-xl font-light text-white tracking-tight">
                    Zone <span className="font-semibold">1</span> Ready
                  </div>
                  <p className="text-[11px] text-white/65 mt-0.5 leading-snug">
                    Sign in with your district &amp; crop system to open your dashboard.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Magnet magnetStrength={4}>
                    <button
                      type="button"
                      onClick={farmerProfile ? onOpenDashboard : onOpenLogin}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#356B2B] hover:bg-[#2A5622] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                    >
                      <span>{farmerProfile ? 'Open Dashboard' : copy.nav.farmerLogin}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </Magnet>
                  {farmerProfile && (
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {copy.hero.farmerCta}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
