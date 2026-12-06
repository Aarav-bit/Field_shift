import { useEffect, useState } from 'react';
import { Hero } from './components/Hero';
import { ShowcaseBento } from './components/ShowcaseBento';
import { ImpactNumbers } from './components/ImpactNumbers';
import { RotationExplorer } from './components/RotationExplorer';
import { ChallengeModal } from './components/ChallengeModal';
import { Footer } from './components/Footer';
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
    if (stored && ['en', 'hi', 'pa', 'mr'].includes(stored)) return stored;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function App() {
  // First page on opening the website is ALWAYS the Farmer Login page until an authenticated session exists
  const [pageView, setPageView] = useState<'login' | 'home'>('login');
  const [lang, setLang] = useState<FarmerLang>(() => readStoredLang());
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
      } else if (farmerProfile) {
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
          if (window.location.hash !== '#login') {
            setPageView('home');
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

  const goToMainSiteHero = () => {
    window.history.replaceState(null, '', '#hero');
    setPageView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // After login, land on the Main Website starting at the Hero Page -> Main Contents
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
    goToMainSiteHero();
  };

  const handleSignOut = () => {
    setFarmerProfile(null);
    setPreferredPriority('auto');
    purgeLegacyClientPii();
    void fieldshiftApi.logoutSession().catch(() => undefined);
    openLoginPage();
  };

  const handleOpenBriefModal = () => {
    setActiveDatasetId(null);
    setModalOpen(true);
  };

  const handleSelectDataset = (id: string) => {
    setActiveDatasetId(id);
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
        onBackHome={farmerProfile ? goToMainSiteHero : undefined}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-950">
      <main className="flex-1">
        <Hero
          health={health}
          zones={zones}
          backendOnline={backendOnline}
          lang={lang}
          onChangeLang={handleChangeLang}
          farmerProfile={farmerProfile}
          onOpenLogin={openLoginPage}
          onOpenBriefModal={handleOpenBriefModal}
          onSelectZone={setSelectedZoneId}
          onSelectDataset={handleSelectDataset}
        />
        <ShowcaseBento lang={lang} />
        <ImpactNumbers health={health} lang={lang} />
        <RotationExplorer
          cities={cities}
          zones={zones}
          selectedZoneId={selectedZoneId}
          onSelectZone={setSelectedZoneId}
          backendOnline={backendOnline}
          lang={lang}
          farmerProfile={farmerProfile}
          preferredPriority={preferredPriority}
          onOpenLogin={openLoginPage}
          onSignOut={handleSignOut}
        />
      </main>

      <Footer />

      <ChallengeModal
        isOpen={modalOpen}
        activeDatasetId={activeDatasetId}
        onClose={() => setModalOpen(false)}
        onSelectDataset={setActiveDatasetId}
      />
    </div>
  );
}

export default App;
