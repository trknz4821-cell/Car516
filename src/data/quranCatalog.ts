/**
 * Authentic licensed Quran recitations catalog (verified live HTTPS MP3 CDN with
 * CORS `*` and `Accept-Ranges: bytes` for seeking and offline downloads).
 */

export interface QuranReciter {
  id: string;
  nameAr: string;
  nameEn: string;
  styleAr: string;
  baseUrl: string;
}

export interface QuranSurah {
  number: number;
  nameAr: string;
  nameEn: string;
  ayahs: number;
  revelation: 'meccan' | 'medinan';
}

export const QURAN_RECITERS: QuranReciter[] = [
  {
    id: 'mishary-alafasy',
    nameAr: 'مشاري راشد العفاسي',
    nameEn: 'Mishary Alafasy',
    styleAr: 'حفص عن عاصم · مرتّل',
    baseUrl: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1',
  },
  {
    id: 'yasser-dosari',
    nameAr: 'ياسر الدوسري',
    nameEn: 'Yasser Al-Dosari',
    styleAr: 'حفص عن عاصم · مرتّل',
    baseUrl: 'https://cdn.mp3quran.net/audio/yasser-dosari/r1',
  },
  {
    id: 'mahmoud-husary',
    nameAr: 'محمود خليل الحصري',
    nameEn: 'Mahmoud Al-Husary',
    styleAr: 'حفص عن عاصم · مرتّل',
    baseUrl: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r1',
  },
];

export function buildQuranSurahUrl(reciterId: string, surahNumber: number): string {
  const reciter = QURAN_RECITERS.find((r) => r.id === reciterId) || QURAN_RECITERS[0];
  const padded = String(Math.max(1, Math.min(114, Math.floor(surahNumber)))).padStart(3, '0');
  return `${reciter.baseUrl}/${padded}.mp3`;
}

export const QURAN_SURAHS: QuranSurah[] = [
  { number: 1, nameAr: 'الفاتحة', nameEn: 'Al-Fatihah', ayahs: 7, revelation: 'meccan' },
  { number: 2, nameAr: 'البقرة', nameEn: 'Al-Baqarah', ayahs: 286, revelation: 'medinan' },
  { number: 3, nameAr: 'آل عمران', nameEn: 'Ali Imran', ayahs: 200, revelation: 'medinan' },
  { number: 4, nameAr: 'النساء', nameEn: 'An-Nisa', ayahs: 176, revelation: 'medinan' },
  { number: 5, nameAr: 'المائدة', nameEn: 'Al-Maidah', ayahs: 120, revelation: 'medinan' },
  { number: 6, nameAr: 'الأنعام', nameEn: 'Al-Anam', ayahs: 165, revelation: 'meccan' },
  { number: 7, nameAr: 'الأعراف', nameEn: 'Al-Araf', ayahs: 206, revelation: 'meccan' },
  { number: 8, nameAr: 'الأنفال', nameEn: 'Al-Anfal', ayahs: 75, revelation: 'medinan' },
  { number: 9, nameAr: 'التوبة', nameEn: 'At-Tawbah', ayahs: 129, revelation: 'medinan' },
  { number: 10, nameAr: 'يونس', nameEn: 'Yunus', ayahs: 109, revelation: 'meccan' },
  { number: 11, nameAr: 'هود', nameEn: 'Hud', ayahs: 123, revelation: 'meccan' },
  { number: 12, nameAr: 'يوسف', nameEn: 'Yusuf', ayahs: 111, revelation: 'meccan' },
  { number: 13, nameAr: 'الرعد', nameEn: 'Ar-Rad', ayahs: 43, revelation: 'medinan' },
  { number: 14, nameAr: 'إبراهيم', nameEn: 'Ibrahim', ayahs: 52, revelation: 'meccan' },
  { number: 15, nameAr: 'الحجر', nameEn: 'Al-Hijr', ayahs: 99, revelation: 'meccan' },
  { number: 16, nameAr: 'النحل', nameEn: 'An-Nahl', ayahs: 128, revelation: 'meccan' },
  { number: 17, nameAr: 'الإسراء', nameEn: 'Al-Isra', ayahs: 111, revelation: 'meccan' },
  { number: 18, nameAr: 'الكهف', nameEn: 'Al-Kahf', ayahs: 110, revelation: 'meccan' },
  { number: 19, nameAr: 'مريم', nameEn: 'Maryam', ayahs: 98, revelation: 'meccan' },
  { number: 20, nameAr: 'طه', nameEn: 'Ta-Ha', ayahs: 135, revelation: 'meccan' },
  { number: 21, nameAr: 'الأنبياء', nameEn: 'Al-Anbiya', ayahs: 112, revelation: 'meccan' },
  { number: 22, nameAr: 'الحج', nameEn: 'Al-Hajj', ayahs: 78, revelation: 'medinan' },
  { number: 23, nameAr: 'المؤمنون', nameEn: 'Al-Muminun', ayahs: 118, revelation: 'meccan' },
  { number: 24, nameAr: 'النور', nameEn: 'An-Nur', ayahs: 64, revelation: 'medinan' },
  { number: 25, nameAr: 'الفرقان', nameEn: 'Al-Furqan', ayahs: 77, revelation: 'meccan' },
  { number: 26, nameAr: 'الشعراء', nameEn: 'Ash-Shuara', ayahs: 227, revelation: 'meccan' },
  { number: 27, nameAr: 'النمل', nameEn: 'An-Naml', ayahs: 93, revelation: 'meccan' },
  { number: 28, nameAr: 'القصص', nameEn: 'Al-Qasas', ayahs: 88, revelation: 'meccan' },
  { number: 29, nameAr: 'العنكبوت', nameEn: 'Al-Ankabut', ayahs: 69, revelation: 'meccan' },
  { number: 30, nameAr: 'الروم', nameEn: 'Ar-Rum', ayahs: 60, revelation: 'meccan' },
  { number: 31, nameAr: 'لقمان', nameEn: 'Luqman', ayahs: 34, revelation: 'meccan' },
  { number: 32, nameAr: 'السجدة', nameEn: 'As-Sajdah', ayahs: 30, revelation: 'meccan' },
  { number: 33, nameAr: 'الأحزاب', nameEn: 'Al-Ahzab', ayahs: 73, revelation: 'medinan' },
  { number: 34, nameAr: 'سبأ', nameEn: 'Saba', ayahs: 54, revelation: 'meccan' },
  { number: 35, nameAr: 'فاطر', nameEn: 'Fatir', ayahs: 45, revelation: 'meccan' },
  { number: 36, nameAr: 'يس', nameEn: 'Ya-Sin', ayahs: 83, revelation: 'meccan' },
  { number: 37, nameAr: 'الصافات', nameEn: 'As-Saffat', ayahs: 182, revelation: 'meccan' },
  { number: 38, nameAr: 'ص', nameEn: 'Sad', ayahs: 88, revelation: 'meccan' },
  { number: 39, nameAr: 'الزمر', nameEn: 'Az-Zumar', ayahs: 75, revelation: 'meccan' },
  { number: 40, nameAr: 'غافر', nameEn: 'Ghafir', ayahs: 85, revelation: 'meccan' },
  { number: 41, nameAr: 'فصلت', nameEn: 'Fussilat', ayahs: 54, revelation: 'meccan' },
  { number: 42, nameAr: 'الشورى', nameEn: 'Ash-Shura', ayahs: 53, revelation: 'meccan' },
  { number: 43, nameAr: 'الزخرف', nameEn: 'Az-Zukhruf', ayahs: 89, revelation: 'meccan' },
  { number: 44, nameAr: 'الدخان', nameEn: 'Ad-Dukhan', ayahs: 59, revelation: 'meccan' },
  { number: 45, nameAr: 'الجاثية', nameEn: 'Al-Jathiyah', ayahs: 37, revelation: 'meccan' },
  { number: 46, nameAr: 'الأحقاف', nameEn: 'Al-Ahqaf', ayahs: 35, revelation: 'meccan' },
  { number: 47, nameAr: 'محمد', nameEn: 'Muhammad', ayahs: 38, revelation: 'medinan' },
  { number: 48, nameAr: 'الفتح', nameEn: 'Al-Fath', ayahs: 29, revelation: 'medinan' },
  { number: 49, nameAr: 'الحجرات', nameEn: 'Al-Hujurat', ayahs: 18, revelation: 'medinan' },
  { number: 50, nameAr: 'ق', nameEn: 'Qaf', ayahs: 45, revelation: 'meccan' },
  { number: 51, nameAr: 'الذاريات', nameEn: 'Adh-Dhariyat', ayahs: 60, revelation: 'meccan' },
  { number: 52, nameAr: 'الطور', nameEn: 'At-Tur', ayahs: 49, revelation: 'meccan' },
  { number: 53, nameAr: 'النجم', nameEn: 'An-Najm', ayahs: 62, revelation: 'meccan' },
  { number: 54, nameAr: 'القمر', nameEn: 'Al-Qamar', ayahs: 55, revelation: 'meccan' },
  { number: 55, nameAr: 'الرحمن', nameEn: 'Ar-Rahman', ayahs: 78, revelation: 'medinan' },
  { number: 56, nameAr: 'الواقعة', nameEn: 'Al-Waqiah', ayahs: 96, revelation: 'meccan' },
  { number: 57, nameAr: 'الحديد', nameEn: 'Al-Hadid', ayahs: 29, revelation: 'medinan' },
  { number: 58, nameAr: 'المجادلة', nameEn: 'Al-Mujadila', ayahs: 22, revelation: 'medinan' },
  { number: 59, nameAr: 'الحشر', nameEn: 'Al-Hashr', ayahs: 24, revelation: 'medinan' },
  { number: 60, nameAr: 'الممتحنة', nameEn: 'Al-Mumtahanah', ayahs: 13, revelation: 'medinan' },
  { number: 61, nameAr: 'الصف', nameEn: 'As-Saf', ayahs: 14, revelation: 'medinan' },
  { number: 62, nameAr: 'الجمعة', nameEn: 'Al-Jumuah', ayahs: 11, revelation: 'medinan' },
  { number: 63, nameAr: 'المنافقون', nameEn: 'Al-Munafiqun', ayahs: 11, revelation: 'medinan' },
  { number: 64, nameAr: 'التغابن', nameEn: 'At-Taghabun', ayahs: 18, revelation: 'medinan' },
  { number: 65, nameAr: 'الطلاق', nameEn: 'At-Talaq', ayahs: 12, revelation: 'medinan' },
  { number: 66, nameAr: 'التحريم', nameEn: 'At-Tahrim', ayahs: 12, revelation: 'medinan' },
  { number: 67, nameAr: 'الملك', nameEn: 'Al-Mulk', ayahs: 30, revelation: 'meccan' },
  { number: 68, nameAr: 'القلم', nameEn: 'Al-Qalam', ayahs: 52, revelation: 'meccan' },
  { number: 69, nameAr: 'الحاقة', nameEn: 'Al-Haqqah', ayahs: 52, revelation: 'meccan' },
  { number: 70, nameAr: 'المعارج', nameEn: 'Al-Maarij', ayahs: 44, revelation: 'meccan' },
  { number: 71, nameAr: 'نوح', nameEn: 'Nuh', ayahs: 28, revelation: 'meccan' },
  { number: 72, nameAr: 'الجن', nameEn: 'Al-Jinn', ayahs: 28, revelation: 'meccan' },
  { number: 73, nameAr: 'المزمل', nameEn: 'Al-Muzzammil', ayahs: 20, revelation: 'meccan' },
  { number: 74, nameAr: 'المدثر', nameEn: 'Al-Muddaththir', ayahs: 56, revelation: 'meccan' },
  { number: 75, nameAr: 'القيامة', nameEn: 'Al-Qiyamah', ayahs: 40, revelation: 'meccan' },
  { number: 76, nameAr: 'الإنسان', nameEn: 'Al-Insan', ayahs: 31, revelation: 'medinan' },
  { number: 77, nameAr: 'المرسلات', nameEn: 'Al-Mursalat', ayahs: 50, revelation: 'meccan' },
  { number: 78, nameAr: 'النبأ', nameEn: 'An-Naba', ayahs: 40, revelation: 'meccan' },
  { number: 79, nameAr: 'النازعات', nameEn: 'An-Naziat', ayahs: 46, revelation: 'meccan' },
  { number: 80, nameAr: 'عبس', nameEn: 'Abasa', ayahs: 42, revelation: 'meccan' },
  { number: 81, nameAr: 'التكوير', nameEn: 'At-Takwir', ayahs: 29, revelation: 'meccan' },
  { number: 82, nameAr: 'الانفطار', nameEn: 'Al-Infitar', ayahs: 19, revelation: 'meccan' },
  { number: 83, nameAr: 'المطففين', nameEn: 'Al-Mutaffifin', ayahs: 36, revelation: 'meccan' },
  { number: 84, nameAr: 'الانشقاق', nameEn: 'Al-Inshiqaq', ayahs: 25, revelation: 'meccan' },
  { number: 85, nameAr: 'البروج', nameEn: 'Al-Buruj', ayahs: 22, revelation: 'meccan' },
  { number: 86, nameAr: 'الطارق', nameEn: 'At-Tariq', ayahs: 17, revelation: 'meccan' },
  { number: 87, nameAr: 'الأعلى', nameEn: 'Al-Ala', ayahs: 19, revelation: 'meccan' },
  { number: 88, nameAr: 'الغاشية', nameEn: 'Al-Ghashiyah', ayahs: 26, revelation: 'meccan' },
  { number: 89, nameAr: 'الفجر', nameEn: 'Al-Fajr', ayahs: 30, revelation: 'meccan' },
  { number: 90, nameAr: 'البلد', nameEn: 'Al-Balad', ayahs: 20, revelation: 'meccan' },
  { number: 91, nameAr: 'الشمس', nameEn: 'Ash-Shams', ayahs: 15, revelation: 'meccan' },
  { number: 92, nameAr: 'الليل', nameEn: 'Al-Layl', ayahs: 21, revelation: 'meccan' },
  { number: 93, nameAr: 'الضحى', nameEn: 'Ad-Duha', ayahs: 11, revelation: 'meccan' },
  { number: 94, nameAr: 'الشرح', nameEn: 'Ash-Sharh', ayahs: 8, revelation: 'meccan' },
  { number: 95, nameAr: 'التين', nameEn: 'At-Tin', ayahs: 8, revelation: 'meccan' },
  { number: 96, nameAr: 'العلق', nameEn: 'Al-Alaq', ayahs: 19, revelation: 'meccan' },
  { number: 97, nameAr: 'القدر', nameEn: 'Al-Qadr', ayahs: 5, revelation: 'meccan' },
  { number: 98, nameAr: 'البينة', nameEn: 'Al-Bayyinah', ayahs: 8, revelation: 'medinan' },
  { number: 99, nameAr: 'الزلزلة', nameEn: 'Az-Zalzalah', ayahs: 8, revelation: 'medinan' },
  { number: 100, nameAr: 'العاديات', nameEn: 'Al-Adiyat', ayahs: 11, revelation: 'meccan' },
  { number: 101, nameAr: 'القارعة', nameEn: 'Al-Qariah', ayahs: 11, revelation: 'meccan' },
  { number: 102, nameAr: 'التكاثر', nameEn: 'At-Takathur', ayahs: 8, revelation: 'meccan' },
  { number: 103, nameAr: 'العصر', nameEn: 'Al-Asr', ayahs: 3, revelation: 'meccan' },
  { number: 104, nameAr: 'الهمزة', nameEn: 'Al-Humazah', ayahs: 9, revelation: 'meccan' },
  { number: 105, nameAr: 'الفيل', nameEn: 'Al-Fil', ayahs: 5, revelation: 'meccan' },
  { number: 106, nameAr: 'قريش', nameEn: 'Quraysh', ayahs: 4, revelation: 'meccan' },
  { number: 107, nameAr: 'الماعون', nameEn: 'Al-Maun', ayahs: 7, revelation: 'meccan' },
  { number: 108, nameAr: 'الكوثر', nameEn: 'Al-Kawthar', ayahs: 3, revelation: 'meccan' },
  { number: 109, nameAr: 'الكافرون', nameEn: 'Al-Kafirun', ayahs: 6, revelation: 'meccan' },
  { number: 110, nameAr: 'النصر', nameEn: 'An-Nasr', ayahs: 3, revelation: 'medinan' },
  { number: 111, nameAr: 'المسد', nameEn: 'Al-Masad', ayahs: 5, revelation: 'meccan' },
  { number: 112, nameAr: 'الإخلاص', nameEn: 'Al-Ikhlas', ayahs: 4, revelation: 'meccan' },
  { number: 113, nameAr: 'الفلق', nameEn: 'Al-Falaq', ayahs: 5, revelation: 'meccan' },
  { number: 114, nameAr: 'الناس', nameEn: 'An-Nas', ayahs: 6, revelation: 'meccan' },
];
