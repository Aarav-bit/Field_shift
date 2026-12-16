import { FarmerLang } from '../i18n/farmerTranslations';

export interface SelectableCrop {
  id: string;
  en: string;
  hi: string;
  seasonEn: string;
  seasonHi: string;
  shortTagEn: string;
  shortTagHi: string;
}

export const SELECTABLE_CROPS: SelectableCrop[] = [
  {
    id: 'wheat',
    en: 'Wheat',
    hi: 'गेहूँ',
    seasonEn: 'Rabi (Nov – Apr)',
    seasonHi: 'रबी (नवंबर – अप्रैल)',
    shortTagEn: 'Rabi Staple',
    shortTagHi: 'रबी अनाज',
  },
  {
    id: 'paddy',
    en: 'Paddy / Rice',
    hi: 'धान / चावल',
    seasonEn: 'Kharif (Jun – Oct)',
    seasonHi: 'खरीफ (जून – अक्टूबर)',
    shortTagEn: 'High Water',
    shortTagHi: 'अधिक पानी',
  },
  {
    id: 'sugarcane',
    en: 'Sugarcane',
    hi: 'गन्ना',
    seasonEn: 'Annual (Feb / Oct)',
    seasonHi: 'सालाना फसल',
    shortTagEn: 'Cash Crop',
    shortTagHi: 'नकदी फसल',
  },
  {
    id: 'mustard',
    en: 'Indian Mustard',
    hi: 'सरसों',
    seasonEn: 'Rabi (Oct – Mar)',
    seasonHi: 'रबी (अक्टूबर – मार्च)',
    shortTagEn: 'Low Water',
    shortTagHi: 'कम पानी',
  },
  {
    id: 'maize',
    en: 'Maize',
    hi: 'मक्का',
    seasonEn: 'Kharif / Spring',
    seasonHi: 'खरीफ / वसंत',
    shortTagEn: 'Water-Smart',
    shortTagHi: 'कम सिंचाई',
  },
  {
    id: 'moong',
    en: 'Moongbean / Pulses',
    hi: 'मूंग / दलहन',
    seasonEn: 'Zaid (Mar – Jun)',
    seasonHi: 'ज़ायद (मार्च – जून)',
    shortTagEn: 'Adds Soil N₂',
    shortTagHi: 'मिट्टी सुधारे',
  },
  {
    id: 'berseem',
    en: 'Berseem / Fodder',
    hi: 'बरसीम / चारा',
    seasonEn: 'Rabi / Zaid Forage',
    seasonHi: 'रबी / ज़ायद चारा',
    shortTagEn: 'Dairy Forage',
    shortTagHi: 'पशु चारा',
  },
  {
    id: 'potato',
    en: 'Potato',
    hi: 'आलू',
    seasonEn: 'Rabi (Oct – Feb)',
    seasonHi: 'रबी (अक्टूबर – फरवरी)',
    shortTagEn: 'Short Cash',
    shortTagHi: 'नकदी फसल',
  },
  {
    id: 'vegetables',
    en: 'Vegetables',
    hi: 'सब्ज़ियाँ',
    seasonEn: 'All-Season',
    seasonHi: 'मौसमी सब्ज़ी',
    shortTagEn: 'Daily Mandi',
    shortTagHi: 'ताज़ा मंडी',
  },
];

export function resolveSelectableCropId(rawCrop: string | null | undefined): string {
  const s = (rawCrop || '').toLowerCase();
  if (!s) return 'sugarcane';
  if (s.includes('moong') || s.includes('pulse') || s.includes('dal')) return 'moong';
  if (s.includes('mustard') || s.includes('sarson')) return 'mustard';
  if (s.includes('maize') || s.includes('makka')) return 'maize';
  if (s.includes('paddy') || s.includes('rice') || s.includes('basmati')) return 'paddy';
  if (s.includes('potato') || s.includes('aloo')) return 'potato';
  if (s.includes('berseem') || s.includes('fodder')) return 'berseem';
  if (s.includes('vegetable')) return 'vegetables';
  if (s.includes('sugarcane') || s.includes('cane')) return 'sugarcane';
  if (s.includes('wheat')) return 'wheat';
  return 'sugarcane';
}

export function getCropLabel(cropId: string, lang: FarmerLang): string {
  const found = SELECTABLE_CROPS.find((c) => c.id === cropId);
  if (!found) return cropId;
  return lang === 'hi' ? found.hi : found.en;
}
