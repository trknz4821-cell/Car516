import { CarBodyType, CarBrand, CarColorOption, CarModel } from '../types/driveos';

export const CAR_ASSETS = {
  heroCockpit: '/src/assets/images/hero_cockpit_1798125899693.jpg',
  sedanCategory: '/src/assets/images/car_sedan_luxury_1798125899052.jpg',
  suvCategory: '/src/assets/images/car_suv_prestige_1798125900256.jpg',
  coupeCategory: '/src/assets/images/car_sports_coupe_1798125899799.jpg',
  rearSedan: '/src/assets/images/rear_sedan_studio_1798135091808.jpg',
  rearSuv: '/src/assets/images/rear_suv_clean_1798135105282.jpg',
  rearCoupe: '/src/assets/images/rear_coupe_studio_1798135092023.jpg',
  rearTruck: '/src/assets/images/rear_truck_clean_1798135106610.jpg',
  carbonWallpaper: '/src/assets/images/theme_wallpaper_carbon_1798125900863.jpg',
  horizonWallpaper: '/src/assets/images/theme_wallpaper_horizon_1798125901927.jpg',
};

export function getRearViewAssetForBody(bodyType: CarBodyType): string {
  if (bodyType === 'suv') return CAR_ASSETS.rearSuv;
  if (bodyType === 'coupe' || bodyType === 'electric') return CAR_ASSETS.rearCoupe;
  if (bodyType === 'truck') return CAR_ASSETS.rearTruck;
  return CAR_ASSETS.rearSedan;
}

const rangeYears = (from: number, to: number): number[] => {
  const out: number[] = [];
  for (let y = to; y >= from; y--) out.push(y);
  return out;
};

const COMMON_COLORS: CarColorOption[] = [
  { id: 'obsidian-black', nameAr: 'أسود أوبسيديان', nameEn: 'Obsidian Black', hex: '#14171D' },
  { id: 'pearl-white', nameAr: 'أبيض لؤلؤي', nameEn: 'Pearl White', hex: '#EAECEF' },
  { id: 'titanium-silver', nameAr: 'فضي تيتانيوم', nameEn: 'Titanium Silver', hex: '#9DA5B2' },
  { id: 'graphite-gray', nameAr: 'رمادي جرافيت', nameEn: 'Graphite Gray', hex: '#4B525E' },
  { id: 'sapphire-blue', nameAr: 'أزرق ياقوتي', nameEn: 'Sapphire Blue', hex: '#1E3A5F' },
  { id: 'crimson-red', nameAr: 'أحمر عنابي', nameEn: 'Crimson Red', hex: '#7F1D1D' },
  { id: 'emerald-green', nameAr: 'أخضر زمردي', nameEn: 'Emerald Green', hex: '#14532D' },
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

export const CAR_MODELS: CarModel[] = [
  // Toyota (1998–2026 classic & modern)
  { id: 'toyota-camry', brandId: 'toyota', name: 'Camry', nameAr: 'كامري', bodyType: 'sedan', years: rangeYears(1998, 2026), trims: [{ name: 'GL / LE', driveType: 'FWD' }, { name: 'GLX / SE', driveType: 'FWD' }, { name: 'XLE / GLE', driveType: 'FWD' }, { name: 'Grande / Lumiere', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'toyota-corolla', brandId: 'toyota', name: 'Corolla', nameAr: 'كورولا', bodyType: 'sedan', years: rangeYears(1998, 2026), trims: [{ name: 'XLI', driveType: 'FWD' }, { name: 'GLI', driveType: 'FWD' }, { name: 'Hybrid XLI', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'toyota-avalon', brandId: 'toyota', name: 'Avalon', nameAr: 'أفالون', bodyType: 'sedan', years: rangeYears(2000, 2022), trims: [{ name: 'XLE', driveType: 'FWD' }, { name: 'Touring', driveType: 'FWD' }, { name: 'Limited', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'toyota-lc', brandId: 'toyota', name: 'Land Cruiser', nameAr: 'لاندكروزر', bodyType: 'suv', years: rangeYears(1998, 2026), trims: [{ name: 'G', driveType: '4WD' }, { name: 'GXR', driveType: '4WD' }, { name: 'VXR', driveType: '4WD' }, { name: 'GR-Sport', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'toyota-prado', brandId: 'toyota', name: 'Land Cruiser Prado', nameAr: 'برادو', bodyType: 'suv', years: rangeYears(2003, 2026), trims: [{ name: 'TXL', driveType: '4WD' }, { name: 'VX', driveType: '4WD' }, { name: 'First Edition', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'toyota-hilux', brandId: 'toyota', name: 'Hilux', nameAr: 'هايلكس', bodyType: 'truck', years: rangeYears(2000, 2026), trims: [{ name: 'GL', driveType: 'RWD' }, { name: 'GLX', driveType: '4WD' }, { name: 'Adventure', driveType: '4WD' }, { name: 'GR-Sport', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'toyota-fj', brandId: 'toyota', name: 'FJ Cruiser', nameAr: 'إف جيه كروزر', bodyType: 'suv', years: rangeYears(2007, 2023), trims: [{ name: 'FJ1', driveType: '4WD' }, { name: 'FJ2', driveType: '4WD' }, { name: 'Final Edition', driveType: '4WD' }], colors: COMMON_COLORS },

  // Lexus (1995–2026)
  { id: 'lexus-ls', brandId: 'lexus', name: 'LS 400 / 430 / 460 / 500', nameAr: 'لكزس LS', bodyType: 'sedan', years: rangeYears(1995, 2026), trims: [{ name: 'Standard', driveType: 'RWD' }, { name: 'F Sport', driveType: 'RWD' }, { name: 'Executive / VIP', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'lexus-es', brandId: 'lexus', name: 'ES 300 / 330 / 350', nameAr: 'لكزس ES', bodyType: 'sedan', years: rangeYears(2000, 2026), trims: [{ name: 'AA Elegant', driveType: 'FWD' }, { name: 'BB Excellence', driveType: 'FWD' }, { name: 'CC Elite', driveType: 'FWD' }, { name: 'F Sport', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'lexus-lx', brandId: 'lexus', name: 'LX 470 / 570 / 600', nameAr: 'لكزس LX', bodyType: 'suv', years: rangeYears(1998, 2026), trims: [{ name: 'Signature', driveType: '4WD' }, { name: 'S / Sport', driveType: '4WD' }, { name: 'VIP', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'lexus-gs', brandId: 'lexus', name: 'GS 300 / 350 / 430', nameAr: 'لكزس GS', bodyType: 'sedan', years: rangeYears(1998, 2020), trims: [{ name: 'Luxury', driveType: 'RWD' }, { name: 'F Sport', driveType: 'RWD' }], colors: COMMON_COLORS },
  { id: 'lexus-rx', brandId: 'lexus', name: 'RX 350', nameAr: 'RX 350', bodyType: 'suv', years: rangeYears(2004, 2026), trims: [{ name: 'AA Elegant', driveType: 'AWD' }, { name: 'F Sport', driveType: 'AWD' }, { name: '500h', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Mercedes-Benz (1995–2026)
  { id: 'mb-s-class', brandId: 'mercedes', name: 'S-Class', nameAr: 'الفئة S', bodyType: 'sedan', years: rangeYears(1995, 2026), trims: [{ name: 'S 350 / S 450', driveType: 'RWD / AWD' }, { name: 'S 500 4MATIC', driveType: 'AWD' }, { name: 'S 580 / S 600', driveType: 'AWD' }, { name: 'AMG S 63 / Maybach', driveType: 'AWD' }], colors: COMMON_COLORS, representativeImage: CAR_ASSETS.rearSedan, isRepresentativeImage: true },
  { id: 'mb-e-class', brandId: 'mercedes', name: 'E-Class', nameAr: 'الفئة E', bodyType: 'sedan', years: rangeYears(1996, 2026), trims: [{ name: 'E 200 / E 240', driveType: 'RWD' }, { name: 'E 300 / E 350', driveType: 'RWD' }, { name: 'E 500 / AMG Line', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'mb-c-class', brandId: 'mercedes', name: 'C-Class', nameAr: 'الفئة C', bodyType: 'sedan', years: rangeYears(1997, 2026), trims: [{ name: 'C 180 / C 200', driveType: 'RWD' }, { name: 'C 300', driveType: 'RWD' }, { name: 'AMG C 43 / C 63', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'mb-g-class', brandId: 'mercedes', name: 'G-Class', nameAr: 'الفئة G', bodyType: 'suv', years: rangeYears(2000, 2026), trims: [{ name: 'G 500', driveType: 'AWD' }, { name: 'AMG G 55 / G 63', driveType: 'AWD' }, { name: 'G 580 EQ', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'mb-gle', brandId: 'mercedes', name: 'GLE / ML-Class', nameAr: 'GLE / ML', bodyType: 'suv', years: rangeYears(2000, 2026), trims: [{ name: 'ML 350 / GLE 450', driveType: 'AWD' }, { name: 'AMG 53 / 63 S', driveType: 'AWD' }], colors: COMMON_COLORS },

  // BMW (1995–2026)
  { id: 'bmw-7', brandId: 'bmw', name: '7 Series', nameAr: 'الفئة 7', bodyType: 'sedan', years: rangeYears(1995, 2026), trims: [{ name: '730i / 735i', driveType: 'RWD' }, { name: '740i / 750i', driveType: 'RWD' }, { name: '760i xDrive / i7', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'bmw-5', brandId: 'bmw', name: '5 Series', nameAr: 'الفئة 5', bodyType: 'sedan', years: rangeYears(1996, 2026), trims: [{ name: '520i / 525i', driveType: 'RWD' }, { name: '530i / 540i', driveType: 'RWD' }, { name: 'M5 / i5 M60', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'bmw-3', brandId: 'bmw', name: '3 Series', nameAr: 'الفئة 3', bodyType: 'sedan', years: rangeYears(1999, 2026), trims: [{ name: '318i / 320i', driveType: 'RWD' }, { name: '330i', driveType: 'RWD' }, { name: 'M340i / M3', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'bmw-m4', brandId: 'bmw', name: 'M4 / 4 Series Coupe', nameAr: 'M4 كوبيه', bodyType: 'coupe', years: rangeYears(2014, 2026), trims: [{ name: '420i / 430i', driveType: 'RWD' }, { name: 'M4 Competition', driveType: 'RWD / AWD' }], colors: COMMON_COLORS, representativeImage: CAR_ASSETS.rearCoupe, isRepresentativeImage: true },
  { id: 'bmw-x5', brandId: 'bmw', name: 'X5', nameAr: 'X5', bodyType: 'suv', years: rangeYears(2000, 2026), trims: [{ name: 'xDrive35i / 40i', driveType: 'AWD' }, { name: 'M50i / M60i', driveType: 'AWD' }, { name: 'X5 M', driveType: 'AWD' }], colors: COMMON_COLORS, representativeImage: CAR_ASSETS.rearSuv, isRepresentativeImage: true },

  // Hyundai (2000–2026)
  { id: 'hyundai-sonata', brandId: 'hyundai', name: 'Sonata', nameAr: 'سوناتا', bodyType: 'sedan', years: rangeYears(2000, 2026), trims: [{ name: 'GL / Smart', driveType: 'FWD' }, { name: 'GLS / Comfort', driveType: 'FWD' }, { name: 'Premium / Limited', driveType: 'FWD' }, { name: 'N Line', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'hyundai-elantra', brandId: 'hyundai', name: 'Elantra', nameAr: 'إلنترا', bodyType: 'sedan', years: rangeYears(2000, 2026), trims: [{ name: 'Fleet / Smart', driveType: 'FWD' }, { name: 'Comfort', driveType: 'FWD' }, { name: 'N Line', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'hyundai-azera', brandId: 'hyundai', name: 'Azera / Grandeur', nameAr: 'أزيرا', bodyType: 'sedan', years: rangeYears(2006, 2026), trims: [{ name: 'Classic', driveType: 'FWD' }, { name: 'Exclusive', driveType: 'FWD' }, { name: 'Calligraphy', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'hyundai-palisade', brandId: 'hyundai', name: 'Palisade', nameAr: 'باليسيد', bodyType: 'suv', years: rangeYears(2020, 2026), trims: [{ name: 'Smart', driveType: 'AWD' }, { name: 'Comfort', driveType: 'AWD' }, { name: 'Calligraphy', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Kia (2006–2026)
  { id: 'kia-optima', brandId: 'kia', name: 'Optima / K5', nameAr: 'أوبتيما / K5', bodyType: 'sedan', years: rangeYears(2006, 2026), trims: [{ name: 'LX', driveType: 'FWD' }, { name: 'EX', driveType: 'FWD' }, { name: 'GT-Line', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'kia-cadenza', brandId: 'kia', name: 'Cadenza / K8', nameAr: 'كادينزا / K8', bodyType: 'sedan', years: rangeYears(2010, 2026), trims: [{ name: 'LX', driveType: 'FWD' }, { name: 'EX', driveType: 'FWD' }, { name: 'Signature', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'kia-telluride', brandId: 'kia', name: 'Telluride', nameAr: 'تيلورايد', bodyType: 'suv', years: rangeYears(2020, 2026), trims: [{ name: 'LX', driveType: 'AWD' }, { name: 'SX', driveType: 'AWD' }, { name: 'X-Pro', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Nissan (1998–2026)
  { id: 'nissan-patrol', brandId: 'nissan', name: 'Patrol', nameAr: 'باترول', bodyType: 'suv', years: rangeYears(1998, 2026), trims: [{ name: 'Safari / XE', driveType: '4WD' }, { name: 'SE Titanium', driveType: '4WD' }, { name: 'LE Platinum', driveType: '4WD' }, { name: 'NISMO', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'nissan-altima', brandId: 'nissan', name: 'Altima', nameAr: 'ألتيما', bodyType: 'sedan', years: rangeYears(2002, 2026), trims: [{ name: 'S', driveType: 'FWD' }, { name: 'SV', driveType: 'FWD' }, { name: 'SL', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'nissan-maxima', brandId: 'nissan', name: 'Maxima', nameAr: 'ماكسيما', bodyType: 'sedan', years: rangeYears(2000, 2023), trims: [{ name: 'S', driveType: 'FWD' }, { name: 'SV', driveType: 'FWD' }, { name: 'SR', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'nissan-z', brandId: 'nissan', name: '350Z / 370Z / Z Coupe', nameAr: 'Z كوبيه', bodyType: 'coupe', years: rangeYears(2003, 2026), trims: [{ name: 'Sport', driveType: 'RWD' }, { name: 'Performance / NISMO', driveType: 'RWD' }], colors: COMMON_COLORS },

  // Honda (1998–2026)
  { id: 'honda-accord', brandId: 'honda', name: 'Accord', nameAr: 'أكورد', bodyType: 'sedan', years: rangeYears(1998, 2026), trims: [{ name: 'DX / LX', driveType: 'FWD' }, { name: 'EX / Sport', driveType: 'FWD' }, { name: 'Touring Hybrid', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'honda-civic', brandId: 'honda', name: 'Civic', nameAr: 'سيفيك', bodyType: 'sedan', years: rangeYears(1998, 2026), trims: [{ name: 'LX / Sport', driveType: 'FWD' }, { name: 'RS', driveType: 'FWD' }, { name: 'Type R', driveType: 'FWD' }], colors: COMMON_COLORS },

  // Ford (1998–2026)
  { id: 'ford-crown-vic', brandId: 'ford', name: 'Crown Victoria', nameAr: 'كراون فكتوريا', bodyType: 'sedan', years: rangeYears(1998, 2011), trims: [{ name: 'Standard', driveType: 'RWD' }, { name: 'LX', driveType: 'RWD' }, { name: 'Police Interceptor', driveType: 'RWD' }], colors: COMMON_COLORS },
  { id: 'ford-f150', brandId: 'ford', name: 'F-150', nameAr: 'F-150', bodyType: 'truck', years: rangeYears(2000, 2026), trims: [{ name: 'XLT', driveType: '4WD' }, { name: 'Lariat', driveType: '4WD' }, { name: 'Platinum', driveType: '4WD' }, { name: 'Raptor', driveType: '4WD' }], colors: COMMON_COLORS, representativeImage: CAR_ASSETS.rearTruck, isRepresentativeImage: true },
  { id: 'ford-taurus', brandId: 'ford', name: 'Taurus', nameAr: 'توروس', bodyType: 'sedan', years: rangeYears(2010, 2026), trims: [{ name: 'SE / Ambiente', driveType: 'FWD' }, { name: 'SEL / Trend', driveType: 'FWD' }, { name: 'SHO / Titanium', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'ford-mustang', brandId: 'ford', name: 'Mustang', nameAr: 'موستانج', bodyType: 'coupe', years: rangeYears(2000, 2026), trims: [{ name: 'V6 / EcoBoost', driveType: 'RWD' }, { name: 'GT', driveType: 'RWD' }, { name: 'Shelby / Dark Horse', driveType: 'RWD' }], colors: COMMON_COLORS },

  // Chevrolet (2000–2026)
  { id: 'chevy-caprice', brandId: 'chevrolet', name: 'Caprice', nameAr: 'كابرس', bodyType: 'sedan', years: rangeYears(2000, 2017), trims: [{ name: 'LS', driveType: 'RWD' }, { name: 'LTZ', driveType: 'RWD' }, { name: 'SS / Royale', driveType: 'RWD' }], colors: COMMON_COLORS },
  { id: 'chevy-tahoe', brandId: 'chevrolet', name: 'Tahoe', nameAr: 'تاهو', bodyType: 'suv', years: rangeYears(2000, 2026), trims: [{ name: 'LS', driveType: '4WD' }, { name: 'LT', driveType: '4WD' }, { name: 'Z71', driveType: '4WD' }, { name: 'High Country', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'chevy-camaro', brandId: 'chevrolet', name: 'Camaro', nameAr: 'كمارو', bodyType: 'coupe', years: rangeYears(2010, 2024), trims: [{ name: 'LT', driveType: 'RWD' }, { name: 'SS', driveType: 'RWD' }, { name: 'ZL1', driveType: 'RWD' }], colors: COMMON_COLORS },

  // GMC (2000–2026)
  { id: 'gmc-yukon', brandId: 'gmc', name: 'Yukon', nameAr: 'يوكن', bodyType: 'suv', years: rangeYears(2000, 2026), trims: [{ name: 'SLE', driveType: '4WD' }, { name: 'SLT', driveType: '4WD' }, { name: 'AT4', driveType: '4WD' }, { name: 'Denali', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'gmc-sierra', brandId: 'gmc', name: 'Sierra 1500', nameAr: 'سييرا 1500', bodyType: 'truck', years: rangeYears(2000, 2026), trims: [{ name: 'Elevation', driveType: '4WD' }, { name: 'AT4', driveType: '4WD' }, { name: 'Denali', driveType: '4WD' }], colors: COMMON_COLORS },

  // Cadillac (2002–2026)
  { id: 'cadillac-escalade', brandId: 'cadillac', name: 'Escalade', nameAr: 'إسكاليد', bodyType: 'suv', years: rangeYears(2002, 2026), trims: [{ name: 'Luxury', driveType: '4WD' }, { name: 'Sport Platinum', driveType: '4WD' }, { name: 'V-Series', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'cadillac-ct5', brandId: 'cadillac', name: 'CTS / CT5', nameAr: 'CTS / CT5', bodyType: 'sedan', years: rangeYears(2003, 2026), trims: [{ name: 'Luxury', driveType: 'RWD' }, { name: 'Sport', driveType: 'RWD' }, { name: 'V Blackwing', driveType: 'RWD' }], colors: COMMON_COLORS },

  // Porsche (1999–2026)
  { id: 'porsche-911', brandId: 'porsche', name: '911', nameAr: '911', bodyType: 'coupe', years: rangeYears(1999, 2026), trims: [{ name: 'Carrera', driveType: 'RWD' }, { name: 'Carrera S', driveType: 'RWD' }, { name: 'Turbo S', driveType: 'AWD' }, { name: 'GT3', driveType: 'RWD' }], colors: COMMON_COLORS },
  { id: 'porsche-cayenne', brandId: 'porsche', name: 'Cayenne', nameAr: 'كايين', bodyType: 'suv', years: rangeYears(2003, 2026), trims: [{ name: 'Base', driveType: 'AWD' }, { name: 'S / GTS', driveType: 'AWD' }, { name: 'Turbo GT', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'porsche-taycan', brandId: 'porsche', name: 'Taycan', nameAr: 'تايكان', bodyType: 'electric', years: rangeYears(2020, 2026), trims: [{ name: 'Base', driveType: 'RWD' }, { name: '4S', driveType: 'AWD' }, { name: 'Turbo', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Audi
  { id: 'audi-a8', brandId: 'audi', name: 'A8', nameAr: 'A8', bodyType: 'sedan', years: rangeYears(2000, 2026), trims: [{ name: '4.2 / 55 TFSI', driveType: 'quattro' }, { name: 'L 60 TFSI', driveType: 'quattro' }, { name: 'S8', driveType: 'quattro' }], colors: COMMON_COLORS },
  { id: 'audi-q8', brandId: 'audi', name: 'Q7 / Q8', nameAr: 'Q7 / Q8', bodyType: 'suv', years: rangeYears(2007, 2026), trims: [{ name: '55 TFSI', driveType: 'quattro' }, { name: 'SQ8', driveType: 'quattro' }, { name: 'RS Q8', driveType: 'quattro' }], colors: COMMON_COLORS },

  // Volkswagen
  { id: 'vw-touareg', brandId: 'volkswagen', name: 'Touareg', nameAr: 'طوارق', bodyType: 'suv', years: rangeYears(2004, 2026), trims: [{ name: 'Atmosphere', driveType: '4MOTION' }, { name: 'Elegance', driveType: '4MOTION' }, { name: 'R-Line', driveType: '4MOTION' }], colors: COMMON_COLORS },
  { id: 'vw-golf', brandId: 'volkswagen', name: 'Golf GTI', nameAr: 'جولف GTI', bodyType: 'hatchback', years: rangeYears(2000, 2026), trims: [{ name: 'GTI', driveType: 'FWD' }, { name: 'R', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Genesis
  { id: 'genesis-g90', brandId: 'genesis', name: 'G90', nameAr: 'G90', bodyType: 'sedan', years: rangeYears(2017, 2026), trims: [{ name: 'Prestige', driveType: 'AWD' }, { name: 'Royal', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'genesis-gv80', brandId: 'genesis', name: 'GV80', nameAr: 'GV80', bodyType: 'suv', years: rangeYears(2021, 2026), trims: [{ name: 'Prestige', driveType: 'AWD' }, { name: 'Royal', driveType: 'AWD' }], colors: COMMON_COLORS },

  // Tesla
  { id: 'tesla-model-s', brandId: 'tesla', name: 'Model S', nameAr: 'موديل S', bodyType: 'electric', years: rangeYears(2013, 2026), trims: [{ name: 'Dual Motor', driveType: 'AWD' }, { name: 'Plaid', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'tesla-model-3', brandId: 'tesla', name: 'Model 3', nameAr: 'موديل 3', bodyType: 'electric', years: rangeYears(2018, 2026), trims: [{ name: 'RWD', driveType: 'RWD' }, { name: 'Long Range', driveType: 'AWD' }, { name: 'Performance', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'tesla-model-y', brandId: 'tesla', name: 'Model Y', nameAr: 'موديل Y', bodyType: 'electric', years: rangeYears(2020, 2026), trims: [{ name: 'RWD', driveType: 'RWD' }, { name: 'Long Range', driveType: 'AWD' }, { name: 'Performance', driveType: 'AWD' }], colors: COMMON_COLORS },

  // BYD / MG / Mazda / Mitsubishi / Jeep / Range Rover / Dodge / Changan / Geely
  { id: 'byd-seal', brandId: 'byd', name: 'Seal', nameAr: 'سيل', bodyType: 'electric', years: rangeYears(2024, 2026), trims: [{ name: 'Design', driveType: 'RWD' }, { name: 'Performance', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'byd-han', brandId: 'byd', name: 'Han', nameAr: 'هان', bodyType: 'electric', years: rangeYears(2023, 2026), trims: [{ name: 'Executive', driveType: 'AWD' }, { name: 'Flagship', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'mg-7', brandId: 'mg', name: 'MG 7', nameAr: 'MG 7', bodyType: 'sedan', years: rangeYears(2024, 2026), trims: [{ name: 'STD', driveType: 'FWD' }, { name: 'COM', driveType: 'FWD' }, { name: 'LUX', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'mg-gt', brandId: 'mg', name: 'MG GT', nameAr: 'MG GT', bodyType: 'sedan', years: rangeYears(2022, 2026), trims: [{ name: 'STD', driveType: 'FWD' }, { name: 'COM', driveType: 'FWD' }, { name: 'LUX', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'mazda-6', brandId: 'mazda', name: 'Mazda6', nameAr: 'مازدا 6', bodyType: 'sedan', years: rangeYears(2003, 2026), trims: [{ name: 'S', driveType: 'FWD' }, { name: 'V', driveType: 'FWD' }, { name: 'Signature', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'mazda-cx90', brandId: 'mazda', name: 'CX-90', nameAr: 'CX-90', bodyType: 'suv', years: rangeYears(2024, 2026), trims: [{ name: 'Core', driveType: 'AWD' }, { name: 'Luxury', driveType: 'AWD' }, { name: 'Signature', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'mitsu-pajero', brandId: 'mitsubishi', name: 'Pajero / Montero', nameAr: 'باجيرو / مونتيرو', bodyType: 'suv', years: rangeYears(2000, 2026), trims: [{ name: 'GLX', driveType: '4WD' }, { name: 'GLS', driveType: '4WD' }, { name: 'GLS High', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'jeep-grand-cherokee', brandId: 'jeep', name: 'Grand Cherokee', nameAr: 'جراند شيروكي', bodyType: 'suv', years: rangeYears(1999, 2026), trims: [{ name: 'Laredo', driveType: '4WD' }, { name: 'Limited', driveType: '4WD' }, { name: 'Summit / SRT', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'jeep-wrangler', brandId: 'jeep', name: 'Wrangler', nameAr: 'رانجلر', bodyType: 'suv', years: rangeYears(2000, 2026), trims: [{ name: 'Sport', driveType: '4WD' }, { name: 'Sahara', driveType: '4WD' }, { name: 'Rubicon', driveType: '4WD' }], colors: COMMON_COLORS },
  { id: 'rr-vogue', brandId: 'landrover', name: 'Range Rover', nameAr: 'رينج روفر', bodyType: 'suv', years: rangeYears(2002, 2026), trims: [{ name: 'SE', driveType: 'AWD' }, { name: 'HSE', driveType: 'AWD' }, { name: 'Autobiography', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'rr-defender', brandId: 'landrover', name: 'Defender 110', nameAr: 'ديفندر 110', bodyType: 'suv', years: rangeYears(2020, 2026), trims: [{ name: 'S', driveType: 'AWD' }, { name: 'HSE', driveType: 'AWD' }, { name: 'V8', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'dodge-charger', brandId: 'dodge', name: 'Charger', nameAr: 'تشارجر', bodyType: 'sedan', years: rangeYears(2006, 2026), trims: [{ name: 'SXT / GT', driveType: 'RWD' }, { name: 'R/T', driveType: 'RWD' }, { name: 'SRT / Hellcat', driveType: 'RWD' }], colors: COMMON_COLORS },
  { id: 'dodge-durango', brandId: 'dodge', name: 'Durango', nameAr: 'دورانجو', bodyType: 'suv', years: rangeYears(2004, 2026), trims: [{ name: 'GT', driveType: 'AWD' }, { name: 'R/T', driveType: 'AWD' }, { name: 'SRT Hellcat', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'changan-uni-v', brandId: 'changan', name: 'UNI-V', nameAr: 'UNI-V', bodyType: 'sedan', years: rangeYears(2023, 2026), trims: [{ name: 'Elite', driveType: 'FWD' }, { name: 'Sport', driveType: 'FWD' }], colors: COMMON_COLORS },
  { id: 'changan-uni-k', brandId: 'changan', name: 'UNI-K', nameAr: 'UNI-K', bodyType: 'suv', years: rangeYears(2023, 2026), trims: [{ name: 'Elite', driveType: 'AWD' }, { name: 'Luxury', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'geely-monjaro', brandId: 'geely', name: 'Monjaro', nameAr: 'مونجارو', bodyType: 'suv', years: rangeYears(2023, 2026), trims: [{ name: 'GL', driveType: 'AWD' }, { name: 'GK', driveType: 'AWD' }, { name: 'GF+', driveType: 'AWD' }], colors: COMMON_COLORS },
  { id: 'geely-preface', brandId: 'geely', name: 'Preface', nameAr: 'بريفيس', bodyType: 'sedan', years: rangeYears(2024, 2026), trims: [{ name: 'GL', driveType: 'FWD' }, { name: 'GF', driveType: 'FWD' }], colors: COMMON_COLORS },
];
