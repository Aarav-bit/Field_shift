import React from 'react';
import { X, Satellite, ExternalLink, Sprout, CheckCircle2 } from 'lucide-react';
import { NASA_DATASETS } from '../data/nasaChallengeData';

interface ChallengeModalProps {
  isOpen: boolean;
  activeDatasetId: string | null;
  onClose: () => void;
  onSelectDataset: (id: string | null) => void;
}

export const ChallengeModal: React.FC<ChallengeModalProps> = ({
  isOpen,
  activeDatasetId,
  onClose,
  onSelectDataset,
}) => {
  if (!isOpen) return null;

  const activeDataset = NASA_DATASETS.find((d) => d.id === activeDatasetId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-neutral-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dark Emerald Header */}
        <div className="bg-[#122217] text-white p-6 sm:p-7 flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8CE667] mb-2">
              <Satellite className="w-3.5 h-3.5" />
              2026 NASA International Space Apps Challenge
            </div>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
              {activeDataset
                ? `${activeDataset.name} — ${activeDataset.mission}`
                : 'Field Shift: Adapting Farms with NASA Data'}
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-7 space-y-5">
          {activeDataset ? (
            <>
              <div className="flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-[#469128] text-xs font-semibold border border-emerald-200">
                  Resolution: {activeDataset.resolution}
                </span>
                <span className="px-3 py-1 rounded-full bg-neutral-100 text-neutral-700 text-xs font-semibold">
                  Signal: {activeDataset.metric}
                </span>
              </div>

              <p className="text-sm text-neutral-700 leading-relaxed">
                {activeDataset.description}
              </p>

              <div className="pt-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
                  Explore Other NASA Datasets
                </div>
                <div className="flex flex-wrap gap-2">
                  {NASA_DATASETS.map((ds) => (
                    <button
                      key={ds.id}
                      onClick={() => onSelectDataset(ds.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                        ds.id === activeDataset.id
                          ? 'bg-[#122217] text-white'
                          : 'bg-neutral-100 text-neutral-700 hover:bg-emerald-50'
                      }`}
                    >
                      {ds.shortLabel}
                    </button>
                  ))}
                  <button
                    onClick={() => onSelectDataset(null)}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-[#469128] hover:bg-emerald-100 cursor-pointer"
                  >
                    Full Challenge Brief
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-neutral-700 leading-relaxed">
                Farmers face shifting temperatures, unpredictable rainfall,
                declining soil health, and water scarcity. <strong>FieldShift</strong>{' '}
                translates open-access NASA Earth observations into clear,
                localized crop-rotation strategies tailored to soil constraints
                and grower priorities.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  'Fuses SMAP soil moisture with NASA POWER agroclimatology',
                  'Tracks 30m Landsat parcel history to break pest & fatigue cycles',
                  'Monitors MODIS NDVI & ECOSTRESS heat stress anomalies',
                  'Balances water savings, nitrogen fixation, and farm income',
                ].map((point) => (
                  <div
                    key={point}
                    className="flex items-start gap-2.5 p-3 rounded-2xl bg-[#F6F9F6] border border-emerald-100"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#53A532] mt-0.5 shrink-0" />
                    <span className="text-xs text-neutral-700 leading-snug">
                      {point}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => {
                onClose();
                const el = document.getElementById('simulator');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#53A532] hover:bg-[#469128] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Sprout className="w-3.5 h-3.5" />
              Open Rotation Explorer
            </button>

            <a
              href="https://www.spaceappschallenge.org/2026/challenges/adapting-farms-with-nasa-data/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-950"
            >
              spaceappschallenge.org
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
