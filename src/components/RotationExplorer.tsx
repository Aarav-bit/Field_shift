import React from 'react';
import {
  Droplets,
  ThermometerSun,
  Activity,
  CloudRain,
  Sprout,
  ArrowRight,
  MapPin,
  Layers,
} from 'lucide-react';
import {
  PRIORITIES,
  PriorityKey,
  REGIONAL_SCENARIOS,
} from '../data/nasaChallengeData';

interface RotationExplorerProps {
  selectedScenarioId: string;
  onSelectScenario: (id: string) => void;
  selectedPriority: PriorityKey;
  onSelectPriority: (key: PriorityKey) => void;
}

export const RotationExplorer: React.FC<RotationExplorerProps> = ({
  selectedScenarioId,
  onSelectScenario,
  selectedPriority,
  onSelectPriority,
}) => {
  const scenario =
    REGIONAL_SCENARIOS.find((s) => s.id === selectedScenarioId) ??
    REGIONAL_SCENARIOS[0];
  const plan = scenario.rotations[selectedPriority];

  return (
    <section
      id="simulator"
      className="bg-[#F6F9F6] py-20 sm:py-24 px-5 sm:px-8 border-t border-neutral-200/70"
    >
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-emerald-200 text-[11px] font-semibold uppercase tracking-wider text-[#469128] mb-3">
              <Sprout className="w-3.5 h-3.5" />
              Interactive Decision Support Prototype
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-neutral-950">
              FieldShift{' '}
              <span className="text-neutral-400">Crop-Rotation Explorer</span>
            </h2>
            <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
              Select a regional agro-ecosystem and farmer priority to inspect how
              NASA Earth observation streams adapt multi-season crop rotations.
            </p>
          </div>

          {/* Region Selector Pills */}
          <div className="flex flex-wrap gap-2">
            {REGIONAL_SCENARIOS.map((item) => {
              const active = item.id === scenario.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectScenario(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#132518] text-white shadow-sm'
                      : 'bg-white text-neutral-700 border border-neutral-200 hover:border-emerald-300'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 text-[#53A532]" />
                  {item.region}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Workspace Card */}
        <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-[0_20px_60px_rgba(16,32,20,0.06)] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Column: Field Context & NASA Telemetry */}
            <div className="lg:col-span-5 bg-[#122217] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between text-xs text-emerald-300/90 font-medium mb-2">
                  <span>{scenario.climateZone}</span>
                  <span>{scenario.country}</span>
                </div>
                <h3 className="text-2xl font-bold tracking-tight">
                  {scenario.region}
                </h3>
                <div className="mt-3 space-y-1 text-xs text-white/75">
                  <div>
                    <span className="text-white/50">Soil Profile:</span>{' '}
                    {scenario.soilType}
                  </div>
                  <div>
                    <span className="text-white/50">Baseline Practice:</span>{' '}
                    {scenario.baselineCrop}
                  </div>
                </div>

                {/* Satellite Telemetry Grid */}
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                  <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#53A532]/25 text-[#8CE667] flex items-center justify-center shrink-0">
                      <Droplets className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-white/55 font-semibold">
                        SMAP Root-Zone Moisture
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-white">
                        {scenario.telemetry.smapMoisture}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                      <ThermometerSun className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-white/55 font-semibold">
                        NASA POWER Temp Anomaly
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-white">
                        {scenario.telemetry.powerTempAnomaly}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                      <Activity className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-white/55 font-semibold">
                        MODIS NDVI Canopy Index
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-white">
                        {scenario.telemetry.modisNdvi}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
                      <CloudRain className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-white/55 font-semibold">
                        GPM Precipitation Outlook
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-white">
                        {scenario.telemetry.gpmRainOutlook}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-white/50 border-t border-white/10 pt-4">
                Illustrative challenge scenario calibrated with NASA POWER,
                SMAP, MODIS, GPM, and Landsat indicators.
              </div>
            </div>

            {/* Right Column: Farmer Priority Selector & Recommended Rotation */}
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                    1. Select Farmer Priority
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-500">
                    <Layers className="w-3.5 h-3.5 text-[#53A532]" />
                    Landsat 30m History + Local Soil Model
                  </span>
                </div>

                {/* Priority Toggle Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-8">
                  {PRIORITIES.map((p) => {
                    const active = selectedPriority === p.key;
                    return (
                      <button
                        key={p.key}
                        onClick={() => onSelectPriority(p.key)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#53A532] border-[#53A532] text-white shadow-md shadow-emerald-900/10'
                            : 'bg-neutral-50 border-neutral-200/80 text-neutral-800 hover:bg-emerald-50/60 hover:border-emerald-200'
                        }`}
                      >
                        <div
                          className={`text-[10px] font-semibold uppercase tracking-wider ${
                            active ? 'text-white/80' : 'text-[#53A532]'
                          }`}
                        >
                          {p.badge}
                        </div>
                        <div className="mt-1 text-xs font-bold leading-snug">
                          {p.label}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Recommended 3-Season Sequence */}
                <div className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-3">
                  2. Recommended Adaptive Crop Sequence
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {plan.sequence.map((step, index) => (
                    <div
                      key={step.season}
                      className="rounded-2xl border border-neutral-200/80 bg-[#FAFDF9] p-4 flex flex-col justify-between relative"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#53A532]">
                            Phase 0{index + 1}
                          </span>
                          {index < 2 && (
                            <ArrowRight className="hidden sm:block w-3.5 h-3.5 text-neutral-300" />
                          )}
                        </div>
                        <div className="text-[11px] font-medium text-neutral-500">
                          {step.season}
                        </div>
                        <div className="mt-1 text-sm font-bold text-neutral-950 leading-snug">
                          {step.crop}
                        </div>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-neutral-200/60 text-[11px] font-medium text-neutral-600">
                        {step.role}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Agronomic Summary */}
                <div className="mt-6 rounded-2xl bg-neutral-50 border border-neutral-200/70 p-4 sm:p-5">
                  <div className="text-xs font-bold text-neutral-900 mb-1">
                    Why this shift works
                  </div>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-neutral-600">
                    {plan.summary}
                  </p>
                </div>
              </div>

              {/* Projected Outcomes Strip */}
              <div className="mt-6 pt-5 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Modeled Water Impact
                    </div>
                    <div className="text-base sm:text-lg font-bold text-[#469128]">
                      {plan.waterDelta}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Soil Nitrogen Balance
                    </div>
                    <div className="text-base sm:text-lg font-bold text-neutral-950">
                      {plan.soilNitrogenDelta}
                    </div>
                  </div>
                </div>

                <a
                  href="https://www.spaceappschallenge.org/2026/challenges/adapting-farms-with-nasa-data/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-800 hover:text-[#53A532] transition-colors"
                >
                  Official NASA Challenge Brief
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
