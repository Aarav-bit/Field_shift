import React, { useMemo, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { NASA_DATASETS } from '../data/nasaChallengeData';
import { ZoneSummary } from '../api/fieldshiftApi';
import { FARMER_COPY, FarmerLang, FarmerProfile, LANGUAGE_OPTIONS } from '../i18n/farmerTranslations';
import CardNav, { CardNavItem, CardNavLink } from './reactbits/CardNav';

interface NavbarProps {
  zones: ZoneSummary[];
  backendOnline: boolean;
  lang: FarmerLang;
  onChangeLang: (lang: FarmerLang) => void;
  farmerProfile: FarmerProfile | null;
  onOpenLogin: () => void;
  onSelectZone: (zoneId: string) => void;
  onSelectDataset: (id: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  zones,
  backendOnline,
  lang,
  onChangeLang,
  farmerProfile,
  onOpenLogin,
  onSelectZone,
  onSelectDataset,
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

  const filteredDatasets = NASA_DATASETS.filter(
    (d) =>
      !query ||
      d.name.toLowerCase().includes(query) ||
      d.metric.toLowerCase().includes(query)
  );

  const scrollTo = (id: string) => {
    setSearchOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const navItems: CardNavItem[] = useMemo(
    () => [
      {
        label: copy.nav.lab,
        description: 'Jump to your weather, satellite field map, and crop advice.',
        bgColor: '#122217',
        textColor: '#ffffff',
        links: [
          { label: copy.nav.home, actionId: 'scroll:hero' },
          { label: copy.nav.solutions, actionId: 'scroll:showcase' },
          { label: copy.nav.lab, actionId: 'scroll:simulator' },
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
      {
        label: copy.nav.datasets,
        description: 'Free NASA & Earth satellites powering your village report.',
        bgColor: '#24472D',
        textColor: '#ffffff',
        links: [
          { label: 'NASA POWER & Weather', actionId: 'dataset:power' },
          { label: 'SMAP Soil Moisture', actionId: 'dataset:smap' },
          { label: 'MODIS & Sentinel-2', actionId: 'dataset:modis' },
          { label: copy.nav.impact, actionId: 'scroll:impact' },
        ],
      },
    ],
    [copy, zones.length]
  );

  const handleLinkClick = (link: CardNavLink) => {
    const act = link.actionId;
    if (!act) return;
    if (act.startsWith('scroll:')) {
      scrollTo(act.replace('scroll:', ''));
    } else if (act.startsWith('lang:')) {
      onChangeLang(act.replace('lang:', '') as FarmerLang);
    } else if (act.startsWith('dataset:')) {
      onSelectDataset(act.replace('dataset:', ''));
    } else if (act === 'open:login') {
      onOpenLogin();
    } else if (act === 'open:search') {
      setSearchOpen(true);
    }
  };

  const brandLogo = (
    <span className="inline-flex items-center gap-2">
      <span className="w-8 h-8 rounded-full bg-[#132518] text-white flex items-center justify-center shadow-inner">
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M7 16c0-4.5 3.5-8 9-8 0 5.5-3.5 9-9 9Z" fill="#53A532" fillOpacity="0.25" stroke="#7CE055" />
          <path d="M4 13a8.5 8.5 0 0 1 14-5.5" strokeLinecap="round" stroke="#FFFFFF" strokeOpacity="0.85" />
          <circle cx="18.5" cy="7.5" r="1.5" fill="#7CE055" stroke="none" />
        </svg>
      </span>
      <span className="font-bold text-[15px] sm:text-base tracking-tight text-neutral-950">
        FieldShift
      </span>
      <span
        className={`hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
          backendOnline
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
            : 'bg-neutral-100 text-neutral-500 border-neutral-200'
        }`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${backendOnline ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
        {currentLangObj.nativeName}
      </span>
    </span>
  );

  return (
    <header className="relative z-40 w-full px-4 sm:px-8 pt-4 sm:pt-6">
      <div className="max-w-6xl mx-auto">
        <CardNav
          logo={brandLogo}
          logoAlt="FieldShift Home"
          logoHref="#hero"
          items={navItems}
          cta={{
            label: firstName ? `${currentLangObj.greeting}, ${firstName}` : copy.nav.getStarted,
            onClick: () => scrollTo('simulator'),
          }}
          theme="light"
          surface="glass"
          accentColor="#53A532"
          cardEffect="rise"
          openOn="click"
          maxWidth={1120}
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
                placeholder="Search 245 Zone 1 areas (Meerut, Aligarh...) or NASA dataset..."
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
                        onSelectZone(z.zone_id);
                        scrollTo('simulator');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-emerald-50 flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 font-semibold text-neutral-900 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#53A532] shrink-0" />
                        <span className="truncate">{z.area}</span>
                      </span>
                      <span className="text-[11px] text-emerald-700 font-medium shrink-0">
                        {z.city} {z.has_persisted_run ? '· Synced' : ''}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {filteredDatasets.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    NASA Datasets
                  </div>
                  {filteredDatasets.map((ds) => (
                    <button
                      key={ds.id}
                      onClick={() => {
                        onSelectDataset(ds.id);
                        setSearchOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-emerald-50 flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-semibold text-neutral-900">{ds.name}</span>
                      <span className="text-[11px] text-neutral-500">{ds.resolution}</span>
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
