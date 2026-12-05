import { useEffect, useState } from 'react';
import { Hero } from './components/Hero';
import { ShowcaseBento } from './components/ShowcaseBento';
import { ImpactNumbers } from './components/ImpactNumbers';
import { RotationExplorer } from './components/RotationExplorer';
import { ChallengeModal } from './components/ChallengeModal';
import { Footer } from './components/Footer';
import {
  CitySummary,
  HealthResponse,
  ZoneSummary,
  fieldshiftApi,
} from './api/fieldshiftApi';

export function App() {
  const [modalOpen, setModalOpen] = useState(false);
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [cities, setCities] = useState<CitySummary[]>([]);
  const [zones, setZones] = useState<ZoneSummary[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('FRM_MRT_DAURALA_01');
  const [backendOnline, setBackendOnline] = useState<boolean>(false);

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

        const defaultZone =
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

  const handleOpenBriefModal = () => {
    setActiveDatasetId(null);
    setModalOpen(true);
  };

  const handleSelectDataset = (id: string) => {
    setActiveDatasetId(id);
    setModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-950">
      <main className="flex-1">
        <Hero
          health={health}
          zones={zones}
          backendOnline={backendOnline}
          onOpenBriefModal={handleOpenBriefModal}
          onSelectZone={setSelectedZoneId}
          onSelectDataset={handleSelectDataset}
        />
        <ShowcaseBento />
        <ImpactNumbers health={health} />
        <RotationExplorer
          cities={cities}
          zones={zones}
          selectedZoneId={selectedZoneId}
          onSelectZone={setSelectedZoneId}
          backendOnline={backendOnline}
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
