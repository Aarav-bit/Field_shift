export type BackendPriority = 'save_water' | 'soil_n2' | 'pest_break' | 'cash_income';

export interface HealthResponse {
  status: string;
  region: string;
  database: {
    engine?: string;
    configured?: boolean;
    url?: string;
    parcels_registered: number;
    cities_covered: number;
    daily_telemetry_rows: number;
    parcel_heatmaps_cached: number;
    workflow_runs_logged: number;
  };
  ollama: {
    reachable: boolean;
    model: string;
  };
  scheduler: {
    enabled: boolean;
    interval_minutes: number;
  };
}

export interface AuthSessionResponse {
  authenticated: boolean;
  role: 'farmer' | 'admin' | null;
  zone_id: string | null;
  display_name: string | null;
  priority: BackendPriority | null;
  csrf_token: string | null;
}

export interface CitySummary {
  city: string;
  areas_count: number;
  synced_areas: number;
  total_telemetry_rows: number;
}

export interface ZoneSummary {
  zone_id: string;
  farmer_id: string;
  area: string;
  city: string;
  label: string;
  tehsil: string;
  block: string;
  centroid: { lat: number; lon: number };
  bbox: [number, number, number, number];
  soil_texture: string;
  current_rotation: string;
  db_telemetry_rows: number;
  db_workflow_runs: number;
  has_persisted_run: boolean;
}

export interface TelemetryRecord {
  date: string;
  source: string;
  temp_max_C: number;
  temp_min_C: number;
  temp_mean_C: number;
  rainfall_mm: number;
  relative_humidity_pct: number | null;
  solar_irradiance_MJ: number | null;
  wind_gusts_kmh: number | null;
  weather_code: number | null;
  et0_fao_mm: number | null;
  rootzone_wetness: number | null;
  vpd_kpa: number;
  gdd_base5: number;
  cwsi: number | null;
  heat_stress_flag: boolean;
  frost_risk_flag: boolean;
}

export interface ZoneTelemetryResponse {
  zone_id: string;
  area: string;
  city: string;
  count: number;
  records: TelemetryRecord[];
}

export interface ZoneHeatmapResponse {
  zone_id: string;
  area: string;
  city: string;
  bbox: [number, number, number, number];
  scene_id: string;
  scene_datetime: string;
  grid_shape: [number, number];
  summary: {
    mean_ndvi?: number;
    mean_bsi?: number;
    mean_ndwi?: number;
    detected_field_state?: string;
    cloud_cover_pct?: number;
  };
  grids: {
    ndvi: (number | null)[][];
    bsi: (number | null)[][];
    ndwi: (number | null)[][];
  };
  elevation: {
    min_elevation_m?: number;
    max_elevation_m?: number;
    relief_drop_m?: number;
    elevation_grid?: (number | null)[][];
  } | null;
}

export interface RankedRotationStrategy {
  rank: number;
  role: string;
  crop_rotation: string;
  why_suggested: string;
  et_savings_pct?: number;
  evidence: {
    avg_et_water_demand: number;
    avg_cwsi_water_stress: number;
    healthy_days_pct: number;
    drought_days_pct: number;
  };
  tradeoffs: {
    water: string;
    nitrogen_n2: string;
    pest_cycle: string;
    cash_income: string;
  };
}

export interface ModelTransparencyMeta {
  train_rows_2021_2024?: number;
  test_rows_2025_2026?: number;
  total_districts?: number;
  total_clusters?: number;
  dt_train_acc?: number;
  dt_future_test_acc?: number;
  rf_train_acc?: number;
  rf_future_test_acc?: number;
}

export interface ZoneRotationsResponse {
  zone_id?: string;
  area?: string;
  city?: string;
  agent: string;
  status: string;
  latency_ms: number;
  priority_used: BackendPriority;
  priority_rationale: string;
  farmer_verdict: {
    suitability_status: string;
    plain_english_summary: string;
    soilgrids_note: string | null;
  };
  ranked_4_rotations: RankedRotationStrategy[];
  data_gaps_and_local_review: string[];
  model_transparency_meta?: ModelTransparencyMeta;
}

export interface WorkflowNodeCompact {
  id: string;
  label: string;
  subtitle: string;
  lane: string;
  status: 'idle' | 'running' | 'success' | 'degraded' | 'error';
  latency_ms: number | null;
  summary: string;
  has_output: boolean;
}

export interface WorkflowStatusResponse {
  status: 'idle' | 'running' | 'completed' | 'error';
  active_farmer_id: string | null;
  active_priority: string | null;
  run_started_utc: string | null;
  total_duration_ms: number | null;
  ollama_model: string;
  scheduler: {
    enabled: boolean;
    interval_minutes: number;
    last_auto_sync_utc: string | null;
    last_synced_zone_id: string | null;
  };
  nodes: Record<string, WorkflowNodeCompact>;
  logs: string[];
}

export interface WorkflowRunRecord {
  id: number;
  zone_id: string;
  trigger_type: string;
  priority: string;
  status: string;
  started_utc: string;
  duration_ms: number | null;
}

export interface SoilLayerMetrics {
  clay_pct?: number;
  sand_pct?: number;
  silt_pct?: number;
  soil_organic_carbon_g_kg?: number;
  ph?: number;
}

export interface SoilGridsOutput {
  source: string;
  status: string;
  cached?: boolean;
  latency_ms?: number;
  sync_action?: string;
  surface_0_5cm?: SoilLayerMetrics;
  rootzone_15_30cm?: SoilLayerMetrics;
}

export interface DemTerrainOutput {
  source: string;
  status: string;
  latency_ms?: number;
  grid_shape?: [number, number];
  min_elevation_m?: number;
  max_elevation_m?: number;
  relief_drop_m?: number;
  mean_slope_deg?: number;
  sync_action?: string;
}

export interface LiveWeatherOutput {
  source: string;
  status: string;
  latency_ms?: number;
  record_count?: number;
  frost_alert_days?: number;
  heat_alert_days?: number;
  storm_gust_days?: number;
  forecast_rain_total_mm?: number;
  sync_action?: string;
}

export interface Agent2PredictionOutput {
  agent: string;
  status: string;
  latency_ms: number;
  district: string;
  current_crop: string;
  soil_texture_class: string;
  stress_diagnosis: {
    predicted_driver: string;
    confidence_pct: number;
    certainty_band: string;
    model_used: string;
  };
  farmer_explanation_why: string[];
  alerts_and_flags: Record<string, boolean>;
  ndvi_5yr_anomaly: {
    live_ndvi: number;
    baseline_5yr_ndvi: number;
    anomaly_delta: number;
    status: string;
  };
  forecast_7d: {
    rain_mm: number;
    et0_demand_mm: number;
    net_water_deficit_mm: number;
    frost_risk_days: number;
    heat_shock_days: number;
  };
  forecast_14d_stress: {
    days_analyzed: number;
    heat_days_ge_35C: number;
    frost_days_le_4C: number;
    estimated_cwsi: number;
    vpd_kpa: number;
  };
  climate_shift_delta: {
    delta_temp_max_C: number;
    delta_temp_min_C: number;
    delta_root_moisture: number;
  };
  irrigation_urgency: string;
  climate_stress_index_0_100: number;
  parcel_quadrant_diagnostics: {
    available: boolean;
    weakest_zone?: string;
    strongest_zone?: string;
    intra_field_ndvi_spread?: number;
    quadrants?: Record<string, { mean_ndvi: number; mean_bsi: number; mean_ndwi: number }>;
  };
  drainage_relief_m?: number | null;
}

export interface Agent4AdvisoryOutput {
  agent: string;
  status: string;
  mode: string;
  model?: string;
  latency_ms: number;
  show_hazard_banner: boolean;
  advisory: {
    area_summary?: string;
    climate_outlook?: string;
    disaster_and_climate_alert?: string;
    quadrant_action?: string;
    rotation_rationale?: string;
    immediate_farmer_checklist?: string[];
  };
}

export interface MainAgentOutput {
  agent: string;
  status: string;
  overall_integrity: string;
  anomaly_count: number;
  anomalies: string[];
  nearby_hazards: {
    alert_level: string;
    show_hazard_banner: boolean;
    summary: string;
    active_disaster_alerts: Array<{
      provider: string;
      event_type: string;
      title: string;
      severity: string;
      distance_km: number;
      advice: string;
    }>;
    local_14d_severe_weather: Array<{ date: string; hazards: string[] }>;
    feeds_checked: string[];
  };
}

export interface CropCatalogItem {
  id: string;
  en: string;
  hi: string;
  season: string;
  season_en: string;
  season_hi: string;
  water_demand_mm: number;
  nitrogen_balance_kg_ha: number;
  heat_tolerance_C: number;
  frost_tolerance_C: number;
  functional_role: string;
  market_liquidity: string;
}

export interface SuccessorCropRecommendation {
  crop_id: string;
  name_en: string;
  name_hi: string;
  next_season_en: string;
  next_season_hi: string;
  fit_score_100: number;
  water_demand_mm: number;
  nitrogen_balance_kg_ha: number;
  fixes_nitrogen: boolean;
  breaks_pest_cycle: boolean;
  heat_tolerance_C: number;
  market_liquidity: string;
  why_en: string;
  why_hi: string;
  benefits_en: string[];
  benefits_hi: string[];
}

export interface CropCheckResponse {
  zone_id: string;
  area: string;
  city: string;
  soil_texture: string;
  selected_crop: {
    id: string;
    en: string;
    hi: string;
    season_en: string;
    season_hi: string;
    water_demand_mm: number;
    nitrogen_balance_kg_ha: number;
    heat_tolerance_C: number;
    frost_tolerance_C: number;
    market_liquidity: string;
    pest_risk_on_repeat: string;
  };
  evaluation_context: {
    month: number;
    season_en: string;
    season_hi: string;
    data_basis: string;
    scenario_applied: boolean;
    temp_delta_c: number;
    moisture_delta_pct: number;
    rain_delta_mm: number;
  };
  weather_snapshot: {
    date: string;
    temp_max_C: number;
    temp_min_C: number;
    temp_mean_C: number;
    humidity_pct: number;
    rootzone_moisture_pct: number;
    cwsi: number;
    vpd_kpa: number;
    rain_7d_mm: number;
    et0_7d_mm: number;
    water_deficit_7d_mm: number;
    ndvi_live: number;
    ndvi_baseline: number;
    soil_ph: number | null;
    soil_soc_g_kg: number | null;
    soil_sand_pct: number | null;
  };
  condition_assessment: {
    suitability: 'SUITABLE' | 'MODERATE RISK' | 'NOT IDEAL';
    suitability_en: string;
    suitability_hi: string;
    stress_score_0_100: number;
    in_ideal_season: boolean;
    rf_predicted_driver: string;
    rf_predicted_driver_hi: string;
    rf_confidence_pct: number;
    certainty_band: string;
    model_used: string;
    alerts: Record<string, boolean>;
    climate_shift_delta: {
      delta_temp_max_C: number;
      delta_temp_min_C: number;
      delta_root_moisture: number;
    };
    reasons_en: string[];
    reasons_hi: string[];
    bare_field_window_en: string;
    bare_field_window_hi: string;
  };
  successor_crops: SuccessorCropRecommendation[];
  priority_focus?: {
    requested_priority: string;
    effective_priority: BackendPriority;
    goal_en: string;
    goal_hi: string;
    best_next_crop_en: string;
    best_next_crop_hi: string;
    best_rotation: string;
    summary_en: string;
    summary_hi: string;
  };
  crop_pressures_and_actions?: {
    dominant_pressure_level: 'high' | 'moderate' | 'low';
    dominant_pressure_en: string;
    dominant_pressure_hi: string;
    pressures: Array<{
      id: string;
      level: 'high' | 'moderate' | 'low';
      metric: string;
      title_en: string;
      title_hi: string;
      detail_en: string;
      detail_hi: string;
      action_en: string;
      action_hi: string;
    }>;
    immediate_actions: Array<{
      en: string;
      hi: string;
      tag_en: string;
      tag_hi: string;
    }>;
  };
  rotation_comparison: ZoneRotationsResponse;
  ground_truth_reminder: {
    en: string;
    hi: string;
  };
}

export interface FarmerChatResponse {
  reply: string;
  lang: 'en' | 'hi';
  mode: string;
  zone_id: string;
  crop: string;
  suggested_followups: string[];
}

export interface WorkflowNodeResponse<T = Record<string, unknown>> {
  id: string;
  label: string;
  subtitle: string;
  lane: string;
  status: string;
  latency_ms: number | null;
  summary: string;
  output: T | null;
}

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? '';

let inMemoryCsrfToken: string | null = null;

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const headers = new Headers(init?.headers ?? {});
  if (method !== 'GET' && method !== 'HEAD' && inMemoryCsrfToken && !headers.has('X-CSRF-Token')) {
    headers.set('X-CSRF-Token', inMemoryCsrfToken);
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body?.detail) detail = body.detail;
    } catch {
      // Ignore JSON parse failures on error responses
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export const fieldshiftApi = {
  getAuthSession: async () => {
    const data = await requestJson<AuthSessionResponse>('/api/auth/session');
    inMemoryCsrfToken = data.csrf_token;
    return data;
  },
  createFarmerSession: async (payload: {
    name: string;
    zoneId: string;
    priority?: BackendPriority | null;
  }) => {
    const data = await requestJson<AuthSessionResponse>('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'farmer',
        name: payload.name,
        zone_id: payload.zoneId,
        priority: payload.priority ?? null,
      }),
    });
    inMemoryCsrfToken = data.csrf_token;
    return data;
  },
  logoutSession: async () => {
    try {
      await requestJson<{ authenticated: boolean }>('/api/auth/logout', { method: 'POST' });
    } finally {
      inMemoryCsrfToken = null;
    }
  },
  getHealth: () => requestJson<HealthResponse>('/api/health'),
  getCities: () => requestJson<{ cities_count: number; cities: CitySummary[] }>('/api/zone1/cities'),
  getZones: (city?: string, q?: string) => {
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    if (q) params.set('q', q);
    const qs = params.toString();
    return requestJson<{ total_areas: number; zones: ZoneSummary[] }>(`/api/zones${qs ? `?${qs}` : ''}`);
  },
  getZoneTelemetry: (zoneId: string, days = 14) =>
    requestJson<ZoneTelemetryResponse>(`/api/zones/${encodeURIComponent(zoneId)}/telemetry?days=${days}`),
  getZoneHeatmap: (zoneId: string) =>
    requestJson<ZoneHeatmapResponse>(`/api/zones/${encodeURIComponent(zoneId)}/heatmap`),
  getZoneRotations: (zoneId: string, priority?: BackendPriority | null) => {
    const qs = priority ? `?priority=${encodeURIComponent(priority)}` : '';
    return requestJson<ZoneRotationsResponse>(`/api/zones/${encodeURIComponent(zoneId)}/rotations${qs}`);
  },
  getWorkflowStatus: (loadCachedFor?: string) => {
    const qs = loadCachedFor ? `?load_cached_for=${encodeURIComponent(loadCachedFor)}` : '';
    return requestJson<WorkflowStatusResponse>(`/api/workflow/status${qs}`);
  },
  getWorkflowRuns: (limit = 12) =>
    requestJson<{ runs: WorkflowRunRecord[] }>(`/api/workflow/runs?limit=${limit}`),
  triggerWorkflowRun: (farmerId: string, priority?: BackendPriority | null) => {
    const params = new URLSearchParams({ farmer_id: farmerId });
    if (priority) params.set('priority', priority);
    return requestJson<{ accepted: boolean; zone_id: string; priority: string | null }>(
      `/api/workflow/run?${params.toString()}`,
      { method: 'POST' }
    );
  },
  triggerCityBatchSync: (
    city: string,
    limit = 3,
    priority?: BackendPriority | null,
    adminApiKey?: string
  ) => {
    const params = new URLSearchParams({ city, limit: String(limit) });
    if (priority) params.set('priority', priority);
    return requestJson<{ accepted: boolean; city: string; queued_zones: string[] }>(
      `/api/zone1/batch-sync?${params.toString()}`,
      {
        method: 'POST',
        headers: adminApiKey ? { 'X-API-Key': adminApiKey } : undefined,
      }
    );
  },
  toggleScheduler: (adminApiKey?: string) =>
    requestJson<{ enabled: boolean; interval_minutes: number }>('/api/scheduler/toggle', {
      method: 'POST',
      headers: adminApiKey ? { 'X-API-Key': adminApiKey } : undefined,
    }),
  getWorkflowNode: <T,>(nodeId: string) =>
    requestJson<WorkflowNodeResponse<T>>(`/api/workflow/node/${encodeURIComponent(nodeId)}`),
  getCropCatalog: () => requestJson<{ crops: CropCatalogItem[] }>('/api/crops/catalog'),
  checkZoneCrop: (
    zoneId: string,
    payload: {
      crop?: string | null;
      month?: number | null;
      priority?: BackendPriority | null;
      temp_delta_c?: number;
      moisture_delta_pct?: number;
      rain_delta_mm?: number;
    }
  ) =>
    requestJson<CropCheckResponse>(`/api/zones/${encodeURIComponent(zoneId)}/crop-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  sendFarmerChat: (payload: {
    message: string;
    zone_id: string;
    crop?: string | null;
    month?: number | null;
    priority?: BackendPriority | null;
    lang: string;
    history?: Array<{ role: string; text: string }>;
  }) =>
    requestJson<FarmerChatResponse>('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getAerialPhotoUrl: (zoneId: string) => `${API_BASE}/api/zones/${encodeURIComponent(zoneId)}/aerial.jpg`,
  getSentinelRgbUrl: (zoneId: string) => `${API_BASE}/api/zones/${encodeURIComponent(zoneId)}/sentinel_rgb.jpg`,
};
