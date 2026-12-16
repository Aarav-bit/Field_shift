import { useEffect, useState } from 'react';
import { Hero } from './components/Hero';
import { FarmerDashboard } from './components/FarmerDashboard';
import { FarmerLoginPage } from './components/FarmerLoginPage';
import { LeftSidebarNav } from './components/LeftSidebarNav';
import { FarmerChatbot } from './components/FarmerChatbot';
import {
  BackendPriority,
  CitySummary,
  ZoneSummary,
  fieldshiftApi,
} from './api/fieldshiftApi';
import { resolveSelectableCropId } from './data/cropOptions';
import { FarmerLang, FarmerProfile } from './i18n/farmerTranslations';

const LANG_STORAGE_KEY = 'fieldshift_lang';
const LEGACY_PROFILE_KEY = 'fieldshift_farmer_profile';
const LEGACY_SESSION_KEY = 'fieldshift_session_active';

function purgeLegacyClientPii(): void {
  try {
    localStorage.removeItem(LEGACY_PROFILE_KEY);
    sessionStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

function readStoredLang(): FarmerLang {
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY) as FarmerLang | null;
    if (stored && ['en', 'hi', 'pa', 'mr'].includes(stored)) return stored;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function App() {
  const [pageView, setPageView] = useState<'home' | 'login' | 'dashboard'>(() => {
    if (window.location.hash === '#login') return 'login';
    return 'home';
  });
  const [lang, setLang] = useState<FarmerLang>(() => readStoredLang());
  const [farmerProfile, setFarmerProfile] = useState<FarmerProfile | null>(null);

  const [cities, setCities] = useState<CitySummary[]>([]);
  const [zones, setZones] = useState<ZoneSummary[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('FRM_MRT_DAURALA_01');
  const [selectedCropId, setSelectedCropId] = useState<string>('wheat');
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [preferredPriority, setPreferredPriority] = useState<BackendPriority | 'auto'>('auto');
  const [backendOnline, setBackendOnline] = useState<boolean>(false);

  const handleChangeLang = (nextLang: FarmerLang) => {
    setLang(nextLang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'hi'
        ? 'FieldShift — किसानों के लिए उपग्रह और मौसम सलाह'
        : 'FieldShift — Adapting Farms with NASA Space Data';
  }, [lang]);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#login') {
        setPageView('login');
      } else if (window.location.hash === '#dashboard') {
        setPageView(farmerProfile ? 'dashboard' : 'login');
      } else {
        setPageView('home');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [farmerProfile]);

  useEffect(() => {
    let active = true;
    purgeLegacyClientPii();

    async function bootstrapBackend() {
      try {
        const [, c, z, session] = await Promise.all([
          fieldshiftApi.getHealth(),
          fieldshiftApi.getCities(),
          fieldshiftApi.getZones(),
          fieldshiftApi.getAuthSession().catch(() => null),
        ]);
        if (!active) return;
        setCities(c.cities);
        setZones(z.zones);
        setBackendOnline(true);

        const sessionZoneId = session?.authenticated && session.zone_id ? session.zone_id : null;
        if (session?.authenticated && session.display_name && sessionZoneId) {
          const zObj = z.zones.find((item) => item.zone_id === sessionZoneId);
          setFarmerProfile({
            name: session.display_name,
            phone: '',
            city: zObj?.city ?? 'Meerut',
            zoneId: sessionZoneId,
            areaName: zObj?.area ?? 'Daurala Sugar Basin Central',
            farmSize: '',
            irrigationType: '',
            currentCrop: zObj?.current_rotation ?? 'Sugarcane / Wheat',
            priority: session.priority ?? 'save_water',
            language: readStoredLang(),
            savedAt: new Date().toISOString(),
          });
          setPreferredPriority(session.priority ?? 'save_water');
          setSelectedCropId(resolveSelectableCropId(zObj?.current_rotation));
          if (window.location.hash === '#dashboard') {
            setPageView('dashboard');
          }
        }

        const matched = sessionZoneId
          ? z.zones.find((item) => item.zone_id === sessionZoneId)
          : null;
        const defaultZone =
          matched ??
          z.zones.find((item) => item.zone_id === 'FRM_MRT_DAURALA_01') ??
          z.zones.find((item) => item.has_persisted_run) ??
          z.zones[0];
        if (defaultZone) {
          setSelectedZoneId(defaultZone.zone_id);
        }
      } catch {
        if (!active) return;
        setBackendOnline(false);
      }
    }

    void bootstrapBackend();
    return () => {
      active = false;
    };
  }, []);

  const openLoginPage = () => {
    window.history.replaceState(null, '', '#login');
    setPageView('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToHome = () => {
    window.history.replaceState(null, '', '#hero');
    setPageView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToDashboard = () => {
    window.history.replaceState(null, '', '#dashboard');
    setPageView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openDashboardOrLogin = () => {
    if (farmerProfile) {
      goToDashboard();
    } else {
      openLoginPage();
    }
  };

  const handleSaveProfile = async (profile: FarmerProfile) => {
    const nonPiiProfile: FarmerProfile = { ...profile, phone: '' };
    setFarmerProfile(nonPiiProfile);
    handleChangeLang(profile.language);
    setSelectedZoneId(profile.zoneId);
    setSelectedCropId(resolveSelectableCropId(profile.currentCrop));
    setPreferredPriority(profile.priority);
    purgeLegacyClientPii();
    if (backendOnline) {
      try {
        await fieldshiftApi.createFarmerSession({
          name: profile.name,
          zoneId: profile.zoneId,
          priority: profile.priority,
        });
      } catch {
        // Keep UI usable while surfaced backend errors handle protected calls
      }
    }
    goToDashboard();
  };

  const handleSelectZone = async (zoneId: string) => {
    const nextZone = zones.find((item) => item.zone_id === zoneId);
    if (!nextZone) return;
    if (backendOnline && farmerProfile) {
      try {
        await fieldshiftApi.createFarmerSession({
          name: farmerProfile.name,
          zoneId,
          priority: preferredPriority === 'auto' ? null : preferredPriority,
        });
      } catch {
        // Keep UI responsive
      }
    }
    setSelectedZoneId(zoneId);
    if (farmerProfile) {
      setFarmerProfile({
        ...farmerProfile,
        city: nextZone.city,
        zoneId,
        areaName: nextZone.area,
        currentCrop: nextZone.current_rotation,
      });
    }
  };

  const handleSignOut = () => {
    setFarmerProfile(null);
    setPreferredPriority('auto');
    purgeLegacyClientPii();
    void fieldshiftApi.logoutSession().catch(() => undefined);
    goToHome();
  };

  const activeZoneObj = zones.find((z) => z.zone_id === selectedZoneId);
  const activeArea = activeZoneObj?.area ?? farmerProfile?.areaName ?? 'Daurala Sugar Basin Central';
  const activeCity = activeZoneObj?.city ?? farmerProfile?.city ?? 'Meerut';

  return (
    <>
      {pageView === 'login' && (
        <FarmerLoginPage
          lang={lang}
          onChangeLang={handleChangeLang}
          cities={cities}
          zones={zones}
          existingProfile={farmerProfile}
          backendOnline={backendOnline}
          onSaveProfile={handleSaveProfile}
          onSignOut={handleSignOut}
          onBackHome={goToHome}
        />
      )}

      {pageView === 'dashboard' && (
        <FarmerDashboard
          cities={cities}
          zones={zones}
          selectedZoneId={selectedZoneId}
          onSelectZone={(zid) => void handleSelectZone(zid)}
          backendOnline={backendOnline}
          lang={lang}
          onChangeLang={handleChangeLang}
          farmerProfile={farmerProfile}
          preferredPriority={preferredPriority}
          selectedCropId={selectedCropId}
          onChangeCropId={setSelectedCropId}
          selectedMonth={selectedMonth}
          onChangeMonth={setSelectedMonth}
          onOpenLogin={openLoginPage}
          onOpenHome={goToHome}
        />
      )}

      {pageView === 'home' && (
        <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#1D2818] text-white lg:pl-[60px]">
          <LeftSidebarNav
            fixedOnDesktop
            currentView="home"
            lang={lang}
            backendOnline={backendOnline}
            farmerProfile={farmerProfile}
            onNavigateHome={goToHome}
            onNavigateDashboard={openDashboardOrLogin}
            onChangeLang={handleChangeLang}
            onOpenProfile={openLoginPage}
          />
          <main className="flex-1 min-h-0 flex flex-col">
            <Hero
              lang={lang}
              farmerProfile={farmerProfile}
              onOpenLogin={openLoginPage}
              onOpenDashboard={openDashboardOrLogin}
            />
          </main>
        </div>
      )}

      <FarmerChatbot
        zoneId={selectedZoneId}
        areaName={activeArea}
        city={activeCity}
        cropId={selectedCropId}
        month={selectedMonth}
        priority={preferredPriority}
        lang={lang}
        backendOnline={backendOnline}
      />
    </>
  );
}

export default App;
