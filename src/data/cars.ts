import { CarBrand, CarColorOption, CarModel } from '../types/driveos';

export const CAR_ASSETS = {
  heroCockpit: '/src/assets/images/hero_cockpit_1798125899693.jpg',
  sedanCategory: '/src/assets/images/car_sedan_luxury_1798125899052.jpg',
  suvCategory: '/src/assets/images/car_suv_prestige_1798125900256.jpg',
  coupeCategory: '/src/assets/images/car_sports_coupe_1798125899799.jpg',
  carbonWallpaper: '/src/assets/images/theme_wallpaper_carbon_1798125900863.jpg',
  horizonWallpaper: '/src/assets/images/theme_wallpaper_horizon_1798125901927.jpg',
};

const COMMON_COLORS: CarColorOption[] = [
  { id: 'obsidian-black', nameAr: 'أسود أوبسيديان', nameEn: 'Obsidian Black', hex: '#14171D' },
  { id: 'pearl-white', nameAr: 'أبيض لؤلؤي', nameEn: 'Pearl White', hex: '#EAECEF' },
  { id: 'titanium-silver', nameAr: 'فضي تيتانيوم', nameEn: 'Titanium Silver', hex: '#9DA5B2' },
  { id: 'graphite-gray', nameAr: 'رمادي جرافيت', nameEn: 'Graphite Gray', hex: '#4B525E' },
  { id: 'sapphire-blue', nameAr: 'أزرق ياقوتي', nameEn: 'Sapphire Blue', hex: '#1E3A5F' },
  { id: 'champagne-gold', nameAr: 'ذهبي شامبين', nameEn: 'Champagne Gold', hex: '#B89D64' },
];

export const CAR_BRANDS: CarBrand[] = [
  { id: 'toyota', name: 'Toyota', nameAr: 'تويوتا', origin: 'Japan', originAr: 'اليابان' },
  { id: 'lexus', name: 'Lexus', nameAr: 'لكزس', origin: 'Japan', originAr: 'اليابان' },
  { id: 'mercedes', name: 'Mercedes-Benz', nameAr: 'مرسيدس-بنز', origin: 'Germany', originAr: 'ألمانيا' },
  { id: 'bmw', name: 'BMW', nameAr: 'بي إم دبليو', origin: 'Germany', originAr: 'ألمانيا' },
  { id: 'hyundai', name: 'Hyundai', nameAr: 'هيونداي', origin: 'South Korea', originAr: 'كوريا الجنوبية' },
  { id: 'kia', name: 'Kia', nameAr: 'كيا', origin: 'South Korea', originAr: 'كوريا الجنوبية' },
  { id: 'nissan', name: 'Nissan', nameAr: 'نيسان', origin: 'Japan', originAr: 'اليابان' },
  { id: 'honda', name: 'Honda', nameAr: 'هوندا', origin: 'Japan', originAr: 'اليابان' },
  { id: 'ford', name: 'Ford', nameAr: 'فورد', origin: 'USA', originAr: 'أمريكا' },
  { id: 'chevrolet', name: 'Chevrolet', nameAr: 'شيفروليه', origin: 'USA', originAr: 'أمريكا' },
  { id: 'gmc', name: 'GMC', nameAr: 'جي إم سي', origin: 'USA', originAr: 'أمريكا' },
  { id: 'cadillac', name: 'Cadillac', nameAr: 'كاديلاك', origin: 'USA', originAr: 'أمريكا' },
  { id: 'porsche', name: 'Porsche', nameAr: 'بورشه', origin: 'Germany', originAr: 'ألمانيا' },
  { id: 'audi', name: 'Audi', nameAr: 'أودي', origin: 'Germany', originAr: 'ألمانيا' },
  { id: 'volkswagen', name: 'Volkswagen', nameAr: 'فولكس فاجن', origin: 'Germany', originAr: 'ألمانيا' },
  { id: 'genesis', name: 'Genesis', nameAr: 'جينيسيس', origin: 'South Korea', originAr: 'كوريا الجنوبية' },
  { id: 'tesla', name: 'Tesla', nameAr: 'تسلا', origin: 'USA', originAr: 'أمريكا' },
  { id: 'byd', name: 'BYD', nameAr: 'بي واي دي', origin: 'China', originAr: 'الصين' },
  { id: 'mg', name: 'MG', nameAr: 'إم جي', origin: 'UK / China', originAr: 'بريطانيا / الصين' },
  { id: 'mazda', name: 'Mazda', nameAr: 'مازدا', origin: 'Japan', originAr: 'اليابان' },
  { id: 'mitsubishi', name: 'Mitsubishi', nameAr: 'ميتسوبيشي', origin: 'Japan', originAr: 'اليابان' },
  { id: 'jeep', name: 'Jeep', nameAr: 'جيب', origin: 'USA', originAr: 'أمريكا' },
  { id: 'landrover', name: 'Range Rover', nameAr: 'رينج روفر', origin: 'UK', originAr: 'بريطانيا' },
  { id: 'dodge', name: 'Dodge', nameAr: 'دودج', origin: 'USA', originAr: 'أمريكا' },
  { id: 'changan', name: 'Changan', nameAr: 'شانجان', origin: 'China', originAr: 'الصين' },
  { id: 'geely', name: 'Geely', nameAr: 'جيلي', origin: 'China', originAr: 'الصين' },
];

const yRecent = [2026, 2025, 2024, 2023, 2022, 2021, 2020];
const yClassic = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];

export const CAR_MODELS: CarModel[] = [
  // Toyota
  { id: 'toyota-camry', brandId: 'toyota', name: 'Camry', nameAr: 'كامري', bodyType: 'sedan', years: yClassic, trims: [{ name: 'LE', driveType: 'FWD', screenSize: '8" / 12.3"' }, { name: 'GLE', driveType: 'FWD' }, { name: 'Grande', driveType: 'FWD' }, { name: 'Hybrid Lumiere', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'toyota-lc300', brandId: 'toyota', name: 'Land Cruiser', nameAr: 'لاندكروزر', bodyType: 'suv', years: yClassic, trims: [{ name: 'GXR', driveType: '4WD' }, { name: 'VXR', driveType: '4WD' }, { name: 'GR-Sport', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'toyota-corolla', brandId: 'toyota', name: 'Corolla', nameAr: 'كورولا', bodyType: 'sedan', years: yClassic, trims: [{ name: 'XLI', driveType: 'FWD' }, { name: 'GLI', driveType: 'FWD' }, { name: 'Hybrid XLI', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'toyota-prado', brandId: 'toyota', name: 'Land Cruiser Prado', nameAr: 'برادو', bodyType: 'suv', years: yRecent, trims: [{ name: 'TXL', driveType: '4WD' }, { name: 'VX', driveType: '4WD' }, { name: 'First Edition', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'toyota-hilux', brandId: 'toyota', name: 'Hilux', nameAr: 'هايلكس', bodyType: 'truck', years: yClassic, trims: [{ name: 'GLX', driveType: '4WD' }, { name: 'Adventure', driveType: '4WD' }, { name: 'GR-Sport', driveType: '4WD' }], colors: COMMON_COLORS },

  // Lexus
  { id: 'lexus-lx', brandId: 'lexus', name: 'LX 600', nameAr: 'LX 600', bodyType: 'suv', years: [2026, 2025, 2024, 2023, 2022], trims: [{ name: 'Signature', driveType: '4WD' }, { name: 'F Sport', driveType: '4WD' }, { name: 'VIP', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'lexus-es', brandId: 'lexus', name: 'ES 350', nameAr: 'ES 350', bodyType: 'sedan', years: yClassic, trims: [{ name: 'AA Elegant', driveType: 'FWD' }, { name: 'BB Excellence', driveType: 'FWD' }, { name: 'CC Elite', driveType: 'FWD' }, { name: 'F Sport', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'lexus-ls', brandId: 'lexus', name: 'LS 500', nameAr: 'LS 500', bodyType: 'sedan', years: yRecent, trims: [{ name: 'AA', driveType: 'RWD' }, { name: 'BB', driveType: 'RWD' }, { name: 'Executive', driveType: 'RWD' }], colors: COMMON_COLORS },
  { id: 'lexus-rx', brandId: 'lexus', name: 'RX 350', nameAr: 'RX 350', bodyType: 'suv', years: yRecent, trims: [{ name: 'AA Elegant', driveType: 'AWD' }, { name: 'F Sport', driveType: 'AWD' }, { name: '500h', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Mercedes-Benz
  { id: 'mb-s-class', brandId: 'mercedes', name: 'S-Class', nameAr: 'الفئة S', bodyType: 'sedan', years: yClassic, trims: [{ name: 'S 450 4MATIC', driveType: 'AWD' }, { name: 'S 500 4MATIC', driveType: 'AWD' }, { name: 'S 580', driveType: 'AWD' }, { name: 'Maybach S 680', driveType: 'AWD' }], colors: COMMON_COLORS, representativeImage: CAR_ASSETS.sedanCategory, isRepresentativeImage: true },
  { id: 'mb-e-class', brandId: 'mercedes', name: 'E-Class', nameAr: 'الفئة E', bodyType: 'sedan', years: yRecent, trims: [{ name: 'E 200', driveType: 'RWD' }, { name: 'E 300', driveType: 'RWD' }, { name: 'AMG Line', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'mb-g-class', brandId: 'mercedes', name: 'G-Class', nameAr: 'الفئة G', bodyType: 'suv', years: yClassic, trims: [{ name: 'G 500', driveType: 'AWD' }, { name: 'AMG G 63', driveType: 'AWD' }, { name: 'G 580 EQ', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'mb-gle', brandId: 'mercedes', name: 'GLE', nameAr: 'GLE', bodyType: 'suv', years: yRecent, trims: [{ name: 'GLE 450', driveType: 'AWD' }, { name: 'AMG GLE 53', driveType: 'AWD' }, { name: 'AMG GLE 63 S', driveType: 'AWD' }], colors: COMMON_COLORS },

  // BMW
  { id: 'bmw-7', brandId: 'bmw', name: '7 Series', nameAr: 'الفئة 7', bodyType: 'sedan', years: yRecent, trims: [{ name: '735i', driveType: 'RWD' }, { name: '740i', driveType: 'RWD' }, { name: '760i xDrive', driveType: 'AWD' }, { name: 'i7 xDrive60', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'bmw-m4', brandId: 'bmw', name: 'M4 Coupe', nameAr: 'M4 كوبيه', bodyType: 'coupe', years: yRecent, trims: [{ name: 'Standard', driveType: 'RWD' }, { name: 'Competition', driveType: 'RWD' }, { name: 'Competition xDrive', driveType: 'AWD' }], colors: COMMON_COLORS, representativeImage: CAR_ASSETS.coupeCategory, isRepresentativeImage: true },
  { id: 'bmw-x5', brandId: 'bmw', name: 'X5', nameAr: 'X5', bodyType: 'suv', years: yRecent, trims: [{ name: 'xDrive40i', driveType: 'AWD' }, { name: 'M60i', driveType: 'AWD' }, { name: 'X5 M', driveType: 'AWD' }], colors: COMMON_COLORS, representativeImage: CAR_ASSETS.suvCategory, isRepresentativeImage: true },
  { id: 'bmw-5', brandId: 'bmw', name: '5 Series', nameAr: 'الفئة 5', bodyType: 'sedan', years: yRecent, trims: [{ name: '520i', driveType: 'RWD' }, { name: '530i', driveType: 'RWD' }, { name: 'i5 M60', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Hyundai
  { id: 'hyundai-sonata', brandId: 'hyundai', name: 'Sonata', nameAr: 'سوناتا', bodyType: 'sedan', years: yClassic, trims: [{ name: 'Fleet', driveType: 'FWD' }, { name: 'Smart', driveType: 'FWD' }, { name: 'Comfort', driveType: 'FWD' }, { name: 'Premium', driveType: 'FWD' }, { name: 'N Line', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'hyundai-elantra', brandId: 'hyundai', name: 'Elantra', nameAr: 'إلنترا', bodyType: 'sedan', years: yClassic, trims: [{ name: 'Fleet', driveType: 'FWD' }, { name: 'Smart', driveType: 'FWD' }, { name: 'Comfort', driveType: 'FWD' }, { name: 'N Line', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'hyundai-palisade', brandId: 'hyundai', name: 'Palisade', nameAr: 'باليسيد', bodyType: 'suv', years: yRecent, trims: [{ name: 'Smart', driveType: 'AWD' }, { name: 'Comfort', driveType: 'AWD' }, { name: 'Calligraphy', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'hyundai-azera', brandId: 'hyundai', name: 'Azera', nameAr: 'أزيرا', bodyType: 'sedan', years: yRecent, trims: [{ name: 'Classic', driveType: 'FWD' }, { name: 'Exclusive', driveType: 'FWD' }, { name: 'Calligraphy', driveType: 'FWD' }], colors: COMMON_COLORS },

  // Kia
  { id: 'kia-k5', brandId: 'kia', name: 'K5', nameAr: 'K5', bodyType: 'sedan', years: [2026, 2025, 2024, 2023, 2022, 2021], trims: [{ name: 'LX', driveType: 'FWD' }, { name: 'EX', driveType: 'FWD' }, { name: 'GT-Line', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'kia-k8', brandId: 'kia', name: 'K8', nameAr: 'K8', bodyType: 'sedan', years: [2026, 2025, 2024, 2023, 2022], trims: [{ name: 'LX', driveType: 'FWD' }, { name: 'EX', driveType: 'FWD' }, { name: 'Signature', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'kia-telluride', brandId: 'kia', name: 'Telluride', nameAr: 'تيلورايد', bodyType: 'suv', years: yRecent, trims: [{ name: 'LX', driveType: 'AWD' }, { name: 'SX', driveType: 'AWD' }, { name: 'X-Pro', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Nissan
  { id: 'nissan-patrol', brandId: 'nissan', name: 'Patrol', nameAr: 'باترول', bodyType: 'suv', years: yClassic, trims: [{ name: 'XE', driveType: '4WD' }, { name: 'SE Titanium', driveType: '4WD' }, { name: 'LE Platinum', driveType: '4WD' }, { name: 'NISMO', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'nissan-altima', brandId: 'nissan', name: 'Altima', nameAr: 'ألتيما', bodyType: 'sedan', years: yClassic, trims: [{ name: 'S', driveType: 'FWD' }, { name: 'SV', driveType: 'FWD' }, { name: 'SL', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'nissan-z', brandId: 'nissan', name: 'Z Coupe', nameAr: 'Z كوبيه', bodyType: 'coupe', years: [2026, 2025, 2024, 2023], trims: [{ name: 'Sport', driveType: 'RWD' }, { name: 'Performance', driveType: 'RWD' }], colors: COMMON_COLORS },

  // Honda
  { id: 'honda-accord', brandId: 'honda', name: 'Accord', nameAr: 'أكورد', bodyType: 'sedan', years: yClassic, trims: [{ name: 'LX', driveType: 'FWD' }, { name: 'EX', driveType: 'FWD' }, { name: 'Touring Hybrid', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'honda-civic', brandId: 'honda', name: 'Civic', nameAr: 'سيفيك', bodyType: 'sedan', years: yClassic, trims: [{ name: 'Sport', driveType: 'FWD' }, { name: 'RS', driveType: 'FWD' }, { name: 'Type R', driveType: 'FWD' }], colors: COMMON_COLORS },

  // Ford
  { id: 'ford-f150', brandId: 'ford', name: 'F-150', nameAr: 'F-150', bodyType: 'truck', years: yClassic, trims: [{ name: 'XLT', driveType: '4WD' }, { name: 'Lariat', driveType: '4WD' }, { name: 'Platinum', driveType: '4WD' }, { name: 'Raptor', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'ford-taurus', brandId: 'ford', name: 'Taurus', nameAr: 'توروس', bodyType: 'sedan', years: [2026, 2025, 2024, 2023], trims: [{ name: 'Ambiente', driveType: 'FWD' }, { name: 'Trend', driveType: 'FWD' }, { name: 'Titanium', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'ford-mustang', brandId: 'ford', name: 'Mustang', nameAr: 'موستانج', bodyType: 'coupe', years: yClassic, trims: [{ name: 'EcoBoost', driveType: 'RWD' }, { name: 'GT', driveType: 'RWD' }, { name: 'Dark Horse', driveType: 'RWD' }], colors: COMMON_COLORS },

  // Chevrolet
  { id: 'chevy-tahoe', brandId: 'chevrolet', name: 'Tahoe', nameAr: 'تاهو', bodyType: 'suv', years: yClassic, trims: [{ name: 'LS', driveType: '4WD' }, { name: 'LT', driveType: '4WD' }, { name: 'Z71', driveType: '4WD' }, { name: 'RST', driveType: '4WD' }, { name: 'High Country', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'chevy-camaro', brandId: 'chevrolet', name: 'Camaro', nameAr: 'كمارو', bodyType: 'coupe', years: [2024, 2023, 2022, 2021, 2020], trims: [{ name: 'LT', driveType: 'RWD' }, { name: 'SS', driveType: 'RWD' }, { name: 'ZL1', driveType: 'RWD' }], colors: COMMON_COLORS },

  // GMC
  { id: 'gmc-yukon', brandId: 'gmc', name: 'Yukon', nameAr: 'يوكن', bodyType: 'suv', years: yClassic, trims: [{ name: 'SLE', driveType: '4WD' }, { name: 'SLT', driveType: '4WD' }, { name: 'AT4', driveType: '4WD' }, { name: 'Denali', driveType: '4WD' }, { name: 'Denali Ultimate', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'gmc-sierra', brandId: 'gmc', name: 'Sierra 1500', nameAr: 'سييرا 1500', bodyType: 'truck', years: yClassic, trims: [{ name: 'Elevation', driveType: '4WD' }, { name: 'AT4', driveType: '4WD' }, { name: 'Denali', driveType: '4WD' }], colors: COMMON_COLORS },

  // Cadillac
  { id: 'cadillac-escalade', brandId: 'cadillac', name: 'Escalade', nameAr: 'إسكاليد', bodyType: 'suv', years: yRecent, trims: [{ name: 'Luxury', driveType: '4WD' }, { name: 'Sport', driveType: '4WD' }, { name: 'Sport Platinum', driveType: '4WD' }, { name: 'V-Series', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'cadillac-ct5', brandId: 'cadillac', name: 'CT5', nameAr: 'CT5', bodyType: 'sedan', years: yRecent, trims: [{ name: 'Luxury', driveType: 'RWD' }, { name: 'Sport', driveType: 'RWD' }, { name: 'V Blackwing', driveType: 'RWD' }], colors: COMMON_COLORS },

  // Porsche
  { id: 'porsche-911', brandId: 'porsche', name: '911', nameAr: '911', bodyType: 'coupe', years: yClassic, trims: [{ name: 'Carrera', driveType: 'RWD' }, { name: 'Carrera S', driveType: 'RWD' }, { name: 'Turbo S', driveType: 'AWD' }, { name: 'GT3', driveType: 'RWD' }], colors: COMMON_COLORS },
  { id: 'porsche-cayenne', brandId: 'porsche', name: 'Cayenne', nameAr: 'كايين', bodyType: 'suv', years: yRecent, trims: [{ name: 'Base', driveType: 'AWD' }, { name: 'S', driveType: 'AWD' }, { name: 'GTS', driveType: 'AWD' }, { name: 'Turbo GT', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'porsche-taycan', brandId: 'porsche', name: 'Taycan', nameAr: 'تايكان', bodyType: 'electric', years: yRecent, trims: [{ name: 'Base', driveType: 'RWD' }, { name: '4S', driveType: 'AWD' }, { name: 'Turbo', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Audi
  { id: 'audi-a8', brandId: 'audi', name: 'A8', nameAr: 'A8', bodyType: 'sedan', years: yRecent, trims: [{ name: '55 TFSI', driveType: 'quattro' }, { name: 'L 60 TFSI', driveType: 'quattro' }, { name: 'S8', driveType: 'quattro' }], colors: COMMON_COLORS },
  { id: 'audi-q8', brandId: 'audi', name: 'Q8', nameAr: 'Q8', bodyType: 'suv', years: yRecent, trims: [{ name: '55 TFSI', driveType: 'quattro' }, { name: 'SQ8', driveType: 'quattro' }, { name: 'RS Q8', driveType: 'quattro' }], colors: COMMON_COLORS },

  // Volkswagen
  { id: 'vw-touareg', brandId: 'volkswagen', name: 'Touareg', nameAr: 'طوارق', bodyType: 'suv', years: yRecent, trims: [{ name: 'Atmosphere', driveType: '4MOTION' }, { name: 'Elegance', driveType: '4MOTION' }, { name: 'R-Line', driveType: '4MOTION' }], colors: COMMON_COLORS },
  { id: 'vw-golf', brandId: 'volkswagen', name: 'Golf GTI', nameAr: 'جولف GTI', bodyType: 'hatchback', years: yRecent, trims: [{ name: 'GTI', driveType: 'FWD' }, { name: 'R', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Genesis
  { id: 'genesis-g90', brandId: 'genesis', name: 'G90', nameAr: 'G90', bodyType: 'sedan', years: [2026, 2025, 2024, 2023], trims: [{ name: 'Prestige', driveType: 'AWD' }, { name: 'Royal', driveType: 'AWD' }, { name: 'Long Wheelbase', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'genesis-gv80', brandId: 'genesis', name: 'GV80', nameAr: 'GV80', bodyType: 'suv', years: yRecent, trims: [{ name: 'Prestige', driveType: 'AWD' }, { name: 'Royal', driveType: 'AWD' }, { name: 'Coupe', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Tesla
  { id: 'tesla-model-s', brandId: 'tesla', name: 'Model S', nameAr: 'موديل S', bodyType: 'electric', years: yRecent, trims: [{ name: 'Dual Motor', driveType: 'AWD' }, { name: 'Plaid', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'tesla-model-3', brandId: 'tesla', name: 'Model 3', nameAr: 'موديل 3', bodyType: 'electric', years: yRecent, trims: [{ name: 'RWD', driveType: 'RWD' }, { name: 'Long Range', driveType: 'AWD' }, { name: 'Performance', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'tesla-model-y', brandId: 'tesla', name: 'Model Y', nameAr: 'موديل Y', bodyType: 'electric', years: yRecent, trims: [{ name: 'RWD', driveType: 'RWD' }, { name: 'Long Range', driveType: 'AWD' }, { name: 'Performance', driveType: 'AWD' }], colors: COMMON_COLORS },

  // BYD
  { id: 'byd-seal', brandId: 'byd', name: 'Seal', nameAr: 'سيل', bodyType: 'electric', years: [2026, 2025, 2024], trims: [{ name: 'Design', driveType: 'RWD' }, { name: 'Performance', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'byd-han', brandId: 'byd', name: 'Han', nameAr: 'هان', bodyType: 'electric', years: [2026, 2025, 2024, 2023], trims: [{ name: 'Executive', driveType: 'AWD' }, { name: 'Flagship', driveType: 'AWD' }], colors: COMMON_COLORS },

  // MG
  { id: 'mg-7', brandId: 'mg', name: 'MG 7', nameAr: 'MG 7', bodyType: 'sedan', years: [2026, 2025, 2024], trims: [{ name: 'STD', driveType: 'FWD' }, { name: 'COM', driveType: 'FWD' }, { name: 'LUX', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'mg-gt', brandId: 'mg', name: 'MG GT', nameAr: 'MG GT', bodyType: 'sedan', years: [2026, 2025, 2024, 2023, 2022], trims: [{ name: 'STD', driveType: 'FWD' }, { name: 'COM', driveType: 'FWD' }, { name: 'LUX', driveType: 'FWD' }], colors: COMMON_COLORS },

  // Mazda
  { id: 'mazda-6', brandId: 'mazda', name: 'Mazda6', nameAr: 'مازدا 6', bodyType: 'sedan', years: yClassic, trims: [{ name: 'S', driveType: 'FWD' }, { name: 'V', driveType: 'FWD' }, { name: 'Signature', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'mazda-cx90', brandId: 'mazda', name: 'CX-90', nameAr: 'CX-90', bodyType: 'suv', years: [2026, 2025, 2024], trims: [{ name: 'Core', driveType: 'AWD' }, { name: 'Luxury', driveType: 'AWD' }, { name: 'Signature', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Mitsubishi
  { id: 'mitsu-pajero', brandId: 'mitsubishi', name: 'Montero Sport', nameAr: 'مونتيرو سبورت', bodyType: 'suv', years: yRecent, trims: [{ name: 'GLX', driveType: '4WD' }, { name: 'GLS', driveType: '4WD' }, { name: 'GLS High', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'mitsu-outlander', brandId: 'mitsubishi', name: 'Outlander', nameAr: 'أوتلاندر', bodyType: 'suv', years: yRecent, trims: [{ name: 'LL', driveType: '4WD' }, { name: 'ML', driveType: '4WD' }, { name: 'HL Premium', driveType: '4WD' }], colors: COMMON_COLORS },

  // Jeep
  { id: 'jeep-grand-cherokee', brandId: 'jeep', name: 'Grand Cherokee', nameAr: 'جراند شيروكي', bodyType: 'suv', years: yClassic, trims: [{ name: 'Limited', driveType: '4WD' }, { name: 'Overland', driveType: '4WD' }, { name: 'Summit Reserve', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'jeep-wrangler', brandId: 'jeep', name: 'Wrangler', nameAr: 'رانجلر', bodyType: 'suv', years: yClassic, trims: [{ name: 'Sport', driveType: '4WD' }, { name: 'Sahara', driveType: '4WD' }, { name: 'Rubicon', driveType: '4WD' }], colors: COMMON_COLORS },

  // Range Rover
  { id: 'rr-vogue', brandId: 'landrover', name: 'Range Rover', nameAr: 'رينج روفر', bodyType: 'suv', years: yRecent, trims: [{ name: 'SE', driveType: 'AWD' }, { name: 'HSE', driveType: 'AWD' }, { name: 'Autobiography', driveType: 'AWD' }, { name: 'SV', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'rr-defender', brandId: 'landrover', name: 'Defender 110', nameAr: 'ديفندر 110', bodyType: 'suv', years: yRecent, trims: [{ name: 'S', driveType: 'AWD' }, { name: 'X-Dynamic HSE', driveType: 'AWD' }, { name: 'V8', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Dodge
  { id: 'dodge-charger', brandId: 'dodge', name: 'Charger', nameAr: 'تشارجر', bodyType: 'sedan', years: [2026, 2025, 2023, 2022, 2021, 2020], trims: [{ name: 'GT', driveType: 'RWD' }, { name: 'R/T', driveType: 'RWD' }, { name: 'Scat Pack', driveType: 'RWD' }], colors: COMMON_COLORS },
  { id: 'dodge-durango', brandId: 'dodge', name: 'Durango', nameAr: 'دورانجو', bodyType: 'suv', years: yRecent, trims: [{ name: 'GT', driveType: 'AWD' }, { name: 'R/T', driveType: 'AWD' }, { name: 'SRT Hellcat', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Changan
  { id: 'changan-uni-v', brandId: 'changan', name: 'UNI-V', nameAr: 'UNI-V', bodyType: 'sedan', years: [2026, 2025, 2024, 2023], trims: [{ name: 'Elite', driveType: 'FWD' }, { name: 'Sport', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'changan-uni-k', brandId: 'changan', name: 'UNI-K', nameAr: 'UNI-K', bodyType: 'suv', years: [2026, 2025, 2024, 2023], trims: [{ name: 'Elite', driveType: 'AWD' }, { name: 'Luxury', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Geely
  { id: 'geely-monjaro', brandId: 'geely', name: 'Monjaro', nameAr: 'مونجارو', bodyType: 'suv', years: [2026, 2025, 2024, 2023], trims: [{ name: 'GL', driveType: 'AWD' }, { name: 'GK', driveType: 'AWD' }, { name: 'GF+', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'geely-preface', brandId: 'geely', name: 'Preface', nameAr: 'بريفيس', bodyType: 'sedan', years: [2026, 2025, 2024], trims: [{ name: 'GL', driveType: 'FWD' }, { name: 'GF', driveType: 'FWD' }], colors: COMMON_COLORS },
];
