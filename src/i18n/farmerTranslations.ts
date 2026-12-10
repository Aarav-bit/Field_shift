import { BackendPriority } from '../api/fieldshiftApi';

export type FarmerLang = 'en' | 'hi' | 'bn';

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
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', greeting: 'নমস্কার' },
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
          desc: 'Choose English, Hindi, or Bengali. Everything becomes easy to read in your own words.',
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
      backHome: 'डैशबोर्ड पर जाएं',
      badge: 'आसान 2-मिनट सेटअप · मुफ्त NASA खेती सलाह',
      title: 'नमस्ते! FieldShift में आपका स्वागत है',
      subtitle:
        'अपना नाम, गाँव का क्षेत्र और भाषा चुनें। लॉगिन करते ही मुख्य वेबसाइट खुलेगी जहाँ आपके खेत का नक्शा, मौसम और फसल की आसान सलाह दिखेगी।',
      howTitle: 'इस्तेमाल करना बहुत आसान है (3 कदम)',
      steps: [
        {
          title: '1. अपनी भाषा चुनें',
          desc: 'हिन्दी, English या বাংলা चुनें। पूरी वेबसाइट आपकी अपनी आसान भाषा में दिखेगी।',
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
  bn: {
    nav: {
      home: 'হোম',
      datasets: 'স্যাটেলাইট',
      solutions: 'চাষের সাহায্য',
      impact: 'পরিসংখ্যান',
      lab: 'আমার খেত রিপোর্ট',
      farmerLogin: 'কৃষক লগইন',
      getStarted: 'আমার রিপোর্ট',
    },
    hero: {
      titleLine1: 'কম জলে',
      titleLine2: 'ভালো ফসল ও',
      titleLine3: 'শক্তিশালী মাটি',
      subtitle:
        'আপনার গ্রামের জন্য বিনামূল্যে NASA স্যাটেলাইট ও আবহাওয়ার সহজ পরামর্শ। কখন সেচ দেবেন, খেতের কোন অংশ দুর্বল এবং পরের কোন ফসল বেশি লাভ দেবে তা জানুন।',
      openLab: 'আমার খেত রিপোর্ট দেখুন',
      farmerCta: 'খেত / ভাষা বদলান',
      areasLabel: 'কৃষি এলাকা যুক্ত',
      briefLabel: 'কীভাবে কাজ করে',
      cardTitle: 'সহজ চাষের পরামর্শ',
      cardDesc:
        'মাটির আর্দ্রতা, ১৪ দিনের বৃষ্টি-তাপমাত্রার পূর্বাভাস এবং সহজ ফসল বদলের পরামর্শ একসাথে দেখুন।',
      loggedInPrefix: 'খেতের রিপোর্ট:',
    },
    showcase: {
      headingDark: 'স্যাটেলাইট কীভাবে আপনার চাষে সাহায্য করে',
      headingLight: 'প্রতিটি মরসুমে সহজ তথ্য',
      cards: [
        {
          tag: 'আগের ফসলের হিসাব',
          text: 'গত বছরগুলোতে আপনার এলাকায় কী কী ফসল হয়েছে তা দেখুন, যাতে পোকামাকড়ের চক্র ভেঙে মাটি উর্বর রাখা যায়।',
        },
        {
          tag: 'শিকড়ের কাছে জলের পরীক্ষা',
          text: 'টিউবওয়েল চালানোর আগে জানুন শিকড়ের কাছে মাটি ভেজা না শুকনো — এতে জল ও বিদ্যুৎ দুই-ই বাঁচবে।',
        },
        {
          tag: 'ফসলের সবুজ ভাব ও তাপ',
          text: 'পাতা হলুদ হওয়ার আগেই স্যাটেলাইট ছবি দেখে খেতের দুর্বল বা শুকনো কোণগুলো চিনে নিন।',
        },
        {
          tag: '১৪ দিনের আবহাওয়া ও বৃষ্টি',
          text: 'আগামী দিনের বৃষ্টি, তাপপ্রবাহ ও হাওয়ার পূর্বাভাস দেখে বীজ বোনা, সেচ ও স্প্রে করার সঠিক সময় ঠিক করুন।',
        },
      ],
    },
    impact: {
      headingDark: 'কৃষকদের জন্য তৈরি',
      headingLight: '১১টি জেলায় পরিষেবা',
      subtitle:
        'আমরা জটিল বৈজ্ঞানিক তথ্যকে সহজ ভাষায় বদলে দিই যাতে প্রতিটি কৃষক জল বাঁচাতে, মাটি ভালো রাখতে ও ভালো ফলন পেতে পারেন।',
      metrics: [
        { value: '245', label: 'গ্রাম ও কৃষি এলাকা' },
        { value: '93%', label: 'ফসল পরীক্ষার সঠিকতা' },
        { value: '১৪ দিন', label: 'বৃষ্টি ও গরমের পূর্বাভাস' },
        { value: 'বিনামূল্যে', label: 'স্যাটেলাইট চাষের পরামর্শ' },
      ],
    },
    login: {
      backHome: 'ড্যাশবোর্ডে যান',
      badge: 'সহজ ২-মিনিটের সেটআপ · বিনামূল্যে NASA পরামর্শ',
      title: 'নমস্কার! FieldShift-এ স্বাগতম',
      subtitle:
        'আপনার নাম, গ্রামের এলাকা এবং ভাষা বেছে নিন। লগইন করার সাথে সাথে আপনার খেতের মানচিত্র, আবহাওয়া ও ফসলের সহজ পরামর্শ খুলে যাবে।',
      howTitle: 'ব্যবহার করা খুব সহজ (৩টি ধাপ)',
      steps: [
        {
          title: '১. আপনার ভাষা বেছে নিন',
          desc: 'বাংলা, हिन्दी বা English বেছে নিন। পুরো ওয়েবসাইট আপনার নিজের সহজ ভাষায় দেখা যাবে।',
        },
        {
          title: '২. আপনার জেলা ও এলাকা বাছুন',
          desc: 'আপনার শহর ও কাছের কৃষি এলাকা বেছে নিন যাতে আবহাওয়া ও স্যাটেলাইট তথ্য একদম সঠিক মেলে।',
        },
        {
          title: '৩. আপনার সহজ খেত রিপোর্ট দেখুন',
          desc: 'নিচের সবুজ বোতামে ক্লিক করুন — আপনার খেতের মানচিত্র, বৃষ্টির পূর্বাভাস ও ফসলের পরামর্শ খুলে যাবে।',
        },
      ],
      previewTitle: 'আপনার নির্বাচিত খেত',
      previewReady: 'এই এলাকার স্যাটেলাইট মানচিত্র ও আবহাওয়ার তথ্য প্রস্তুত!',
      previewOffline: 'আপনার খেতের তথ্য এই ডিভাইসে সুরক্ষিত থাকবে।',
      sec1Title: 'ধাপ ১ · আপনার ভাষা বেছে নিন',
      sec2Title: 'ধাপ ২ · আপনার নাম ও খেতের ঠিকানা',
      sec3Title: 'ধাপ ৩ · এই মরসুমে সবচেয়ে জরুরি কী?',
      nameLabel: 'আপনার নাম',
      namePlaceholder: 'যেমন: রমেশ কুমার',
      nameHint: 'আপনার রিপোর্টে শুভেচ্ছা জানানোর জন্য দেখানো হবে।',
      phoneLabel: 'মোবাইল নম্বর (ঐচ্ছিক)',
      phonePlaceholder: '১০ সংখ্যার নম্বর (OTP লাগবে না)',
      phoneHint: 'শুধুমাত্র আপনার তথ্য মনে রাখার জন্য — কোনো পাসওয়ার্ড লাগবে না।',
      cityLabel: 'জেলা / শহর',
      areaLabel: 'গ্রাম / কৃষি এলাকা',
      areaHint: 'আপনার খেতের সবচেয়ে কাছের কৃষি এলাকা বেছে নিন।',
      farmSizeLabel: 'জমির পরিমাণ (আনুমানিক)',
      farmSizes: ['২ একরের কম', '২ – ৫ একর', '৫ – ১০ একর', '১০+ একর'],
      irrigationLabel: 'সেচের প্রধান উৎস',
      irrigations: ['টিউবওয়েল / বোরওয়েল', 'খালের জল', 'বৃষ্টিনির্ভর', 'ড্রিপ / স্প্রিংকলার'],
      cropLabel: 'বর্তমান প্রধান ফসল',
      crops: ['Sugarcane / Wheat', 'Paddy / Wheat', 'Potato / Mustard', 'Pulses / Maize'],
      priorities: {
        save_water: {
          title: 'সেচের জল বাঁচান',
          desc: 'টিউবওয়েলের খরচ কমান এবং কম জলের ফসল বেছে নিন।',
        },
        soil_n2: {
          title: 'মাটির শক্তি বাড়ান',
          desc: 'ডালজাতীয় ফসলে প্রাকৃতিক নাইট্রোজেন বাড়ান ও সার বাঁচান।',
        },
        pest_break: {
          title: 'পোকা ও আগাছা থামান',
          desc: '৩-ফসলের চক্র মেনে রোগ ও পোকামাকড়ের চক্র ভেঙে দিন।',
        },
        cash_income: {
          title: 'বেশি আয় করুন',
          desc: 'স্থানীয় আবহাওয়া অনুযায়ী বেশি লাভজনক ফসল বেছে নিন।',
        },
      },
      submitBtn: 'লগইন করুন ও ড্যাশবোর্ড খুলুন',
      updateBtn: 'তথ্য সেভ করুন ও ড্যাশবোর্ড দেখুন',
      demoFillBtn: 'নমুনা পূরণ করুন',
      signOutBtn: 'লগ আউট করুন',
      validationName: 'অনুগ্রহ করে আপনার নাম লিখুন (অথবা "নমুনা পূরণ করুন" টিপুন)।',
    },
    lab: {
      badge: 'লাইভ খেত ও স্যাটেলাইট তথ্য',
      titleDark: 'আমার খেত',
      titleLight: 'রিপোর্ট ও ফসল পরামর্শ',
      subtitle:
        'এক নজরে খেতের অবস্থা দেখুন: মাটির আর্দ্রতা, ১৪ দিনের বৃষ্টি ও গরম, খেতের মানচিত্র এবং পরের ফসলের সহজ বিকল্প।',
      welcomeBanner: 'আপনার খেতের ব্যক্তিগত রিপোর্ট',
      yourFarm: 'জমি ও সেচ',
      yourGoal: 'প্রধান লক্ষ্য',
      editDetails: 'তথ্য বদলান',
      signOut: 'লগ আউট / কৃষক বদলান',
      refreshBtn: 'নতুন তথ্য আনুন',
      runningBtn: 'তথ্য যাচাই হচ্ছে...',
      goalLabel: 'আপনি কোন বিষয়ে গুরুত্ব দিতে চান?',
      tabs: {
        rotations: 'পরবর্তী ফসলের পরামর্শ',
        stress: 'খেত ও মাটি পরীক্ষা',
        advisory: '৭ দিনের সহজ কাজ',
        pipeline: 'সিস্টেম ও আগের তথ্য',
      },
    },
  },
};
