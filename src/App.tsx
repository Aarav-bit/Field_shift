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

const PROFILE_STORAGE_KEY = 'fieldshift_farmer_profile';
const LANG_STORAGE_KEY = 'fieldshift_lang';
const SESSION_STORAGE_KEY = 'fieldshift_session_active';

function isSessionActive(): boolean {
  try {
    return sessionStorage.getItem(SESSION_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function readStoredProfile(): FarmerProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FarmerProfile;
    if (!parsed || typeof parsed.name !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function readStoredLang(profile: FarmerProfile | null): FarmerLang {
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY) as FarmerLang | null;
    if (stored && ['en', 'hi', 'pa', 'mr'].includes(stored)) return stored;
  } catch {
    // Ignore storage errors
  }
  return profile?.language && ['en', 'hi', 'pa', 'mr'].includes(profile.language)
    ? profile.language
    : 'en';
}

export function App() {
  const initialProfile = readStoredProfile();
  // First page on opening the website is ALWAYS the Farmer Login page until user logs in
  const [pageView, setPageView] = useState<'login' | 'home'>(() => {
    if (!initialProfile || !isSessionActive()) return 'login';
    return window.location.hash === '#login' ? 'login' : 'home';
  });
  const [lang, setLang] = useState<FarmerLang>(() => readStoredLang(initialProfile));
  const [farmerProfile, setFarmerProfile] = useState<FarmerProfile | null>(initialProfile);

  const [modalOpen, setModalOpen] = useState(false);
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [cities, setCities] = useState<CitySummary[]>([]);
  const [zones, setZones] = useState<ZoneSummary[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string>(
    initialProfile?.zoneId ?? 'FRM_MRT_DAURALA_01'
  );
  const [preferredPriority, setPreferredPriority] = useState<BackendPriority | 'auto'>(
    initialProfile?.priority ?? 'auto'
  );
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

    async function bootstrapBackend() {
      try {
        const [h, c, z] = await Promise.all([
          fieldshiftApi.getHealth(),
          fieldshiftApi.getCities(),
          fieldshiftApi.getZones(),
        ]);
        if (!active) return;
        setHealth(h);
        setCities(c.cities);
        setZones(z.zones);
        setBackendOnline(true);

        const preferredZoneId = initialProfile?.zoneId;
        const matched = preferredZoneId
          ? z.zones.find((item) => item.zone_id === preferredZoneId)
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
  const handleSaveProfile = (profile: FarmerProfile) => {
    setFarmerProfile(profile);
    handleChangeLang(profile.language);
    setSelectedZoneId(profile.zoneId);
    setPreferredPriority(profile.priority);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      sessionStorage.setItem(SESSION_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    goToMainSiteHero();
  };

  const handleSignOut = () => {
    setFarmerProfile(null);
    setPreferredPriority('auto');
    try {
      localStorage.removeItem(PROFILE_STORAGE_KEY);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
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
