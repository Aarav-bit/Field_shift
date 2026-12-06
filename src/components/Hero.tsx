import React from 'react';
import { ArrowRight, Play, Star, Wind, CloudRain, Droplets, Layers, Sun, Activity, UserCheck } from 'lucide-react';
import { Navbar } from './Navbar';
import { NASA_DATASETS } from '../data/nasaChallengeData';
import { HealthResponse, ZoneSummary } from '../api/fieldshiftApi';
import { FARMER_COPY, FarmerLang, FarmerProfile } from '../i18n/farmerTranslations';
import { BlurText } from './reactbits/BlurText';
import { Magnet } from './reactbits/Magnet';
import { SpotlightCard } from './reactbits/SpotlightCard';
import { TiltedCard } from './reactbits/TiltedCard';
import { CountUp } from './reactbits/CountUp';

interface HeroProps {
  health: HealthResponse | null;
  zones: ZoneSummary[];
  backendOnline: boolean;
  lang: FarmerLang;
  onChangeLang: (lang: FarmerLang) => void;
  farmerProfile: FarmerProfile | null;
  onOpenLogin: () => void;
  onOpenBriefModal: () => void;
  onSelectZone: (zoneId: string) => void;
  onSelectDataset: (id: string) => void;
}

const datasetIcons: Record<string, React.ReactNode> = {
  power: <Sun className="w-4 h-4" />,
  smap: <Droplets className="w-4 h-4" />,
  modis: <Activity className="w-4 h-4" />,
  landsat: <Layers className="w-4 h-4" />,
  gpm: <CloudRain className="w-4 h-4" />,
  ecostress: <Wind className="w-4 h-4" />,
};

export const Hero: React.FC<HeroProps> = ({
  health,
  zones,
  backendOnline,
  lang,
  onChangeLang,
  farmerProfile,
  onOpenLogin,
  onOpenBriefModal,
  onSelectZone,
  onSelectDataset,
}) => {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const copy = FARMER_COPY[lang] ?? FARMER_COPY.en;
  const parcelsCount = health?.database?.parcels_registered ?? 245;
  const citiesCount = health?.database?.cities_covered ?? 11;

  return (
    <section
      id="hero"
      className="relative min-h-[680px] lg:min-h-[740px] flex flex-col justify-between overflow-hidden bg-[#0E1E14]"
    >
      <img
        src="/images/hero-aerial-crops.jpg"
        alt="Aerial view of lush green sustainable crop rows"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.02]"
      />

      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(100deg, rgba(10, 22, 14, 0.86) 0%, rgba(13, 28, 18, 0.60) 48%, rgba(10, 22, 14, 0.44) 100%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(8, 18, 12, 0.35) 0%, rgba(8, 18, 12, 0.05) 40%, rgba(8, 18, 12, 0.65) 100%)',
        }}
      />

      <Navbar
        zones={zones}
        backendOnline={backendOnline}
        lang={lang}
        onChangeLang={onChangeLang}
        farmerProfile={farmerProfile}
        onOpenLogin={onOpenLogin}
        onSelectZone={onSelectZone}
        onSelectDataset={onSelectDataset}
      />

      <div className="relative z-10 max-w-6xl w-full mx-auto px-5 sm:px-8 pt-14 pb-12 sm:pt-16 sm:pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-end">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-6">
            {farmerProfile ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 backdrop-blur-md border border-emerald-300/30 text-xs font-semibold text-emerald-100">
                <UserCheck className="w-3.5 h-3.5 text-[#7CE055]" />
                <span>
                  {copy.hero.loggedInPrefix} <strong>{farmerProfile.name}</strong> ·{' '}
                  {farmerProfile.areaName}, {farmerProfile.city}
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-medium tracking-wide text-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-[#63C13B] animate-pulse" />
                {backendOnline
                  ? `Connected · ${health?.region ?? 'Zone 1 Farm Advisory'}`
                  : 'NASA Space Apps Challenge 2026 · Field Shift'}
              </div>
            )}

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-[-0.03em] leading-[1.1] text-white space-y-0.5">
              <span className="block">
                <BlurText text={copy.hero.titleLine1} delay={55} />
              </span>
              <span className="block">
                <BlurText text={copy.hero.titleLine2} delay={65} />
              </span>
              <span className="block">
                <BlurText text={copy.hero.titleLine3} delay={75} />
              </span>
            </h1>

            <p className="text-sm sm:text-[15px] leading-relaxed text-white/85 max-w-md font-normal">
              {copy.hero.subtitle}
            </p>

            {/* Primary CTA + Farmer Edit Button + Live Zone Metric */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Magnet magnetStrength={4.5}>
                <button
                  onClick={() => scrollTo('simulator')}
                  className="inline-flex items-center gap-3 bg-[#53A532] hover:bg-[#469128] text-white text-sm font-semibold pl-5 pr-2 py-2 rounded-full shadow-[0_10px_28px_rgba(83,165,50,0.38)] transition-all duration-200 cursor-pointer active:scale-[0.98]"
                >
                  <span>{copy.hero.openLab}</span>
                  <span className="w-8 h-8 rounded-full bg-white text-[#53A532] flex items-center justify-center">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>
              </Magnet>

              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer"
              >
                {copy.hero.farmerCta}
              </button>

              <div className="flex items-center gap-2 text-white pl-1">
                <CountUp value={String(parcelsCount)} className="text-xl font-bold tracking-tight" />
                <Star className="w-4 h-4 text-[#63C13B] fill-[#63C13B]" />
                <span className="text-xs text-white/80 font-medium">
                  {copy.hero.areasLabel} ({citiesCount} Cities)
                </span>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-6 flex flex-col sm:flex-row lg:justify-end items-stretch sm:items-end gap-4">
            <TiltedCard
              rotateAmplitude={7}
              scaleOnHover={1.03}
              className="w-full sm:w-52 h-40 rounded-2xl shadow-2xl border border-white/20 shrink-0"
            >
              <button
                type="button"
                onClick={onOpenBriefModal}
                aria-label="Watch FieldShift NASA Space Apps Challenge brief"
                className="relative group w-full h-full cursor-pointer text-left"
              >
                <img
                  src="/images/hero-farmer-tablet.jpg"
                  alt="Farmer reviewing crop advice on a tablet in wheat field"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/30 transition-colors" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="w-12 h-12 rounded-full bg-white/85 group-hover:bg-white text-[#142619] flex items-center justify-center shadow-lg transition-transform duration-300 group-hover:scale-110">
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </span>
                </div>
                <span className="absolute bottom-2.5 left-3 right-3 text-[11px] font-semibold text-white drop-shadow">
                  {copy.hero.briefLabel}
                </span>
              </button>
            </TiltedCard>

            <SpotlightCard
              spotlightColor="rgba(124, 224, 85, 0.25)"
              className="w-full sm:w-64 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/15 p-4 text-white shadow-2xl"
            >
              <div className="w-9 h-9 rounded-full bg-white text-[#142619] flex items-center justify-center mb-3 shadow-sm">
                <Wind className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold leading-snug tracking-tight">
                {copy.hero.cardTitle}
              </h2>
              <p className="mt-2 text-[11.5px] leading-relaxed text-white/80">
                {copy.hero.cardDesc}
              </p>
            </SpotlightCard>
          </div>
        </div>
      </div>

      {/* Bottom NASA Dataset Strip */}
      <div className="relative z-10 w-full bg-[#101B14]/80 backdrop-blur-md border-t border-white/10">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-4 sm:py-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 items-center">
            {NASA_DATASETS.map((ds) => (
              <button
                key={ds.id}
                onClick={() => onSelectDataset(ds.id)}
                className="flex items-center justify-center lg:justify-start gap-2.5 text-white/65 hover:text-white transition-colors group cursor-pointer py-1"
                title={`${ds.name}: ${ds.mission}`}
              >
                <span className="w-7 h-7 rounded-lg bg-white/10 group-hover:bg-[#53A532]/30 border border-white/10 flex items-center justify-center text-white/80 group-hover:text-[#7CE055] transition-colors">
                  {datasetIcons[ds.id]}
                </span>
                <span className="text-xs sm:text-[13px] font-semibold tracking-tight whitespace-nowrap">
                  {ds.shortLabel}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
