import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  CloudRain,
  Crosshair,
  Loader2,
  Map as MapIcon,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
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

type Severity = 'critical' | 'warning' | 'healthy';
type DashboardTab = 'today' | 'field';

function stressBandLabel(
  score: number | null,
  d: FarmerCopy['dashboard'],
  sunlight: boolean
): { text: string; colorClass: string; severity: Severity } {
  if (score === null) {
    return {
      text: d.stressPending,
      colorClass: sunlight ? 'text-[#4B5563]' : 'text-white/80',
      severity: 'healthy',
    };
  }
  if (score < 30) {
    return {
      text: d.stressLow,
      colorClass: sunlight ? 'text-emerald-900' : 'text-emerald-300',
      severity: 'healthy',
    };
  }
  if (score < 60) {
    return {
      text: d.stressMedium,
      colorClass: sunlight ? 'text-amber-900' : 'text-amber-300',
      severity: 'warning',
    };
  }
  return {
    text: d.stressHigh,
    colorClass: sunlight ? 'text-red-900' : 'text-red-300',
    severity: 'critical',
  };
}

function getSegmentColor(fillRatio: number, segIdx: number, totalSegs: number, sunlight: boolean): string {
  const segPos = (segIdx + 0.5) / totalSegs;
  if (segPos > fillRatio) return sunlight ? '#D4DEC9' : 'rgba(255,255,255,0.2)';
  if (segPos < 0.45) return sunlight ? '#1E561C' : '#4ADE80';
  if (segPos < 0.78) return sunlight ? '#B45309' : '#FBBF24';
  return sunlight ? '#B91C1C' : '#F87171';
}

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
  const [activeTab, setActiveTab] = useState<DashboardTab>('today');
  const [chatOpen, setChatOpen] = useState(false);
  const [sunlight, setSunlight] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fieldshift_theme') === 'sunlight';
    } catch {
      return false;
    }
  });

  const toggleSunlight = () => {
    setSunlight((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('fieldshift_theme', next ? 'sunlight' : 'glass');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Spatial map states (lower default opacity so the underlying farmland remains clearly visible)
  const [layerMode, setLayerMode] = useState<LayerMode>('ndvi');
  const [opacity, setOpacity] = useState<number>(42);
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
  const stressMeta = stressBandLabel(stressIndex, d, sunlight);

  const rawFieldStateText = localizeFieldState(
    heatmap?.summary?.detected_field_state ?? 'Active Monitoring',
    lang
  );
  // Strict consistency: never show "Normal healthy growth" alongside Medium/High stress
  const fieldStateText =
    stressMeta.severity === 'critical'
      ? lang === 'hi'
        ? 'तनाव अधिक — तुरंत जांच करें'
        : 'High stress — check field now'
      : stressMeta.severity === 'warning'
        ? lang === 'hi'
          ? 'मध्यम तनाव — निगरानी रखें'
          : 'Watch — moderate stress detected'
        : rawFieldStateText;

  const soilPh = soilgrids?.rootzone_15_30cm?.ph ?? soilgrids?.surface_0_5cm?.ph ?? null;
  const soilSoc =
    soilgrids?.rootzone_15_30cm?.soil_organic_carbon_g_kg ??
    soilgrids?.surface_0_5cm?.soil_organic_carbon_g_kg ??
    null;
  const slopeDeg = demTerrain?.mean_slope_deg ?? null;
  const imageDateStr = heatmap?.scene_datetime ? heatmap.scene_datetime.slice(0, 10) : null;
  const cloudCoverPct =
    heatmap?.summary?.cloud_cover_pct != null
      ? Math.round(heatmap.summary.cloud_cover_pct)
      : null;

  const rankedCrops = rotations?.ranked_4_rotations ?? [];
  const bestSwitch = rankedCrops.length > 1 ? rankedCrops[1] : rankedCrops[0] ?? null;

  const quadrantStats = prediction?.parcel_quadrant_diagnostics?.quadrants;
  const selectedCornerData =
    selectedCorner !== 'FIELD' && quadrantStats
      ? quadrantStats[CORNER_KEY_MAP[selectedCorner]] ?? quadrantStats[selectedCorner] ?? null
      : null;

  const highHazardAlert =
    mainAudit?.nearby_hazards?.show_hazard_banner || advisory?.show_hazard_banner;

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

  const forecastRain5d = forecast5Days.reduce((acc, day) => acc + day.rainMm, 0);

  // Split Soil Moisture (%) + Rainfall (mm) series (no dual-unit mashing)
  const soilTrendRecords = useMemo(() => {
    const withMoisture = telemetry.filter((r) => r.rootzone_wetness != null && r.date <= todayIso);
    if (withMoisture.length >= 2) return withMoisture.slice(-14);
    const upToToday = telemetry.filter((r) => r.date <= todayIso);
    if (upToToday.length >= 2) return upToToday.slice(-14);
    return telemetry.slice(-14);
  }, [telemetry, todayIso]);

  const rainCombinedSeries = useMemo(() => {
    const observed = soilTrendRecords.map((r) => ({
      date: r.date,
      label: r.date.slice(5),
      rainMm: Math.max(0, r.rainfall_mm || 0),
      isForecast: false,
    }));
    const upcoming = telemetry
      .filter((r) => r.date > (observed[observed.length - 1]?.date ?? todayIso))
      .slice(0, 5)
      .map((r) => ({
        date: r.date,
        label: r.date.slice(5),
        rainMm: Math.max(0, r.rainfall_mm || 0),
        isForecast: true,
      }));
    return [...observed.slice(-9), ...upcoming];
  }, [soilTrendRecords, telemetry, todayIso]);

  const soilChart = useMemo(() => {
    if (soilTrendRecords.length === 0) return null;
    const w = 620;
    const hM = 156;
    const hR = 76;
    const padL = 46;
    const padR = 18;
    const padT = 14;
    const padBM = 24;
    const padBR = 22;
    const plotW = w - padL - padR;
    const plotHM = hM - padT - padBM;
    const plotHR = hR - 10 - padBR;

    const pts = soilTrendRecords.map((r, i) => {
      const pct = Math.max(
        0,
        Math.min(100, Math.round((r.rootzone_wetness ?? 0.45) * 100))
      );
      const x =
        soilTrendRecords.length === 1
          ? padL + plotW / 2
          : padL + (i / (soilTrendRecords.length - 1)) * plotW;
      const y = padT + (1 - pct / 100) * plotHM;
      return {
        x,
        y,
        pct,
        dateLabel: r.date.slice(5),
        fullDate: r.date,
      };
    });

    const firstPct = pts[0]?.pct ?? 0;
    const lastPct = pts[pts.length - 1]?.pct ?? 0;
    const trendDelta = lastPct - firstPct;

    const linePath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      pts.length > 1
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotHM).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotHM).toFixed(1)} Z`
        : '';

    const dryLineY = padT + (1 - 35 / 100) * plotHM;
    const safeTopY = padT + (1 - 75 / 100) * plotHM;
    const safeBotY = padT + (1 - 40 / 100) * plotHM;

    // Separate rainfall bar geometry with explicit mm axis
    const maxRain = Math.max(5, Math.ceil(Math.max(0, ...rainCombinedSeries.map((r) => r.rainMm)) / 5) * 5);
    const barSlot = rainCombinedSeries.length > 0 ? plotW / rainCombinedSeries.length : plotW;
    const rainBars = rainCombinedSeries.map((r, i) => {
      const barH = (r.rainMm / maxRain) * plotHR;
      return {
        ...r,
        x: padL + i * barSlot + barSlot / 2,
        barW: Math.max(6, Math.min(22, barSlot * 0.58)),
        barH,
        y: 10 + plotHR - barH,
      };
    });
    const firstForecastIdx = rainCombinedSeries.findIndex((r) => r.isForecast);
    const forecastDividerX =
      firstForecastIdx > 0 ? padL + firstForecastIdx * barSlot : null;

    return {
      w,
      hM,
      hR,
      padL,
      padR,
      padT,
      plotW,
      plotHM,
      plotHR,
      pts,
      linePath,
      areaPath,
      dryLineY,
      safeTopY,
      safeBotY,
      trendDelta,
      maxRain,
      rainBars,
      forecastDividerX,
    };
  }, [soilTrendRecords, rainCombinedSeries]);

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
  const weakestCornerId: Exclude<CornerId, 'FIELD'> | null = useMemo(() => {
    if (!weakestZoneKey) return null;
    if (weakestZoneKey in CORNER_KEY_MAP) {
      return weakestZoneKey as Exclude<CornerId, 'FIELD'>;
    }
    return (
      (Object.keys(CORNER_KEY_MAP) as Exclude<CornerId, 'FIELD'>[]).find(
        (k) => CORNER_KEY_MAP[k] === weakestZoneKey
      ) ?? null
    );
  }, [weakestZoneKey]);
  const weakestZoneLabel = weakestZoneKey ? localizeCornerName(weakestZoneKey, lang) : null;
  const weakestStat =
    weakestZoneKey && quadrantStats
      ? quadrantStats[weakestZoneKey] ??
        (weakestCornerId ? quadrantStats[weakestCornerId] : null) ??
        null
      : null;

  // Ranked per-corner scouting actions sorted weakest-first for Field Map tab
  const zoneActions = useMemo(() => {
    return (['NW', 'NE', 'SW', 'SE'] as const)
      .map((corner) => {
        const backendKey = CORNER_KEY_MAP[corner];
        const qStat = quadrantStats?.[backendKey] ?? quadrantStats?.[corner] ?? null;
        const greenPct = qStat
          ? Math.round(Math.max(0, Math.min(1, qStat.mean_ndvi)) * 100)
          : null;
        const isWeakest = weakestZoneKey === backendKey || weakestZoneKey === corner;
        const severity: Severity =
          greenPct !== null && greenPct < 35
            ? 'critical'
            : isWeakest || (greenPct !== null && greenPct < 50)
              ? 'warning'
              : 'healthy';
        const moistureWord =
          qStat == null
            ? null
            : qStat.mean_ndwi > 0.05
              ? d.moist
              : d.moderateDry;
        return {
          corner,
          backendKey,
          label: localizeCornerName(backendKey, lang),
          greenPct,
          severity,
          moistureWord,
          isWeakest,
        };
      })
      .sort((a, b) => (a.greenPct ?? 999) - (b.greenPct ?? 999));
  }, [quadrantStats, weakestZoneKey, lang, d]);

  const attentionCornersCount = zoneActions.filter((z) => z.severity !== 'healthy').length;

  // Single dominant "Today's Action" decision — answers 1. What's wrong? 2. Urgency? 3. Next step?
  const todayDecision = useMemo(() => {
    const wGreen = weakestStat ? Math.round(Math.max(0, Math.min(1, weakestStat.mean_ndvi)) * 100) : null;
    const confidencePct = prediction?.stress_diagnosis?.confidence_pct ?? null;
    const driverText = prediction?.stress_diagnosis?.predicted_driver
      ? localizeStressDriver(prediction.stress_diagnosis.predicted_driver, lang)
      : null;

    if (!backendOnline || errorMsg) {
      return {
        severity: 'critical' as Severity,
        urgencyLabel: lang === 'hi' ? 'अभी देखें' : 'Act Now',
        headline:
          lang === 'hi'
            ? 'ताज़ा खेत डेटा लोड नहीं हो सका।'
            : 'Live farm data could not refresh.',
        why: !backendOnline
          ? d.backendOfflineMsg
          : errorMsg ?? '',
        confidenceText: lang === 'hi' ? 'कनेक्शन स्थिति' : 'Connection status',
        ctaLabel: lang === 'hi' ? 'सिस्टम स्थिति देखें' : 'Check system status',
        ctaAction: () => setDrawer('system'),
      };
    }

    if (highHazardAlert) {
      return {
        severity: 'critical' as Severity,
        urgencyLabel: lang === 'hi' ? 'तुरंत कदम उठाएं' : 'Act Now',
        headline:
          lang === 'hi'
            ? 'खेत के पास गंभीर मौसम चेतावनी है।'
            : 'Severe weather alert near your field.',
        why:
          mainAudit?.nearby_hazards?.summary ||
          (lang === 'hi' ? 'तैयारी और सुरक्षा के लिए पूरा विवरण देखें।' : 'Review alert details and protect sensitive crops before impact.'),
        confidenceText: lang === 'hi' ? 'आपदा एवं मौसम फ़ीड' : 'GDACS / EONET & forecast feeds',
        ctaLabel: lang === 'hi' ? 'चेतावनी विवरण देखें' : 'Review alert details',
        ctaAction: () => setDrawer('weather'),
      };
    }

    if (wetnessPct != null && wetnessPct < 35) {
      return {
        severity: 'critical' as Severity,
        urgencyLabel: lang === 'hi' ? 'आज सिंचाई करें' : 'Act Now',
        headline:
          lang === 'hi'
            ? `आज सिंचाई करें — मिट्टी सूखी है (${wetnessPct}%)।`
            : `Irrigate today — soil is below the dry alert line (${wetnessPct}%).`,
        why:
          lang === 'hi'
            ? `जड़ क्षेत्र में नमी 35% सुरक्षा सीमा से नीचे है और अगले 5 दिन में ${forecastRain5d.toFixed(0)} ${unitMm} बारिश की संभावना है।`
            : `Root-zone moisture dropped under 35% with only ${forecastRain5d.toFixed(0)} ${unitMm} rain forecast over the next 5 days.${driverText ? ` Main driver: ${driverText}.` : ''}`,
        confidenceText:
          confidencePct != null
            ? lang === 'hi'
              ? `${confidencePct.toFixed(0)}% मॉडल भरोसा`
              : `${confidencePct.toFixed(0)}% model confidence`
            : lang === 'hi'
              ? 'नवीनतम मिट्टी व मौसम डेटा पर आधारित'
              : 'Based on latest soil & weather telemetry',
        ctaLabel: lang === 'hi' ? 'सिंचाई व मौसम विवरण' : 'See watering details',
        ctaAction: () => setDrawer('weather'),
      };
    }

    if (wetnessPct != null && wetnessPct < 40) {
      return {
        severity: 'warning' as Severity,
        urgencyLabel: lang === 'hi' ? 'जल्द कदम उठाएं' : 'Action Soon',
        headline:
          lang === 'hi'
            ? `सिंचाई की योजना बनाएं — नमी कम हो रही है (${wetnessPct}%)।`
            : `Plan irrigation soon — moisture is getting low (${wetnessPct}%).`,
        why:
          lang === 'hi'
            ? `अगले 5 दिन में ${forecastRain5d.toFixed(0)} ${unitMm} बारिश का अनुमान है।${weakestZoneLabel ? ` पहले ${weakestZoneLabel} कोने की जांच करें।` : ''}`
            : `Forecast shows ${forecastRain5d.toFixed(0)} ${unitMm} rain in the next 5 days.${weakestZoneLabel ? ` Check the ${weakestZoneLabel} corner first.` : ''}`,
        confidenceText:
          confidencePct != null
            ? lang === 'hi'
              ? `${confidencePct.toFixed(0)}% मॉडल भरोसा`
              : `${confidencePct.toFixed(0)}% model confidence`
            : lang === 'hi'
              ? 'नवीनतम मिट्टी डेटा पर आधारित'
              : 'Based on latest soil telemetry',
        ctaLabel: weakestCornerId
          ? lang === 'hi'
            ? `${weakestZoneLabel} कोना देखें`
            : `Scout ${weakestZoneLabel} corner`
          : lang === 'hi'
            ? 'विवरण देखें'
            : 'See watering details',
        ctaAction: () => {
          if (weakestCornerId) {
            setSelectedCorner(weakestCornerId);
            setActiveTab('field');
          } else {
            setDrawer('weather');
          }
        },
      };
    }

    if (stressMeta.severity === 'critical' && weakestZoneLabel) {
      return {
        severity: 'critical' as Severity,
        urgencyLabel: lang === 'hi' ? 'तुरंत जांचें' : 'Act Now',
        headline:
          lang === 'hi'
            ? `${weakestZoneLabel} कोने की तुरंत जांच करें${driverText ? ` (${driverText})` : ''}।`
            : `Inspect the ${weakestZoneLabel} corner today — crop stress is high.`,
        why:
          lang === 'hi'
            ? `मुख्य कारण: ${driverText ?? 'तनाव संकेत'}।${wetnessPct != null ? ` मिट्टी में नमी ${wetnessPct}% है।` : ''}`
            : `${driverText ? `Primary driver: ${driverText}. ` : ''}${wGreen != null ? `${weakestZoneLabel} greenness is ${wGreen}%. ` : ''}${wetnessPct != null ? `Soil moisture is ${wetnessPct}%.` : ''}`.trim(),
        confidenceText:
          confidencePct != null
            ? lang === 'hi'
              ? `${confidencePct.toFixed(0)}% मॉडल भरोसा`
              : `${confidencePct.toFixed(0)}% model confidence`
            : lang === 'hi'
              ? 'उपग्रह व मौसम विश्लेषण'
              : 'Satellite & weather analysis',
        ctaLabel: lang === 'hi' ? `${weakestZoneLabel} कोना खोलें` : `Scout ${weakestZoneLabel} corner`,
        ctaAction: () => {
          if (weakestCornerId) setSelectedCorner(weakestCornerId);
          setActiveTab('field');
        },
      };
    }

    if (weakestZoneLabel && ((wGreen != null && wGreen < 50) || stressMeta.severity === 'warning')) {
      return {
        severity: 'warning' as Severity,
        urgencyLabel: lang === 'hi' ? 'आज जांचें' : 'Action Soon',
        headline:
          lang === 'hi'
            ? `आज सिंचाई न करें। शाम से पहले ${weakestZoneLabel} कोने की जांच करें।`
            : `Don't irrigate today. Scout the ${weakestZoneLabel} corner before evening.`,
        why:
          lang === 'hi'
            ? `${wetnessPct != null ? `मिट्टी की नमी ${wetnessPct}% (सुरक्षित सीमा 40–75%) है, ` : ''}पर ${weakestZoneLabel} कोने में हरियाली ${wGreen != null ? `${wGreen}%` : 'कम'} है${driverText ? ` (${driverText})` : ''}।`
            : `${wetnessPct != null ? `Soil moisture is ${wetnessPct}% (within the 40–75% safe band), ` : ''}but ${weakestZoneLabel} shows weaker canopy${wGreen != null ? ` (${wGreen}% greenness)` : ''}${driverText ? ` · ${driverText}` : ''}.`,
        confidenceText:
          confidencePct != null
            ? lang === 'hi'
              ? `${confidencePct.toFixed(0)}% मॉडल भरोसा`
              : `${confidencePct.toFixed(0)}% model confidence`
            : lang === 'hi'
              ? 'नवीनतम उपग्रह छवि पर आधारित'
              : imageDateStr
                ? `Satellite pass ${imageDateStr}`
                : 'Latest satellite & soil check',
        ctaLabel: lang === 'hi' ? `${weakestZoneLabel} कोना देखें` : `Scout ${weakestZoneLabel} corner`,
        ctaAction: () => {
          if (weakestCornerId) setSelectedCorner(weakestCornerId);
          setActiveTab('field');
        },
      };
    }

    if (wetnessPct == null && !heatmap) {
      return {
        severity: 'warning' as Severity,
        urgencyLabel: lang === 'hi' ? 'डेटा लंबित' : 'Needs Sync',
        headline:
          lang === 'hi'
            ? 'सही सलाह के लिए इस खेत की ताज़ा जांच चलाएं।'
            : 'Run a field check to get today’s recommendation.',
        why:
          lang === 'hi'
            ? `${localizedAreaName} के लिए अभी ताज़ा उपग्रह व मिट्टी रीडिंग उपलब्ध नहीं हैं।`
            : `No recent satellite or moisture run is cached for ${localizedAreaName} yet.`,
        confidenceText: lang === 'hi' ? 'सिंक की प्रतीक्षा' : 'Waiting for first sync',
        ctaLabel: lang === 'hi' ? 'ताज़ा जांच चलाएं' : 'Refresh field check',
        ctaAction: () => void handleRunWorkflow(),
      };
    }

    return {
      severity: 'healthy' as Severity,
      urgencyLabel: lang === 'hi' ? 'सब ठीक है' : 'On Track',
      headline:
        lang === 'hi'
          ? 'आज सिंचाई की जरूरत नहीं है। खेत की स्थिति सामान्य है।'
          : "No urgent action today. Don't irrigate yet — field is on track.",
      why:
        lang === 'hi'
          ? `${wetnessPct != null ? `मिट्टी की नमी ${wetnessPct}% सही सीमा में है। ` : ''}अगले 5 दिन में ${forecastRain5d.toFixed(0)} ${unitMm} बारिश का अनुमान है।`
          : `${wetnessPct != null ? `Soil moisture is ${wetnessPct}% inside the 40–75% safe band. ` : ''}Forecast shows ${forecastRain5d.toFixed(0)} ${unitMm} rain over the next 5 days.`,
      confidenceText:
        confidencePct != null
          ? lang === 'hi'
            ? `${confidencePct.toFixed(0)}% मॉडल भरोसा`
            : `${confidencePct.toFixed(0)}% model confidence`
          : lang === 'hi'
            ? 'नवीनतम मौसम व मिट्टी डेटा'
            : 'Latest soil & weather readings',
      ctaLabel: lang === 'hi' ? 'फसल मैप देखें' : 'Open Field Map',
      ctaAction: () => setActiveTab('field'),
    };
  }, [
    backendOnline,
    errorMsg,
    highHazardAlert,
    mainAudit,
    wetnessPct,
    stressMeta.severity,
    weakestZoneLabel,
    weakestCornerId,
    weakestStat,
    prediction,
    forecastRain5d,
    unitMm,
    heatmap,
    localizedAreaName,
    imageDateStr,
    lang,
    d,
  ]);

  // Moisture chart plain-language takeaway
  const moistureTakeaway = useMemo(() => {
    if (!soilChart || wetnessPct == null) return '';
    const delta = soilChart.trendDelta;
    const trendPhrase =
      delta >= 3
        ? lang === 'hi'
          ? `पिछले दिनों में ${delta}% बढ़ी है`
          : `rose ${delta}% recently`
        : delta <= -3
          ? lang === 'hi'
            ? `पिछले दिनों में ${Math.abs(delta)}% घटी है`
            : `fell ${Math.abs(delta)}% recently`
          : lang === 'hi'
            ? 'स्थिर रही है'
            : 'held steady';
    const zonePhrase =
      wetnessPct < 35
        ? lang === 'hi'
          ? 'यह 35% सूखी चेतावनी सीमा से नीचे है।'
          : 'below the 35% dry alert line.'
        : wetnessPct < 40
          ? lang === 'hi'
            ? 'यह 35% चेतावनी सीमा के करीब है।'
            : 'just above the 35% dry alert line.'
          : wetnessPct > 75
            ? lang === 'hi'
              ? 'यह 75% सुरक्षित सीमा से ऊपर (अधिक गीली) है।'
              : 'above the 75% safe band (very wet).'
            : lang === 'hi'
              ? 'यह 40–75% सुरक्षित सीमा में है।'
              : 'inside the 40–75% safe band.';
    const rainPhrase =
      forecastRain5d > 2
        ? lang === 'hi'
          ? ` अगले 5 दिन में ${forecastRain5d.toFixed(0)} ${unitMm} बारिश की संभावना।`
          : ` ${forecastRain5d.toFixed(0)} ${unitMm} rain expected in the next 5 days.`
        : lang === 'hi'
          ? ' अगले 5 दिन शुष्क रहने की संभावना।'
          : ' Next 5 days look dry.';
    return lang === 'hi'
      ? `नमी ${wetnessPct}% पर ${trendPhrase} — ${zonePhrase}${rainPhrase}`
      : `Moisture ${trendPhrase} at ${wetnessPct}% — ${zonePhrase}${rainPhrase}`;
  }, [soilChart, wetnessPct, forecastRain5d, unitMm, lang]);

  // Non-redundant supporting checklist (excludes duplicating the hero moisture/temp readout)
  const nextSteps = useMemo(() => {
    const items: {
      severity: Severity | 'info';
      title: string;
      desc: string;
      actionLabel: string;
      onClick: () => void;
    }[] = [];

    if (weakestZoneLabel && weakestCornerId) {
      const wGreen = weakestStat ? Math.round(Math.max(0, Math.min(1, weakestStat.mean_ndvi)) * 100) : null;
      items.push({
        severity: wGreen != null && wGreen < 35 ? 'critical' : 'warning',
        title:
          lang === 'hi'
            ? `${weakestZoneLabel} कोने की जांच करें`
            : `Walk & inspect ${weakestZoneLabel} corner`,
        desc:
          lang === 'hi'
            ? `सबसे कमजोर भाग${wGreen != null ? ` (${wGreen}% हरियाली)` : ''} — पीले पत्तों या नमी कमी देखें।`
            : `Lowest canopy zone${wGreen != null ? ` (${wGreen}% greenness)` : ''} — check leaves, soil cracks, or drainage.`,
        actionLabel: lang === 'hi' ? 'मैप' : 'Open map',
        onClick: () => {
          setSelectedCorner(weakestCornerId);
          setActiveTab('field');
        },
      });
    }

    if (bestCropLabel) {
      const saved =
        bestSwitch?.et_savings_pct && bestSwitch.et_savings_pct > 0
          ? lang === 'hi'
            ? `लगभग ${bestSwitch.et_savings_pct.toFixed(0)}% पानी बचत`
            : `~${bestSwitch.et_savings_pct.toFixed(0)}% water saved`
          : localizePriorityName(priority, lang);
      items.push({
        severity: 'info',
        title:
          lang === 'hi'
            ? `अगले सीजन की योजना: ${bestCropLabel}`
            : `Plan next season: ${bestCropLabel}`,
        desc: saved,
        actionLabel: lang === 'hi' ? 'तुलना करें' : 'Compare',
        onClick: () => setDrawer('rotations'),
      });
    }

    if (items.length === 0) {
      items.push({
        severity: 'healthy',
        title: lang === 'hi' ? 'नियमित निगरानी जारी रखें' : 'Keep routine monitoring',
        desc:
          lang === 'hi'
            ? 'कोई विशेष अलर्ट सक्रिय नहीं है।'
            : 'No additional field alerts right now.',
        actionLabel: lang === 'hi' ? 'रिपोर्ट' : 'Details',
        onClick: () => setDrawer('weather'),
      });
    }

    return items;
  }, [weakestZoneLabel, weakestCornerId, weakestStat, bestCropLabel, bestSwitch, priority, lang]);

  const moistureStatusText =
    wetnessPct == null
      ? loadingZoneData
        ? '...'
        : '--'
      : wetnessPct < 35
        ? lang === 'hi'
          ? 'बहुत कम'
          : 'Act Now (Dry)'
        : wetnessPct < 40
          ? d.moistureLow
          : wetnessPct > 75
            ? d.moistureHigh
            : d.moistureGood;

  const moistureColor =
    wetnessPct == null
      ? sunlight
        ? 'text-[#4B5563]'
        : 'text-white/80'
      : wetnessPct < 35
        ? sunlight
          ? 'text-red-800'
          : 'text-red-300'
        : wetnessPct < 40
          ? sunlight
            ? 'text-amber-900'
            : 'text-amber-300'
          : sunlight
            ? 'text-sky-900'
            : 'text-sky-300';

  // Theme tokens — high-contrast Frosted Glass (default) + outdoor Sunlight Light mode
  const shellClass = sunlight
    ? 'bg-white border border-[#C6D1BF] shadow-sm'
    : 'bg-gradient-to-br from-[#2B3820]/74 via-[#1E2A16]/80 to-[#141D10]/86 backdrop-blur-2xl border border-white/25 shadow-[0_32px_90px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.22)]';
  const cardClass = sunlight
    ? 'rounded-2xl bg-[#F7F9F5] border border-[#D4DEC9]'
    : 'rounded-2xl bg-white/[0.08] border border-white/20 backdrop-blur-md';
  const dividerClass = sunlight ? 'border-[#D4DEC9]' : 'border-white/15';
  const textPrimary = sunlight ? 'text-[#111827]' : 'text-white';
  const textSecondary = sunlight ? 'text-[#374151]' : 'text-white/85';
  const textMuted = sunlight ? 'text-[#4B5563]' : 'text-white/75';
  const btnSecondary = sunlight
    ? 'bg-[#EEF2EB] hover:bg-[#DFE7D9] border border-[#B8C6AE] text-[#111827]'
    : 'bg-white/12 hover:bg-white/20 border border-white/25 text-white';
  const btnPrimary = sunlight
    ? 'bg-[#1E561C] hover:bg-[#164215] border border-[#1E561C] text-white'
    : 'bg-[#356B2B] hover:bg-[#418035] border border-white/25 text-white';
  const linkAccent = sunlight
    ? 'text-[#1E561C] hover:underline font-semibold'
    : 'text-emerald-300 hover:underline font-semibold';
  const modalClass = sunlight
    ? 'bg-white border border-[#C6D1BF] text-[#111827] shadow-2xl'
    : 'bg-[#172114]/96 backdrop-blur-2xl border border-white/25 text-white shadow-[0_32px_90px_rgba(0,0,0,0.6)]';
  const subRowBg = sunlight
    ? 'bg-[#EEF2EB] border border-[#D4DEC9]'
    : 'bg-white/[0.06] border border-white/15';

  const heroTone =
    todayDecision.severity === 'critical'
      ? sunlight
        ? 'bg-red-50 border-red-500 text-red-950'
        : 'bg-gradient-to-br from-red-500/22 via-red-900/20 to-white/[0.04] border-red-400/60 text-white'
      : todayDecision.severity === 'warning'
        ? sunlight
          ? 'bg-amber-50 border-amber-500 text-amber-950'
          : 'bg-gradient-to-br from-amber-500/22 via-amber-900/18 to-white/[0.04] border-amber-400/55 text-white'
        : sunlight
          ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
          : 'bg-gradient-to-br from-emerald-500/20 via-emerald-900/18 to-white/[0.04] border-emerald-400/50 text-white';

  const heroBadgeTone =
    todayDecision.severity === 'critical'
      ? sunlight
        ? 'bg-red-700 text-white'
        : 'bg-red-500 text-white'
      : todayDecision.severity === 'warning'
        ? sunlight
          ? 'bg-amber-700 text-white'
          : 'bg-amber-400 text-[#1F1600]'
        : sunlight
          ? 'bg-[#1E561C] text-white'
          : 'bg-emerald-400 text-[#0B2214]';

  const heroCtaTone =
    todayDecision.severity === 'critical'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : todayDecision.severity === 'warning'
        ? sunlight
          ? 'bg-amber-800 hover:bg-amber-900 text-white'
          : 'bg-amber-400 hover:bg-amber-300 text-[#1F1600]'
        : btnPrimary;

  const moistureStroke = sunlight ? '#0369A1' : '#38BDF8';
  const dryLineStroke = sunlight ? '#B91C1C' : '#F87171';
  const axisFill = sunlight ? '#374151' : 'rgba(255,255,255,0.85)';
  const gridStroke = sunlight ? '#D4DEC9' : 'rgba(255,255,255,0.14)';
  const safeBandFill = sunlight ? 'rgba(30,86,28,0.12)' : 'rgba(74,222,128,0.14)';
  const safeBandLabel = sunlight ? '#1E561C' : '#86EFAC';

  const tradeOffs = bestSwitch ? localizeTradeoffs(bestSwitch.tradeoffs, lang) : null;
  const assumptionNote =
    rotations?.farmer_verdict?.soilgrids_note ||
    rotations?.data_gaps_and_local_review?.[0] ||
    (lang === 'hi'
      ? 'बुवाई से पहले स्थानीय मंडी भाव और बीज खर्च की पुष्टि अवश्य करें।'
      : 'Confirm local seed cost and mandi price before shifting crops.');

  const soilPhStatus =
    soilPh == null
      ? null
      : soilPh >= 6.5 && soilPh <= 7.8
        ? lang === 'hi'
          ? 'संतुलित'
          : 'Balanced'
        : soilPh < 6.5
          ? lang === 'hi'
            ? 'अम्लीय'
            : 'Acidic'
          : lang === 'hi'
            ? 'क्षारीय'
            : 'Alkaline';

  return (
    <div
      className={`relative min-h-screen flex flex-col lg:pl-[76px] overflow-x-hidden ${
        sunlight ? 'bg-[#EEF2EB] text-[#111827]' : 'bg-[#162013] text-white'
      }`}
    >
      {/* Background: Green aerial backdrop in Glass mode, solid high-contrast canvas in Sunlight mode */}
      {!sunlight && (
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
                'radial-gradient(circle at 50% 42%, rgba(34, 48, 20, 0.64) 0%, rgba(12, 20, 11, 0.88) 100%)',
            }}
          />
        </div>
      )}

      {/* LABELED SIDEBAR NAVIGATION */}
      <LeftSidebarNav
        fixedOnDesktop
        sunlight={sunlight}
        currentView="dashboard"
        lang={lang}
        backendOnline={backendOnline}
        farmerProfile={farmerProfile}
        onNavigateHome={onOpenHome}
        onNavigateDashboard={() => {
          setActiveTab('today');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onChangeLang={onChangeLang}
        onOpenProfile={onOpenLogin}
      />

      <main className="relative z-10 flex-1 min-w-0 px-3 sm:px-6 lg:px-8 py-4 sm:py-5 max-w-[1320px] mx-auto w-full">
        <div className={`rounded-[22px] p-4 sm:p-5 space-y-5 ${shellClass}`}>
          {/* TOP HEADER BAR — Clear labels, view tabs, docked Bhoomi & Sunlight toggle */}
          <header className={`flex flex-col gap-3.5 border-b pb-4 ${dividerClass}`}>
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className={`text-xl font-bold tracking-tight ${textPrimary}`}>
                    {localizedAreaName}
                  </h1>
                  <span className={`text-[13px] font-medium ${textSecondary}`}>
                    · {currentCropLabel}
                  </span>
                </div>
                <p className={`text-[13px] mt-0.5 ${textMuted}`}>
                  {selectedZone
                    ? `${localizedCityName}, ${localizedTehsilName}`
                    : `${localizedCityName} · ${copy.heroBento.zoneReadyTitlePrefix} 1`}{' '}
                  · {d.updatedLabel}:{' '}
                  <span className={`font-semibold ${textPrimary}`}>
                    {latestTelemetry?.date ?? '--'}
                  </span>
                </p>
              </div>

              {/* Labeled controls — zero mystery icon-only buttons */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setDrawer('search')}
                  className={`h-9 px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${btnSecondary}`}
                >
                  <Search className="w-4 h-4 shrink-0" />
                  <span>{d.changeVillageBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRunWorkflow}
                  disabled={!backendOnline || runningPipeline}
                  className={`h-9 px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 ${btnPrimary}`}
                >
                  {runningPipeline ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>{d.syncingBtn}</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 shrink-0" />
                      <span>{lang === 'hi' ? 'अपडेट करें' : 'Refresh'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setChatOpen((prev) => !prev)}
                  aria-expanded={chatOpen}
                  className={`h-9 px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    chatOpen ? btnPrimary : btnSecondary
                  }`}
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>{lang === 'hi' ? 'भूमि' : 'Bhoomi'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleSunlight}
                  title={sunlight ? 'Switch to frosted glass mode' : 'Switch to high-contrast sunlight mode'}
                  className={`h-9 px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${btnSecondary}`}
                >
                  {sunlight ? <Moon className="w-4 h-4 shrink-0" /> : <Sun className="w-4 h-4 shrink-0" />}
                  <span>
                    {sunlight
                      ? lang === 'hi' ? 'डार्क' : 'Glass'
                      : lang === 'hi' ? 'धूप मोड' : 'Sunlight'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDrawer('system')}
                  className={`h-9 px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${btnSecondary}`}
                >
                  <Activity className="w-4 h-4 shrink-0" />
                  <span>{lang === 'hi' ? 'सिस्टम' : 'System'}</span>
                </button>
              </div>
            </div>

            {/* Clean 2-tab switcher: Today | Field Map */}
            <div className="flex items-center gap-2" role="tablist" aria-label="Dashboard sections">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'today'}
                onClick={() => setActiveTab('today')}
                className={`h-9 px-4 rounded-xl text-[13px] font-semibold cursor-pointer transition-colors inline-flex items-center gap-2 ${
                  activeTab === 'today' ? btnPrimary : btnSecondary
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{lang === 'hi' ? 'आज की सलाह' : 'Today'}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'field'}
                onClick={() => setActiveTab('field')}
                className={`h-9 px-4 rounded-xl text-[13px] font-semibold cursor-pointer transition-colors inline-flex items-center gap-2 ${
                  activeTab === 'field' ? btnPrimary : btnSecondary
                }`}
              >
                <MapIcon className="w-4 h-4" />
                <span>{lang === 'hi' ? 'खेत का मैप' : 'Field Map'}</span>
                {attentionCornersCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      sunlight
                        ? 'bg-amber-600 text-white'
                        : 'bg-amber-400 text-[#1F1600]'
                    }`}
                  >
                    {attentionCornersCount}
                  </span>
                )}
              </button>
            </div>
          </header>

          {activeTab === 'today' ? (
            <div className="space-y-5">
              {/* 1. DOMINANT "TODAY'S ACTION" HERO CARD — Answers: What's wrong? Urgency? Next step? */}
              <section
                aria-label={lang === 'hi' ? 'आज का निर्णय' : "Today's decision"}
                className={`rounded-2xl border-2 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 ${heroTone}`}
              >
                <div className="space-y-2 min-w-0 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${heroBadgeTone}`}>
                      {todayDecision.urgencyLabel}
                    </span>
                    <span className={`text-[13px] font-medium ${textSecondary}`}>
                      {todayDecision.confidenceText}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold leading-snug tracking-tight">
                    {todayDecision.headline}
                  </h2>
                  <p className={`text-sm sm:text-[15px] leading-relaxed ${textSecondary}`}>
                    {todayDecision.why}
                  </p>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={todayDecision.ctaAction}
                    className={`h-11 px-5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-sm ${heroCtaTone}`}
                  >
                    <span>{todayDecision.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </section>

              {/* 2. SINGLE-SOURCE KEY MEASUREMENTS STRIP (No duplicate cards anywhere else!) */}
              <section
                aria-label={lang === 'hi' ? 'मुख्य माप' : 'Key field measurements'}
                className={`${cardClass} grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x ${dividerClass}`}
              >
                <div className="p-4">
                  <div className={`text-xs font-semibold uppercase tracking-wide ${textMuted}`}>
                    {d.soilMoisture}
                  </div>
                  <div className={`text-2xl font-bold tabular-nums mt-1 ${textPrimary}`}>
                    {wetnessPct !== null ? `${wetnessPct}%` : loadingZoneData ? '...' : '--'}
                  </div>
                  <div className={`text-[13px] font-semibold mt-0.5 ${moistureColor}`}>
                    {moistureStatusText}
                  </div>
                </div>

                <div className="p-4">
                  <div className={`text-xs font-semibold uppercase tracking-wide ${textMuted}`}>
                    {d.cropStressIndex}
                  </div>
                  <div className={`text-2xl font-bold mt-1 ${stressMeta.colorClass}`}>
                    {stressMeta.text}
                  </div>
                  <div className={`text-[13px] mt-0.5 truncate ${textSecondary}`}>
                    {prediction?.stress_diagnosis?.predicted_driver
                      ? localizeStressDriver(prediction.stress_diagnosis.predicted_driver, lang)
                      : fieldStateText}
                  </div>
                </div>

                <div className="p-4">
                  <div className={`text-xs font-semibold uppercase tracking-wide ${textMuted}`}>
                    {d.temperature}
                  </div>
                  <div className={`text-2xl font-bold tabular-nums mt-1 ${textPrimary}`}>
                    {latestTelemetry ? `${Math.round(latestTelemetry.temp_max_C)}°C` : '--'}
                  </div>
                  <div className={`text-[13px] tabular-nums mt-0.5 ${textSecondary}`}>
                    {d.minTempLabel}{' '}
                    {latestTelemetry ? `${Math.round(latestTelemetry.temp_min_C)}°C` : '--'}
                  </div>
                </div>

                <div className="p-4">
                  <div className={`text-xs font-semibold uppercase tracking-wide ${textMuted}`}>
                    {d.waterNeed}
                  </div>
                  <div className={`text-2xl font-bold tabular-nums mt-1 ${sunlight ? 'text-sky-900' : 'text-sky-300'}`}>
                    {latestTelemetry?.et0_fao_mm != null
                      ? `${latestTelemetry.et0_fao_mm.toFixed(1)}`
                      : '--'}
                  </div>
                  <div className={`text-[13px] mt-0.5 ${textSecondary}`}>
                    {d.perDayUnit}
                  </div>
                </div>
              </section>

              {/* 3. SPLIT SOIL MOISTURE (%) + RAINFALL (mm) CHART & 5-DAY FORECAST */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Split Chart */}
                <div className={`lg:col-span-7 ${cardClass} p-4 sm:p-5 space-y-3`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <h3 className={`text-base font-bold ${textPrimary}`}>
                        {d.soilTrendTitle}
                      </h3>
                      {moistureTakeaway && (
                        <p className={`text-[13px] leading-snug ${textSecondary}`}>
                          {moistureTakeaway}
                        </p>
                      )}
                    </div>
                    {soilChart && (
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                          soilChart.trendDelta <= -3
                            ? sunlight
                              ? 'bg-amber-100 text-amber-950'
                              : 'bg-amber-500/20 text-amber-200'
                            : sunlight
                              ? 'bg-sky-100 text-sky-950'
                              : 'bg-sky-500/20 text-sky-200'
                        }`}
                      >
                        {soilChart.trendDelta > 0
                          ? `↑ +${soilChart.trendDelta}%`
                          : soilChart.trendDelta < 0
                            ? `↓ ${soilChart.trendDelta}%`
                            : `→ ${lang === 'hi' ? 'स्थिर' : 'Steady'}`}
                      </span>
                    )}
                  </div>

                  {soilChart ? (
                    <div className="space-y-2.5">
                      {/* Panel A: Soil Moisture (%) ONLY */}
                      <div>
                        <div className={`text-xs font-semibold mb-1 ${textMuted}`}>
                          {lang === 'hi' ? 'मिट्टी की नमी (%)' : 'Soil Moisture (%)'}
                        </div>
                        <svg
                          viewBox={`0 0 ${soilChart.w} ${soilChart.hM}`}
                          className="w-full h-44 overflow-visible"
                          role="img"
                          aria-label={d.soilTrendTitle}
                        >
                          <defs>
                            <linearGradient id="soilMoistureFillV2" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={moistureStroke} stopOpacity="0.28" />
                              <stop offset="100%" stopColor={moistureStroke} stopOpacity="0.02" />
                            </linearGradient>
                          </defs>

                          {/* Shaded Safe Band (40% - 75%) */}
                          <rect
                            x={soilChart.padL}
                            y={soilChart.safeTopY}
                            width={soilChart.plotW}
                            height={Math.max(0, soilChart.safeBotY - soilChart.safeTopY)}
                            fill={safeBandFill}
                          />
                          <text
                            x={soilChart.padL + 6}
                            y={soilChart.safeTopY + 13}
                            fill={safeBandLabel}
                            fontSize="12"
                            fontWeight="600"
                          >
                            {lang === 'hi' ? 'सुरक्षित सीमा (40–75%)' : 'Safe zone (40–75%)'}
                          </text>

                          {[0, 35, 50, 75, 100].map((tick) => {
                            const y = soilChart.padT + (1 - tick / 100) * soilChart.plotHM;
                            return (
                              <g key={tick}>
                                <line
                                  x1={soilChart.padL}
                                  x2={soilChart.w - soilChart.padR}
                                  y1={y}
                                  y2={y}
                                  stroke={tick === 35 ? dryLineStroke : gridStroke}
                                  strokeWidth={tick === 35 ? '1.5' : '1'}
                                  strokeDasharray={tick === 35 ? '5 4' : undefined}
                                />
                                <text
                                  x={soilChart.padL - 8}
                                  y={y + 4}
                                  textAnchor="end"
                                  fill={tick === 35 ? dryLineStroke : axisFill}
                                  fontSize="12"
                                  fontWeight={tick === 35 ? '700' : '500'}
                                >
                                  {tick}%
                                </text>
                              </g>
                            );
                          })}

                          {soilChart.areaPath && (
                            <path d={soilChart.areaPath} fill="url(#soilMoistureFillV2)" />
                          )}
                          <path
                            d={soilChart.linePath}
                            fill="none"
                            stroke={moistureStroke}
                            strokeWidth="2.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />

                          {soilChart.pts.map((p, idx) => {
                            const step = Math.max(1, Math.floor((soilChart.pts.length - 1) / 4));
                            const showLabel =
                              idx === 0 ||
                              idx === soilChart.pts.length - 1 ||
                              idx % step === 0;
                            return (
                              <g key={idx}>
                                <circle
                                  cx={p.x}
                                  cy={p.y}
                                  r={idx === soilChart.pts.length - 1 ? 5 : 3}
                                  fill={p.pct < 35 ? dryLineStroke : moistureStroke}
                                  stroke={sunlight ? '#FFFFFF' : '#172114'}
                                  strokeWidth="2"
                                >
                                  <title>{`${p.fullDate}: ${p.pct}%`}</title>
                                </circle>
                                {showLabel && (
                                  <text
                                    x={p.x}
                                    y={soilChart.hM - 5}
                                    textAnchor={idx === 0 ? 'start' : idx === soilChart.pts.length - 1 ? 'end' : 'middle'}
                                    fill={axisFill}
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
                      </div>

                      {/* Panel B: Separate Rainfall (mm) Axis + Forecast */}
                      <div className={`border-t pt-2.5 ${dividerClass}`}>
                        <div className="flex items-center justify-between text-xs font-semibold mb-1">
                          <span className={textMuted}>
                            {lang === 'hi' ? `बारिश (${unitMm}) — हालिया + पूर्वानुमान` : `Rainfall (${unitMm}) — Recent + 5-day forecast`}
                          </span>
                          <span className={sunlight ? 'text-sky-900' : 'text-sky-300'}>
                            {lang === 'hi'
                              ? `5-दिन: ${forecastRain5d.toFixed(1)} ${unitMm}`
                              : `Next 5d: ${forecastRain5d.toFixed(1)} ${unitMm}`}
                          </span>
                        </div>
                        <svg
                          viewBox={`0 0 ${soilChart.w} ${soilChart.hR}`}
                          className="w-full h-24 overflow-visible"
                          role="img"
                          aria-label="Rainfall in millimeters"
                        >
                          {[0, soilChart.maxRain].map((tick) => {
                            const y = 10 + (1 - tick / soilChart.maxRain) * soilChart.plotHR;
                            return (
                              <g key={tick}>
                                <line
                                  x1={soilChart.padL}
                                  x2={soilChart.w - soilChart.padR}
                                  y1={y}
                                  y2={y}
                                  stroke={gridStroke}
                                  strokeWidth="1"
                                />
                                <text
                                  x={soilChart.padL - 8}
                                  y={y + 4}
                                  textAnchor="end"
                                  fill={axisFill}
                                  fontSize="12"
                                  fontWeight="500"
                                >
                                  {tick}mm
                                </text>
                              </g>
                            );
                          })}

                          {soilChart.forecastDividerX !== null && (
                            <g>
                              <line
                                x1={soilChart.forecastDividerX}
                                x2={soilChart.forecastDividerX}
                                y1={4}
                                y2={10 + soilChart.plotHR}
                                stroke={axisFill}
                                strokeWidth="1"
                                strokeDasharray="3 3"
                              />
                              <text
                                x={soilChart.forecastDividerX + 4}
                                y={12}
                                fill={axisFill}
                                fontSize="12"
                                fontWeight="600"
                              >
                                {lang === 'hi' ? 'पूर्वानुमान →' : 'Forecast →'}
                              </text>
                            </g>
                          )}

                          {soilChart.rainBars.map((b, idx) => {
                            const step = Math.max(1, Math.floor(soilChart.rainBars.length / 5));
                            const showDate =
                              idx === 0 ||
                              idx === soilChart.rainBars.length - 1 ||
                              idx % step === 0;
                            return (
                              <g key={b.date}>
                                <rect
                                  x={b.x - b.barW / 2}
                                  y={b.rainMm > 0 ? Math.min(b.y, 10 + soilChart.plotHR - 3) : 10 + soilChart.plotHR - 1}
                                  width={b.barW}
                                  height={b.rainMm > 0 ? Math.max(3, b.barH) : 1}
                                  rx={2}
                                  fill={moistureStroke}
                                  opacity={b.isForecast ? 0.45 : b.rainMm > 0 ? 0.9 : 0.25}
                                >
                                  <title>{`${b.date}${b.isForecast ? ' (forecast)' : ''}: ${b.rainMm.toFixed(1)} ${unitMm}`}</title>
                                </rect>
                                {showDate && (
                                  <text
                                    x={b.x}
                                    y={soilChart.hR - 4}
                                    textAnchor="middle"
                                    fill={axisFill}
                                    fontSize="12"
                                    fontWeight="500"
                                  >
                                    {b.label}
                                  </text>
                                )}
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    </div>
                  ) : (
                    <div className={`h-48 flex items-center justify-center text-sm ${textSecondary} px-4 text-center`}>
                      {loadingZoneData
                        ? lang === 'hi'
                          ? 'मिट्टी का ग्राफ लोड हो रहा है...'
                          : 'Loading soil moisture graph...'
                        : `${d.runCheckPrompt} ${localizedAreaName}`}
                    </div>
                  )}
                </div>

                {/* Right: 5-Day Forecast + Non-Redundant Next Steps (hairline divided, no nested boxes!) */}
                <div className={`lg:col-span-5 ${cardClass} p-4 sm:p-5 space-y-4`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className={`text-base font-bold ${textPrimary}`}>{d.weatherForecastTitle}</h3>
                      <p className={`text-[13px] mt-0.5 flex items-center gap-2 ${textSecondary}`}>
                        <span className="inline-flex items-center gap-1">
                          <Wind className="w-3.5 h-3.5" />
                          {latestTelemetry?.wind_gusts_kmh != null
                            ? `${Math.round(latestTelemetry.wind_gusts_kmh)} km/h`
                            : d.calmWind}
                        </span>
                        <span>·</span>
                        <span>
                          {lang === 'hi'
                            ? `14-दिन बारिश: ${totalRain14d.toFixed(0)} ${unitMm}`
                            : `14d rain: ${totalRain14d.toFixed(0)} ${unitMm}`}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawer('weather')}
                      className={`text-[13px] cursor-pointer shrink-0 ${linkAccent}`}
                    >
                      {lang === 'hi' ? 'विवरण →' : 'Details →'}
                    </button>
                  </div>

                  {/* Clean hairline 5-day strip */}
                  <div className={`grid grid-cols-5 divide-x ${dividerClass} border-y ${dividerClass} py-3`}>
                    {forecast5Days.length > 0 ? (
                      forecast5Days.map((day) => (
                        <div key={day.date} className="px-1 text-center space-y-1">
                          <div className={`text-xs font-semibold ${textSecondary}`}>{day.dayName}</div>
                          <div className="flex justify-center">
                            {day.rainMm > 1 ? (
                              <CloudRain className={`w-5 h-5 ${sunlight ? 'text-sky-700' : 'text-sky-300'}`} />
                            ) : (
                              <Sun className={`w-5 h-5 ${sunlight ? 'text-amber-600' : 'text-amber-300'}`} />
                            )}
                          </div>
                          <div className={`text-sm font-bold tabular-nums ${textPrimary}`}>
                            {day.maxC}°
                          </div>
                          <div className={`text-xs tabular-nums ${textMuted}`}>{day.minC}°</div>
                          {day.rainMm > 0 && (
                            <div className={`text-xs font-semibold tabular-nums ${sunlight ? 'text-sky-800' : 'text-sky-300'}`}>
                              {day.rainMm.toFixed(0)}mm
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className={`col-span-5 text-center text-[13px] py-3 ${textMuted}`}>
                        {d.rain14dPrefix} {totalRain14d.toFixed(1)} {unitMm}
                      </div>
                    )}
                  </div>

                  {/* Next Steps list (no repeated moisture/temp KPIs) */}
                  <div className="space-y-2">
                    <h4 className={`text-xs font-bold uppercase tracking-wide ${textMuted}`}>
                      {lang === 'hi' ? 'आगे के कदम' : 'Next Steps'}
                    </h4>
                    <div className={`divide-y ${dividerClass}`}>
                      {nextSteps.map((item, idx) => (
                        <div key={idx} className="py-2.5 flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                                item.severity === 'critical'
                                  ? 'bg-red-500'
                                  : item.severity === 'warning'
                                    ? 'bg-amber-400'
                                    : item.severity === 'healthy'
                                      ? 'bg-emerald-500'
                                      : 'bg-sky-400'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className={`text-sm font-semibold leading-snug ${textPrimary}`}>
                                {item.title}
                              </div>
                              <p className={`text-[13px] mt-0.5 leading-snug ${textSecondary}`}>
                                {item.desc}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={item.onClick}
                            className={`text-xs shrink-0 mt-0.5 cursor-pointer ${linkAccent}`}
                          >
                            {item.actionLabel} →
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              {/* 4. EVIDENCE-BACKED CROP PLAN + NON-DUPLICATED FIELD & SOIL PROFILE */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Crop Rotation Plan with trade-offs & assumptions */}
                <div className={`lg:col-span-7 ${cardClass} p-4 sm:p-5 space-y-4`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className={`text-base font-bold ${textPrimary}`}>{d.cropShiftTitle}</h3>
                      <p className={`text-[13px] mt-0.5 ${textSecondary}`}>
                        {rotations?.farmer_verdict?.suitability_status
                          ? `${lang === 'hi' ? 'स्थिति' : 'Current fit'}: ${rotations.farmer_verdict.suitability_status}`
                          : lang === 'hi'
                            ? 'लक्ष्य चुनकर अगली फसल के फायदे व जोखिम देखें'
                            : 'Select a goal to weigh water, soil, pest, and income trade-offs'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawer('rotations')}
                      className={`text-[13px] cursor-pointer shrink-0 ${linkAccent}`}
                    >
                      {lang === 'hi' ? 'सभी योजनाएं →' : 'Compare plan →'}
                    </button>
                  </div>

                  {/* Goal Picker */}
                  <div className="flex flex-wrap gap-1.5">
                    {PRIORITY_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPriority(key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          priority === key ? btnPrimary : btnSecondary
                        }`}
                      >
                        {localizePriorityName(key, lang)}
                      </button>
                    ))}
                  </div>

                  {/* Current vs Recommended hairline split */}
                  <div className={`grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x ${dividerClass} border-y ${dividerClass} py-3.5 gap-3 sm:gap-0`}>
                    <div className="sm:pr-4">
                      <div className={`text-xs font-semibold uppercase tracking-wide ${textMuted}`}>
                        {d.currentCropLabel}
                      </div>
                      <div className={`text-base font-bold mt-0.5 ${textPrimary}`}>{currentCropLabel}</div>
                      {rankedCrops[0] && (
                        <div className={`text-[13px] mt-1 ${textSecondary}`}>
                          {rankedCrops[0].evidence.healthy_days_pct.toFixed(0)}%{' '}
                          {lang === 'hi' ? 'अच्छे दिन' : 'healthy days'} ·{' '}
                          {rankedCrops[0].evidence.drought_days_pct.toFixed(0)}%{' '}
                          {lang === 'hi' ? 'सूखा जोखिम' : 'drought-risk days'}
                        </div>
                      )}
                    </div>
                    <div className="pt-3 sm:pt-0 sm:pl-4">
                      <div className={`text-xs font-semibold uppercase tracking-wide ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                        {d.recommendedCropLabel}
                      </div>
                      <div className={`text-base font-bold mt-0.5 ${textPrimary}`}>
                        {bestCropLabel ?? currentCropLabel}
                      </div>
                      {bestSwitch && (
                        <div className={`text-[13px] mt-1 font-medium ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                          {bestSwitch.et_savings_pct && bestSwitch.et_savings_pct > 0
                            ? lang === 'hi'
                              ? `${bestSwitch.et_savings_pct.toFixed(0)}% पानी बचत`
                              : `Saves ${bestSwitch.et_savings_pct.toFixed(0)}% water`
                            : `${bestSwitch.evidence.avg_et_water_demand.toFixed(1)} ${d.perDayUnit}`}{' '}
                          · {bestSwitch.evidence.healthy_days_pct.toFixed(0)}%{' '}
                          {lang === 'hi' ? 'अच्छे दिन' : 'healthy days'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Trade-off breakdown + rationale + assumptions */}
                  {bestSwitch && tradeOffs && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[13px]">
                        <div>
                          <div className={`text-xs font-medium ${textMuted}`}>{d.waterMetric}</div>
                          <div className={`font-semibold mt-0.5 ${textPrimary}`}>
                            {bestSwitch.evidence.avg_et_water_demand.toFixed(1)} {d.perDayUnit}
                          </div>
                        </div>
                        <div>
                          <div className={`text-xs font-medium ${textMuted}`}>{d.n2Metric}</div>
                          <div className={`font-semibold mt-0.5 ${textPrimary}`}>{tradeOffs.nitrogen_n2}</div>
                        </div>
                        <div>
                          <div className={`text-xs font-medium ${textMuted}`}>{d.pestMetric}</div>
                          <div className={`font-semibold mt-0.5 ${textPrimary}`}>{tradeOffs.pest_cycle}</div>
                        </div>
                        <div>
                          <div className={`text-xs font-medium ${textMuted}`}>{d.incomeMetric}</div>
                          <div className={`font-semibold mt-0.5 ${textPrimary}`}>{tradeOffs.cash_income}</div>
                        </div>
                      </div>

                      <p className={`text-[13px] leading-relaxed ${textSecondary}`}>
                        {localizeRotationReason(bestSwitch, selectedZone?.city ?? selectedCity, lang)}
                      </p>

                      <div className={`text-xs leading-relaxed border-t pt-2.5 ${dividerClass} ${textMuted}`}>
                        <span className="font-semibold">
                          {lang === 'hi' ? 'मान्यताएं व सावधानी:' : 'Assumptions & note:'}
                        </span>{' '}
                        {assumptionNote}
                      </div>
                    </div>
                  )}

                  {/* Top 3 Fit Bars */}
                  {rankedCrops.length > 0 && (
                    <div className={`space-y-2 border-t pt-3 ${dividerClass}`}>
                      {rankedCrops.slice(0, 3).map((item, idx) => {
                        const pct = Math.max(0, Math.min(100, item.evidence.healthy_days_pct));
                        const shortName = localizeCropRotation(item.crop_rotation, lang)
                          .split('->')
                          .map((s) => s.trim())
                          .join(' · ');
                        const segs = 16;
                        return (
                          <div key={`${item.rank}-${item.crop_rotation}`} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[13px]">
                              <span className={`font-medium ${textPrimary}`}>
                                #{idx + 1} · {shortName}
                              </span>
                              <span className={`font-semibold tabular-nums shrink-0 ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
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
                                  style={{ background: getSegmentColor(pct / 100, sIdx, segs, sunlight) }}
                                />
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Non-Duplicated Field & Soil Profile (Zero repeated moisture or temp!) */}
                <div className={`lg:col-span-5 ${cardClass} p-4 sm:p-5 space-y-3`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className={`text-base font-bold ${textPrimary}`}>
                        {lang === 'hi' ? 'मिट्टी और भूमि प्रोफ़ाइल' : 'Field & Soil Profile'}
                      </h3>
                      <p className={`text-xs mt-0.5 ${textMuted}`}>
                        {lang === 'hi' ? '0–30 सेमी मिट्टी व उपग्रह जानकारी' : '0–30 cm soil & satellite metadata'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('field')}
                      className={`text-[13px] cursor-pointer shrink-0 ${linkAccent}`}
                    >
                      {lang === 'hi' ? 'मैप खोलें →' : 'Field Map →'}
                    </button>
                  </div>

                  <dl className={`divide-y ${dividerClass} text-[13px]`}>
                    <div className="py-3 flex items-center justify-between gap-3">
                      <dt className={textSecondary}>{d.soilPh}</dt>
                      <dd className="text-right">
                        <span className={`font-bold tabular-nums ${textPrimary}`}>
                          {soilPh != null ? soilPh.toFixed(1) : '--'}
                        </span>
                        {soilPhStatus && (
                          <span className={`ml-2 text-xs font-semibold ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                            {soilPhStatus}
                          </span>
                        )}
                      </dd>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-3">
                      <dt className={textSecondary}>{d.farmOverviewTitle}</dt>
                      <dd className="text-right">
                        <div className={`font-semibold ${textPrimary}`}>
                          {localizeSoilTexture(selectedZone?.soil_texture ?? 'Alluvial Loam', lang)}
                        </div>
                        <div className={`text-xs ${textMuted}`}>
                          {slopeDeg != null
                            ? slopeDeg < 2
                              ? lang === 'hi' ? 'समतल जमीन' : 'Flat land'
                              : lang === 'hi' ? `हल्की ढलान (${slopeDeg.toFixed(1)}°)` : `Gentle slope (${slopeDeg.toFixed(1)}°)`
                            : lang === 'hi' ? 'खेती योग्य भूमि' : 'Level farmland'}
                        </div>
                      </dd>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-3">
                      <dt className={textSecondary}>
                        {lang === 'hi' ? 'जैविक कार्बन (मिट्टी ताकत)' : 'Organic Matter (SOC)'}
                      </dt>
                      <dd className={`font-semibold tabular-nums ${textPrimary}`}>
                        {soilSoc != null
                          ? `${soilSoc.toFixed(1)} g/kg · ${
                              soilSoc >= 8
                                ? lang === 'hi' ? 'मजबूत' : 'Rich'
                                : soilSoc >= 5
                                  ? lang === 'hi' ? 'मध्यम' : 'Moderate'
                                  : lang === 'hi' ? 'खाद डालें' : 'Needs Compost'
                            }`
                          : lang === 'hi' ? 'जांच लंबित' : 'Pending sync'}
                      </dd>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-3">
                      <dt className={textSecondary}>
                        {lang === 'hi' ? 'फसल वृद्धि स्थिति' : 'Crop State'}
                      </dt>
                      <dd className={`font-semibold text-right ${stressMeta.colorClass}`}>
                        {fieldStateText}
                      </dd>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-3">
                      <dt className={textSecondary}>
                        {lang === 'hi' ? 'उपग्रह छवि दिनांक' : 'Satellite Image Date'}
                      </dt>
                      <dd className="text-right">
                        <div className={`font-semibold tabular-nums ${textPrimary}`}>
                          {imageDateStr ?? '--'}
                        </div>
                        {cloudCoverPct !== null && (
                          <div className={`text-xs ${textMuted}`}>
                            {lang === 'hi' ? `बादल: ${cloudCoverPct}%` : `Cloud cover: ${cloudCoverPct}%`}
                          </div>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>
            </div>
          ) : (
            /* TAB 2: DEDICATED FIELD MAP & DIRECT ZONE ACTIONS */
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className={`${expandedMap ? 'lg:col-span-12' : 'lg:col-span-8'} ${cardClass} p-4 sm:p-5 space-y-3.5`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className={`text-base font-bold ${textPrimary}`}>{d.fieldOverviewTitle}</h2>
                    <p className={`text-[13px] mt-0.5 ${textSecondary}`}>
                      {imageDateStr
                        ? lang === 'hi'
                          ? `उपग्रह छवि: ${imageDateStr}${cloudCoverPct != null ? ` · बादल ${cloudCoverPct}%` : ''}`
                          : `Sentinel-2 pass: ${imageDateStr}${cloudCoverPct != null ? ` · ${cloudCoverPct}% cloud` : ''}`
                        : lang === 'hi'
                          ? 'किसी कोने को जांचने के लिए उस पर क्लिक करें'
                          : 'Click any zone to inspect its health'}
                    </p>
                  </div>

                  {/* Clearly labeled map controls */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                      aria-label={d.tooltipZoomIn}
                      className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${btnSecondary}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'बड़ा' : 'Zoom'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                      aria-label={d.tooltipZoomOut}
                      className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${btnSecondary}`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'छोटा' : 'Out'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZoomLevel(1);
                        setSelectedCorner('FIELD');
                      }}
                      aria-label={d.tooltipCenterField}
                      className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${btnSecondary}`}
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'रीसेट' : 'Reset'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedMap((prev) => !prev)}
                      aria-label={expandedMap ? d.tooltipShowPanel : d.tooltipExpandMap}
                      className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${btnSecondary}`}
                    >
                      {expandedMap ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      <span>{expandedMap ? (lang === 'hi' ? 'पैनल' : 'Panel') : (lang === 'hi' ? 'पूरा' : 'Expand')}</span>
                    </button>
                  </div>
                </div>

                {/* Layer Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                            layerMode === t.id ? btnPrimary : btnSecondary
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                  </div>

                  {/* Overlay Opacity slider right where farmers need it */}
                  {layerMode !== 'photo' && layerMode !== 's2rgb' && (
                    <label className={`inline-flex items-center gap-2 text-xs font-semibold ${textSecondary}`}>
                      <span>{lang === 'hi' ? 'पारदर्शिता' : 'Tint'}: {opacity}%</span>
                      <input
                        type="range"
                        min={15}
                        max={85}
                        value={opacity}
                        onChange={(e) => setOpacity(Number(e.target.value))}
                        className="w-24 accent-[#356B2B]"
                      />
                    </label>
                  )}
                </div>

                {/* Map Frame */}
                <div className={`relative rounded-xl overflow-hidden border bg-[#1B2618] flex items-center justify-center p-3 sm:p-5 min-h-[340px] sm:min-h-[400px] ${dividerClass}`}>
                  {!imgError && (
                    <img
                      src={aerialUrl}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-110 blur-[7px] brightness-[0.55]"
                    />
                  )}

                  <div
                    className="relative z-10 w-full max-w-[480px] rounded-xl overflow-hidden border-2 border-dashed border-white/85 shadow-[0_14px_38px_rgba(0,0,0,0.45)] transition-transform duration-200"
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
                      <div className="w-full h-full flex items-center justify-center text-sm text-white/90 px-6 text-center bg-[#182215]">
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

                    {/* Subtle high-contrast quadrant labels pinned neatly to outer corners so land stays clear */}
                    <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 pointer-events-none">
                      {(['NW', 'NE', 'SW', 'SE'] as const).map((corner) => {
                        const zAction = zoneActions.find((z) => z.corner === corner);
                        const isSelected = selectedCorner === corner;
                        const dotClass =
                          zAction?.severity === 'critical'
                            ? 'bg-red-500'
                            : zAction?.severity === 'warning'
                              ? 'bg-amber-400'
                              : 'bg-emerald-400';
                        const align =
                          corner === 'NW'
                            ? 'items-start justify-start'
                            : corner === 'NE'
                              ? 'items-start justify-end'
                              : corner === 'SW'
                                ? 'items-end justify-start'
                                : 'items-end justify-end';

                        return (
                          <button
                            key={corner}
                            type="button"
                            onClick={() => setSelectedCorner(isSelected ? 'FIELD' : corner)}
                            className={`pointer-events-auto border border-white/30 flex p-2 cursor-pointer transition-colors ${align} ${
                              isSelected ? 'ring-2 ring-inset ring-white bg-white/[0.12]' : 'hover:bg-white/[0.06]'
                            }`}
                          >
                            <span className="px-2 py-1 rounded-lg bg-black/78 backdrop-blur-sm border border-white/25 text-left leading-tight">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
                                {corner}
                                {zAction?.greenPct != null && (
                                  <span className="text-white/90 font-semibold tabular-nums">
                                    {zAction.greenPct}%
                                  </span>
                                )}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Health Legend + Live Readout */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className={`flex flex-wrap items-center gap-4 text-xs font-semibold ${textSecondary}`}>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                      {d.healthyLegend} (≥50%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                      {lang === 'hi' ? 'जल्द जांचें' : 'Action Soon'} (35–49%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
                      {lang === 'hi' ? 'तुरंत जांचें' : 'Act Now'} (&lt;35%)
                    </span>
                  </div>
                  <div className={`text-xs font-semibold ${textPrimary}`}>
                    {selectedCornerData
                      ? `${localizeCornerName(CORNER_KEY_MAP[selectedCorner as Exclude<CornerId, 'FIELD'>], lang)}: ${Math.round(Math.max(0, Math.min(1, selectedCornerData.mean_ndvi)) * 100)}% ${d.greennessWord} · ${selectedCornerData.mean_ndwi > 0.05 ? d.moist : d.moderateDry}`
                      : hoverText ?? d.hoverPrompt}
                  </div>
                </div>
              </div>

              {/* Zone Action Checklist (sorted weakest first!) */}
              {!expandedMap && (
                <div className={`lg:col-span-4 ${cardClass} p-4 sm:p-5 space-y-3`}>
                  <div>
                    <h3 className={`text-base font-bold ${textPrimary}`}>
                      {lang === 'hi' ? 'कोने के अनुसार कदम' : 'Zone Actions'}
                    </h3>
                    <p className={`text-[13px] mt-0.5 ${textSecondary}`}>
                      {lang === 'hi'
                        ? 'सबसे कमजोर कोना सबसे ऊपर है। चुनने के लिए क्लिक करें।'
                        : 'Weakest zone appears first. Tap any corner to highlight it.'}
                    </p>
                  </div>

                  <div className={`divide-y ${dividerClass}`}>
                    {zoneActions.map((z) => {
                      const isSel = selectedCorner === z.corner;
                      const dotClass =
                        z.severity === 'critical'
                          ? 'bg-red-500'
                          : z.severity === 'warning'
                            ? 'bg-amber-400'
                            : 'bg-emerald-500';
                      const actionVerb =
                        z.severity === 'critical'
                          ? lang === 'hi'
                            ? `तुरंत ${z.label} जांचें`
                            : `Scout ${z.label} now`
                          : z.severity === 'warning'
                            ? lang === 'hi'
                              ? `${z.label} कोना देखें`
                              : `Scout ${z.label} corner`
                            : lang === 'hi'
                              ? `${z.label} सामान्य है`
                              : `${z.label} looks healthy`;

                      return (
                        <button
                          key={z.corner}
                          type="button"
                          onClick={() => setSelectedCorner(isSel ? 'FIELD' : z.corner)}
                          className={`w-full py-3 px-2.5 text-left flex items-center justify-between gap-3 rounded-xl transition-colors cursor-pointer ${
                            isSel
                              ? sunlight
                                ? 'bg-[#E7EDE2]'
                                : 'bg-white/14'
                              : sunlight
                                ? 'hover:bg-[#EEF2EB]'
                                : 'hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className={`text-sm font-bold flex items-center gap-2 ${textPrimary}`}>
                              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotClass}`} />
                              <span className="truncate">{actionVerb}</span>
                            </div>
                            <div className={`text-xs pl-4.5 ${textSecondary}`}>
                              {z.greenPct != null ? `${z.greenPct}% ${d.greennessWord}` : d.stressPending}
                              {z.moistureWord ? ` · ${z.moistureWord}` : ''}
                            </div>
                          </div>
                          <span
                            className={`text-xs font-bold shrink-0 ${
                              z.severity === 'critical'
                                ? sunlight ? 'text-red-800' : 'text-red-300'
                                : z.severity === 'warning'
                                  ? sunlight ? 'text-amber-900' : 'text-amber-300'
                                  : sunlight ? 'text-emerald-900' : 'text-emerald-300'
                            }`}
                          >
                            {z.severity === 'critical'
                              ? lang === 'hi' ? 'जरूरी' : 'Act Now'
                              : z.severity === 'warning'
                                ? lang === 'hi' ? 'जांचें' : 'Soon'
                                : lang === 'hi' ? 'सही' : 'Good'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {/* DRAWERS FOR VILLAGE SEARCH, ROTATION COMPARISON, WEATHER DETAILS & SYSTEM */}
      {drawer !== 'none' && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl p-5 space-y-4 ${modalClass}`}>
            <div className={`flex items-center justify-between border-b pb-3 ${dividerClass}`}>
              <h2 className={`text-base font-bold ${textPrimary}`}>
                {drawer === 'search' && `${d.drawerSearchTitle} (${zones.length} ${d.drawerZonesSuffix})`}
                {drawer === 'rotations' && d.drawerRotationsTitle}
                {drawer === 'weather' && d.drawerWeatherTitle}
                {drawer === 'system' && d.drawerSystemTitle}
              </h2>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                aria-label="Close panel"
                className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${btnSecondary}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawer === 'search' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block text-xs font-semibold mb-1 ${textSecondary}`}>
                      {copy.login.cityLabel}
                    </label>
                    <select
                      value={selectedCity}
                      onChange={(e) => handleCityChange(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-sm ${
                        sunlight
                          ? 'bg-[#F7F9F5] border-[#B8C6AE] text-[#111827]'
                          : 'bg-white/10 border-white/25 text-white'
                      }`}
                    >
                      {cityNames.map((city) => {
                        const stats = cities.find((c) => c.city === city);
                        return (
                          <option
                            key={city}
                            value={city}
                            className={sunlight ? 'bg-white text-[#111827]' : 'bg-[#172114] text-white'}
                          >
                            {localizeCity(city, lang)} {stats ? `(${stats.areas_count} ${d.areasCountUnit})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className={`block text-xs font-semibold mb-1 ${textSecondary}`}>
                      {d.filterAreaLabel}
                    </label>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={d.filterPlaceholder}
                      className={`w-full h-9 px-3 rounded-lg border text-sm ${
                        sunlight
                          ? 'bg-[#F7F9F5] border-[#B8C6AE] text-[#111827] placeholder:text-[#6B7280]'
                          : 'bg-white/10 border-white/25 text-white placeholder:text-white/55'
                      }`}
                    />
                  </div>
                </div>

                <div className={`max-h-72 overflow-y-auto divide-y rounded-xl border ${dividerClass}`}>
                  {filteredZonesSearch.slice(0, 40).map((z) => (
                    <button
                      key={z.zone_id}
                      type="button"
                      onClick={() => {
                        onSelectZone(z.zone_id);
                        setDrawer('none');
                      }}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 cursor-pointer ${
                        z.zone_id === selectedZoneId
                          ? sunlight ? 'bg-emerald-50' : 'bg-emerald-500/20'
                          : sunlight ? 'bg-white hover:bg-[#EEF2EB]' : 'hover:bg-white/10'
                      }`}
                    >
                      <div>
                        <div className={`text-sm font-semibold ${textPrimary}`}>{localizeAreaName(z.area, lang)}</div>
                        <div className={`text-xs ${textSecondary}`}>
                          {localizeCity(z.city, lang)} · {localizeCropRotation(z.current_rotation, lang)}
                        </div>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                        {z.has_persisted_run ? d.syncedTag : localizeCity(z.city, lang)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {drawer === 'weather' && (
              <div className="space-y-3 text-[13px]">
                {prediction?.stress_diagnosis ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className={`rounded-xl p-3.5 space-y-1 ${subRowBg}`}>
                        <div className={`text-xs font-medium ${textMuted}`}>{d.stressDriverTitle}</div>
                        <div className={`font-bold text-sm ${textPrimary}`}>
                          {localizeStressDriver(prediction.stress_diagnosis.predicted_driver, lang)}
                        </div>
                        <div className={`text-xs font-semibold ${stressMeta.colorClass}`}>
                          {stressMeta.text}
                          {prediction.stress_diagnosis.confidence_pct != null &&
                            ` · ${prediction.stress_diagnosis.confidence_pct.toFixed(0)}% confidence`}
                        </div>
                      </div>
                      <div className={`rounded-xl p-3.5 space-y-1 ${subRowBg}`}>
                        <div className={`text-xs font-medium ${textMuted}`}>{d.balance7dTitle}</div>
                        <div className={`font-bold text-sm ${textPrimary}`}>
                          {prediction.forecast_7d?.rain_mm != null
                            ? `${prediction.forecast_7d.rain_mm.toFixed(1)}${unitMm} ${d.rainUnit}`
                            : `${totalRain14d.toFixed(1)}${unitMm} (${d.days14Unit})`}{' '}
                          ·{' '}
                          {prediction.forecast_7d?.et0_demand_mm != null
                            ? `${prediction.forecast_7d.et0_demand_mm.toFixed(1)}${unitMm} ${d.et0Label}`
                            : '--'}
                        </div>
                        <div className={`text-xs ${textSecondary}`}>
                          {prediction.irrigation_urgency
                            ? localizeIrrigationUrgency(prediction.irrigation_urgency, lang)
                            : d.activeStatus}
                        </div>
                      </div>
                    </div>

                    {lang !== 'hi' &&
                      prediction.farmer_explanation_why &&
                      prediction.farmer_explanation_why.length > 0 && (
                        <ul className={`space-y-1.5 rounded-xl p-3.5 ${subRowBg} ${textSecondary}`}>
                          {prediction.farmer_explanation_why.map((line, idx) => (
                            <li key={idx}>• {line}</li>
                          ))}
                        </ul>
                      )}
                  </>
                ) : (
                  <div className={`rounded-xl p-4 flex items-center justify-between gap-3 flex-wrap ${subRowBg} ${textSecondary}`}>
                    <span>{d.runCheckPrompt} {localizedAreaName}.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawer('none');
                        void handleRunWorkflow();
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${btnPrimary}`}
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
                  <div className={`text-xs font-semibold mb-2 ${textSecondary}`}>
                    {copy.lab.goalLabel}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRIORITY_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPriority(key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          priority === key ? btnPrimary : btnSecondary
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
                        className={`rounded-xl p-3.5 space-y-1.5 text-[13px] ${subRowBg}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-sm font-bold ${textPrimary}`}>
                            #{idx + 1}: {localizeCropRotation(item.crop_rotation, lang)}
                          </span>
                          <span className={`text-xs font-bold tabular-nums ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                            {item.evidence.healthy_days_pct.toFixed(0)}{d.healthyDaysSuffix}
                          </span>
                        </div>
                        <p className={textSecondary}>
                          {localizeRotationReason(item, selectedZone?.city ?? selectedCity, lang)}
                        </p>
                        <div className={`flex flex-wrap gap-3 text-xs ${textMuted}`}>
                          <span>{d.waterMetric}: {item.evidence.avg_et_water_demand.toFixed(1)} {d.perDayUnit}</span>
                          <span>{lang === 'hi' ? 'सूखा जोखिम' : 'Drought risk'}: {item.evidence.drought_days_pct.toFixed(0)}%</span>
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
                  <div className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 ${
                    sunlight ? 'bg-emerald-50 border-emerald-400 text-emerald-950' : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-50'
                  }`}>
                    <span>{batchMessage}</span>
                    <button
                      type="button"
                      onClick={() => setBatchMessage(null)}
                      aria-label="Dismiss status"
                      className="cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {adminKeyPromptAction && (
                  <form
                    onSubmit={submitAdminKeyPrompt}
                    className={`rounded-xl p-3 flex flex-wrap items-center gap-2 ${subRowBg}`}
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
                      className={`flex-1 min-w-[180px] h-9 px-3 rounded-lg border text-xs ${
                        sunlight
                          ? 'bg-white border-[#B8C6AE] text-[#111827] placeholder:text-[#6B7280]'
                          : 'bg-white/10 border-white/25 text-white placeholder:text-white/55'
                      }`}
                    />
                    <button type="submit" className={`h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${btnPrimary}`}>
                      {lang === 'hi' ? 'चलाएं' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminKeyPromptAction(null);
                        setAdminKeyInput('');
                      }}
                      className={`h-9 px-3 rounded-lg text-xs cursor-pointer ${btnSecondary}`}
                    >
                      {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                    </button>
                  </form>
                )}

                {workflowStatus && (
                  <div className={`divide-y rounded-xl border overflow-hidden ${dividerClass}`}>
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
                          className={`px-3.5 py-2 flex items-center justify-between gap-3 ${
                            sunlight ? 'bg-[#F7F9F5]' : 'bg-white/[0.04]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className={`font-semibold text-xs ${textPrimary}`}>{locNode.label}</div>
                            <div className={`text-xs truncate ${textSecondary}`}>{locNode.summary}</div>
                          </div>
                          <span className={`text-xs font-bold shrink-0 uppercase ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                            {locNode.status}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <span className={`inline-flex items-center gap-1.5 text-xs ${textSecondary}`}>
                    <ShieldCheck className={`w-4 h-4 ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`} />
                    {d.integrityLabel}: {mainAudit?.overall_integrity ?? d.readyStatus} ({recentRuns.length} {d.loggedRunsSuffix})
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleToggleScheduler}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${btnSecondary}`}
                    >
                      {d.autoSyncBtn}: {workflowStatus?.scheduler?.enabled ? d.onLabel : d.offLabel}
                    </button>
                    <button
                      type="button"
                      onClick={handleBatchSync}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${btnPrimary}`}
                    >
                      {d.syncTop3Btn} ({localizedCityName})
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bhoomi chat panel docked to top header button — zero floating overlap on cards */}
      <FarmerChatbot
        open={chatOpen}
        onOpenChange={setChatOpen}
        hideLauncher
        sunlight={sunlight}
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
