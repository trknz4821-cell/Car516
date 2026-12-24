import { DhikrCategory, DhikrEntry } from '../types/driveos';

export const DHIKR_CATEGORIES: Array<{ id: DhikrCategory | 'all'; labelAr: string; labelEn: string }> = [
  { id: 'all', labelAr: 'الكل', labelEn: 'All' },
  { id: 'morning', labelAr: 'أذكار الصباح', labelEn: 'Morning' },
  { id: 'evening', labelAr: 'أذكار المساء', labelEn: 'Evening' },
  { id: 'tasbeeh', labelAr: 'التسبيح', labelEn: 'Tasbeeh' },
  { id: 'istighfar', labelAr: 'الاستغفار', labelEn: 'Istighfar' },
  { id: 'salawat', labelAr: 'الصلاة على النبي ﷺ', labelEn: 'Salawat' },
  { id: 'general', labelAr: 'أذكار عامة', labelEn: 'General' },
  { id: 'home', labelAr: 'دخول المنزل والخروج', labelEn: 'Home' },
];

export const INITIAL_ADHKAR_LIBRARY: DhikrEntry[] = [
  // Morning
  {
    id: 'm1',
    category: 'morning',
    textAr: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    textEn: 'We have reached the morning and at this very time all sovereignty belongs to Allah, and all praise is for Allah.',
    sourceNote: 'صحيح مسلم',
    sourceNoteEn: 'Sahih Muslim',
  },
  {
    id: 'm2',
    category: 'morning',
    textAr: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.',
    textEn: 'O Allah, by You we enter the morning and by You we enter the evening, by You we live and by You we die, and to You is the resurrection.',
    sourceNote: 'سنن الترمذي (صحيح)',
    sourceNoteEn: 'Jami at-Tirmidhi (Authentic)',
  },
  {
    id: 'm3',
    category: 'morning',
    textAr: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلاَ تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ.',
    textEn: 'O Ever-Living, O Sustainer, in Your mercy I seek relief; rectify all my affairs and do not leave me to myself even for the blink of an eye.',
    sourceNote: 'المستدرك / حسن',
    sourceNoteEn: 'Al-Mustadrak (Hasan)',
  },
  // Evening
  {
    id: 'e1',
    category: 'evening',
    textAr: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    textEn: 'We have reached the evening and all sovereignty belongs to Allah, and all praise is for Allah.',
    sourceNote: 'صحيح مسلم',
    sourceNoteEn: 'Sahih Muslim',
  },
  {
    id: 'e2',
    category: 'evening',
    textAr: 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ.',
    textEn: 'O Allah, by You we enter the evening and by You we enter the morning, by You we live and by You we die, and to You is the final return.',
    sourceNote: 'سنن الترمذي (صحيح)',
    sourceNoteEn: 'Jami at-Tirmidhi (Authentic)',
  },
  {
    id: 'e3',
    category: 'evening',
    textAr: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    textEn: 'I seek refuge in the perfect words of Allah from the evil of what He has created.',
    sourceNote: 'صحيح مسلم',
    sourceNoteEn: 'Sahih Muslim',
    repeatLabel: 'ثلاث مرات',
  },
  // Tasbeeh
  {
    id: 't1',
    category: 'tasbeeh',
    textAr: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ.',
    textEn: 'Glory be to Allah and praise Him; Glory be to Allah the Supreme.',
    sourceNote: 'صحيح البخاري وصحيح مسلم',
    sourceNoteEn: 'Sahih al-Bukhari & Muslim',
  },
  {
    id: 't2',
    category: 'tasbeeh',
    textAr: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
    textEn: 'Glory be to Allah, all praise is for Allah, none has the right to be worshipped except Allah, and Allah is the Greatest.',
    sourceNote: 'صحيح مسلم',
    sourceNoteEn: 'Sahih Muslim',
  },
  {
    id: 't3',
    category: 'tasbeeh',
    textAr: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    textEn: 'None has the right to be worshipped except Allah alone, without partner; to Him belongs sovereignty and praise, and He is over all things competent.',
    sourceNote: 'صحيح البخاري وصحيح مسلم',
    sourceNoteEn: 'Sahih al-Bukhari & Muslim',
  },
  // Istighfar
  {
    id: 'i1',
    category: 'istighfar',
    textAr: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيَّ الْقَيُّومَ وَأَتُوبُ إِلَيْهِ.',
    textEn: 'I seek forgiveness from Allah the Almighty, besides Whom there is no deity, the Ever-Living, the Sustainer, and I repent to Him.',
    sourceNote: 'سنن أبي داود والترمذي',
    sourceNoteEn: 'Abu Dawud & Tirmidhi',
  },
  {
    id: 'i2',
    category: 'istighfar',
    textAr: 'رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ، إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ.',
    textEn: 'My Lord, forgive me and accept my repentance; indeed You are the Accepting of repentance, the Merciful.',
    sourceNote: 'سنن أبي داود (صحيح)',
    sourceNoteEn: 'Abu Dawud (Authentic)',
  },
  {
    id: 'i3',
    category: 'istighfar',
    textAr: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.',
    textEn: 'O Allah, You are my Lord, none has the right to be worshipped except You. You created me and I am Your servant... forgive me, for none forgives sins except You.',
    sourceNote: 'صحيح البخاري (سيد الاستغفار)',
    sourceNoteEn: 'Sahih al-Bukhari (Sayyid al-Istighfar)',
  },
  // Salawat
  {
    id: 's1',
    category: 'salawat',
    textAr: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
    textEn: 'O Allah, send prayers and peace upon our Prophet Muhammad.',
    sourceNote: 'الصلاة على النبي ﷺ',
    sourceNoteEn: 'Sending peace upon the Prophet ﷺ',
  },
  {
    id: 's2',
    category: 'salawat',
    textAr: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ.',
    textEn: 'O Allah, send prayers upon Muhammad and upon the family of Muhammad, as You sent prayers upon Ibrahim and upon the family of Ibrahim; indeed You are Praiseworthy and Glorious.',
    sourceNote: 'صحيح البخاري',
    sourceNoteEn: 'Sahih al-Bukhari',
  },
  // General
  {
    id: 'g1',
    category: 'general',
    textAr: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.',
    textEn: 'There is no power nor strength except through Allah.',
    sourceNote: 'صحيح البخاري وصحيح مسلم',
    sourceNoteEn: 'Sahih al-Bukhari & Muslim',
  },
  {
    id: 'g2',
    category: 'general',
    textAr: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ.',
    textEn: 'Sufficient for us is Allah, and He is the best Disposer of affairs.',
    sourceNote: 'سورة آل عمران: ١٧٣',
    sourceNoteEn: 'Quran 3:173',
  },
  {
    id: 'g3',
    category: 'general',
    textAr: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا.',
    textEn: 'I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad ﷺ as my Prophet.',
    sourceNote: 'سنن أبي داود (صحيح)',
    sourceNoteEn: 'Abu Dawud (Authentic)',
  },
  // Home
  {
    id: 'h1',
    category: 'home',
    textAr: 'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.',
    textEn: 'In the name of Allah, I place my trust in Allah, and there is no power nor strength except through Allah.',
    sourceNote: 'دعاء الخروج من المنزل · سنن أبي داود والترمذي',
    sourceNoteEn: 'Leaving home · Abu Dawud & Tirmidhi',
  },
  {
    id: 'h2',
    category: 'home',
    textAr: 'بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى رَبِّنَا تَوَكَّلْنَا.',
    textEn: 'In the name of Allah we enter, in the name of Allah we leave, and upon our Lord we place our trust.',
    sourceNote: 'دعاء دخول المنزل · سنن أبي داود',
    sourceNoteEn: 'Entering home · Abu Dawud',
  },
];

export const TRAVEL_DUA_AUTHENTIC = {
  titleAr: 'دعاء السفر',
  titleEn: 'Travel Supplication',
  sourceAr: 'صحيح مسلم (كتاب الحج - باب ما يقول إذا ركب إلى سفر)',
  sourceEn: 'Sahih Muslim (Book of Pilgrimage)',
  openingTakbirAr: 'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ',
  fullTextAr:
    'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ. سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ، وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ. اللَّهُمَّ إِنَّا نَسْأَلُكَ فِي سَفَرِنَا هَذَا الْبِرَّ وَالتَّقْوَى، وَمِنَ الْعَمَلِ مَا تَرْضَى، اللَّهُمَّ هَوِّنْ عَلَيْنَا سَفَرَنَا هَذَا وَاطْوِ عَنَّا بُعْدَهُ، اللَّهُمَّ أَنْتَ الصَّاحِبُ فِي السَّفَرِ، وَالْخَلِيفَةُ فِي الْأَهْلِ، اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ وَعْثَاءِ السَّفَرِ، وَكَآبَةِ الْمَنْظَرِ، وَسُوءِ الْمُنْقَلَبِ فِي الْمَالِ وَالْأَهْلِ.',
  returnTextAr:
    'آيِبُونَ، تَائِبُونَ، عَابِدُونَ، لِرَبِّنَا حَامِدُونَ.',
  transliterationEn:
    'Allahu Akbar, Allahu Akbar, Allahu Akbar. Subhanal-ladhi sakhkhara lana hadha wa ma kunna lahu muqrinin, wa inna ila Rabbina lamunqalibun. Allahumma inna nas’aluka fi safarina hadhal-birra wat-taqwa, wa minal-‘amali ma tarda. Allahumma hawwin ‘alayna safarana hadha watwi ‘anna bu‘dah. Allahumma antas-sahibu fis-safari, wal-khalifatu fil-ahl. Allahumma inni a‘udhu bika min wa‘tha’is-safar, wa ka’abatil-manzar, wa su’il-munqalabi fil-mali wal-ahl.',
  meaningEn:
    'Allah is the Greatest (three times). Glory be to Him Who has subjected this to us, and we could never have done so on our own, and to our Lord we will surely return. O Allah, we ask You on this journey of ours for righteousness, piety, and deeds that please You. O Allah, lighten this journey for us and shorten its distance. O Allah, You are the Companion on the journey and the Guardian over the family. O Allah, I seek refuge in You from the hardships of travel, from beholding distress, and from an ill return regarding wealth and family.',
};
