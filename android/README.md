# DRIVE OS — مشروع Android الأصلي (مربوط تلقائياً بالموقع)

هذا المجلد يحتوي على مشروع Android الأصلي الكامل المرتبط مباشرة بحزمة الموقع (`dist/`).

- **Package Name:** `com.driveos.launcher` (مطابق تماماً للنسخة المنشورة لضمان التحديث فوقها دون فقد البيانات)
- **الإصدار المُعدّ:** `v2.1.0` (`versionCode: 10`) — أعلى من النسخة الحالية (`v2.0.1` / `versionCode: 9`)
- **التوافق:** `minSdk 21` (Android 5.0+) حتى `targetSdk 34` (Android 14) + دعم Android TV (`LEANBACK_LAUNCHER`) + العمل كـ Home Launcher للشاشة.
- **مجلد الويب المتزامن:** `android/app/src/main/assets/www/` (يُحدَّث تلقائياً بأمر `npm run android:sync`).

## مواصفات مفتاح التوقيع الأصلي المطلوب (لا تنشئ مفتاحاً جديداً ولا ترسله في المحادثة)
لضمان تحديث النسخة المثبتة `v2.0.1` دون ظهور خطأ `INSTALL_FAILED_UPDATE_INCOMPATIBLE` ودون حذف بيانات المستخدم، يجب التوقيع **بنفس المفتاح الأصلي تماماً**:
- **Subject / Issuer:** `C=SA, ST=Riyadh, L=Riyadh, O=DRIVE OS, OU=Automotive, CN=DRIVE OS`
- **Serial:** `C25189BE68F6B9DC`
- **Key:** `2048-bit RSA` (`sha256WithRSAEncryption`)
- **Validity:** `Dec 25 2026 – May 12 2054`
- **Certificate SHA-256 Fingerprint:**
  `D0:26:B0:68:35:B9:29:D4:F0:A5:E4:0A:30:FE:C1:B4:76:EB:12:92:C9:EE:6F:3E:D1:D1:78:8D:AB:77:D5:8D`

> **خطوات آمنة لاستعادة المفتاح الأصلي (لا ترسل الملف أو كلمة المرور في أي محادثة):**
> 1. ابحث في جهاز المطور أو السحابة التي أُنشئت منها نسخة `v2.0.1` بتاريخ **25–27 ديسمبر 2026** عن ملفات بامتداد `.jks` أو `.keystore` أو `key.properties` / `keystore.properties`.
> 2. إن كان الإصدار السابق بُني عبر CI/CD (مثل GitHub Actions أو Codemagic أو Bitrise)، افحص أسرار المستودع أو مدير كلمات المرور.
> 3. تحقّق من مطابقة الملف محلياً (دون رفعه) بالأمر:
>    `keytool -list -v -keystore path/to/your.jks`
>    وقارن قيمة **SHA256** بالبصمة أعلاه (`D0:26:B0:68:...`).

## طريقة البناء والتحقق التلقائي عبر GitHub Actions (الموصى بها)
1. ارفع المشروع إلى مستودع GitHub خاص.
2. أضف الأسرار الأربعة التالية من **Settings → Secrets and variables → Actions** (داخل GitHub مباشرةً):
   - `DRIVEOS_KEYSTORE_BASE64`: ناتج الأمر المحلي `base64 -w0 driveos-release.jks` (أو `base64 -i driveos-release.jks | tr -d '\n'` على macOS).
   - `DRIVEOS_KEYSTORE_PASSWORD`
   - `DRIVEOS_KEY_ALIAS`
   - `DRIVEOS_KEY_PASSWORD`
3. من تبويب **Actions** شغّل **`Build DRIVE OS v2.1.0 Android Release APK`**.
   سيقوم السير الآلي تلقائياً بـ:
   - بناء ومزامنة أحدث حزمة موقع (`dist/`) داخل التطبيق.
   - رفض إنشاء أي مفتاح جديد.
   - بناء APK موقّع بالإصدار `v2.1.0` (`Build 10`).
   - التحقق الرقمي من مطابقة شهادة التوقيع مع `v2.0.1` (`d026b068...`).
   - التحقق من وجود حزمة الويب الجديدة داخل ملف APK فعلياً.
   - التحقق من الحجم و`SHA-256` وأرشفة نسخة `v2.0.1` كنسخة احتياطية.
   - تجهيز ملف `DRIVE-OS-v2.1.0-b10-verified` للتحميل.
4. بعد تحميل الملف الناتج (`app-release.apk` أو `DRIVE-OS-v2.1.0-b10-*.apk`)، انشره هنا بالأمر:
   ```bash
   npm run release:publish -- path/to/DRIVE-OS-v2.1.0-b10.apk
   ```
   سيُرفض أي ملف غير مطابق للتوقيع الأصلي، ولن تُستبدل النسخة القديمة إلا بعد اكتمال التحقق بنجاح.
