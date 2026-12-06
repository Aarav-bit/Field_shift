import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bug,
  CheckCircle2,
  Coins,
  Droplets,
  Globe,
  LogOut,
  MapPin,
  Phone,
  Sparkles,
  Sprout,
  User,
} from 'lucide-react';
import { BackendPriority, CitySummary, ZoneSummary } from '../api/fieldshiftApi';
import {
  FALLBACK_ZONE1_CITIES,
  FARMER_COPY,
  FarmerLang,
  FarmerProfile,
  LANGUAGE_OPTIONS,
} from '../i18n/farmerTranslations';
import { BlurText } from './reactbits/BlurText';
import GlideSelect from './reactbits/GlideSelect';
import { Magnet } from './reactbits/Magnet';
import { ShinyText } from './reactbits/ShinyText';
import { SpotlightCard } from './reactbits/SpotlightCard';

interface FarmerLoginPageProps {
  lang: FarmerLang;
  onChangeLang: (lang: FarmerLang) => void;
  cities: CitySummary[];
  zones: ZoneSummary[];
  existingProfile: FarmerProfile | null;
  backendOnline: boolean;
  onSaveProfile: (profile: FarmerProfile) => void;
  onSignOut: () => void;
  onBackHome?: () => void;
}

const PRIORITY_META: {
  key: BackendPriority;
  icon: React.ReactNode;
}[] = [
  { key: 'save_water', icon: <Droplets className="w-5 h-5" /> },
  { key: 'soil_n2', icon: <Sprout className="w-5 h-5" /> },
  { key: 'pest_break', icon: <Bug className="w-5 h-5" /> },
  { key: 'cash_income', icon: <Coins className="w-5 h-5" /> },
];

export const FarmerLoginPage: React.FC<FarmerLoginPageProps> = ({
  lang,
  onChangeLang,
  cities,
  zones,
  existingProfile,
  backendOnline,
  onSaveProfile,
  onSignOut,
  onBackHome,
}) => {
  const copy = FARMER_COPY[lang] ?? FARMER_COPY.en;

  const cityList = useMemo(() => {
    if (cities.length > 0) return cities.map((c) => c.city);
    return FALLBACK_ZONE1_CITIES;
  }, [cities]);

  const [name, setName] = useState(existingProfile?.name ?? '');
  const [phone, setPhone] = useState(existingProfile?.phone ?? '');
  const [city, setCity] = useState(existingProfile?.city ?? 'Meerut');
  const [zoneId, setZoneId] = useState(existingProfile?.zoneId ?? 'FRM_MRT_DAURALA_01');
  const [farmSize, setFarmSize] = useState(existingProfile?.farmSize ?? copy.login.farmSizes[1]);
  const [irrigationType, setIrrigationType] = useState(
    existingProfile?.irrigationType ?? copy.login.irrigations[0]
  );
  const [currentCrop, setCurrentCrop] = useState(
    existingProfile?.currentCrop ?? 'Sugarcane / Wheat'
  );
  const [priority, setPriority] = useState<BackendPriority>(
    existingProfile?.priority ?? 'save_water'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Keep farmSize / irrigation labels natural if user switches language before editing
  useEffect(() => {
    if (!existingProfile) {
      setFarmSize(FARMER_COPY[lang].login.farmSizes[1]);
      setIrrigationType(FARMER_COPY[lang].login.irrigations[0]);
    }
  }, [lang, existingProfile]);

  const areasInCity = useMemo(() => {
    const filtered = zones.filter((z) => z.city === city);
    return filtered.length > 0 ? filtered : zones;
  }, [zones, city]);

  const selectedZoneObj = useMemo(
    () => zones.find((z) => z.zone_id === zoneId) ?? areasInCity[0] ?? null,
    [zones, zoneId, areasInCity]
  );

  const handleCitySelect = (nextCity: string) => {
    setCity(nextCity);
    const matching = zones.filter((z) => z.city === nextCity);
    const preferred = matching.find((z) => z.has_persisted_run) ?? matching[0];
    if (preferred) {
      setZoneId(preferred.zone_id);
      setCurrentCrop(preferred.current_rotation);
    }
  };

  const handleZoneSelect = (nextZoneId: string) => {
    setZoneId(nextZoneId);
    const found = zones.find((z) => z.zone_id === nextZoneId);
    if (found) {
      setCurrentCrop(found.current_rotation);
    }
  };

  const handleFillSample = () => {
    setErrorMsg(null);
    setName(
      lang === 'hi'
        ? 'रमेश कुमार'
        : lang === 'pa'
        ? 'ਹਰਪ੍ਰੀਤ ਸਿੰਘ'
        : lang === 'mr'
        ? 'सुरेश पाटील'
        : 'Ramesh Kumar'
    );
    setPhone('9876543210');
    setCity('Meerut');
    const daurala = zones.find((z) => z.zone_id === 'FRM_MRT_DAURALA_01') ?? zones[0];
    if (daurala) {
      setZoneId(daurala.zone_id);
      setCurrentCrop(daurala.current_rotation);
    } else {
      setZoneId('FRM_MRT_DAURALA_01');
      setCurrentCrop('Sugarcane / Wheat');
    }
    setFarmSize(copy.login.farmSizes[1]);
    setIrrigationType(copy.login.irrigations[0]);
    setPriority('save_water');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg(copy.login.validationName);
      return;
    }

    onSaveProfile({
      name: trimmed,
      phone: phone.replace(/\D/g, '').slice(0, 10),
      city,
      zoneId: selectedZoneObj?.zone_id ?? zoneId,
      areaName: selectedZoneObj?.area ?? 'Daurala Sugar Basin Central',
      farmSize,
      irrigationType,
      currentCrop,
      priority,
      language: lang,
      savedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="min-h-screen bg-[#F5F8F5] text-neutral-950 flex flex-col">
      {/* Top Floating Pill Navigation */}
      <header className="w-full px-4 sm:px-8 pt-5 pb-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 bg-white rounded-full px-4 py-2.5 shadow-[0_12px_36px_rgba(16,32,20,0.08)] border border-neutral-200/80">
          {onBackHome ? (
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2.5 text-sm font-bold text-neutral-900 hover:text-[#469128] transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-[#132518] text-white flex items-center justify-center">
                <ArrowLeft className="w-4 h-4" />
              </span>
              <span>{copy.login.backHome}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5 pl-1">
              <span className="w-9 h-9 rounded-full bg-[#132518] text-white flex items-center justify-center shadow-inner">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M7 16c0-4.5 3.5-8 9-8 0 5.5-3.5 9-9 9Z" fill="#53A532" fillOpacity="0.25" stroke="#7CE055" />
                  <path d="M4 13a8.5 8.5 0 0 1 14-5.5" strokeLinecap="round" stroke="#FFFFFF" strokeOpacity="0.85" />
                  <circle cx="18.5" cy="7.5" r="1.5" fill="#7CE055" stroke="none" />
                </svg>
              </span>
              <span className="font-bold text-base tracking-tight text-neutral-950">FieldShift</span>
            </div>
          )}

          {/* Instant Language Quick Switcher */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <Globe className="w-4 h-4 text-[#53A532] mr-1 hidden sm:inline" />
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = opt.code === lang;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onChangeLang(opt.code)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#53A532] text-white shadow-sm'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-emerald-50'
                  }`}
                >
                  {opt.nativeName}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 sm:px-8 py-6 sm:py-10">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Farmer-Friendly 3-Step Visual Guide with Ambient Glow & Spotlight */}
          <aside className="relative overflow-hidden lg:col-span-5 bg-[#122217] text-white rounded-3xl p-6 sm:p-8 space-y-7 shadow-xl">
            <div
              aria-hidden="true"
              className="botanical-orb pointer-events-none -top-16 -right-16 absolute w-64 h-64 rounded-full bg-[#53A532]/25 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="botanical-orb pointer-events-none -bottom-20 -left-16 absolute w-64 h-64 rounded-full bg-emerald-400/15 blur-3xl"
            />

            <div className="relative z-10 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#63C13B]" />
                <ShinyText text={copy.login.badge} tone="light" speed={4.2} />
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug">
                <BlurText text={copy.login.title} delay={45} />
              </h1>

              <p className="text-sm text-white/80 leading-relaxed">
                {copy.login.subtitle}
              </p>
            </div>

            {/* 3 Simple Steps Guide */}
            <SpotlightCard
              spotlightColor="rgba(140, 230, 103, 0.2)"
              className="relative z-10 rounded-2xl bg-white/8 border border-white/12 p-5"
            >
              <div className="space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#8CE667]">
                  {copy.login.howTitle}
                </h2>

                <div className="space-y-4">
                  {copy.login.steps.map((step, index) => (
                    <div key={step.title} className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#53A532] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                        {index + 1}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-white">{step.title}</div>
                        <p className="text-xs text-white/75 leading-relaxed mt-0.5">
                          {step.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </SpotlightCard>

            {/* Live Selected Farm Preview */}
            <SpotlightCard
              spotlightColor="rgba(124, 224, 85, 0.18)"
              className="relative z-10 rounded-2xl bg-black/30 border border-white/10 p-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {copy.login.previewTitle}
                  </span>
                  <span>{city}</span>
                </div>

                <div className="text-sm font-semibold text-white">
                  {selectedZoneObj?.area ?? 'Daurala Sugar Basin Central'}
                </div>

                <div className="flex flex-wrap gap-2 text-[11px] text-white/75">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/10">
                    {currentCrop}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/10">
                    {farmSize}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/10">
                    {irrigationType}
                  </span>
                </div>

                <div className="pt-1 flex items-center gap-2 text-[11px] text-[#8CE667]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {backendOnline && selectedZoneObj?.has_persisted_run
                      ? copy.login.previewReady
                      : copy.login.previewOffline}
                  </span>
                </div>
              </div>
            </SpotlightCard>
          </aside>

          {/* Right Panel: Easy Large-Control Farmer Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white rounded-3xl border border-neutral-200/90 shadow-[0_20px_60px_rgba(16,32,20,0.06)] p-6 sm:p-8 space-y-7"
          >
            {/* Top Helper Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-100">
              <span className="text-xs font-bold uppercase tracking-wider text-[#469128]">
                {copy.login.sec1Title}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleFillSample}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#469128] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {copy.login.demoFillBtn}
                </button>
                {existingProfile && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-100 hover:bg-red-50 text-neutral-600 hover:text-red-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {copy.login.signOutBtn}
                  </button>
                )}
              </div>
            </div>

            {/* Step 1: Large Language Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onChangeLang(opt.code)}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#53A532] bg-emerald-50/70 shadow-sm'
                        : 'border-neutral-200 bg-neutral-50/60 hover:border-emerald-300'
                    }`}
                  >
                    <div className="text-base font-bold text-neutral-950">
                      {opt.nativeName}
                    </div>
                    <div className="text-[11px] font-medium text-neutral-500 mt-0.5">
                      {opt.englishName} · {opt.greeting}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Step 2: Farmer & Field Details */}
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#469128]">
                {copy.login.sec2Title}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Name */}
                <label className="block space-y-1.5">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-neutral-900">
                    <User className="w-4 h-4 text-[#53A532]" />
                    {copy.login.nameLabel} *
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={copy.login.namePlaceholder}
                    className="w-full px-4 py-3 rounded-2xl border border-neutral-300 bg-neutral-50/50 text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-[#53A532] focus:bg-white"
                  />
                  <span className="block text-[11px] text-neutral-500">
                    {copy.login.nameHint}
                  </span>
                </label>

                {/* Mobile Number */}
                <label className="block space-y-1.5">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-neutral-900">
                    <Phone className="w-4 h-4 text-[#53A532]" />
                    {copy.login.phoneLabel}
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder={copy.login.phonePlaceholder}
                    className="w-full px-4 py-3 rounded-2xl border border-neutral-300 bg-neutral-50/50 text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-[#53A532] focus:bg-white"
                  />
                  <span className="block text-[11px] text-neutral-500">
                    {copy.login.phoneHint}
                  </span>
                </label>

                {/* City / District */}
                <div className="block space-y-1.5">
                  <span className="text-sm font-bold text-neutral-900 block">
                    {copy.login.cityLabel}
                  </span>
                  <GlideSelect
                    options={cityList.map((c) => {
                      const info = cities.find((item) => item.city === c);
                      return info
                        ? { value: c, label: c, tag: `${info.areas_count} areas` }
                        : c;
                    })}
                    value={city}
                    onChange={handleCitySelect}
                    ariaLabel={copy.login.cityLabel}
                    surfaceColor="#f4f7f4"
                    highlightColor="#dcfce7"
                    textColor="#111827"
                    accentColor="#53A532"
                    size="lg"
                    radius={14}
                    menuWidth={260}
                    fullWidth
                  />
                </div>

                {/* Village / Area */}
                <div className="block space-y-1.5">
                  <span className="text-sm font-bold text-neutral-900 block">
                    {copy.login.areaLabel}
                  </span>
                  {areasInCity.length > 0 ? (
                    <GlideSelect
                      options={areasInCity.map((z) => ({
                        value: z.zone_id,
                        label: z.area,
                        tag: z.has_persisted_run ? 'Synced' : undefined,
                      }))}
                      value={zoneId}
                      onChange={handleZoneSelect}
                      ariaLabel={copy.login.areaLabel}
                      surfaceColor="#f4f7f4"
                      highlightColor="#dcfce7"
                      textColor="#111827"
                      accentColor="#53A532"
                      size="lg"
                      radius={14}
                      menuWidth={300}
                      fullWidth
                    />
                  ) : (
                    <input
                      type="text"
                      value={selectedZoneObj?.area ?? 'Daurala Sugar Basin Central'}
                      readOnly
                      className="w-full px-4 py-3 rounded-2xl border border-neutral-200 bg-neutral-100 text-sm text-neutral-700"
                    />
                  )}
                  <span className="block text-[11px] text-neutral-500">
                    {copy.login.areaHint}
                  </span>
                </div>
              </div>

              {/* Farm Size Tap Pills */}
              <div className="space-y-2 pt-1">
                <span className="text-sm font-bold text-neutral-900 block">
                  {copy.login.farmSizeLabel}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {copy.login.farmSizes.map((sz) => {
                    const active = farmSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setFarmSize(sz)}
                        className={`px-3 py-2.5 rounded-2xl border text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#122217] border-[#122217] text-white'
                            : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-emerald-300'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Irrigation Source + Current Crop */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-2">
                  <span className="text-sm font-bold text-neutral-900 block">
                    {copy.login.irrigationLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {copy.login.irrigations.map((irr) => {
                      const active = irrigationType === irr;
                      return (
                        <button
                          key={irr}
                          type="button"
                          onClick={() => setIrrigationType(irr)}
                          className={`px-3 py-2 rounded-xl border text-[11.5px] font-semibold transition-all cursor-pointer text-left ${
                            active
                              ? 'bg-emerald-50 border-[#53A532] text-[#2B6817]'
                              : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-emerald-300'
                          }`}
                        >
                          {irr}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="block space-y-2">
                  <span className="text-sm font-bold text-neutral-900 block">
                    {copy.login.cropLabel}
                  </span>
                  <GlideSelect
                    options={Array.from(
                      new Set([
                        ...(selectedZoneObj ? [selectedZoneObj.current_rotation] : []),
                        ...copy.login.crops,
                      ])
                    )}
                    value={currentCrop}
                    onChange={(val) => setCurrentCrop(val)}
                    ariaLabel={copy.login.cropLabel}
                    surfaceColor="#f4f7f4"
                    highlightColor="#dcfce7"
                    textColor="#111827"
                    accentColor="#53A532"
                    size="lg"
                    radius={14}
                    menuWidth={260}
                    fullWidth
                  />
                </div>
              </div>
            </div>

            {/* Step 3: Farmer Priority Cards */}
            <div className="space-y-3 pt-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#469128]">
                {copy.login.sec3Title}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PRIORITY_META.map(({ key, icon }) => {
                  const active = priority === key;
                  const item = copy.login.priorities[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPriority(key)}
                      className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-start gap-3 ${
                        active
                          ? 'bg-[#53A532] border-[#53A532] text-white shadow-md'
                          : 'bg-neutral-50/80 border-neutral-200 text-neutral-900 hover:border-emerald-300'
                      }`}
                    >
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          active ? 'bg-white/20 text-white' : 'bg-white text-[#53A532] border border-neutral-200'
                        }`}
                      >
                        {icon}
                      </span>
                      <div>
                        <div className="text-sm font-bold leading-snug">{item.title}</div>
                        <p
                          className={`text-xs mt-1 leading-snug ${
                            active ? 'text-white/85' : 'text-neutral-500'
                          }`}
                        >
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            {/* Submit CTA wrapped in React Bits Magnet */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
              <Magnet magnetStrength={4.5} className="w-full sm:w-auto">
                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-3 bg-[#53A532] hover:bg-[#469128] text-white text-sm sm:text-base font-bold pl-6 pr-2.5 py-2.5 rounded-full shadow-[0_12px_30px_rgba(83,165,50,0.35)] transition-all cursor-pointer active:scale-[0.99]"
                >
                  <span>
                    {existingProfile ? copy.login.updateBtn : copy.login.submitBtn}
                  </span>
                  <span className="w-9 h-9 rounded-full bg-white text-[#53A532] flex items-center justify-center">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>
              </Magnet>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};
