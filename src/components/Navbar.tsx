import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Menu, Search, X, Satellite } from 'lucide-react';
import { NASA_DATASETS, REGIONAL_SCENARIOS } from '../data/nasaChallengeData';

interface NavbarProps {
  onSelectScenario: (id: string) => void;
  onSelectDataset: (id: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onSelectScenario, onSelectDataset }) => {
  const [datasetsOpen, setDatasetsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const filteredScenarios = REGIONAL_SCENARIOS.filter(
    (s) =>
      s.region.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.baselineCrop.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredDatasets = NASA_DATASETS.filter(
    (d) =>
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.metric.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    setDatasetsOpen(false);
    setSearchOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="relative z-40 w-full px-4 sm:px-8 pt-4 sm:pt-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between bg-white/95 backdrop-blur-md rounded-full px-3 sm:px-4 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.22)] border border-white/60">
          {/* Brand Logo */}
          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              scrollTo('hero');
            }}
            className="flex items-center gap-2.5 pl-1 group"
          >
            <span className="w-9 h-9 rounded-full bg-[#132518] text-white flex items-center justify-center shadow-inner transition-transform duration-300 group-hover:scale-105">
              {/* Custom Orbit-Leaf Emblem */}
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M7 16c0-4.5 3.5-8 9-8 0 5.5-3.5 9-9 9Z" fill="#53A532" fillOpacity="0.25" stroke="#7CE055" />
                <path d="M4 13a8.5 8.5 0 0 1 14-5.5" strokeLinecap="round" stroke="#FFFFFF" strokeOpacity="0.85" />
                <circle cx="18.5" cy="7.5" r="1.5" fill="#7CE055" stroke="none" />
              </svg>
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-[15px] sm:text-base tracking-tight text-neutral-950">
                FieldShift
              </span>
              <span className="hidden xl:inline-block text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                NASA 2026
              </span>
            </div>
          </a>

          {/* Center Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-[11px] font-semibold tracking-[0.08em] uppercase text-neutral-700">
            <button
              onClick={() => scrollTo('hero')}
              className="hover:text-[#53A532] transition-colors cursor-pointer"
            >
              Home
            </button>

            {/* Datasets Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setDatasetsOpen(true)}
              onMouseLeave={() => setDatasetsOpen(false)}
            >
              <button
                onClick={() => setDatasetsOpen((prev) => !prev)}
                className="flex items-center gap-1 hover:text-[#53A532] transition-colors cursor-pointer py-1"
              >
                Datasets
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${datasetsOpen ? 'rotate-180' : ''}`} />
              </button>

              {datasetsOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 top-full pt-3 w-80">
                  <div className="bg-white rounded-2xl shadow-2xl border border-neutral-100 p-2.5 grid gap-1 text-left normal-case tracking-normal">
                    <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      NASA Earth Observation Feeds
                    </div>
                    {NASA_DATASETS.map((ds) => (
                      <button
                        key={ds.id}
                        onClick={() => {
                          onSelectDataset(ds.id);
                          setDatasetsOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-emerald-50/70 transition-colors flex items-start gap-2.5 cursor-pointer"
                      >
                        <Satellite className="w-4 h-4 text-[#53A532] mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-neutral-900">{ds.name}</div>
                          <div className="text-[11px] text-neutral-500 line-clamp-1">{ds.metric}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => scrollTo('showcase')}
              className="hover:text-[#53A532] transition-colors cursor-pointer"
            >
              Solutions
            </button>
            <button
              onClick={() => scrollTo('impact')}
              className="hover:text-[#53A532] transition-colors cursor-pointer"
            >
              Impact
            </button>
            <button
              onClick={() => scrollTo('simulator')}
              className="hover:text-[#53A532] transition-colors cursor-pointer"
            >
              Rotation Lab
            </button>
          </nav>

          {/* Right Controls: Search + Pill CTA */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              aria-label="Search datasets or regions"
              onClick={() => setSearchOpen((prev) => !prev)}
              className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              onClick={() => scrollTo('simulator')}
              className="inline-flex items-center gap-2.5 bg-[#53A532] hover:bg-[#469128] text-white text-xs sm:text-[13px] font-semibold pl-4 pr-1.5 py-1.5 rounded-full shadow-sm transition-all duration-200 cursor-pointer active:scale-[0.98]"
            >
              <span>Get Started</span>
              <span className="w-7 h-7 rounded-full bg-white text-[#53A532] flex items-center justify-center">
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              aria-label="Toggle menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden w-9 h-9 rounded-full flex items-center justify-center text-neutral-700 hover:bg-neutral-100 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Search Popover */}
        {searchOpen && (
          <div className="mt-2.5 ml-auto max-w-md bg-white rounded-2xl shadow-2xl border border-neutral-100 p-3 text-left">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200/80">
              <Search className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search region (Iowa, Punjab...) or NASA dataset..."
                className="w-full bg-transparent text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="mt-2.5 max-h-64 overflow-y-auto space-y-2">
              {filteredScenarios.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Regional Farm Models
                  </div>
                  {filteredScenarios.map((sc) => (
                    <button
                      key={sc.id}
                      onClick={() => {
                        onSelectScenario(sc.id);
                        scrollTo('simulator');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-emerald-50 flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-semibold text-neutral-900">
                        {sc.region}, {sc.country}
                      </span>
                      <span className="text-[11px] text-emerald-700 font-medium">{sc.climateZone}</span>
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

              {filteredScenarios.length === 0 && filteredDatasets.length === 0 && (
                <div className="px-3 py-4 text-center text-xs text-neutral-500">
                  No matching farm regions or NASA datasets found.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-2.5 bg-white rounded-2xl shadow-2xl border border-neutral-100 p-4 flex flex-col gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-800">
            <button onClick={() => scrollTo('hero')} className="text-left py-2 px-3 rounded-xl hover:bg-neutral-50">
              Home
            </button>
            <button onClick={() => scrollTo('showcase')} className="text-left py-2 px-3 rounded-xl hover:bg-neutral-50">
              Solutions & Data
            </button>
            <button onClick={() => scrollTo('impact')} className="text-left py-2 px-3 rounded-xl hover:bg-neutral-50">
              Impact in Numbers
            </button>
            <button onClick={() => scrollTo('simulator')} className="text-left py-2 px-3 rounded-xl hover:bg-neutral-50">
              Rotation Lab
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
