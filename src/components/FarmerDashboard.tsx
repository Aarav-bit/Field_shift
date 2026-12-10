import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckSquare,
  CloudRain,
  Crosshair,
  Droplets,
  Layers,
  Loader2,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sprout,
  Square,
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
  localizeHeadlineSummary,
  localizeIrrigationUrgency,
  localizePriorityName,
  localizeQuadrantAction,
  localizeRotationReason,
  localizeSoilTexture,
  localizeStressDriver,
  localizeTradeoffs,
  localizeWorkflowNodeMeta,
} from '../i18n/localizeDomainData';
import { LeftSidebarNav } from './LeftSidebarNav';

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
  if (score === null) return { text: d.stressPending, colorClass: 'text-white/55' };
  if (score < 30) return { text: d.stressLow, colorClass: 'text-[#84D16A]' };
  if (score < 60) return { text: d.stressMedium, colorClass: 'text-[#EAB34B]' };
  return { text: d.stressHigh, colorClass: 'text-[#EF6B5B]' };
}

function getSegmentColor(fillRatio: number, segIdx: number, totalSegs: number): string {
  const segPos = (segIdx + 0.5) / totalSegs;
  if (segPos > fillRatio) return 'rgba(255,255,255,0.14)';
  if (segPos < 0.45) return '#67C25A';
  if (segPos < 0.78) return '#D99E38';
  return '#DC5848';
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

  // Spatial map states
  const [layerMode, setLayerMode] = useState<LayerMode>('ndvi');
  const [opacity, setOpacity] = useState<number>(64);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [selectedCorner, setSelectedCorner] = useState<CornerId>('FIELD');
  const [popoverOpen, setPopoverOpen] = useState<boolean>(true);
  const [layerStripOpen, setLayerStripOpen] = useState<boolean>(true);
  const [hoverText, setHoverText] = useState<string | null>(null);
  const [imgError, setImgError] = useState<boolean>(false);
  const [expandedMap, setExpandedMap] = useState<boolean>(false);
  const [checkedByZone, setCheckedByZone] = useState<Record<string, Record<number, boolean>>>({});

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
      setHoverText(`${layerMode.toUpperCase()}: ${d.cloudMask} (${rIdx}, ${cIdx})`);
      return;
    }
    setHoverText(`${layerMode.toUpperCase()} ${Number(val).toFixed(3)} · ${classifyPixel(layerMode, val, d)}`);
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

  const meanNdvi = heatmap?.summary?.mean_ndvi ?? prediction?.ndvi_5yr_anomaly?.live_ndvi ?? null;
  const fieldStateText = localizeFieldState(
    heatmap?.summary?.detected_field_state ?? 'Active Monitoring',
    lang
  );

  const soilPh = soilgrids?.rootzone_15_30cm?.ph ?? soilgrids?.surface_0_5cm?.ph ?? null;
  const soilSoc =
    soilgrids?.rootzone_15_30cm?.soil_organic_carbon_g_kg ??
    soilgrids?.surface_0_5cm?.soil_organic_carbon_g_kg ??
    null;

  const minElev = heatmap?.elevation?.min_elevation_m ?? demTerrain?.min_elevation_m;
  const maxElev = heatmap?.elevation?.max_elevation_m ?? demTerrain?.max_elevation_m;
  const reliefDrop = heatmap?.elevation?.relief_drop_m ?? demTerrain?.relief_drop_m ?? null;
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

  const checklistRows = useMemo(() => {
    if (lang !== 'hi' && advisory?.advisory?.immediate_farmer_checklist?.length) {
      return advisory.advisory.immediate_farmer_checklist.slice(0, 3).map((txt, idx) => ({
        icon: idx === 0 ? 'water' : idx === 1 ? 'soil' : 'plan',
        text: txt,
        tag: idx === 0 ? d.priorityTag : idx === 1 ? d.cornerCareTag : d.advisoryTag,
      }));
    }
    const weakestCorner = prediction?.parcel_quadrant_diagnostics?.weakest_zone;
    const weakestLabel = weakestCorner ? localizeCornerName(weakestCorner, lang) : '';
    const bestCropLabel = bestSwitch ? localizeCropRotation(bestSwitch.crop_rotation, lang) : '';
    return [
      {
        icon: 'water',
        text:
          wetnessPct != null && wetnessPct < 45
            ? `${d.scheduleIrrigationPrefix} (${wetnessPct}% ${d.nasaMoistureSuffix})`
            : d.monitorMoistureTask,
        tag: latestTelemetry?.date.slice(5) ?? d.todayTag,
      },
      {
        icon: 'soil',
        text: weakestLabel
          ? `${d.inspectPrefix} ${weakestLabel} ${d.cornerStressSuffix}`
          : d.inspectWeakestFallback,
        tag: d.scan10mTag,
      },
      {
        icon: 'plan',
        text: bestCropLabel
          ? `${d.reviewPrefix} ${bestCropLabel}${d.cropSwitchSuffix ? ` ${d.cropSwitchSuffix}` : ''}`
          : d.compareRotationsFallback,
        tag: d.planTag,
      },
    ];
  }, [lang, advisory, wetnessPct, latestTelemetry, prediction, bestSwitch, d]);

  const aerialUrl = fieldshiftApi.getAerialPhotoUrl(selectedZoneId);
  const s2RgbUrl = heatmap ? fieldshiftApi.getSentinelRgbUrl(selectedZoneId) : aerialUrl;
  const photoSrc =
    layerMode === 's2rgb' && heatmap
      ? fieldshiftApi.getSentinelRgbUrl(selectedZoneId)
      : aerialUrl;

  const cols = heatmap?.grid_shape?.[1] ?? 78;
  const rows = heatmap?.grid_shape?.[0] ?? 76;

  const windowCurvePath = useMemo(() => {
    if (recent14.length < 2) return 'M 4 26 Q 36 24, 70 14 T 140 20';
    const w = 144;
    const h = 34;
    const vals = recent14.map((r) => r.et0_fao_mm ?? r.temp_max_C);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    return vals
      .map((v, i) => {
        const x = 4 + (i / (vals.length - 1)) * (w - 8);
        const y = h - 6 - ((v - min) / (max - min || 1)) * (h - 12);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [recent14]);

  const rawEnglishQuote =
    advisory?.advisory?.area_summary ||
    rotations?.farmer_verdict?.plain_english_summary ||
    'Select a Zone 1 agricultural area or run live pipeline check to view current NASA moisture and rotation advice.';
  const headlineQuote = localizeHeadlineSummary(lang, rawEnglishQuote, {
    city: selectedZone?.city ?? selectedCity,
    currentCrop: selectedZone?.current_rotation ?? 'Sugarcane / Wheat',
    prediction,
    rotations,
  });
  const localizedAreaName = localizeAreaName(
    selectedZone?.area ?? 'Daurala Sugar Basin Central',
    lang
  );
  const localizedCityName = localizeCity(selectedZone?.city ?? selectedCity, lang);
  const localizedTehsilName = selectedZone
    ? localizeAreaName(selectedZone.tehsil, lang)
    : '';
  const unitMm = lang === 'hi' ? 'मिमी' : 'mm';

  return (
    <div className="relative min-h-screen lg:h-screen lg:overflow-hidden bg-[#0E0F0B] text-[#F1F3EE] flex flex-col lg:flex-row select-none">
      {/* FULL-SCREEN CONTINUOUS AERIAL FARMLAND BACKGROUND */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src={aerialUrl}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover scale-105 brightness-[0.82] saturate-[1.12]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 40% 50%, rgba(16,17,12,0.12) 20%, rgba(14,15,11,0.52) 100%)',
          }}
        />
      </div>

      {/* LEFT SIDE NAVBAR ONLY */}
      <LeftSidebarNav
        currentView="dashboard"
        lang={lang}
        backendOnline={backendOnline}
        farmerProfile={farmerProfile}
        onNavigateHome={onOpenHome}
        onNavigateDashboard={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onChangeLang={onChangeLang}
        onOpenProfile={onOpenLogin}
      />

      {/* CENTER INTERACTIVE SPATIAL PARCEL MAP VIEWPORT */}
      <section className="relative z-10 flex-1 min-h-[540px] lg:min-h-0 overflow-hidden">
          {/* Top Row over Map: Left Search Icon · Bare Center Title · Right Expand Icon */}
          <div className="absolute top-3 left-4 right-4 z-20 flex items-center justify-between gap-3 pointer-events-none">
            <button
              type="button"
              onClick={() => setDrawer(drawer === 'search' ? 'none' : 'search')}
              title={d.tooltipSearch}
              aria-label={d.tooltipSearch}
              className="w-9 h-9 rounded-xl bg-[#181813]/75 backdrop-blur-xl border border-white/15 text-white/90 hover:text-white hover:bg-[#23231C]/90 flex items-center justify-center shadow-lg pointer-events-auto cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <div className="text-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
              <div className="text-xs font-semibold text-white/90 tracking-tight">
                {localizedAreaName}
              </div>
              <div className="text-[10.5px] text-white/70">
                {selectedZone ? `${localizedCityName}, ${localizedTehsilName}` : `${copy.heroBento.zoneReadyTitlePrefix} 1`} ·{' '}
                {zones.length || 245} {d.activeAreasUnit}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setExpandedMap((prev) => !prev)}
              title={expandedMap ? d.tooltipShowPanel : d.tooltipExpandMap}
              aria-label={expandedMap ? d.tooltipShowPanel : d.tooltipExpandMap}
              className="w-9 h-9 rounded-xl bg-[#181813]/75 backdrop-blur-xl border border-white/15 text-white/90 hover:text-white flex items-center justify-center shadow-lg pointer-events-auto cursor-pointer"
            >
              {expandedMap ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Active Georeferenced Sentinel-2 / Aerial Parcel Stage (Exact 1:1 EPSG:3857 Alignment) */}
          <div
            className={`absolute inset-0 flex items-center justify-center p-4 sm:p-8 transition-all duration-200 ${
              popoverOpen && !expandedMap ? 'lg:pl-[300px] lg:pr-14 lg:py-10' : 'lg:p-10'
            }`}
          >
            <div
              className="relative w-full max-w-[600px] max-h-full rounded-xl overflow-hidden shadow-[0_20px_70px_rgba(0,0,0,0.55)] border border-dashed border-white/80 bg-[#101610]/70 transition-transform duration-200"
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
                <div className="w-full h-full flex items-center justify-center text-xs text-white/70 px-6 text-center">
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

              {/* Interactive 4 Quadrant Markers */}
              <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 pointer-events-none">
                {(['NW', 'NE', 'SW', 'SE'] as const).map((corner) => {
                  const backendKey = CORNER_KEY_MAP[corner];
                  const isSelected = selectedCorner === corner;
                  const isWeakest =
                    prediction?.parcel_quadrant_diagnostics?.weakest_zone === backendKey ||
                    prediction?.parcel_quadrant_diagnostics?.weakest_zone === corner;
                  const qStat = quadrantStats?.[backendKey] ?? quadrantStats?.[corner];
                  return (
                    <button
                      key={corner}
                      type="button"
                      onClick={() => {
                        setSelectedCorner(isSelected ? 'FIELD' : corner);
                        setPopoverOpen(true);
                      }}
                      className={`pointer-events-auto relative border border-white/20 transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer group ${
                        isSelected ? 'ring-1 ring-inset ring-white/85 bg-white/[0.06]' : 'hover:bg-white/[0.05]'
                      }`}
                    >
                      <Sprout
                        className={`w-4 h-4 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] transition-transform group-hover:scale-110 ${
                          isSelected
                            ? 'text-[#BBE29B]'
                            : isWeakest
                              ? 'text-[#F5B076]'
                              : 'text-white/95'
                        }`}
                      />
                      <span className="text-[11px] font-bold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] tracking-tight">
                        {localizeCornerName(corner, lang, true)} {d.sectorSuffix}
                      </span>
                      <span className="text-[9.5px] font-medium text-white/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                        {qStat
                          ? `NDVI ${qStat.mean_ndvi.toFixed(2)}${isWeakest ? ` · ${d.weakestTag}` : ''}`
                          : isWeakest
                            ? d.needsCareTag
                            : localizeCropRotation(
                                selectedZone?.current_rotation?.split('/')[0]?.trim() ?? d.cropFallback,
                                lang
                              )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[10px]">
                <span className="px-2 py-0.5 rounded bg-black/55 backdrop-blur-md text-white/90 truncate">
                  {hoverText ?? d.hoverPrompt}
                </span>
                <span className="px-2 py-0.5 rounded bg-black/55 backdrop-blur-md text-[#BBE29B] font-medium shrink-0">
                  {activeRaster ? activeRaster.label : layerMode === 's2rgb' ? d.sentinelRgb : d.aerialView}
                </span>
              </div>
            </div>
          </div>

          {/* FLOATING FIELD INSPECTION POPOVER CARD */}
          {popoverOpen && (
            <div className="hidden md:block absolute left-5 bottom-16 lg:top-[18%] lg:bottom-auto z-20 w-[278px] rounded-2xl bg-[#181711]/80 backdrop-blur-2xl border border-white/[0.14] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.55)] space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-white truncate">
                    {selectedCorner === 'FIELD'
                      ? `${localizedAreaName.split(' ')[0]} - ${localizeCropRotation(
                          selectedZone?.current_rotation?.split('/')[0]?.trim() ?? d.cropFallback,
                          lang
                        )}`
                      : `${localizeCornerName(selectedCorner, lang, true)} ${d.sectorSuffix} - ${localizeCropRotation(
                          selectedZone?.current_rotation?.split('/')[0]?.trim() ?? d.cropFallback,
                          lang
                        )}`}
                  </div>
                  <div className="text-[10.5px] text-white/60 tabular-nums mt-0.5">
                    {cols}×{rows} · {d.updatedLabel} {latestTelemetry?.date ?? '--'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPopoverOpen(false)}
                  aria-label="Close field card"
                  className="text-white/55 hover:text-white p-0.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-white/75 font-medium">{d.cropStressIndex}</span>
                  <span className="font-bold tabular-nums text-white">
                    {stressIndex !== null ? stressIndex : '--'}{' '}
                    <span className={`font-normal ${stressMeta.colorClass}`}>
                      ({stressMeta.text})
                    </span>
                  </span>
                </div>
                <div className="relative h-1.5 rounded-full bg-gradient-to-r from-[#58B947] via-[#D9A136] to-[#DC4E41]">
                  {stressIndex !== null && (
                    <span
                      className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#181711] shadow"
                      style={{ left: `calc(${Math.max(4, Math.min(96, stressIndex))}% - 5px)` }}
                    />
                  )}
                </div>
                <p className="text-[10.5px] text-white/65 leading-snug">
                  {selectedCornerData
                    ? `NDVI ${selectedCornerData.mean_ndvi.toFixed(2)} · ${d.bareSoilShort} ${selectedCornerData.mean_bsi.toFixed(2)} · ${d.wetnessShort} ${selectedCornerData.mean_ndwi.toFixed(2)}`
                    : prediction?.stress_diagnosis?.predicted_driver
                      ? localizeStressDriver(prediction.stress_diagnosis.predicted_driver, lang)
                      : fieldStateText}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-0.5 text-[11px]">
                <div className="flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-white/70 shrink-0" />
                  <div>
                    <div className="font-bold text-white tabular-nums">
                      {wetnessPct !== null ? `${wetnessPct}%` : loadingZoneData ? '...' : '--'}
                    </div>
                    <div className="text-[10px] text-white/55">{d.soilMoisture}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <CloudRain className="w-4 h-4 text-white/70 shrink-0" />
                  <div>
                    <div className="font-bold text-white tabular-nums">
                      {latestTelemetry?.et0_fao_mm != null
                        ? `${latestTelemetry.et0_fao_mm.toFixed(1)} ${d.perDayUnit}`
                        : '--'}
                    </div>
                    <div className="text-[10px] text-white/55">{d.waterNeed}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <ThermometerSun className="w-4 h-4 text-white/70 shrink-0" />
                  <div>
                    <div className="font-bold text-white tabular-nums">
                      {latestTelemetry ? `${latestTelemetry.temp_max_C.toFixed(1)}°C` : '--'}
                    </div>
                    <div className="text-[10px] text-white/55">{d.temperature}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-white/70 shrink-0" />
                  <div>
                    <div className="font-bold text-white tabular-nums">
                      {soilPh != null ? soilPh.toFixed(1) : '--'}
                    </div>
                    <div className="text-[10px] text-white/55">{d.soilPh}</div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#272013]/80 border border-[#A67B35]/70 p-2 flex items-center gap-2.5">
                <img
                  src={s2RgbUrl}
                  onError={(e) => {
                    e.currentTarget.src = aerialUrl;
                  }}
                  alt="Parcel thumbnail"
                  className="w-11 h-11 rounded-lg object-cover border border-white/15 shrink-0"
                />
                <div className="min-w-0 text-[10.5px] leading-snug">
                  <div className="font-semibold text-[#E8BC6B] text-[10px]">
                    {highHazardAlert
                      ? d.severeHazardTitle
                      : prediction?.irrigation_urgency
                        ? localizeIrrigationUrgency(prediction.irrigation_urgency, lang)
                        : d.waterCanopyStatus}
                  </div>
                  <div className="text-white/90 line-clamp-2">
                    {highHazardAlert
                      ? mainAudit?.nearby_hazards?.summary
                      : prediction?.parcel_quadrant_diagnostics?.weakest_zone
                        ? `${localizeCornerName(prediction.parcel_quadrant_diagnostics.weakest_zone, lang)} ${d.cornerCheckSuffix} · ${d.greennessWord} ${meanNdvi != null ? Math.round(meanNdvi * 100) : 50}%`
                        : `${d.moistureAtWord} ${wetnessPct ?? '--'}% · ${fieldStateText}`}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    const order: LayerMode[] = heatmap
                      ? ['ndvi', 'bsi', 'ndwi', 'dem', 's2rgb', 'photo']
                      : ['photo'];
                    const next = order[(order.indexOf(layerMode) + 1) % order.length];
                    setLayerMode(next);
                  }}
                  className="h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-xs font-medium text-white/90 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{layerMode === 'photo' ? d.aerialShort : layerMode.toUpperCase()}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRunWorkflow}
                  disabled={!backendOnline || runningPipeline}
                  className="h-8 rounded-lg bg-white/[0.16] hover:bg-white/[0.24] disabled:bg-white/5 border border-white/20 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {runningPipeline ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{d.syncingBtn}</span>
                    </>
                  ) : (
                    <>
                      <Droplets className="w-3.5 h-3.5" />
                      <span>{d.runCheckBtn}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Bottom-Left Map Controls */}
          <div className="absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setZoomLevel(1);
                setPopoverOpen(true);
              }}
              title={d.tooltipCenterField}
              aria-label={d.tooltipCenterField}
              className="w-8 h-8 rounded-lg bg-[#181813]/80 backdrop-blur-xl border border-white/15 text-white/85 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <Crosshair className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setLayerStripOpen((prev) => !prev)}
              title={d.tooltipToggleLayers}
              aria-label={d.tooltipToggleLayers}
              className="w-8 h-8 rounded-lg bg-[#181813]/80 backdrop-blur-xl border border-white/15 text-white/85 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <MapIcon className="w-4 h-4" />
            </button>

            <div className="inline-flex items-center rounded-lg bg-[#181813]/80 backdrop-blur-xl border border-white/15 overflow-hidden">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                title={d.tooltipZoomIn}
                aria-label={d.tooltipZoomIn}
                className="w-8 h-8 text-white/85 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-4 bg-white/15" />
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                title={d.tooltipZoomOut}
                aria-label={d.tooltipZoomOut}
                className="w-8 h-8 text-white/85 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
            </div>

            {layerStripOpen && (
              <div className="hidden sm:flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-[#181813]/80 backdrop-blur-xl border border-white/15">
                {(
                  [
                    { id: 'ndvi', label: 'NDVI' },
                    { id: 'bsi', label: 'BSI' },
                    { id: 'ndwi', label: 'NDWI' },
                    { id: 'dem', label: 'DEM' },
                    { id: 's2rgb', label: 'RGB' },
                    { id: 'photo', label: d.aerialShort },
                  ] as const
                )
                  .filter((t) => heatmap || t.id === 'photo')
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setLayerMode(t.id)}
                      className={`px-2 py-0.5 rounded text-[10.5px] font-semibold cursor-pointer transition-colors ${
                        layerMode === t.id
                          ? 'bg-white/20 text-white'
                          : 'text-white/65 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {activeRaster && (
            <div className="hidden sm:flex absolute bottom-4 right-4 z-20 items-center gap-1.5 px-2 py-2.5 rounded-xl bg-[#181813]/80 backdrop-blur-xl border border-white/15 text-[9px] text-white/75 tabular-nums">
              <div className="flex flex-col justify-between h-24 text-right font-medium leading-none">
                <span>100</span>
                <span>75</span>
                <span>50</span>
                <span>25</span>
                <span>0</span>
              </div>
              <div
                className="w-1.5 h-24 rounded-full"
                style={{ background: activeRaster.gradient }}
              />
            </div>
          )}
        </section>

        {/* RIGHT TRANSLUCENT GLASS TELEMETRY PANEL */}
        {!expandedMap && (
          <aside className="relative z-20 w-full lg:w-[400px] xl:w-[420px] bg-[#161510]/76 backdrop-blur-2xl border-t lg:border-t-0 lg:border-l border-white/[0.12] px-3 py-2.5 space-y-1.5 overflow-y-auto shrink-0 lg:flex lg:flex-col lg:justify-between">
            <div className="flex items-start justify-between gap-2 pb-0.5">
              <button
                type="button"
                onClick={() => setDrawer(drawer === 'search' ? 'none' : 'search')}
                className="min-w-0 text-left group cursor-pointer"
                title={d.tooltipSwitchArea}
              >
                <div className="text-[14px] font-bold text-white truncate group-hover:text-[#BBE29B] transition-colors">
                  {localizedAreaName}
                </div>
                <div className="text-[10.5px] text-white/60 truncate">
                  {selectedZone ? `${localizedCityName}, ${localizedTehsilName}` : `${localizedCityName} · ${copy.heroBento.zoneReadyTitlePrefix} 1`}
                </div>
              </button>

              <div className="text-right shrink-0 flex items-center gap-1.5">
                <div>
                  <div className="text-[13px] font-bold text-white tabular-nums">
                    {selectedZone ? `${areasInCity.length} ${d.areasCountUnit}` : `${copy.heroBento.zoneReadyTitlePrefix} 1`}
                  </div>
                  <div className="text-[10px] text-white/55 tabular-nums">
                    {d.updatedLabel} {latestTelemetry?.date ?? '--'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawer(drawer === 'system' ? 'none' : 'system')}
                  title={d.tooltipSystemFeeds}
                  aria-label={d.tooltipSystemFeeds}
                  className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-white/80 flex items-center justify-center cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRunWorkflow}
                  disabled={!backendOnline || runningPipeline}
                  title={copy.lab.refreshBtn}
                  aria-label={copy.lab.refreshBtn}
                  className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 disabled:bg-white/5 border border-white/10 text-white flex items-center justify-center cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${runningPipeline ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {!backendOnline && (
              <div className="rounded-lg bg-[#3A2812]/80 border border-[#C78D3B]/50 px-3 py-2 text-[11px] text-[#FAD99E]">
                {d.backendOfflineMsg}
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg bg-[#3B1715]/85 border border-[#C25148]/50 px-3 py-2 text-[11px] text-[#F9C6C2] flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{errorMsg}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  aria-label="Dismiss error"
                  className="text-white/60 hover:text-white shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] px-3 py-2 text-[11px] leading-snug text-white/85">
              &ldquo;{headlineQuote}&rdquo;
            </div>

            <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] divide-y divide-white/[0.08]">
              {checklistRows.map((row, idx) => {
                const zoneChecks = checkedByZone[selectedZoneId] ?? { 0: true };
                const checked = Boolean(zoneChecks[idx]);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setCheckedByZone((prev) => ({
                        ...prev,
                        [selectedZoneId]: {
                          ...(prev[selectedZoneId] ?? { 0: true }),
                          [idx]: !checked,
                        },
                      }))
                    }
                    className="w-full px-3 py-1.5 flex items-center justify-between gap-2.5 text-left hover:bg-white/[0.05] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0 text-[11px] text-white/90">
                      {checked ? (
                        <CheckSquare className="w-3.5 h-3.5 text-[#75C365] shrink-0" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-white/40 shrink-0" />
                      )}
                      {row.icon === 'water' ? (
                        <Droplets className="w-3.5 h-3.5 text-white/50 shrink-0" />
                      ) : row.icon === 'soil' ? (
                        <Sprout className="w-3.5 h-3.5 text-white/50 shrink-0" />
                      ) : (
                        <Layers className="w-3.5 h-3.5 text-white/50 shrink-0" />
                      )}
                      <span className="truncate">{row.text}</span>
                    </span>
                    <span className="text-[10px] text-white/55 font-medium shrink-0 tabular-nums">
                      {row.tag}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] px-3 py-2 space-y-1">
                <div className="text-[10.5px] font-medium text-white/65">{d.farmOverviewTitle}</div>
                <div className="flex items-end justify-between gap-1">
                  <div>
                    <div className="text-lg font-bold text-white leading-none tabular-nums">
                      {soilPh != null ? soilPh.toFixed(1) : '--'}
                    </div>
                    <div className="text-[9.5px] text-white/55 mt-0.5">{d.soilPh}</div>
                  </div>
                  <div className="text-right text-[10px] space-y-0.5 text-white/70 tabular-nums">
                    <div>
                      {d.socLabel} <strong className="text-white">{soilSoc != null ? `${soilSoc}` : '--'}</strong> g/kg
                    </div>
                    <div>
                      {slopeDeg != null ? (
                        <>
                          {d.slopeLabel} <strong className="text-white">{slopeDeg}°</strong>
                        </>
                      ) : reliefDrop != null ? (
                        <>
                          {d.dropLabel} <strong className="text-white">{reliefDrop}m</strong>
                        </>
                      ) : (
                        <>
                          {d.slopeLabel} <strong className="text-white">--</strong>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-[10px] text-white/65 truncate">
                  {localizeSoilTexture(selectedZone?.soil_texture ?? 'Alluvial Loam', lang)}
                  {minElev != null && maxElev != null ? ` · ${minElev}-${maxElev}m` : ''}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDrawer(drawer === 'weather' ? 'none' : 'weather')}
                className="rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.09] px-3 py-2 space-y-1 text-left cursor-pointer transition-colors"
              >
                <div className="text-[10.5px] font-medium text-white/65">{d.weatherTitle}</div>
                <div className="flex items-end justify-between gap-1">
                  <div>
                    <div className="text-lg font-bold text-white leading-none tabular-nums">
                      {latestTelemetry ? `${latestTelemetry.temp_max_C.toFixed(0)}°` : '--'}
                    </div>
                    <div className="text-[9.5px] text-white/55 mt-0.5">
                      {d.minTempLabel} {latestTelemetry ? `${latestTelemetry.temp_min_C.toFixed(0)}°` : '--'}
                    </div>
                  </div>
                  <div className="text-right text-[10px] space-y-0.5 text-white/70 tabular-nums">
                    <div className="inline-flex items-center gap-1 justify-end">
                      <Droplets className="w-3 h-3 text-white/60" />
                      {latestTelemetry?.relative_humidity_pct != null
                        ? `${Math.round(latestTelemetry.relative_humidity_pct)}%`
                        : `${totalRain14d.toFixed(1)}${unitMm}`}
                    </div>
                    <div className="inline-flex items-center gap-1 justify-end block">
                      <Wind className="w-3 h-3 text-white/55" />
                      {latestTelemetry?.wind_gusts_kmh != null
                        ? `${Math.round(latestTelemetry.wind_gusts_kmh)} km/h`
                        : d.calmWind}
                    </div>
                  </div>
                </div>
                <div className="text-[10px] text-white/65 truncate tabular-nums">
                  {d.rain14dPrefix} {totalRain14d.toFixed(1)} {unitMm}
                </div>
              </button>
            </div>

            <div className="grid grid-cols-12 gap-2 items-stretch">
              <div className="col-span-7 rounded-xl bg-white/[0.05] border border-white/[0.09] px-3 py-2 flex flex-col justify-between space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10.5px] font-medium text-white/75">{d.cropRotationsTitle}</span>
                  <button
                    type="button"
                    onClick={() => setDrawer('rotations')}
                    className="text-[10px] text-[#A8D688] hover:underline font-medium cursor-pointer"
                  >
                    {localizePriorityName(priority, lang)}
                  </button>
                </div>

                <div className="space-y-1.5">
                  {rankedCrops.slice(0, 4).map((item, idx) => {
                    const pct = Math.max(0, Math.min(100, item.evidence.healthy_days_pct));
                    const ratio = pct / 100;
                    const shortName = localizeCropRotation(item.crop_rotation, lang)
                      .split('->')
                      .map((s) => s.trim())
                      .join(' · ');
                    const segs = 22;

                    return (
                      <div key={`${item.rank}-${item.crop_rotation}`} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span
                            className={`truncate font-medium ${
                              idx === 1 ? 'text-white' : 'text-white/80'
                            }`}
                          >
                            {shortName}
                          </span>
                          <span className="text-white/70 tabular-nums shrink-0 font-semibold">
                            {item.et_savings_pct && item.et_savings_pct > 0
                              ? `-${item.et_savings_pct.toFixed(0)}% ${d.h2oSavedUnit}`
                              : `${pct.toFixed(0)}% ${d.fitUnit}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-[2px]">
                          {Array.from({ length: segs }).map((_, sIdx) => (
                            <span
                              key={sIdx}
                              className="h-1.5 flex-1 rounded-[1px]"
                              style={{ background: getSegmentColor(ratio, sIdx, segs) }}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="col-span-5 flex flex-col justify-between gap-1.5">
                <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] px-2.5 py-1.5 flex items-center gap-2 flex-1">
                  <Droplets className="w-4 h-4 text-white/75 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-white leading-tight tabular-nums">
                      {wetnessPct !== null ? `${wetnessPct}%` : '--'}
                    </div>
                    <div className="text-[9.5px] text-white/55 truncate">{d.soilMoisture}</div>
                  </div>
                </div>

                <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] px-2.5 py-1.5 flex items-center gap-2 flex-1">
                  <Sprout className="w-4 h-4 text-white/75 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-white leading-tight tabular-nums">
                      {meanNdvi !== null ? `${Math.round(meanNdvi * 100)}%` : '--'}
                    </div>
                    <div className="text-[9.5px] text-white/55 truncate">{d.ndviGreenness}</div>
                  </div>
                </div>

                <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] px-2.5 py-1.5 flex items-center gap-2 flex-1">
                  <Sun className="w-4 h-4 text-white/75 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-white leading-tight tabular-nums">
                      {latestTelemetry?.et0_fao_mm != null
                        ? `${latestTelemetry.et0_fao_mm.toFixed(1)} ${unitMm}`
                        : '--'}
                    </div>
                    <div className="text-[9.5px] text-white/55 truncate">{d.evaporationRate}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="font-medium text-white/75">{d.aiInsightsTitle}</span>
                <span className="text-[10px] text-white/55 truncate max-w-[190px]">
                  {fieldStateText}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'ndvi', label: d.ndviThumb, tint: 'from-[#2A5E2F] to-[#7D8C32]' },
                    { id: 'ndwi', label: d.ndwiThumb, tint: 'from-[#2B5972] to-[#6E7A54]' },
                    { id: 's2rgb', label: d.rgbThumb, tint: 'from-[#2D382B] to-[#525E4C]' },
                  ] as const
                ).map((thumb) => (
                  <button
                    key={thumb.id}
                    type="button"
                    onClick={() => setLayerMode(thumb.id)}
                    className={`relative h-9 rounded-lg overflow-hidden border transition-all cursor-pointer group ${
                      layerMode === thumb.id
                        ? 'border-white/70 ring-1 ring-white/40'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <img
                      src={thumb.id === 's2rgb' ? s2RgbUrl : aerialUrl}
                      onError={(e) => {
                        e.currentTarget.style.opacity = '0';
                      }}
                      alt={thumb.label}
                      className="w-full h-full object-cover brightness-85 group-hover:scale-105 transition-transform"
                    />
                    <div
                      className={`absolute inset-0 bg-gradient-to-tr ${thumb.tint} opacity-45 mix-blend-color`}
                    />
                    <span className="absolute bottom-1 left-1.5 right-1 text-left text-[9px] font-semibold text-white drop-shadow truncate">
                      {thumb.label}
                    </span>
                  </button>
                ))}
              </div>

              <p className="text-[10.5px] text-white/75 leading-snug">
                {localizeQuadrantAction(
                  lang,
                  advisory?.advisory?.quadrant_action ||
                    advisory?.advisory?.rotation_rationale ||
                    rotations?.farmer_verdict?.plain_english_summary,
                  {
                    currentCrop: selectedZone?.current_rotation ?? 'Sugarcane / Wheat',
                    weakestZone: prediction?.parcel_quadrant_diagnostics?.weakest_zone,
                    bestAltCrop: bestSwitch?.crop_rotation,
                  }
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] px-3 py-2 space-y-1">
                <div className="text-[10.5px] text-white/65 font-medium">{d.cropStressIndex}</div>
                <div className="flex items-baseline justify-between">
                  <span className="text-base font-bold text-white tabular-nums">
                    {stressIndex !== null ? stressIndex : '--'}
                  </span>
                  <span className={`text-[10px] font-medium ${stressMeta.colorClass}`}>
                    {stressMeta.text}
                  </span>
                </div>
                <div className="relative h-1.5 rounded-full bg-gradient-to-r from-[#58B947] via-[#D9A136] to-[#DC4E41]">
                  {stressIndex !== null && (
                    <span
                      className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#161510]"
                      style={{ left: `calc(${Math.max(4, Math.min(96, stressIndex))}% - 5px)` }}
                    />
                  )}
                </div>
                <div className="text-[9.5px] text-white/55 truncate">
                  {prediction?.stress_diagnosis?.predicted_driver
                    ? localizeStressDriver(prediction.stress_diagnosis.predicted_driver, lang)
                    : latestRealCwsi != null
                      ? `${d.cwsiLabel} ${(latestRealCwsi * 100).toFixed(0)}%`
                      : d.runCheckBreakdownHint}
                </div>
              </div>

              <div className="rounded-xl bg-white/[0.05] border border-white/[0.09] px-3 py-2 space-y-1">
                <div className="text-[10.5px] text-white/65 font-medium">{d.waterWindowsTitle}</div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[13px] font-bold text-white tabular-nums">
                    {totalRain14d.toFixed(1)} {unitMm}
                  </span>
                  <span className="text-[9.5px] text-white/65 tabular-nums">
                    {d.et0Label}{' '}
                    {latestTelemetry?.et0_fao_mm != null
                      ? `${latestTelemetry.et0_fao_mm.toFixed(1)}${unitMm}`
                      : d.days14Unit}
                  </span>
                </div>
                <svg viewBox="0 0 144 34" className="w-full h-5 overflow-visible">
                  <path
                    d={windowCurvePath}
                    fill="none"
                    stroke="#E0E4DA"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          </aside>
        )}

      {/* SLIDE-OVER DRAWERS FOR AREA SWITCHING, ROTATIONS & PIPELINE */}
      {drawer !== 'none' && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-[#161510]/95 border border-white/15 p-5 shadow-2xl space-y-4 text-white">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-base font-bold">
                {drawer === 'search' && `${d.drawerSearchTitle} (${zones.length} ${d.drawerZonesSuffix})`}
                {drawer === 'rotations' && d.drawerRotationsTitle}
                {drawer === 'weather' && d.drawerWeatherTitle}
                {drawer === 'system' && d.drawerSystemTitle}
              </h2>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawer === 'search' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-white/60 mb-1">
                      {copy.login.cityLabel}
                    </label>
                    <select
                      value={selectedCity}
                      onChange={(e) => handleCityChange(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#0F100C] border border-white/15 text-sm text-white"
                    >
                      {cityNames.map((city) => {
                        const stats = cities.find((c) => c.city === city);
                        return (
                          <option key={city} value={city}>
                            {localizeCity(city, lang)} {stats ? `(${stats.areas_count} ${d.areasCountUnit})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-white/60 mb-1">
                      {d.filterAreaLabel}
                    </label>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={d.filterPlaceholder}
                      className="w-full h-9 px-3 rounded-lg bg-[#0F100C] border border-white/15 text-sm text-white placeholder:text-white/40"
                    />
                  </div>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/10">
                  {filteredZonesSearch.slice(0, 40).map((z) => (
                    <button
                      key={z.zone_id}
                      type="button"
                      onClick={() => {
                        onSelectZone(z.zone_id);
                        setDrawer('none');
                      }}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-white/10 cursor-pointer ${
                        z.zone_id === selectedZoneId ? 'bg-[#2C3626]' : ''
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">{localizeAreaName(z.area, lang)}</div>
                        <div className="text-[11px] text-white/55">
                          {localizeCity(z.city, lang)} · {localizeCropRotation(z.current_rotation, lang)}
                        </div>
                      </div>
                      <span className="text-[11px] text-[#9AC979] font-medium shrink-0">
                        {z.has_persisted_run ? d.syncedTag : localizeCity(z.city, lang)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {drawer === 'weather' && (
              <div className="space-y-4 text-xs">
                {prediction?.stress_diagnosis ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
                        <div className="text-[10.5px] uppercase text-white/55">{d.stressDriverTitle}</div>
                        <div className="font-bold text-sm text-white">
                          {localizeStressDriver(prediction.stress_diagnosis.predicted_driver, lang)}
                        </div>
                        <div className="text-[#9AC979]">
                          {prediction.stress_diagnosis.confidence_pct != null
                            ? `${prediction.stress_diagnosis.confidence_pct.toFixed(1)}${d.confidenceSuffix}`
                            : d.activeStatus}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1">
                        <div className="text-[10.5px] uppercase text-white/55">{d.balance7dTitle}</div>
                        <div className="font-bold text-sm text-white">
                          {prediction.forecast_7d?.rain_mm != null
                            ? `${prediction.forecast_7d.rain_mm.toFixed(1)}${unitMm} ${d.rainUnit}`
                            : `${totalRain14d.toFixed(1)}${unitMm} (${d.days14Unit})`}{' '}
                          ·{' '}
                          {prediction.forecast_7d?.et0_demand_mm != null
                            ? `${prediction.forecast_7d.et0_demand_mm.toFixed(1)}${unitMm} ${d.et0Label}`
                            : '--'}
                        </div>
                        <div className="text-white/70">
                          {prediction.irrigation_urgency
                            ? localizeIrrigationUrgency(prediction.irrigation_urgency, lang)
                            : d.activeStatus}
                        </div>
                      </div>
                    </div>

                    {lang !== 'hi' &&
                      prediction.farmer_explanation_why &&
                      prediction.farmer_explanation_why.length > 0 && (
                        <ul className="space-y-1.5 text-white/80 rounded-xl bg-white/5 border border-white/10 p-3.5">
                          {prediction.farmer_explanation_why.map((line, idx) => (
                            <li key={idx}>• {line}</li>
                          ))}
                        </ul>
                      )}
                  </>
                ) : (
                  <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-white/75 flex items-center justify-between gap-3 flex-wrap">
                    <span>{d.runCheckPrompt} {localizedAreaName}.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawer('none');
                        void handleRunWorkflow();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#356B2B] text-white font-semibold cursor-pointer"
                    >
                      {d.runCheckBtn}
                    </button>
                  </div>
                )}
              </div>
            )}

            {drawer === 'rotations' && (
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-semibold text-white/65 mb-2">
                    {copy.lab.goalLabel}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRIORITY_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPriority(key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                          priority === key
                            ? 'bg-[#356B2B] text-white border-[#8EC973]'
                            : 'bg-white/5 text-white/75 border-white/10 hover:bg-white/10'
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
                        className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white">
                            #{idx + 1}: {localizeCropRotation(item.crop_rotation, lang)}
                          </span>
                          <span className="text-[#9AC979] font-semibold tabular-nums">
                            {item.evidence.healthy_days_pct.toFixed(0)}{d.healthyDaysSuffix}
                          </span>
                        </div>
                        <p className="text-white/70">
                          {localizeRotationReason(item, selectedZone?.city ?? selectedCity, lang)}
                        </p>
                        <div className="flex flex-wrap gap-3 text-[11px] text-white/60">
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
                  <div className="rounded-lg bg-[#213B22] border border-[#6E9E63]/40 p-2.5 text-[#D8F0D2] flex items-center justify-between gap-2">
                    <span>{batchMessage}</span>
                    <button
                      type="button"
                      onClick={() => setBatchMessage(null)}
                      aria-label="Dismiss status"
                      className="text-white/60 hover:text-white shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {adminKeyPromptAction && (
                  <form
                    onSubmit={submitAdminKeyPrompt}
                    className="rounded-xl bg-white/[0.06] border border-white/15 p-3 flex flex-wrap items-center gap-2"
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
                      className="flex-1 min-w-[180px] h-8 px-2.5 rounded-lg bg-[#0F100C] border border-white/15 text-xs text-white placeholder:text-white/40"
                    />
                    <button
                      type="submit"
                      className="h-8 px-3 rounded-lg bg-[#356B2B] hover:bg-[#2A5622] text-white text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'hi' ? 'चलाएं' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminKeyPromptAction(null);
                        setAdminKeyInput('');
                      }}
                      className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/75 text-xs cursor-pointer"
                    >
                      {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                    </button>
                  </form>
                )}

                {workflowStatus && (
                  <div className="divide-y divide-white/10 rounded-xl border border-white/10 overflow-hidden">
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
                          className="px-3.5 py-2 flex items-center justify-between gap-3 bg-white/[0.03]"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-white">{locNode.label}</div>
                            <div className="text-[11px] text-white/55 truncate">
                              {locNode.summary}
                            </div>
                          </div>
                          <span className="text-[11px] text-[#9AC979] shrink-0 uppercase">
                            {locNode.status}
                            {node.latency_ms != null ? ` · ${node.latency_ms.toFixed(0)}ms` : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <span className="inline-flex items-center gap-1.5 text-white/70">
                    <ShieldCheck className="w-4 h-4 text-[#8EC973]" />
                    {d.integrityLabel}: {mainAudit?.overall_integrity ?? d.readyStatus} ({recentRuns.length} {d.loggedRunsSuffix})
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleToggleScheduler}
                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
                    >
                      {d.autoSyncBtn}: {workflowStatus?.scheduler?.enabled ? d.onLabel : d.offLabel}
                    </button>
                    <button
                      type="button"
                      onClick={handleBatchSync}
                      className="px-2.5 py-1 rounded bg-[#2E5D28] hover:bg-[#387030] text-[11px] cursor-pointer"
                    >
                      {d.syncTop3Btn} ({localizedCityName})
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-white/55 pt-1">
                  <span>{d.layerOpacityLabel}: {opacity}%</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className="w-44 accent-[#6B9956]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
