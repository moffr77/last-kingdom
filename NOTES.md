# LAST KINGDOM — حالة العمل (لنفسي في الجلسة القادمة)

## ✅ v1.2.0 (18 ديسمبر، 5:22 ص) — إصلاح عيوب المراجعة
- **الأرض**: اترفعت من y=214 لـy=186 (السماء بقت أصغر، سمك الأرض ٩٠px)، ٤ طبقات تربة + حصى + جذور + حواف منحدرة.
- **المستطيل الأسود**: كان حفرة (pit) بلون أسود صريح. بقت تدرّج من لون التربة → أسود + ظل ناعم تحت الحافة + صخور على الجدران + ردم في القاع. عرض الحفر ٦٤→٤٢px.
- **الزعيم**: brightness 1.95 + contrast + إضاءة خلفية برتقالية + هالة سماوية على الرأس + rim برتقالي + ظل أرضي.
- **الأعداء**: تكبير (شبح/وحش →0.80، كلب →1.02) + تفتيح + **outline أسود** بدل الـrim الفاتح.
- **أنيميشن الموت**: بيلعب فريمات الموت (prog = deadT/0.75) + fade قبل الحذف عند ٣ ثواني.
- **مهم**: `build.py` بقى بيحقن الأطالس من assets/*.b64 في index.html. أي build قديم بيمسحهم ويرجع للرسم البرمجي — اتأكد إن SPRITES.enabled === true.
- APK: 349032 بايت، md5 c9b96cd4ebf4aeae397755289e28c3d2، versionCode 3 / 1.2.

## ✅ v1.1.0 (18 ديسمبر، 5:15 ص) — الأصول الحقيقية
- منشور: https://github.com/moffr77/last-kingdom/releases/tag/v1.1.0
- APK: 344936 بايت، md5 `8c0810af910934ffc3649556e6c50031` (متحقق من التحميل العام)
- الريبو: index.html مطابق للـAPK (md5 62728d5d8182db383b045105aeee2063)
- المدمج: البطل (Knight) + الشبح + وحش الجحيم + كلب الجحيم + الزعيم (Demon) + خط Cairo
- الأطالس في `/tmp/lk/assets/*.b64` (hero, wolf, ghost, beast, boss) = 107KB إجمالًا. **لو /tmp اتمسح، أعد توليدها** بالسكربتات في هذا الملف.
- الباج اللي اتصلح: طبقات الخلفية كانت جوه تحويل الكاميرا.

## التالي
1. أنيميشن موت للأعداء (حاليًا آخر فريم ثابت).
2. تايلسيت أرضي حقيقي (VluDs 8×8 عشب/حجر) بدل الـprocedural.
3. خلفية parallax حقيقية: `backgrounds-ansimuz-hazyhills-*` أو `backgrounds-nashki-*` (طبقات).
4. مباني القرية من `lastkingdom-buildings-*` في شاشة القرية (الكانفس).
5. صناديق من `lastkingdom-chests-vfx-*` بدل المرسوم.
6. VFX ضربة السيف من `vfx/Effect_Impact`.


## المنشور
- ريبو: https://github.com/moffr77/last-kingdom (public، main)
- إصدار: https://github.com/moffr77/last-kingdom/releases/tag/v1.0.0
- APK: 267112 بايت، md5 `2854ac514ee718455c5cc7a1a9badb5e` (متحقق من التحميل العام)
- محتوى الريبو: index.html (352KB مستقل) + README.md + CREDITS.md
- ملاحظة: الرفع اتعمل من صفحة Upload files (اشتغلت) — الملفات اتستبدلت في كوميت واحد.

## المسارات
- المشروع الكامل: `~/last-kingdom/` (src/ + android/ + fonts/ + index.html + keystore + APK)
- نسخة شغل: `/tmp/lk/` (نفس الشيء)
- الأصول مفكوكة: `~/last-kingdom/assets-src/<pack>/`
- المفتاح: `~/last-kingdom/lastkingdom.jks` — alias `lastkingdom`. كلمة السر محفوظة في الـvault تحت «Last Kingdom APK signing keystore». **متكتبهاش في أي ملف.**
- الأدوات: JDK في `/tmp/jdk`، build-tools في `/tmp/sdk/android-14`، android.jar في `/tmp/sdk/android-11` (كلها في /tmp — تُعاد تحميلها لو اتمسحت).

## بناء
```
cd ~/last-kingdom && python3 build.py           # يجمع src/ في index.html
cp index.html android/assets/index.html
# ثم aapt2 compile/link → javac → d8 → zip classes.dex → zipalign → apksigner
```
تفاصيل الأوامر في README.md.

## الخطوة الجاية: دمج الأصول الحقيقية
1. **الخلفية (parallax)**: `backgrounds-ansimuz-hazyhills-cc-by-*/hazyhills/...` أو `backgrounds-craftpix-battlegrounds-*/craftpix/PNG/` (مقبرة/غابة) — تُقصّ إلى 3 طبقات وتُضغط إلى 480px عرض، وتُدمج في `drawFar/drawTrees`.
2. **البطل**: `lastkingdom-gothicvania-ansimuz-cc0-*/ gothicvania patreon collection/Gothic-hero-Files/` (idle/run/jump/attack/hurt) أو `lastkingdom-hero-knight-cc0-*/hero/Knight Hero Platfomer/` (Attack1/2/3, Roll, Shield). الأفضل: knight (فيه 3 هجمات + رول = يطابق أزرار اللعبة).
3. **الأعداء**: gothicvania (wolf-runing-cycle, demon, ghost, hell-hound, nightmare, fire-skull) — يغطي الذئب/الهيكل/العفريت لو أعدنا التلوين.
4. **الزعيم**: kicas-enemies (CC-BY Charles Gabriel) أو bossesheet (CC0).
5. **الصناديق**: `lastkingdom-chests-vfx-*/chests` (32x32/16x16).
6. **VFX**: `lastkingdom-chests-vfx-*/vfx/Effect_*` (CodeManu CC0, 30fps sheets) — تُستخدم لضربة السيف والانفجارات.
7. **التايلسيت**: `lastkingdom-tiles-*/tiles` (كهف Clint Bellanger CC-BY + عشب VluDs CC0).

**طريقة الدمج**: قص الـsheets إلى `data:image/png;base64` ووضعها في `SPRITES` داخل `src/05-art.js` (كل مفتاح: src, cell, origin, anims). `drawHero/drawEnemy/drawBoss` تستخدم الأطلس تلقائيًا لو `SPRITES.enabled`.
**مهم**: حجم index.html — كل ميجا base64 = ١٫٣٧ ميجا في الملف. استهدف < 3 ميجا إجمالًا، واضغط الـPNG (quantize إلى 64 لون) قبل التضمين.

## CREDITS المطلوب (إسناد إجباري)
- Charles Gabriel (kicas enemies + boss sheet) — CC-BY 3.0
- Clint Bellanger (cave tileset) — CC-BY 3.0
- Calciumtrice (medieval buildings) — CC-BY 3.0
- CraftPix.net (battlegrounds backgrounds) — OGA-BY 3.0
- ansimuz (gothicvania, sunnyland, hazy hills) — CC0 / CC-BY 3.0 (راجع ملف الترخيص جوه كل باك)
- VluDs (grass tiles), CodeManu (VFX), rubberduck (castle tiles), Chestera (castle env), ulfus (bg) — CC0
- Cairo font — SIL OFL 1.1
- البانر: من تصميم محمد نفسه


## قياسات الأصول (فُحصت فعليًا — استخدمها في القص)
| الأصل | الملف | المقاس | الفريم المتوقع | الحجم |
|---|---|---|---|---|
| بطل (المختار) | hero/Knight Hero Platfomer/Combat Ready Idle.png | 110x24 | 22x24 × 5 | 1KB |
| بطل مشي | hero/.../Walk.png | 132x24 | 22x24 × 6 | 1KB |
| بطل قفز | hero/.../Jump.png | 88x24 | 22x24 × 4 | 1KB |
| هجوم ١/٢/٣ | hero/.../Attack 1-3.png | 400x30 | 22x30 (احسب العرض/22) | 3KB |
| رفع الدرع (دفاع) | hero/.../Sword Raise.png | 220x24 | 22x24 × 10 | 2KB |
| ذئب | gothicvania/wolf-runing-cycle/wolf-runing-cycle.png | 224x32 | 32x32 × 7 | 1KB |
| بطل بديل | gothicvania/Gothic-hero-Files/gothic-hero-run.png | 792x48 | 72x48 × 11 | 7KB |
| هيكل/عفريت | kica: Ruin Gazer / Goop / Caput (144x144 لكل واحد) | 144x144 | شبكة (افحص) | 6-24KB |
| زعيم | kica/10-monsters-plus-boss-CC-BY.png (400x1120) أو bosses-dragon-CC0 (640x400) | | | 27-56KB |
| تايلسيت | tiles/tileset_cave_1.png | 1024x1024 | 32x32 | 697KB — **متحطش كامل، اقص ٦-٨ تايلز** |
| تايل عشب | tiles/terrain-grass-stone-CC0.png | 80x64 | 8x8 | 2KB |
| VFX | vfx/Effect_Impact/Effect_Impact_1_291x301.png | 1746x1505 | شبكة 6x5 من 291x301 | 36KB |

**البطل = Knight (24px)** — يغطي أزرار اللعبة: Attack1/2/3 = الكومبو، Roll = مراوغة، Sword Raise = دفاع.
مقاسه 24px مش 30 → عدّل صندوق التصادم في `WORLD.player` إلى h:26 وارسم بأصل القدم.

**ميزانية الحجم:** بطل 20KB + ٣ أعداء 40KB + زعيم 30KB + تايلز 30KB + VFX 50KB + خلفية WebP 150KB ≈ **320KB** → APK تحت ١ ميجا. هدف «تحت ١٥ ميجا» مضمون.
استخدم WebP لكل صورة > 20KB (مدعوم في WebView أندرويد ٥+)، وPNG للصغيرة.

## اختبار
- بوت حقيقي بيضغط المفاتيح: `/tmp/pw/bot.js` + `test3.js` (تشغيل كامل: 5 أعداء + زعيم + فوز).
- مقاسات: `/tmp/pw/sizes.js` (800x360, 1366x768, 360x640 portrait→rotate).
- سيرفر محلي: `python3 -m http.server 8765 --directory /tmp/lk` في نفس البلوك.
- الهوكس للاختبار: `window.__LK` (state/world/enemies/boss/nodes/potion/kill/setSpeed/save).

## نواقص معروفة
- الأنيميشن: مفيش death/victory/defend جاهز للبطل (خطة: hurt→موت، attack→انتصار، درع مرسوم).
- المنشرة/المزرعة/المنجم side-view: تُركّب من تايلسيت Calciumtrice.
- المناطق 2–11 مقفولة (النسخة الأولى = منطقة واحدة حسب القسم ٢٧).
- النص العربي في الكانفس (أرقام الضرر) بيستخدم Tahoma — ممكن يتحسن لو حُوِّل لـDOM أو Cairo.
