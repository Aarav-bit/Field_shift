import React from 'react';
import { Home, LayoutDashboard, User } from 'lucide-react';
import { FARMER_COPY, FarmerLang, FarmerProfile } from '../i18n/farmerTranslations';
import { localizeCity } from '../i18n/localizeDomainData';
import { BrandLogo } from './BrandLogo';

interface LeftSidebarNavProps {
  currentView: 'home' | 'dashboard';
  lang: FarmerLang;
  backendOnline: boolean;
  farmerProfile: FarmerProfile | null;
  onNavigateHome: () => void;
  onNavigateDashboard: () => void;
  onChangeLang: (lang: FarmerLang) => void;
  onOpenProfile: () => void;
  fixedOnDesktop?: boolean;
  sunlight?: boolean;
}

const NAV_LABELS: Record<FarmerLang, { home: string; farm: string; profile: string }> = {
  en: { home: 'Home', farm: 'Farm', profile: 'Profile' },
  hi: { home: 'होम', farm: 'खेत', profile: 'प्रोफाइल' },
  pa: { home: 'ਹੋਮ', farm: 'ਖੇਤ', profile: 'ਪ੍ਰੋਫਾਈਲ' },
  mr: { home: 'होम', farm: 'शेत', profile: 'प्रोफाइल' },
};

export const LeftSidebarNav: React.FC<LeftSidebarNavProps> = ({
  currentView,
  lang,
  backendOnline,
  farmerProfile,
  onNavigateHome,
  onNavigateDashboard,
  onChangeLang,
  onOpenProfile,
  fixedOnDesktop = false,
  sunlight = false,
}) => {
  const copy = FARMER_COPY[lang] ?? FARMER_COPY.en;
  const labels = NAV_LABELS[lang] ?? NAV_LABELS.en;
  const firstName = farmerProfile?.name?.split(/\s+/)[0] ?? '';

  const navShell = sunlight
    ? 'bg-white border-[#C6D1BF] text-[#111827]'
    : 'bg-[#12170F]/95 backdrop-blur-2xl border-white/15 text-white';

  const itemIdle = sunlight
    ? 'text-[#374151] hover:text-[#111827] hover:bg-[#E7EDE2]'
    : 'text-white/80 hover:text-white hover:bg-white/12';

  const itemActive = sunlight
    ? 'bg-[#1E561C] text-white shadow-sm'
    : 'bg-white/20 text-white ring-1 ring-white/30';

  const dividerColor = sunlight ? 'bg-[#D4DEC9]' : 'bg-white/15';

  const langBtnIdle = sunlight
    ? 'bg-[#EEF2EB] text-[#1F2937] hover:bg-[#DDE5D7] border border-[#C6D1BF]'
    : 'bg-white/[0.08] text-white/85 hover:text-white hover:bg-white/15 border border-white/15';

  const langBtnActive = sunlight
    ? 'bg-[#1E561C] text-white border border-[#1E561C]'
    : 'bg-[#356B2B] text-white border border-[#B6CE9F]/60';

  return (
    <nav
      aria-label="Primary Navigation"
      className={`${
        fixedOnDesktop ? 'lg:fixed lg:top-0 lg:bottom-0 lg:left-0' : ''
      } relative z-50 w-full lg:w-[76px] border-b lg:border-b-0 lg:border-r flex lg:flex-col items-center justify-between px-3 py-2 lg:py-3.5 shrink-0 select-none ${navShell}`}
    >
      <div className="flex lg:flex-col items-center gap-1.5 sm:gap-2">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={onNavigateHome}
          title={copy.dashboard.sidebarHomeTitle}
          aria-label={copy.dashboard.sidebarHomeTitle}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer shrink-0 ${
            sunlight
              ? 'bg-[#1E561C] hover:bg-[#164215]'
              : 'bg-white/10 hover:bg-white/20 ring-1 ring-white/20'
          }`}
        >
          <BrandLogo size="sm" showWordmark={false} />
        </button>

        <div className={`hidden lg:block w-8 h-px my-0.5 ${dividerColor}`} />

        {/* Home */}
        <button
          type="button"
          onClick={onNavigateHome}
          title={copy.nav.home}
          aria-label={copy.nav.home}
          className={`px-2 py-1.5 lg:w-[60px] rounded-xl flex lg:flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
            currentView === 'home' ? itemActive : itemIdle
          }`}
        >
          <Home className="w-[18px] h-[18px] shrink-0" />
          <span className="text-xs font-semibold leading-none">{labels.home}</span>
        </button>

        {/* Dashboard */}
        <button
          type="button"
          onClick={onNavigateDashboard}
          title={copy.dashboard.sidebarDashboardTitle}
          aria-label={copy.dashboard.sidebarDashboardTitle}
          className={`px-2 py-1.5 lg:w-[60px] rounded-xl flex lg:flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
            currentView === 'dashboard' ? itemActive : itemIdle
          }`}
        >
          <LayoutDashboard className="w-[18px] h-[18px] shrink-0" />
          <span className="text-xs font-semibold leading-none">{labels.farm}</span>
        </button>

        <div className={`hidden lg:block w-8 h-px my-0.5 ${dividerColor}`} />

        {/* Language Selector with readable names */}
        <button
          type="button"
          onClick={() => onChangeLang('en')}
          title="Switch language to English"
          aria-label="Switch language to English"
          className={`px-2 py-1.5 lg:w-[62px] rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer ${
            lang === 'en' ? langBtnActive : langBtnIdle
          }`}
        >
          English
        </button>

        <button
          type="button"
          onClick={() => onChangeLang('hi')}
          title="भाषा हिंदी में बदलें"
          aria-label="Switch language to Hindi"
          className={`px-2 py-1.5 lg:w-[62px] rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer ${
            lang === 'hi' ? langBtnActive : langBtnIdle
          }`}
        >
          हिंदी
        </button>
      </div>

      {/* User Profile */}
      <button
        type="button"
        onClick={onOpenProfile}
        title={
          farmerProfile
            ? `${copy.dashboard.sidebarProfilePrefix} · ${farmerProfile.name} (${localizeCity(farmerProfile.city, lang)})`
            : copy.dashboard.sidebarProfileLoginTitle
        }
        aria-label={copy.dashboard.sidebarProfilePrefix}
        className={`flex lg:flex-col items-center gap-1.5 px-1.5 py-1 rounded-xl transition-colors cursor-pointer shrink-0 ${itemIdle}`}
      >
        <span className="relative w-9 h-9 rounded-full bg-gradient-to-br from-[#477D39] to-[#274B1F] text-white text-sm font-bold flex items-center justify-center ring-1 ring-white/30">
          {firstName ? firstName.slice(0, 1).toUpperCase() : <User className="w-4 h-4" />}
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 ${
              sunlight ? 'border-white' : 'border-[#12170F]'
            } ${backendOnline ? 'bg-emerald-400' : 'bg-red-400'}`}
          />
        </span>
        <span className="text-xs font-semibold leading-none">{labels.profile}</span>
      </button>
    </nav>
  );
};
