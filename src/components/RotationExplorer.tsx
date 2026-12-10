import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  Bot,
  Bug,
  CheckCircle2,
  CloudRain,
  Coins,
  Cpu,
  Droplets,
  Globe,
  History,
  Info,
  Layers,
  Loader2,
  MapPin,
  Mountain,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sprout,
  ThermometerSun,
  UserCheck,
} from 'lucide-react';
import {
  Agent2PredictionOutput,
  Agent4AdvisoryOutput,
  BackendPriority,
  CitySummary,
  DemTerrainOutput,
  LiveWeatherOutput,
  MainAgentOutput,
  SoilGridsOutput,
  TelemetryRecord,
  WorkflowRunRecord,
  WorkflowStatusResponse,
  ZoneHeatmapResponse,
  ZoneRotationsResponse,
  ZoneSummary,
  fieldshiftApi,
} from '../api/fieldshiftApi';
import { FieldHeatmapCanvas } from './FieldHeatmapCanvas';
import { TelemetryTrendChart } from './TelemetryTrendChart';
import { FARMER_COPY, FarmerLang, FarmerProfile, LANGUAGE_OPTIONS } from '../i18n/farmerTranslations';
import { BlurText } from './reactbits/BlurText';
import { BrandLogo } from './BrandLogo';
import GlideSelect from './reactbits/GlideSelect';
import { Magnet } from './reactbits/Magnet';
import { ShinyText } from './reactbits/ShinyText';
import { SpotlightCard } from './reactbits/SpotlightCard';

interface RotationExplorerProps {
  cities: CitySummary[];
  zones: ZoneSummary[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
  backendOnline: boolean;
  lang: FarmerLang;
  onChangeLang?: (lang: FarmerLang) => void;
  farmerProfile: FarmerProfile | null;
  preferredPriority?: BackendPriority | 'auto';
  onOpenLogin: () => void;
  onOpenHome?: () => void;
  onSignOut: () => void;
}

type LabTab = 'rotations' | 'stress' | 'advisory' | 'pipeline';

const PRIORITY_OPTIONS: {
  key: BackendPriority | 'auto';
  label: string;
  badge: string;
}[] = [
  { key: 'auto', label: 'Auto Research Priority', badge: 'AI Selected' },
  { key: 'save_water', label: 'Save Water', badge: 'Low ET Demand' },
  { key: 'soil_n2', label: 'Rebuild Soil N₂', badge: 'Bio-Fertility' },
  { key: 'pest_break', label: 'Pest Break', badge: '3-Crop Cycle' },
  { key: 'cash_income', label: 'Cash Income', badge: 'High Margin' },
];

export const RotationExplorer: React.FC<RotationExplorerProps> = ({
  cities,
  zones,
  selectedZoneId,
  onSelectZone,
  backendOnline,
  lang,
  onChangeLang,
  farmerProfile,
  preferredPriority = 'auto',
  onOpenLogin,
  onOpenHome,
  onSignOut,
}) => {
  const [selectedCity, setSelectedCity] = useState<string>('Meerut');
  const [priority, setPriority] = useState<BackendPriority | 'auto'>(preferredPriority);
  const [activeTab, setActiveTab] = useState<LabTab>('rotations');

  const copy = FARMER_COPY[lang] ?? FARMER_COPY.en;
  const langInfo = LANGUAGE_OPTIONS.find((l) => l.code === lang) ?? LANGUAGE_OPTIONS[0];

  useEffect(() => {
    setPriority(preferredPriority);
  }, [preferredPriority]);

  const [telemetry, setTelemetry] = useState<TelemetryRecord[]>([]);
  const [heatmap, setHeatmap] = useState<ZoneHeatmapResponse | null>(null);
  const [rotations, setRotations] = useState<ZoneRotationsResponse | null>(null);
  const [workflowStatus, setWorkflowStatus] = useState<WorkflowStatusResponse | null>(null);
  const [recentRuns, setRecentRuns] = useState<WorkflowRunRecord[]>([]);

  const [prediction, setPrediction] = useState<Agent2PredictionOutput | null>(null);
  const [advisory, setAdvisory] = useState<Agent4AdvisoryOutput | null>(null);
  const [mainAudit, setMainAudit] = useState<MainAgentOutput | null>(null);
  const [soilgrids, setSoilgrids] = useState<SoilGridsOutput | null>(null);
  const [demTerrain, setDemTerrain] = useState<DemTerrainOutput | null>(null);
  const [liveWeather, setLiveWeather] = useState<LiveWeatherOutput | null>(null);

  const [loadingZoneData, setLoadingZoneData] = useState(false);
  const [runningPipeline, setRunningPipeline] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pollRef = useRef<number | null>(null);

  const selectedZone = useMemo(
    () => zones.find((z) => z.zone_id === selectedZoneId) ?? zones[0] ?? null,
    [zones, selectedZoneId]
  );

  useEffect(() => {
    if (selectedZone && selectedZone.city !== selectedCity) {
      setSelectedCity(selectedZone.city);
    }
  }, [selectedZone]);

  const areasInCity = useMemo(() => {
    const filtered = zones.filter((z) => z.city === selectedCity);
    return filtered.length > 0 ? filtered : zones;
  }, [zones, selectedCity]);

  const cityNames = useMemo(() => {
    if (cities.length > 0) return cities.map((c) => c.city);
    return Array.from(new Set(zones.map((z) => z.city)));
  }, [cities, zones]);

  const handleCityChange = (city: string) => {
    setSelectedCity(city);
    const matching = zones.filter((z) => z.city === city);
    const preferred = matching.find((z) => z.has_persisted_run) ?? matching[0];
    if (preferred) {
      onSelectZone(preferred.zone_id);
    }
  };

  const loadRecentRuns = async () => {
    try {
      const res = await fieldshiftApi.getWorkflowRuns(12);
      setRecentRuns(res.runs);
    } catch {
      // Ignore if offline
    }
  };

  const loadNodePayloads = async () => {
    const [n2, n4, nm, nSoil, nDem, nLive] = await Promise.allSettled([
      fieldshiftApi.getWorkflowNode<Agent2PredictionOutput>('agent2_predict'),
      fieldshiftApi.getWorkflowNode<Agent4AdvisoryOutput>('agent4_ollama'),
      fieldshiftApi.getWorkflowNode<MainAgentOutput>('main_agent'),
      fieldshiftApi.getWorkflowNode<SoilGridsOutput>('soilgrids'),
      fieldshiftApi.getWorkflowNode<DemTerrainOutput>('dem_terrain'),
      fieldshiftApi.getWorkflowNode<LiveWeatherOutput>('live_weather'),
    ]);

    setPrediction(n2.status === 'fulfilled' ? n2.value.output : null);
    setAdvisory(n4.status === 'fulfilled' ? n4.value.output : null);
    setMainAudit(nm.status === 'fulfilled' ? nm.value.output : null);
    setSoilgrids(nSoil.status === 'fulfilled' ? nSoil.value.output : null);
    setDemTerrain(nDem.status === 'fulfilled' ? nDem.value.output : null);
    setLiveWeather(nLive.status === 'fulfilled' ? nLive.value.output : null);
  };

  const clearNodePayloads = () => {
    setPrediction(null);
    setAdvisory(null);
    setMainAudit(null);
    setSoilgrids(null);
    setDemTerrain(null);
    setLiveWeather(null);
  };

  const loadZoneBundle = async (zoneId: string, prio: BackendPriority | 'auto') => {
    if (!backendOnline || !zoneId) return;
    setLoadingZoneData(true);
    setErrorMsg(null);
    const apiPrio = prio === 'auto' ? null : prio;

    try {
      const [teleRes, rotRes, hmRes, stRes] = await Promise.allSettled([
        fieldshiftApi.getZoneTelemetry(zoneId, 14),
        fieldshiftApi.getZoneRotations(zoneId, apiPrio),
        fieldshiftApi.getZoneHeatmap(zoneId),
        fieldshiftApi.getWorkflowStatus(zoneId),
      ]);

      setTelemetry(teleRes.status === 'fulfilled' ? teleRes.value.records : []);
      setRotations(rotRes.status === 'fulfilled' ? rotRes.value : null);
      setHeatmap(hmRes.status === 'fulfilled' ? hmRes.value : null);

      if (stRes.status === 'fulfilled') {
        setWorkflowStatus(stRes.value);
        if (stRes.value.active_farmer_id === zoneId && stRes.value.status === 'completed') {
          await loadNodePayloads();
        } else {
          clearNodePayloads();
        }
      }
      await loadRecentRuns();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load zone data');
    } finally {
      setLoadingZoneData(false);
    }
  };

  useEffect(() => {
    if (backendOnline && selectedZoneId) {
      void loadZoneBundle(selectedZoneId, priority);
    }
  }, [backendOnline, selectedZoneId]);

  useEffect(() => {
    if (!backendOnline || !selectedZoneId) return;
    const apiPrio = priority === 'auto' ? null : priority;
    void fieldshiftApi
      .getZoneRotations(selectedZoneId, apiPrio)
      .then((res) => setRotations(res))
      .catch(() => {});
  }, [priority, backendOnline, selectedZoneId]);

  useEffect(() => {
    return () => {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
      }
    };
  }, []);

  const startStatusPolling = (zoneIdToReload: string) => {
    if (pollRef.current !== null) window.clearInterval(pollRef.current);

    const pollOnce = async () => {
      try {
        const st = await fieldshiftApi.getWorkflowStatus();
        setWorkflowStatus(st);
        if (st.status !== 'running') {
          if (pollRef.current !== null) {
            window.clearInterval(pollRef.current);
            pollRef.current = null;
          }
          setRunningPipeline(false);
          if (st.status === 'completed') {
            await loadZoneBundle(zoneIdToReload, priority);
            await loadNodePayloads();
          } else if (st.status === 'error') {
            setErrorMsg('Multi-agent pipeline reported an error. Check Pipeline DAG & Logs tab.');
          }
        }
      } catch (err) {
        if (pollRef.current !== null) {
          window.clearInterval(pollRef.current);
          pollRef.current = null;
        }
        setRunningPipeline(false);
        setErrorMsg(err instanceof Error ? err.message : 'Polling failed');
      }
    };

    void pollOnce();
    pollRef.current = window.setInterval(() => void pollOnce(), 750);
  };

  const handleRunWorkflow = async () => {
    if (!selectedZoneId || runningPipeline) return;
    setErrorMsg(null);
    setBatchMessage(null);
    setRunningPipeline(true);
    setActiveTab('pipeline');

    try {
      const apiPrio = priority === 'auto' ? null : priority;
      await fieldshiftApi.triggerWorkflowRun(selectedZoneId, apiPrio);
      startStatusPolling(selectedZoneId);
    } catch (err) {
      setRunningPipeline(false);
      setErrorMsg(err instanceof Error ? err.message : 'Could not trigger workflow');
    }
  };

  const [adminApiKey, setAdminApiKey] = useState<string>('');

  const ensureAdminKey = (forcePrompt = false): string | null => {
    if (!forcePrompt && adminApiKey) return adminApiKey;
    const entered = window.prompt('Administrator API Key required for Ops controls:');
    if (!entered || !entered.trim()) return null;
    const cleaned = entered.trim();
    setAdminApiKey(cleaned);
    return cleaned;
  };

  const handleToggleScheduler = async () => {
    try {
      const key = ensureAdminKey();
      if (!key) return;
      const res = await fieldshiftApi.toggleScheduler(key);
      setWorkflowStatus((prev) =>
        prev
          ? {
              ...prev,
              scheduler: {
                ...prev.scheduler,
                enabled: res.enabled,
                interval_minutes: res.interval_minutes,
              },
            }
          : prev
      );
    } catch (err) {
      setAdminApiKey('');
      setErrorMsg(err instanceof Error ? err.message : 'Could not toggle scheduler');
    }
  };

  const handleBatchSync = async () => {
    if (runningPipeline) return;
    const key = ensureAdminKey();
    if (!key) return;
    setErrorMsg(null);
    setBatchMessage(null);
    setRunningPipeline(true);
    try {
      const apiPrio = priority === 'auto' ? null : priority;
      const res = await fieldshiftApi.triggerCityBatchSync(selectedCity, 3, apiPrio, key);
      setBatchMessage(`Queued ${res.city} batch sync (${res.queued_zones.length} areas): ${res.queued_zones.join(', ')}`);
      startStatusPolling(selectedZoneId);
    } catch (err) {
      setAdminApiKey('');
      setRunningPipeline(false);
      setErrorMsg(err instanceof Error ? err.message : 'Could not start city batch sync');
    }
  };

  const latestTelemetry = telemetry.length > 0 ? telemetry[telemetry.length - 1] : null;
  const stressDiag = prediction?.stress_diagnosis;
  const suitability = rotations?.farmer_verdict?.suitability_status;
  const surfSoil = soilgrids?.surface_0_5cm;
  const meta = rotations?.model_transparency_meta;

  return (
    <section
      id="simulator"
      className="bg-[#F6F9F6] py-6 sm:py-8 px-4 sm:px-8"
    >
      <div className="max-w-6xl mx-auto">
        {/* Top Floating Dashboard Navigation Bar */}
        <header className="mb-7 bg-white rounded-full px-4 py-2.5 shadow-[0_12px_36px_rgba(16,32,20,0.06)] border border-neutral-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 pl-1">
            <BrandLogo size="md" showWordmark />
            <nav className="flex items-center gap-1.5 ml-1" aria-label="Dashboard Navigation">
              {onOpenHome && (
                <button
                  type="button"
                  onClick={onOpenHome}
                  className="px-3 py-1 rounded-full text-xs font-semibold text-neutral-700 hover:bg-[#EEF4EC] hover:text-[#2A5622] transition-colors cursor-pointer"
                >
                  {copy.nav.home}
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#132518] text-white text-xs font-semibold shadow-sm">
                Dashboard
              </span>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onChangeLang && (
              <div className="flex items-center gap-1 flex-wrap mr-1">
                <Globe className="w-4 h-4 text-[#356B2B] mr-1 hidden sm:inline" />
                {LANGUAGE_OPTIONS.map((opt) => {
                  const active = opt.code === lang;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => onChangeLang(opt.code)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#356B2B] text-white shadow-sm'
                          : 'bg-neutral-100 text-neutral-700 hover:bg-[#EEF4EC]'
                      }`}
                    >
                      {opt.nativeName}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={onOpenLogin}
              className="px-3 py-1.5 rounded-full bg-[#EEF4EC] hover:bg-[#DFEBD9] text-[#2A5622] text-xs font-semibold transition-colors cursor-pointer"
            >
              {copy.lab.editDetails}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-1.5 rounded-full bg-neutral-100 hover:bg-red-50 text-neutral-600 hover:text-red-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              {copy.lab.signOut}
            </button>
          </div>
        </header>

        {/* Header & Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#D3E0C7] text-[11px] font-semibold uppercase tracking-wider text-[#2A5622] mb-3">
              <Sprout className="w-3.5 h-3.5" />
              {backendOnline ? (
                <ShinyText text={copy.lab.badge} tone="emerald" speed={4} />
              ) : (
                'Backend Offline — Start Uvicorn on Port 8000'
              )}
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-neutral-950">
              <BlurText text={copy.lab.titleDark} delay={45} />{' '}
              <span className="text-neutral-400">
                <BlurText text={copy.lab.titleLight} delay={55} />
              </span>
            </h2>
            <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
              {copy.lab.subtitle}
            </p>
          </div>

          {backendOnline && (
            <div className="flex flex-wrap items-center gap-2.5">
              <GlideSelect
                ariaLabel="Select Zone 1 City"
                options={cityNames.map((city) => {
                  const info = cities.find((c) => c.city === city);
                  return info ? { value: city, label: city, tag: `${info.areas_count}` } : city;
                })}
                value={selectedCity}
                onChange={handleCityChange}
                surfaceColor="#ffffff"
                highlightColor="#E8F0E6"
                textColor="#111827"
                accentColor="#356B2B"
                size="md"
                radius={14}
                menuWidth={190}
              />

              <GlideSelect
                ariaLabel="Select Agricultural Area"
                options={areasInCity.map((z) => ({
                  value: z.zone_id,
                  label: z.area,
                  tag: z.has_persisted_run ? 'Synced' : undefined,
                }))}
                value={selectedZoneId}
                onChange={(val) => onSelectZone(val)}
                surfaceColor="#ffffff"
                highlightColor="#E8F0E6"
                textColor="#111827"
                accentColor="#356B2B"
                size="md"
                radius={14}
                menuWidth={280}
                className="max-w-[260px]"
              />

              <Magnet magnetStrength={5} disabled={runningPipeline || !selectedZoneId}>
                <button
                  type="button"
                  onClick={handleRunWorkflow}
                  disabled={runningPipeline || !selectedZoneId}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#356B2B] hover:bg-[#2A5622] disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
                >
                  {runningPipeline ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {copy.lab.runningBtn}
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {copy.lab.refreshBtn}
                    </>
                  )}
                </button>
              </Magnet>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mb-6 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {farmerProfile ? (
          <div className="mb-6 rounded-2xl bg-white border border-[#C5D8BE]/90 px-4 sm:px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#EEF4EC] text-[#2A5622] flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs sm:text-sm font-bold text-neutral-950">
                  {langInfo.greeting}, {farmerProfile.name}! ·{' '}
                  <span className="text-[#2A5622]">{copy.lab.welcomeBanner}</span>
                </div>
                <div className="text-[11px] text-neutral-600">
                  {(farmerProfile.farmSize || farmerProfile.irrigationType) && (
                    <>
                      <strong>{copy.lab.yourFarm}:</strong>{' '}
                      {[farmerProfile.farmSize, farmerProfile.irrigationType].filter(Boolean).join(' · ')}
                      {' · '}
                    </>
                  )}
                  <strong>{copy.lab.yourGoal}:</strong>{' '}
                  {copy.login.priorities[farmerProfile.priority].title}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-3.5 py-1.5 rounded-full bg-[#EEF4EC] hover:bg-[#DFEBD9] text-[#2A5622] text-xs font-semibold transition-colors cursor-pointer"
              >
                {copy.lab.editDetails}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="px-3.5 py-1.5 rounded-full bg-neutral-100 hover:bg-red-50 text-neutral-600 hover:text-red-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                {copy.lab.signOut}
              </button>
            </div>
          </div>
        ) : (
          <div className="mb-6 rounded-2xl bg-white border border-neutral-200/90 px-4 sm:px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-[13px] text-neutral-700">
              Want this report tailored to your own farm & preferred language ({LANGUAGE_OPTIONS.map((l) => l.nativeName).join(' / ')})?
            </div>
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-4 py-1.5 rounded-full bg-[#356B2B] hover:bg-[#2A5622] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {copy.hero.farmerCta}
            </button>
          </div>
        )}

        {!backendOnline ? (
          <div className="bg-white rounded-3xl border border-neutral-200 p-8 sm:p-10 text-center space-y-3 shadow-sm">
            <h3 className="text-lg font-bold text-neutral-950">
              FastAPI Backend Not Reachable at <code className="text-[#2A5622]">127.0.0.1:8000</code>
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 max-w-xl mx-auto">
              Start the FieldShift backend inside <code className="bg-neutral-100 px-1.5 py-0.5 rounded">E:\Space_App\fieldshift</code> to enable all 245 Zone 1 areas, Sentinel-2 10m heatmaps, RF/DT stress models, and live multi-agent orchestration:
            </p>
            <pre className="inline-block text-left text-xs bg-[#122217] text-[#D3E0C7] px-4 py-3 rounded-2xl overflow-x-auto">
              python -m uvicorn phase2_backend.monitor_app:app --host 127.0.0.1 --port 8000
            </pre>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-[0_20px_60px_rgba(16,32,20,0.06)] overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Dark Emerald Panel: Zone Info, Telemetry, 14-Day Trend & Spatial Inspector */}
              <div className="lg:col-span-5 bg-[#122217] text-white p-6 sm:p-7 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[#C7D9B7]/90 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {selectedZone?.city ?? selectedCity} · Tehsil {selectedZone?.tehsil ?? '—'}
                    </span>
                    <span className="text-[11px] text-white/60 font-mono">
                      {selectedZoneId}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xl sm:text-2xl font-bold tracking-tight leading-snug">
                      {selectedZone?.area ?? 'Loading Zone...'}
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-white/75">
                      <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10">
                        Soil: {selectedZone?.soil_texture ?? '—'}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10">
                        Current: {selectedZone?.current_rotation ?? '—'}
                      </span>
                    </div>
                  </div>

                  {/* Live Telemetry Grid — Simple Farmer-Readable Labels */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/60 font-semibold">
                        <Droplets className="w-3.5 h-3.5 text-[#B6CE9F]" />
                        Soil Moisture
                      </div>
                      <div className="mt-1 text-base font-bold text-white">
                        {latestTelemetry?.rootzone_wetness != null
                          ? `${(latestTelemetry.rootzone_wetness * 100).toFixed(0)}%`
                          : 'Synced'}
                      </div>
                      <div className="text-[11px] text-[#C5D8BE]/80">
                        {latestTelemetry?.rootzone_wetness != null
                          ? latestTelemetry.rootzone_wetness >= 0.4
                            ? 'Good Moisture'
                            : 'Getting Dry'
                          : 'Check Field Map'}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/60 font-semibold">
                        <ThermometerSun className="w-3.5 h-3.5 text-amber-300" />
                        Today&apos;s Heat
                      </div>
                      <div className="mt-1 text-base font-bold text-white">
                        {latestTelemetry ? `${latestTelemetry.temp_max_C.toFixed(1)} °C` : '—'}
                      </div>
                      <div className="text-[11px] text-amber-200/80">
                        {latestTelemetry
                          ? latestTelemetry.temp_max_C >= 35
                            ? 'Hot — Water Early'
                            : 'Comfortable Weather'
                          : 'Waiting'}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/60 font-semibold">
                        <Activity className="w-3.5 h-3.5 text-[#B6CE9F]" />
                        Crop Greenness
                      </div>
                      <div className="mt-1 text-base font-bold text-white">
                        {heatmap?.summary?.mean_ndvi != null
                          ? `${Math.round(heatmap.summary.mean_ndvi * 100)}%`
                          : prediction?.ndvi_5yr_anomaly?.live_ndvi != null
                          ? `${Math.round(prediction.ndvi_5yr_anomaly.live_ndvi * 100)}%`
                          : 'Tap Refresh'}
                      </div>
                      <div className="text-[11px] text-white/65 truncate">
                        {heatmap?.summary?.detected_field_state ?? 'From Satellite'}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/60 font-semibold">
                        <CloudRain className="w-3.5 h-3.5 text-sky-300" />
                        Rain &amp; Water Need
                      </div>
                      <div className="mt-1 text-base font-bold text-white">
                        {latestTelemetry ? `${latestTelemetry.rainfall_mm.toFixed(1)} mm` : '—'}
                      </div>
                      <div className="text-[11px] text-sky-200/80">
                        {latestTelemetry?.et0_fao_mm != null
                          ? `Daily crop use: ${latestTelemetry.et0_fao_mm.toFixed(1)} mm`
                          : 'Daily check'}
                      </div>
                    </div>
                  </div>

                  {/* Compact SoilGrids + DEM badge strip when persisted node data is loaded */}
                  {(surfSoil || demTerrain) && (
                    <div className="rounded-2xl bg-white/8 border border-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/80">
                      {surfSoil && (
                        <span>
                          <strong className="text-[#B6CE9F]">SoilGrids:</strong> pH {surfSoil.ph} · SOC{' '}
                          {surfSoil.soil_organic_carbon_g_kg} g/kg
                        </span>
                      )}
                      {demTerrain && (
                        <span>
                          <strong className="text-sky-300">DEM:</strong> {demTerrain.min_elevation_m}–
                          {demTerrain.max_elevation_m}m ({demTerrain.mean_slope_deg}° slope)
                        </span>
                      )}
                    </div>
                  )}

                  {/* 14-Day Interactive Telemetry Trend Chart */}
                  <TelemetryTrendChart records={telemetry} />

                  {/* Sentinel-2 10m + Esri Aerial Spatial Inspector */}
                  <FieldHeatmapCanvas zoneId={selectedZoneId} heatmap={heatmap} />
                </div>

                <div className="text-[11px] text-white/55 border-t border-white/10 pt-3 flex items-center justify-between gap-2">
                  <span>
                    {latestTelemetry
                      ? `Latest record: ${latestTelemetry.date} (${latestTelemetry.source})`
                      : 'Syncing telemetry...'}
                  </span>
                  {loadingZoneData && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B6CE9F]" />}
                </div>
              </div>

              {/* Right White Panel: Priority Selector + Multi-Tab Intelligence Output */}
              <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      {copy.lab.goalLabel}
                    </span>
                  </div>

                  {/* 5 Visual Icon-Badge Goal Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-6">
                    {PRIORITY_OPTIONS.map((p) => {
                      const active = priority === p.key;
                      const localizedTitle =
                        p.key === 'auto' ? p.label : copy.login.priorities[p.key].title;
                      const icon =
                        p.key === 'auto' ? (
                          <Sparkles className="w-4 h-4" />
                        ) : p.key === 'save_water' ? (
                          <Droplets className="w-4 h-4" />
                        ) : p.key === 'soil_n2' ? (
                          <Sprout className="w-4 h-4" />
                        ) : p.key === 'pest_break' ? (
                          <Bug className="w-4 h-4" />
                        ) : (
                          <Coins className="w-4 h-4" />
                        );
                      return (
                        <SpotlightCard
                          key={p.key}
                          onClick={() => setPriority(p.key)}
                          spotlightColor={
                            active ? 'rgba(255, 255, 255, 0.16)' : 'rgba(53, 107, 43, 0.14)'
                          }
                          className={`rounded-2xl border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#356B2B] border-[#356B2B] text-white shadow-md'
                              : 'bg-[#FAFBF9] border-neutral-200/90 text-neutral-800 hover:border-[#9CB894]'
                          }`}
                        >
                          <div className="p-3 flex flex-col justify-between gap-2.5 h-full">
                            <span
                              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : 'bg-[#EEF4EC] text-[#356B2B]'
                              }`}
                            >
                              {icon}
                            </span>
                            <div className="text-[11.5px] font-bold leading-snug">
                              {localizedTitle}
                            </div>
                          </div>
                        </SpotlightCard>
                      );
                    })}
                  </div>

                  {/* Clean Full-Label Segmented Tab Bar */}
                  <div className="rounded-2xl bg-neutral-100/90 p-1.5 flex flex-wrap items-center gap-1.5 mb-5">
                    {(
                      [
                        { id: 'rotations', label: copy.lab.tabs.rotations, icon: <Sprout className="w-3.5 h-3.5 shrink-0" /> },
                        { id: 'stress', label: copy.lab.tabs.stress, icon: <Activity className="w-3.5 h-3.5 shrink-0" /> },
                        { id: 'advisory', label: copy.lab.tabs.advisory, icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> },
                        { id: 'pipeline', label: copy.lab.tabs.pipeline, icon: <History className="w-3.5 h-3.5 shrink-0" /> },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[11.5px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          activeTab === tab.id
                            ? 'bg-[#122217] text-white shadow-sm'
                            : 'text-neutral-600 hover:text-neutral-950 hover:bg-white/60'
                        }`}
                      >
                        {tab.icon}
                        <span>{tab.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* TAB 1: CROP ROTATIONS */}
                  {activeTab === 'rotations' && (
                    <div className="space-y-4">
                      {rotations ? (
                        <>
                          {/* Clean Farmer-Friendly Verdict Banner */}
                          <SpotlightCard
                            spotlightColor="rgba(53, 107, 43, 0.10)"
                            className="rounded-2xl bg-[#F7FAF6] border border-[#C5D8BE] p-4 sm:p-5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                              <div className="inline-flex items-center gap-2">
                                <CheckCircle2
                                  className={`w-4 h-4 ${
                                    suitability === 'SUITABLE'
                                      ? 'text-[#356B2B]'
                                      : suitability === 'MODERATE RISK'
                                      ? 'text-amber-600'
                                      : 'text-red-600'
                                  }`}
                                />
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider ${
                                    suitability === 'SUITABLE'
                                      ? 'bg-[#DFEBD9] text-[#234A1D]'
                                      : suitability === 'MODERATE RISK'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-red-100 text-red-800'
                                  }`}
                                >
                                  {suitability === 'SUITABLE'
                                    ? 'Good Fit for Your Area'
                                    : suitability === 'MODERATE RISK'
                                    ? 'Take Care This Season'
                                    : suitability === 'NOT IDEAL'
                                    ? 'Risky Right Now'
                                    : suitability}
                                </span>
                              </div>
                              <span className="text-[11px] font-medium text-neutral-500">
                                Based on 5-year village crop data
                              </span>
                            </div>
                            <p className="text-sm text-neutral-900 leading-relaxed font-semibold">
                              {rotations.farmer_verdict.plain_english_summary}
                            </p>
                            {rotations.farmer_verdict.soilgrids_note && (
                              <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200/70 rounded-xl px-3 py-1.5">
                                {rotations.farmer_verdict.soilgrids_note}
                              </p>
                            )}
                          </SpotlightCard>

                          {/* Visual Crop Rotation Cards */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {rotations.ranked_4_rotations.map((rot) => {
                              const isBaseline = rot.rank === 1;
                              const isBestAlt = rot.rank === 2;
                              const crops = rot.crop_rotation.split('/').map((c) => c.trim()).filter(Boolean);
                              const healthyPct = Math.round(rot.evidence?.healthy_days_pct ?? 70);
                              const savesWater = typeof rot.et_savings_pct === 'number' && rot.et_savings_pct > 0;

                              return (
                                <SpotlightCard
                                  key={`${rot.rank}-${rot.crop_rotation}`}
                                  spotlightColor={
                                    isBestAlt
                                      ? 'rgba(53, 107, 43, 0.16)'
                                      : 'rgba(53, 107, 43, 0.09)'
                                  }
                                  className={`rounded-2xl border p-4 transition-all ${
                                    isBestAlt
                                      ? 'border-[#356B2B] bg-[#F7FAF6] shadow-sm'
                                      : isBaseline
                                      ? 'border-neutral-200 bg-neutral-50/60'
                                      : 'border-neutral-200/90 bg-white'
                                  }`}
                                >
                                  <div className="flex flex-col justify-between gap-3.5 h-full">
                                    <div className="space-y-2.5">
                                      {/* Card Top Bar */}
                                      <div className="flex items-center justify-between gap-2">
                                        <span
                                          className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${
                                            isBestAlt
                                              ? 'text-[#356B2B]'
                                              : isBaseline
                                              ? 'text-neutral-500'
                                              : 'text-[#2A5622]'
                                          }`}
                                        >
                                          {isBestAlt && <Award className="w-3.5 h-3.5" />}
                                          {isBaseline
                                            ? 'Your Current Crop'
                                            : isBestAlt
                                            ? 'Best Switch'
                                            : `Option #${rot.rank}`}
                                        </span>

                                        {savesWater && (
                                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#356B2B] text-white text-[10px] font-bold whitespace-nowrap shrink-0">
                                            <Droplets className="w-3 h-3" />
                                            Saves {rot.et_savings_pct}% Water
                                          </span>
                                        )}
                                      </div>

                                      {/* Visual Crop Cycle Sequence Pills */}
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {crops.map((crop, idx) => (
                                          <React.Fragment key={`${crop}-${idx}`}>
                                            <span
                                              className={`px-2.5 py-1 rounded-xl text-xs font-bold ${
                                                isBestAlt
                                                  ? 'bg-white text-neutral-950 border border-[#C5D8BE]'
                                                  : 'bg-white text-neutral-900 border border-neutral-200'
                                              }`}
                                            >
                                              {crop}
                                            </span>
                                            {idx < crops.length - 1 && (
                                              <ArrowRight className="w-3 h-3 text-[#6B9956] shrink-0" />
                                            )}
                                          </React.Fragment>
                                        ))}
                                      </div>
                                    </div>

                                    {/* Visual Comparison Indicators */}
                                    <div className="space-y-2 pt-2.5 border-t border-neutral-200/70">
                                      {/* Healthy Days Bar */}
                                      <div className="space-y-1">
                                        <div className="flex items-center justify-between text-[11px]">
                                          <span className="text-neutral-500 font-medium">
                                            Healthy Growing Days
                                          </span>
                                          <span className="font-bold text-neutral-900 tabular-nums">
                                            {healthyPct}%
                                          </span>
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-neutral-200/80 overflow-hidden">
                                          <div
                                            className={`h-full rounded-full ${
                                              isBaseline ? 'bg-neutral-500' : 'bg-[#356B2B]'
                                            }`}
                                            style={{ width: `${Math.min(100, Math.max(15, healthyPct))}%` }}
                                          />
                                        </div>
                                      </div>

                                      {/* 2 Compact Visual Trade-off Chips */}
                                      <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10.5px]">
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-neutral-200/80 text-neutral-700 font-medium">
                                          <Droplets className="w-3 h-3 text-[#356B2B]" />
                                          {savesWater ? `${rot.et_savings_pct}% less water` : rot.tradeoffs.water}
                                        </span>
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-neutral-200/80 text-neutral-700 font-medium">
                                          <Sprout className="w-3 h-3 text-[#356B2B]" />
                                          {rot.tradeoffs.nitrogen_n2.toLowerCase().includes('restore')
                                            ? 'Boosts Soil Strength'
                                            : rot.tradeoffs.nitrogen_n2.toLowerCase().includes('deplete')
                                            ? 'Needs Fertilizer'
                                            : 'Balanced Soil'}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </SpotlightCard>
                              );
                            })}
                          </div>

                          {/* Model Transparency & Local Review Gaps */}
                          {(meta || (rotations.data_gaps_and_local_review?.length ?? 0) > 0) && (
                            <div className="rounded-2xl bg-neutral-50 border border-neutral-200/80 p-4 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                                  <Info className="w-3.5 h-3.5 text-[#356B2B]" />
                                  Model Transparency & Local Review
                                </span>
                                {meta?.rf_future_test_acc != null && (
                                  <span className="text-[11px] font-semibold text-[#2A5622]">
                                    RF {(meta.rf_future_test_acc * 100).toFixed(2)}% · DT{' '}
                                    {((meta.dt_future_test_acc ?? 0) * 100).toFixed(2)}% (
                                    {meta.test_rows_2025_2026?.toLocaleString()} test rows)
                                  </span>
                                )}
                              </div>
                              <ul className="space-y-1 text-[11px] text-neutral-600 list-disc pl-4">
                                {rotations.data_gaps_and_local_review.map((gap) => (
                                  <li key={gap}>{gap}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-xs text-neutral-500 py-8 text-center">
                          Loading Zone 1 rotation recommendations...
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2: ML STRESS, SOIL & DEM */}
                  {activeTab === 'stress' && (
                    <div className="space-y-4">
                      {prediction && stressDiag ? (
                        <>
                          <div className="rounded-2xl bg-neutral-50 border border-neutral-200/80 p-4 flex flex-wrap items-center justify-between gap-4">
                            <div>
                              <div className="text-[10px] font-bold uppercase tracking-wider text-[#2A5622]">
                                What Our Field Check Found
                              </div>
                              <div className="text-lg font-bold text-neutral-950 mt-0.5">
                                {stressDiag.predicted_driver}
                              </div>
                              <div className="text-[11px] text-neutral-500 mt-0.5">
                                Confidence: {stressDiag.confidence_pct}% ({stressDiag.certainty_band})
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                Field Stress Level
                              </div>
                              <div className="text-2xl font-bold text-neutral-950">
                                {prediction.climate_stress_index_0_100}/100
                              </div>
                              <div className="text-[11px] text-[#2A5622] font-medium">
                                Watering: {prediction.irrigation_urgency}
                              </div>
                            </div>
                          </div>

                          {prediction.farmer_explanation_why?.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-xs font-bold text-neutral-800">
                                Plain-Language Reasons
                              </div>
                              <ul className="space-y-1.5">
                                {prediction.farmer_explanation_why.map((reason) => (
                                  <li
                                    key={reason}
                                    className="text-xs text-neutral-600 flex items-start gap-2 bg-neutral-50 rounded-xl px-3 py-2 border border-neutral-100"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#356B2B] mt-0.5 shrink-0" />
                                    <span>{reason}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Soil Test + Field Slope + 14-Day Weather Cards */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {soilgrids?.surface_0_5cm && (
                              <div className="rounded-2xl border border-neutral-200 p-3.5 bg-white space-y-1.5">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-900">
                                  <Layers className="w-3.5 h-3.5 text-[#356B2B]" />
                                  Soil Test (Top Layer)
                                </div>
                                <div className="text-[11px] text-neutral-600">
                                  Soil pH: <strong>{soilgrids.surface_0_5cm.ph}</strong> · Organic Carbon:{' '}
                                  <strong>{soilgrids.surface_0_5cm.soil_organic_carbon_g_kg}</strong>
                                </div>
                                <div className="text-[11px] text-neutral-500">
                                  Clay {soilgrids.surface_0_5cm.clay_pct}% · Sand{' '}
                                  {soilgrids.surface_0_5cm.sand_pct}% · Silt {soilgrids.surface_0_5cm.silt_pct}%
                                </div>
                              </div>
                            )}

                            {demTerrain && (
                              <div className="rounded-2xl border border-neutral-200 p-3.5 bg-white space-y-1.5">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-900">
                                  <Mountain className="w-3.5 h-3.5 text-[#356B2B]" />
                                  Field Slope &amp; Height
                                </div>
                                <div className="text-[11px] text-neutral-600">
                                  Height: <strong>{demTerrain.min_elevation_m}–{demTerrain.max_elevation_m} m</strong>
                                </div>
                                <div className="text-[11px] text-neutral-500">
                                  Drop: {demTerrain.relief_drop_m} m · Gentle Slope ({demTerrain.mean_slope_deg}°)
                                </div>
                              </div>
                            )}

                            {liveWeather && (
                              <div className="rounded-2xl border border-neutral-200 p-3.5 bg-white space-y-1.5">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-900">
                                  <CloudRain className="w-3.5 h-3.5 text-[#356B2B]" />
                                  Next 14 Days Rain &amp; Heat
                                </div>
                                <div className="text-[11px] text-neutral-600">
                                  Expected Rain: <strong>{liveWeather.forecast_rain_total_mm} mm</strong>
                                </div>
                                <div className="text-[11px] text-neutral-500">
                                  Very Hot Days: {liveWeather.heat_alert_days} · Frost: {liveWeather.frost_alert_days} · Storms:{' '}
                                  {liveWeather.storm_gust_days}
                                </div>
                              </div>
                            )}
                          </div>

                          {prediction.parcel_quadrant_diagnostics?.available &&
                            prediction.parcel_quadrant_diagnostics.quadrants && (
                              <div>
                                <div className="flex items-center justify-between mb-2">
                                  <span className="text-xs font-bold text-neutral-800">
                                    Check Each Corner of Your Field
                                  </span>
                                  <span className="text-[11px] text-neutral-500">
                                    Needs Extra Care: <strong>{prediction.parcel_quadrant_diagnostics.weakest_zone}</strong>
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                  {Object.entries(prediction.parcel_quadrant_diagnostics.quadrants).map(
                                    ([qName, vals]) => (
                                      <div
                                        key={qName}
                                        className="rounded-xl border border-neutral-200 p-3 bg-white"
                                      >
                                        <div className="text-[11px] font-bold text-neutral-900">
                                          {qName}
                                        </div>
                                        <div className="mt-1 text-[11px] text-neutral-600">
                                          Greenness: <strong>{Math.round(vals.mean_ndvi * 100)}%</strong>
                                        </div>
                                        <div className="text-[11px] text-neutral-500">
                                          {vals.mean_bsi > 0.05 ? 'More bare soil' : 'Good crop cover'}
                                        </div>
                                      </div>
                                    )
                                  )}
                                </div>
                              </div>
                            )}
                        </>
                      ) : (
                        <div className="rounded-2xl bg-neutral-50 border border-neutral-200 p-6 text-center space-y-2">
                          <Cpu className="w-6 h-6 text-neutral-400 mx-auto" />
                          <div className="text-xs font-semibold text-neutral-800">
                            No persisted ML diagnosis loaded for this parcel yet.
                          </div>
                          <p className="text-[11px] text-neutral-500">
                            Click <strong>Execute Workflow</strong> above to run AI Agent 1 + Random Forest stress prediction live.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: AI ADVISORY & HAZARDS */}
                  {activeTab === 'advisory' && (
                    <div className="space-y-4">
                      {mainAudit && (
                        <div
                          className={`rounded-2xl border p-4 flex items-start gap-3 ${
                            mainAudit.nearby_hazards?.show_hazard_banner
                              ? 'bg-red-50 border-red-200 text-red-900'
                              : 'bg-[#EEF4EC]/60 border-[#D3E0C7] text-neutral-800'
                          }`}
                        >
                          <ShieldCheck className="w-5 h-5 text-[#2A5622] shrink-0 mt-0.5" />
                          <div className="space-y-1 text-xs">
                            <div className="font-bold">
                              Storm &amp; Weather Safety:{' '}
                              {mainAudit.nearby_hazards?.show_hazard_banner
                                ? 'Alert Active — Check Guidance Below'
                                : 'All Clear — No Severe Storms Nearby'}
                            </div>
                            <p className="text-neutral-600">{mainAudit.nearby_hazards?.summary}</p>
                          </div>
                        </div>
                      )}

                      {advisory?.advisory ? (
                        <div className="rounded-2xl border border-neutral-200 p-4 sm:p-5 space-y-3 bg-[#FAFDF9]">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#122217]">
                              <Bot className="w-4 h-4 text-[#356B2B]" />
                              {advisory.agent}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-neutral-200 text-neutral-600">
                              {advisory.mode}
                            </span>
                          </div>

                          <div className="space-y-2 text-xs text-neutral-700 leading-relaxed">
                            {advisory.advisory.area_summary && (
                              <p>
                                <strong className="text-neutral-950">Area Summary:</strong>{' '}
                                {advisory.advisory.area_summary}
                              </p>
                            )}
                            {(advisory.advisory.disaster_and_climate_alert ||
                              advisory.advisory.climate_outlook) && (
                              <p>
                                <strong className="text-neutral-950">Climate Outlook:</strong>{' '}
                                {advisory.advisory.disaster_and_climate_alert ??
                                  advisory.advisory.climate_outlook}
                              </p>
                            )}
                            {advisory.advisory.quadrant_action && (
                              <p>
                                <strong className="text-neutral-950">Quadrant Action:</strong>{' '}
                                {advisory.advisory.quadrant_action}
                              </p>
                            )}
                            {advisory.advisory.rotation_rationale && (
                              <p>
                                <strong className="text-neutral-950">Rotation Plan:</strong>{' '}
                                {advisory.advisory.rotation_rationale}
                              </p>
                            )}
                          </div>

                          {Array.isArray(advisory.advisory.immediate_farmer_checklist) &&
                            advisory.advisory.immediate_farmer_checklist.length > 0 && (
                              <div className="pt-2 border-t border-[#C5D8BE]/60">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-[#2A5622] mb-2">
                                  7-Day Farmer Action Checklist
                                </div>
                                <ul className="space-y-1.5">
                                  {advisory.advisory.immediate_farmer_checklist.map((item) => (
                                    <li key={item} className="text-xs text-neutral-700 flex items-start gap-2">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-[#356B2B] mt-0.5 shrink-0" />
                                      <span>{item}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-neutral-50 border border-neutral-200 p-6 text-center text-xs text-neutral-500">
                          Click <strong>Execute Workflow</strong> to generate or load the Ollama advisory and GDACS/EONET hazard audit for this area.
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 4: PIPELINE DAG, SCHEDULER, BATCH SYNC & PERSISTED RUNS */}
                  {activeTab === 'pipeline' && (
                    <div className="space-y-4">
                      {/* Ops Controls: Scheduler Toggle + City Batch Sync */}
                      <div className="rounded-2xl bg-neutral-50 border border-neutral-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-neutral-700">
                          <span className="font-bold text-neutral-900">Auto-Sync Scheduler:</span>{' '}
                          {workflowStatus?.scheduler?.enabled ? 'Active' : 'Paused'} (every{' '}
                          {workflowStatus?.scheduler?.interval_minutes ?? 360}m)
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleToggleScheduler}
                            className="px-3 py-1.5 rounded-full bg-white border border-neutral-200 hover:border-[#356B2B] text-[11px] font-semibold text-neutral-800 cursor-pointer"
                          >
                            {workflowStatus?.scheduler?.enabled ? 'Pause Scheduler' : 'Enable Scheduler'}
                          </button>
                          <button
                            type="button"
                            onClick={handleBatchSync}
                            disabled={runningPipeline}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#122217] hover:bg-[#1b3523] disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Batch Sync {selectedCity} (3)
                          </button>
                        </div>
                      </div>

                      {batchMessage && (
                        <div className="rounded-xl bg-[#EEF4EC] border border-[#D3E0C7] px-3 py-2 text-[11px] text-[#234A1D]">
                          {batchMessage}
                        </div>
                      )}

                      {workflowStatus?.nodes && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {Object.values(workflowStatus.nodes).map((nd) => (
                            <div
                              key={nd.id}
                              className="rounded-xl border border-neutral-200 p-2.5 bg-neutral-50/70"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-bold text-neutral-900 truncate">
                                  {nd.label}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                    nd.status === 'success'
                                      ? 'bg-[#DFEBD9] text-[#234A1D]'
                                      : nd.status === 'running'
                                      ? 'bg-amber-100 text-amber-800'
                                      : nd.status === 'error'
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-neutral-200 text-neutral-600'
                                  }`}
                                >
                                  {nd.status}
                                </span>
                              </div>
                              <div className="mt-1 text-[10px] text-neutral-500 line-clamp-2">
                                {nd.summary}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {workflowStatus?.logs && workflowStatus.logs.length > 0 && (
                        <pre className="rounded-2xl bg-[#122217] text-[#D3E0C7] text-[11px] p-3.5 max-h-44 overflow-y-auto leading-relaxed">
                          {workflowStatus.logs.join('\n')}
                        </pre>
                      )}

                      {/* Recent Persisted Runs from SQLite */}
                      {recentRuns.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-800">
                            <History className="w-3.5 h-3.5 text-[#356B2B]" />
                            Recent Persisted Runs (Click to Inspect)
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                            {recentRuns.map((run) => (
                              <button
                                key={run.id}
                                type="button"
                                onClick={() => onSelectZone(run.zone_id)}
                                className={`text-left px-3 py-2 rounded-xl border text-[11px] transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                  run.zone_id === selectedZoneId
                                    ? 'bg-[#EEF4EC] border-[#356B2B]'
                                    : 'bg-white border-neutral-200 hover:bg-neutral-50'
                                }`}
                              >
                                <div className="truncate">
                                  <span className="font-bold text-neutral-900">#{run.id}</span>{' '}
                                  <span className="font-mono text-neutral-700">{run.zone_id}</span>
                                  <div className="text-[10px] text-neutral-500">
                                    {run.priority} · {run.trigger_type}
                                  </div>
                                </div>
                                <span className="text-[10px] font-semibold text-[#2A5622] shrink-0">
                                  {run.duration_ms ? `${(run.duration_ms / 1000).toFixed(1)}s` : run.status}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Strip */}
                <div className="pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-neutral-500">
                    {workflowStatus?.total_duration_ms
                      ? `Last multi-agent run: ${(workflowStatus.total_duration_ms / 1000).toFixed(1)}s`
                      : 'Powered by FieldShift FastAPI + SQLite + RF/DT'}
                  </span>
                  <a
                    href="https://www.spaceappschallenge.org/2026/challenges/adapting-farms-with-nasa-data/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-neutral-800 hover:text-[#356B2B]"
                  >
                    Official NASA Challenge Brief
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
