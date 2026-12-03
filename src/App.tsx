import { useState } from 'react';
import { Hero } from './components/Hero';
import { ShowcaseBento } from './components/ShowcaseBento';
import { ImpactNumbers } from './components/ImpactNumbers';
import { RotationExplorer } from './components/RotationExplorer';
import { ChallengeModal } from './components/ChallengeModal';
import { Footer } from './components/Footer';
import { PriorityKey } from './data/nasaChallengeData';

export function App() {
  const [modalOpen, setModalOpen] = useState(false);
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('iowa');
  const [selectedPriority, setSelectedPriority] = useState<PriorityKey>('water');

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
          onOpenBriefModal={handleOpenBriefModal}
          onSelectScenario={setSelectedScenarioId}
          onSelectDataset={handleSelectDataset}
        />
        <ShowcaseBento />
        <ImpactNumbers />
        <RotationExplorer
          selectedScenarioId={selectedScenarioId}
          onSelectScenario={setSelectedScenarioId}
          selectedPriority={selectedPriority}
          onSelectPriority={setSelectedPriority}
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
