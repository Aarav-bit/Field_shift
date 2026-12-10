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
}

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
}) => {
  const copy = FARMER_COPY[lang] ?? FARMER_COPY.en;
  const firstName = farmerProfile?.name?.split(/\s+/)[0] ?? '';

  return (
    <nav
      aria-label="Primary Navigation"
      className={`${
        fixedOnDesktop ? 'lg:fixed lg:top-0 lg:bottom-0 lg:left-0' : ''
      } relative z-50 w-full lg:w-[60px] bg-[#141410]/88 backdrop-blur-2xl border-b lg:border-b-0 lg:border-r border-white/[0.10] flex lg:flex-col items-center justify-between px-3 py-2 lg:py-3.5 shrink-0 select-none`}
    >
      {/* Left Navbar Items: User BrandLogo -> Home -> Dashboard -> English -> Hindi */}
      <div className="flex lg:flex-col items-center gap-1.5 sm:gap-2">
        {/* 1. USER BRAND LOGO */}
        <button
          type="button"
          onClick={onNavigateHome}
          title={copy.dashboard.sidebarHomeTitle}
          aria-label={copy.dashboard.sidebarHomeTitle}
          className="w-9 h-9 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] ring-1 ring-white/15 flex items-center justify-center transition-all cursor-pointer shrink-0"
        >
          <BrandLogo size="sm" showWordmark={false} />
        </button>

        <div className="hidden lg:block w-6 h-px bg-white/10 my-0.5" />

        {/* 2. HOME PAGE */}
        <button
          type="button"
          onClick={onNavigateHome}
          title={copy.nav.home}
          aria-label={copy.nav.home}
          className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
            currentView === 'home'
              ? 'bg-white/[0.18] text-white ring-1 ring-white/25 shadow-inner'
              : 'text-white/60 hover:text-white hover:bg-white/10'
          }`}
        >
          <Home className="w-[18px] h-[18px]" />
        </button>

        {/* 3. DASHBOARD */}
        <button
          type="button"
          onClick={onNavigateDashboard}
          title={copy.dashboard.sidebarDashboardTitle}
          aria-label={copy.dashboard.sidebarDashboardTitle}
          className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
            currentView === 'dashboard'
              ? 'bg-white/[0.18] text-white ring-1 ring-white/25 shadow-inner'
              : 'text-white/60 hover:text-white hover:bg-white/10'
          }`}
        >
          <LayoutDashboard className="w-[18px] h-[18px]" />
        </button>

        <div className="hidden lg:block w-6 h-px bg-white/10 my-0.5" />

        {/* 4. ENGLISH */}
        <button
          type="button"
          onClick={() => onChangeLang('en')}
          title="English"
          aria-label="Switch language to English"
          className={`w-9 h-8 rounded-lg text-[11px] font-bold tracking-tight flex items-center justify-center transition-colors cursor-pointer ${
            lang === 'en'
              ? 'bg-[#356B2B] text-white ring-1 ring-[#B6CE9F]/45 shadow-sm'
              : 'bg-white/[0.05] text-white/65 hover:text-white hover:bg-white/15'
          }`}
        >
          EN
        </button>

        {/* 5. HINDI */}
        <button
          type="button"
          onClick={() => onChangeLang('hi')}
          title="हिन्दी (Hindi)"
          aria-label="Switch language to Hindi"
          className={`w-9 h-8 rounded-lg text-[11px] font-bold flex items-center justify-center transition-colors cursor-pointer ${
            lang === 'hi'
              ? 'bg-[#356B2B] text-white ring-1 ring-[#B6CE9F]/45 shadow-sm'
              : 'bg-white/[0.05] text-white/65 hover:text-white hover:bg-white/15'
          }`}
        >
          हिं
        </button>
      </div>

      {/* 6. USER PROFILE */}
      <div className="flex lg:flex-col items-center">
        <button
          type="button"
          onClick={onOpenProfile}
          title={
            farmerProfile
              ? `${copy.dashboard.sidebarProfilePrefix} · ${farmerProfile.name} (${localizeCity(farmerProfile.city, lang)})`
              : copy.dashboard.sidebarProfileLoginTitle
          }
          aria-label={copy.dashboard.sidebarProfilePrefix}
          className="relative w-9 h-9 rounded-full bg-gradient-to-br from-[#477D39] to-[#274B1F] text-white text-xs font-bold flex items-center justify-center ring-1 ring-white/30 hover:brightness-110 transition-all cursor-pointer shrink-0"
        >
          {firstName ? firstName.slice(0, 1).toUpperCase() : <User className="w-4 h-4" />}
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#141410] ${
              backendOnline ? 'bg-[#67C25A]' : 'bg-neutral-400'
            }`}
          />
        </button>
      </div>
    </nav>
  );
};
