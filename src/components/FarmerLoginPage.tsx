import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BackendPriority, CitySummary, ZoneSummary } from '../api/fieldshiftApi';
import {
  FALLBACK_ZONE1_CITIES,
  FARMER_COPY,
  FarmerLang,
  FarmerProfile,
} from '../i18n/farmerTranslations';
import {
  localizeAreaName,
  localizeCity,
  localizeCropRotation,
} from '../i18n/localizeDomainData';
import { BrandLogo } from './BrandLogo';
import GlideSelect from './reactbits/GlideSelect';
import { LanguageMenu } from './LanguageMenu';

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

const PRIORITY_KEYS: BackendPriority[] = ['save_water', 'soil_n2', 'pest_break', 'cash_income'];
const ALL_LANGS: FarmerLang[] = ['en', 'hi', 'pa', 'mr'];

function findMatchingOptionIndex(
  value: string,
  selector: (l: FarmerLang) => string[]
): number {
  for (const code of ALL_LANGS) {
    const idx = selector(code).indexOf(value);
    if (idx >= 0) return idx;
  }
  return -1;
}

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
  const [city, setCity] = useState(existingProfile?.city ?? 'Meerut');
  const [zoneId, setZoneId] = useState(existingProfile?.zoneId ?? 'FRM_MRT_DAURALA_01');
  const [farmSize, setFarmSize] = useState(existingProfile?.farmSize || copy.login.farmSizes[1]);
  const [irrigationType, setIrrigationType] = useState(
    existingProfile?.irrigationType || copy.login.irrigations[0]
  );
  const [currentCrop, setCurrentCrop] = useState(
    existingProfile?.currentCrop ?? 'Sugarcane / Wheat'
  );
  const [priority, setPriority] = useState<BackendPriority>(
    existingProfile?.priority ?? 'save_water'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    const nextCopy = FARMER_COPY[lang] ?? FARMER_COPY.en;
    const sizeIdx = findMatchingOptionIndex(farmSize, (l) => FARMER_COPY[l].login.farmSizes);
    setFarmSize(nextCopy.login.farmSizes[sizeIdx >= 0 ? sizeIdx : 1]);
    const irrIdx = findMatchingOptionIndex(irrigationType, (l) => FARMER_COPY[l].login.irrigations);
    setIrrigationType(nextCopy.login.irrigations[irrIdx >= 0 ? irrIdx : 0]);
  }, [lang]);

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
      phone: '',
      city,
      zoneId,
      areaName: selectedZoneObj?.area ?? 'Daurala Sugar Basin Central',
      farmSize,
      irrigationType,
      currentCrop,
      priority,
      language: lang,
      savedAt: new Date().toISOString(),
    });
  };

  const cityOptions = cityList.map((c) => ({
    value: c,
    label: localizeCity(c, lang),
  }));

  const priorityOptions = PRIORITY_KEYS.map((k) => ({
    value: k,
    label: copy.login.priorities[k].title,
  }));

  const cropOptions = Array.from(
    new Set([
      ...(selectedZoneObj ? [selectedZoneObj.current_rotation] : []),
      ...copy.login.crops,
    ])
  ).map((cropVal) => ({
    value: cropVal,
    label: localizeCropRotation(cropVal, lang),
  }));

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 sm:p-6 overflow-y-auto overflow-x-hidden bg-[#101A10]">
      {/* Consistent Home Page Botanical Backdrop + Soft Ambient Circles */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <img
          src="/images/hero-aerial-crops.jpg"
          alt=""
          className="w-full h-full object-cover object-center scale-[1.05] blur-[8px] opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(38, 54, 24, 0.72) 0%, rgba(14, 23, 13, 0.94) 100%)',
          }}
        />
        <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#6A934D]/15 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#B6CE9F]/10 blur-3xl" />
      </div>

      {/* Centered Split Botanical Card Inspired by Reference Wavy Layout */}
      <main className="relative z-10 w-full max-w-[920px] rounded-[30px] shadow-[0_32px_90px_rgba(0,0,0,0.55)] border border-white/15 flex flex-col lg:flex-row bg-[#1B2A1B]">
        {/* LEFT PANEL: Crisp White Organic Canvas + Curved SVG Wave Divider */}
        <div className="relative lg:w-[46%] rounded-t-[30px] lg:rounded-tr-none lg:rounded-l-[30px] overflow-hidden bg-[#F7FAF6] text-neutral-900 p-6 sm:p-8 flex flex-col justify-between min-h-[260px] lg:min-h-[560px]">
          {/* Top-Left Minimal Brand Mark */}
          <div className="relative z-10 flex items-center justify-between">
            <BrandLogo size="sm" showWordmark />
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-[#2A5622] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {copy.nav.home}
              </button>
            )}
          </div>

          {/* Center Minimal Organic Crop Illustration inside Soft Tinted Blob */}
          <div className="relative z-10 my-6 lg:my-auto flex items-center justify-center">
            <div className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
              {/* Soft organic sage blob backdrop */}
              <div
                aria-hidden="true"
                className="absolute inset-2 bg-[#E3EDE0] rounded-[54%_46%_42%_58%/52%_44%_56%_48%]"
              />
              {/* Subtle floating sage circles */}
              <span
                aria-hidden="true"
                className="absolute -top-2 right-6 w-7 h-7 rounded-full bg-[#D1E1CC]/80"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-3 left-2 w-5 h-5 rounded-full bg-[#DCE9D7]"
              />
              {/* Clean Real Crop PNG Composition */}
              <img
                src="/images/crops/wheat.png"
                alt="FieldShift Botanical Crop"
                draggable={false}
                className="relative z-10 w-44 h-44 sm:w-52 sm:h-52 object-contain drop-shadow-[0_14px_22px_rgba(24,42,20,0.22)]"
              />
            </div>
          </div>

          {/* Bottom-Left Quiet Status Caption */}
          <div className="relative z-10 hidden lg:flex items-center gap-2 text-[11px] text-neutral-400">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                backendOnline ? 'bg-[#356B2B]' : 'bg-neutral-300'
              }`}
            />
            <span>
              {lang === 'hi' ? 'FieldShift · ज़ोन 1 पश्चिमी यूपी' : 'FieldShift · Zone 1 Western UP'}
            </span>
          </div>

          {/* Smooth Flowing S-Curve Wave Transition Into Dark Forest Form Panel */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 600"
            preserveAspectRatio="none"
            className="hidden lg:block absolute top-0 -right-[1px] h-full w-20 pointer-events-none z-20"
          >
            <path
              d="M52,0 C112,145 8,285 64,435 C92,510 86,565 62,600 L120,600 L120,0 Z"
              fill="#1B2A1B"
            />
          </svg>
        </div>

        {/* RIGHT PANEL: Dark Olive Botanical Form */}
        <div className="relative lg:w-[54%] rounded-b-[30px] lg:rounded-bl-none lg:rounded-r-[30px] bg-gradient-to-br from-[#1B2A1B] via-[#172517] to-[#121D13] text-white p-6 sm:p-9 lg:pl-6 flex flex-col justify-between">
          {/* Header Row: Title + Compact Language Globe Icon */}
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl sm:text-[26px] font-semibold tracking-tight text-white">
              {copy.nav.farmerLogin}
            </h1>
            <LanguageMenu lang={lang} onChangeLang={onChangeLang} variant="dark" />
          </div>

          {/* Minimal Login Form */}
          <form onSubmit={handleSubmit} className="my-5 space-y-3.5">
            {/* Farmer Name */}
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-white/75 pl-1">
                {copy.login.nameLabel}
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder={copy.login.namePlaceholder}
                className="w-full h-11 px-4 rounded-full border border-white/12 bg-[#101911] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#8BB472] transition-colors"
              />
            </label>

            {/* District / City & Village / Farm Area */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-white/75 pl-1">
                  {copy.login.cityLabel}
                </span>
                <GlideSelect
                  options={cityOptions}
                  value={city}
                  onChange={handleCitySelect}
                  ariaLabel={copy.login.cityLabel}
                  showTags={false}
                  surfaceColor="#101911"
                  highlightColor="#243A25"
                  textColor="#F4F7F4"
                  accentColor="#9DBB86"
                  borderColor="rgba(255,255,255,0.14)"
                  size="lg"
                  radius={22}
                  menuWidth={230}
                  fullWidth
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-white/75 pl-1">
                  {copy.login.areaLabel}
                </span>
                {areasInCity.length > 0 ? (
                  <GlideSelect
                    options={areasInCity.map((z) => ({
                      value: z.zone_id,
                      label: localizeAreaName(z.area, lang),
                    }))}
                    value={zoneId}
                    onChange={handleZoneSelect}
                    ariaLabel={copy.login.areaLabel}
                    showTags={false}
                    surfaceColor="#101911"
                    highlightColor="#243A25"
                    textColor="#F4F7F4"
                    accentColor="#9DBB86"
                    borderColor="rgba(255,255,255,0.14)"
                    size="lg"
                    radius={22}
                    menuWidth={270}
                    fullWidth
                  />
                ) : (
                  <input
                    type="text"
                    value={localizeAreaName(
                      selectedZoneObj?.area ?? 'Daurala Sugar Basin Central',
                      lang
                    )}
                    readOnly
                    className="w-full h-11 px-4 rounded-full border border-white/10 bg-[#101911]/70 text-sm text-white/80"
                  />
                )}
              </div>
            </div>

            {/* Farm Size & Main Water Source (Irrigation System) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-white/75 pl-1">
                  {copy.login.farmSizeLabel}
                </span>
                <GlideSelect
                  options={copy.login.farmSizes}
                  value={farmSize}
                  onChange={(val) => setFarmSize(val)}
                  ariaLabel={copy.login.farmSizeLabel}
                  showTags={false}
                  surfaceColor="#101911"
                  highlightColor="#243A25"
                  textColor="#F4F7F4"
                  accentColor="#9DBB86"
                  borderColor="rgba(255,255,255,0.14)"
                  size="lg"
                  radius={22}
                  menuWidth={230}
                  fullWidth
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-white/75 pl-1">
                  {copy.login.irrigationLabel}
                </span>
                <GlideSelect
                  options={copy.login.irrigations}
                  value={irrigationType}
                  onChange={(val) => setIrrigationType(val)}
                  ariaLabel={copy.login.irrigationLabel}
                  showTags={false}
                  surfaceColor="#101911"
                  highlightColor="#243A25"
                  textColor="#F4F7F4"
                  accentColor="#9DBB86"
                  borderColor="rgba(255,255,255,0.14)"
                  size="lg"
                  radius={22}
                  menuWidth={230}
                  fullWidth
                />
              </div>
            </div>

            {/* Current Crop & Main Goal */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-white/75 pl-1">
                  {copy.login.cropLabel}
                </span>
                <GlideSelect
                  options={cropOptions}
                  value={currentCrop}
                  onChange={(val) => setCurrentCrop(val)}
                  ariaLabel={copy.login.cropLabel}
                  showTags={false}
                  surfaceColor="#101911"
                  highlightColor="#243A25"
                  textColor="#F4F7F4"
                  accentColor="#9DBB86"
                  borderColor="rgba(255,255,255,0.14)"
                  size="lg"
                  radius={22}
                  menuWidth={230}
                  fullWidth
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-white/75 pl-1">
                  {copy.lab.yourGoal}
                </span>
                <GlideSelect
                  options={priorityOptions}
                  value={priority}
                  onChange={(val) => setPriority(val as BackendPriority)}
                  ariaLabel={copy.lab.yourGoal}
                  showTags={false}
                  surfaceColor="#101911"
                  highlightColor="#243A25"
                  textColor="#F4F7F4"
                  accentColor="#9DBB86"
                  borderColor="rgba(255,255,255,0.14)"
                  size="lg"
                  radius={22}
                  menuWidth={230}
                  fullWidth
                />
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-red-950/60 border border-red-400/30 px-4 py-2.5 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            {/* Pill Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                className="w-full h-11 rounded-full bg-[#6A934D] hover:bg-[#5A8040] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(0,0,0,0.35)] transition-colors cursor-pointer"
              >
                <span>{existingProfile ? copy.login.updateBtn : copy.login.submitBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Quiet Quick Fill & Sign Out Links */}
            <div className="flex items-center justify-center gap-4 pt-1 text-xs text-white/55">
              <button
                type="button"
                onClick={handleFillSample}
                className="text-[#B6CE9F] hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
              >
                {copy.login.demoFillBtn}
              </button>
              {existingProfile && (
                <>
                  <span className="text-white/25">·</span>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="text-red-300/80 hover:text-red-200 transition-colors cursor-pointer"
                  >
                    {copy.login.signOutBtn}
                  </button>
                </>
              )}
            </div>
          </form>

          {/* Bottom-Right Quiet Navigation Link */}
          <div className="flex items-center justify-end text-[11px] text-white/45">
            {onBackHome ? (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1 hover:text-white/85 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                {copy.login.backHome}
              </button>
            ) : (
              <span>
                {lang === 'hi' ? 'स्मार्ट फसल चक्र सलाहकार' : 'Smart Crop Rotation Advisor'}
              </span>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
