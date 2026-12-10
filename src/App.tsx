import { useEffect, useState } from 'react';
import { Hero } from './components/Hero';
import { ChallengeModal } from './components/ChallengeModal';
import { Footer } from './components/Footer';
import { RotationExplorer } from './components/RotationExplorer';
import { FarmerLoginPage } from './components/FarmerLoginPage';
import {
  BackendPriority,
  CitySummary,
  HealthResponse,
  ZoneSummary,
  fieldshiftApi,
} from './api/fieldshiftApi';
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
    if (stored && ['en', 'hi', 'bn'].includes(stored)) return stored;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function App() {
  // Landing page is the main website; logging in redirects directly to the Dashboard
  const [pageView, setPageView] = useState<'home' | 'login' | 'dashboard'>(() => {
    if (window.location.hash === '#login') return 'login';
    return 'home';
  });
  const [lang, setLang] = useState<FarmerLang>('en');
  const [farmerProfile, setFarmerProfile] = useState<FarmerProfile | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [cities, setCities] = useState<CitySummary[]>([]);
  const [zones, setZones] = useState<ZoneSummary[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('FRM_MRT_DAURALA_01');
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
        const [h, c, z, session] = await Promise.all([
          fieldshiftApi.getHealth(),
          fieldshiftApi.getCities(),
          fieldshiftApi.getZones(),
          fieldshiftApi.getAuthSession().catch(() => null),
        ]);
        if (!active) return;
        setHealth(h);
        setCities(c.cities);
        setZones(z.zones);
        setBackendOnline(true);

        const sessionZoneId = session?.authenticated && session.zone_id ? session.zone_id : null;
        if (session?.authenticated && session.display_name && sessionZoneId) {
          const zObj = z.zones.find((item) => item.zone_id === sessionZoneId);
          const restoredLang = readStoredLang();
          setLang(restoredLang);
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
            language: restoredLang,
            savedAt: new Date().toISOString(),
          });
          setPreferredPriority(session.priority ?? 'save_water');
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
    if (!farmerProfile) {
      setLang('en');
    }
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

  // After login, redirect straight to the Farmer Dashboard
  const handleSaveProfile = async (profile: FarmerProfile) => {
    const nonPiiProfile: FarmerProfile = { ...profile, phone: '' };
    setFarmerProfile(nonPiiProfile);
    handleChangeLang(profile.language);
    setSelectedZoneId(profile.zoneId);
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

  const handleSignOut = () => {
    setFarmerProfile(null);
    setPreferredPriority('auto');
    setLang('en');
    try {
      localStorage.removeItem(LANG_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    purgeLegacyClientPii();
    void fieldshiftApi.logoutSession().catch(() => undefined);
    goToHome();
  };

  const handleOpenBriefModal = () => {
    setActiveDatasetId(null);
    setModalOpen(true);
  };

  if (pageView === 'login') {
    return (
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
    );
  }

  if (pageView === 'dashboard') {
    return (
      <div className="min-h-screen flex flex-col bg-[#F6F9F6] text-neutral-950">
        <main className="flex-1">
          <RotationExplorer
            cities={cities}
            zones={zones}
            selectedZoneId={selectedZoneId}
            onSelectZone={setSelectedZoneId}
            backendOnline={backendOnline}
            lang={lang}
            onChangeLang={handleChangeLang}
            farmerProfile={farmerProfile}
            preferredPriority={preferredPriority}
            onOpenLogin={openLoginPage}
            onOpenHome={goToHome}
            onSignOut={handleSignOut}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#101A10] text-white">
      <main className="flex-1">
        <Hero
          health={health}
          zones={zones}
          backendOnline={backendOnline}
          lang={lang}
          onChangeLang={handleChangeLang}
          farmerProfile={farmerProfile}
          onOpenLogin={openLoginPage}
          onOpenDashboard={openDashboardOrLogin}
          onOpenBriefModal={handleOpenBriefModal}
          onSelectZone={(zoneId) => {
            setSelectedZoneId(zoneId);
            openDashboardOrLogin();
          }}
        />
      </main>

      <Footer onOpenDashboard={openDashboardOrLogin} />

      <ChallengeModal
        isOpen={modalOpen}
        activeDatasetId={activeDatasetId}
        onClose={() => setModalOpen(false)}
        onSelectDataset={setActiveDatasetId}
        onOpenDashboard={openDashboardOrLogin}
      />
    </div>
  );
}

export default App;
