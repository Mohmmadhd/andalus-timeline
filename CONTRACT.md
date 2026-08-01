# CONTRACT — shared interface for the two builders

Two agents build in parallel. **Agent DATA** writes `js/data.js` ONLY. **Agent UI** writes
`index.html`, `css/style.css`, `js/app.js`, `js/map-data.js`, `README.md` and must NOT
touch `js/data.js`. Both follow DESIGN.md. Everything user-visible is Arabic.
Citation URL format: `https://shamela.ws/book/1009/{p}` (open in new tab).

## 1. Globals

`js/data.js` defines `window.ANDALUS`; `js/map-data.js` defines `window.MAPDATA`.
Load order in index.html: data.js → map-data.js → app.js (defer).

### window.ANDALUS
```js
{
  book: { title, author, url, desc, parts: [{title, page}] },   // from research/citations.json
  eras: [ { id, name, range_h, start, end, color, colorSoft, summary, cite } ],
  events: [ { id, year, label,      // label: "٩٢هـ / ٧١١م" style display date
              era, type,            // type: 'battle'|'political'|'founding'|'fall'|'culture'
              title, desc,          // desc: 2–4 Arabic sentences, faithful to Enan
              place,                // optional {name, x, y} in MAPDATA coords
              cite } ],             // cite: {p, ch} — p = shamela page id
  rulers: [ { id, dynasty,          // dynasty group name in Arabic
              color, note,          // note: optional one-liner (e.g. «أبرز الولاة فقط»)
              rows: [{name, title, start, end, note?, cite?}] } ],
  relations: { nodes: [{id, label, sub, era, track, x, y}],  // track: 'muslim'|'christian'|'maghrib'
               edges: [{from, to, label?, kind}] }           // kind: 'succession'|'conflict'|'alliance'|'tribute'|'invite'
}
```

### Era table (canonical — same ids, colors everywhere)
| id | name | start | end | color |
|---|---|---|---|---|
| conquest | الفتح وعصر الولاة | 711 | 756 | #b0532e |
| emirate | الإمارة الأموية | 756 | 929 | #0f766e |
| caliphate | الخلافة الأموية والدولة العامرية | 929 | 1009 | #c8a24b |
| fitna | الفتنة وسقوط الخلافة | 1009 | 1031 | #8a4f7d |
| taifas | دول الطوائف | 1031 | 1090 | #4f7db0 |
| almoravids | دولة المرابطين | 1090 | 1147 | #2d6a4f |
| almohads | دولة الموحدين | 1147 | 1238 | #7f5539 |
| granada | مملكة غرناطة النصرية | 1238 | 1492 | #a4243b |
| moriscos | الموريسكيون (خاتمة) | 1492 | 1614 | #5c677d |

Era `cite` pages: conquest→1, emirate→155, caliphate→394, fitna→656, taifas→703,
almoravids→998, almohads→1426, granada→2501, moriscos→2779.

## 2. Content outline for Agent DATA (events: year · title · era · type · cite p · place)

Agent DATA fleshes each into 2–4 faithful Arabic sentences (Enan's narrative; hijri+CE):
711 عبور طارق بن زياد وموقعة وادي لكة (٩٢هـ) · conquest · battle · 37 · وادي لكة (304,658)
712 عبور موسى بن نصير وفتح ماردة وإشبيلية · conquest · battle · 60 · ماردة (261,452)
714 استدعاء موسى وطارق إلى المشرق وإتمام الفتح · conquest · political · 60
716 عبد العزيز بن موسى وتنظيم البلاد المفتوحة · conquest · political · 61 · إشبيلية (286,588)
719 فتح أربونة وامتداد السلطان إلى سبتمانيا · conquest · battle · 118 · أربونة (929,73)
721 استشهاد السمح بن مالك أمام طولوشة · conquest · battle · 118 · طولوشة (817,36)
722 كوفادونجا ونواة مملكة أشتوريش · conquest · political · 596 · كوفادونجا (354,61)
732 بلاط الشهداء واستشهاد عبد الرحمن الغافقي (١١٤هـ) · conquest · battle · 93 (place: annotation شمال الخريطة)
741 ثورة البربر وقدوم بلج بن بشر بأجناد الشام · conquest · political · 124
756 المصارة: عبد الرحمن الداخل يؤسس إمارة قرطبة (١٣٨هـ) · emirate · founding · 155 · قرطبة (374,544)
778 موقعة باب شزروا (رونسفال) وارتداد شارلمان · emirate · battle · 166 · باب شزروا (620,88)
785 الشروع في بناء الجامع الكبير بقرطبة · emirate · culture · 200 · قرطبة
818 ثورة الربض وقمعها في عهد الحكم · emirate · political · 246 · قرطبة
822 عبد الرحمن الأوسط: ازدهار الدولة وقدوم زرياب · emirate · culture · 257 · قرطبة
844 غارة النورمان (المجوس) على إشبيلية وردها · emirate · battle · 281 · إشبيلية
880 ثورة عمر بن حفصون ببُبَشتر · emirate · political · 301 · ببشتر (368,624)
891 وقعة بُلاي وكسر شوكة ابن حفصون · emirate · battle · 319 · بلاي (382,587)
912 عبد الرحمن الناصر يتولى الإمارة ويعيد التوحيد · caliphate · political · 394 · قرطبة
929 إعلان الخلافة الأموية بقرطبة (٣١٦هـ) · caliphate · founding · 422 · قرطبة
936 الشروع في بناء مدينة الزهراء · caliphate · culture · 427 · الزهراء (368,541)
939 غزوة الخندق (شنت منكش) · caliphate · battle · 456 · شنت منكش (369,214)
961 الحكم المستنصر: الخليفة العالم ومكتبة قرطبة · caliphate · culture · 473 · قرطبة
976 هشام المؤيد صبيًّا وصعود ابن أبي عامر · caliphate · political · 508 · قرطبة
981 المنصور يستأثر بالسلطان (الدولة العامرية) · caliphate · political · 524 · قرطبة
985 غزوة برشلونة · caliphate · battle · 532 · برشلونة (869,233)
997 غزوة شنت ياقب · caliphate · battle · 532 · شنت ياقب (104,100)
1002 وفاة المنصور بمدينة سالم · caliphate · political · 542 · مدينة سالم (541,252)
1009 خلع هشام المؤيد وبدء الفتنة الكبرى (٣٩٩هـ) · fitna · political · 656 · قرطبة
1016 دولة بني حمود في قرطبة ومالقة · fitna · political · 656 · مالقة (399,647)
1031 سقوط الخلافة نهائيًّا وقيام دول الطوائف (٤٢٢هـ) · fitna · fall · 703 · قرطبة
1023 بنو عباد يؤسسون دولتهم بإشبيلية · taifas · founding · 732 · إشبيلية
1042 المعتضد بن عباد يوسّع مملكة إشبيلية · taifas · political · 750 · إشبيلية
1064 سقوط بربشتر ثم استردادها · taifas · battle · 979 · بربشتر (724,174)
1069 المعتمد بن عباد: ملك الشعراء · taifas · culture · 760 · إشبيلية
1080 الطوائف تحت الجزى (parias) للممالك النصرانية · taifas · political · 767
1085 سقوط طليطلة بيد ألفونسو السادس (٤٧٨هـ) · taifas · fall · 812 · طليطلة (427,368)
1086 الزلاقة: يوسف بن تاشفين يهزم ألفونسو (٤٧٩هـ) · almoravids · battle · 1030 · الزلاقة (225,468)
1091 المرابطون يضمون الطوائف ونفي المعتمد إلى أغمات · almoravids · political · 1065 · إشبيلية
1094 الكمبيادور يستولي على بلنسية · almoravids · fall · 919 · بلنسية (687,403)
1102 المرابطون يستردون بلنسية · almoravids · battle · 931 · بلنسية
1118 سقوط سرقسطة بيد ألفونسو المحارب (٥١٢هـ) · almoravids · fall · 1244 · سرقسطة (651,209)
1147 نهاية المرابطين؛ سقوط لشبونة؛ الموحدون يعبرون (٥٤١هـ) · almohads · political · 1412 · لشبونة (61,469)
1156 عبد المؤمن يفتتح غرناطة والمرية وقواعد الجنوب · almohads · battle · 1496 · المرية (538,636)
1172 نهاية دولة ابن مردنيش ووحدة الأندلس الموحدية · almohads · political · 1759 · مرسية (634,535)
1184 حملة شنترين ومقتل الخليفة أبي يعقوب يوسف · almohads · battle · 1735 · شنترين (94,424)
1195 موقعة الأرك: انتصار يعقوب المنصور (٥٩١هـ) · almohads · battle · 1946 · الأرك (434,446)
1212 موقعة العقاب (لاس نافاس): الهزيمة الفاصلة (٦٠٩هـ) · almohads · battle · 2037 · العقاب (459,508)
1229 أراجون تفتتح ميورقة والجزائر الشرقية · almohads · fall · 2323 · ميورقة (921,391)
1236 سقوط قرطبة بيد فرناندو الثالث (٦٣٣هـ) · almohads · fall · 2134 · قرطبة
1238 ابن الأحمر يؤسس مملكة غرناطة (٦٣٦هـ) · granada · founding · 2501 · غرناطة (457,606)
1238 سقوط بلنسية بيد خايمي الأول · almohads · fall · 2166 · بلنسية
1246 اتفاق جيان: غرناطة في طاعة قشتالة · granada · political · 2205 · جيان (444,554)
1248 سقوط إشبيلية (٦٤٦هـ) · almohads · fall · 2188 · إشبيلية
1264 ثورة المدجّنين وقمعها · granada · political · 2493
1275 بنو مرين يعبرون للجهاد في الأندلس · granada · battle · 2591 · الجزيرة الخضراء (332,701)
1340 موقعة طريف وانحسار العون المريني · granada · battle · 2591 · طريف (314,710)
1362 محمد الخامس الغني بالله: ذروة الحمراء · granada · culture · 2968 · غرناطة
1410 سقوط أنتقيرة · granada · fall · 2591 · أنتقيرة (389,620)
1482 سقوط الحامة وبدء حرب غرناطة · granada · battle · 2718 · الحامة (429,622)
1487 سقوط مالقة · granada · fall · 2718 · مالقة
1489 سقوط بسطة والمرية · granada · fall · 2718 · بسطة (516,579)
1492 تسليم غرناطة وخروج أبي عبد الله الصغير (٢ يناير / ٨٩٧هـ) · granada · fall · 2761 · غرناطة
1499 التنصير القسري وثورة البشرات الأولى · moriscos · political · 2782 · البشرات (486,627)
1568 ثورة البشرات الكبرى · moriscos · battle · 2779 · البشرات
1609 مرسوم الطرد العام ومأساة النفي (١٠١٨هـ) · moriscos · political · 2866 · بلنسية

### Rulers (Agent DATA — dynasty groups, reign years CE; add hijri in `note` where notable)
- الولاة (٧١١–٧٥٦، أبرزهم): طارق بن زياد وموسى (711–714)، عبد العزيز بن موسى (714–716)، السمح بن مالك (719–721)، عبد الرحمن الغافقي (730–732)، يوسف الفهري (747–756). cite 128
- أمراء بني أمية: الداخل 756–788، هشام الأول 788–796، الحكم الأول 796–822، الأوسط 822–852، محمد 852–886، المنذر 886–888، عبد الله 888–912، عبد الرحمن الثالث (أميرًا) 912–929. cite 155/226/257/291/319
- خلفاء قرطبة: الناصر 929–961، المستنصر 961–976، المؤيد 976–1009، خلفاء الفتنة وبنو حمود 1009–1031. cite 394/473/508/656
- الحجّاب العامريون: المنصور 978–1002، المظفر 1002–1008، عبد الرحمن شنجول 1008–1009. cite 524
- أبرز ملوك الطوائف: القاضي ابن عباد 1023–1042، المعتضد 1042–1069، المعتمد 1069–1091 (إشبيلية)؛ المأمون بن ذي النون 1043–1075 (طليطلة)؛ المقتدر بن هود 1046–1082 (سرقسطة)؛ المتوكل بن الأفطس 1072–1094 (بطليوس)؛ باديس الزيري 1038–1073 وعبد الله 1073–1090 (غرناطة). cite 732/795/964/786/821
- المرابطون: يوسف بن تاشفين (بالأندلس) 1090–1106، علي بن يوسف 1106–1143، تاشفين بن علي 1143–1145، إسحاق 1145–1147. cite 1194/1412
- الموحدون: عبد المؤمن 1130–1163، أبو يعقوب يوسف 1163–1184، يعقوب المنصور 1184–1199، محمد الناصر 1199–1213، يوسف المستنصر 1213–1224، خلفاء الاضطراب 1224–1248، المرتضى 1248–1266. cite 1426/1735/1863/1972/2063/2251
- سلاطين بني نصر (أبرزهم): محمد الأول الغالب بالله 1238–1273، محمد الثاني 1273–1302، إسماعيل الأول 1314–1325، يوسف الأول 1333–1354، محمد الخامس 1354–1391، محمد التاسع الأيسر 1419–1453 (متقطعًا)، أبو الحسن علي 1464–1485، محمد الثاني عشر أبو عبد الله 1482–1492 (متقطعًا). cite 2501/2591/2718/2761

### Relations (Agent DATA)
Muslim track: الخلافة الأموية بدمشق → (سقوطها ١٣٢هـ/750م بيد العباسيين) → فرار عبد الرحمن
الداخل → إمارة قرطبة → خلافة قرطبة → الدولة العامرية (استئثار الحجّاب) → الفتنة → دول
الطوائف → المرابطون → الموحدون → مملكة غرناطة → سقوط ١٤٩٢ → الموريسكيون → الطرد ١٦٠٩.
Maghrib track: المرابطون بالمغرب (invite من المعتمد بعد الزلاقة)؛ الموحدون يطيحون بالمرابطين؛
بنو مرين عون لغرناطة. Christian track: أشتوريش (كوفادونجا) → ليون → قشتالة؛ نافار؛ أراجون
وبرشلونة → تاج أراجون؛ البرتغال؛ زواج فرناندو وإيزابيلا 1469 → اتحاد → سقوط غرناطة.
Edges: جزى/parias (الطوائف→قشتالة، tribute)؛ استدعاء المرابطين (invite)؛ اتفاق جيان — تبعية
غرناطة لقشتالة (tribute)؛ الصراعات الكبرى (conflict: الزلاقة، الأرك، العقاب، حرب غرناطة).
Node positions x,y in a 1000×620 viewBox, RTL-friendly layout (time flows right→left).

## 3. Geography for Agent UI (`js/map-data.js`)

Coordinate system: viewBox `0 0 1000 800`. Mapping lon∈[−10,+4]→x=(lon+10)/14·1000,
lat∈[35,44]→y=(44−lat)/9·800. All below already converted.

**Peninsula coastline** (ordered, clockwise from NW; smooth with rounded joins):
(50,98) فينيستيري، (114,56)، (310,41) خيخون، (443,48)، (505,66) بلباو، (573,60)،
ثم خط البرانس داخليًّا: (620,88) رونسفال، (676,107)، (823,133) أندورا، (949,149) كاب كروس،
ثم الساحل الشرقي: (869,233) برشلونة، (804,257)، (776,292) مصب الإبرو، (712,356)،
(687,403) بلنسية، (731,468) رأس ناو، (680,503) لقنت، (644,569) قرطاجنة، (558,647) رأس غاتة،
(538,636) المرية، (499,644)، (399,647) مالقة، (365,666)، (332,701) جبل طارق، (314,710) طريف،
(265,664) قادس، (219,599) ولبة، (148,620) فارو، (72,620) رأس سان فيسنتي، (81,538)،
(61,469) لشبونة، (36,464) رأس روكا، (44,412)، (99,253) برتقال/بورتو، (84,205)، (91,156) فيغو → إغلاق.
Septimania patch (context, beyond Pyrenees NE): (929,73) أربونة، (921,116)، (949,149).
North-Africa strip along bottom edge: (300,731) طنجة، (334,721) سبتة، (331,749)، (504,774) مليلة —
draw as partial band hugging bottom border. Balearics: ellipse at (921,391) ميورقة، dot (816,446) يابسة.
Off-map annotation arrow at top (x≈700): «إلى بلاط الشهداء (تور) ٧٣٢م ↑».

**Cities** (always-on base layer; show label + dot):
قرطبة (374,544)، إشبيلية (286,588)، غرناطة (457,606)، طليطلة (427,368)، سرقسطة (651,209)،
بلنسية (687,403)، مرسية (634,535)، بطليوس (216,455)، لشبونة (61,469)، مالقة (399,647)،
المرية (538,636)، برشلونة (869,233)، ليون (316,124)، بنبلونة (596,105)، شنت ياقب (104,100).

**Map era states** (`.map-era-btn` buttons, `data-map-era` attr; smooth path morph/crossfade):
- **711** «بداية الفتح»: تلوين موطئ القدم جنوبًا (شريط ساحلي من طريف إلى مالقة حتى قرطبة)؛
  أسهم فتح: سبتة→جبل طارق→وادي لكة→قرطبة→طليطلة؛ الباقي بلون القوط الباهت.
- **732** «الذروة»: كل الجزيرة إسلامية + سبتمانيا، إلا جيب أشتوريش الشمالي: مضلع نصراني
  صغير حول (270,60)–(450,75). ملصق «مملكة أشتوريش».
- **1000** «الخلافة وعهد المنصور»: الحد من مصب الدويرة (96,254) → (304,222) سمورة →
  (371,222) → (486,215) → (541,252) مدينة سالم → (597,236) → (600,172) تطيلة →
  (685,165) وشقة → (724,174) بربشتر → (772,196) → (864,240) جنوب برشلونة. المسلمون جنوبه.
  ملصقات نصرانية: ليون، قشتالة، نافار، برشلونة (كتالونيا).
- **1080** «دول الطوائف»: نفس الحد الخارجي تقريبًا؛ الداخل مقسم مناطق طوائف ملونة درجات:
  إشبيلية (الغرب والجنوب الغربي)، بطليوس (الغرب الأوسط + وسط البرتغال)، طليطلة (الوسط)،
  سرقسطة (الشمال الشرقي)، بلنسية، دانية+الجزائر، مرسية، غرناطة، مالقة، المرية، قرطبة (صغيرة).
  ملصق لكل طائفة.
- **1150** «المرابطون ثم الموحدون»: نصراني: شمال + لشبونة وحوض التاجُه: الحد (61,469) لشبونة →
  (94,424) شنترين → (247,356) → (369,359) → طليطلة نصرانية (427,368) → (562,349) غرب قونكة →
  (635,325) تروِل → (751,284) طرطوشة. المسلمون جنوبه (بما فيه بلنسية ومرسية والغرب الجنوبي).
- **1212** «عشية العقاب»: الحد يتقدم: (107,498) → جنوب بطليوس (216,455 مسلمة على الحد) →
  (436,453) قلعة رباح → (582,445) → الساحل عند (708,366) شمال بلنسية. علامة معركة العقاب (459,508).
- **1300** «مملكة غرناطة»: مسلم فقط مضلع غرناطة: الساحل من طريف (314,710) شرقًا إلى (581,601)
  بيرة، والداخل: (533,550) وشقر → (516,579) بسطة → (490,596) وادي آش → (457,606) غرناطة →
  (389,620) أنتقيرة → (346,645) رندة → عودة لطريف. الباقي: قشتالة (الوسط)، أراجون (الشرق)،
  البرتغال (الغرب)، نافار (جيب شمالي).
- **1492** «النهاية»: لا أراضٍ إسلامية؛ مضلع غرناطة بتظليل انتقالي (hatch) وملصق
  «سقوط غرناطة ٨٩٧هـ/١٤٩٢م»؛ ملصقات الممالك النصرانية.
Each era state: {id, label_ar, year_label, note (سطر واحد), cite p} —
cites: 711→37، 732→93، 1000→456، 1080→703، 1150→1163، 1212→2037، 1300→2501، 1492→2761.

## 4. DOM / behavior contract (Agent UI)

Section ids: `#hero #timeline #rulers #map #relations #sources`. Sticky nav `.top-nav`.
Timeline: `.tl-event` markers (keyboard-focusable buttons) → open `.event-card` detail panel
(dismissable, one at a time). Era bands `.tl-era[data-era]` clickable → filters events +
sets map era (nearest) + highlights ruler rows. Map buttons `.map-era-btn[data-map-era]`.
Language: everything Arabic, `<html lang="ar" dir="rtl">`, Arabic-Indic numerals in UI labels.
Fonts: Google Fonts link (Amiri 400/700 + Noto Naskh Arabic) with `font-display: swap`,
robust serif fallbacks; site must remain fully usable offline (no other external resources).
No frameworks, no build step. `prefers-reduced-motion` respected.

## 5. AMENDMENT — «الآثار الباقية» monuments mode (user request)

New feature: an extra, ninth map state showing al-Andalus's surviving monuments on the
MODERN map, each with a brief (نبذة) grounded in the book — primarily Era IV's
«الفصل الرابع العصر الأخير والآثار الباقية» (ج٥ ص٤٩٣ /2965، ص٤٩٦ /2968، ص٥١٨ /2990).

### Data (Agent DATA — js/data.js)
Add `ANDALUS.monuments`: array of monument-site entries:
```js
{ id, name, city, x, y,          // MAPDATA coords (below)
  era,                            // era id for color chip
  dynasty,                        // e.g. «بنو نصر»
  desc,                           // نبذة 2–3 جمل بروح الكتاب
  items,                          // optional [{name, desc}] for multi-monument cities
  cite }                          // {p, ch, label} exact page
```
Sites (one marker per city; multi-monument cities use `items`):
1. غرناطة (457,606) — قصر الحمراء وجنة العريف — granada/بنو نصر — cite {p:2968، ج٥ ص٤٩٦}؛
   items: الحمراء (قصر السباع cite 2769 ج٥ ص٢٩٦ يجوز ذكره في النبذة)، جنة العريف.
2. قرطبة (374,544) — الجامع الكبير (اليوم الكاتدرائية) — emirate/الأمويون — cite {p:200، ج١ ص٢٠٢}؛
   النبذة تذكر بدأه الداخل وتوسعات الأوسط والمستنصر والمنصور.
3. مدينة الزهراء (368,536) — caliphate/الخلافة (الناصر ٣٢٥هـ/936م) — cite {p:427، ج١ ص٤٣٥}.
4. إشبيلية (286,588) — آثار إشبيلية الموحدية — almohads — cite {p:2990، ج٥ ص٥١٨}؛
   items: الخيرالدا (صومعة الجامع الموحدي)، برج الذهب، قصر إشبيلية (المورق/الكازار).
5. سرقسطة (651,209) — قصر الجعفرية — taifas/بنو هود (المقتدر) — cite {p:979، ج٢ ص٢٧٩}.
6. طليطلة (427,368) — مساجد طليطلة الباقية (باب المردوم) — caliphate — cite {p:2990، ج٥ ص٥١٨}.
7. مالقة (399,647) — القصبة وجبل فارو — granada — cite {p:2990، ج٥ ص٥١٨}.
8. المرية (538,636) — قصبة المرية — caliphate (عهد الناصر) — cite {p:2990، ج٥ ص٥١٨}.
Descriptions must stay general/faithful; no invented architectural details beyond the
book's well-known coverage.

### UI (Agent UI — map section)
- Add a ninth `.map-era-btn` labeled «الآثار الباقية» (data-map-era="monuments") after ١٤٩٢.
- Monuments state: modern-map look — whole peninsula in a single neutral modern tone
  (both realms muted), labels «إسبانيا» و«البرتغال», no medieval frontiers; monument
  markers (distinct 8-point-star icon, era-colored ring) at the coords above.
- Clicking a marker opens a monument card (same pattern as event cards): name, city,
  dynasty + era chip, نبذة, list of `items` if present, citation chip exact page →
  https://shamela.ws/book/1009/{p}. One card at a time; keyboard accessible.
- The map info panel in this state shows: «ما بقي من الأندلس شاهدًا — بحسب فصل
  "العصر الأخير والآثار الباقية"» + cite ج٥ ص٤٩٣ (/2965).
- Timeline/era sync must NOT auto-leave monuments mode; user leaves it by picking a year state.
