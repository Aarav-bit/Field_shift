import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  CloudRain,
  Cpu,
  Droplets,
  History,
  Info,
  Layers,
  Loader2,
  MapPin,
  Mountain,
  Play,
  RefreshCw,
  ShieldCheck,
  Sprout,
  ThermometerSun,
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

interface RotationExplorerProps {
  cities: CitySummary[];
  zones: ZoneSummary[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
  backendOnline: boolean;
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
}) => {
  const [selectedCity, setSelectedCity] = useState<string>('Meerut');
  const [priority, setPriority] = useState<BackendPriority | 'auto'>('auto');
  const [activeTab, setActiveTab] = useState<LabTab>('rotations');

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

  const handleToggleScheduler = async () => {
    try {
      const res = await fieldshiftApi.toggleScheduler();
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
      setErrorMsg(err instanceof Error ? err.message : 'Could not toggle scheduler');
    }
  };

  const handleBatchSync = async () => {
    if (runningPipeline) return;
    setErrorMsg(null);
    setBatchMessage(null);
    setRunningPipeline(true);
    try {
      const apiPrio = priority === 'auto' ? null : priority;
      const res = await fieldshiftApi.triggerCityBatchSync(selectedCity, 3, apiPrio);
      setBatchMessage(`Queued ${res.city} batch sync (${res.queued_zones.length} areas): ${res.queued_zones.join(', ')}`);
      startStatusPolling(selectedZoneId);
    } catch (err) {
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
      className="bg-[#F6F9F6] py-20 sm:py-24 px-5 sm:px-8 border-t border-neutral-200/70"
    >
      <div className="max-w-6xl mx-auto">
        {/* Header & Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-emerald-200 text-[11px] font-semibold uppercase tracking-wider text-[#469128] mb-3">
              <Sprout className="w-3.5 h-3.5" />
              {backendOnline
                ? 'Live Multi-Agent FastAPI + SQLite Backend'
                : 'Backend Offline — Start Uvicorn on Port 8000'}
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-neutral-950">
              FieldShift{' '}
              <span className="text-neutral-400">Zone 1 Intelligence Lab</span>
            </h2>
            <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
              Select any of the 11 cities and 245 agricultural areas in Zone 1 to inspect
              14-day NASA POWER & Open-Meteo telemetry trends, Sentinel-2 10m maps,
              ISRIC SoilGrids chemistry, ML stress diagnosis, and crop-rotation trade-offs.
            </p>
          </div>

          {backendOnline && (
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Select Zone 1 City"
                value={selectedCity}
                onChange={(e) => handleCityChange(e.target.value)}
                className="px-3.5 py-2.5 rounded-full bg-white border border-neutral-200 text-xs font-semibold text-neutral-800 focus:outline-none focus:border-[#53A532] cursor-pointer"
              >
                {cityNames.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>

              <select
                aria-label="Select Agricultural Area"
                value={selectedZoneId}
                onChange={(e) => onSelectZone(e.target.value)}
                className="px-3.5 py-2.5 rounded-full bg-white border border-neutral-200 text-xs font-semibold text-neutral-800 max-w-[260px] focus:outline-none focus:border-[#53A532] cursor-pointer"
              >
                {areasInCity.map((z) => (
                  <option key={z.zone_id} value={z.zone_id}>
                    {z.has_persisted_run ? '● ' : ''}
                    {z.area}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleRunWorkflow}
                disabled={runningPipeline || !selectedZoneId}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#53A532] hover:bg-[#469128] disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
              >
                {runningPipeline ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Running Agents...
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Execute Workflow
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mb-6 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!backendOnline ? (
          <div className="bg-white rounded-3xl border border-neutral-200 p-8 sm:p-10 text-center space-y-3 shadow-sm">
            <h3 className="text-lg font-bold text-neutral-950">
              FastAPI Backend Not Reachable at <code className="text-[#469128]">127.0.0.1:8000</code>
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 max-w-xl mx-auto">
              Start the FieldShift backend inside <code className="bg-neutral-100 px-1.5 py-0.5 rounded">E:\Space_App\fieldshift</code> to enable all 245 Zone 1 areas, Sentinel-2 10m heatmaps, RF/DT stress models, and live multi-agent orchestration:
            </p>
            <pre className="inline-block text-left text-xs bg-[#122217] text-emerald-200 px-4 py-3 rounded-2xl overflow-x-auto">
              python -m uvicorn phase2_backend.monitor_app:app --host 127.0.0.1 --port 8000
            </pre>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-neutral-200/80 shadow-[0_20px_60px_rgba(16,32,20,0.06)] overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Dark Emerald Panel: Zone Info, Telemetry, 14-Day Trend & Spatial Inspector */}
              <div className="lg:col-span-5 bg-[#122217] text-white p-6 sm:p-7 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-emerald-300/90 font-medium">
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

                  {/* Live Telemetry Grid */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/55 font-semibold">
                        <Droplets className="w-3.5 h-3.5 text-[#8CE667]" />
                        Root Wetness
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">
                        {latestTelemetry?.rootzone_wetness != null
                          ? `${(latestTelemetry.rootzone_wetness * 100).toFixed(1)}%`
                          : '—'}
                      </div>
                      <div className="text-[10px] text-white/50">
                        CWSI: {latestTelemetry?.cwsi != null ? latestTelemetry.cwsi.toFixed(2) : '—'}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/55 font-semibold">
                        <ThermometerSun className="w-3.5 h-3.5 text-amber-300" />
                        Temp / VPD
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">
                        {latestTelemetry
                          ? `${latestTelemetry.temp_max_C.toFixed(1)} °C`
                          : '—'}
                      </div>
                      <div className="text-[10px] text-white/50">
                        VPD: {latestTelemetry ? `${latestTelemetry.vpd_kpa.toFixed(2)} kPa` : '—'}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/55 font-semibold">
                        <Activity className="w-3.5 h-3.5 text-emerald-300" />
                        Sentinel-2 NDVI
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">
                        {heatmap?.summary?.mean_ndvi != null
                          ? heatmap.summary.mean_ndvi.toFixed(3)
                          : prediction?.ndvi_5yr_anomaly?.live_ndvi?.toFixed(3) ?? 'Run Pipeline'}
                      </div>
                      <div className="text-[10px] text-white/50 truncate">
                        {heatmap?.summary?.detected_field_state ?? '10m EPSG:3857'}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/55 font-semibold">
                        <CloudRain className="w-3.5 h-3.5 text-sky-300" />
                        ET₀ / Rain
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">
                        {latestTelemetry?.et0_fao_mm != null
                          ? `${latestTelemetry.et0_fao_mm.toFixed(1)} mm`
                          : '—'}
                      </div>
                      <div className="text-[10px] text-white/50">
                        Rain: {latestTelemetry ? `${latestTelemetry.rainfall_mm.toFixed(1)} mm` : '—'}
                      </div>
                    </div>
                  </div>

                  {/* Compact SoilGrids + DEM badge strip when persisted node data is loaded */}
                  {(surfSoil || demTerrain) && (
                    <div className="rounded-2xl bg-white/8 border border-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/80">
                      {surfSoil && (
                        <span>
                          <strong className="text-[#8CE667]">SoilGrids:</strong> pH {surfSoil.ph} · SOC{' '}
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
                  {loadingZoneData && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8CE667]" />}
                </div>
              </div>

              {/* Right White Panel: Priority Selector + Multi-Tab Intelligence Output */}
              <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                      Farmer Priority Optimization
                    </span>
                    {rotations?.priority_used && (
                      <span className="text-[11px] font-semibold text-[#469128]">
                        Active Engine Mode: {rotations.priority_used}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-6">
                    {PRIORITY_OPTIONS.map((p) => {
                      const active = priority === p.key;
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => setPriority(p.key)}
                          className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-[#53A532] border-[#53A532] text-white shadow-sm'
                              : 'bg-neutral-50 border-neutral-200/80 text-neutral-800 hover:bg-emerald-50/60'
                          }`}
                        >
                          <div
                            className={`text-[9px] font-semibold uppercase tracking-wider ${
                              active ? 'text-white/80' : 'text-[#53A532]'
                            }`}
                          >
                            {p.badge}
                          </div>
                          <div className="mt-0.5 text-[11px] font-bold leading-snug">
                            {p.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Section Tabs */}
                  <div className="flex flex-wrap gap-2 border-b border-neutral-200 pb-3 mb-5">
                    {(
                      [
                        { id: 'rotations', label: 'Crop Rotations' },
                        { id: 'stress', label: 'ML Stress, Soil & DEM' },
                        { id: 'advisory', label: 'AI Advisory & Hazards' },
                        { id: 'pipeline', label: 'Pipeline DAG & Runs' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === tab.id
                            ? 'bg-[#122217] text-white'
                            : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* TAB 1: CROP ROTATIONS */}
                  {activeTab === 'rotations' && (
                    <div className="space-y-4">
                      {rotations ? (
                        <>
                          <div className="rounded-2xl bg-[#FAFDF9] border border-emerald-200/70 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  suitability === 'SUITABLE'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : suitability === 'MODERATE RISK'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {suitability}
                              </span>
                              <span className="text-[11px] text-neutral-500">
                                {rotations.agent} · {rotations.latency_ms} ms
                              </span>
                            </div>
                            <p className="text-xs sm:text-[13px] text-neutral-800 leading-relaxed font-medium">
                              {rotations.farmer_verdict.plain_english_summary}
                            </p>
                            {rotations.farmer_verdict.soilgrids_note && (
                              <p className="mt-1.5 text-[11px] text-amber-700">
                                {rotations.farmer_verdict.soilgrids_note}
                              </p>
                            )}
                            <p className="mt-1.5 text-[11px] text-neutral-500">
                              {rotations.priority_rationale}
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {rotations.ranked_4_rotations.map((rot) => {
                              const isTopAlt = rot.rank === 2;
                              return (
                                <div
                                  key={`${rot.rank}-${rot.crop_rotation}`}
                                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                                    isTopAlt
                                      ? 'border-[#53A532] bg-emerald-50/40'
                                      : 'border-neutral-200/80 bg-white'
                                  }`}
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#469128]">
                                        #{rot.rank} · {rot.role}
                                      </span>
                                      {typeof rot.et_savings_pct === 'number' && rot.et_savings_pct > 0 && (
                                        <span className="px-2 py-0.5 rounded-full bg-[#53A532] text-white text-[10px] font-bold">
                                          -{rot.et_savings_pct}% Water ET
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-sm font-bold text-neutral-950">
                                      {rot.crop_rotation}
                                    </div>
                                    <p className="mt-1 text-[11px] text-neutral-500 leading-snug">
                                      {rot.why_suggested}
                                    </p>
                                  </div>

                                  <div className="space-y-1 text-[11px] text-neutral-600 pt-2 border-t border-neutral-100">
                                    <div>
                                      <strong className="text-neutral-800">Water:</strong> {rot.tradeoffs.water}
                                    </div>
                                    <div>
                                      <strong className="text-neutral-800">Soil N₂:</strong> {rot.tradeoffs.nitrogen_n2}
                                    </div>
                                    <div>
                                      <strong className="text-neutral-800">Pests:</strong> {rot.tradeoffs.pest_cycle}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Model Transparency & Local Review Gaps */}
                          {(meta || (rotations.data_gaps_and_local_review?.length ?? 0) > 0) && (
                            <div className="rounded-2xl bg-neutral-50 border border-neutral-200/80 p-4 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                                  <Info className="w-3.5 h-3.5 text-[#53A532]" />
                                  Model Transparency & Local Review
                                </span>
                                {meta?.rf_future_test_acc != null && (
                                  <span className="text-[11px] font-semibold text-[#469128]">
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
                              <div className="text-[10px] font-bold uppercase tracking-wider text-[#469128]">
                                Random Forest Biophysical Diagnosis
                              </div>
                              <div className="text-lg font-bold text-neutral-950 mt-0.5">
                                {stressDiag.predicted_driver}
                              </div>
                              <div className="text-[11px] text-neutral-500 mt-0.5">
                                {stressDiag.model_used} · {stressDiag.confidence_pct}% ({stressDiag.certainty_band})
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                Stress Index
                              </div>
                              <div className="text-2xl font-bold text-neutral-950">
                                {prediction.climate_stress_index_0_100}/100
                              </div>
                              <div className="text-[11px] text-[#469128] font-medium">
                                {prediction.irrigation_urgency}
                              </div>
                            </div>
                          </div>

                          {prediction.farmer_explanation_why?.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-xs font-bold text-neutral-800">
                                Decision Tree Threshold Reasons
                              </div>
                              <ul className="space-y-1.5">
                                {prediction.farmer_explanation_why.map((reason) => (
                                  <li
                                    key={reason}
                                    className="text-xs text-neutral-600 flex items-start gap-2 bg-neutral-50 rounded-xl px-3 py-2 border border-neutral-100"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#53A532] mt-0.5 shrink-0" />
                                    <span>{reason}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* SoilGrids + Copernicus DEM + Open-Meteo 14d Cards */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {soilgrids?.surface_0_5cm && (
                              <div className="rounded-2xl border border-neutral-200 p-3.5 bg-white space-y-1.5">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-900">
                                  <Layers className="w-3.5 h-3.5 text-[#53A532]" />
                                  ISRIC SoilGrids (250m)
                                </div>
                                <div className="text-[11px] text-neutral-600">
                                  0–5cm: pH <strong>{soilgrids.surface_0_5cm.ph}</strong> · SOC{' '}
                                  <strong>{soilgrids.surface_0_5cm.soil_organic_carbon_g_kg}</strong> g/kg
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
                                  <Mountain className="w-3.5 h-3.5 text-[#53A532]" />
                                  Copernicus 30m DEM
                                </div>
                                <div className="text-[11px] text-neutral-600">
                                  Elevation: <strong>{demTerrain.min_elevation_m}–{demTerrain.max_elevation_m} m</strong>
                                </div>
                                <div className="text-[11px] text-neutral-500">
                                  Relief drop: {demTerrain.relief_drop_m} m · Slope {demTerrain.mean_slope_deg}°
                                </div>
                              </div>
                            )}

                            {liveWeather && (
                              <div className="rounded-2xl border border-neutral-200 p-3.5 bg-white space-y-1.5">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-900">
                                  <CloudRain className="w-3.5 h-3.5 text-[#53A532]" />
                                  14-Day Weather Bridge
                                </div>
                                <div className="text-[11px] text-neutral-600">
                                  Rain Forecast: <strong>{liveWeather.forecast_rain_total_mm} mm</strong>
                                </div>
                                <div className="text-[11px] text-neutral-500">
                                  Heat days: {liveWeather.heat_alert_days} · Frost: {liveWeather.frost_alert_days} · Storms:{' '}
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
                                    Intra-Field 10m Quadrants
                                  </span>
                                  <span className="text-[11px] text-neutral-500">
                                    Weakest: <strong>{prediction.parcel_quadrant_diagnostics.weakest_zone}</strong>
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
                                          NDVI: <strong>{vals.mean_ndvi}</strong>
                                        </div>
                                        <div className="text-[11px] text-neutral-500">
                                          BSI: {vals.mean_bsi} · NDWI: {vals.mean_ndwi}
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
                              : 'bg-emerald-50/60 border-emerald-200 text-neutral-800'
                          }`}
                        >
                          <ShieldCheck className="w-5 h-5 text-[#469128] shrink-0 mt-0.5" />
                          <div className="space-y-1 text-xs">
                            <div className="font-bold">
                              Main Agent Audit: {mainAudit.overall_integrity} · Hazards:{' '}
                              {mainAudit.nearby_hazards?.alert_level ?? 'NONE'}
                            </div>
                            <p className="text-neutral-600">{mainAudit.nearby_hazards?.summary}</p>
                          </div>
                        </div>
                      )}

                      {advisory?.advisory ? (
                        <div className="rounded-2xl border border-neutral-200 p-4 sm:p-5 space-y-3 bg-[#FAFDF9]">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#122217]">
                              <Bot className="w-4 h-4 text-[#53A532]" />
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
                              <div className="pt-2 border-t border-emerald-200/60">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-[#469128] mb-2">
                                  7-Day Farmer Action Checklist
                                </div>
                                <ul className="space-y-1.5">
                                  {advisory.advisory.immediate_farmer_checklist.map((item) => (
                                    <li key={item} className="text-xs text-neutral-700 flex items-start gap-2">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-[#53A532] mt-0.5 shrink-0" />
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
                            className="px-3 py-1.5 rounded-full bg-white border border-neutral-200 hover:border-[#53A532] text-[11px] font-semibold text-neutral-800 cursor-pointer"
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
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-800">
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
                                      ? 'bg-emerald-100 text-emerald-800'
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
                        <pre className="rounded-2xl bg-[#122217] text-emerald-200 text-[11px] p-3.5 max-h-44 overflow-y-auto leading-relaxed">
                          {workflowStatus.logs.join('\n')}
                        </pre>
                      )}

                      {/* Recent Persisted Runs from SQLite */}
                      {recentRuns.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-800">
                            <History className="w-3.5 h-3.5 text-[#53A532]" />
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
                                    ? 'bg-emerald-50 border-[#53A532]'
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
                                <span className="text-[10px] font-semibold text-[#469128] shrink-0">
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
                    className="inline-flex items-center gap-1.5 font-semibold text-neutral-800 hover:text-[#53A532]"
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
