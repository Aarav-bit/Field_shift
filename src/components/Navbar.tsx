import React, { useMemo, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { ZoneSummary } from '../api/fieldshiftApi';
import { FARMER_COPY, FarmerLang, FarmerProfile, LANGUAGE_OPTIONS } from '../i18n/farmerTranslations';
import { BrandLogo } from './BrandLogo';
import CardNav, { CardNavItem, CardNavLink } from './reactbits/CardNav';

interface NavbarProps {
  zones: ZoneSummary[];
  backendOnline: boolean;
  lang: FarmerLang;
  onChangeLang: (lang: FarmerLang) => void;
  farmerProfile: FarmerProfile | null;
  currentView?: 'home' | 'dashboard';
  compact?: boolean;
  onOpenHome?: () => void;
  onOpenLogin: () => void;
  onOpenDashboard: () => void;
  onSelectZone: (zoneId: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  zones,
  backendOnline,
  lang,
  onChangeLang,
  farmerProfile,
  currentView = 'home',
  compact = false,
  onOpenHome,
  onOpenLogin,
  onOpenDashboard,
  onSelectZone,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const copy = FARMER_COPY[lang] ?? FARMER_COPY.en;
  const currentLangObj = LANGUAGE_OPTIONS.find((l) => l.code === lang) ?? LANGUAGE_OPTIONS[0];
  const firstName = farmerProfile?.name.split(/\s+/)[0] ?? '';

  const query = searchQuery.trim().toLowerCase();
  const filteredZones = zones
    .filter(
      (z) =>
        !query ||
        z.area.toLowerCase().includes(query) ||
        z.city.toLowerCase().includes(query) ||
        z.current_rotation.toLowerCase().includes(query)
    )
    .slice(0, 10);

  const scrollTo = (id: string) => {
    setSearchOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const navItems: CardNavItem[] = useMemo(
    () => [
      {
        label: 'Dashboard',
        description: 'Open your weather, satellite field map, and crop rotation dashboard.',
        bgColor: '#122217',
        textColor: '#ffffff',
        links: [
          { label: copy.nav.home, actionId: 'scroll:hero' },
          { label: copy.nav.solutions, actionId: 'scroll:showcase' },
          { label: 'Dashboard', actionId: 'open:dashboard' },
          { label: `Search ${zones.length || 245} Villages`, actionId: 'open:search' },
        ],
      },
      {
        label: 'Language & Farm',
        description: 'Read in your own language or update your village & crop.',
        bgColor: '#1B3623',
        textColor: '#ffffff',
        links: [
          { label: 'English', actionId: 'lang:en' },
          { label: 'हिन्दी (Hindi)', actionId: 'lang:hi' },
          { label: 'ਪੰਜਾਬੀ (Punjabi)', actionId: 'lang:pa' },
          { label: 'मराठी (Marathi)', actionId: 'lang:mr' },
          { label: copy.hero.farmerCta, actionId: 'open:login' },
        ],
      },
    ],
    [copy, zones.length]
  );

  const handleLinkClick = (link: CardNavLink) => {
    const act = link.actionId;
    if (!act) return;
    if (act === 'scroll:hero') {
      setSearchOpen(false);
      if (currentView === 'dashboard' && onOpenHome) {
        onOpenHome();
      } else {
        scrollTo('hero');
      }
    } else if (act.startsWith('scroll:')) {
      const targetId = act.replace('scroll:', '');
      if (currentView === 'dashboard' && onOpenHome) {
        onOpenHome();
        window.setTimeout(() => scrollTo(targetId), 80);
      } else {
        scrollTo(targetId);
      }
    } else if (act.startsWith('lang:')) {
      onChangeLang(act.replace('lang:', '') as FarmerLang);
    } else if (act === 'open:login') {
      onOpenLogin();
    } else if (act === 'open:dashboard') {
      onOpenDashboard();
    } else if (act === 'open:search') {
      setSearchOpen(true);
    }
  };

  const brandLogo = (
    <span className="inline-flex items-center gap-2">
      <BrandLogo size="sm" showWordmark />
      <span
        className={`hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
          backendOnline
            ? 'bg-[#EEF4EC] text-[#2E5D25] border-[#C5D8BE]/80'
            : 'bg-neutral-100 text-neutral-500 border-neutral-200'
        }`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${backendOnline ? 'bg-[#356B2B]' : 'bg-neutral-400'}`} />
        {currentLangObj.nativeName}
      </span>
    </span>
  );

  return (
    <header className={`relative z-40 w-full px-4 sm:px-8 ${compact ? 'pt-3 pb-2' : 'pt-4 sm:pt-6'}`}>
      <div className={compact ? 'max-w-7xl mx-auto' : 'max-w-6xl mx-auto'}>
        <CardNav
          logo={brandLogo}
          logoAlt="FieldShift Home"
          logoHref="#hero"
          items={navItems}
          cta={{
            label: firstName ? `${currentLangObj.greeting}, ${firstName}` : copy.nav.farmerLogin,
            onClick: () => (farmerProfile ? (currentView === 'dashboard' ? onOpenLogin() : onOpenDashboard()) : onOpenLogin()),
          }}
          theme="light"
          surface="glass"
          accentColor="#356B2B"
          cardEffect="rise"
          openOn="click"
          maxWidth={compact ? 1280 : 1120}
          cardHeight={172}
          onLinkClick={handleLinkClick}
        />

        {/* Quick Village / Dataset Search Popover (triggered from CardNav menu) */}
        {searchOpen && (
          <div className="mt-3 max-w-md mx-auto bg-white rounded-2xl shadow-2xl border border-neutral-100 p-3 text-left relative z-50">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200/80">
              <Search className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 245 Zone 1 areas (Meerut, Aligarh...)..."
                className="w-full bg-transparent text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
              />
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSearchOpen(false);
                }}
                aria-label="Close search"
                className="text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-2.5 max-h-64 overflow-y-auto space-y-2">
              {filteredZones.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Zone 1 Agricultural Areas ({zones.length})
                  </div>
                  {filteredZones.map((z) => (
                    <button
                      key={z.zone_id}
                      onClick={() => {
                        setSearchOpen(false);
                        onSelectZone(z.zone_id);
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#EEF4EC] flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 font-semibold text-neutral-900 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#356B2B] shrink-0" />
                        <span className="truncate">{z.area}</span>
                      </span>
                      <span className="text-[11px] text-[#2E5D25] font-medium shrink-0">
                        {z.city} {z.has_persisted_run ? '· Synced' : ''}
                      </span>
                    </button>
                  ))}
                </div>
              )}

            </div>
          </div>
        )}
      </div>
    </header>
  );
};
