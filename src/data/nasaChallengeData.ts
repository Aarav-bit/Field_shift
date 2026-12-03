export type PriorityKey = 'water' | 'nitrogen' | 'heat' | 'yield';

export interface NasaDataset {
  id: string;
  name: string;
  shortLabel: string;
  mission: string;
  resolution: string;
  metric: string;
  description: string;
}

export interface RegionalScenario {
  id: string;
  region: string;
  country: string;
  climateZone: string;
  soilType: string;
  baselineCrop: string;
  telemetry: {
    smapMoisture: string;
    powerTempAnomaly: string;
    modisNdvi: string;
    gpmRainOutlook: string;
  };
  rotations: Record<
    PriorityKey,
    {
      sequence: { season: string; crop: string; role: string }[];
      waterDelta: string;
      soilNitrogenDelta: string;
      summary: string;
    }
  >;
}

export const NASA_DATASETS: NasaDataset[] = [
  {
    id: 'power',
    name: 'NASA POWER',
    shortLabel: 'NASA POWER',
    mission: 'Prediction of Worldwide Energy Resources',
    resolution: '0.5° × 0.625° Daily',
    metric: 'Solar radiation, Tmax/Tmin & agro-meteorology',
    description:
      'Supplies multi-decade meteorological baselines and seasonal growing-degree-day forecasts to evaluate crop thermal viability.',
  },
  {
    id: 'smap',
    name: 'SMAP',
    shortLabel: 'SMAP Moisture',
    mission: 'Soil Moisture Active Passive',
    resolution: '9 km · 2–3 Day Revisit',
    metric: 'Top 5 cm & root-zone soil wetness',
    description:
      'Tracks root-zone moisture deficits across fields so farmers can shift to drought-resilient legumes or deep-rooted cover crops in time.',
  },
  {
    id: 'modis',
    name: 'MODIS',
    shortLabel: 'MODIS NDVI',
    mission: 'Terra & Aqua Vegetation Indices',
    resolution: '250 m · 8–16 Day Composite',
    metric: 'NDVI & EVI canopy vigor',
    description:
      'Quantifies biomass accumulation and seasonal greenness anomalies to verify whether past rotations improved field vitality.',
  },
  {
    id: 'landsat',
    name: 'Landsat 8/9',
    shortLabel: 'Landsat 8/9',
    mission: 'USGS / NASA Land Imaging',
    resolution: '30 m · Parcel Scale',
    metric: 'Historical cropping & surface water',
    description:
      'Delivers parcel-level historical land cover and cropping sequence records to detect monoculture fatigue and pest-cycle risk.',
  },
  {
    id: 'gpm',
    name: 'GPM IMERG',
    shortLabel: 'GPM Rainfall',
    mission: 'Global Precipitation Measurement',
    resolution: '0.1° · Near Real-Time',
    metric: 'Extreme rainfall & monsoon timing',
    description:
      'Captures shifting rainfall onset and intense storm events to guide planting windows, runoff control, and cover-crop scheduling.',
  },
  {
    id: 'ecostress',
    name: 'ECOSTRESS',
    shortLabel: 'ECOSTRESS',
    mission: 'ISS Evapotranspiration Radiometer',
    resolution: '70 m · Diurnal Thermal',
    metric: 'Evaporative Stress Index (ESI)',
    description:
      'Detects plant water stress weeks before visible wilting by measuring canopy temperature relative to local atmospheric demand.',
  },
];

export const PRIORITIES: { key: PriorityKey; label: string; badge: string }[] = [
  { key: 'water', label: 'Water Conservation', badge: 'Low Irrigation' },
  { key: 'nitrogen', label: 'Soil Nitrogen Rebuild', badge: 'Bio-Fertility' },
  { key: 'heat', label: 'Heat Resilience', badge: 'Thermal Buffer' },
  { key: 'yield', label: 'Balanced Yield', badge: 'Market Stability' },
];

export const REGIONAL_SCENARIOS: RegionalScenario[] = [
  {
    id: 'iowa',
    region: 'Iowa Corn Belt',
    country: 'United States',
    climateZone: 'Humid Continental',
    soilType: 'Mollisol Loam (High Organic Matter)',
    baselineCrop: 'Continuous Corn–Soybean',
    telemetry: {
      smapMoisture: '0.29 m³/m³ (Optimal)',
      powerTempAnomaly: '+1.3 °C Summer Peak',
      modisNdvi: '0.78 Peak Vigor',
      gpmRainOutlook: '+14% Spring Storm Intensity',
    },
    rotations: {
      water: {
        sequence: [
          { season: 'Spring–Summer', crop: 'Drought-Tolerant Grain Sorghum', role: 'Primary Cash Crop' },
          { season: 'Autumn–Winter', crop: 'Cereal Rye Cover', role: 'Moisture Retention & Runoff Armor' },
          { season: 'Year 2 Spring', crop: 'Early-Maturity Soybean', role: 'Low-ET Legume' },
        ],
        waterDelta: '-22% Irrigation Demand',
        soilNitrogenDelta: '+38 kg N/ha',
        summary:
          'Cereal rye residue buffers intense GPM spring storms while reducing evaporative soil loss ahead of early soybeans.',
      },
      nitrogen: {
        sequence: [
          { season: 'Spring–Summer', crop: 'Soybean + Crimson Clover Intercrop', role: 'Symbiotic N-Fixation' },
          { season: 'Autumn–Winter', crop: 'Hairy Vetch + Winter Wheat', role: 'Biomass & N Capture' },
          { season: 'Year 2 Spring', crop: 'Field Corn (Reduced Synthetic N)', role: 'High-Return Cereal' },
        ],
        waterDelta: '-11% Runoff Loss',
        soilNitrogenDelta: '+74 kg N/ha',
        summary:
          'Replaces monoculture fertilizer dependency with multi-species legume rotations calibrated to MODIS biomass recovery.',
      },
      heat: {
        sequence: [
          { season: 'Spring–Summer', crop: 'Heat-Tolerant Dent Corn', role: 'Early Pollination Window' },
          { season: 'Autumn–Winter', crop: 'Winter Triticale', role: 'Ground Cover & Residue Cooling' },
          { season: 'Year 2 Spring', crop: 'Sunflowers + Cowpea', role: 'Deep-Root Heat Buffer' },
        ],
        waterDelta: '-16% Canopy Heat Stress',
        soilNitrogenDelta: '+29 kg N/ha',
        summary:
          'Shifts pollination ahead of NASA POWER July heat spikes and uses dense triticale mulch to cool topsoil.',
      },
      yield: {
        sequence: [
          { season: 'Spring–Summer', crop: 'High-Oleic Soybean', role: 'Premium Oilseed' },
          { season: 'Autumn–Winter', crop: 'Winter Wheat', role: 'Dual-Market Grain' },
          { season: 'Year 2 Spring', crop: 'Strip-Till Field Corn', role: 'High-Yield Anchor' },
        ],
        waterDelta: '-14% Water Footprint',
        soilNitrogenDelta: '+45 kg N/ha',
        summary:
          'A 3-crop sequence breaks corn rootworm cycles identified in 30m Landsat history while keeping cashflow diversified.',
      },
    },
  },
  {
    id: 'central-valley',
    region: 'San Joaquin Valley',
    country: 'California, USA',
    climateZone: 'Semi-Arid Mediterranean',
    soilType: 'Alluvial Sandy Loam',
    baselineCrop: 'High-Water Row Crops',
    telemetry: {
      smapMoisture: '0.14 m³/m³ (Deficit Alert)',
      powerTempAnomaly: '+1.8 °C Growing Season',
      modisNdvi: '0.54 Moderate Stress',
      gpmRainOutlook: '-26% Seasonal Precipitation',
    },
    rotations: {
      water: {
        sequence: [
          { season: 'Winter–Spring', crop: 'Garbanzo Bean (Chickpea)', role: 'Rain-Fed Legume' },
          { season: 'Summer', crop: 'Safflower (Deep Taproot)', role: 'Zero-Irrigation Scavenger' },
          { season: 'Year 2 Winter', crop: 'Barley + Aust. Winter Pea', role: 'Soil Moisture Recharge' },
        ],
        waterDelta: '-41% Groundwater Draw',
        soilNitrogenDelta: '+42 kg N/ha',
        summary:
          'Aligns crop water demand with winter GPM rainfall and pairs SMAP deficit monitoring with deep-rooted safflower.',
      },
      nitrogen: {
        sequence: [
          { season: 'Winter–Spring', crop: 'Fava Bean Cover & Harvest', role: 'High N-Fixation' },
          { season: 'Summer', crop: 'Processing Tomato (Drip)', role: 'High-Value Cash Crop' },
          { season: 'Year 2 Winter', crop: 'Oat–Vetch Forage Mix', role: 'Organic Matter Builder' },
        ],
        waterDelta: '-19% Water via Drip + Mulch',
        soilNitrogenDelta: '+68 kg N/ha',
        summary:
          'Rebuilds depleted alluvial nitrogen before drip-irrigated tomatoes, cutting synthetic nitrate leaching.',
      },
      heat: {
        sequence: [
          { season: 'Winter–Spring', crop: 'Durum Wheat', role: 'Cool-Season Grain' },
          { season: 'Summer', crop: 'Tepary Bean / Cowpea', role: 'Extreme-Heat Legume' },
          { season: 'Year 2 Winter', crop: 'Sorghum-Sudangrass Mulch', role: 'Thermal Soil Shield' },
        ],
        waterDelta: '-29% ECOSTRESS Peak ET',
        soilNitrogenDelta: '+36 kg N/ha',
        summary:
          'Selected for ECOSTRESS thermal anomalies above 38 °C, replacing heat-sensitive crops during peak summer.',
      },
      yield: {
        sequence: [
          { season: 'Winter–Spring', crop: 'Garlic / Winter Onion', role: 'High-Margin Cool Crop' },
          { season: 'Summer', crop: 'Drip-Irrigated Bell Pepper', role: 'Market Anchor' },
          { season: 'Year 2 Winter', crop: 'Chickpea + Barley Strip', role: 'Disease Break & N-Fix' },
        ],
        waterDelta: '-24% Seasonal Water Use',
        soilNitrogenDelta: '+31 kg N/ha',
        summary:
          'Balances high-value specialty markets with winter legume breaks that keep SMAP root-zone reserves stable.',
      },
    },
  },
  {
    id: 'punjab',
    region: 'Punjab Plains',
    country: 'India',
    climateZone: 'Subtropical Semi-Arid',
    soilType: 'Indo-Gangetic Silt Loam',
    baselineCrop: 'Flooded Paddy–Wheat',
    telemetry: {
      smapMoisture: '0.19 m³/m³ (Depleting)',
      powerTempAnomaly: '+1.6 °C Pre-Monsoon',
      modisNdvi: '0.66 Variable Canopy',
      gpmRainOutlook: 'Delayed Monsoon Onset (+12 Days)',
    },
    rotations: {
      water: {
        sequence: [
          { season: 'Kharif (Monsoon)', crop: 'Maize + Mungbean Intercrop', role: 'Aerobic Paddy Alternative' },
          { season: 'Rabi (Winter)', crop: 'Zero-Till Wheat', role: 'Residue-Retaining Staple' },
          { season: 'Zaid (Summer)', crop: 'Short-Duration Pigeon Pea', role: 'Low-Water Pulse' },
        ],
        waterDelta: '-48% Aquifer Extraction',
        soilNitrogenDelta: '+52 kg N/ha',
        summary:
          'Replaces water-intensive flooded rice in groundwater-stressed blocks detected by GRACE & SMAP while retaining wheat.',
      },
      nitrogen: {
        sequence: [
          { season: 'Kharif (Monsoon)', crop: 'Direct-Seeded Rice + Sesbania', role: 'Green Manure Co-Culture' },
          { season: 'Rabi (Winter)', crop: 'Chickpea / Mustard Strip', role: 'Nitrogen & Pest Break' },
          { season: 'Zaid (Summer)', crop: 'Summer Mungbean', role: 'Rapid 60-Day N Fixer' },
        ],
        waterDelta: '-27% Irrigation Events',
        soilNitrogenDelta: '+79 kg N/ha',
        summary:
          'Eliminates residue burning and boosts organic soil nitrogen using a 60-day summer pulse window.',
      },
      heat: {
        sequence: [
          { season: 'Kharif (Monsoon)', crop: 'Pearl Millet (Bajra)', role: 'Heat & Drought Hardy' },
          { season: 'Rabi (Winter)', crop: 'Heat-Tolerant HD-3226 Wheat', role: 'Terminal Heat Guard' },
          { season: 'Zaid (Summer)', crop: 'Cluster Bean (Guar)', role: 'Arid Soil Cover' },
        ],
        waterDelta: '-39% Thermal ET Loss',
        soilNitrogenDelta: '+34 kg N/ha',
        summary:
          'Protects grain filling against NASA POWER March heatwaves using zero-till wheat mulch and hardy millets.',
      },
      yield: {
        sequence: [
          { season: 'Kharif (Monsoon)', crop: 'Direct-Seeded Basmati', role: 'Export-Grade Staple' },
          { season: 'Rabi (Winter)', crop: 'Mustard + Zero-Till Wheat', role: 'Dual Oilseed-Grain' },
          { season: 'Zaid (Summer)', crop: 'Mungbean (Pulse)', role: 'Bonus Protein Harvest' },
        ],
        waterDelta: '-31% Water vs Flooded Paddy',
        soilNitrogenDelta: '+48 kg N/ha',
        summary:
          'Delivers three harvests per year with GPM-timed direct seeding, cutting pumping energy and stabilizing farm income.',
      },
    },
  },
  {
    id: 'sahel',
    region: 'Sahel Corridor',
    country: 'West Africa',
    climateZone: 'Arid / Semi-Arid Savanna',
    soilType: 'Sandy Ferruginous Soil',
    baselineCrop: 'Rain-Fed Millet Monoculture',
    telemetry: {
      smapMoisture: '0.10 m³/m³ (Critical Dry)',
      powerTempAnomaly: '+1.9 °C Daytime Max',
      modisNdvi: '0.34 Sparse Cover',
      gpmRainOutlook: 'Erratic Convective Bursts',
    },
    rotations: {
      water: {
        sequence: [
          { season: 'Early Rains', crop: 'Drought-Hardy Pearl Millet', role: 'Zaï Pit Water Capture' },
          { season: 'Mid-Late Rains', crop: 'Cowpea Relay Intercrop', role: 'Living Ground Shade' },
          { season: 'Dry Season', crop: 'Faidherbia Agroforestry Residue', role: 'Microclimate Shield' },
        ],
        waterDelta: '+34% Soil Moisture Retention',
        soilNitrogenDelta: '+44 kg N/ha',
        summary:
          'Pairs GPM rainfall-onset alerts with cowpea relay shading to trap scarce moisture in sandy top layers.',
      },
      nitrogen: {
        sequence: [
          { season: 'Season 1', crop: 'Groundnut (Peanut)', role: 'Nitrogen-Fixing Oilseed' },
          { season: 'Season 2', crop: 'Sorghum + Cowpea Strip', role: 'Cereal-Legume Synergy' },
          { season: 'Season 3', crop: 'Pigeon Pea Alley Buffer', role: 'Deep Nutrient Pump' },
        ],
        waterDelta: '+18% Infiltration Rate',
        soilNitrogenDelta: '+66 kg N/ha',
        summary:
          'Restores depleted sandy soils without expensive synthetic inputs through targeted legume-cereal alternation.',
      },
      heat: {
        sequence: [
          { season: 'Season 1', crop: 'Short-Cycle Pearl Millet (75d)', role: 'Escapes Late Heat' },
          { season: 'Season 2', crop: 'Bambara Groundnut', role: 'Sub-Surface Pod Resilience' },
          { season: 'Season 3', crop: 'Sesame + Hibiscus Border', role: 'High-Heat Cash Crop' },
        ],
        waterDelta: '-21% Bare-Soil Evaporation',
        soilNitrogenDelta: '+38 kg N/ha',
        summary:
          'Bambara groundnut thrives under NASA POWER extreme temperature profiles while shielding soil biology.',
      },
      yield: {
        sequence: [
          { season: 'Season 1', crop: 'Improved Sorghum', role: 'Food Security Grain' },
          { season: 'Season 2', crop: 'Dual-Purpose Cowpea', role: 'Grain + Livestock Fodder' },
          { season: 'Season 3', crop: 'Sesame', role: 'High-Value Export Seed' },
        ],
        waterDelta: '+22% Rainfall Use Efficiency',
        soilNitrogenDelta: '+41 kg N/ha',
        summary:
          'Diversifies household nutrition and drought-resilient market income guided by MODIS NDVI green-up tracking.',
      },
    },
  },
];

export const IMPACT_METRICS = [
  { value: '6+', label: 'NASA Earth Datasets' },
  { value: '30m', label: 'Landsat Field Resolution' },
  { value: '3-Yr', label: 'Adaptive Rotation Horizon' },
  { value: '100%', label: 'Open-Access Science' },
];
