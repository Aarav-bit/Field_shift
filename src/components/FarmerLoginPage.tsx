import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, Sprout } from 'lucide-react';
import { BackendPriority, CitySummary, ZoneSummary } from '../api/fieldshiftApi';
import { SELECTABLE_CROPS, resolveSelectableCropId } from '../data/cropOptions';
import {
  FALLBACK_ZONE1_CITIES,
  FARMER_COPY,
  FarmerLang,
  FarmerProfile,
} from '../i18n/farmerTranslations';
import { localizeAreaName, localizeCity } from '../i18n/localizeDomainData';
import { BrandLogo } from './BrandLogo';
import { LanguageMenu } from './LanguageMenu';

interface FarmerLoginPageProps {
  lang: FarmerLang;
  onChangeLang: (lang: FarmerLang) => void;
  cities: CitySummary[];
  zones: ZoneSummary[];
  existingProfile: FarmerProfile | null;
  backendOnline: boolean;
  onSaveProfile: (profile: FarmerProfile) => void | Promise<void>;
  onSignOut: () => void;
  onBackHome?: () => void;
}

const PRIORITY_KEYS: BackendPriority[] = ['save_water', 'soil_n2', 'pest_break', 'cash_income'];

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
  const hi = lang === 'hi';

  const cityList = useMemo(() => {
    if (cities.length > 0) return cities.map((c) => c.city);
    return FALLBACK_ZONE1_CITIES;
  }, [cities]);

  const [name, setName] = useState(existingProfile?.name ?? '');
  const [city, setCity] = useState(existingProfile?.city ?? 'Meerut');
  const [zoneId, setZoneId] = useState(existingProfile?.zoneId ?? 'FRM_MRT_DAURALA_01');
  const [currentCrop, setCurrentCrop] = useState<string>(
    resolveSelectableCropId(existingProfile?.currentCrop)
  );
  const [priority, setPriority] = useState<BackendPriority>(
    existingProfile?.priority ?? 'save_water'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setErrorMsg(null);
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
      setCurrentCrop(resolveSelectableCropId(preferred.current_rotation));
    }
  };

  const handleZoneSelect = (nextZoneId: string) => {
    setZoneId(nextZoneId);
    const found = zones.find((z) => z.zone_id === nextZoneId);
    if (found) {
      setCurrentCrop(resolveSelectableCropId(found.current_rotation));
    }
  };

  const handleFillSample = () => {
    setErrorMsg(null);
    setName(hi ? 'रमेश कुमार' : 'Ramesh Kumar');
    setCity('Meerut');
    const daurala = zones.find((z) => z.zone_id === 'FRM_MRT_DAURALA_01') ?? zones[0];
    if (daurala) {
      setZoneId(daurala.zone_id);
      setCurrentCrop('wheat');
    } else {
      setZoneId('FRM_MRT_DAURALA_01');
      setCurrentCrop('wheat');
    }
    setPriority('save_water');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg(copy.login.validationName);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSaveProfile({
        name: trimmed,
        phone: '',
        city,
        zoneId,
        areaName: selectedZoneObj?.area ?? 'Daurala Sugar Basin Central',
        farmSize: '',
        irrigationType: '',
        currentCrop,
        priority,
        language: lang,
        savedAt: new Date().toISOString(),
      });
    } catch {
      setErrorMsg(
        hi
          ? 'खाता नहीं खुला। इंटरनेट जाँचें और फिर कोशिश करें।'
          : 'Could not open your farm. Check your connection and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F4EC] text-[#182B1A] flex items-center justify-center p-4 sm:p-6">
      <main className="w-full max-w-[960px] rounded-[28px] border border-[#CFD9C4] bg-white shadow-[0_24px_70px_rgba(24,48,25,0.12)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 bg-[#EDF4E6] border-b lg:border-b-0 lg:border-r border-[#D6E2CA] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between gap-2">
            <BrandLogo size="sm" showWordmark />
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2B6229] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {copy.nav.home}
              </button>
            )}
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl overflow-hidden border border-[#C6D8B8] bg-white shadow-xs">
              <img
                src="/images/bento-sunrise-rows.jpg"
                alt={hi ? 'सुबह की धूप में हरे खेत' : 'Sunlit green crop rows'}
                className="w-full h-40 object-cover"
              />
              <div className="p-3.5 bg-white">
                <div className="text-xs font-extrabold text-[#2B6229] uppercase tracking-wide">
                  {hi ? 'किसान सलाह पोर्टल' : 'Farmer Advisory Portal'}
                </div>
                <p className="text-sm font-bold text-[#182B1A] mt-0.5">
                  {hi
                    ? 'अपना खेत चुनें और आज की फसल व अगली बुवाई की सलाह पाएं'
                    : 'Set up your field for personalized crop & rotation advice'}
                </p>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-[13px] text-[#2B432B]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#2B6229] shrink-0 mt-0.5" />
                <span>
                  {hi
                    ? '11 ज़िलों और 245 कृषि क्षेत्रों का लाइव नासा व मौसम डेटा'
                    : 'Live NASA & local weather across all 11 districts and 245 farm areas'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#2B6229] shrink-0 mt-0.5" />
                <span>
                  {hi
                    ? 'आपकी चुनी हुई फसल की जांच और अगली फसल का सीधा सुझाव'
                    : 'Checks your current crop condition and recommends next-season successors'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#2B6229] shrink-0 mt-0.5" />
                <span>
                  {hi
                    ? 'हिंदी और अंग्रेज़ी दोनों में बोलकर सुनने की सुविधा व चैटबॉट'
                    : 'Full English & Hindi support with Kisan Sahayak Q&A assistant'}
                </span>
              </li>
            </ul>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-[#475F47]">
            <span
              className={`w-2 h-2 rounded-full ${
                backendOnline ? 'bg-[#2B6229]' : 'bg-amber-500'
              }`}
            />
            <span>
              {backendOnline
                ? hi
                  ? 'सरकारी व उपग्रह डेटा सर्वर जुड़ा हुआ है'
                  : 'Zone 1 NASA & Soil Server Connected'
                : hi
                  ? 'ऑफ़लाइन मोड'
                  : 'Connecting to Server…'}
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between bg-white">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E5EAE0]">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#162C18]">
                {hi ? 'अपना खेत शुरू करें' : 'Open Your Farm'}
              </h1>
              <p className="text-xs sm:text-sm text-[#4F6350] mt-0.5">
                {hi
                  ? 'बस नाम, स्थान और अपनी फसल चुनें — आप इन्हें कभी भी बदल सकते हैं।'
                  : 'Enter your name, location, and crop. You can switch these anytime.'}
              </p>
            </div>
            <LanguageMenu lang={lang} onChangeLang={onChangeLang} variant="light" />
          </div>

          <form onSubmit={handleSubmit} className="my-5 space-y-4">
            <label className="block space-y-1.5">
              <span className="block text-xs font-bold text-[#2E462F]">
                {copy.login.nameLabel}
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder={hi ? 'जैसे: रमेश कुमार' : 'e.g., Ramesh Kumar'}
                className="w-full h-11 px-4 rounded-xl border border-[#C6D2BC] bg-[#FAF9F5] text-sm font-medium text-[#182B1A] placeholder:text-[#7F8E7E] focus:outline-none focus:border-[#2B6229]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1 text-xs font-bold text-[#2E462F]">
                  <MapPin className="w-3.5 h-3.5 text-[#2B6229]" />
                  {hi ? 'अपना ज़िला चुनें' : 'Select District'}
                </span>
                <select
                  value={city}
                  onChange={(e) => handleCitySelect(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[#C6D2BC] bg-[#FAF9F5] text-sm font-semibold text-[#182B1A] focus:outline-none focus:border-[#2B6229]"
                >
                  {cityList.map((c) => (
                    <option key={c} value={c}>
                      {localizeCity(c, lang)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="block text-xs font-bold text-[#2E462F]">
                  {hi ? 'गाँव / कृषि क्षेत्र चुनें' : 'Select Village / Area'}
                </span>
                <select
                  value={zoneId}
                  onChange={(e) => handleZoneSelect(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[#C6D2BC] bg-[#FAF9F5] text-sm font-semibold text-[#182B1A] focus:outline-none focus:border-[#2B6229]"
                >
                  {areasInCity.length > 0 ? (
                    areasInCity.map((z) => (
                      <option key={z.zone_id} value={z.zone_id}>
                        {localizeAreaName(z.area, lang)}
                      </option>
                    ))
                  ) : (
                    <option value="FRM_MRT_DAURALA_01">
                      {localizeAreaName('Daurala Sugar Basin Central', lang)}
                    </option>
                  )}
                </select>
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="flex items-center gap-1 text-xs font-bold text-[#2E462F]">
                <Sprout className="w-3.5 h-3.5 text-[#2B6229]" />
                {hi ? 'अभी कौन सी फसल लगी है (या जांचनी है)?' : 'Which crop are you growing (or checking)?'}
              </span>
              <select
                value={currentCrop}
                onChange={(e) => setCurrentCrop(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#C6D2BC] bg-[#FAF9F5] text-sm font-semibold text-[#182B1A] focus:outline-none focus:border-[#2B6229]"
              >
                {SELECTABLE_CROPS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {hi ? `${c.hi} — ${c.seasonHi}` : `${c.en} — ${c.seasonEn}`}
                  </option>
                ))}
              </select>
            </label>

            <fieldset className="space-y-2">
              <legend className="text-xs font-bold text-[#2E462F]">
                {hi ? 'आपकी मुख्य प्राथमिकता क्या है?' : 'What is your top priority?'}
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PRIORITY_KEYS.map((key) => {
                  const active = priority === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPriority(key)}
                      className={`rounded-2xl border-2 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#2B6229] bg-[#EDF4E6] text-[#152E16]'
                          : 'border-[#E0E6D9] bg-[#FAF9F5] text-[#2F4430] hover:border-[#B3C4A5]'
                      }`}
                    >
                      <span className="block text-sm font-extrabold">
                        {copy.login.priorities[key].title}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#546754] leading-snug">
                        {copy.login.priorities[key].desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {errorMsg && (
              <div className="rounded-xl bg-[#FDF0EE] border border-[#E49D96] px-4 py-2.5 text-xs font-semibold text-[#8C251C]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[52px] rounded-2xl bg-[#2B6229] hover:bg-[#204C1E] disabled:opacity-70 text-white text-base font-extrabold inline-flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
            >
              <span>
                {saving
                  ? hi
                    ? 'खेत खोल रहे हैं…'
                    : 'Opening your farm…'
                  : existingProfile
                    ? copy.login.updateBtn
                    : hi
                      ? 'मेरा खेत और डैशबोर्ड खोलें'
                      : 'Open My Farm Dashboard'}
              </span>
              <ArrowRight className="w-5 h-5" />
            </button>

            <div className="flex items-center justify-center gap-4 pt-1 text-xs">
              <button
                type="button"
                onClick={handleFillSample}
                className="font-bold text-[#2B6229] hover:underline cursor-pointer"
              >
                {copy.login.demoFillBtn}
              </button>
              {existingProfile && (
                <>
                  <span className="text-[#C8D0C2]">·</span>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="font-bold text-[#A53429] hover:underline cursor-pointer"
                  >
                    {copy.login.signOutBtn}
                  </button>
                </>
              )}
            </div>
          </form>

          <div className="text-right text-[11px] text-[#667966]">
            {hi
              ? 'FieldShift · ज़ोन 1 पश्चिमी उत्तर प्रदेश'
              : 'FieldShift · Zone 1 Western Uttar Pradesh'}
          </div>
        </div>
      </main>
    </div>
  );
};
