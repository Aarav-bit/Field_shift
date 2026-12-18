import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cloud,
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
  SlidersHorizontal,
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
  RankedRotationStrategy,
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

function lerpRgb(c1: [number, number, number], c2: [number, number, number], t: number): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * k),
    Math.round(c1[1] + (c2[1] - c1[1]) * k),
    Math.round(c1[2] + (c2[2] - c1[2]) * k),
  ];
}

function colorScale(val: number, min: number, max: number, mode: LayerMode): [number, number, number] {
  const t = Math.max(0, Math.min(1, (val - min) / (max - min || 1)));
  if (mode === 'ndwi') {
    // Dry Amber-Orange -> Neutral Aqua -> Deep Water Blue
    if (t < 0.45) return lerpRgb([217, 119, 6], [250, 204, 21], t / 0.45);
    if (t < 0.65) return lerpRgb([250, 204, 21], [56, 189, 248], (t - 0.45) / 0.2);
    return lerpRgb([56, 189, 248], [29, 78, 216], (t - 0.65) / 0.35);
  }
  if (mode === 'bsi') {
    // Green Vegetation -> Golden Transition -> Vivid Burnt Orange/Red Bare Soil
    if (t < 0.45) return lerpRgb([21, 128, 61], [163, 230, 53], t / 0.45);
    if (t < 0.7) return lerpRgb([163, 230, 53], [250, 204, 21], (t - 0.45) / 0.25);
    return lerpRgb([250, 204, 21], [234, 88, 12], (t - 0.7) / 0.3);
  }
  if (mode === 'dem') {
    // Low Depression (Cobalt Blue) -> Level Mid (Emerald Teal) -> High Ridge (Gold/Red-Orange)
    if (t < 0.4) return lerpRgb([37, 99, 235], [16, 185, 129], t / 0.4);
    if (t < 0.75) return lerpRgb([16, 185, 129], [250, 204, 21], (t - 0.4) / 0.35);
    return lerpRgb([250, 204, 21], [239, 68, 68], (t - 0.75) / 0.25);
  }
  // NDVI: Vivid Crimson Red (<35%) -> Golden Amber (35-55%) -> Deep Emerald Green (>55%)
  if (t < 0.45) return lerpRgb([220, 38, 38], [245, 158, 11], t / 0.45);
  if (t < 0.68) return lerpRgb([245, 158, 11], [132, 204, 22], (t - 0.45) / 0.23);
  return lerpRgb([132, 204, 22], [22, 163, 74], (t - 0.68) / 0.32);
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
  const [selectedGoals, setSelectedGoals] = useState<BackendPriority[]>(() =>
    preferredPriority === 'auto' ? [] : [preferredPriority]
  );
  const toggleGoal = (key: BackendPriority | 'auto') => {
    if (key === 'auto') {
      setSelectedGoals([]);
      setPriority('auto');
      return;
    }
    setSelectedGoals((prev) => {
      const toggled = prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key];
      // Canonical order so click order NEVER changes rankings or API payload
      const next = PRIORITY_KEYS.filter(
        (k): k is BackendPriority => k !== 'auto' && toggled.includes(k)
      );
      setPriority(next[0] ?? 'auto');
      return next;
    });
  };
  const [drawer, setDrawer] = useState<ModalDrawer>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<DashboardTab>('today');
  const [chatOpen, setChatOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement | null>(null);
  const [sunlight, setSunlight] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fieldshift_theme') === 'sunlight';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!toolsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toolsOpen]);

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

  // Spatial map states (high-contrast gradient default so layers read clearly over terrain)
  const [layerMode, setLayerMode] = useState<LayerMode>('ndvi');
  const [opacity, setOpacity] = useState<number>(72);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [showHealthyZones, setShowHealthyZones] = useState<boolean>(false);

  // Per-zone field inspection records (localStorage-persisted; photos kept as session object URLs)
  type InspectionOutcome = 'irrigate' | 'monitor' | 'escalate' | 'dismiss';
  type InspectionRecord = {
    checked: string[];
    note: string;
    photoName: string | null;
    outcome: InspectionOutcome;
    inspectedAt: string;
  };
  const [inspections, setInspections] = useState<Record<string, InspectionRecord>>(() => {
    try {
      const raw = localStorage.getItem('fieldshift_inspections_v1');
      return raw ? (JSON.parse(raw) as Record<string, InspectionRecord>) : {};
    } catch {
      return {};
    }
  });
  const [draftChecked, setDraftChecked] = useState<string[]>([]);
  const [draftNote, setDraftNote] = useState<string>('');
  const [draftOutcome, setDraftOutcome] = useState<InspectionOutcome>('monitor');
  const [draftPhotoName, setDraftPhotoName] = useState<string | null>(null);
  const [draftPhotoPreview, setDraftPhotoPreview] = useState<string | null>(null);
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
    setSelectedGoals(preferredPriority === 'auto' ? [] : [preferredPriority]);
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

      let records = teleRes.status === 'fulfilled' ? teleRes.value.records : [];
      const futureDaysCount = records.filter((r) => r.date >= todayIso).length;
      if (futureDaysCount < 5 && zoneMeta?.centroid) {
        try {
          const liveFcst = await fieldshiftApi.fetchOpenMeteoForecastRecords(
            zoneMeta.centroid.lat,
            zoneMeta.centroid.lon,
            14
          );
          if (activeZoneLoadRef.current !== zoneId) return;
          const byDate = new Map<string, TelemetryRecord>();
          for (const rec of records) byDate.set(rec.date, rec);
          for (const fc of liveFcst) {
            const existing = byDate.get(fc.date);
            if (!existing) {
              byDate.set(fc.date, fc);
            } else if (existing.source !== 'nasa_nrt') {
              byDate.set(fc.date, {
                ...fc,
                rootzone_wetness: existing.rootzone_wetness ?? fc.rootzone_wetness,
                cwsi: existing.cwsi ?? fc.cwsi,
              });
            }
          }
          records = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
        } catch {
          // Offline / Open-Meteo unreachable — retain backend records
        }
      }

      setTelemetry(records);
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
    let active = true;
    const apiPrio = selectedGoals[0] ?? (priority === 'auto' ? null : priority);
    const multiPrios = selectedGoals.length > 0 ? selectedGoals : null;

    void fieldshiftApi
      .getZoneRotations(reqZone, apiPrio, multiPrios)
      .then(async (res) => {
        if (!active || activeZoneLoadRef.current !== reqZone) return;
        // Fallback if backend process hasn't restarted yet (no priorities_used echoed back)
        if (!res.priorities_used && selectedGoals.length > 1) {
          const extra = await Promise.allSettled(
            selectedGoals.slice(1).map((g) => fieldshiftApi.getZoneRotations(reqZone, g))
          );
          if (!active || activeZoneLoadRef.current !== reqZone) return;
          const byName = new Map<string, RankedRotationStrategy>();
          for (const item of res.all_rotations ?? res.ranked_4_rotations) {
            byName.set(item.crop_rotation, item);
          }
          for (const r of extra) {
            if (r.status === 'fulfilled') {
              for (const item of r.value.all_rotations ?? r.value.ranked_4_rotations) {
                if (!byName.has(item.crop_rotation)) {
                  byName.set(item.crop_rotation, item);
                }
              }
            }
          }
          const merged = Array.from(byName.values());
          setRotations({
            ...res,
            ranked_4_rotations: merged.slice(0, 4),
            all_rotations: merged,
          });
          return;
        }
        setRotations(res);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [priority, selectedGoals, backendOnline, selectedZoneId]);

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

  // Raster config + canvas painting (adaptive DEM range + vivid multi-stop gradients)
  const layerConfig = useMemo(() => {
    if (!heatmap) return null;
    const demGrid = heatmap.elevation?.elevation_grid;
    let demMin = heatmap.elevation?.min_elevation_m ?? 200;
    let demMax = heatmap.elevation?.max_elevation_m ?? 230;
    if (demGrid && demGrid.length > 0) {
      const vals: number[] = [];
      for (const row of demGrid) {
        for (const v of row) {
          if (v !== null && v !== undefined && !Number.isNaN(v)) vals.push(v);
        }
      }
      if (vals.length > 0) {
        const minV = Math.min(...vals);
        const maxV = Math.max(...vals);
        demMin = minV;
        demMax = maxV - minV < 1.5 ? minV + 1.5 : maxV;
      }
    }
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
        min: 0.1,
        max: 0.78,
        gradient: 'linear-gradient(90deg, #DC2626, #F59E0B, #84CC16, #16A34A)',
      },
      bsi: {
        label: d.bareSoilLayer,
        matrix: heatmap.grids?.bsi,
        min: -0.25,
        max: 0.25,
        gradient: 'linear-gradient(90deg, #15803D, #A3E635, #FACC15, #EA580C)',
      },
      ndwi: {
        label: d.wetnessLayer,
        matrix: heatmap.grids?.ndwi,
        min: -0.25,
        max: 0.3,
        gradient: 'linear-gradient(90deg, #D97706, #FACC15, #38BDF8, #1D4ED8)',
      },
      dem: {
        label: d.demSlopeLayer,
        matrix: demGrid,
        min: demMin,
        max: demMax,
        gradient: 'linear-gradient(90deg, #2563EB, #10B981, #FACC15, #EF4444)',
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
          imgData.data[idx + 3] = 244;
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
    if (upcoming.length >= 5) return upcoming.slice(0, 14);
    if (telemetry.length > 0) return telemetry.slice(-14);
    return upcoming;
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

  const allCandidateRotations = rotations?.all_rotations ?? rotations?.ranked_4_rotations ?? [];
  const effectiveGoals: BackendPriority[] =
    selectedGoals.length > 0
      ? selectedGoals
      : rotations?.priority_used
        ? [rotations.priority_used]
        : priority !== 'auto'
          ? [priority]
          : [];
  const activeGoal = effectiveGoals[0] ?? 'auto';

  const backendMatchesSelectedGoals =
    Boolean(rotations?.priorities_used?.length) &&
    effectiveGoals.length > 0 &&
    rotations!.priorities_used!.length === effectiveGoals.length &&
    effectiveGoals.every((g) => rotations!.priorities_used!.includes(g));

  // Rank crop plans strictly across all selected goals (uses full backend scorecard ranking when active,
  // and deterministic normalized multi-objective scoring across merged candidates otherwise)
  const rankedByGoal = useMemo(() => {
    if (backendMatchesSelectedGoals) {
      return allCandidateRotations;
    }

    const scoreText = (val: string | undefined, highWords: RegExp, medWords: RegExp) => {
      const s = val ?? '';
      if (highWords.test(s)) return 5;
      if (medWords.test(s)) return 3.2;
      return 1.4;
    };
    const goalScore = (item: RankedRotationStrategy, goal: BackendPriority): number => {
      if (goal === 'save_water') {
        const et = item.evidence.avg_et_water_demand;
        return Math.max(1.0, Math.min(5.0, 1.0 + 4.0 * Math.max(0, Math.min(1, (1.8 - et) / 0.75))));
      }
      if (goal === 'soil_n2') {
        return scoreText(item.tradeoffs.nitrogen_n2, /restore|legume|fix|\+/i, /fodder|organic residue|mod|bal/i);
      }
      if (goal === 'pest_break') {
        return scoreText(item.tradeoffs.pest_cycle, /3-crop|interrupt|diversif/i, /mod|fair/i);
      }
      return scoreText(item.tradeoffs.cash_income, /high-value|cash|vegetable|strong/i, /reliable|grain|oilseed|stable/i);
    };

    const goalsToRank = effectiveGoals;
    return [...allCandidateRotations].sort((a, b) => {
      // Keep Current Baseline last when multi-goal alternatives exist
      if (goalsToRank.length >= 1) {
        const aIsBase = a.crop_rotation === selectedZone?.current_rotation;
        const bIsBase = b.crop_rotation === selectedZone?.current_rotation;
        if (aIsBase !== bIsBase) return aIsBase ? 1 : -1;
      }

      if (goalsToRank.length === 1) {
        const g0 = goalsToRank[0];
        if (g0 === 'save_water') {
          const diff = a.evidence.avg_et_water_demand - b.evidence.avg_et_water_demand;
          if (Math.abs(diff) > 0.005) return diff;
        } else {
          const diff = goalScore(b, g0) - goalScore(a, g0);
          if (Math.abs(diff) > 0.05) return diff;
        }
      } else if (goalsToRank.length > 1) {
        const avgA = goalsToRank.reduce((acc, g) => acc + goalScore(a, g), 0) / goalsToRank.length;
        const avgB = goalsToRank.reduce((acc, g) => acc + goalScore(b, g), 0) / goalsToRank.length;
        const fitA = goalsToRank.filter((g) => goalScore(a, g) >= 3.5).length;
        const fitB = goalsToRank.filter((g) => goalScore(b, g) >= 3.5).length;
        const totalA = avgA * 2.8 + fitA * 0.8 + a.evidence.healthy_days_pct / 25.0;
        const totalB = avgB * 2.8 + fitB * 0.8 + b.evidence.healthy_days_pct / 25.0;
        if (Math.abs(totalB - totalA) > 0.02) return totalB - totalA;
      }
      const healthDiff = b.evidence.healthy_days_pct - a.evidence.healthy_days_pct;
      if (Math.abs(healthDiff) > 0.01) return healthDiff;
      return a.crop_rotation.localeCompare(b.crop_rotation);
    });
  }, [allCandidateRotations, effectiveGoals, backendMatchesSelectedGoals, selectedZone?.current_rotation]);

  const goalRankLabel =
    effectiveGoals.length > 1
      ? effectiveGoals.map((g) => localizePriorityName(g, lang)).join(' + ')
      : activeGoal === 'save_water'
        ? lang === 'hi' ? 'पानी बचत के आधार पर' : 'Water saved'
        : activeGoal === 'soil_n2'
          ? lang === 'hi' ? 'मिट्टी पोषण (N₂)' : 'Soil N₂ benefit'
          : activeGoal === 'pest_break'
            ? lang === 'hi' ? 'कीट रोकथाम लाभ' : 'Pest-break benefit'
            : activeGoal === 'cash_income'
              ? lang === 'hi' ? 'आमदनी संभावना' : 'Income signal'
              : lang === 'hi' ? 'स्वस्थ दिन %' : 'Healthy days %';

  const bestSwitch =
    rankedByGoal.find((item) => item.crop_rotation !== selectedZone?.current_rotation) ??
    rankedByGoal[0] ??
    null;

  const quadrantStats = prediction?.parcel_quadrant_diagnostics?.quadrants;

  const highHazardAlert =
    mainAudit?.nearby_hazards?.show_hazard_banner || advisory?.show_hazard_banner;

  const shortDateFmt = useMemo(
    () => new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-US', { month: 'short', day: 'numeric' }),
    [lang]
  );
  const formatShortDate = (iso: string) => shortDateFmt.format(new Date(`${iso}T00:00:00`));

  const describeWeatherCode = (code: number | null, rainMm: number) => {
    if (code != null) {
      if (code >= 95) return lang === 'hi' ? 'आंधी-तूफ़ान' : 'Thunderstorm';
      if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82))
        return lang === 'hi' ? 'बारिश' : 'Rain';
      if (code === 45 || code === 48) return lang === 'hi' ? 'कोहरा' : 'Fog';
      if (code === 3) return lang === 'hi' ? 'घने बादल' : 'Overcast';
      if (code === 1 || code === 2) return lang === 'hi' ? 'हल्के बादल' : 'Partly cloudy';
    }
    if (rainMm > 1) return lang === 'hi' ? 'बारिश' : 'Rain';
    return lang === 'hi' ? 'साफ मौसम' : 'Clear';
  };

  const forecastUpcomingDays = useMemo(() => {
    const days = recent14.slice(0, 7);
    const fmt = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-US', { weekday: 'short' });
    return days.map((r) => ({
      date: r.date,
      isToday: r.date === todayIso,
      dayName: fmt.format(new Date(`${r.date}T00:00:00`)),
      dateLabel: formatShortDate(r.date),
      maxC: Math.round(r.temp_max_C),
      minC: Math.round(r.temp_min_C),
      rainMm: r.rainfall_mm || 0,
      weatherCode: r.weather_code ?? null,
      windGustsKmh: r.wind_gusts_kmh ?? null,
      et0Mm: r.et0_fao_mm ?? null,
      conditionText: describeWeatherCode(r.weather_code ?? null, r.rainfall_mm || 0),
    }));
  }, [recent14, lang, todayIso, shortDateFmt]);

  const forecast5Days = useMemo(() => forecastUpcomingDays.slice(0, 5), [forecastUpcomingDays]);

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
      label: formatShortDate(r.date),
      rainMm: Math.max(0, r.rainfall_mm || 0),
      isForecast: false,
    }));
    const upcoming = telemetry
      .filter((r) => r.date > (observed[observed.length - 1]?.date ?? todayIso))
      .slice(0, 5)
      .map((r) => ({
        date: r.date,
        label: formatShortDate(r.date),
        rainMm: Math.max(0, r.rainfall_mm || 0),
        isForecast: true,
      }));
    return [...observed.slice(-8), ...upcoming];
  }, [soilTrendRecords, telemetry, todayIso, shortDateFmt]);

  const soilChart = useMemo(() => {
    if (soilTrendRecords.length === 0) return null;
    const w = 620;
    const hM = 156;
    const hR = 78;
    const padL = 48;
    const padR = 24;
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
        dateLabel: formatShortDate(r.date),
        fullDate: r.date,
      };
    });

    // Pick at most 3 non-overlapping moisture X-axis labels (first, middle, last with >= 95px clearance)
    const moistureLabelIdxs = new Set<number>([0]);
    if (pts.length > 1) {
      const lastIdx = pts.length - 1;
      const midIdx = Math.floor(lastIdx / 2);
      if (midIdx > 0 && pts[midIdx].x - pts[0].x >= 95 && pts[lastIdx].x - pts[midIdx].x >= 95) {
        moistureLabelIdxs.add(midIdx);
      }
      if (pts[lastIdx].x - pts[0].x >= 60) moistureLabelIdxs.add(lastIdx);
    }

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
        barW: Math.max(8, Math.min(24, barSlot * 0.6)),
        barH,
        y: 10 + plotHR - barH,
      };
    });
    const firstForecastIdx = rainCombinedSeries.findIndex((r) => r.isForecast);
    const forecastDividerX =
      firstForecastIdx > 0 ? padL + firstForecastIdx * barSlot : null;

    // Non-overlapping rain X-axis labels (min 110px pixel spacing)
    const rainLabelIdxs = new Set<number>();
    let lastLabelX = -999;
    rainBars.forEach((b, idx) => {
      const isLast = idx === rainBars.length - 1;
      if (idx === 0 || (isLast && b.x - lastLabelX >= 72) || b.x - lastLabelX >= 120) {
        if (!isLast && rainBars.length > 1 && rainBars[rainBars.length - 1].x - b.x < 72) return;
        rainLabelIdxs.add(idx);
        lastLabelX = b.x;
      }
    });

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
      moistureLabelIdxs,
      linePath,
      areaPath,
      dryLineY,
      safeTopY,
      safeBotY,
      trendDelta,
      maxRain,
      rainBars,
      rainLabelIdxs,
      forecastDividerX,
    };
  }, [soilTrendRecords, rainCombinedSeries, shortDateFmt]);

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

  // Ranked zone actions sorted weakest-first (strictly separating greenness from water index!)
  const zoneActions = useMemo(() => {
    return (['NW', 'NE', 'SW', 'SE'] as const)
      .map((corner) => {
        const backendKey = CORNER_KEY_MAP[corner];
        const qStat = quadrantStats?.[backendKey] ?? quadrantStats?.[corner] ?? null;
        const greenPct = qStat
          ? Math.round(Math.max(0, Math.min(1, qStat.mean_ndvi)) * 100)
          : null;
        const ndwi = qStat?.mean_ndwi ?? null;
        const bsi = qStat?.mean_bsi ?? null;
        const isWeakest = weakestZoneKey === backendKey || weakestZoneKey === corner;
        const severity: Severity =
          greenPct !== null && greenPct < 35
            ? 'critical'
            : isWeakest || (greenPct !== null && greenPct < 50)
              ? 'warning'
              : 'healthy';
        return {
          corner,
          backendKey,
          label: localizeCornerName(backendKey, lang),
          greenPct,
          ndwi,
          bsi,
          severity,
          isWeakest,
        };
      })
      .sort((a, b) => (a.greenPct ?? 999) - (b.greenPct ?? 999));
  }, [quadrantStats, weakestZoneKey, lang]);

  const attentionZones = zoneActions.filter((z) => z.severity !== 'healthy');
  const healthyZones = zoneActions.filter((z) => z.severity === 'healthy');
  const attentionCornersCount = attentionZones.length;

  // Hydrate inline inspection draft when switching selected zone
  const activeInspectKey = selectedCorner !== 'FIELD' ? `${selectedZoneId}:${selectedCorner}` : null;
  useEffect(() => {
    if (!activeInspectKey) return;
    const saved = inspections[activeInspectKey];
    setDraftChecked(saved?.checked ?? []);
    setDraftNote(saved?.note ?? '');
    setDraftOutcome(saved?.outcome ?? 'monitor');
    setDraftPhotoName(saved?.photoName ?? null);
    setDraftPhotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, [activeInspectKey]);

  useEffect(() => {
    return () => {
      if (draftPhotoPreview) URL.revokeObjectURL(draftPhotoPreview);
    };
  }, [draftPhotoPreview]);

  const saveInspection = () => {
    if (!activeInspectKey) return;
    const record: InspectionRecord = {
      checked: draftChecked,
      note: draftNote.trim(),
      photoName: draftPhotoName,
      outcome: draftOutcome,
      inspectedAt: new Date().toLocaleTimeString(lang === 'hi' ? 'hi-IN' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setInspections((prev) => {
      const next = { ...prev, [activeInspectKey]: record };
      try {
        localStorage.setItem('fieldshift_inspections_v1', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  // Real cartographic bbox width & scale bar computed from WGS-84 coordinates
  const bboxScale = useMemo(() => {
    const bb = selectedZone?.bbox;
    if (!bb || bb.length !== 4) return { widthM: null as number | null, scaleM: 200, barPct: 28 };
    const [minLon, minLat, maxLon, maxLat] = bb;
    const midLatRad = ((minLat + maxLat) / 2) * (Math.PI / 180);
    const widthM = Math.max(50, Math.abs(maxLon - minLon) * 111320 * Math.cos(midLatRad));
    const targetM = widthM * 0.25;
    const steps = [25, 50, 100, 150, 200, 250, 500, 1000];
    const scaleM = steps.reduce((best, s) => (Math.abs(s - targetM) < Math.abs(best - targetM) ? s : best), 200);
    const barPct = Math.max(12, Math.min(48, (scaleM / widthM) * 100));
    return { widthM, scaleM, barPct };
  }, [selectedZone]);

  // Layer-strict zone readout — Plant Health NEVER implies moisture / drying
  const describeZoneForLayer = (
    z: { greenPct: number | null; ndwi: number | null; bsi: number | null },
    layer: LayerMode
  ): string => {
    if (layer === 'ndwi') {
      if (z.ndwi == null) return lang === 'hi' ? 'जल सूचकांक उपलब्ध नहीं' : 'Water index unavailable';
      return z.ndwi <= 0.05
        ? lang === 'hi'
          ? `जल सूचकांक: ${z.ndwi.toFixed(2)} — सूखने का संकेत (खेत में जांचें)`
          : `Water index: ${z.ndwi.toFixed(2)} — possible drying trend (verify on ground)`
        : lang === 'hi'
          ? `जल सूचकांक: ${z.ndwi.toFixed(2)} — पर्याप्त नमी संकेत`
          : `Water index: ${z.ndwi.toFixed(2)} — adequate moisture signal`;
    }
    if (layer === 'bsi') {
      return z.bsi != null
        ? lang === 'hi' ? `खुली मिट्टी सूचकांक: ${z.bsi.toFixed(2)}` : `Bare soil index: ${z.bsi.toFixed(2)}`
        : lang === 'hi' ? 'खुली मिट्टी डेटा उपलब्ध नहीं' : 'Bare soil data unavailable';
    }
    if (layer === 'dem') {
      return lang === 'hi' ? 'ऊँचाई / ढलान (30m DEM)' : 'Elevation / slope (30m DEM)';
    }
    if (layer === 's2rgb' || layer === 'photo') {
      return z.greenPct != null
        ? lang === 'hi'
          ? `दृश्य संदर्भ · हरियाली: ${z.greenPct}%`
          : `Visual layer · Canopy greenness: ${z.greenPct}%`
        : lang === 'hi' ? 'दृश्य संदर्भ परत' : 'Visual reference layer';
    }
    // ndvi (Plant Health) — greenness only, never moisture
    if (z.greenPct == null) return lang === 'hi' ? 'हरियाली डेटा उपलब्ध नहीं' : 'Canopy greenness unavailable';
    const band =
      z.greenPct < 35
        ? lang === 'hi' ? 'कम' : 'low'
        : z.greenPct < 50
          ? lang === 'hi' ? 'मध्यम' : 'moderate'
          : lang === 'hi' ? 'अच्छा' : 'healthy';
    return lang === 'hi'
      ? `फसल हरियाली: ${z.greenPct}% — ${band}`
      : `Canopy greenness: ${z.greenPct}% — ${band}`;
  };

  const currentPlanItem =
    allCandidateRotations.find((r) => r.crop_rotation === selectedZone?.current_rotation) ??
    allCandidateRotations[allCandidateRotations.length - 1] ??
    null;

  // Single dominant "Today's Action" decision — Action / Why / Recheck + freshness-adjusted confidence
  const fmtMm = (val: number) => `${val.toFixed(1)} ${unitMm}`;
  const moistureLastDate = soilTrendRecords[soilTrendRecords.length - 1]?.date ?? null;

  const daysOld = (iso: string | null): number | null => {
    if (!iso) return null;
    const a = Date.parse(`${todayIso}T00:00:00Z`);
    const b = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(a) || Number.isNaN(b)) return null;
    return Math.max(0, Math.round((a - b) / 86_400_000));
  };

  const ageLabel = (days: number): string =>
    days === 0
      ? lang === 'hi' ? 'आज' : 'today'
      : days === 1
        ? lang === 'hi' ? '1 दिन पुराना' : '1 day old'
        : lang === 'hi' ? `${days} दिन पुराना` : `${days} days old`;

  const soilAgeDays = daysOld(moistureLastDate);
  const satAgeDays = daysOld(imageDateStr);
  const soilIsStale = soilAgeDays !== null && soilAgeDays > 3;
  const satIsStale = satAgeDays !== null && satAgeDays > 7;
  const anyDataStale = soilIsStale || satIsStale;

  const freshnessParts: string[] = [];
  if (soilAgeDays !== null) {
    freshnessParts.push(
      lang === 'hi' ? `मिट्टी डेटा: ${ageLabel(soilAgeDays)}` : `Soil reading: ${ageLabel(soilAgeDays)}`
    );
  }
  if (satAgeDays !== null) {
    freshnessParts.push(
      lang === 'hi' ? `उपग्रह छवि: ${ageLabel(satAgeDays)}` : `Satellite image: ${ageLabel(satAgeDays)}`
    );
  }
  const freshnessText = freshnessParts.join(' · ');

  // Calibrated qualitative confidence downgraded automatically when inputs are stale
  const confidenceTier: 'high' | 'medium' | 'low' = (() => {
    const rawPct = prediction?.stress_diagnosis?.confidence_pct ?? null;
    let rank = rawPct == null ? 1 : rawPct >= 80 ? 2 : rawPct >= 60 ? 1 : 0;
    if (anyDataStale) rank = Math.max(0, rank - 1);
    if ((soilAgeDays !== null && soilAgeDays > 7) || (satAgeDays !== null && satAgeDays > 14)) {
      rank = 0;
    }
    return rank === 2 ? 'high' : rank === 1 ? 'medium' : 'low';
  })();

  const confidenceLabel =
    confidenceTier === 'high'
      ? lang === 'hi' ? 'उच्च भरोसा' : 'High confidence'
      : confidenceTier === 'medium'
        ? lang === 'hi' ? 'मध्यम भरोसा' : 'Medium confidence'
        : lang === 'hi' ? 'कम भरोसा' : 'Low confidence';

  const canonicalWeakZone = weakestZoneLabel
    ? lang === 'hi'
      ? `${weakestZoneLabel} ज़ोन`
      : `${weakestZoneLabel} zone`
    : null;

  const rawDriver = prediction?.stress_diagnosis?.predicted_driver ?? null;
  const driverLooksHealthy = rawDriver
    ? /normal|healthy|none|optimal|no stress|low risk/i.test(rawDriver)
    : false;
  const weakGreenPct = weakestStat
    ? Math.round(Math.max(0, Math.min(1, weakestStat.mean_ndvi)) * 100)
    : null;

  // Never output nonsensical "Stress driver: Normal healthy growth" alongside low greenness or stress
  const stressExplanation = (() => {
    if (rawDriver && !driverLooksHealthy) {
      return localizeStressDriver(rawDriver, lang);
    }
    if (canonicalWeakZone && weakGreenPct != null && weakGreenPct < 50) {
      return lang === 'hi'
        ? `कुल फसल सामान्य है, पर ${canonicalWeakZone} हरियाली कम (${weakGreenPct}%) है — कारण अनिश्चित।`
        : `Overall growth is healthy, but ${canonicalWeakZone} greenness is low at ${weakGreenPct}%.`;
    }
    if (stressMeta.severity !== 'healthy') {
      return lang === 'hi'
        ? 'कारण अनिश्चित — खेत में जाकर जांचें।'
        : 'Cause uncertain — verify on ground.';
    }
    return rawDriver ? localizeStressDriver(rawDriver, lang) : fieldStateText;
  })();

  const stressShortSub =
    driverLooksHealthy && canonicalWeakZone && weakGreenPct != null && weakGreenPct < 50
      ? lang === 'hi'
        ? `${canonicalWeakZone} में हरियाली ${weakGreenPct}%`
        : `${canonicalWeakZone} low (${weakGreenPct}%)`
      : driverLooksHealthy && stressMeta.severity !== 'healthy'
        ? lang === 'hi'
          ? 'कारण अनिश्चित — जांचें'
          : 'Cause uncertain — verify'
        : stressExplanation;

  const todayDecision = useMemo(() => {
    const rainText = `${forecastRain5d.toFixed(1)} ${unitMm}`;
    const rfConfRaw = prediction?.stress_diagnosis?.confidence_pct ?? null;
    const rfScoreTag = rfConfRaw != null ? ` (RF: ${Math.round(rfConfRaw)}/100)` : '';
    const confLine = `${confidenceLabel}${rfScoreTag}${freshnessText ? ` · ${freshnessText}` : ''}${
      anyDataStale
        ? lang === 'hi'
          ? ' · खेत में पुष्टि करें'
          : ' · verify on ground'
        : ''
    }`;

    if (!backendOnline || errorMsg) {
      return {
        severity: 'critical' as Severity,
        urgencyLabel: lang === 'hi' ? 'अभी देखें' : 'Act Now',
        headline:
          lang === 'hi'
            ? 'ताज़ा खेत डेटा लोड नहीं हो सका।'
            : 'Live farm data could not refresh.',
        why: !backendOnline ? d.backendOfflineMsg : errorMsg ?? '',
        recheckTrigger:
          lang === 'hi'
            ? 'कनेक्शन जुड़ने पर "अपडेट करें" दबाकर फिर जांचें।'
            : 'Tap Refresh once connected to load today’s readings.',
        confidenceText: lang === 'hi' ? 'कनेक्शन स्थिति' : 'Connection status',
        ctaLabel: lang === 'hi' ? 'सिस्टम स्थिति देखें' : 'Check system status',
        ctaAction: () => setDrawer('system'),
        secondaryLabel: null as string | null,
        secondaryAction: null as (() => void) | null,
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
          (lang === 'hi'
            ? 'तैयारी और सुरक्षा के लिए पूरा विवरण देखें।'
            : 'Review alert details and protect sensitive crops before impact.'),
        recheckTrigger:
          lang === 'hi'
            ? 'चेतावनी हटने तक हर 3 घंटे में अलर्ट जांचें।'
            : 'Every 3 hours until the alert clears.',
        confidenceText: confLine,
        ctaLabel: lang === 'hi' ? 'चेतावनी जांच खोलें' : 'Start alert check',
        ctaAction: () => setDrawer('weather'),
        secondaryLabel: null as string | null,
        secondaryAction: null as (() => void) | null,
      };
    }

    if (wetnessPct != null && wetnessPct < 35) {
      return {
        severity: 'critical' as Severity,
        urgencyLabel: lang === 'hi' ? 'आज सिंचाई करें' : 'Irrigate today',
        headline:
          lang === 'hi'
            ? `आज सिंचाई करें — मिट्टी सूखी है (${wetnessPct}%)।`
            : `Irrigate today — soil moisture is below the 35% dry alert line (${wetnessPct}%).`,
        why:
          lang === 'hi'
            ? `नमी ${wetnessPct}% (35% सीमा से नीचे); अगले 5 दिन में ${rainText} बारिश अनुमानित है। ${stressExplanation}`
            : `Moisture is ${wetnessPct}%, below the 35% dry alert line, with ${rainText} rain forecast over 5 days.${!driverLooksHealthy ? ` ${stressExplanation}` : ''}`,
        recheckTrigger:
          lang === 'hi'
            ? 'सिंचाई के 12 घंटे बाद नमी जांचें (लक्ष्य: 45–60%)।'
            : '12 hours after watering (target: 45–60%).',
        confidenceText: confLine,
        ctaLabel: lang === 'hi' ? 'सिंचाई जांच शुरू करें' : 'Start watering check',
        ctaAction: () => setDrawer('weather'),
        secondaryLabel: canonicalWeakZone
          ? lang === 'hi'
            ? `यह सलाह क्यों?`
            : 'Open Area Health Map'
          : null,
        secondaryAction: canonicalWeakZone
          ? () => {
              if (weakestCornerId) setSelectedCorner(weakestCornerId);
              setActiveTab('field');
            }
          : null,
      };
    }

    if (wetnessPct != null && wetnessPct < 40) {
      return {
        severity: 'warning' as Severity,
        urgencyLabel: lang === 'hi' ? 'आज जांचें' : 'Inspect today',
        headline:
          lang === 'hi'
            ? `सिंचाई की तैयारी करें — नमी ${wetnessPct}% है।`
            : `Plan irrigation soon — moisture is approaching the 35% alert line (${wetnessPct}%).`,
        why:
          lang === 'hi'
            ? `नमी ${wetnessPct}% है और अगले 5 दिन में ${rainText} बारिश का अनुमान है।`
            : `Moisture is ${wetnessPct}% with ${rainText} rain forecast over 5 days.${canonicalWeakZone && weakGreenPct != null ? ` ${canonicalWeakZone} greenness is ${weakGreenPct}%.` : ''}`,
        recheckTrigger:
          lang === 'hi'
            ? 'कल सुबह 7 बजे या नमी 35% तक गिरने पर।'
            : 'Tomorrow at 7 AM or if moisture drops to 35%.',
        confidenceText: confLine,
        ctaLabel: canonicalWeakZone
          ? lang === 'hi'
            ? `${canonicalWeakZone} जांच खोलें`
            : `Open ${weakestZoneLabel} inspection`
          : lang === 'hi'
            ? 'खेत जांच शुरू करें'
            : 'Start field check',
        ctaAction: () => {
          if (weakestCornerId) {
            setSelectedCorner(weakestCornerId);
            setActiveTab('field');
          } else {
            setDrawer('weather');
          }
        },
        secondaryLabel: lang === 'hi' ? 'यह सलाह क्यों?' : 'Why this recommendation?',
        secondaryAction: () => setDrawer('weather'),
      };
    }

    if (stressMeta.severity === 'critical') {
      return {
        severity: 'critical' as Severity,
        urgencyLabel: lang === 'hi' ? 'आज जांचें' : 'Inspect today',
        headline:
          lang === 'hi'
            ? `${canonicalWeakZone ?? 'खेत'} में अधिक तनाव की तुरंत जांच करें।`
            : `Inspect high stress in the ${canonicalWeakZone ?? 'field'} today.`,
        why: `${wetnessPct != null ? (lang === 'hi' ? `नमी ${wetnessPct}% है। ` : `Moisture is ${wetnessPct}%. `) : ''}${stressExplanation}`,
        recheckTrigger:
          lang === 'hi'
            ? 'शाम 5 बजे और कल सुबह 7 बजे फिर जांचें।'
            : 'Tomorrow at 7 AM or immediately if leaves wilt further.',
        confidenceText: confLine,
        ctaLabel: weakestCornerId
          ? lang === 'hi'
            ? `${canonicalWeakZone} जांच खोलें`
            : `Open ${weakestZoneLabel} inspection`
          : lang === 'hi'
            ? 'खेत जांच शुरू करें'
            : 'Start field check',
        ctaAction: () => {
          if (weakestCornerId) {
            setSelectedCorner(weakestCornerId);
            setActiveTab('field');
          } else {
            setDrawer('weather');
          }
        },
        secondaryLabel: lang === 'hi' ? 'यह सलाह क्यों?' : 'Why this recommendation?',
        secondaryAction: () => setDrawer('weather'),
      };
    }

    if (
      stressMeta.severity === 'warning' ||
      (canonicalWeakZone && weakGreenPct != null && weakGreenPct < 50)
    ) {
      return {
        severity: 'warning' as Severity,
        urgencyLabel: lang === 'hi' ? 'आज जांचें' : 'Inspect today',
        headline: canonicalWeakZone
          ? lang === 'hi'
            ? `शाम से पहले ${canonicalWeakZone} की जांच करें। आज सिंचाई न करें।`
            : `Inspect the ${canonicalWeakZone} before evening. Skip irrigation today.`
          : lang === 'hi'
            ? 'शाम से पहले खेत की जांच करें। आज सिंचाई न करें।'
            : 'Inspect your field before evening. Skip irrigation today.',
        why:
          lang === 'hi'
            ? `${wetnessPct != null ? `नमी ${wetnessPct}% है (40–75% सुरक्षित सीमा में)` : ''}${canonicalWeakZone && weakGreenPct != null ? `; ${canonicalWeakZone} हरियाली ${weakGreenPct}% है` : ''}${driverLooksHealthy ? '' : `; ${stressExplanation}`}`
            : `${wetnessPct != null ? `Moisture is ${wetnessPct}%, within the 40–75% safe band` : 'Moisture looks steady'}${canonicalWeakZone && weakGreenPct != null ? `; ${weakestZoneLabel} greenness is ${weakGreenPct}%` : ''}.${driverLooksHealthy && !(canonicalWeakZone && weakGreenPct != null && weakGreenPct < 50) ? ' Cause uncertain — verify on ground.' : !driverLooksHealthy ? ` ${stressExplanation}.` : ''}`,
        recheckTrigger:
          lang === 'hi'
            ? 'कल सुबह 7 बजे या नमी 40% तक पहुंचने पर।'
            : 'Tomorrow at 7 AM or when moisture reaches 40%.',
        confidenceText: confLine,
        ctaLabel: weakestCornerId
          ? lang === 'hi'
            ? `${canonicalWeakZone} जांच खोलें`
            : `Open ${weakestZoneLabel} inspection`
          : lang === 'hi'
            ? 'खेत जांच शुरू करें'
            : 'Start field check',
        ctaAction: () => {
          if (weakestCornerId) {
            setSelectedCorner(weakestCornerId);
            setActiveTab('field');
          } else {
            setActiveTab('field');
          }
        },
        secondaryLabel: lang === 'hi' ? 'यह सलाह क्यों?' : 'Why this recommendation?',
        secondaryAction: () => setDrawer('weather'),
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
        recheckTrigger:
          lang === 'hi'
            ? 'पहली रिपोर्ट के बाद हर सुबह 7 बजे स्थिति जांचें।'
            : 'Daily around 7 AM once synced.',
        confidenceText: lang === 'hi' ? 'सिंक की प्रतीक्षा' : 'Waiting for first sync',
        ctaLabel: lang === 'hi' ? 'ताज़ा जांच चलाएं' : 'Start field check',
        ctaAction: () => void handleRunWorkflow(),
        secondaryLabel: null as string | null,
        secondaryAction: null as (() => void) | null,
      };
    }

    return {
      severity: 'healthy' as Severity,
      urgencyLabel: lang === 'hi' ? 'सब ठीक है' : 'On Track',
      headline:
        lang === 'hi'
          ? 'आज सिंचाई छोड़ दें — फसल और मिट्टी सुरक्षित सीमा में हैं।'
          : 'Skip irrigation today — moisture and crop health are in a safe range.',
      why:
        lang === 'hi'
          ? `${wetnessPct != null ? `नमी ${wetnessPct}% (40–75% सुरक्षित सीमा में) है। ` : ''}अगले 5 दिन में ${rainText} बारिश अनुमानित है।`
          : `${wetnessPct != null ? `Moisture is ${wetnessPct}%, within the 40–75% safe band. ` : ''}Forecast shows ${rainText} rain over 5 days.`,
      recheckTrigger:
        lang === 'hi'
          ? 'कल सुबह 7 बजे या नमी 40% तक पहुंचने पर।'
          : 'Tomorrow at 7 AM or when moisture reaches 40%.',
      confidenceText: confLine,
      ctaLabel: lang === 'hi' ? 'खेत का मैप खोलें' : 'Start field check',
      ctaAction: () => setActiveTab('field'),
      secondaryLabel: lang === 'hi' ? 'यह सलाह क्यों?' : 'Why this recommendation?',
      secondaryAction: () => setDrawer('weather'),
    };
  }, [
    backendOnline,
    errorMsg,
    highHazardAlert,
    mainAudit,
    wetnessPct,
    stressMeta.severity,
    canonicalWeakZone,
    weakestZoneLabel,
    weakestCornerId,
    weakGreenPct,
    stressExplanation,
    driverLooksHealthy,
    confidenceLabel,
    freshnessText,
    anyDataStale,
    forecastRain5d,
    unitMm,
    heatmap,
    localizedAreaName,
    lang,
    d,
  ]);

  // Moisture chart plain-language takeaway (exact .1 rounding matches chart!)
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
      forecastRain5d > 0.5
        ? lang === 'hi'
          ? ` अगले 5 दिन में ${forecastRain5d.toFixed(1)} ${unitMm} बारिश की संभावना।`
          : ` ${forecastRain5d.toFixed(1)} ${unitMm} rain forecast over the next 5 days.`
        : lang === 'hi'
          ? ` अगले 5 दिन शुष्क (${forecastRain5d.toFixed(1)} ${unitMm} बारिश)।`
          : ` Next 5 days look dry (${forecastRain5d.toFixed(1)} ${unitMm} rain).`;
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

    if (canonicalWeakZone && weakestCornerId) {
      items.push({
        severity: weakGreenPct != null && weakGreenPct < 35 ? 'critical' : 'warning',
        title:
          lang === 'hi'
            ? `${canonicalWeakZone} की जांच करें`
            : `Inspect ${canonicalWeakZone}`,
        desc:
          lang === 'hi'
            ? `सबसे कमजोर ज़ोन${weakGreenPct != null ? ` (${weakGreenPct}% हरियाली)` : ''} — पीले पत्तों या नमी कमी देखें।`
            : `Lowest greenness${weakGreenPct != null ? ` (${weakGreenPct}%)` : ''} — check leaves, soil cracks, or drainage.`,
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

  // Theme tokens — high-contrast dark glass (default) + crisp Daylight outdoor mode
  const shellClass = sunlight
    ? 'bg-white border border-[#BFCBB7] shadow-sm'
    : 'bg-gradient-to-br from-[#202C18]/88 via-[#182212]/90 to-[#11190D]/92 backdrop-blur-2xl border border-white/25 shadow-[0_32px_90px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.22)]';
  const cardClass = sunlight
    ? 'rounded-2xl bg-[#F7F9F5] border border-[#CFD9C4]'
    : 'rounded-2xl bg-white/[0.08] border border-white/22 backdrop-blur-md';
  const dividerClass = sunlight ? 'border-[#CFD9C4]' : 'border-white/18';
  const textPrimary = sunlight ? 'text-[#111827]' : 'text-white';
  const textSecondary = sunlight ? 'text-[#283240]' : 'text-white/95';
  const textMuted = sunlight ? 'text-[#374151]' : 'text-white/85';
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
      ? sunlight
        ? 'bg-red-700 hover:bg-red-800 text-white'
        : 'bg-red-500/20 hover:bg-red-500/30 border border-red-400/50 text-red-100'
      : todayDecision.severity === 'warning'
        ? sunlight
          ? 'bg-amber-800 hover:bg-amber-900 text-white'
          : 'bg-amber-400/16 hover:bg-amber-400/26 border border-amber-300/45 text-amber-100'
        : sunlight
          ? 'bg-[#1E561C] hover:bg-[#164215] text-white'
          : 'bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-300/45 text-emerald-100';

  const moistureStroke = sunlight ? '#0369A1' : '#38BDF8';
  const dryLineStroke = sunlight ? '#B91C1C' : '#F87171';
  const axisFill = sunlight ? '#374151' : 'rgba(255,255,255,0.9)';
  const gridStroke = sunlight ? '#C6D1BF' : 'rgba(255,255,255,0.22)';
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

      <main className="relative z-10 flex-1 min-w-0 px-3 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-20 max-w-[1320px] mx-auto w-full">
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

                <div ref={toolsRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setToolsOpen((prev) => !prev)}
                    aria-expanded={toolsOpen}
                    aria-haspopup="menu"
                    className={`h-9 px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      toolsOpen || chatOpen ? btnPrimary : btnSecondary
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4 shrink-0" />
                    <span>{lang === 'hi' ? 'टूल्स' : 'Tools'}</span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </button>

                  {toolsOpen && (
                    <div
                      role="menu"
                      className={`absolute right-0 mt-2 w-64 rounded-2xl p-1.5 z-40 border shadow-2xl ${modalClass}`}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          setChatOpen(true);
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl text-left flex items-start gap-2.5 cursor-pointer transition-colors ${
                          sunlight ? 'hover:bg-[#EEF2EB]' : 'hover:bg-white/10'
                        }`}
                      >
                        <MessageCircle className={`w-4 h-4 mt-0.5 shrink-0 ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`} />
                        <span>
                          <span className={`block text-[13px] font-bold ${textPrimary}`}>
                            {lang === 'hi' ? 'भूमि से पूछें' : 'Ask Bhoomi'}
                          </span>
                          <span className={`block text-xs ${textMuted}`}>
                            {lang === 'hi' ? 'फसल व मिट्टी से जुड़े सवाल' : 'Farming-only crop assistant'}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          toggleSunlight();
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl text-left flex items-start gap-2.5 cursor-pointer transition-colors ${
                          sunlight ? 'hover:bg-[#EEF2EB]' : 'hover:bg-white/10'
                        }`}
                      >
                        {sunlight ? (
                          <Moon className="w-4 h-4 mt-0.5 shrink-0 text-[#374151]" />
                        ) : (
                          <Sun className="w-4 h-4 mt-0.5 shrink-0 text-amber-300" />
                        )}
                        <span>
                          <span className={`block text-[13px] font-bold ${textPrimary}`}>
                            {sunlight
                              ? lang === 'hi' ? 'डार्क ग्लास मोड' : 'Dark glass mode'
                              : lang === 'hi' ? 'डेलाइट (धूप) मोड' : 'Daylight mode'}
                          </span>
                          <span className={`block text-xs ${textMuted}`}>
                            {sunlight
                              ? lang === 'hi' ? 'कम रोशनी के लिए' : 'For low-light viewing'
                              : lang === 'hi' ? 'तेज़ धूप में साफ दिखे' : 'High contrast for outdoors'}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          setDrawer('system');
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl text-left flex items-start gap-2.5 cursor-pointer transition-colors ${
                          sunlight ? 'hover:bg-[#EEF2EB]' : 'hover:bg-white/10'
                        }`}
                      >
                        <Activity className={`w-4 h-4 mt-0.5 shrink-0 ${sunlight ? 'text-sky-800' : 'text-sky-300'}`} />
                        <span>
                          <span className={`block text-[13px] font-bold ${textPrimary}`}>
                            {lang === 'hi' ? 'सिस्टम स्थिति' : 'System status'}
                          </span>
                          <span className={`block text-xs ${textMuted}`}>
                            {lang === 'hi' ? 'डेटा स्रोत व सिंक लॉग' : 'Data feeds & sync controls'}
                          </span>
                        </span>
                      </button>
                    </div>
                  )}
                </div>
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
                <span>{lang === 'hi' ? 'क्षेत्र स्वास्थ्य मैप' : 'Area Health Map'}</span>
                {attentionCornersCount > 0 && (
                  <span
                    title={
                      lang === 'hi'
                        ? `${attentionCornersCount} ज़ोन को आज जांच की जरूरत है`
                        : `${attentionCornersCount} field zone${attentionCornersCount > 1 ? 's' : ''} need inspection`
                    }
                    className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      sunlight
                        ? 'bg-amber-700 text-white'
                        : 'bg-amber-400 text-[#1F1600]'
                    }`}
                  >
                    {lang === 'hi'
                      ? `${attentionCornersCount} समस्या`
                      : `${attentionCornersCount} issue${attentionCornersCount > 1 ? 's' : ''}`}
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
                    <span className={`font-bold ${textPrimary}`}>{lang === 'hi' ? 'क्यों:' : 'Why:'}</span>{' '}
                    {todayDecision.why}
                  </p>
                  <p className={`text-[13px] ${textSecondary}`}>
                    <span className={`font-bold ${textPrimary}`}>{lang === 'hi' ? 'पुनः जांच:' : 'Recheck:'}</span>{' '}
                    {todayDecision.recheckTrigger}
                  </p>
                </div>

                <div className="shrink-0 flex flex-col items-start lg:items-end gap-1.5">
                  <button
                    type="button"
                    onClick={todayDecision.ctaAction}
                    className={`h-9 px-3.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${heroCtaTone}`}
                  >
                    <span>{todayDecision.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                  {todayDecision.secondaryLabel && todayDecision.secondaryAction && (
                    <button
                      type="button"
                      onClick={todayDecision.secondaryAction}
                      className={`text-xs font-medium cursor-pointer transition-colors ${
                        sunlight
                          ? 'text-[#374151] hover:text-[#111827] hover:underline'
                          : 'text-white/75 hover:text-white hover:underline'
                      }`}
                    >
                      {todayDecision.secondaryLabel} →
                    </button>
                  )}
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
                    {lang === 'hi' ? 'पूरे खेत का तनाव' : 'Farm-wide crop stress'}
                  </div>
                  <div className={`text-2xl font-bold mt-1 ${stressMeta.colorClass}`}>
                    {stressMeta.text}
                  </div>
                  <div className={`text-[13px] mt-0.5 truncate ${textSecondary}`} title={stressExplanation}>
                    {stressShortSub}
                  </div>
                  {(prediction?.stress_diagnosis?.confidence_pct != null ||
                    rotations?.model_transparency_meta?.rf_future_test_acc != null) && (
                    <div className={`text-[11px] font-medium mt-1 tabular-nums ${textMuted}`}>
                      {prediction?.stress_diagnosis?.confidence_pct != null ? (
                        <>
                          {lang === 'hi' ? 'RF स्कोर' : 'Random Forest'}:{' '}
                          <span className={`font-bold ${sunlight ? 'text-emerald-800' : 'text-emerald-300'}`}>
                            {Math.round(prediction.stress_diagnosis.confidence_pct)}/100
                          </span>
                          {rotations?.model_transparency_meta?.rf_future_test_acc != null &&
                            rotations?.model_transparency_meta?.dt_future_test_acc != null && (
                              <>
                                {' · '}DT {(rotations.model_transparency_meta.dt_future_test_acc * 100).toFixed(1)}% / RF{' '}
                                {(rotations.model_transparency_meta.rf_future_test_acc * 100).toFixed(1)}%
                              </>
                            )}
                        </>
                      ) : (
                        <>
                          RF {((rotations?.model_transparency_meta?.rf_future_test_acc ?? 0) * 100).toFixed(1)}% · DT{' '}
                          {((rotations?.model_transparency_meta?.dt_future_test_acc ?? 0) * 100).toFixed(1)}%
                        </>
                      )}
                    </div>
                  )}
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
                    {lang === 'hi' ? 'आज की पानी खपत' : 'Current Water Use'}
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
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold mb-1">
                          <span className={textMuted}>
                            {lang === 'hi' ? 'मिट्टी की नमी (%)' : 'Soil Moisture (%)'}
                          </span>
                          {moistureLastDate && (
                            <span
                              className={
                                soilIsStale
                                  ? sunlight ? 'text-amber-900' : 'text-amber-300'
                                  : textMuted
                              }
                            >
                              {lang === 'hi'
                                ? `डेटा: ${formatShortDate(moistureLastDate)} तक${soilAgeDays != null ? ` (${ageLabel(soilAgeDays)}${soilIsStale ? ' · पुराना' : ''})` : ''}`
                                : `Data through ${formatShortDate(moistureLastDate)}${soilAgeDays != null ? ` · ${ageLabel(soilAgeDays)}${soilIsStale ? ' (Stale)' : ''}` : ''}`}
                            </span>
                          )}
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
                            const showLabel = soilChart.moistureLabelIdxs.has(idx);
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
                                  <title>{`${p.dateLabel}: ${p.pct}%`}</title>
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
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold mb-1">
                          <span className={textMuted}>
                            {lang === 'hi'
                              ? `बारिश (${unitMm}) · ठोस: वास्तविक · धारीदार: पूर्वानुमान`
                              : `Rainfall (${unitMm}) · Solid: Observed · Hatched: Forecast`}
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
                          <defs>
                            <pattern
                              id="forecastHatch"
                              width="6"
                              height="6"
                              patternTransform="rotate(45)"
                              patternUnits="userSpaceOnUse"
                            >
                              <line x1="0" y1="0" x2="0" y2="6" stroke={moistureStroke} strokeWidth="2.5" strokeOpacity="0.8" />
                            </pattern>
                          </defs>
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
                            const showDate = soilChart.rainLabelIdxs.has(idx);
                            const barY = b.rainMm > 0 ? Math.min(b.y, 10 + soilChart.plotHR - 4) : 10 + soilChart.plotHR - 1.5;
                            const barHeight = b.rainMm > 0 ? Math.max(4, b.barH) : 1.5;
                            return (
                              <g key={b.date}>
                                <rect
                                  x={b.x - b.barW / 2}
                                  y={barY}
                                  width={b.barW}
                                  height={barHeight}
                                  rx={2}
                                  fill={b.isForecast ? 'url(#forecastHatch)' : moistureStroke}
                                  stroke={b.isForecast ? moistureStroke : 'none'}
                                  strokeWidth={b.isForecast ? 1 : 0}
                                  strokeDasharray={b.isForecast ? '2 2' : undefined}
                                  opacity={b.rainMm > 0 ? 0.95 : b.isForecast ? 0.45 : 0.35}
                                >
                                  <title>{`${b.label}${b.isForecast ? ' (forecast)' : ' (observed)'}: ${b.rainMm.toFixed(1)} ${unitMm}`}</title>
                                </rect>
                                {showDate && (
                                  <text
                                    x={b.x}
                                    y={soilChart.hR - 4}
                                    textAnchor={idx === 0 ? 'start' : idx === soilChart.rainBars.length - 1 ? 'end' : 'middle'}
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
                        {soilChart.forecastDividerX !== null && (
                          <p className={`text-xs mt-1 leading-snug ${textMuted}`}>
                            {forecastRain5d <= 0.1
                              ? lang === 'hi'
                                ? 'पूर्वानुमान → का मतलब: पिछली वास्तविक बारिश के बाद आने वाले 5 दिन (जैसे 17–20 दिसं) में 0.0 मिमी बारिश (शुष्क मौसम) अनुमानित है।'
                                : 'Forecast → means expected rain over the next 5 days after the last observed reading (0.0 mm = dry weather ahead).'
                              : lang === 'hi'
                                ? `पूर्वानुमान → का मतलब: आने वाले 5 दिन में कुल ${forecastRain5d.toFixed(1)} ${unitMm} बारिश अनुमानित है।`
                                : `Forecast → marks the next 5 days of weather forecast (${forecastRain5d.toFixed(1)} ${unitMm} expected rain).`}
                          </p>
                        )}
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
                            ? `14-दिन बारिश: ${fmtMm(totalRain14d)}`
                            : `14d rain: ${fmtMm(totalRain14d)}`}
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
                      forecast5Days.map((day) => {
                        const isRainy =
                          day.rainMm > 0.5 ||
                          (day.weatherCode != null &&
                            ((day.weatherCode >= 51 && day.weatherCode <= 67) ||
                              (day.weatherCode >= 80 && day.weatherCode <= 99)));
                        const isCloudy =
                          !isRainy &&
                          day.weatherCode != null &&
                          [2, 3, 45, 48].includes(day.weatherCode);
                        return (
                          <div key={day.date} className="px-1 text-center space-y-1">
                            <div
                              className={`text-xs font-semibold ${
                                day.isToday
                                  ? sunlight
                                    ? 'text-emerald-800'
                                    : 'text-emerald-300'
                                  : textSecondary
                              }`}
                            >
                              {day.isToday ? (lang === 'hi' ? 'आज' : 'Today') : day.dayName}
                            </div>
                            <div className={`text-[11px] tabular-nums ${textMuted}`}>
                              {day.dateLabel}
                            </div>
                            <div className="flex justify-center" title={day.conditionText}>
                              {isRainy ? (
                                <CloudRain className={`w-5 h-5 ${sunlight ? 'text-sky-700' : 'text-sky-300'}`} />
                              ) : isCloudy ? (
                                <Cloud className={`w-5 h-5 ${sunlight ? 'text-slate-600' : 'text-slate-300'}`} />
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
                                {day.rainMm.toFixed(1)}mm
                              </div>
                            )}
                          </div>
                        );
                      })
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

              {/* 4. STREAMLINED CROP PLAN + NON-EMPTY FIELD & SOIL PROFILE */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Crop Shift — default to Current vs Recommended + 3 clear metrics */}
                <div className={`lg:col-span-7 ${cardClass} p-4 sm:p-5 flex flex-col justify-between gap-4`}>
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className={`text-base font-bold ${textPrimary}`}>{d.cropShiftTitle}</h3>
                        <p className={`text-[13px] mt-0.5 ${textSecondary}`}>
                          {rotations?.farmer_verdict?.suitability_status
                            ? `${lang === 'hi' ? 'वर्तमान स्थिति' : 'Current fit'}: ${rotations.farmer_verdict.suitability_status}`
                            : lang === 'hi'
                              ? 'मुख्य लक्ष्य चुनें — पूरी तुलना "योजना की तुलना" में है।'
                              : 'Pick your goal to preview the top seasonal shift.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrawer('rotations')}
                        className={`text-[13px] cursor-pointer shrink-0 ${linkAccent}`}
                      >
                        {lang === 'hi' ? 'योजना की तुलना →' : 'Compare plan →'}
                      </button>
                    </div>

                    {/* Single or Multi-Objective Goal Picker */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`text-xs font-medium ${textMuted}`}>
                          {lang === 'hi'
                            ? '1 या एक से अधिक जरूरतें एक साथ चुनें (जैसे पानी + मिट्टी + कीट):'
                            : 'Select 1 or multiple goals together (e.g., Water + Soil + Pests):'}
                        </span>
                        {selectedGoals.length > 1 && (
                          <span className={`text-xs font-semibold ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                            {lang === 'hi'
                              ? `${selectedGoals.length} संयुक्त लक्ष्य सक्रिय`
                              : `${selectedGoals.length} combined goals active`}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PRIORITY_KEYS.map((key) => {
                          const isActive =
                            key === 'auto'
                              ? selectedGoals.length === 0
                              : selectedGoals.includes(key);
                          return (
                            <button
                              key={key}
                              type="button"
                              aria-pressed={isActive}
                              onClick={() => toggleGoal(key)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                                isActive ? btnPrimary : btnSecondary
                              }`}
                            >
                              {key !== 'auto' && (
                                <span
                                  className={`w-3.5 h-3.5 rounded border inline-flex items-center justify-center text-[10px] leading-none ${
                                    isActive ? 'border-white bg-white/20 text-white' : 'border-current opacity-60'
                                  }`}
                                >
                                  {isActive ? '✓' : '+'}
                                </span>
                              )}
                              <span>{localizePriorityName(key, lang)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Current vs Recommended hairline split */}
                    <div className={`grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x ${dividerClass} border-y ${dividerClass} py-3.5 gap-3 sm:gap-0`}>
                      <div className="sm:pr-4">
                        <div className={`text-xs font-semibold uppercase tracking-wide ${textMuted}`}>
                          {d.currentCropLabel}
                        </div>
                        <div className={`text-base font-bold mt-0.5 ${textPrimary}`}>{currentCropLabel}</div>
                      </div>
                      <div className="pt-3 sm:pt-0 sm:pl-4">
                        <div className={`text-xs font-semibold uppercase tracking-wide ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                          {lang === 'hi' ? 'अगले सीजन की योजना (कटाई के बाद)' : 'Next-season plan · after current harvest'}
                        </div>
                        <div className={`text-base font-bold mt-0.5 ${textPrimary}`}>
                          {bestCropLabel ?? currentCropLabel}
                        </div>
                        {effectiveGoals.length > 1 && (
                          <div className={`text-xs font-medium mt-1 ${textSecondary}`}>
                            {lang === 'hi'
                              ? `संयुक्त लक्ष्य मिलान: ${goalRankLabel}`
                              : `Combined goals: ${goalRankLabel}`}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Strictly 3 concise metrics — full ranking & assumptions live in Compare plan */}
                    {bestSwitch && tradeOffs && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
                        <div>
                          <div className={`text-xs font-medium ${textMuted}`}>
                            {lang === 'hi' ? 'अनुमानित पानी (सीजन औसत)' : 'Est. Plan Water Use'}
                          </div>
                          <div className={`font-bold mt-0.5 tabular-nums ${textPrimary}`}>
                            {bestSwitch.evidence.avg_et_water_demand.toFixed(1)} {d.perDayUnit}
                          </div>
                          {bestSwitch.et_savings_pct != null && bestSwitch.et_savings_pct > 0 && (
                            <div className={`text-xs font-semibold mt-0.5 ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                              {lang === 'hi'
                                ? `${bestSwitch.et_savings_pct.toFixed(0)}% कम पानी`
                                : `${bestSwitch.et_savings_pct.toFixed(0)}% less vs current`}
                            </div>
                          )}
                        </div>
                        <div>
                          <div className={`text-xs font-medium ${textMuted}`}>
                            {lang === 'hi' ? 'अनुमानित स्वस्थ दिन' : 'Estimated healthy days'}
                          </div>
                          <div className={`font-bold mt-0.5 tabular-nums ${textPrimary}`}>
                            {bestSwitch.evidence.healthy_days_pct.toFixed(0)}%{' '}
                            <span className={`text-xs font-normal ${textSecondary}`}>
                              {lang === 'hi' ? 'अगले सीजन का' : 'of next season'}
                            </span>
                          </div>
                          {currentPlanItem && bestSwitch.crop_rotation !== currentPlanItem.crop_rotation && (() => {
                            const delta = Math.round(
                              bestSwitch.evidence.healthy_days_pct - currentPlanItem.evidence.healthy_days_pct
                            );
                            return (
                              <div className={`text-xs font-semibold mt-0.5 ${
                                delta > 0
                                  ? sunlight ? 'text-[#1E561C]' : 'text-emerald-300'
                                  : delta < 0
                                    ? sunlight ? 'text-amber-900' : 'text-amber-300'
                                    : textMuted
                              }`}>
                                {delta === 0
                                  ? lang === 'hi' ? 'वर्तमान योजना के बराबर' : 'Same vs current plan'
                                  : lang === 'hi'
                                    ? `${delta > 0 ? '+' : ''}${delta}% वर्तमान की तुलना में`
                                    : `${delta > 0 ? '+' : ''}${delta}% vs current plan`}
                              </div>
                            );
                          })()}
                          <div className={`text-xs mt-0.5 ${textMuted}`}>
                            {bestSwitch.evidence.drought_days_pct.toFixed(0)}%{' '}
                            {lang === 'hi' ? 'सूखा जोखिम' : 'drought risk'}
                          </div>
                        </div>
                        <div>
                          <div className={`text-xs font-medium ${textMuted}`}>
                            {lang === 'hi' ? 'मिट्टी व कीट लाभ' : 'Soil & Pest Impact'}
                          </div>
                          <div className={`font-semibold mt-0.5 ${textPrimary}`}>
                            {tradeOffs.nitrogen_n2}
                          </div>
                          <div className={`text-xs mt-0.5 ${textMuted}`}>
                            {tradeOffs.pest_cycle}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className={`text-xs border-t pt-2.5 flex flex-wrap items-center justify-between gap-2 ${dividerClass} ${textMuted}`}>
                    <span>
                      {lang === 'hi'
                        ? `क्रमबद्ध आधार: ${goalRankLabel}`
                        : `Ranked by: ${goalRankLabel} · ${confidenceLabel}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDrawer('rotations')}
                      className={`text-xs cursor-pointer ${linkAccent}`}
                    >
                      {lang === 'hi' ? 'मान्यताएं व तुलना देखें →' : 'Assumptions & ranking →'}
                    </button>
                  </div>
                </div>

                {/* Intentional Field & Soil Profile — hides unavailable "--" / "Pending sync" rows */}
                <div className={`lg:col-span-5 ${cardClass} p-4 sm:p-5 flex flex-col justify-between gap-3`}>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className={`text-base font-bold ${textPrimary}`}>
                          {lang === 'hi' ? 'मिट्टी और भूमि प्रोफ़ाइल' : 'Field & Soil Profile'}
                        </h3>
                        <p className={`text-xs mt-0.5 ${textMuted}`}>
                          {lang === 'hi' ? 'सिर्फ सत्यापित उपलब्ध जानकारी' : 'Available soil & satellite data'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('field')}
                        className={`text-[13px] cursor-pointer shrink-0 ${linkAccent}`}
                      >
                        {lang === 'hi' ? 'मैप →' : 'Area Map →'}
                      </button>
                    </div>

                    <dl className={`divide-y ${dividerClass} text-[13px]`}>
                      <div className="py-2.5 flex items-center justify-between gap-3">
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

                      {(heatmap || prediction) && (
                        <div className="py-2.5 flex items-center justify-between gap-3">
                          <dt className={textSecondary}>
                            {lang === 'hi' ? 'फसल वृद्धि स्थिति' : 'Crop State'}
                          </dt>
                          <dd className={`font-semibold text-right ${stressMeta.colorClass}`}>
                            {fieldStateText}
                          </dd>
                        </div>
                      )}

                      {soilPh != null && (
                        <div className="py-2.5 flex items-center justify-between gap-3">
                          <dt className={textSecondary}>{d.soilPh}</dt>
                          <dd className="text-right">
                            <span className={`font-bold tabular-nums ${textPrimary}`}>
                              {soilPh.toFixed(1)}
                            </span>
                            {soilPhStatus && (
                              <span className={`ml-2 text-xs font-semibold ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                                {soilPhStatus}
                              </span>
                            )}
                          </dd>
                        </div>
                      )}

                      {soilSoc != null && (
                        <div className="py-2.5 flex items-center justify-between gap-3">
                          <dt className={textSecondary}>
                            {lang === 'hi' ? 'जैविक कार्बन (SOC)' : 'Organic Matter (SOC)'}
                          </dt>
                          <dd className={`font-semibold tabular-nums ${textPrimary}`}>
                            {soilSoc.toFixed(1)} g/kg ·{' '}
                            {soilSoc >= 8
                              ? lang === 'hi' ? 'मजबूत' : 'Rich'
                              : soilSoc >= 5
                                ? lang === 'hi' ? 'मध्यम' : 'Moderate'
                                : lang === 'hi' ? 'खाद डालें' : 'Needs Compost'}
                          </dd>
                        </div>
                      )}

                      {imageDateStr && (
                        <div className="py-2.5 flex items-center justify-between gap-3">
                          <dt className={textSecondary}>
                            {lang === 'hi' ? 'उपग्रह छवि दिनांक' : 'Satellite Image Date'}
                          </dt>
                          <dd className="text-right">
                            <div className={`font-semibold tabular-nums ${textPrimary}`}>
                              {imageDateStr}
                            </div>
                            {cloudCoverPct !== null && (
                              <div className={`text-xs ${textMuted}`}>
                                {lang === 'hi' ? `बादल: ${cloudCoverPct}%` : `Cloud cover: ${cloudCoverPct}%`}
                              </div>
                            )}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  {(soilPh == null || soilSoc == null || !imageDateStr) && (
                    <div className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${subRowBg} ${textSecondary}`}>
                      {lang === 'hi'
                        ? 'मिट्टी pH/SOC या ताज़ा उपग्रह छवि अभी उपलब्ध नहीं है — लाने के लिए ऊपर "अपडेट करें" दबाएं।'
                        : 'Soil lab (pH / SOC) or latest satellite pass isn’t synced yet — tap Refresh to fetch updates.'}
                    </div>
                  )}
                </div>
              </section>
            </div>
          ) : (
            /* TAB 2: AREA HEALTH MAP (HONEST REGIONAL BBOX) & INSPECTION WORKFLOW */
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className={`${expandedMap ? 'lg:col-span-12' : 'lg:col-span-8'} ${cardClass} p-4 sm:p-5 space-y-3`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className={`text-base font-bold ${textPrimary}`}>
                      {lang === 'hi' ? 'क्षेत्र स्वास्थ्य मैप' : 'Area Health Map'}
                    </h2>
                    <p className={`text-xs mt-0.5 ${textSecondary}`}>
                      {bboxScale.widthM != null
                        ? lang === 'hi'
                          ? `क्षेत्रीय उपग्रह सीमा (~${Math.round(bboxScale.widthM)} मी चौड़ी) — सर्वेक्षण किया हुआ प्लॉट बॉर्डर नहीं है`
                          : `Regional Sentinel-2 area (~${Math.round(bboxScale.widthM)} m wide) — not a surveyed parcel boundary`
                        : lang === 'hi'
                          ? 'किसी ज़ोन को जांचने के लिए उस पर क्लिक करें'
                          : 'Click any sub-area zone to inspect its evidence'}
                    </p>
                  </div>
                  <div className={`text-xs font-semibold ${textSecondary}`}>
                    {lang === 'hi' ? 'पूरे खेत का तनाव:' : 'Farm-wide crop stress:'}{' '}
                    <span className={stressMeta.colorClass}>{stressMeta.text}</span>
                  </div>
                </div>

                {/* Layer Switcher + P2.8 Overlay opacity */}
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

                  {layerMode !== 'photo' && layerMode !== 's2rgb' && (
                    <label className={`inline-flex items-center gap-2 text-xs font-semibold ${textSecondary}`}>
                      <span>{lang === 'hi' ? 'ओवरले अपारदर्शिता' : 'Overlay opacity'}: {opacity}%</span>
                      <input
                        type="range"
                        min={20}
                        max={95}
                        value={opacity}
                        onChange={(e) => setOpacity(Number(e.target.value))}
                        className="w-24 accent-[#356B2B]"
                      />
                    </label>
                  )}
                </div>

                {/* P2.10 Full-canvas Map with solid cartographic border, North arrow, Scale bar & P2.9 standard map controls */}
                <div className={`relative rounded-xl overflow-hidden border bg-[#161F13] flex items-center justify-center p-1.5 sm:p-2 min-h-[380px] sm:min-h-[460px] ${dividerClass}`}>
                  <div
                    className="relative z-10 w-full max-w-[680px] mx-auto rounded-lg overflow-hidden border-2 border-white/85 shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-transform duration-200"
                    style={{
                      aspectRatio: `${cols}/${rows}`,
                      transform: `scale(${zoomLevel})`,
                    }}
                  >
                    {!imgError ? (
                      <img
                        src={photoSrc}
                        alt={`Satellite area health view of ${localizedAreaName}`}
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

                    {/* Solid sub-area gridlines + compact corner status pills */}
                    <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 pointer-events-none">
                      {(['NW', 'NE', 'SW', 'SE'] as const).map((corner) => {
                        const zAction = zoneActions.find((z) => z.corner === corner);
                        const isSelected = selectedCorner === corner;
                        const isDone = Boolean(inspections[`${selectedZoneId}:${corner}`]);
                        const dotClass = isDone
                          ? 'bg-emerald-400'
                          : zAction?.severity === 'critical'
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
                            className={`pointer-events-auto border border-white/35 flex p-2 cursor-pointer transition-colors ${align} ${
                              isSelected ? 'ring-2 ring-inset ring-white bg-white/[0.12]' : 'hover:bg-white/[0.06]'
                            }`}
                          >
                            <span className="px-2 py-1 rounded-md bg-black/80 backdrop-blur-sm border border-white/25 text-left leading-tight">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
                                {corner}
                                {zAction?.greenPct != null && layerMode !== 'ndwi' && layerMode !== 'bsi' && layerMode !== 'dem' && (
                                  <span className="text-white/90 font-semibold tabular-nums">
                                    {zAction.greenPct}%
                                  </span>
                                )}
                                {layerMode === 'ndwi' && zAction?.ndwi != null && (
                                  <span className="text-sky-200 font-semibold tabular-nums">
                                    {zAction.ndwi.toFixed(2)}
                                  </span>
                                )}
                                {isDone && (
                                  <CheckCircle2 className="w-3 h-3 text-emerald-300 shrink-0" />
                                )}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* North Arrow (cartographic orientation) */}
                    <div
                      aria-label="North arrow"
                      className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-black/75 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <span>↑</span>
                      <span>N</span>
                    </div>

                    {/* Exact computed Scale Bar from WGS-84 bbox */}
                    {bboxScale.widthM != null && (
                      <div
                        aria-label={`Map scale: ${bboxScale.scaleM} meters`}
                        className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 flex flex-col items-center bg-black/70 px-2 py-1 rounded border border-white/20"
                        style={{ width: `${bboxScale.barPct}%`, minWidth: '72px' }}
                      >
                        <div className="w-full h-1.5 border-x-2 border-b-2 border-white" />
                        <span className="text-xs font-semibold text-white leading-none mt-1 tabular-nums">
                          {bboxScale.scaleM} m
                        </span>
                      </div>
                    )}
                  </div>

                  {/* P2.9 Standard icon-only map controls with clear tooltips */}
                  <div className="absolute top-3 right-3 z-20 flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                      title={lang === 'hi' ? 'ज़ूम इन' : 'Zoom in'}
                      aria-label={lang === 'hi' ? 'ज़ूम इन' : 'Zoom in'}
                      className="w-8 h-8 rounded-lg bg-black/75 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                      title={lang === 'hi' ? 'ज़ूम आउट' : 'Zoom out'}
                      aria-label={lang === 'hi' ? 'ज़ूम आउट' : 'Zoom out'}
                      className="w-8 h-8 rounded-lg bg-black/75 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZoomLevel(1);
                        setSelectedCorner('FIELD');
                      }}
                      title={lang === 'hi' ? 'मैप रीसेट करें' : 'Reset view'}
                      aria-label={lang === 'hi' ? 'मैप रीसेट करें' : 'Reset view'}
                      className="w-8 h-8 rounded-lg bg-black/75 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Crosshair className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedMap((prev) => !prev)}
                      title={expandedMap ? (lang === 'hi' ? 'साइड पैनल दिखाएं' : 'Show inspection panel') : (lang === 'hi' ? 'मैप बड़ा करें' : 'Expand map')}
                      aria-label={expandedMap ? 'Show inspection panel' : 'Expand map'}
                      className="w-8 h-8 rounded-lg bg-black/75 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                    >
                      {expandedMap ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Layer-Specific Gradient Bar, Swatches & Plain Farmer Description */}
                {(() => {
                  const layerGuides: Record<
                    LayerMode,
                    {
                      gradient: string | null;
                      swatches: { color: string; label: string }[];
                      description: string;
                    }
                  > = {
                    ndvi: {
                      gradient: 'linear-gradient(90deg, #DC2626 0%, #F59E0B 45%, #84CC16 70%, #16A34A 100%)',
                      swatches: [
                        {
                          color: '#DC2626',
                          label: lang === 'hi' ? 'लाल: कमज़ोर/सूखी फसल (<35%)' : 'Red: Weak/stressed (<35%)',
                        },
                        {
                          color: '#F59E0B',
                          label: lang === 'hi' ? 'पीला: मध्यम बढ़वार (35–49%)' : 'Yellow: Moderate (35–49%)',
                        },
                        {
                          color: '#16A34A',
                          label: lang === 'hi' ? 'गहरा हरा: स्वस्थ व घनी फसल (≥50%)' : 'Green: Healthy dense crop (≥50%)',
                        },
                      ],
                      description:
                        lang === 'hi'
                          ? 'रंग मतलब (फसल हरियाली): हरा रंग घनी स्वस्थ फसल दिखाता है, पीला मध्यम बढ़वार और लाल रंग कमज़ोर हिस्सा बताता है — लाल हिस्से में जाकर पत्ते व पानी जांचें।'
                          : 'Plant Health colors: Green shows thick healthy crop, yellow shows moderate growth, and red highlights weak/thin patches to inspect first.',
                    },
                    ndwi: {
                      gradient: 'linear-gradient(90deg, #D97706 0%, #FACC15 45%, #38BDF8 70%, #1D4ED8 100%)',
                      swatches: [
                        {
                          color: '#D97706',
                          label: lang === 'hi' ? 'नारंगी: सूखापन / नमी कम' : 'Orange: Dry / low water',
                        },
                        {
                          color: '#38BDF8',
                          label: lang === 'hi' ? 'हल्का नीला: मध्यम नमी' : 'Sky blue: Moderate moisture',
                        },
                        {
                          color: '#1D4ED8',
                          label: lang === 'hi' ? 'गहरा नीला: भरपूर पानी/नमी' : 'Deep blue: High moisture',
                        },
                      ],
                      description:
                        lang === 'hi'
                          ? 'रंग मतलब (खेत नमी): गहरा नीला यानी फसल व मिट्टी में अच्छी नमी है; पीला-नारंगी हिस्सा सूख रहा है और वहाँ जल्द सिंचाई की ज़रूरत हो सकती है।'
                          : 'Field Water colors: Deep blue indicates strong moisture; amber-orange areas are drying out and may need irrigation sooner.',
                    },
                    bsi: {
                      gradient: 'linear-gradient(90deg, #15803D 0%, #A3E635 45%, #FACC15 72%, #EA580C 100%)',
                      swatches: [
                        {
                          color: '#15803D',
                          label: lang === 'hi' ? 'हरा: फसल से ढकी जमीन' : 'Green: Covered by crop',
                        },
                        {
                          color: '#FACC15',
                          label: lang === 'hi' ? 'पीला: हल्की परत / विरल फसल' : 'Yellow: Sparse cover',
                        },
                        {
                          color: '#EA580C',
                          label: lang === 'hi' ? 'नारंगी/लाल: खुली खाली मिट्टी' : 'Orange: Bare / tilled soil',
                        },
                      ],
                      description:
                        lang === 'hi'
                          ? 'रंग मतलब (खाली मिट्टी): नारंगी-लाल हिस्सा बिना फसल की खुली या जुती मिट्टी दिखाता है (यहाँ धूप से नमी जल्दी उड़ती है), हरा हिस्सा फसल से सुरक्षित ढका है।'
                          : 'Bare Soil colors: Orange-red marks exposed/tilled soil prone to moisture loss and erosion; green marks crop-covered soil.',
                    },
                    dem: {
                      gradient: 'linear-gradient(90deg, #2563EB 0%, #10B981 42%, #FACC15 75%, #EF4444 100%)',
                      swatches: [
                        {
                          color: '#2563EB',
                          label: lang === 'hi' ? 'नीला: निचली जमीन (पानी रुकने का जोखिम)' : 'Blue: Low dip (waterlogging risk)',
                        },
                        {
                          color: '#10B981',
                          label: lang === 'hi' ? 'हरा: समतल बीच का स्तर' : 'Green: Level middle elevation',
                        },
                        {
                          color: '#EF4444',
                          label: lang === 'hi' ? 'पीला/लाल: ऊँचा हिस्सा (तेज़ बहाव)' : 'Amber/Red: High ridge (fast runoff)',
                        },
                      ],
                      description:
                        lang === 'hi'
                          ? 'रंग मतलब (जमीन ढलान व ऊँचाई): नीले निचले हिस्से में भारी बारिश पर पानी भर सकता है, हरा समतल है, और पीला/लाल ऊँचा हिस्सा है जहाँ से पानी नीचे बहता है।'
                          : 'Elevation & Slope colors: Blue highlights low depressions where rainwater pools; green is level; yellow/red marks higher ground draining downward.',
                    },
                    s2rgb: {
                      gradient: null,
                      swatches: [
                        {
                          color: '#166534',
                          label: lang === 'hi' ? 'गहरा हरा: घनी खड़ी फसल' : 'Dark green: Dense crop',
                        },
                        {
                          color: '#A16207',
                          label: lang === 'hi' ? 'भूरा/हल्का: खाली खेत या मेड़' : 'Brown/tan: Bare plot or track',
                        },
                      ],
                      description:
                        lang === 'hi'
                          ? 'रंग मतलब (सैटेलाइट फोटो): यह उपग्रह से ली गई असली रंग की तस्वीर है — बिना किसी रंग ओवरले के वास्तविक खेत, रास्ते और हरियाली दिखती है।'
                          : 'True Color Satellite: Unfiltered Sentinel-2 natural view showing actual plots, tracks, and vegetation with corner greenness badges.',
                    },
                    photo: {
                      gradient: null,
                      swatches: [
                        {
                          color: '#15803D',
                          label: lang === 'hi' ? 'हरा: खेत के प्लॉट व पेड़' : 'Green: Field plots & trees',
                        },
                        {
                          color: '#78716C',
                          label: lang === 'hi' ? 'भूरा/सफेद: मकान, सड़क व खाली जमीन' : 'Grey/tan: Roads, homes & bare plots',
                        },
                      ],
                      description:
                        lang === 'hi'
                          ? 'रंग मतलब (असली नक्शा): यह उच्च-रिज़ॉल्यूशन हवाई फोटो है जिससे आप अपने खेत की सीमा, नाली, पेड़ और चारों ज़ोन की स्थिति पहचान सकते हैं।'
                          : 'Aerial Field View: High-resolution imagery showing landmarks, channels, and field boundaries alongside NW/NE/SW/SE zone statuses.',
                    },
                  };
                  const guide = layerGuides[layerMode];
                  return (
                    <div className={`rounded-xl p-3 space-y-2 ${subRowBg}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className={`flex flex-wrap items-center gap-3 text-xs font-semibold ${textPrimary}`}>
                          {guide.swatches.map((sw) => (
                            <span key={sw.label} className="inline-flex items-center gap-1.5">
                              <span
                                className="w-3 h-3 rounded-full border border-white/40 inline-block shrink-0"
                                style={{ backgroundColor: sw.color }}
                              />
                              <span>{sw.label}</span>
                            </span>
                          ))}
                        </div>
                        <div className={`text-xs font-semibold ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                          {selectedCorner !== 'FIELD'
                            ? (() => {
                                const zObj = zoneActions.find((z) => z.corner === selectedCorner);
                                return zObj ? `${zObj.label}: ${describeZoneForLayer(zObj, layerMode)}` : hoverText ?? d.hoverPrompt;
                              })()
                            : hoverText ?? d.hoverPrompt}
                        </div>
                      </div>
                      {guide.gradient && (
                        <div
                          className="h-2.5 w-full rounded-full border border-white/25"
                          style={{ background: guide.gradient }}
                        />
                      )}
                      <p className={`text-xs leading-relaxed font-medium ${textSecondary}`}>
                        {guide.description}
                      </p>
                    </div>
                  );
                })()}
              </div>

              {/* P1.6 EXCEPTION-FIRST RAIL + P1.5 COMPLETE INSPECTION WORKFLOW */}
              {!expandedMap && (
                <div className={`lg:col-span-4 ${cardClass} p-4 sm:p-5 space-y-4`}>
                  {selectedCorner !== 'FIELD' ? (
                    (() => {
                      const zObj = zoneActions.find((z) => z.corner === selectedCorner);
                      if (!zObj) return null;
                      const savedRec = activeInspectKey ? inspections[activeInspectKey] : undefined;
                      const checks = [
                        {
                          id: 'leaves',
                          label: lang === 'hi' ? 'पीले पत्ते, मुरझाना या कीट क्षति जांचें' : 'Check leaves for yellowing, wilting, or pests',
                        },
                        {
                          id: 'soil',
                          label: lang === 'hi' ? '5–10 सेमी नीचे मिट्टी की नमी महसूस करें' : 'Check soil moisture 5–10 cm below surface',
                        },
                        {
                          id: 'drain',
                          label: lang === 'hi' ? 'जल-निकासी, दरार या रुकी नाली देखें' : 'Check drainage, cracks, or blocked channels',
                        },
                      ];
                      const outcomes: { id: InspectionOutcome; label: string }[] = [
                        { id: 'irrigate', label: lang === 'hi' ? 'सिंचाई' : 'Irrigate' },
                        { id: 'monitor', label: lang === 'hi' ? 'निगरानी' : 'Monitor' },
                        { id: 'escalate', label: lang === 'hi' ? 'विशेषज्ञ' : 'Escalate' },
                        { id: 'dismiss', label: lang === 'hi' ? 'ठीक है' : 'Dismiss' },
                      ];
                      const severityText =
                        zObj.severity === 'critical'
                          ? satIsStale
                            ? lang === 'hi' ? 'गंभीर — खेत में पुष्टि करें' : 'Critical — verify on ground'
                            : lang === 'hi' ? 'गंभीर — आज जांचें' : 'Critical — inspect today'
                          : zObj.severity === 'warning'
                            ? lang === 'hi' ? 'आज जांचें' : 'Inspect today'
                            : lang === 'hi' ? 'स्वस्थ' : 'Healthy';

                      return (
                        <div className="space-y-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className={`text-base font-bold ${textPrimary}`}>
                                {lang === 'hi' ? `${zObj.label} ज़ोन निरीक्षण` : `${zObj.label} zone inspection`}
                              </h3>
                              <p className={`text-xs font-semibold mt-0.5 ${
                                zObj.severity === 'critical'
                                  ? sunlight ? 'text-red-800' : 'text-red-300'
                                  : zObj.severity === 'warning'
                                    ? sunlight ? 'text-amber-900' : 'text-amber-300'
                                    : sunlight ? 'text-[#1E561C]' : 'text-emerald-300'
                              }`}>
                                {zObj.label} zone: {severityText}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedCorner('FIELD')}
                              className={`text-xs cursor-pointer shrink-0 ${linkAccent}`}
                            >
                              ← {lang === 'hi' ? 'सूची' : 'All zones'}
                            </button>
                          </div>

                          {/* Evidence block (strictly separates zone greenness vs farm-wide stress) */}
                          <div className={`rounded-xl p-3 space-y-1 text-xs ${subRowBg}`}>
                            <div className={`font-semibold ${textPrimary}`}>
                              {describeZoneForLayer(zObj, layerMode)}
                            </div>
                            {layerMode === 'ndvi' && zObj.ndwi != null && (
                              <div className={textSecondary}>
                                {lang === 'hi' ? 'फील्ड वाटर परत से:' : 'Water index (separate layer):'}{' '}
                                {zObj.ndwi.toFixed(2)}{zObj.ndwi <= 0.05 ? (lang === 'hi' ? ' (संभावित सूखापन)' : ' — possible drying trend') : ''}
                              </div>
                            )}
                            <div className={textMuted}>
                              {lang === 'hi' ? 'पूरे खेत का तनाव:' : 'Farm-wide crop stress:'}{' '}
                              <span className={`font-semibold ${stressMeta.colorClass}`}>{stressMeta.text}</span>
                            </div>
                          </div>

                          {/* Checklist */}
                          <div className="space-y-2">
                            <div className={`text-xs font-bold uppercase tracking-wide ${textMuted}`}>
                              {lang === 'hi' ? 'जांच सूची' : 'Inspection checklist'}
                            </div>
                            {checks.map((chk) => {
                              const checked = draftChecked.includes(chk.id);
                              return (
                                <label key={chk.id} className={`flex items-start gap-2.5 text-[13px] cursor-pointer ${textSecondary}`}>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setDraftChecked((prev) =>
                                        checked ? prev.filter((x) => x !== chk.id) : [...prev, chk.id]
                                      )
                                    }
                                    className="mt-1 accent-[#356B2B] shrink-0"
                                  />
                                  <span>{chk.label}</span>
                                </label>
                              );
                            })}
                          </div>

                          {/* Note & Photo */}
                          <div className="space-y-2">
                            <textarea
                              value={draftNote}
                              onChange={(e) => setDraftNote(e.target.value)}
                              rows={2}
                              maxLength={400}
                              placeholder={lang === 'hi' ? 'फील्ड नोट जोड़ें (वैकल्पिक)...' : 'Add field observation note (optional)...'}
                              className={`w-full px-3 py-2 rounded-xl border text-[13px] resize-none ${
                                sunlight
                                  ? 'bg-white border-[#B8C6AE] text-[#111827] placeholder:text-[#6B7280]'
                                  : 'bg-white/10 border-white/25 text-white placeholder:text-white/55'
                              }`}
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <label className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${btnSecondary}`}>
                                <Camera className="w-3.5 h-3.5" />
                                <span>{lang === 'hi' ? 'फ़ोटो जोड़ें' : 'Add photo'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="sr-only"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    setDraftPhotoName(f.name);
                                    setDraftPhotoPreview((prev) => {
                                      if (prev) URL.revokeObjectURL(prev);
                                      return URL.createObjectURL(f);
                                    });
                                  }}
                                />
                              </label>
                              {draftPhotoName && (
                                <span className={`inline-flex items-center gap-1.5 text-xs ${textSecondary}`}>
                                  <span className="truncate max-w-[140px]">{draftPhotoName}</span>
                                  <button
                                    type="button"
                                    aria-label="Remove photo"
                                    onClick={() => {
                                      setDraftPhotoName(null);
                                      setDraftPhotoPreview((prev) => {
                                        if (prev) URL.revokeObjectURL(prev);
                                        return null;
                                      });
                                    }}
                                    className="cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </span>
                              )}
                            </div>
                            {draftPhotoPreview && (
                              <img
                                src={draftPhotoPreview}
                                alt="Attached field inspection photo"
                                className="w-full h-28 object-cover rounded-xl border border-white/20"
                              />
                            )}
                          </div>

                          {/* Outcome */}
                          <div className="space-y-1.5">
                            <div className={`text-xs font-bold uppercase tracking-wide ${textMuted}`}>
                              {lang === 'hi' ? 'परिणाम चुनें' : 'Inspection outcome'}
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              {outcomes.map((o) => (
                                <button
                                  key={o.id}
                                  type="button"
                                  onClick={() => setDraftOutcome(o.id)}
                                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                                    draftOutcome === o.id ? btnPrimary : btnSecondary
                                  }`}
                                >
                                  {o.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={saveInspection}
                            className={`w-full h-10 rounded-xl text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${btnPrimary}`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {savedRec
                                ? lang === 'hi' ? 'निरीक्षण अपडेट करें' : 'Update inspection'
                                : lang === 'hi' ? 'निरीक्षण पूरा चिह्नित करें' : 'Mark inspected'}
                            </span>
                          </button>

                          {savedRec && (
                            <div className={`text-xs font-semibold text-center ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                              {lang === 'hi'
                                ? `दर्ज: ${savedRec.outcome} · ${savedRec.inspectedAt}`
                                : `Saved: ${savedRec.outcome} at ${savedRec.inspectedAt}`}
                            </div>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    /* Exception-first Zone List (attention zones first; healthy collapsed!) */
                    <div className="space-y-3">
                      <div>
                        <h3 className={`text-base font-bold ${textPrimary}`}>
                          {attentionZones.length > 0
                            ? lang === 'hi'
                              ? `${attentionZones.length} ज़ोन को जांच की जरूरत`
                              : `${attentionZones.length} zone${attentionZones.length > 1 ? 's' : ''} need attention`
                            : lang === 'hi'
                              ? 'सभी ज़ोन सामान्य हैं'
                              : 'All zones look healthy'}
                        </h3>
                        <p className={`text-xs mt-0.5 ${textSecondary}`}>
                          {lang === 'hi' ? 'पूरे खेत का तनाव:' : 'Farm-wide crop stress:'}{' '}
                          <span className={`font-semibold ${stressMeta.colorClass}`}>{stressMeta.text}</span>
                        </p>
                      </div>

                      <div className={`divide-y ${dividerClass}`}>
                        {attentionZones.map((z) => {
                          const savedRec = inspections[`${selectedZoneId}:${z.corner}`];
                          const dotClass = savedRec
                            ? 'bg-emerald-500'
                            : z.severity === 'critical'
                              ? 'bg-red-500'
                              : 'bg-amber-400';
                          return (
                            <button
                              key={z.corner}
                              type="button"
                              onClick={() => setSelectedCorner(z.corner)}
                              className={`w-full py-3 px-2.5 text-left flex items-center justify-between gap-3 rounded-xl transition-colors cursor-pointer ${
                                sunlight ? 'hover:bg-[#EEF2EB]' : 'hover:bg-white/[0.08]'
                              }`}
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className={`text-sm font-bold flex items-center gap-2 ${textPrimary}`}>
                                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotClass}`} />
                                  <span className="truncate">
                                    {z.label} {lang === 'hi' ? 'ज़ोन' : 'zone'}
                                  </span>
                                </div>
                                <div className={`text-xs pl-4.5 ${textSecondary}`}>
                                  {describeZoneForLayer(z, layerMode)}
                                </div>
                              </div>
                              <span
                                className={`text-xs font-bold shrink-0 ${
                                  savedRec
                                    ? sunlight ? 'text-[#1E561C]' : 'text-emerald-300'
                                    : z.severity === 'critical'
                                      ? sunlight ? 'text-red-800' : 'text-red-300'
                                      : sunlight ? 'text-amber-900' : 'text-amber-300'
                                }`}
                              >
                                {savedRec
                                  ? lang === 'hi' ? 'जांचा गया' : `Done (${savedRec.outcome})`
                                  : z.severity === 'critical'
                                    ? satIsStale
                                      ? lang === 'hi' ? 'पुष्टि करें' : 'Verify'
                                      : lang === 'hi' ? 'आज जांचें' : 'Critical'
                                    : lang === 'hi' ? 'आज जांचें' : 'Inspect'}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {healthyZones.length > 0 && (
                        <div className={`border-t pt-2.5 ${dividerClass}`}>
                          <button
                            type="button"
                            onClick={() => setShowHealthyZones((prev) => !prev)}
                            className={`w-full py-1.5 flex items-center justify-between text-xs font-semibold cursor-pointer ${textSecondary}`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              {showHealthyZones ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                              {lang === 'hi'
                                ? `${healthyZones.length} स्वस्थ ज़ोन`
                                : `${healthyZones.length} healthy zone${healthyZones.length > 1 ? 's' : ''}`}
                            </span>
                            <span className={`font-medium ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                              {showHealthyZones ? (lang === 'hi' ? 'छुपाएं' : 'Hide') : (lang === 'hi' ? 'दिखाएं' : 'Show')}
                            </span>
                          </button>

                          {showHealthyZones && (
                            <div className={`divide-y mt-1 ${dividerClass}`}>
                              {healthyZones.map((z) => (
                                <button
                                  key={z.corner}
                                  type="button"
                                  onClick={() => setSelectedCorner(z.corner)}
                                  className={`w-full py-2.5 px-2.5 text-left flex items-center justify-between gap-2 rounded-lg cursor-pointer ${
                                    sunlight ? 'hover:bg-[#EEF2EB]' : 'hover:bg-white/[0.06]'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className={`text-[13px] font-semibold flex items-center gap-2 ${textPrimary}`}>
                                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                                      <span>{z.label} {lang === 'hi' ? 'ज़ोन' : 'zone'}</span>
                                    </div>
                                    <div className={`text-xs pl-4 ${textMuted}`}>
                                      {describeZoneForLayer(z, layerMode)}
                                    </div>
                                  </div>
                                  <span className={`text-xs font-semibold shrink-0 ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                                    {lang === 'hi' ? 'स्वस्थ' : 'Healthy'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {/* DRAWERS FOR VILLAGE SEARCH, ROTATION COMPARISON, WEATHER DETAILS & SYSTEM */}
      {drawer !== 'none' && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full ${drawer === 'rotations' ? 'max-w-4xl' : 'max-w-2xl'} max-h-[85vh] overflow-y-auto rounded-2xl p-5 space-y-4 ${modalClass}`}>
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
                {forecastUpcomingDays.length > 0 && (
                  <div className={`rounded-xl p-3.5 space-y-2.5 ${subRowBg}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-bold uppercase tracking-wide ${textMuted}`}>
                        {lang === 'hi'
                          ? `आने वाले ${forecastUpcomingDays.length} दिन का मौसम`
                          : `Next ${forecastUpcomingDays.length}-Day Weather Forecast`}
                      </span>
                      <span className={`text-xs ${textSecondary}`}>
                        {lang === 'hi'
                          ? `कुल संभावित बारिश: ${forecastUpcomingDays.reduce((a, b) => a + b.rainMm, 0).toFixed(1)} ${unitMm}`
                          : `Forecast rain: ${forecastUpcomingDays.reduce((a, b) => a + b.rainMm, 0).toFixed(1)} ${unitMm}`}
                      </span>
                    </div>
                    <div className={`divide-y ${dividerClass}`}>
                      {forecastUpcomingDays.map((day) => (
                        <div
                          key={day.date}
                          className="py-1.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-[115px]">
                            <span className={`font-semibold ${textPrimary}`}>
                              {day.isToday ? (lang === 'hi' ? 'आज' : 'Today') : day.dayName}
                            </span>
                            <span className={textMuted}>{day.dateLabel}</span>
                          </div>
                          <span className={`flex-1 truncate ${textSecondary}`}>
                            {day.conditionText}
                          </span>
                          <div className="flex items-center gap-3 tabular-nums shrink-0">
                            <span className={`font-bold ${textPrimary}`}>
                              {day.maxC}° / {day.minC}°C
                            </span>
                            <span className={day.rainMm > 0 ? (sunlight ? 'text-sky-800 font-semibold' : 'text-sky-300 font-semibold') : textMuted}>
                              {day.rainMm.toFixed(1)} {unitMm}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className={`rounded-xl p-3.5 ${subRowBg}`}>
                  <div className={`text-xs font-bold uppercase tracking-wide ${textMuted}`}>
                    {lang === 'hi' ? 'अगली जांच का समय' : 'Recheck Trigger'}
                  </div>
                  <div className={`font-semibold mt-1 ${textPrimary}`}>
                    {todayDecision.recheckTrigger}
                  </div>
                </div>
                {prediction?.stress_diagnosis ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className={`rounded-xl p-3.5 space-y-1 ${subRowBg}`}>
                        <div className={`text-xs font-medium ${textMuted}`}>{d.stressDriverTitle}</div>
                        <div className={`font-bold text-sm ${textPrimary}`}>
                          {stressExplanation}
                        </div>
                        <div className={`text-xs font-semibold ${stressMeta.colorClass}`}>
                          {stressMeta.text} · {confidenceLabel}
                          {prediction.stress_diagnosis.confidence_pct != null
                            ? ` (${Math.round(prediction.stress_diagnosis.confidence_pct)}% ML)`
                            : ''}
                        </div>
                        {prediction.stress_diagnosis.model_used && (
                          <div className={`text-xs ${textMuted}`}>
                            {lang === 'hi' ? 'ML मॉडल:' : 'ML Model:'} {prediction.stress_diagnosis.model_used}
                          </div>
                        )}
                        {freshnessText && (
                          <div className={`text-xs ${textMuted}`}>{freshnessText}</div>
                        )}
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
                    {copy.lab.goalLabel} ({lang === 'hi' ? 'एक या अधिक चुनें' : 'select 1 or more'})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRIORITY_KEYS.map((key) => {
                      const isActive =
                        key === 'auto'
                          ? selectedGoals.length === 0
                          : selectedGoals.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => toggleGoal(key)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                            isActive ? btnPrimary : btnSecondary
                          }`}
                        >
                          {key !== 'auto' && <span>{isActive ? '✓' : '+'}</span>}
                          <span>{localizePriorityName(key, lang)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className={`text-xs ${textMuted}`}>
                    {lang === 'hi'
                      ? `आपके लक्ष्य (${goalRankLabel}) के अनुसार क्रमबद्ध — कटाई के बाद अगले सीजन की शीर्ष योजनाएं।`
                      : `Next-season plans (after current harvest), ranked by: ${goalRankLabel}. Confidence: ${confidenceLabel}${freshnessText ? ` (${freshnessText})` : ''}.`}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className={`border-b ${dividerClass} ${textMuted}`}>
                          <th className="py-2 pr-3 font-semibold">{lang === 'hi' ? 'फसल योजना' : 'Next-season plan'}</th>
                          <th className="py-2 px-2 font-semibold text-right">{lang === 'hi' ? 'पानी बचत / उपयोग' : 'Water'}</th>
                          <th className="py-2 px-2 font-semibold text-right">{lang === 'hi' ? 'स्वस्थ दिन' : 'Healthy Days'}</th>
                          <th className="py-2 px-2 font-semibold text-right">{lang === 'hi' ? 'सूखा जोखिम' : 'Drought Risk'}</th>
                          <th className="py-2 px-2 font-semibold">{d.pestMetric}</th>
                          <th className="py-2 px-2 font-semibold">{lang === 'hi' ? 'लागत / आय' : 'Cost / Income'}</th>
                          <th className="py-2 pl-2 font-semibold">{lang === 'hi' ? 'भरोसा' : 'Confidence'}</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${dividerClass}`}>
                        {rankedByGoal.slice(0, 6).map((item, idx) => {
                          const tr = localizeTradeoffs(item.tradeoffs, lang);
                          return (
                            <tr key={`${item.rank}-${item.crop_rotation}`}>
                              <td className="py-2.5 pr-3 align-top">
                                <div className={`font-bold text-[13px] ${textPrimary}`}>
                                  #{idx + 1} · {localizeCropRotation(item.crop_rotation, lang)}
                                </div>
                                <div className={`text-xs mt-0.5 ${textSecondary}`}>
                                  {localizeRotationReason(item, selectedZone?.city ?? selectedCity, lang)}
                                </div>
                              </td>
                              <td className={`py-2.5 px-2 text-right font-bold tabular-nums align-top ${sunlight ? 'text-[#1E561C]' : 'text-emerald-300'}`}>
                                {item.et_savings_pct != null && item.et_savings_pct > 0
                                  ? `-${item.et_savings_pct.toFixed(0)}%`
                                  : `${item.evidence.avg_et_water_demand.toFixed(1)} ${d.perDayUnit}`}
                                <div className={`font-normal ${textMuted}`}>
                                  {item.evidence.avg_et_water_demand.toFixed(1)} {d.perDayUnit}
                                </div>
                              </td>
                                <td className={`py-2.5 px-2 text-right tabular-nums align-top ${textPrimary}`}>
                                  {item.evidence.healthy_days_pct.toFixed(0)}%
                                  {currentPlanItem && item.crop_rotation !== currentPlanItem.crop_rotation && (() => {
                                    const delta = Math.round(
                                      item.evidence.healthy_days_pct - currentPlanItem.evidence.healthy_days_pct
                                    );
                                    return (
                                      <div className={`text-xs font-semibold ${
                                        delta > 0
                                          ? sunlight ? 'text-[#1E561C]' : 'text-emerald-300'
                                          : textMuted
                                      }`}>
                                        {delta > 0 ? `+${delta}%` : `${delta}%`} vs cur
                                      </div>
                                    );
                                  })()}
                                </td>
                              <td className={`py-2.5 px-2 text-right tabular-nums align-top ${textPrimary}`}>
                                {item.evidence.drought_days_pct.toFixed(0)}%
                              </td>
                              <td className={`py-2.5 px-2 align-top ${textSecondary}`}>{tr.pest_cycle}</td>
                              <td className={`py-2.5 px-2 align-top ${textSecondary}`}>
                                {tr.cash_income}
                                <div className={`text-xs ${textMuted}`}>
                                  {lang === 'hi' ? 'बीज खर्च स्थानीय जांचें' : 'Verify local seed cost'}
                                </div>
                              </td>
                              <td className={`py-2.5 pl-2 align-top font-semibold ${textSecondary}`}>
                                {confidenceTier === 'high'
                                  ? lang === 'hi' ? 'उच्च' : 'High'
                                  : confidenceTier === 'medium'
                                    ? lang === 'hi' ? 'मध्यम' : 'Medium'
                                    : lang === 'hi' ? 'कम' : 'Low'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className={`rounded-xl p-3 text-xs leading-relaxed ${subRowBg} ${textSecondary}`}>
                    <span className="font-bold">
                      {lang === 'hi' ? 'मान्यताएं व सावधानी:' : 'Assumptions & note:'}
                    </span>{' '}
                    {assumptionNote}
                  </div>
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

      {/* Floating Bhoomi chat launcher visible bottom-right (with pb-20 clearance on main) */}
      <FarmerChatbot
        open={chatOpen}
        onOpenChange={setChatOpen}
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
