import { BackendPriority } from '../api/fieldshiftApi';

export type FarmerLang = 'en' | 'hi' | 'pa' | 'mr';

export interface FarmerProfile {
  name: string;
  phone: string;
  city: string;
  zoneId: string;
  areaName: string;
  farmSize: string;
  irrigationType: string;
  currentCrop: string;
  priority: BackendPriority;
  language: FarmerLang;
  savedAt: string;
}

export const LANGUAGE_OPTIONS: {
  code: FarmerLang;
  nativeName: string;
  englishName: string;
  greeting: string;
}[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', greeting: 'Welcome' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', greeting: 'नमस्ते' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', greeting: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', greeting: 'नमस्कार' },
];

export const FALLBACK_ZONE1_CITIES = [
  'Meerut',
  'Aligarh',
  'Muzaffarnagar',
  'Saharanpur',
  'Bijnor',
  'Bulandshahr',
  'Baghpat',
  'Hapur',
  'Shamli',
  'Amroha',
  'Moradabad',
];

export interface FarmerCopy {
  nav: {
    home: string;
    datasets: string;
    solutions: string;
    impact: string;
    lab: string;
    farmerLogin: string;
    getStarted: string;
  };
  hero: {
    titleLine1: string;
    titleLine2: string;
    titleLine3: string;
    subtitle: string;
    openLab: string;
    farmerCta: string;
    areasLabel: string;
    briefLabel: string;
    cardTitle: string;
    cardDesc: string;
    loggedInPrefix: string;
  };
  heroBento: {
    helpsTitle: string;
    benefits: { title: string; desc: string }[];
    advisoryTag: string;
    dashboardLabel: string;
    cycleHeading: string;
    cycleSub: string;
    cyclePrefix: string;
    stages: {
      step: string;
      shortName: string;
      shortLabel: string;
      crop: string;
      caption: string;
      image: string;
      color: string;
    }[];
    builtForTitle: string;
    adviceTitle: string;
    adviceDesc: string;
    portalTitle: string;
    zoneReadyTitlePrefix: string;
    zoneReadyTitleSuffix: string;
    portalDesc: string;
    openDashboardBtn: string;
  };
  dashboard: {
    cropHealthLayer: string;
    bareSoilLayer: string;
    wetnessLayer: string;
    demSlopeLayer: string;
    sentinelRgb: string;
    aerialView: string;
    aerialShort: string;
    hoverPrompt: string;
    rgbHoverNote: string;
    photoHoverNote: string;
    cloudMask: string;
    bareStressed: string;
    moderateCover: string;
    healthyCanopy: string;
    openSoil: string;
    vegetated: string;
    moist: string;
    moderateDry: string;
    elevationM: string;
    stressPending: string;
    stressLow: string;
    stressMedium: string;
    stressHigh: string;
    activeAreasUnit: string;
    areasCountUnit: string;
    updatedLabel: string;
    sectorSuffix: string;
    weakestTag: string;
    needsCareTag: string;
    cropFallback: string;
    cropStressIndex: string;
    bareSoilShort: string;
    wetnessShort: string;
    soilMoisture: string;
    waterNeed: string;
    temperature: string;
    soilPh: string;
    perDayUnit: string;
    severeHazardTitle: string;
    waterCanopyStatus: string;
    cornerCheckSuffix: string;
    greennessWord: string;
    moistureAtWord: string;
    syncingBtn: string;
    runCheckBtn: string;
    backendOfflineMsg: string;
    farmOverviewTitle: string;
    socLabel: string;
    slopeLabel: string;
    dropLabel: string;
    weatherTitle: string;
    minTempLabel: string;
    calmWind: string;
    rain14dPrefix: string;
    cropRotationsTitle: string;
    h2oSavedUnit: string;
    fitUnit: string;
    ndviGreenness: string;
    evaporationRate: string;
    aiInsightsTitle: string;
    ndviThumb: string;
    ndwiThumb: string;
    rgbThumb: string;
    cwsiLabel: string;
    runCheckBreakdownHint: string;
    waterWindowsTitle: string;
    et0Label: string;
    days14Unit: string;
    priorityTag: string;
    cornerCareTag: string;
    advisoryTag: string;
    todayTag: string;
    scan10mTag: string;
    planTag: string;
    monitorMoistureTask: string;
    scheduleIrrigationPrefix: string;
    nasaMoistureSuffix: string;
    inspectPrefix: string;
    cornerStressSuffix: string;
    inspectWeakestFallback: string;
    reviewPrefix: string;
    cropSwitchSuffix: string;
    compareRotationsFallback: string;
    drawerSearchTitle: string;
    drawerZonesSuffix: string;
    drawerRotationsTitle: string;
    drawerWeatherTitle: string;
    drawerSystemTitle: string;
    filterAreaLabel: string;
    filterPlaceholder: string;
    syncedTag: string;
    stressDriverTitle: string;
    confidenceSuffix: string;
    activeStatus: string;
    balance7dTitle: string;
    rainUnit: string;
    runCheckPrompt: string;
    healthyDaysSuffix: string;
    waterMetric: string;
    n2Metric: string;
    pestMetric: string;
    incomeMetric: string;
    integrityLabel: string;
    readyStatus: string;
    loggedRunsSuffix: string;
    autoSyncBtn: string;
    onLabel: string;
    offLabel: string;
    syncTop3Btn: string;
    layerOpacityLabel: string;
    tooltipSearch: string;
    tooltipExpandMap: string;
    tooltipShowPanel: string;
    tooltipSwitchArea: string;
    tooltipSystemFeeds: string;
    tooltipCenterField: string;
    tooltipToggleLayers: string;
    tooltipZoomIn: string;
    tooltipZoomOut: string;
    aerialUnavailable: string;
    sidebarHomeTitle: string;
    sidebarDashboardTitle: string;
    sidebarProfileLoginTitle: string;
    sidebarProfilePrefix: string;
    soilTrendTitle: string;
    alertsTitle: string;
    cropShiftTitle: string;
    soilConditionsTitle: string;
    weatherForecastTitle: string;
    fieldOverviewTitle: string;
    healthyLegend: string;
    attentionLegend: string;
    criticalLegend: string;
    goalLabel: string;
    currentCropLabel: string;
    recommendedCropLabel: string;
    changeVillageBtn: string;
    moistureGood: string;
    moistureLow: string;
    moistureHigh: string;
    dryLineLabel: string;
  };
  showcase: {
    headingDark: string;
    headingLight: string;
    cards: { tag: string; text: string }[];
  };
  impact: {
    headingDark: string;
    headingLight: string;
    subtitle: string;
    metrics: { value: string; label: string }[];
  };
  login: {
    backHome: string;
    badge: string;
    title: string;
    subtitle: string;
    howTitle: string;
    steps: { title: string; desc: string }[];
    previewTitle: string;
    previewReady: string;
    previewOffline: string;
    sec1Title: string;
    sec2Title: string;
    sec3Title: string;
    nameLabel: string;
    namePlaceholder: string;
    nameHint: string;
    phoneLabel: string;
    phonePlaceholder: string;
    phoneHint: string;
    cityLabel: string;
    areaLabel: string;
    areaHint: string;
    farmSizeLabel: string;
    farmSizes: string[];
    irrigationLabel: string;
    irrigations: string[];
    cropLabel: string;
    crops: string[];
    priorities: Record<BackendPriority, { title: string; desc: string }>;
    submitBtn: string;
    updateBtn: string;
    demoFillBtn: string;
    signOutBtn: string;
    validationName: string;
  };
  lab: {
    badge: string;
    titleDark: string;
    titleLight: string;
    subtitle: string;
    welcomeBanner: string;
    yourFarm: string;
    yourGoal: string;
    editDetails: string;
    signOut: string;
    refreshBtn: string;
    runningBtn: string;
    goalLabel: string;
    tabs: {
      rotations: string;
      stress: string;
      advisory: string;
      pipeline: string;
    };
  };
}

const HERO_BENTO_EN: FarmerCopy['heroBento'] = {
  helpsTitle: 'How FieldShift Helps',
  benefits: [
    {
      title: 'Save Irrigation Water',
      desc: 'Cut unnecessary pumping with root-zone moisture tracking.',
    },
    {
      title: 'Spot Weak Corners Early',
      desc: 'Check field quadrants before heat or dry spells spread.',
    },
    {
      title: 'Plan Smarter Rotations',
      desc: 'Pick water-saving and soil-building seasonal crop cycles.',
    },
  ],
  advisoryTag: 'Field Advisory',
  dashboardLabel: 'Dashboard',
  cycleHeading: 'FieldShift Cycle',
  cycleSub: 'Seasonal Crop Rotation',
  cyclePrefix: 'Cycle',
  stages: [
    {
      step: '01',
      shortName: 'Paddy',
      shortLabel: 'Paddy Rice',
      crop: 'Paddy & Moisture Check',
      caption: 'Detects dry field corners early during monsoon sowing.',
      image: '/images/crops/rice.png',
      color: '#8CB45C',
    },
    {
      step: '02',
      shortName: 'Pulses',
      shortLabel: 'Pulses Break',
      crop: 'Nitrogen Pulse Rotation',
      caption: 'Restores natural soil fertility and cuts chemical input.',
      image: '/images/crops/pulses.png',
      color: '#B5CA82',
    },
    {
      step: '03',
      shortName: 'Maize',
      shortLabel: 'Maize Shift',
      crop: 'Water-Saving Maize',
      caption: 'Low-thirst crop shift that preserves root-zone moisture.',
      image: '/images/crops/maize.png',
      color: '#D49B35',
    },
    {
      step: '04',
      shortName: 'Wheat',
      shortLabel: 'Wheat Harvest',
      crop: 'Stronger Wheat Yield',
      caption: 'Breaks pest carry-over for heavier, healthier winter grain.',
      image: '/images/crops/wheat.png',
      color: '#E5C672',
    },
  ],
  builtForTitle: 'Built for Every Farmer',
  adviceTitle: 'Simple Village Advice',
  adviceDesc: 'Plain-language weather, soil health, and next-crop guidance in your own local language.',
  portalTitle: 'Farmer Access Portal',
  zoneReadyTitlePrefix: 'Zone',
  zoneReadyTitleSuffix: 'Ready',
  portalDesc: 'Sign in with your district & crop system to open your dashboard.',
  openDashboardBtn: 'Open Dashboard',
};

const DASHBOARD_EN: FarmerCopy['dashboard'] = {
  cropHealthLayer: 'Plant Health',
  bareSoilLayer: 'Bare Soil',
  wetnessLayer: 'Field Water',
  demSlopeLayer: 'Land Slope',
  sentinelRgb: 'Satellite Photo',
  aerialView: 'Field Map',
  aerialShort: 'Map',
  hoverPrompt: 'Move mouse over field to check',
  rgbHoverNote: 'Satellite Photo View',
  photoHoverNote: 'Real Field Map View',
  cloudMask: 'Cloud cover',
  bareStressed: 'Needs Care / Dry',
  moderateCover: 'Growing',
  healthyCanopy: 'Healthy Crop',
  openSoil: 'Bare Soil',
  vegetated: 'Covered by Crop',
  moist: 'Good Moisture',
  moderateDry: 'Getting Dry',
  elevationM: 'Land Height (m)',
  stressPending: 'Checking',
  stressLow: 'Low (Healthy)',
  stressMedium: 'Medium (Watch)',
  stressHigh: 'High (Act Soon)',
  activeAreasUnit: 'farm areas',
  areasCountUnit: 'areas',
  updatedLabel: 'Updated',
  sectorSuffix: 'Corner',
  weakestTag: 'Needs Care',
  needsCareTag: 'Needs Care',
  cropFallback: 'Crop',
  cropStressIndex: 'Crop Stress',
  bareSoilShort: 'Bare soil',
  wetnessShort: 'Moisture',
  soilMoisture: 'Soil Moisture',
  waterNeed: 'Daily Water Use',
  temperature: 'Day Heat',
  soilPh: 'Soil Health (pH)',
  perDayUnit: 'mm/day',
  severeHazardTitle: 'Weather Alert Nearby',
  waterCanopyStatus: 'Field Check',
  cornerCheckSuffix: 'corner needs a look',
  greennessWord: 'Greenness',
  moistureAtWord: 'Soil moisture',
  syncingBtn: 'Checking...',
  runCheckBtn: 'Refresh Check',
  backendOfflineMsg: 'Live server is offline — start the backend on port 8000 for live farm data.',
  farmOverviewTitle: 'Your Soil',
  socLabel: 'Soil Carbon',
  slopeLabel: 'Slope',
  dropLabel: 'Drop',
  weatherTitle: '14-Day Weather',
  minTempLabel: 'Night Low',
  calmWind: 'Calm',
  rain14dPrefix: 'Expected Rain (14 days):',
  cropRotationsTitle: 'Best Next Crops',
  h2oSavedUnit: 'water saved',
  fitUnit: 'match',
  ndviGreenness: 'Crop Greenness',
  evaporationRate: 'Daily Water Loss',
  aiInsightsTitle: 'Switch Map View',
  ndviThumb: 'Plant Health',
  ndwiThumb: 'Field Water',
  rgbThumb: 'Satellite',
  cwsiLabel: 'Water Stress',
  runCheckBreakdownHint: 'Click Refresh Check for details',
  waterWindowsTitle: 'Rain & Water',
  et0Label: 'Daily Use',
  days14Unit: '14 days',
  priorityTag: 'Water',
  cornerCareTag: 'Corner',
  advisoryTag: 'Advice',
  todayTag: 'Today',
  scan10mTag: 'Map',
  planTag: 'Next Crop',
  monitorMoistureTask: 'Soil moisture is steady — check again before next watering',
  scheduleIrrigationPrefix: 'Plan watering soon',
  nasaMoistureSuffix: 'soil moisture',
  inspectPrefix: 'Walk and check the',
  cornerStressSuffix: 'corner first',
  inspectWeakestFallback: 'Check the weakest corner marked on the map',
  reviewPrefix: 'Next season consider',
  cropSwitchSuffix: '',
  compareRotationsFallback: 'Compare next-season crops for your field',
  drawerSearchTitle: 'Choose District & Village Area',
  drawerZonesSuffix: 'Farm Areas',
  drawerRotationsTitle: 'Choose Your Goal & Best Next Crops',
  drawerWeatherTitle: 'Weather & Field Corner Check',
  drawerSystemTitle: 'Live Data Sources & History',
  filterAreaLabel: 'Search Village / Crop',
  filterPlaceholder: 'Type village, city, or crop name...',
  syncedTag: 'Updated',
  stressDriverTitle: 'Main Stress Reason',
  confidenceSuffix: '% match',
  activeStatus: 'Active',
  balance7dTitle: '7-Day Rain & Water Use',
  rainUnit: 'rain',
  runCheckPrompt: 'Click "Refresh Check" to update field advice for',
  healthyDaysSuffix: '% Good Days',
  waterMetric: 'Water',
  n2Metric: 'Soil Strength',
  pestMetric: 'Pests',
  incomeMetric: 'Income',
  integrityLabel: 'System Status',
  readyStatus: 'Ready',
  loggedRunsSuffix: 'saved checks',
  autoSyncBtn: 'Auto-Update',
  onLabel: 'ON',
  offLabel: 'OFF',
  syncTop3Btn: 'Update Top 3',
  layerOpacityLabel: 'Color Overlay Strength',
  tooltipSearch: 'Change District or Village',
  tooltipExpandMap: 'Make Map Bigger',
  tooltipShowPanel: 'Show Farm Summary Panel',
  tooltipSwitchArea: 'Click to change District or Village',
  tooltipSystemFeeds: 'Live Data & History',
  tooltipCenterField: 'Center Map & Field Card',
  tooltipToggleLayers: 'Show or Hide Map Views',
  tooltipZoomIn: 'Zoom In',
  tooltipZoomOut: 'Zoom Out',
  aerialUnavailable: 'Photo map unavailable — showing field health colors.',
  sidebarHomeTitle: 'FieldShift · Home',
  sidebarDashboardTitle: 'Farm Dashboard',
  sidebarProfileLoginTitle: 'Farmer Profile · Login',
  sidebarProfilePrefix: 'Farmer Profile',
  soilTrendTitle: 'Soil Moisture Graph (Your Area)',
  alertsTitle: 'Alerts & What To Do',
  cropShiftTitle: 'Crop Shift & Your Main Goal',
  soilConditionsTitle: 'Soil Conditions',
  weatherForecastTitle: '5-Day Weather Forecast',
  fieldOverviewTitle: 'Field Overview',
  healthyLegend: 'Healthy',
  attentionLegend: 'Attention',
  criticalLegend: 'Critical',
  goalLabel: 'Your Main Goal',
  currentCropLabel: 'Current Crop',
  recommendedCropLabel: 'Recommended Shift',
  changeVillageBtn: 'Change Village',
  moistureGood: 'Good moisture level',
  moistureLow: 'Low — plan watering soon',
  moistureHigh: 'High moisture level',
  dryLineLabel: 'Dry alert line (35%)',
};

const HERO_BENTO_HI: FarmerCopy['heroBento'] = {
  helpsTitle: 'FieldShift कैसे मदद करता है',
  benefits: [
    {
      title: 'सिंचाई का पानी बचाएं',
      desc: 'जड़ों की नमी देखकर फालतू ट्यूबवेल चलाना कम करें।',
    },
    {
      title: 'कमजोर कोने पहले पहचानें',
      desc: 'गर्मी या सूखा फैलने से पहले खेत के हिस्से जांचें।',
    },
    {
      title: 'बेहतर फसल चक्र चुनें',
      desc: 'पानी बचाने और मिट्टी मजबूत करने वाली अगली फसल चुनें।',
    },
  ],
  advisoryTag: 'खेत सलाह',
  dashboardLabel: 'डैशबोर्ड',
  cycleHeading: 'FieldShift चक्र',
  cycleSub: 'मौसमी फसल चक्र',
  cyclePrefix: 'चक्र',
  stages: [
    {
      step: '01',
      shortName: 'धान',
      shortLabel: 'धान फसल',
      crop: 'धान और नमी जांच',
      caption: 'मानसून बुवाई में सूखे कोनों को पहले ही पहचानता है।',
      image: '/images/crops/rice.png',
      color: '#8CB45C',
    },
    {
      step: '02',
      shortName: 'दलहन',
      shortLabel: 'दलहन विराम',
      crop: 'नाइट्रोजन दलहन चक्र',
      caption: 'मिट्टी की ताकत बढ़ाता है और रासायनिक खाद घटाता है।',
      image: '/images/crops/pulses.png',
      color: '#B5CA82',
    },
    {
      step: '03',
      shortName: 'मक्का',
      shortLabel: 'मक्का बदलाव',
      crop: 'कम पानी वाली मक्का',
      caption: 'कम सिंचाई में जड़ों की नमी सुरक्षित रखती है।',
      image: '/images/crops/maize.png',
      color: '#D49B35',
    },
    {
      step: '04',
      shortName: 'गेहूँ',
      shortLabel: 'गेहूँ कटाई',
      crop: 'मजबूत गेहूँ उपज',
      caption: 'कीट चक्र तोड़कर भारी व स्वस्थ सर्दी की उपज देता है।',
      image: '/images/crops/wheat.png',
      color: '#E5C672',
    },
  ],
  builtForTitle: 'हर किसान के लिए',
  adviceTitle: 'गाँव के लिए आसान सलाह',
  adviceDesc: 'आपकी अपनी भाषा में मौसम, मिट्टी की सेहत और अगली फसल की सीधी जानकारी।',
  portalTitle: 'किसान पोर्टल',
  zoneReadyTitlePrefix: 'ज़ोन',
  zoneReadyTitleSuffix: 'तैयार',
  portalDesc: 'अपना डैशबोर्ड खोलने के लिए जिला और फसल चुनकर लॉगिन करें।',
  openDashboardBtn: 'डैशबोर्ड खोलें',
};

const DASHBOARD_HI: FarmerCopy['dashboard'] = {
  cropHealthLayer: 'फसल हरियाली',
  bareSoilLayer: 'खाली मिट्टी',
  wetnessLayer: 'खेत नमी',
  demSlopeLayer: 'जमीन ढलान',
  sentinelRgb: 'सैटेलाइट फोटो',
  aerialView: 'खेत नक्शा',
  aerialShort: 'नक्शा',
  hoverPrompt: 'जांचने के लिए खेत पर माउस ले जाएं',
  rgbHoverNote: 'सैटेलाइट फोटो दृश्य',
  photoHoverNote: 'खेत का वास्तविक नक्शा',
  cloudMask: 'बादल परत',
  bareStressed: 'कमज़ोर / सूखा हिस्सा',
  moderateCover: 'बढ़ती फसल',
  healthyCanopy: 'स्वस्थ फसल',
  openSoil: 'खाली मिट्टी',
  vegetated: 'फसल से ढकी जमीन',
  moist: 'अच्छी नमी',
  moderateDry: 'सूख रही मिट्टी',
  elevationM: 'जमीन की ऊंचाई (मीटर)',
  stressPending: 'जांच जारी',
  stressLow: 'कम (स्वस्थ)',
  stressMedium: 'मध्यम (ध्यान दें)',
  stressHigh: 'अधिक (तुरंत देखें)',
  activeAreasUnit: 'कृषि क्षेत्र',
  areasCountUnit: 'क्षेत्र',
  updatedLabel: 'अपडेट',
  sectorSuffix: 'कोना',
  weakestTag: 'ध्यान दें',
  needsCareTag: 'ध्यान जरूरी',
  cropFallback: 'फसल',
  cropStressIndex: 'फसल दबाव',
  bareSoilShort: 'खाली मिट्टी',
  wetnessShort: 'नमी',
  soilMoisture: 'मिट्टी की नमी',
  waterNeed: 'रोज़ पानी खपत',
  temperature: 'दिन की गर्मी',
  soilPh: 'मिट्टी जांच (pH)',
  perDayUnit: 'मिमी/दिन',
  severeHazardTitle: 'पास में मौसम चेतावनी',
  waterCanopyStatus: 'खेत की स्थिति',
  cornerCheckSuffix: 'कोने की जांच जरूरी',
  greennessWord: 'हरियाली',
  moistureAtWord: 'मिट्टी नमी',
  syncingBtn: 'जांच चालू...',
  runCheckBtn: 'ताज़ा जांच',
  backendOfflineMsg: 'लाइव सर्वर बंद है — ताज़ा डेटा के लिए पोर्ट 8000 चालू करें।',
  farmOverviewTitle: 'आपकी मिट्टी',
  socLabel: 'मिट्टी ताकत',
  slopeLabel: 'ढलान',
  dropLabel: 'उतार',
  weatherTitle: '14 दिन मौसम',
  minTempLabel: 'रात न्यूनतम',
  calmWind: 'शांत',
  rain14dPrefix: '14 दिन में बारिश:',
  cropRotationsTitle: 'अगली बेहतर फसल',
  h2oSavedUnit: 'पानी बचत',
  fitUnit: 'उपयुक्त',
  ndviGreenness: 'फसल हरियाली',
  evaporationRate: 'रोज़ पानी नुकसान',
  aiInsightsTitle: 'नक्शा दृश्य बदलें',
  ndviThumb: 'फसल हरियाली',
  ndwiThumb: 'खेत नमी',
  rgbThumb: 'सैटेलाइट',
  cwsiLabel: 'पानी दबाव',
  runCheckBreakdownHint: 'पूरी जानकारी के लिए ताज़ा जांच दबाएं',
  waterWindowsTitle: 'बारिश व पानी',
  et0Label: 'रोज़ खपत',
  days14Unit: '14 दिन',
  priorityTag: 'पानी',
  cornerCareTag: 'कोना',
  advisoryTag: 'सलाह',
  todayTag: 'आज',
  scan10mTag: 'नक्शा',
  planTag: 'अगली फसल',
  monitorMoistureTask: 'मिट्टी की नमी ठीक है — अगली सिंचाई से पहले फिर जांचें',
  scheduleIrrigationPrefix: 'जल्द सिंचाई की तैयारी करें',
  nasaMoistureSuffix: 'मिट्टी की नमी',
  inspectPrefix: 'खेत में जाकर जांचें:',
  cornerStressSuffix: 'कोना सबसे पहले',
  inspectWeakestFallback: 'नक्शे पर दिख रहा कमजोर कोना जाकर देखें',
  reviewPrefix: 'अगले मौसम के लिए देखें:',
  cropSwitchSuffix: '',
  compareRotationsFallback: 'अपने खेत के लिए अगली फसल की तुलना करें',
  drawerSearchTitle: 'जिला और गाँव क्षेत्र चुनें',
  drawerZonesSuffix: 'कृषि क्षेत्र',
  drawerRotationsTitle: 'लक्ष्य चुनें और अगली फसल देखें',
  drawerWeatherTitle: 'मौसम और खेत के कोनों की जांच',
  drawerSystemTitle: 'लाइव डेटा स्रोत और पिछली जांच',
  filterAreaLabel: 'गाँव / फसल खोजें',
  filterPlaceholder: 'गाँव, शहर या फसल का नाम लिखें...',
  syncedTag: 'अपडेटेड',
  stressDriverTitle: 'दबाव का मुख्य कारण',
  confidenceSuffix: '% मेल',
  activeStatus: 'सक्रिय',
  balance7dTitle: '7 दिन बारिश व पानी खपत',
  rainUnit: 'बारिश',
  runCheckPrompt: 'ताज़ा सलाह देखने के लिए "ताज़ा जांच" दबाएं:',
  healthyDaysSuffix: '% अच्छे दिन',
  waterMetric: 'पानी',
  n2Metric: 'मिट्टी ताकत',
  pestMetric: 'कीट सुरक्षा',
  incomeMetric: 'कमाई',
  integrityLabel: 'सिस्टम स्थिति',
  readyStatus: 'तैयार',
  loggedRunsSuffix: 'दर्ज जांच',
  autoSyncBtn: 'ऑटो-अपडेट',
  onLabel: 'चालू',
  offLabel: 'बंद',
  syncTop3Btn: 'शीर्ष 3 अपडेट करें',
  layerOpacityLabel: 'रंग परत गहराई',
  tooltipSearch: 'जिला या गाँव बदलें',
  tooltipExpandMap: 'नक्शा बड़ा करें',
  tooltipShowPanel: 'सलाह पैनल दिखाएं',
  tooltipSwitchArea: 'जिला या गाँव बदलने के लिए क्लिक करें',
  tooltipSystemFeeds: 'लाइव डेटा व इतिहास',
  tooltipCenterField: 'नक्शा बीच में लाएं',
  tooltipToggleLayers: 'नक्शे के दृश्य दिखाएं/छुपाएं',
  tooltipZoomIn: 'ज़ूम इन',
  tooltipZoomOut: 'ज़ूम आउट',
  aerialUnavailable: 'फोटो नक्शा उपलब्ध नहीं — फसल हरियाली रंग सक्रिय हैं।',
  sidebarHomeTitle: 'FieldShift · होम',
  sidebarDashboardTitle: 'खेत डैशबोर्ड',
  sidebarProfileLoginTitle: 'किसान प्रोफ़ाइल · लॉगिन',
  sidebarProfilePrefix: 'किसान प्रोफ़ाइल',
  soilTrendTitle: 'मिट्टी की नमी का ग्राफ (आपका क्षेत्र)',
  alertsTitle: 'चेतावनी और जरूरी कदम',
  cropShiftTitle: 'फसल बदलाव और आपका मुख्य लक्ष्य',
  soilConditionsTitle: 'मिट्टी की स्थिति',
  weatherForecastTitle: '5 दिन का मौसम',
  fieldOverviewTitle: 'खेत का नक्शा और कोने',
  healthyLegend: 'स्वस्थ',
  attentionLegend: 'ध्यान दें',
  criticalLegend: 'समस्या / सूखा',
  goalLabel: 'आपका मुख्य लक्ष्य',
  currentCropLabel: 'वर्तमान फसल',
  recommendedCropLabel: 'सुझाया गया बदलाव',
  changeVillageBtn: 'गाँव बदलें',
  moistureGood: 'नमी सही स्तर पर है',
  moistureLow: 'कम नमी — जल्द सिंचाई करें',
  moistureHigh: 'नमी अधिक है',
  dryLineLabel: 'सूखा चेतावनी स्तर (35%)',
};

export const FARMER_COPY: Record<FarmerLang, FarmerCopy> = {
  en: {
    nav: {
      home: 'Home',
      datasets: 'Satellites',
      solutions: 'How It Helps',
      impact: 'In Numbers',
      lab: 'Dashboard',
      farmerLogin: 'Farmer Login',
      getStarted: 'Dashboard',
    },
    hero: {
      titleLine1: 'Better Crops,',
      titleLine2: 'Less Water,',
      titleLine3: 'Stronger Soil',
      subtitle:
        'Free NASA satellite and weather guidance made simple for your village. Know when to irrigate, spot weak corners early, and pick the best next crop.',
      openLab: 'See My Farm Report',
      farmerCta: 'Edit Farm / Language',
      areasLabel: 'Farm Areas Covered',
      briefLabel: 'How It Works · 2 min',
      cardTitle: 'Simple Field Advice',
      cardDesc:
        'Check deep soil wetness, 14-day rain forecasts, and easy crop-change ideas tailored to your land.',
      loggedInPrefix: 'Showing report for',
    },
    heroBento: HERO_BENTO_EN,
    dashboard: DASHBOARD_EN,
    showcase: {
      headingDark: 'How Space Satellites Help Your Farm',
      headingLight: 'Every Single Season',
      cards: [
        {
          tag: 'Past Crop History',
          text: 'See what crops grew in your area over past years so you can break pest cycles and keep soil fertile.',
        },
        {
          tag: 'Deep Soil Water Check',
          text: 'Know if soil around the roots is wet or dry before turning on the tubewell, saving water and electricity.',
        },
        {
          tag: 'Crop Greenness & Heat',
          text: 'Spot weak or thirsty patches in your field from space photos before leaves turn yellow or wilt.',
        },
        {
          tag: '14-Day Weather & Rain',
          text: 'Check upcoming local rain, heat waves, and wind so you can plan sowing, watering, and spraying safely.',
        },
      ],
    },
    impact: {
      headingDark: 'Built for Farmers',
      headingLight: 'Across 11 Districts',
      subtitle:
        'We turn complex NASA space data into clear, simple advice so you can save irrigation water, protect soil strength, and keep harvests steady.',
      metrics: [
        { value: '245', label: 'Villages & Farm Areas' },
        { value: '93%', label: 'Crop Stress Check Accuracy' },
        { value: '14 Days', label: 'Local Rain & Heat Forecast' },
        { value: 'Free', label: 'Open Satellite Guidance' },
      ],
    },
    login: {
      backHome: 'Back to Main Site',
      badge: 'Simple 2-Minute Setup · Free NASA Farm Guidance',
      title: 'Namaste! Welcome to FieldShift',
      subtitle:
        'Tell us your name, your village area, and your language. On the next page, you will see your farm report, field map, and easy next-crop advice.',
      howTitle: 'How This Website Works (3 Easy Steps)',
      steps: [
        {
          title: '1. Pick Your Language',
          desc: 'Choose English, Hindi, Punjabi, or Marathi. Everything becomes easy to read in your own words.',
        },
        {
          title: '2. Select Your District & Village Area',
          desc: 'Pick your city and nearest farm area so our weather and satellite photos match your exact land.',
        },
        {
          title: '3. View Your Simple Farm Report',
          desc: 'Tap the green button below to open the main website with your field map, rain forecast, and crop advice.',
        },
      ],
      previewTitle: 'Your Selected Farm',
      previewReady: 'Satellite map & weather data ready for this area!',
      previewOffline: 'Your farm profile will be saved on this device.',
      sec1Title: 'Step 1 · Choose Your Language',
      sec2Title: 'Step 2 · Your Name & Farm Location',
      sec3Title: 'Step 3 · What Matters Most This Season?',
      nameLabel: 'Your Name',
      namePlaceholder: 'e.g. Ramesh Kumar',
      nameHint: 'Shown as a friendly greeting on your farm report.',
      phoneLabel: 'Mobile Number (Optional)',
      phonePlaceholder: '10-digit number (no OTP needed)',
      phoneHint: 'Saved only on this device so you do not have to re-enter details.',
      cityLabel: 'District / City',
      areaLabel: 'Village / Farm Area',
      areaHint: 'Choose the nearest agricultural area to your field.',
      farmSizeLabel: 'Approximate Farm Size',
      farmSizes: ['Under 2 Acres', '2 – 5 Acres', '5 – 10 Acres', '10+ Acres'],
      irrigationLabel: 'Main Water Source',
      irrigations: ['Tubewell / Borewell', 'Canal Water', 'Rain-Fed', 'Drip / Sprinkler'],
      cropLabel: 'Current Crop System',
      crops: ['Sugarcane / Wheat', 'Paddy / Wheat', 'Potato / Mustard', 'Pulses / Maize'],
      priorities: {
        save_water: {
          title: 'Save Irrigation Water',
          desc: 'Use less tubewell pumping & handle dry weather better.',
        },
        soil_n2: {
          title: 'Make Soil Stronger',
          desc: 'Add natural nitrogen with pulses & cut urea fertilizer cost.',
        },
        pest_break: {
          title: 'Stop Pests & Weeds',
          desc: 'Switch to a 3-crop rotation to break insect & weed cycles.',
        },
        cash_income: {
          title: 'Earn Better Income',
          desc: 'Pick high-value seasonal crops suited to local weather.',
        },
      },
      submitBtn: 'Login & Open Dashboard',
      updateBtn: 'Save Changes & Open Dashboard',
      demoFillBtn: 'Fill Sample Farmer',
      signOutBtn: 'Sign Out',
      validationName: 'Please enter your name (or tap "Fill Sample Farmer" to try quickly).',
    },
    lab: {
      badge: 'Live Farm & Satellite Data',
      titleDark: 'My Farm',
      titleLight: 'Report & Crop Advice',
      subtitle:
        'Look at your field conditions at a glance: soil wetness, local rain & heat forecast, satellite field map, and easier crop switches.',
      welcomeBanner: 'Your Personalized Farm Report',
      yourFarm: 'Land & Water',
      yourGoal: 'Main Goal',
      editDetails: 'Edit Farm Details',
      signOut: 'Switch Farmer / Logout',
      refreshBtn: 'Refresh Live Data',
      runningBtn: 'Updating Field...',
      goalLabel: 'What Do You Want to Focus On?',
      tabs: {
        rotations: 'Next Crop Ideas',
        stress: 'Field & Soil Health',
        advisory: '7-Day Action Steps',
        pipeline: 'System & Past Checks',
      },
    },
  },
  hi: {
    nav: {
      home: 'होम',
      datasets: 'सैटेलाइट',
      solutions: 'खेत की मदद',
      impact: 'आंकड़े',
      lab: 'मेरी खेत रिपोर्ट',
      farmerLogin: 'किसान लॉगिन',
      getStarted: 'मेरी रिपोर्ट',
    },
    hero: {
      titleLine1: 'कम पानी में',
      titleLine2: 'बेहतर फसल और',
      titleLine3: 'मजबूत मिट्टी',
      subtitle:
        'आपके गाँव के लिए मुफ्त NASA सैटेलाइट और मौसम की आसान सलाह। जानें कब सिंचाई करनी है, खेत का कौन सा हिस्सा कमजोर है, और अगली कौन सी फसल ज्यादा फायदा देगी।',
      openLab: 'मेरी खेत रिपोर्ट देखें',
      farmerCta: 'खेत / भाषा बदलें',
      areasLabel: 'खेती क्षेत्र जुड़े हैं',
      briefLabel: 'यह कैसे काम करता है',
      cardTitle: 'आसान खेती सलाह',
      cardDesc:
        'जमीन की नमी, 14 दिन का बारिश-गर्मी का अनुमान और अगली फसल बदलने की साफ सलाह एक जगह देखें।',
      loggedInPrefix: 'खेत की रिपोर्ट:',
    },
    heroBento: HERO_BENTO_HI,
    dashboard: DASHBOARD_HI,
    showcase: {
      headingDark: 'सैटेलाइट आपकी खेती की मदद कैसे करते हैं',
      headingLight: 'हर मौसम में आसान जानकारी',
      cards: [
        {
          tag: 'पिछली फसलों का रिकॉर्ड',
          text: 'देखें आपके क्षेत्र में पिछले वर्षों में कौन सी फसलें लगीं, ताकि कीट-रोग रुकें और मिट्टी की ताकत बनी रहे।',
        },
        {
          tag: 'जड़ों के पास पानी की जांच',
          text: 'ट्यूबवेल चलाने से पहले जानें कि जड़ों के पास मिट्टी गीली है या सूखी — इससे पानी और बिजली दोनों बचते हैं।',
        },
        {
          tag: 'फसल की हरियाली और गर्मी',
          text: 'पत्ते पीले पड़ने से पहले ही ऊपर के सैटेलाइट फोटो से खेत के कमजोर या सूखे कोनों को पहचानें।',
        },
        {
          tag: '14 दिन का मौसम और बारिश',
          text: 'आने वाले दिनों की बारिश, लू और हवा का अनुमान देखकर बुवाई, सिंचाई और छिड़काव का सही समय तय करें।',
        },
      ],
    },
    impact: {
      headingDark: 'किसानों के लिए बनाया गया',
      headingLight: '11 जिलों में सेवा',
      subtitle:
        'हम कठिन वैज्ञानिक जानकारी को आसान भाषा में बदलते हैं ताकि हर किसान पानी बचा सके, मिट्टी सुधार सके और अच्छी पैदावार ले सके।',
      metrics: [
        { value: '245', label: 'गाँव और खेती क्षेत्र' },
        { value: '93%', label: 'फसल जांच की सटीकता' },
        { value: '14 दिन', label: 'बारिश और गर्मी का अनुमान' },
        { value: 'मुफ्त', label: 'सैटेलाइट खेती सलाह' },
      ],
    },
    login: {
      backHome: 'मुख्य पेज पर वापस जाएं',
      badge: 'आसान 2-मिनट सेटअप · मुफ्त NASA खेती सलाह',
      title: 'नमस्ते! FieldShift में आपका स्वागत है',
      subtitle:
        'अपना नाम, गाँव का क्षेत्र और भाषा चुनें। लॉगिन करते ही मुख्य वेबसाइट खुलेगी जहाँ आपके खेत का नक्शा, मौसम और फसल की आसान सलाह दिखेगी।',
      howTitle: 'इस्तेमाल करना बहुत आसान है (3 कदम)',
      steps: [
        {
          title: '1. अपनी भाषा चुनें',
          desc: 'हिन्दी, English, ਪੰਜਾਬੀ या मराठी चुनें। पूरी वेबसाइट आपकी अपनी आसान भाषा में दिखेगी।',
        },
        {
          title: '2. अपना जिला और क्षेत्र चुनें',
          desc: 'अपने शहर और नजदीकी खेती क्षेत्र का नाम चुनें ताकि मौसम और सैटेलाइट डेटा बिल्कुल सही मिले।',
        },
        {
          title: '3. मुख्य वेबसाइट और रिपोर्ट देखें',
          desc: 'नीचे हरा बटन दबाएं — पहले मुख्य जानकारी और फिर आपके खेत की पूरी रिपोर्ट खुल जाएगी।',
        },
      ],
      previewTitle: 'आपका चुना हुआ खेत',
      previewReady: 'इस क्षेत्र का सैटेलाइट नक्शा और मौसम डेटा तैयार है!',
      previewOffline: 'आपकी जानकारी इस मोबाइल/कंप्यूटर में सुरक्षित रहेगी।',
      sec1Title: 'कदम 1 · अपनी भाषा चुनें',
      sec2Title: 'कदम 2 · आपका नाम और खेत की जगह',
      sec3Title: 'कदम 3 · इस मौसम में आपकी मुख्य जरूरत क्या है?',
      nameLabel: 'आपका नाम',
      namePlaceholder: 'जैसे: रमेश कुमार',
      nameHint: 'ताकि हम रिपोर्ट पर आपका नाम दिखा सकें।',
      phoneLabel: 'मोबाइल नंबर (वैकल्पिक)',
      phonePlaceholder: '10 अंकों का नंबर (OTP की जरूरत नहीं)',
      phoneHint: 'केवल आपकी जानकारी याद रखने के लिए — किसी पासवर्ड की जरूरत नहीं।',
      cityLabel: 'जिला / शहर',
      areaLabel: 'गाँव / खेती क्षेत्र',
      areaHint: 'अपने खेत के सबसे नजदीकी क्षेत्र को चुनें।',
      farmSizeLabel: 'खेत का क्षेत्रफल (लगभग)',
      farmSizes: ['2 एकड़ से कम', '2 – 5 एकड़', '5 – 10 एकड़', '10+ एकड़'],
      irrigationLabel: 'सिंचाई का मुख्य साधन',
      irrigations: ['ट्यूबवेल / बोरवेल', 'नहर का पानी', 'बारिश पर निर्भर', 'ड्रिप / स्प्रिंकलर'],
      cropLabel: 'अभी बोई जाने वाली मुख्य फसलें',
      crops: ['Sugarcane / Wheat', 'Paddy / Wheat', 'Potato / Mustard', 'Pulses / Maize'],
      priorities: {
        save_water: {
          title: 'सिंचाई का पानी बचाएं',
          desc: 'ट्यूबवेल का खर्च घटाएं और कम पानी वाली फसल चुनें।',
        },
        soil_n2: {
          title: 'मिट्टी की ताकत बढ़ाएं',
          desc: 'दाल वाली फसलों से प्राकृतिक नाइट्रोजन बढ़ाएं, खाद बचाएं।',
        },
        pest_break: {
          title: 'कीट और खरपतवार रोकें',
          desc: '3-फसल चक्र अपनाकर रोग और कीट का चक्र तोड़ें।',
        },
        cash_income: {
          title: 'बेहतर कमाई करें',
          desc: 'स्थानीय मौसम के अनुसार ज्यादा मुनाफे वाली फसल चुनें।',
        },
      },
      submitBtn: 'लॉगिन करें और डैशबोर्ड खोलें',
      updateBtn: 'जानकारी सेव करें और डैशबोर्ड देखें',
      demoFillBtn: 'उदाहरण भरें',
      signOutBtn: 'लॉग आउट करें',
      validationName: 'कृपया अपना नाम लिखें (या "उदाहरण भरें" बटन दबाएं)।',
    },
    lab: {
      badge: 'लाइव खेत और सैटेलाइट डेटा',
      titleDark: 'मेरी खेत',
      titleLight: 'रिपोर्ट और फसल सलाह',
      subtitle:
        'एक नज़र में अपने खेत का हाल देखें: मिट्टी की नमी, 14 दिन की बारिश-गर्मी, खेत का नक्शा और अगली फसल के बेहतर विकल्प।',
      welcomeBanner: 'आपके खेत की व्यक्तिगत रिपोर्ट',
      yourFarm: 'खेत और सिंचाई',
      yourGoal: 'मुख्य लक्ष्य',
      editDetails: 'जानकारी बदलें',
      signOut: 'लॉग आउट / किसान बदलें',
      refreshBtn: 'ताज़ा डेटा लाएं',
      runningBtn: 'जांच चल रही है...',
      goalLabel: 'आप किस चीज़ पर ध्यान देना चाहते हैं?',
      tabs: {
        rotations: 'अगली फसल के सुझाव',
        stress: 'खेत और मिट्टी की जांच',
        advisory: '7 दिन के आसान काम',
        pipeline: 'सिस्टम और पुरानी जांच',
      },
    },
  },
  pa: {
    nav: {
      home: 'ਹੋਮ',
      datasets: 'ਸੈਟੇਲਾਈਟ',
      solutions: 'ਖੇਤ ਦੀ ਮਦਦ',
      impact: 'ਅੰਕੜੇ',
      lab: 'ਮੇਰੀ ਖੇਤ ਰਿਪੋਰਟ',
      farmerLogin: 'ਕਿਸਾਨ ਲੌਗਇਨ',
      getStarted: 'ਮੇਰੀ ਰਿਪੋਰਟ',
    },
    hero: {
      titleLine1: 'ਘੱਟ ਪਾਣੀ ਵਿੱਚ',
      titleLine2: 'ਵਧੀਆ ਫਸਲ ਅਤੇ',
      titleLine3: 'ਮਜ਼ਬੂਤ ਮਿੱਟੀ',
      subtitle:
        'ਤੁਹਾਡੇ ਪਿੰਡ ਲਈ ਮੁਫ਼ਤ NASA ਸੈਟੇਲਾਈਟ ਅਤੇ ਮੌਸਮ ਦੀ ਸੌਖੀ ਸਲਾਹ। ਜਾਣੋ ਸਿੰਚਾਈ ਕਦੋਂ ਕਰਨੀ ਹੈ, ਖੇਤ ਦਾ ਕਿਹੜਾ ਹਿੱਸਾ ਕਮਜ਼ੋਰ ਹੈ, ਅਤੇ ਅਗਲੀ ਕਿਹੜੀ ਫਸਲ ਲਾਭਦਾਇਕ ਹੈ।',
      openLab: 'ਮੇਰੀ ਖੇਤ ਰਿਪੋਰਟ ਦੇਖੋ',
      farmerCta: 'ਖੇਤ / ਭਾਸ਼ਾ ਬਦਲੋ',
      areasLabel: 'ਖੇਤੀ ਇਲਾਕੇ ਜੁੜੇ ਹਨ',
      briefLabel: 'ਇਹ ਕਿਵੇਂ ਕੰਮ ਕਰਦਾ ਹੈ',
      cardTitle: 'ਸੌਖੀ ਖੇਤੀ ਸਲਾਹ',
      cardDesc:
        'ਮਿੱਟੀ ਦੀ ਨਮੀ, 14 ਦਿਨਾਂ ਦੀ ਬਾਰਿਸ਼-ਗਰਮੀ ਦਾ ਅਨੁਮਾਨ ਅਤੇ ਅਗਲੀ ਫਸਲ ਬਦਲਣ ਦੀ ਸਾਫ਼ ਸਲਾਹ ਇੱਕ ਥਾਂ ਦੇਖੋ।',
      loggedInPrefix: 'ਖੇਤ ਦੀ ਰਿਪੋਰਟ:',
    },
    heroBento: HERO_BENTO_EN,
    dashboard: DASHBOARD_EN,
    showcase: {
      headingDark: 'ਸੈਟੇਲਾਈਟ ਤੁਹਾਡੀ ਖੇਤੀ ਦੀ ਮਦਦ ਕਿਵੇਂ ਕਰਦੇ ਹਨ',
      headingLight: 'ਹਰ ਸੀਜ਼ਨ ਵਿੱਚ ਸੌਖੀ ਜਾਣਕਾਰੀ',
      cards: [
        {
          tag: 'ਪਿਛਲੀਆਂ ਫਸਲਾਂ ਦਾ ਰਿਕਾਰਡ',
          text: 'ਦੇਖੋ ਤੁਹਾਡੇ ਇਲਾਕੇ ਵਿੱਚ ਪਿਛਲੇ ਸਾਲਾਂ ਵਿੱਚ ਕਿਹੜੀਆਂ ਫਸਲਾਂ ਲੱਗੀਆਂ, ਤਾਂ ਜੋ ਕੀੜੇ ਰੁਕਣ ਅਤੇ ਮਿੱਟੀ ਉਪਜਾਊ ਰਹੇ।',
        },
        {
          tag: 'ਜੜ੍ਹਾਂ ਕੋਲ ਪਾਣੀ ਦੀ ਜਾਂਚ',
          text: 'ਟਿਊਬਵੈੱਲ ਚਲਾਉਣ ਤੋਂ ਪਹਿਲਾਂ ਜਾਣੋ ਕਿ ਮਿੱਟੀ ਗਿੱਲੀ ਹੈ ਜਾਂ ਸੁੱਕੀ — ਪਾਣੀ ਅਤੇ ਬਿਜਲੀ ਦੋਵੇਂ ਬਚਾਓ।',
        },
        {
          tag: 'ਫਸਲ ਦੀ ਹਰਿਆਲੀ ਅਤੇ ਗਰਮੀ',
          text: 'ਪੱਤੇ ਪੀਲੇ ਪੈਣ ਤੋਂ ਪਹਿਲਾਂ ਹੀ ਸੈਟੇਲਾਈਟ ਫੋਟੋਆਂ ਰਾਹੀਂ ਖੇਤ ਦੇ ਕਮਜ਼ੋਰ ਕੋਨਿਆਂ ਨੂੰ ਪਛਾਣੋ।',
        },
        {
          tag: '14 ਦਿਨਾਂ ਦਾ ਮੌਸਮ ਅਤੇ ਮੀਂਹ',
          text: 'ਆਉਣ ਵਾਲੇ ਦਿਨਾਂ ਦੀ ਬਾਰਿਸ਼, ਗਰਮੀ ਅਤੇ ਹਵਾ ਦੇਖ ਕੇ ਬਿਜਾਈ, ਸਿੰਚਾਈ ਅਤੇ ਸਪਰੇਅ ਦੀ ਸਹੀ ਯੋਜਨਾ ਬਣਾਓ।',
        },
      ],
    },
    impact: {
      headingDark: 'ਕਿਸਾਨਾਂ ਲਈ ਬਣਾਇਆ ਗਿਆ',
      headingLight: '11 ਜ਼ਿਲ੍ਹਿਆਂ ਵਿੱਚ ਸੇਵਾ',
      subtitle:
        'ਅਸੀਂ ਮੁਸ਼ਕਲ ਵਿਗਿਆਨਕ ਡਾਟਾ ਨੂੰ ਸੌਖੇ ਸ਼ਬਦਾਂ ਵਿੱਚ ਬਦਲਦੇ ਹਾਂ ਤਾਂ ਜੋ ਹਰ ਕਿਸਾਨ ਪਾਣੀ ਬਚਾ ਸਕੇ ਅਤੇ ਚੰਗਾ ਝਾੜ ਲੈ ਸਕੇ।',
      metrics: [
        { value: '245', label: 'ਪਿੰਡ ਅਤੇ ਖੇਤੀ ਇਲਾਕੇ' },
        { value: '93%', label: 'ਫਸਲ ਜਾਂਚ ਦੀ ਸ਼ੁੱਧਤਾ' },
        { value: '14 ਦਿਨ', label: 'ਮੀਂਹ ਤੇ ਗਰਮੀ ਦਾ ਅਨੁਮਾਨ' },
        { value: 'ਮੁਫ਼ਤ', label: 'ਸੈਟੇਲਾਈਟ ਖੇਤੀ ਸਲਾਹ' },
      ],
    },
    login: {
      backHome: 'ਡੈਸ਼ਬੋਰਡ ਤੇ ਜਾਓ',
      badge: 'ਆਸਾਨ 2-ਮਿੰਟ ਸੈੱਟਅੱਪ · ਮੁਫ਼ਤ NASA ਸਲਾਹ',
      title: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! FieldShift ਵਿੱਚ ਸੁਆਗਤ ਹੈ',
      subtitle:
        'ਆਪਣਾ ਨਾਮ, ਪਿੰਡ ਦਾ ਇਲਾਕਾ ਅਤੇ ਭਾਸ਼ਾ ਚੁਣੋ। ਲੌਗਇਨ ਕਰਨ ਤੋਂ ਬਾਅਦ ਮੁੱਖ ਵੈੱਬਸਾਈਟ ਤੇ ਤੁਹਾਡੇ ਖੇਤ ਦੀ ਰਿਪੋਰਟ ਖੁੱਲ੍ਹੇਗੀ।',
      howTitle: 'ਵਰਤਣ ਦਾ ਆਸਾਨ ਤਰੀਕਾ (3 ਕਦਮ)',
      steps: [
        {
          title: '1. ਆਪਣੀ ਭਾਸ਼ਾ ਚੁਣੋ',
          desc: 'ਪੰਜਾਬੀ, हिन्दी, English ਜਾਂ मराठी ਚੁਣੋ। ਸਾਰੀ ਵੈੱਬਸਾਈਟ ਤੁਹਾਡੀ ਆਪਣੀ ਸੌਖੀ ਭਾਸ਼ਾ ਵਿੱਚ ਆ ਜਾਵੇਗੀ।',
        },
        {
          title: '2. ਆਪਣਾ ਜ਼ਿਲ੍ਹਾ ਤੇ ਇਲਾਕਾ ਚੁਣੋ',
          desc: 'ਆਪਣੇ ਸ਼ਹਿਰ ਅਤੇ ਨੇੜਲੇ ਖੇਤੀ ਇਲਾਕੇ ਨੂੰ ਚੁਣੋ ਤਾਂ ਜੋ ਸੈਟੇਲਾਈਟ ਅਤੇ ਮੌਸਮ ਸਹੀ ਮਿਲੇ।',
        },
        {
          title: '3. ਮੁੱਖ ਵੈੱਬਸਾਈਟ ਤੇ ਰਿਪੋਰਟ ਦੇਖੋ',
          desc: 'ਹੇਠਾਂ ਹਰਾ ਬਟਨ ਦਬਾਓ — ਤੁਹਾਡੇ ਖੇਤ ਦਾ ਨਕਸ਼ਾ, 14 ਦਿਨਾਂ ਦੀ ਬਾਰਿਸ਼ ਅਤੇ ਵਧੀਆ ਫਸਲ ਚੱਕਰ ਖੁੱਲ੍ਹ ਜਾਵੇਗਾ।',
        },
      ],
      previewTitle: 'ਤੁਹਾਡਾ ਚੁਣਿਆ ਖੇਤ',
      previewReady: 'ਇਸ ਇਲਾਕੇ ਦਾ ਸੈਟੇਲਾਈਟ ਡਾਟਾ ਅਤੇ ਮੌਸਮ ਤਿਆਰ ਹੈ!',
      previewOffline: 'ਤੁਹਾਡੀ ਜਾਣਕਾਰੀ ਇਸ ਡਿਵਾਈਸ ਤੇ ਸੁਰੱਖਿਅਤ ਰਹੇਗੀ।',
      sec1Title: 'ਕਦਮ 1 · ਆਪਣੀ ਭਾਸ਼ਾ ਚੁਣੋ',
      sec2Title: 'ਕਦਮ 2 · ਤੁਹਾਡਾ ਨਾਮ ਅਤੇ ਖੇਤ ਦੀ ਥਾਂ',
      sec3Title: 'ਕਦਮ 3 · ਇਸ ਸੀਜ਼ਨ ਵਿੱਚ ਤੁਹਾਡੀ ਮੁੱਖ ਲੋੜ ਕੀ ਹੈ?',
      nameLabel: 'ਤੁਹਾਡਾ ਨਾਮ',
      namePlaceholder: 'ਜਿਵੇਂ: ਹਰਪ੍ਰੀਤ ਸਿੰਘ',
      nameHint: 'ਤੁਹਾਡੀ ਰਿਪੋਰਟ ਤੇ ਤੁਹਾਡੇ ਸੁਆਗਤ ਲਈ।',
      phoneLabel: 'ਮੋਬਾਈਲ ਨੰਬਰ (ਵਿਕਲਪਿਕ)',
      phonePlaceholder: '10 ਅੰਕਾਂ ਦਾ ਨੰਬਰ (OTP ਦੀ ਲੋੜ ਨਹੀਂ)',
      phoneHint: 'ਸਿਰਫ਼ ਤੁਹਾਡੀ ਜਾਣਕਾਰੀ ਯਾਦ ਰੱਖਣ ਲਈ।',
      cityLabel: 'ਜ਼ਿਲ੍ਹਾ / ਸ਼ਹਿਰ',
      areaLabel: 'ਪਿੰਡ / ਖੇਤੀ ਇਲਾਕਾ',
      areaHint: 'ਆਪਣੇ ਖੇਤ ਦੇ ਸਭ ਤੋਂ ਨੇੜਲਾ ਇਲਾਕਾ ਚੁਣੋ।',
      farmSizeLabel: 'ਖੇਤ ਦਾ ਰਕਬਾ (ਲਗਭਗ)',
      farmSizes: ['2 ਏਕੜ ਤੋਂ ਘੱਟ', '2 – 5 ਏਕੜ', '5 – 10 ਏਕੜ', '10+ ਏਕੜ'],
      irrigationLabel: 'ਸਿੰਚਾਈ ਦਾ ਮੁੱਖ ਸਾਧਨ',
      irrigations: ['ਟਿਊਬਵੈੱਲ / ਬੋਰਵੈੱਲ', 'ਨਹਿਰੀ ਪਾਣੀ', 'ਮੀਂਹ ਤੇ ਨਿਰਭਰ', 'ਡ੍ਰਿੱਪ / ਫੁਹਾਰਾ'],
      cropLabel: 'ਮੌਜੂਦਾ ਮੁੱਖ ਫਸਲਾਂ',
      crops: ['Sugarcane / Wheat', 'Paddy / Wheat', 'Potato / Mustard', 'Pulses / Maize'],
      priorities: {
        save_water: {
          title: 'ਪਾਣੀ ਬਚਾਓ',
          desc: 'ਟਿਊਬਵੈੱਲ ਦਾ ਖਰਚਾ ਘਟਾਓ ਅਤੇ ਘੱਟ ਪਾਣੀ ਵਾਲੀ ਫਸਲ ਚੁਣੋ।',
        },
        soil_n2: {
          title: 'ਮਿੱਟੀ ਦੀ ਤਾਕਤ ਵਧਾਓ',
          desc: 'ਦਾਲਾਂ ਵਾਲੀਆਂ ਫਸਲਾਂ ਨਾਲ ਕੁਦਰਤੀ ਨਾਈਟ੍ਰੋਜਨ ਵਧਾਓ।',
        },
        pest_break: {
          title: 'ਕੀੜੇ ਅਤੇ ਨਦੀਨ ਰੋਕੋ',
          desc: '3-ਫਸਲ ਚੱਕਰ ਨਾਲ ਬਿਮਾਰੀਆਂ ਅਤੇ ਕੀੜਿਆਂ ਨੂੰ ਤੋੜੋ।',
        },
        cash_income: {
          title: 'ਵਧੀਆ ਕਮਾਈ ਕਰੋ',
          desc: 'ਮੌਸਮ ਮੁਤਾਬਕ ਵੱਧ ਮੁਨਾਫ਼ੇ ਵਾਲੀ ਫਸਲ ਚੁਣੋ।',
        },
      },
      submitBtn: 'ਲੌਗਇਨ ਕਰੋ ਅਤੇ ਡੈਸ਼ਬੋਰਡ ਖੋਲ੍ਹੋ',
      updateBtn: 'ਜਾਣਕਾਰੀ ਬਦਲੋ ਅਤੇ ਡੈਸ਼ਬੋਰਡ ਦੇਖੋ',
      demoFillBtn: 'ਨਮੂਨਾ ਭਰੋ',
      signOutBtn: 'ਲੌਗ ਆਊਟ',
      validationName: 'ਕਿਰਪਾ ਕਰਕੇ ਆਪਣਾ ਨਾਮ ਲਿਖੋ (ਜਾਂ "ਨਮੂਨਾ ਭਰੋ" ਦਬਾਓ)।',
    },
    lab: {
      badge: 'ਲਾਈਵ ਖੇਤ ਅਤੇ ਸੈਟੇਲਾਈਟ ਡਾਟਾ',
      titleDark: 'ਮੇਰੀ ਖੇਤ',
      titleLight: 'ਰਿਪੋਰਟ ਅਤੇ ਫਸਲ ਸਲਾਹ',
      subtitle:
        'ਇੱਕ ਨਜ਼ਰ ਵਿੱਚ ਆਪਣੇ ਖੇਤ ਦਾ ਹਾਲ ਦੇਖੋ: ਮਿੱਟੀ ਦੀ ਨਮੀ, 14 ਦਿਨਾਂ ਦੀ ਬਾਰਿਸ਼-ਗਰਮੀ, ਖੇਤ ਦਾ ਨਕਸ਼ਾ ਅਤੇ ਅਗਲੀ ਫਸਲ ਦੇ ਵਧੀਆ ਵਿਕਲਪ।',
      welcomeBanner: 'ਤੁਹਾਡੇ ਖੇਤ ਦੀ ਨਿੱਜੀ ਰਿਪੋਰਟ',
      yourFarm: 'ਰਕਬਾ ਅਤੇ ਸਿੰਚਾਈ',
      yourGoal: 'ਮੁੱਖ ਟੀਚਾ',
      editDetails: 'ਵੇਰਵਾ ਬਦਲੋ',
      signOut: 'ਲੌਗ ਆਊਟ / ਕਿਸਾਨ ਬਦਲੋ',
      refreshBtn: 'ਤਾਜ਼ਾ ਡਾਟਾ ਲਿਆਓ',
      runningBtn: 'ਜਾਂਚ ਹੋ ਰਹੀ ਹੈ...',
      goalLabel: 'ਤੁਸੀਂ ਕਿਸ ਚੀਜ਼ ਤੇ ਧਿਆਨ ਦੇਣਾ ਚਾਹੁੰਦੇ ਹੋ?',
      tabs: {
        rotations: 'ਅਗਲੀ ਫਸਲ ਦੇ ਸੁਝਾਅ',
        stress: 'ਖੇਤ ਤੇ ਮਿੱਟੀ ਦੀ ਜਾਂਚ',
        advisory: '7 ਦਿਨਾਂ ਦੇ ਸੌਖੇ ਕੰਮ',
        pipeline: 'ਸਿਸਟਮ ਅਤੇ ਪੁਰਾਣੀ ਜਾਂਚ',
      },
    },
  },
  mr: {
    nav: {
      home: 'होम',
      datasets: 'सॅटेलाइट',
      solutions: 'शेताची मदत',
      impact: 'आकडेवारी',
      lab: 'माझा शेत अहवाल',
      farmerLogin: 'शेतकरी लॉगिन',
      getStarted: 'माझा अहवाल',
    },
    hero: {
      titleLine1: 'कमी पाण्यात',
      titleLine2: 'चांगले पीक आणि',
      titleLine3: 'सुपीक माती',
      subtitle:
        'तुमच्या गावासाठी मोफत NASA सॅटेलाइट व हवामानाचा सोपा सल्ला. पाणी कधी द्यावे, शेताचा कोणता भाग कमजोर आहे आणि पुढील कोणते पीक फायदेशीर ठरेल ते पहा.',
      openLab: 'माझा शेत अहवाल पहा',
      farmerCta: 'शेत / भाषा बदला',
      areasLabel: 'शेती भाग जोडलेले',
      briefLabel: 'हे कसे काम करते',
      cardTitle: 'सोपा शेती सल्ला',
      cardDesc:
        'जमिनीतील ओलावा, १४ दिवसांचा पाऊस-उष्णता अंदाज आणि पुढील पीक फेरपालट सल्ला एकाच ठिकाणी पहा.',
      loggedInPrefix: 'शेताचा अहवाल:',
    },
    heroBento: HERO_BENTO_EN,
    dashboard: DASHBOARD_EN,
    showcase: {
      headingDark: 'सॅटेलाइट तुमच्या शेतीला कशी मदत करतात',
      headingLight: 'प्रत्येक हंगामात सोपी माहिती',
      cards: [
        {
          tag: 'मागील पिकांची नोंद',
          text: 'तुमच्या भागात मागील वर्षांत कोणती पिके घेतली ते पहा, जेणेकरून किडीचे चक्र तुटेल आणि माती सुपीक राहील.',
        },
        {
          tag: 'मुळांजवळच्या पाण्याची तपासणी',
          text: 'मोटार चालू करण्यापूर्वी माती ओलसर आहे की कोरडी ते पहा — पाणी आणि वीज दोन्ही वाचवा.',
        },
        {
          tag: 'पिकाची हिरवाई व उष्णता',
          text: 'पाने पिवळी पडण्यापूर्वीच सॅटेलाइट फोटोवरून शेतातील कमजोर किंवा कोरडे कोपरे ओळखा.',
        },
        {
          tag: '१४ दिवसांचे हवामान व पाऊस',
          text: 'येणारा पाऊस, उष्णता आणि वारा पाहून पेरणी, पाणी आणि फवारणीचे अचूक नियोजन करा.',
        },
      ],
    },
    impact: {
      headingDark: 'शेतकऱ्यांसाठी बनवलेले',
      headingLight: '११ जिल्ह्यांमध्ये सेवा',
      subtitle:
        'आम्ही कठीण वैज्ञानिक माहिती सोप्या शब्दांत देतो जेणेकरून प्रत्येक शेतकरी पाणी वाचवू शकेल आणि चांगले उत्पन्न मिळवू शकेल.',
      metrics: [
        { value: '245', label: 'गावे व शेती भाग' },
        { value: '93%', label: 'पीक तपासणी अचूकता' },
        { value: '१४ दिवस', label: 'पाऊस व उष्णता अंदाज' },
        { value: 'मोफत', label: 'सॅटेलाइट शेती सल्ला' },
      ],
    },
    login: {
      backHome: 'डॅशबोर्डवर जा',
      badge: 'सोपे २-मिनिटांचे सेटअप · मोफत NASA सल्ला',
      title: 'नमस्कार! FieldShift मध्ये स्वागत आहे',
      subtitle:
        'तुमचे नाव, गावाचा भाग आणि भाषा निवडा. लॉगिन केल्यानंतर मुख्य वेबसाइटवर तुमच्या शेताचा अहवाल आणि सल्ला दिसेल.',
      howTitle: 'वापरण्याची सोपी पद्धत (३ टप्पे)',
      steps: [
        {
          title: '१. तुमची भाषा निवडा',
          desc: 'मराठी, हिन्दी, ਪੰਜਾਬੀ किंवा English निवडा. संपूर्ण वेबसाइट तुमच्या सोप्या भाषेत दिसेल.',
        },
        {
          title: '२. तुमचा जिल्हा व भाग निवडा',
          desc: 'तुमचे शहर आणि जवळचा शेती भाग निवडा म्हणजे हवामान व उपग्रह माहिती अचूक मिळेल.',
        },
        {
          title: '३. मुख्य वेबसाइट व अहवाल पहा',
          desc: 'खालील हिरव्या बटणावर क्लिक करा — शेताचा नकाशा, १४ दिवसांचा पाऊस व उत्तम पीक सल्ला उघडेल.',
        },
      ],
      previewTitle: 'तुमचे निवडलेले शेत',
      previewReady: 'या भागाचा सॅटेलाइट नकाशा व हवामान डेटा तयार आहे!',
      previewOffline: 'तुमची माहिती या डिव्हाइसवर जतन केली जाईल.',
      sec1Title: 'टप्पा १ · तुमची भाषा निवडा',
      sec2Title: 'टप्पा २ · तुमचे नाव आणि शेताचे ठिकाण',
      sec3Title: 'टप्पा ३ · या हंगामात तुमची मुख्य गरज काय आहे?',
      nameLabel: 'तुमचे नाव',
      namePlaceholder: 'उदा. सुरेश पाटील',
      nameHint: 'तुमच्या अहवालावर स्वागतासाठी.',
      phoneLabel: 'मोबाईल नंबर (ऐच्छिक)',
      phonePlaceholder: '१० अंकी नंबर (OTP गरज नाही)',
      phoneHint: 'फक्त माहिती लक्षात ठेवण्यासाठी — पासवर्डची गरज नाही.',
      cityLabel: 'जिल्हा / शहर',
      areaLabel: 'गाव / शेती भाग',
      areaHint: 'तुमच्या शेताच्या सर्वात जवळचा भाग निवडा.',
      farmSizeLabel: 'शेताचे क्षेत्रफळ (अंदाजे)',
      farmSizes: ['२ एकरपेक्षा कमी', '२ – ५ एकर', '५ – १० एकर', '१०+ एकर'],
      irrigationLabel: 'सिंचनाचे मुख्य साधन',
      irrigations: ['बोअरवेल / विहीर', 'कालव्याचे पाणी', 'पावसावर आधारित', 'ठिबक / तुषार'],
      cropLabel: 'सध्याची मुख्य पिके',
      crops: ['Sugarcane / Wheat', 'Paddy / Wheat', 'Potato / Mustard', 'Pulses / Maize'],
      priorities: {
        save_water: {
          title: 'पाण्याची बचत करा',
          desc: 'बोअरवेलचा खर्च कमी करा आणि कमी पाण्याचे पीक निवडा.',
        },
        soil_n2: {
          title: 'मातीची ताकद वाढवा',
          desc: 'कडधान्य पिकांनी नैसर्गिक नत्र वाढवा व खत खर्च वाचवा.',
        },
        pest_break: {
          title: 'कीड व तण थांबवा',
          desc: '३-पीक फेरपालटीने रोग आणि किडीचे चक्र तोडा.',
        },
        cash_income: {
          title: 'चांगले उत्पन्न मिळवा',
          desc: 'स्थानिक हवामानानुसार जास्त फायदेशीर पीक निवडा.',
        },
      },
      submitBtn: 'लॉगिन करा आणि डॅशबोर्ड उघडा',
      updateBtn: 'माहिती जतन करा आणि डॅशबोर्ड पहा',
      demoFillBtn: 'नमुना भरा',
      signOutBtn: 'लॉग आउट',
      validationName: 'कृपया तुमचे नाव लिहा (किंवा "नमुना भरा" दाबा).',
    },
    lab: {
      badge: 'लाइव्ह शेत आणि सॅटेलाइट डेटा',
      titleDark: 'माझा शेत',
      titleLight: 'अहवाल आणि पीक सल्ला',
      subtitle:
        'एका नजरेत शेताची स्थिती पहा: मातीतील ओलावा, १४ दिवसांचा पाऊस व उष्णता, शेताचा नकाशा आणि पुढील पिकांचे सोपे पर्याय.',
      welcomeBanner: 'तुमच्या शेताचा वैयक्तिक अहवाल',
      yourFarm: 'क्षेत्र आणि पाणी',
      yourGoal: 'मुख्य ध्येय',
      editDetails: 'माहिती बदला',
      signOut: 'लॉग आउट / शेतकरी बदला',
      refreshBtn: 'ताजी माहिती आणा',
      runningBtn: 'तपासणी सुरू आहे...',
      goalLabel: 'तुम्हाला कशावर लक्ष द्यायचे आहे?',
      tabs: {
        rotations: 'पुढील पिकाचे पर्याय',
        stress: 'शेत आणि माती तपासणी',
        advisory: '७ दिवसांची सोपी कामे',
        pipeline: 'सिस्टम व मागील नोंदी',
      },
    },
  },
};
