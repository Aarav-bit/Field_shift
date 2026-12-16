import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Crosshair,
  Droplets,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sprout,
  Sun,
  ThermometerSun,
  Wind,
  X,
} from 'lucide-react';
import {
  Agent2PredictionOutput,
  Agent4AdvisoryOutput,
  BackendPriority,
  CitySummary,
  DemTerrainOutput,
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
import { FARMER_COPY, FarmerCopy, FarmerLang, FarmerProfile } from '../i18n/farmerTranslations';
import {
  localizeAreaName,
  localizeCity,
  localizeCornerName,
  localizeCropRotation,
  localizeFieldState,
  localizeIrrigationUrgency,
  localizePriorityName,
  localizeRotationReason,
  localizeSoilTexture,
  localizeStressDriver,
  localizeTradeoffs,
  localizeWorkflowNodeMeta,
} from '../i18n/localizeDomainData';
import { LeftSidebarNav } from './LeftSidebarNav';
import { FarmerChatbot } from './FarmerChatbot';

interface FarmerDashboardProps {
  cities: CitySummary[];
  zones: ZoneSummary[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
  backendOnline: boolean;
  lang: FarmerLang;
  onChangeLang: (lang: FarmerLang) => void;
  farmerProfile: FarmerProfile | null;
  preferredPriority?: BackendPriority | 'auto';
  onOpenLogin: () => void;
  onOpenHome: () => void;
}

type LayerMode = 'ndvi' | 'bsi' | 'ndwi' | 'dem' | 's2rgb' | 'photo';
type ModalDrawer = 'none' | 'rotations' | 'search' | 'weather' | 'system';
type CornerId = 'FIELD' | 'NW' | 'NE' | 'SW' | 'SE';

const PRIORITY_KEYS: (BackendPriority | 'auto')[] = [
  'auto',
  'save_water',
  'soil_n2',
  'pest_break',
  'cash_income',
];

const CORNER_KEY_MAP: Record<Exclude<CornerId, 'FIELD'>, string> = {
  NW: 'North-West',
  NE: 'North-East',
  SW: 'South-West',
  SE: 'South-East',
};

function colorScale(val: number, min: number, max: number, mode: LayerMode): [number, number, number] {
  const t = Math.max(0, Math.min(1, (val - min) / (max - min || 1)));
  if (mode === 'ndwi') {
    return [Math.round(184 - 126 * t), Math.round(125 + 9 * t), Math.round(68 + 100 * t)];
  }
  if (mode === 'bsi') {
    return [Math.round(45 + 156 * t), Math.round(105 + 33 * t), Math.round(52 - 4 * t)];
  }
  if (mode === 'dem') {
    return [Math.round(46 + 152 * t), Math.round(92 + 92 * t), Math.round(145 - 65 * t)];
  }
  if (t < 0.5) {
    const k = t * 2;
    return [Math.round(185 + 19 * k), Math.round(75 + 103 * k), Math.round(58 + 8 * k)];
  }
  const k = (t - 0.5) * 2;
  return [Math.round(204 - 151 * k), Math.round(178 - 50 * k), Math.round(66 + 3 * k)];
}

function classifyPixel(mode: LayerMode, val: number, d: FarmerCopy['dashboard']): string {
  if (mode === 'ndvi') {
    if (val < 0.25) return d.bareStressed;
    if (val < 0.45) return d.moderateCover;
    return d.healthyCanopy;
  }
  if (mode === 'bsi') return val > 0.02 ? d.openSoil : d.vegetated;
  if (mode === 'ndwi') return val > 0.05 ? d.moist : d.moderateDry;
  return d.elevationM;
}

function stressBandLabel(score: number | null, d: FarmerCopy['dashboard']): { text: string; colorClass: string } {
  if (score === null) return { text: d.stressPending, colorClass: 'text-white/60' };
  if (score < 30) return { text: d.stressLow, colorClass: 'text-emerald-300' };
  if (score < 60) return { text: d.stressMedium, colorClass: 'text-amber-300' };
  return { text: d.stressHigh, colorClass: 'text-red-300' };
}

function getSegmentColor(fillRatio: number, segIdx: number, totalSegs: number): string {
  const segPos = (segIdx + 0.5) / totalSegs;
  if (segPos > fillRatio) return 'rgba(255,255,255,0.16)';
  if (segPos < 0.45) return '#3E8E35';
  if (segPos < 0.78) return '#D97706';
  return '#EF4444';
}

const CARD_SURFACE =
  'rounded-2xl bg-gradient-to-br from-white/[0.13] via-white/[0.06] to-white/[0.02] border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-md';
const SUBCARD_SURFACE =
  'rounded-xl bg-white/[0.05] border border-white/15';

export const FarmerDashboard: React.FC<FarmerDashboardProps> = ({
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
}) => {
  const [selectedCity, setSelectedCity] = useState<string>('Meerut');
  const [priority, setPriority] = useState<BackendPriority | 'auto'>(preferredPriority);
  const [drawer, setDrawer] = useState<ModalDrawer>('none');
  const [searchQuery, setSearchQuery] = useState('');

  // Spatial map states
  const [layerMode, setLayerMode] = useState<LayerMode>('ndvi');
  const [opacity, setOpacity] = useState<number>(64);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [selectedCorner, setSelectedCorner] = useState<CornerId>('FIELD');
  const [hoverText, setHoverText] = useState<string | null>(null);
  const [imgError, setImgError] = useState<boolean>(false);
  const [expandedMap, setExpandedMap] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pollRef = useRef<number | null>(null);
  const activeZoneLoadRef = useRef<string>(selectedZoneId);

  const copy = FARMER_COPY[lang] ?? FARMER_COPY.en;
  const d = copy.dashboard;

  useEffect(() => {
    setHoverText(null);
  }, [lang]);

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

  const [loadingZoneData, setLoadingZoneData] = useState(false);
  const [runningPipeline, setRunningPipeline] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [adminApiKey, setAdminApiKey] = useState<string>('');
  const [adminKeyPromptAction, setAdminKeyPromptAction] = useState<'scheduler' | 'batch' | null>(null);
  const [adminKeyInput, setAdminKeyInput] = useState<string>('');

  const selectedZone = useMemo(
    () => zones.find((z) => z.zone_id === selectedZoneId) ?? zones[0] ?? null,
    [zones, selectedZoneId]
  );

  useEffect(() => {
    if (selectedZone && selectedZone.city !== selectedCity) {
      setSelectedCity(selectedZone.city);
    }
  }, [selectedZone]);

  useEffect(() => {
    setImgError(false);
    setSelectedCorner('FIELD');
    if (heatmap && layerMode === 'photo') {
      setLayerMode('ndvi');
    }
  }, [selectedZoneId, heatmap]);

  const areasInCity = useMemo(() => {
    const filtered = zones.filter((z) => z.city === selectedCity);
    return filtered.length > 0 ? filtered : zones;
  }, [zones, selectedCity]);

  const cityNames = useMemo(() => {
    if (cities.length > 0) return cities.map((c) => c.city);
    return Array.from(new Set(zones.map((z) => z.city)));
  }, [cities, zones]);

  const filteredZonesSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return areasInCity;
    return zones.filter(
      (z) =>
        z.area.toLowerCase().includes(q) ||
        z.city.toLowerCase().includes(q) ||
        z.current_rotation.toLowerCase().includes(q)
    );
  }, [zones, areasInCity, searchQuery]);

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
    const [n2, n4, nm, nSoil, nDem] = await Promise.allSettled([
      fieldshiftApi.getWorkflowNode<Agent2PredictionOutput>('agent2_predict'),
      fieldshiftApi.getWorkflowNode<Agent4AdvisoryOutput>('agent4_ollama'),
      fieldshiftApi.getWorkflowNode<MainAgentOutput>('main_agent'),
      fieldshiftApi.getWorkflowNode<SoilGridsOutput>('soilgrids'),
      fieldshiftApi.getWorkflowNode<DemTerrainOutput>('dem_terrain'),
    ]);

    setPrediction(n2.status === 'fulfilled' ? n2.value.output : null);
    setAdvisory(n4.status === 'fulfilled' ? n4.value.output : null);
    setMainAudit(nm.status === 'fulfilled' ? nm.value.output : null);
    setSoilgrids(nSoil.status === 'fulfilled' ? nSoil.value.output : null);
    setDemTerrain(nDem.status === 'fulfilled' ? nDem.value.output : null);
  };

  const clearNodePayloads = () => {
    setPrediction(null);
    setAdvisory(null);
    setMainAudit(null);
    setSoilgrids(null);
    setDemTerrain(null);
  };

  const loadZoneBundle = async (
    zoneId: string,
    prio: BackendPriority | 'auto',
    forceHeatmap = false
  ) => {
    if (!backendOnline || !zoneId) return;
    activeZoneLoadRef.current = zoneId;
    setLoadingZoneData(true);
    setErrorMsg(null);
    const apiPrio = prio === 'auto' ? null : prio;
    const zoneMeta = zones.find((z) => z.zone_id === zoneId);
    const shouldFetchHeatmap = forceHeatmap || !zoneMeta || zoneMeta.has_persisted_run;

    try {
      const [teleRes, rotRes, hmRes, stRes] = await Promise.allSettled([
        fieldshiftApi.getZoneTelemetry(zoneId, 45),
        fieldshiftApi.getZoneRotations(zoneId, apiPrio),
        shouldFetchHeatmap
          ? fieldshiftApi.getZoneHeatmap(zoneId)
          : Promise.resolve<ZoneHeatmapResponse | null>(null),
        fieldshiftApi.getWorkflowStatus(zoneId),
      ]);
      if (activeZoneLoadRef.current !== zoneId) return;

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
      if (activeZoneLoadRef.current !== zoneId) return;
      await loadRecentRuns();
    } catch (err) {
      if (activeZoneLoadRef.current === zoneId) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load field data');
      }
    } finally {
      if (activeZoneLoadRef.current === zoneId) {
        setLoadingZoneData(false);
      }
    }
  };

  useEffect(() => {
    if (backendOnline && selectedZoneId) {
      void loadZoneBundle(selectedZoneId, priority);
    }
  }, [backendOnline, selectedZoneId]);

  useEffect(() => {
    if (!backendOnline || !selectedZoneId) return;
    const reqZone = selectedZoneId;
    const apiPrio = priority === 'auto' ? null : priority;
    void fieldshiftApi
      .getZoneRotations(reqZone, apiPrio)
      .then((res) => {
        if (activeZoneLoadRef.current === reqZone) {
          setRotations(res);
        }
      })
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
            await loadZoneBundle(zoneIdToReload, priority, true);
            await loadNodePayloads();
          } else if (st.status === 'error') {
            setErrorMsg('Live field check reported an error. Open System Feeds to inspect.');
          }
        }
      } catch (err) {
        if (pollRef.current !== null) {
          window.clearInterval(pollRef.current);
          pollRef.current = null;
        }
        setRunningPipeline(false);
        setErrorMsg(err instanceof Error ? err.message : 'Status polling failed');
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

    try {
      const apiPrio = priority === 'auto' ? null : priority;
      await fieldshiftApi.triggerWorkflowRun(selectedZoneId, apiPrio);
      startStatusPolling(selectedZoneId);
    } catch (err) {
      setRunningPipeline(false);
      setErrorMsg(err instanceof Error ? err.message : 'Could not trigger live check');
    }
  };

  const executeSchedulerToggle = async (key: string) => {
    try {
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

  const executeBatchSync = async (key: string) => {
    if (runningPipeline) return;
    setErrorMsg(null);
    setBatchMessage(null);
    setRunningPipeline(true);
    try {
      const apiPrio = priority === 'auto' ? null : priority;
      const res = await fieldshiftApi.triggerCityBatchSync(selectedCity, 3, apiPrio, key);
      setBatchMessage(
        lang === 'hi'
          ? `${localizedCityName} सिंक कतारबद्ध (${res.queued_zones.length} क्षेत्र)`
          : `Queued ${res.city} sync (${res.queued_zones.length} areas): ${res.queued_zones.join(', ')}`
      );
      startStatusPolling(selectedZoneId);
    } catch (err) {
      setAdminApiKey('');
      setRunningPipeline(false);
      setErrorMsg(err instanceof Error ? err.message : 'Batch sync failed');
    }
  };

  const handleToggleScheduler = () => {
    if (!adminApiKey) {
      setAdminKeyPromptAction('scheduler');
      return;
    }
    void executeSchedulerToggle(adminApiKey);
  };

  const handleBatchSync = () => {
    if (runningPipeline) return;
    if (!adminApiKey) {
      setAdminKeyPromptAction('batch');
      return;
    }
    void executeBatchSync(adminApiKey);
  };

  const submitAdminKeyPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = adminKeyInput.trim();
    if (!cleaned || !adminKeyPromptAction) return;
    const action = adminKeyPromptAction;
    setAdminApiKey(cleaned);
    setAdminKeyInput('');
    setAdminKeyPromptAction(null);
    if (action === 'scheduler') {
      void executeSchedulerToggle(cleaned);
    } else {
      void executeBatchSync(cleaned);
    }
  };

  // Raster config + canvas painting
  const layerConfig = useMemo(() => {
    if (!heatmap) return null;
    const configs: Record<
      Exclude<LayerMode, 's2rgb' | 'photo'>,
      {
        label: string;
        matrix: (number | null)[][] | undefined;
        min: number;
        max: number;
        gradient: string;
      }
    > = {
      ndvi: {
        label: d.cropHealthLayer,
        matrix: heatmap.grids?.ndvi,
        min: 0.0,
        max: 0.85,
        gradient: 'linear-gradient(180deg, #4AB848, #D2A634, #C84534)',
      },
      bsi: {
        label: d.bareSoilLayer,
        matrix: heatmap.grids?.bsi,
        min: -0.3,
        max: 0.35,
        gradient: 'linear-gradient(180deg, #C98A30, #8E8736, #2D6934)',
      },
      ndwi: {
        label: d.wetnessLayer,
        matrix: heatmap.grids?.ndwi,
        min: -0.4,
        max: 0.4,
        gradient: 'linear-gradient(180deg, #3A86A8, #6C988C, #B87D44)',
      },
      dem: {
        label: d.demSlopeLayer,
        matrix: heatmap.elevation?.elevation_grid,
        min: heatmap.elevation?.min_elevation_m ?? 200,
        max: heatmap.elevation?.max_elevation_m ?? 230,
        gradient: 'linear-gradient(180deg, #E6DC5A, #829B7D, #1E5AA0)',
      },
    };
    return configs;
  }, [heatmap, d]);

  const activeRaster =
    layerConfig && layerMode !== 's2rgb' && layerMode !== 'photo' ? layerConfig[layerMode] : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!activeRaster || !activeRaster.matrix || activeRaster.matrix.length === 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const matrix = activeRaster.matrix;
    const rows = matrix.length;
    const cols = matrix[0]?.length ?? 0;
    if (!cols) return;

    canvas.width = cols * 4;
    canvas.height = rows * 4;

    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;

    const imgData = offCtx.createImageData(cols, rows);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const val = matrix[r][c];
        const idx = (r * cols + c) * 4;
        if (val === null || val === undefined || Number.isNaN(val)) {
          imgData.data[idx] = 0;
          imgData.data[idx + 1] = 0;
          imgData.data[idx + 2] = 0;
          imgData.data[idx + 3] = 0;
        } else {
          const [cr, cg, cb] = colorScale(val, activeRaster.min, activeRaster.max, layerMode);
          imgData.data[idx] = cr;
          imgData.data[idx + 1] = cg;
          imgData.data[idx + 2] = cb;
          imgData.data[idx + 3] = 228;
        }
      }
    }
    offCtx.putImageData(imgData, 0, 0);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  }, [activeRaster, layerMode]);

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!activeRaster?.matrix?.length) {
      setHoverText(layerMode === 's2rgb' ? d.rgbHoverNote : d.photoHoverNote);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const rows = activeRaster.matrix.length;
    const cols = activeRaster.matrix[0].length;
    const cIdx = Math.max(0, Math.min(cols - 1, Math.floor(((e.clientX - rect.left) / rect.width) * cols)));
    const rIdx = Math.max(0, Math.min(rows - 1, Math.floor(((e.clientY - rect.top) / rect.height) * rows)));
    const val = activeRaster.matrix[rIdx][cIdx];
    if (val === null || val === undefined) {
      setHoverText(`${activeRaster.label}: ${d.cloudMask}`);
      return;
    }
    if (layerMode === 'ndvi') {
      const greenPct = Math.round(Math.max(0, Math.min(1, val)) * 100);
      setHoverText(`${classifyPixel(layerMode, val, d)} (${greenPct}% ${d.greennessWord})`);
      return;
    }
    if (layerMode === 'dem') {
      setHoverText(`${d.elevationM}: ${Math.round(val)} m`);
      return;
    }
    setHoverText(`${activeRaster.label}: ${classifyPixel(layerMode, val, d)}`);
  };

  // Real derived metrics anchored cleanly to Today
  const todayIso = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  const latestTelemetry = useMemo(() => {
    if (telemetry.length === 0) return null;
    const exactToday = telemetry.find((r) => r.date === todayIso);
    if (exactToday) return exactToday;
    for (let i = telemetry.length - 1; i >= 0; i -= 1) {
      if (telemetry[i].date <= todayIso) return telemetry[i];
    }
    return telemetry[0];
  }, [telemetry, todayIso]);

  const recent14 = useMemo(() => {
    const upcoming = telemetry.filter((r) => r.date >= todayIso);
    if (upcoming.length > 0) return upcoming.slice(0, 14);
    return telemetry.slice(-14);
  }, [telemetry, todayIso]);

  const totalRain14d = recent14.reduce((acc, r) => acc + (r.rainfall_mm || 0), 0);

  const latestMoistureRecord = useMemo(() => {
    for (let i = telemetry.length - 1; i >= 0; i -= 1) {
      if (telemetry[i].rootzone_wetness != null) return telemetry[i];
    }
    return null;
  }, [telemetry]);

  const wetnessPct =
    latestMoistureRecord?.rootzone_wetness != null
      ? Math.round(latestMoistureRecord.rootzone_wetness * 100)
      : null;

  const latestRealCwsi =
    latestTelemetry?.cwsi ??
    latestMoistureRecord?.cwsi ??
    prediction?.forecast_14d_stress?.estimated_cwsi ??
    null;

  const stressIndex =
    prediction?.climate_stress_index_0_100 != null
      ? Math.round(prediction.climate_stress_index_0_100)
      : latestRealCwsi != null
        ? Math.round(latestRealCwsi * 100)
        : null;
  const stressMeta = stressBandLabel(stressIndex, d);

  const fieldStateText = localizeFieldState(
    heatmap?.summary?.detected_field_state ?? 'Active Monitoring',
    lang
  );

  const soilPh = soilgrids?.rootzone_15_30cm?.ph ?? soilgrids?.surface_0_5cm?.ph ?? null;
  const soilSoc =
    soilgrids?.rootzone_15_30cm?.soil_organic_carbon_g_kg ??
    soilgrids?.surface_0_5cm?.soil_organic_carbon_g_kg ??
    null;
  const slopeDeg = demTerrain?.mean_slope_deg ?? null;

  const rankedCrops = rotations?.ranked_4_rotations ?? [];
  const bestSwitch = rankedCrops.length > 1 ? rankedCrops[1] : rankedCrops[0] ?? null;

  const quadrantStats = prediction?.parcel_quadrant_diagnostics?.quadrants;
  const selectedCornerData =
    selectedCorner !== 'FIELD' && quadrantStats
      ? quadrantStats[CORNER_KEY_MAP[selectedCorner]] ?? quadrantStats[selectedCorner] ?? null
      : null;

  const highHazardAlert =
    mainAudit?.nearby_hazards?.show_hazard_banner || advisory?.show_hazard_banner;

  const soilTrendRecords = useMemo(() => {
    const withMoisture = telemetry.filter((r) => r.rootzone_wetness != null && r.date <= todayIso);
    if (withMoisture.length >= 2) return withMoisture.slice(-14);
    const upToToday = telemetry.filter((r) => r.date <= todayIso);
    if (upToToday.length >= 2) return upToToday.slice(-14);
    return telemetry.slice(-14);
  }, [telemetry, todayIso]);

  const soilChart = useMemo(() => {
    if (soilTrendRecords.length === 0) return null;
    const w = 620;
    const h = 200;
    const padL = 44;
    const padR = 16;
    const padT = 16;
    const padB = 30;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const pts = soilTrendRecords.map((r, i) => {
      const pct = Math.max(
        0,
        Math.min(100, Math.round((r.rootzone_wetness ?? 0.45) * 100))
      );
      const x =
        soilTrendRecords.length === 1
          ? padL + plotW / 2
          : padL + (i / (soilTrendRecords.length - 1)) * plotW;
      const y = padT + (1 - pct / 100) * plotH;
      return {
        x,
        y,
        pct,
        rain: r.rainfall_mm || 0,
        dateLabel: r.date.slice(5),
      };
    });

    const linePath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      pts.length > 1
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
        : '';
    const dryLineY = padT + (1 - 35 / 100) * plotH;
    const maxRain = Math.max(10, ...pts.map((p) => p.rain));

    return { w, h, padL, padR, padT, plotW, plotH, pts, linePath, areaPath, dryLineY, maxRain };
  }, [soilTrendRecords]);

  const aerialUrl = fieldshiftApi.getAerialPhotoUrl(selectedZoneId);
  const photoSrc =
    layerMode === 's2rgb' && heatmap
      ? fieldshiftApi.getSentinelRgbUrl(selectedZoneId)
      : aerialUrl;

  const cols = heatmap?.grid_shape?.[1] ?? 78;
  const rows = heatmap?.grid_shape?.[0] ?? 76;

  const localizedAreaName = localizeAreaName(
    selectedZone?.area ?? 'Daurala Sugar Basin Central',
    lang
  );
  const localizedCityName = localizeCity(selectedZone?.city ?? selectedCity, lang);
  const localizedTehsilName = selectedZone
    ? localizeAreaName(selectedZone.tehsil, lang)
    : '';
  const unitMm = lang === 'hi' ? 'मिमी' : 'mm';

  const currentCropLabel = localizeCropRotation(
    selectedZone?.current_rotation ?? 'Sugarcane / Wheat',
    lang
  )
    .split('->')
    .map((s) => s.trim())
    .join(' · ');

  const bestCropLabel = bestSwitch
    ? localizeCropRotation(bestSwitch.crop_rotation, lang)
        .split('->')
        .map((s) => s.trim())
        .join(' · ')
    : null;

  const weakestZoneKey = prediction?.parcel_quadrant_diagnostics?.weakest_zone;
  const weakestZoneLabel = weakestZoneKey ? localizeCornerName(weakestZoneKey, lang) : null;
  const weakestStat =
    weakestZoneKey && quadrantStats
      ? quadrantStats[weakestZoneKey] ??
        quadrantStats[
          (Object.keys(CORNER_KEY_MAP) as Exclude<CornerId, 'FIELD'>[]).find(
            (k) => CORNER_KEY_MAP[k] === weakestZoneKey
          ) ?? ''
        ]
      : null;

  const alertItems = useMemo(() => {
    const items: {
      level: 'critical' | 'warning' | 'info' | 'good';
      title: string;
      desc: string;
      tag: string;
    }[] = [];

    if (!backendOnline) {
      items.push({
        level: 'critical',
        title: lang === 'hi' ? 'सर्वर बंद है' : 'Live Data Offline',
        desc: d.backendOfflineMsg,
        tag: lang === 'hi' ? 'त्रुटि' : 'Error',
      });
    }
    if (errorMsg) {
      items.push({
        level: 'critical',
        title: lang === 'hi' ? 'डेटा लोड करने में समस्या' : 'Could Not Load Some Data',
        desc: errorMsg,
        tag: lang === 'hi' ? 'त्रुटि' : 'Error',
      });
    }
    if (highHazardAlert) {
      items.push({
        level: 'critical',
        title: d.severeHazardTitle,
        desc: mainAudit?.nearby_hazards?.summary || (lang === 'hi' ? 'खेत के पास मौसम चेतावनी है।' : 'Weather alert reported near your farm.'),
        tag: lang === 'hi' ? 'तुरंत देखें' : 'Urgent',
      });
    }

    if (wetnessPct != null && wetnessPct < 40) {
      items.push({
        level: 'critical',
        title: lang === 'hi' ? `मिट्टी सूख रही है (${wetnessPct}%)` : `Low Soil Moisture (${wetnessPct}%)`,
        desc:
          lang === 'hi'
            ? 'पौधों को पानी की जरूरत है — जल्द सिंचाई करें।'
            : 'Soil is dry. Plan watering soon so crops do not face stress.',
        tag: d.priorityTag,
      });
    } else if (wetnessPct != null && wetnessPct < 50) {
      items.push({
        level: 'warning',
        title: lang === 'hi' ? `मिट्टी की नमी मध्यम है (${wetnessPct}%)` : `Soil Moisture at ${wetnessPct}%`,
        desc:
          lang === 'hi'
            ? 'अभी नमी ठीक है, लेकिन अगले 2-3 दिन में सिंचाई की जांच करें।'
            : 'Moisture is okay today, check again before your next watering.',
        tag: d.priorityTag,
      });
    } else if (wetnessPct != null) {
      items.push({
        level: 'good',
        title: lang === 'hi' ? `मिट्टी में अच्छी नमी है (${wetnessPct}%)` : `Soil Moisture is Good (${wetnessPct}%)`,
        desc:
          lang === 'hi'
            ? 'आज सिंचाई की तुरंत जरूरत नहीं है।'
            : 'Enough water in the soil — no urgent watering needed today.',
        tag: d.healthyLegend,
      });
    }

    if (weakestZoneLabel) {
      const wGreen = weakestStat ? `${Math.round(weakestStat.mean_ndvi * 100)}%` : null;
      items.push({
        level: 'warning',
        title:
          lang === 'hi'
            ? `${weakestZoneLabel} कोने में फसल कमजोर है`
            : `${weakestZoneLabel} Corner Needs Attention`,
        desc:
          lang === 'hi'
            ? `सबसे पहले इस कोने को जाकर देखें${wGreen ? ` (हरियाली ${wGreen})` : ''}।`
            : `Walk and check this corner first${wGreen ? ` (${wGreen} greenness)` : ''}.`,
        tag: d.cornerCareTag,
      });
    }

    if (bestCropLabel) {
      const savingsNote =
        bestSwitch?.et_savings_pct && bestSwitch.et_savings_pct > 0
          ? lang === 'hi'
            ? `इससे लगभग ${bestSwitch.et_savings_pct.toFixed(0)}% पानी बचेगा।`
            : `Saves about ${bestSwitch.et_savings_pct.toFixed(0)}% water next season.`
          : lang === 'hi'
            ? 'आपके चुने लक्ष्य के अनुसार सबसे अच्छा विकल्प।'
            : `Best match for your "${localizePriorityName(priority, lang)}" goal.`;
      items.push({
        level: 'info',
        title:
          lang === 'hi'
            ? `अगली फसल बदलाव: ${bestCropLabel}`
            : `Next Crop Shift: ${bestCropLabel}`,
        desc: savingsNote,
        tag: d.planTag,
      });
    }

    return items;
  }, [
    backendOnline,
    errorMsg,
    highHazardAlert,
    mainAudit,
    wetnessPct,
    weakestZoneLabel,
    weakestStat,
    bestCropLabel,
    bestSwitch,
    priority,
    lang,
    d,
  ]);

  const moistureStatusText =
    wetnessPct == null
      ? loadingZoneData
        ? '...'
        : '--'
      : wetnessPct < 40
        ? d.moistureLow
        : wetnessPct > 75
          ? d.moistureHigh
          : d.moistureGood;

  const moistureStatusColor =
    wetnessPct == null
      ? 'text-white/60'
      : wetnessPct < 40
        ? 'text-red-300'
        : 'text-emerald-300';

  const forecast5Days = useMemo(() => {
    const days = recent14.slice(0, 5);
    const fmt = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-US', { weekday: 'short' });
    return days.map((r) => ({
      date: r.date,
      dayName: fmt.format(new Date(`${r.date}T00:00:00`)),
      maxC: Math.round(r.temp_max_C),
      minC: Math.round(r.temp_min_C),
      rainMm: r.rainfall_mm || 0,
    }));
  }, [recent14, lang]);

  return (
    <div className="relative min-h-screen bg-[#1D2818] text-white flex flex-col lg:pl-[60px] overflow-x-hidden">
      {/* HOMEPAGE GREEN BOTANICAL BACKDROP */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src="/images/hero-aerial-crops.jpg"
          alt=""
          className="w-full h-full object-cover object-center scale-[1.05] blur-[6px]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(42, 58, 25, 0.56) 0%, rgba(16, 26, 14, 0.84) 100%)',
          }}
        />
      </div>

      {/* LEFT SIDE NAVBAR */}
      <LeftSidebarNav
        fixedOnDesktop
        currentView="dashboard"
        lang={lang}
        backendOnline={backendOnline}
        farmerProfile={farmerProfile}
        onNavigateHome={onOpenHome}
        onNavigateDashboard={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onChangeLang={onChangeLang}
        onOpenProfile={onOpenLogin}
      />

      {/* CENTERED MINIMAL GLASSMORPHISM DASHBOARD */}
      <main className="relative z-10 flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 max-w-[1360px] mx-auto w-full">
        <div className="rounded-[24px] bg-gradient-to-br from-[#344225]/58 via-[#26321B]/64 to-[#1A2413]/72 backdrop-blur-2xl border border-white/20 shadow-[0_32px_90px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.22)] p-4 sm:p-5 space-y-4">
        {/* TOP HEADER BAR */}
        <header className={`${CARD_SURFACE} px-4 py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3`}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-white tracking-tight">
                {localizedAreaName}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-xs font-medium text-emerald-200">
                {currentCropLabel}
              </span>
            </div>
            <p className="text-[13px] text-white/65 mt-0.5">
              {selectedZone
                ? `${localizedCityName}, ${localizedTehsilName}`
                : `${localizedCityName} · ${copy.heroBento.zoneReadyTitlePrefix} 1`}{' '}
              · {d.updatedLabel}: <span className="text-white/90 font-medium">{latestTelemetry?.date ?? '--'}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawer('search')}
              className="h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-[13px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-white/70" />
              <span>{d.changeVillageBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleRunWorkflow}
              disabled={!backendOnline || runningPipeline}
              className="h-9 px-4 rounded-xl bg-[#356B2B] hover:bg-[#3F7D33] border border-white/20 disabled:bg-white/10 disabled:text-white/40 text-[13px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {runningPipeline ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{d.syncingBtn}</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{d.runCheckBtn}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDrawer('system')}
              title={d.tooltipSystemFeeds}
              aria-label={d.tooltipSystemFeeds}
              className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white/85 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <Activity className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* TOP ERROR / OFFLINE BANNER */}
        {(!backendOnline || errorMsg || highHazardAlert) && (
          <div className="rounded-xl bg-red-500/15 border border-red-400/35 px-4 py-3 flex items-start justify-between gap-3 backdrop-blur-md">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
              <div>
                <div className="text-[13px] font-semibold text-red-100">
                  {!backendOnline
                    ? lang === 'hi'
                      ? 'लाइव डेटा सर्वर बंद है'
                      : 'Live Server Offline'
                    : errorMsg
                      ? lang === 'hi'
                        ? 'डेटा लोड त्रुटि'
                        : 'Data Error'
                      : d.severeHazardTitle}
                </div>
                <p className="text-[13px] text-red-200/90 mt-0.5">
                  {!backendOnline
                    ? d.backendOfflineMsg
                    : errorMsg || mainAudit?.nearby_hazards?.summary}
                </p>
              </div>
            </div>
            {errorMsg && (
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                aria-label="Dismiss error"
                className="p-1 rounded-lg text-red-200 hover:bg-red-500/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* ROW 1: 4 MINIMAL KPI CARDS */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {/* Card 1: Main Goal & Crop Shift Need */}
          <button
            type="button"
            onClick={() => setDrawer('rotations')}
            className={`${CARD_SURFACE} hover:border-emerald-300/50 p-3.5 text-left flex items-center gap-3 cursor-pointer transition-colors`}
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
              <Sprout className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-white/65">
                {d.goalLabel} · {localizePriorityName(priority, lang)}
              </div>
              <div className="text-[15px] font-semibold text-white mt-0.5 truncate">
                {bestCropLabel ?? currentCropLabel}
              </div>
              <div className="text-xs font-medium text-emerald-300 mt-0.5">
                {bestSwitch?.et_savings_pct && bestSwitch.et_savings_pct > 0
                  ? lang === 'hi'
                    ? `${bestSwitch.et_savings_pct.toFixed(0)}% पानी की बचत`
                    : `Saves ${bestSwitch.et_savings_pct.toFixed(0)}% water`
                  : bestSwitch
                    ? `${bestSwitch.evidence.healthy_days_pct.toFixed(0)}${d.healthyDaysSuffix}`
                    : d.recommendedCropLabel}
              </div>
            </div>
          </button>

          {/* Card 2: Soil Moisture */}
          <div className={`${CARD_SURFACE} p-3.5 flex items-center gap-3`}>
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-300 flex items-center justify-center shrink-0">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-white/65">{d.soilMoisture}</div>
              <div className="text-xl font-semibold text-white tabular-nums mt-0.5">
                {wetnessPct !== null ? `${wetnessPct}%` : loadingZoneData ? '...' : '--'}
              </div>
              <div className={`text-xs font-medium mt-0.5 ${moistureStatusColor}`}>
                {moistureStatusText}
              </div>
            </div>
          </div>

          {/* Card 3: Crop Stress / Health */}
          <div className={`${CARD_SURFACE} p-3.5 flex items-center gap-3`}>
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                stressIndex != null && stressIndex >= 60
                  ? 'bg-red-500/15 border-red-400/30 text-red-300'
                  : stressIndex != null && stressIndex >= 30
                    ? 'bg-amber-500/15 border-amber-400/30 text-amber-300'
                    : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-white/65">{d.cropStressIndex}</div>
              <div className={`text-base font-semibold mt-0.5 ${stressMeta.colorClass}`}>
                {stressMeta.text}
              </div>
              <div className="text-xs text-white/65 mt-0.5 truncate">
                {prediction?.stress_diagnosis?.predicted_driver
                  ? localizeStressDriver(prediction.stress_diagnosis.predicted_driver, lang)
                  : fieldStateText}
              </div>
            </div>
          </div>

          {/* Card 4: Temperature & Rain */}
          <div className={`${CARD_SURFACE} p-3.5 flex items-center gap-3`}>
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
              <ThermometerSun className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-white/65">{d.temperature}</div>
              <div className="text-xl font-semibold text-white tabular-nums mt-0.5">
                {latestTelemetry ? `${Math.round(latestTelemetry.temp_max_C)}°C` : '--'}
              </div>
              <div className="text-xs text-white/65 mt-0.5 tabular-nums">
                {d.minTempLabel} {latestTelemetry ? `${Math.round(latestTelemetry.temp_min_C)}°C` : '--'} ·{' '}
                {totalRain14d.toFixed(0)} {unitMm} {d.rainUnit}
              </div>
            </div>
          </div>
        </section>

        {/* ROW 2: SOIL MOISTURE GRAPH + ALERTS & WHAT TO DO */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* LEFT: AREA SOIL MOISTURE GRAPH */}
          <div className={`lg:col-span-7 ${CARD_SURFACE} p-4 flex flex-col justify-between space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2.5">
              <div>
                <h2 className="text-sm font-semibold text-white">{d.soilTrendTitle}</h2>
                <p className="text-xs text-white/65 mt-0.5">
                  {localizedAreaName} ({localizedCityName})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-200 font-medium border border-sky-400/30">
                  {d.soilMoisture}: {wetnessPct !== null ? `${wetnessPct}%` : '--'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/10 text-white/85 font-medium border border-white/20">
                  {d.waterNeed}:{' '}
                  {latestTelemetry?.et0_fao_mm != null
                    ? `${latestTelemetry.et0_fao_mm.toFixed(1)} ${d.perDayUnit}`
                    : '--'}
                </span>
              </div>
            </div>

            {soilChart ? (
              <div className="space-y-2">
                <svg
                  viewBox={`0 0 ${soilChart.w} ${soilChart.h}`}
                  className="w-full h-48 overflow-visible"
                  role="img"
                  aria-label={d.soilTrendTitle}
                >
                  <defs>
                    <linearGradient id="soilMoistureFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {[0, 25, 50, 75, 100].map((tick) => {
                    const y = soilChart.padT + (1 - tick / 100) * soilChart.plotH;
                    return (
                      <g key={tick}>
                        <line
                          x1={soilChart.padL}
                          x2={soilChart.w - soilChart.padR}
                          y1={y}
                          y2={y}
                          stroke="rgba(255,255,255,0.12)"
                          strokeWidth="1"
                        />
                        <text
                          x={soilChart.padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          fill="rgba(255,255,255,0.65)"
                          fontSize="12"
                          fontWeight="500"
                        >
                          {tick}%
                        </text>
                      </g>
                    );
                  })}

                  {/* 35% Dry Threshold Line */}
                  <line
                    x1={soilChart.padL}
                    x2={soilChart.w - soilChart.padR}
                    y1={soilChart.dryLineY}
                    y2={soilChart.dryLineY}
                    stroke="#F87171"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />

                  {/* Rain bars */}
                  {soilChart.pts.map((p, idx) => {
                    if (p.rain <= 0) return null;
                    const barH = Math.min(soilChart.plotH * 0.45, (p.rain / soilChart.maxRain) * soilChart.plotH * 0.45);
                    return (
                      <rect
                        key={`rain-${idx}`}
                        x={p.x - 5}
                        y={soilChart.padT + soilChart.plotH - barH}
                        width={10}
                        height={barH}
                        rx={2}
                        fill="#38BDF8"
                        opacity={0.55}
                      />
                    );
                  })}

                  {/* Moisture Area & Line */}
                  {soilChart.areaPath && (
                    <path d={soilChart.areaPath} fill="url(#soilMoistureFill)" />
                  )}
                  <path
                    d={soilChart.linePath}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Data Points & X-axis Date Labels */}
                  {soilChart.pts.map((p, idx) => {
                    const showLabel =
                      idx === 0 ||
                      idx === soilChart.pts.length - 1 ||
                      idx === Math.floor(soilChart.pts.length / 2);
                    return (
                      <g key={idx}>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={idx === soilChart.pts.length - 1 ? 5 : 3.5}
                          fill={p.pct < 35 ? '#F87171' : '#38BDF8'}
                          stroke="#1D2818"
                          strokeWidth="2"
                        >
                          <title>{`${p.dateLabel}: ${p.pct}% · ${p.rain.toFixed(1)} ${unitMm}`}</title>
                        </circle>
                        {showLabel && (
                          <text
                            x={p.x}
                            y={soilChart.h - 6}
                            textAnchor="middle"
                            fill="rgba(255,255,255,0.65)"
                            fontSize="12"
                            fontWeight="500"
                          >
                            {p.dateLabel}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                <div className="flex flex-wrap items-center gap-4 text-xs text-white/65 pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                    {d.soilMoisture} (%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 border-t-2 border-dashed border-red-400 inline-block" />
                    {d.dryLineLabel}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sky-400/70 inline-block" />
                    {d.rainUnit} ({unitMm})
                  </span>
                </div>
              </div>
            ) : (
              <div className={`h-48 ${SUBCARD_SURFACE} border-dashed flex items-center justify-center text-[13px] text-white/65 px-4 text-center`}>
                {loadingZoneData
                  ? lang === 'hi'
                    ? 'मिट्टी का ग्राफ लोड हो रहा है...'
                    : 'Loading soil moisture graph...'
                  : d.runCheckPrompt + ' ' + localizedAreaName}
              </div>
            )}
          </div>

          {/* RIGHT: ALERTS & WHAT TO DO NOW */}
          <div className={`lg:col-span-5 ${CARD_SURFACE} p-4 flex flex-col justify-between space-y-3`}>
            <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
              <h2 className="text-sm font-semibold text-white">{d.alertsTitle}</h2>
              <button
                type="button"
                onClick={() => setDrawer('weather')}
                className="text-xs font-medium text-emerald-300 hover:underline cursor-pointer"
              >
                {lang === 'hi' ? 'पूरी रिपोर्ट →' : 'View Details →'}
              </button>
            </div>

            <div className="space-y-2.5 flex-1">
              {alertItems.map((item, idx) => {
                const badgeStyle =
                  item.level === 'critical'
                    ? 'bg-red-500/15 text-red-300 border-red-400/30'
                    : item.level === 'warning'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                      : item.level === 'good'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                        : 'bg-sky-500/15 text-sky-300 border-sky-400/30';

                return (
                  <div
                    key={idx}
                    className={`${SUBCARD_SURFACE} p-3 flex items-start gap-3`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${badgeStyle}`}
                    >
                      {item.level === 'critical' || item.level === 'warning' ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : item.level === 'good' ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Sprout className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[13px] font-semibold text-white leading-snug">
                          {item.title}
                        </h3>
                        <span className="text-xs text-white/60 shrink-0">
                          {item.tag}
                        </span>
                      </div>
                      <p className="text-xs text-white/70 mt-0.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ROW 3: MAIN GOAL & CROP SHIFT NEED + 5-DAY WEATHER FORECAST */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* LEFT: CROP SHIFT & YOUR MAIN GOAL */}
          <div className={`lg:col-span-7 ${CARD_SURFACE} p-4 space-y-3.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2.5">
              <div>
                <h2 className="text-sm font-semibold text-white">{d.cropShiftTitle}</h2>
                <p className="text-xs text-white/65 mt-0.5">
                  {lang === 'hi'
                    ? 'अपनी प्राथमिकता चुनें — नीचे सबसे सही अगली फसल दिखेगी'
                    : 'Select your main goal to see the best crop shift'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawer('rotations')}
                className="text-xs font-medium text-emerald-300 hover:underline cursor-pointer"
              >
                {lang === 'hi' ? 'सभी विकल्प देखें →' : 'Compare All →'}
              </button>
            </div>

            {/* Goal Picker Pills */}
            <div className="flex flex-wrap gap-1.5">
              {PRIORITY_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPriority(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                    priority === key
                      ? 'bg-[#356B2B] text-white border-white/25'
                      : 'bg-white/[0.06] text-white/75 border-white/15 hover:bg-white/12'
                  }`}
                >
                  {localizePriorityName(key, lang)}
                </button>
              ))}
            </div>

            {/* Current vs Recommended Shift Box */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className={`${SUBCARD_SURFACE} p-3`}>
                <div className="text-xs text-white/65">{d.currentCropLabel}</div>
                <div className="text-sm font-semibold text-white mt-0.5">{currentCropLabel}</div>
                <div className="text-xs text-white/70 mt-0.5">
                  {rankedCrops[0]
                    ? `${rankedCrops[0].evidence.healthy_days_pct.toFixed(0)}${d.healthyDaysSuffix}`
                    : d.activeStatus}
                </div>
              </div>

              <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 p-3">
                <div className="text-xs font-medium text-emerald-200">{d.recommendedCropLabel}</div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {bestCropLabel ?? currentCropLabel}
                </div>
                <div className="text-xs text-emerald-300 mt-0.5">
                  {bestSwitch
                    ? bestSwitch.et_savings_pct && bestSwitch.et_savings_pct > 0
                      ? lang === 'hi'
                        ? `${bestSwitch.et_savings_pct.toFixed(0)}% पानी बचत · ${bestSwitch.evidence.healthy_days_pct.toFixed(0)}% अच्छे दिन`
                        : `Saves ${bestSwitch.et_savings_pct.toFixed(0)}% water · ${bestSwitch.evidence.healthy_days_pct.toFixed(0)}% good days`
                      : `${bestSwitch.evidence.healthy_days_pct.toFixed(0)}${d.healthyDaysSuffix}`
                    : d.compareRotationsFallback}
                </div>
              </div>
            </div>

            {/* Ranked Options List */}
            <div className="space-y-2.5">
              {rankedCrops.slice(0, 3).map((item, idx) => {
                const pct = Math.max(0, Math.min(100, item.evidence.healthy_days_pct));
                const ratio = pct / 100;
                const shortName = localizeCropRotation(item.crop_rotation, lang)
                  .split('->')
                  .map((s) => s.trim())
                  .join(' · ');
                const segs = 20;

                return (
                  <div key={`${item.rank}-${item.crop_rotation}`} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-white/90">
                        #{idx + 1} · {shortName}
                      </span>
                      <span className="font-semibold text-emerald-300 tabular-nums shrink-0">
                        {item.et_savings_pct && item.et_savings_pct > 0
                          ? `${item.et_savings_pct.toFixed(0)}% ${d.h2oSavedUnit}`
                          : `${pct.toFixed(0)}% ${d.fitUnit}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-[3px]">
                      {Array.from({ length: segs }).map((_, sIdx) => (
                        <span
                          key={sIdx}
                          className="h-1.5 flex-1 rounded-full"
                          style={{ background: getSegmentColor(ratio, sIdx, segs) }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: 5-DAY WEATHER FORECAST */}
          <div className={`lg:col-span-5 ${CARD_SURFACE} p-4 flex flex-col justify-between space-y-3.5`}>
            <div className="flex items-start justify-between gap-2 border-b border-white/15 pb-2.5">
              <div>
                <h2 className="text-sm font-semibold text-white">{d.weatherForecastTitle}</h2>
                <p className="text-xs text-white/65 mt-0.5">
                  {localizedCityName}
                  {localizedTehsilName ? `, ${localizedTehsilName}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawer('weather')}
                className="text-xs font-medium text-emerald-300 hover:underline cursor-pointer"
              >
                {lang === 'hi' ? 'विस्तार →' : 'See More →'}
              </button>
            </div>

            <div className="flex items-center gap-3.5 py-1">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                {latestTelemetry && latestTelemetry.rainfall_mm > 1 ? (
                  <CloudRain className="w-6 h-6 text-sky-300" />
                ) : (
                  <Sun className="w-6 h-6 text-amber-300" />
                )}
              </div>
              <div>
                <div className="text-2xl font-semibold text-white tabular-nums">
                  {latestTelemetry ? `${Math.round(latestTelemetry.temp_max_C)}°C` : '--'}
                </div>
                <div className="text-xs text-white/75 mt-0.5 flex flex-wrap items-center gap-2.5">
                  <span>
                    {latestTelemetry && latestTelemetry.rainfall_mm > 1
                      ? lang === 'hi'
                        ? 'बारिश की संभावना'
                        : 'Rain Expected'
                      : lang === 'hi'
                        ? 'साफ और शुष्क मौसम'
                        : 'Clear / Dry Sky'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-white/85">
                    <Wind className="w-3.5 h-3.5 text-white/60" />
                    {latestTelemetry?.wind_gusts_kmh != null
                      ? `${Math.round(latestTelemetry.wind_gusts_kmh)} km/h`
                      : d.calmWind}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2 pt-2 border-t border-white/15">
              {forecast5Days.length > 0 ? (
                forecast5Days.map((day) => (
                  <div
                    key={day.date}
                    className={`${SUBCARD_SURFACE} py-2.5 px-1 text-center space-y-1`}
                  >
                    <div className="text-xs font-medium text-white/65">{day.dayName}</div>
                    <div className="flex justify-center">
                      {day.rainMm > 1 ? (
                        <CloudRain className="w-4 h-4 text-sky-300" />
                      ) : (
                        <Sun className="w-4 h-4 text-amber-300" />
                      )}
                    </div>
                    <div className="text-[13px] font-semibold text-white tabular-nums">
                      {day.maxC}°
                    </div>
                    <div className="text-xs text-white/60 tabular-nums">{day.minC}°</div>
                  </div>
                ))
              ) : (
                <div className="col-span-5 text-center text-xs text-white/65 py-4">
                  {d.rain14dPrefix} {totalRain14d.toFixed(1)} {unitMm}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ROW 4: FIELD OVERVIEW MAP + 2x2 SOIL CONDITIONS */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* LEFT: FIELD OVERVIEW MAP */}
          <div
            className={`${
              expandedMap ? 'lg:col-span-12' : 'lg:col-span-7'
            } ${CARD_SURFACE} p-4 space-y-3`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">{d.fieldOverviewTitle}</h2>
                <p className="text-xs text-white/65">
                  {lang === 'hi'
                    ? 'जांचने के लिए खेत के किसी भी कोने पर क्लिक करें'
                    : 'Click any corner of your field map to check its health'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                  title={d.tooltipZoomIn}
                  aria-label={d.tooltipZoomIn}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white/85 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                  title={d.tooltipZoomOut}
                  aria-label={d.tooltipZoomOut}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white/85 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoomLevel(1);
                    setSelectedCorner('FIELD');
                  }}
                  title={d.tooltipCenterField}
                  aria-label={d.tooltipCenterField}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white/85 flex items-center justify-center cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedMap((prev) => !prev)}
                  title={expandedMap ? d.tooltipShowPanel : d.tooltipExpandMap}
                  aria-label={expandedMap ? d.tooltipShowPanel : d.tooltipExpandMap}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white/85 flex items-center justify-center cursor-pointer"
                >
                  {expandedMap ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Layer Switcher Tabs */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'ndvi', label: d.cropHealthLayer },
                  { id: 'ndwi', label: d.wetnessLayer },
                  { id: 'bsi', label: d.bareSoilLayer },
                  { id: 'dem', label: d.demSlopeLayer },
                  { id: 's2rgb', label: d.sentinelRgb },
                  { id: 'photo', label: d.aerialShort },
                ] as const
              )
                .filter((t) => heatmap || t.id === 'photo')
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLayerMode(t.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer border transition-colors ${
                      layerMode === t.id
                        ? 'bg-[#356B2B] text-white border-white/25'
                        : 'bg-white/[0.06] text-white/75 border-white/15 hover:bg-white/12'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
            </div>

            {/* Map Frame */}
            <div className="relative rounded-xl overflow-hidden border border-white/20 bg-[#1B2618] flex items-center justify-center p-3 sm:p-4 min-h-[300px] sm:min-h-[340px]">
              {/* Full-bleed blurred farmland context eliminates black sidebars */}
              {!imgError && (
                <img
                  src={aerialUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-110 blur-[7px] brightness-[0.55] saturate-[1.08]"
                />
              )}

              <div
                className="relative z-10 w-full max-w-[440px] rounded-xl overflow-hidden border-2 border-dashed border-white/85 shadow-[0_14px_38px_rgba(0,0,0,0.45)] transition-transform duration-200"
                style={{
                  aspectRatio: `${cols}/${rows}`,
                  transform: `scale(${zoomLevel})`,
                }}
              >
                {!imgError ? (
                  <img
                    src={photoSrc}
                    alt={`Satellite parcel view of ${selectedZoneId}`}
                    onError={() => setImgError(true)}
                    className="w-full h-full object-fill block"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[13px] text-white/80 px-6 text-center bg-[#182215]">
                    {d.aerialUnavailable}
                  </div>
                )}

                <canvas
                  ref={canvasRef}
                  onMouseMove={handleCanvasMouseMove}
                  onMouseLeave={() => setHoverText(null)}
                  style={{
                    opacity: layerMode === 'photo' || layerMode === 's2rgb' ? 0 : opacity / 100,
                  }}
                  className="absolute inset-0 w-full h-full cursor-crosshair transition-opacity duration-150"
                />

                {/* 4 Clean Interactive Corners (no muddy double-tinting) */}
                <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 pointer-events-none">
                  {(['NW', 'NE', 'SW', 'SE'] as const).map((corner) => {
                    const backendKey = CORNER_KEY_MAP[corner];
                    const isSelected = selectedCorner === corner;
                    const isWeakest =
                      weakestZoneKey === backendKey || weakestZoneKey === corner;
                    const qStat = quadrantStats?.[backendKey] ?? quadrantStats?.[corner];
                    const greenPct = qStat
                      ? Math.round(Math.max(0, Math.min(1, qStat.mean_ndvi)) * 100)
                      : null;
                    const isCritical = greenPct !== null && greenPct < 35;
                    const isAttention = isWeakest || (greenPct !== null && greenPct < 50);

                    const dotClass = isCritical
                      ? 'bg-red-500'
                      : isAttention
                        ? 'bg-amber-400'
                        : 'bg-emerald-500';

                    return (
                      <button
                        key={corner}
                        type="button"
                        onClick={() => setSelectedCorner(isSelected ? 'FIELD' : corner)}
                        className={`pointer-events-auto relative border border-white/25 transition-colors flex items-center justify-center p-2 cursor-pointer ${
                          isSelected
                            ? 'ring-2 ring-inset ring-white bg-white/[0.12]'
                            : 'hover:bg-white/[0.08]'
                        }`}
                      >
                        <span className="px-2.5 py-1.5 rounded-xl bg-black/70 backdrop-blur-md border border-white/15 shadow-md text-center leading-tight">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                            <span className={`w-2 h-2 rounded-full ${dotClass} shrink-0`} />
                            {localizeCornerName(backendKey, lang)}
                          </span>
                          <span className="block text-[11px] font-medium text-white/85 mt-0.5 tabular-nums">
                            {greenPct !== null
                              ? `${greenPct}% ${d.greennessWord}`
                              : isWeakest
                                ? d.needsCareTag
                                : d.healthyLegend}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Legend + Live Hover / Selected Corner Readout */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-white/75">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                  {d.healthyLegend}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                  {d.attentionLegend}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" />
                  {d.criticalLegend}
                </span>
              </div>

              <div className="text-xs font-medium text-white/75 bg-white/10 border border-white/20 px-2.5 py-1 rounded-lg">
                {selectedCornerData ? (
                  <span className="text-emerald-300 font-semibold">
                    {localizeCornerName(CORNER_KEY_MAP[selectedCorner as Exclude<CornerId, 'FIELD'>], lang)}:{' '}
                    {Math.round(Math.max(0, Math.min(1, selectedCornerData.mean_ndvi)) * 100)}% {d.greennessWord} ·{' '}
                    {selectedCornerData.mean_ndwi > 0.05 ? d.moist : d.moderateDry}
                  </span>
                ) : (
                  <span>{hoverText ?? d.hoverPrompt}</span>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: SOIL CONDITIONS CARD */}
          {!expandedMap && (
            <div className={`lg:col-span-5 ${CARD_SURFACE} p-4 flex flex-col space-y-3`}>
              <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
                <div>
                  <h2 className="text-sm font-semibold text-white">{d.soilConditionsTitle}</h2>
                  <p className="text-xs text-white/65">
                    {d.updatedLabel}: {latestTelemetry?.date ?? '--'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawer('weather')}
                  className="text-xs font-medium text-emerald-300 hover:underline cursor-pointer"
                >
                  {lang === 'hi' ? 'विवरण →' : 'View Details →'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Soil Moisture */}
                <div className={`${SUBCARD_SURFACE} p-3.5 space-y-2`}>
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-300 flex items-center justify-center shrink-0">
                      <Droplets className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-medium text-white/70">{d.soilMoisture}</span>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-semibold text-white tabular-nums">
                        {wetnessPct !== null ? `${wetnessPct}%` : '--'}
                      </span>
                      <span className={`text-xs font-medium ${moistureStatusColor}`}>
                        {wetnessPct == null
                          ? ''
                          : wetnessPct < 40
                            ? lang === 'hi' ? 'कम' : 'Low'
                            : wetnessPct > 75
                              ? lang === 'hi' ? 'अधिक' : 'High'
                              : lang === 'hi' ? 'सही' : 'Good'}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/15 mt-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-sky-400"
                        style={{ width: `${Math.max(5, Math.min(100, wetnessPct ?? 0))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Soil pH Level */}
                <div className={`${SUBCARD_SURFACE} p-3.5 space-y-2`}>
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                      <Sprout className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-medium text-white/70">{d.soilPh}</span>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-semibold text-white tabular-nums">
                        {soilPh != null ? soilPh.toFixed(1) : '--'}
                      </span>
                      {soilPh != null && (
                        <span className="text-xs font-medium text-emerald-300">
                          {soilPh >= 6.5 && soilPh <= 7.8
                            ? lang === 'hi'
                              ? 'संतुलित'
                              : 'Balanced'
                            : soilPh < 6.5
                              ? lang === 'hi'
                                ? 'अम्लीय'
                                : 'Acidic'
                              : lang === 'hi'
                                ? 'क्षारीय'
                                : 'Alkaline'}
                        </span>
                      )}
                    </div>
                    <div className="h-1.5 rounded-full bg-white/15 mt-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400"
                        style={{
                          width: `${soilPh != null ? Math.max(10, Math.min(100, (soilPh / 14) * 100)) : 50}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Temperature */}
                <div className={`${SUBCARD_SURFACE} p-3.5 space-y-2`}>
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
                      <ThermometerSun className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-medium text-white/70">{d.temperature}</span>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-semibold text-white tabular-nums">
                        {latestTelemetry ? `${Math.round(latestTelemetry.temp_max_C)}°C` : '--'}
                      </span>
                      <span className="text-xs text-white/65 tabular-nums">
                        {d.minTempLabel} {latestTelemetry ? `${Math.round(latestTelemetry.temp_min_C)}°` : '--'}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/15 mt-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{
                          width: `${
                            latestTelemetry
                              ? Math.max(10, Math.min(100, (latestTelemetry.temp_max_C / 48) * 100))
                              : 45
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Soil Type & Land */}
                <div className={`${SUBCARD_SURFACE} p-3.5 space-y-2`}>
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                      <Layers className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-medium text-white/70">{d.farmOverviewTitle}</span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white leading-snug">
                      {localizeSoilTexture(selectedZone?.soil_texture ?? 'Alluvial Loam', lang)}
                    </div>
                    <div className="text-xs text-white/65 mt-1">
                      {slopeDeg != null
                        ? slopeDeg < 2
                          ? lang === 'hi'
                            ? 'समतल जमीन'
                            : 'Flat land'
                          : lang === 'hi'
                            ? 'हल्की ढलान'
                            : 'Gentle slope'
                        : lang === 'hi'
                          ? 'खेती योग्य भूमि'
                          : 'Level farmland'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Useful Soil Depth & Water Summary */}
              <div className={`${SUBCARD_SURFACE} p-3.5 space-y-2.5 mt-auto`}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/65 font-medium">
                    {lang === 'hi' ? 'मिट्टी की ताकत (जैविक कार्बन)' : 'Soil Strength (Organic Matter)'}
                  </span>
                  <span className="font-semibold text-white">
                    {soilSoc != null
                      ? soilSoc >= 8
                        ? lang === 'hi' ? 'मजबूत' : 'Rich'
                        : soilSoc >= 5
                          ? lang === 'hi' ? 'मध्यम' : 'Moderate'
                          : lang === 'hi' ? 'खाद डालें' : 'Needs Compost'
                      : lang === 'hi' ? '0–30 सेमी जांच' : '0–30 cm checked'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs border-t border-white/12 pt-2">
                  <span className="text-white/65 font-medium">{d.waterNeed}</span>
                  <span className="font-semibold text-white tabular-nums">
                    {latestTelemetry?.et0_fao_mm != null
                      ? `${latestTelemetry.et0_fao_mm.toFixed(1)} ${d.perDayUnit}`
                      : '--'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs border-t border-white/12 pt-2">
                  <span className="text-white/65 font-medium">
                    {lang === 'hi' ? 'खेत की स्थिति' : 'Crop Growth'}
                  </span>
                  <span className="font-semibold text-emerald-300">{fieldStateText}</span>
                </div>
              </div>
            </div>
          )}
        </section>
        </div>
      </main>

      {/* SLIDE-OVER DRAWERS FOR AREA SWITCHING, ROTATIONS & PIPELINE */}
      {drawer !== 'none' && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-[#1D2818]/95 backdrop-blur-2xl border border-white/20 p-5 shadow-[0_32px_90px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.2)] space-y-4 text-white">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h2 className="text-base font-semibold text-white">
                {drawer === 'search' && `${d.drawerSearchTitle} (${zones.length} ${d.drawerZonesSuffix})`}
                {drawer === 'rotations' && d.drawerRotationsTitle}
                {drawer === 'weather' && d.drawerWeatherTitle}
                {drawer === 'system' && d.drawerSystemTitle}
              </h2>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer text-white/85"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawer === 'search' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-white/70 mb-1">
                      {copy.login.cityLabel}
                    </label>
                    <select
                      value={selectedCity}
                      onChange={(e) => handleCityChange(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white/10 border border-white/20 text-sm text-white"
                    >
                      {cityNames.map((city) => {
                        const stats = cities.find((c) => c.city === city);
                        return (
                          <option key={city} value={city} className="bg-[#1D2818] text-white">
                            {localizeCity(city, lang)} {stats ? `(${stats.areas_count} ${d.areasCountUnit})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-white/70 mb-1">
                      {d.filterAreaLabel}
                    </label>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={d.filterPlaceholder}
                      className="w-full h-9 px-3 rounded-lg bg-white/10 border border-white/20 text-sm text-white placeholder:text-white/40"
                    />
                  </div>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/15">
                  {filteredZonesSearch.slice(0, 40).map((z) => (
                    <button
                      key={z.zone_id}
                      type="button"
                      onClick={() => {
                        onSelectZone(z.zone_id);
                        setDrawer('none');
                      }}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-white/10 cursor-pointer ${
                        z.zone_id === selectedZoneId ? 'bg-emerald-500/20' : 'bg-white/[0.03]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-medium text-white">{localizeAreaName(z.area, lang)}</div>
                        <div className="text-xs text-white/65">
                          {localizeCity(z.city, lang)} · {localizeCropRotation(z.current_rotation, lang)}
                        </div>
                      </div>
                      <span className="text-xs text-emerald-300 font-medium shrink-0">
                        {z.has_persisted_run ? d.syncedTag : localizeCity(z.city, lang)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {drawer === 'weather' && (
              <div className="space-y-3 text-xs">
                {prediction?.stress_diagnosis ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className={`${SUBCARD_SURFACE} p-3.5 space-y-1`}>
                        <div className="text-xs text-white/65">{d.stressDriverTitle}</div>
                        <div className="font-semibold text-sm text-white">
                          {localizeStressDriver(prediction.stress_diagnosis.predicted_driver, lang)}
                        </div>
                        <div className={`text-xs font-medium ${stressMeta.colorClass}`}>
                          {stressMeta.text}
                        </div>
                      </div>
                      <div className={`${SUBCARD_SURFACE} p-3.5 space-y-1`}>
                        <div className="text-xs text-white/65">{d.balance7dTitle}</div>
                        <div className="font-semibold text-sm text-white">
                          {prediction.forecast_7d?.rain_mm != null
                            ? `${prediction.forecast_7d.rain_mm.toFixed(1)}${unitMm} ${d.rainUnit}`
                            : `${totalRain14d.toFixed(1)}${unitMm} (${d.days14Unit})`}{' '}
                          ·{' '}
                          {prediction.forecast_7d?.et0_demand_mm != null
                            ? `${prediction.forecast_7d.et0_demand_mm.toFixed(1)}${unitMm} ${d.et0Label}`
                            : '--'}
                        </div>
                        <div className="text-xs text-white/75">
                          {prediction.irrigation_urgency
                            ? localizeIrrigationUrgency(prediction.irrigation_urgency, lang)
                            : d.activeStatus}
                        </div>
                      </div>
                    </div>

                    {lang !== 'hi' &&
                      prediction.farmer_explanation_why &&
                      prediction.farmer_explanation_why.length > 0 && (
                        <ul className={`space-y-1.5 text-[13px] text-white/80 ${SUBCARD_SURFACE} p-3.5`}>
                          {prediction.farmer_explanation_why.map((line, idx) => (
                            <li key={idx}>• {line}</li>
                          ))}
                        </ul>
                      )}
                  </>
                ) : (
                  <div className={`${SUBCARD_SURFACE} p-4 text-[13px] text-white/80 flex items-center justify-between gap-3 flex-wrap`}>
                    <span>{d.runCheckPrompt} {localizedAreaName}.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawer('none');
                        void handleRunWorkflow();
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#356B2B] hover:bg-[#3F7D33] text-white text-xs font-semibold cursor-pointer"
                    >
                      {d.runCheckBtn}
                    </button>
                  </div>
                )}
              </div>
            )}

            {drawer === 'rotations' && (
              <div className="space-y-3.5">
                <div>
                  <div className="text-xs font-medium text-white/70 mb-2">
                    {copy.lab.goalLabel}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRIORITY_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPriority(key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                          priority === key
                            ? 'bg-[#356B2B] text-white border-white/25'
                            : 'bg-white/[0.06] text-white/75 border-white/15 hover:bg-white/12'
                        }`}
                      >
                        {localizePriorityName(key, lang)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {rankedCrops.map((item, idx) => {
                    const tr = localizeTradeoffs(item.tradeoffs, lang);
                    return (
                      <div
                        key={`${item.rank}-${item.crop_rotation}`}
                        className={`${SUBCARD_SURFACE} p-3.5 space-y-1.5 text-xs`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">
                            #{idx + 1}: {localizeCropRotation(item.crop_rotation, lang)}
                          </span>
                          <span className="text-xs text-emerald-300 font-semibold tabular-nums">
                            {item.evidence.healthy_days_pct.toFixed(0)}{d.healthyDaysSuffix}
                          </span>
                        </div>
                        <p className="text-[13px] text-white/75">
                          {localizeRotationReason(item, selectedZone?.city ?? selectedCity, lang)}
                        </p>
                        <div className="flex flex-wrap gap-3 text-xs text-white/65">
                          <span>{d.waterMetric}: {item.evidence.avg_et_water_demand.toFixed(1)} {d.perDayUnit}</span>
                          <span>{d.n2Metric}: {tr.nitrogen_n2}</span>
                          <span>{d.pestMetric}: {tr.pest_cycle}</span>
                          <span>{d.incomeMetric}: {tr.cash_income}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {drawer === 'system' && (
              <div className="space-y-3 text-xs">
                {batchMessage && (
                  <div className="rounded-lg bg-emerald-500/15 border border-emerald-400/30 p-2.5 text-emerald-100 flex items-center justify-between gap-2">
                    <span>{batchMessage}</span>
                    <button
                      type="button"
                      onClick={() => setBatchMessage(null)}
                      aria-label="Dismiss status"
                      className="text-emerald-300 hover:text-white shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {adminKeyPromptAction && (
                  <form
                    onSubmit={submitAdminKeyPrompt}
                    className={`${SUBCARD_SURFACE} p-3 flex flex-wrap items-center gap-2`}
                  >
                    <input
                      type="password"
                      value={adminKeyInput}
                      onChange={(e) => setAdminKeyInput(e.target.value)}
                      placeholder={
                        lang === 'hi'
                          ? 'एडमिन API कुंजी दर्ज करें...'
                          : 'Enter Administrator API Key...'
                      }
                      className="flex-1 min-w-[180px] h-9 px-3 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/40"
                    />
                    <button
                      type="submit"
                      className="h-9 px-3.5 rounded-lg bg-[#356B2B] hover:bg-[#3F7D33] text-white text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'hi' ? 'चलाएं' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminKeyPromptAction(null);
                        setAdminKeyInput('');
                      }}
                      className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs cursor-pointer"
                    >
                      {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                    </button>
                  </form>
                )}

                {workflowStatus && (
                  <div className="divide-y divide-white/10 rounded-xl border border-white/15 overflow-hidden">
                    {Object.values(workflowStatus.nodes).map((node) => {
                      const locNode = localizeWorkflowNodeMeta(
                        node.id,
                        node.label,
                        node.summary || node.subtitle,
                        node.status,
                        lang
                      );
                      return (
                        <div
                          key={node.id}
                          className="px-3.5 py-2 flex items-center justify-between gap-3 bg-white/[0.04]"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-white text-xs">{locNode.label}</div>
                            <div className="text-xs text-white/65 truncate">
                              {locNode.summary}
                            </div>
                          </div>
                          <span className="text-xs text-emerald-300 font-medium shrink-0 uppercase">
                            {locNode.status}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-white/75">
                    <ShieldCheck className="w-4 h-4 text-emerald-300" />
                    {d.integrityLabel}: {mainAudit?.overall_integrity ?? d.readyStatus} ({recentRuns.length} {d.loggedRunsSuffix})
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleToggleScheduler}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs cursor-pointer"
                    >
                      {d.autoSyncBtn}: {workflowStatus?.scheduler?.enabled ? d.onLabel : d.offLabel}
                    </button>
                    <button
                      type="button"
                      onClick={handleBatchSync}
                      className="px-2.5 py-1 rounded-lg bg-[#356B2B] hover:bg-[#3F7D33] text-white text-xs cursor-pointer"
                    >
                      {d.syncTop3Btn} ({localizedCityName})
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-white/75 pt-1">
                  <span>{d.layerOpacityLabel}: {opacity}%</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className="w-44 accent-[#356B2B]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <FarmerChatbot
        zoneId={selectedZoneId}
        areaName={localizedAreaName}
        currentCrop={currentCropLabel}
        priority={priority === 'auto' ? null : priority}
        lang={lang}
        backendOnline={backendOnline}
      />
    </div>
  );
};
