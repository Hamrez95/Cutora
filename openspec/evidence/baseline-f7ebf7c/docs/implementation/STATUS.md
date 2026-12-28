# وضعیت اجرای Cutora

## ۷ دی ۱۴۰۵ — CAL-003/004، ریگ مکانیکی ربات

- مبنا `e8a9e73` (#65). Blender 4.3.2 لینوکس و Node 24.24.0. مدل قبلی ربات با پنج استخوان، وزن صلب مجزا برای قطعات مکانیکی و دو Action مستقل Nod و Wave. دو GLB مجزا و BLEND حاوی هر دو Action. حرکت پوستهٔ سر و بالهٔ چپ و ثبات فاصلهٔ رأس‌ها و بازگشت دقیق در ۵۰ فریم تأیید شد. رندر PNG واقعی از فریم ۲۵ هر حرکت.
- آزمون اول GLB مجزا شکست خورد: exporter حالت ACTIVE_ACTIONS اکشن Nod را در هر دو فایل پخت. اصلاح به SCENE و اجرای مجدد در مقصد تازه باعث شد ورود مجدد هر فایل، حرکت مختص آن و صلب بودن قطعه را تأیید کند. PASS دو آزمون reimport در Blender. مسیر محلی /tmp/cutora-robot-pilot-v2، فرمان‌ها در README. هیچ مدل یا سرویس ابری فراخوانی نشد.
- هیچ‌یک از سه شخصیت به کتابخانهٔ حرکت یکپارچهٔ برنامه تبدیل نشده‌اند. برای CAL-003/004 توسعهٔ سایر حرکات، کنترل پا/صورت انسان، کنترل دیالوگ ربات و رندر آلفای مستقیم از Blender و تست انتخابگر روی ویندوز باقی‌اند.

## ۷ دی ۱۴۰۵ — CAL-003/004، پایلوت ریگ وزنی دو شخصیت انسانی

- مبنا `82995ed` (#64). محیط Linux مستقل، Blender 4.3.2، Node 24.24.0؛ دستگاه Windows کاربر متصل نبود. از هندسهٔ اصیل قبلی برای برنامه‌نویس و مجری زن استفاده شد. هر دو ۹ استخوان، دو کنترل IK قابل ویرایش در BLEND و آستین پیوستهٔ وزنی دارند. هر آستین ۸۰ رأس با وزن مشترک؛ خطای بیشینهٔ هدف دست در نمونه کمتر از ۰٫۰۰۰۰۲ واحد و جابه‌جایی مش ۰٫۵۸۶ واحد. حرکت ۵۰ فریم رفت‌وبرگشت، بدون کشش، آزمون شد. بخش‌های دیگر هنوز وزن سفت دارند.
- PASS ساخت و رندر دو فریم واقعی هر شخصیت، بازکردن BLEND و واردکردن مجدد GLB در Blender، وجود skin و وزن‌های نرمال و تغییر رأس‌های مش متحرک. اولین رندر با denoiser پیش‌فرض به علت نبود OpenImageDenoise در بیلد محلی شکست؛ denoise غیرفعال شد و اجرای تازه موفق بود. نمونه‌های محلی و فایل rig-proof.json در /tmp/cutora-rig-pilot-v3؛ فرمان‌های بازسازی در scripts/creative/README.md. typecheck و ۱۰ تست متمرکز Vitest پاس شدند؛ ۲ تست مشروط اجرا نشدند. بدون مدل تدوین، موسیقی یا رسانهٔ خصوصی. خروجی سنگین وارد Git نشد.
- این تحویل جزئی CAL-003/004 است. اکشن نمونه فقط حرکت یک دست؛ هنوز ریگ ربات، انگشت، پا و صورت، اکشن‌های قابل استفاده مجدد، اتصال مش وزنی به کاتورا و پذیرش Windows/Resolve انجام نشده‌اند. قدم بعد: ریگ سازگار ربات و ساخت چند اکشن مستقل قابل انتخاب و سپس رندر آلفای مستقیم از Blender و آزمون مسیر کاتورا.

## ۲ دی ۱۴۰۵ — #49، تحویل ۰۳ و نسخهٔ قابل آزمایش

- مبدأ ff49ff7، درخت محلی جدا همسان با origin/main. FETCH_HEAD در مسیر اصلی مجوز نوشتن نداشت. docs/Jarvis_Studio_Research دست‌نخورده است. ادغام‌های main با GitHub کنترل شدند. روی Windows 10.0.26300 با Node 24.22.3، Python 3.12.10، Pillow 13.0.0، FFmpeg 9.1 و نسخهٔ بسته 9.0.2، Electron 45.1.0، faster-whisper 1.2.1.
- #56 2c61fc1، #57 a62d306. PASS رندر شفاف از عمق مش، ۳۲ خروجی MOV از همان ۳ شخصیت و ۱۲ حرکت. به شمار مدل‌های مستقل اضافه نشده‌اند. ۲۷ حلقهٔ قبلی محفوظ. ۵۹ WebP و ۲۹۵۰ فریم آلفا کنترل شد. ۳ لایهٔ مرتب با تنظیم رنگ، زمان، سرعت، مکان، اندازه، اخیر، علاقه‌مندی، حذف و بازگشت. روی A:\workspace\story-smoke\batches\a3e20739-1901-4de4-8bcc-edd7c0b1df5a از چهار کلیپ مصنوعی، کنترل حضور در ۴ زمان هر دو فایل و هش PCM یکسان. تصویر A:\workspace\cal-runtime\layers.png.
- CAL-020 PASS بستهٔ محلی A:\workspace\CAL01\Cutora-Assets-03.zip با SHA256 برابر 14cb3ba1999d797a7d7b7843c3f5b1e797e46a4d3be14c1fab95da3734abd4f3. ۲۸۷ فایل هش‌شده، CRC، نصب تازه و تکراری، خودداری از حذف نسخهٔ تغییرکرده و حفظ فایل اضافهٔ آزمایشی هنگام حذف گذشت. منشأ و حقوق در فهرست‌ها و scripts/creative/README.md. این بستهٔ دارایی شامل اپ، صداهای جدید و نمونه‌های خط فرمان بعدی نیست.
- #58 d8748dc. PASS R09 مسیر واقعی روایت، دو یا سه ردیف با تنظیم کانون، ترتیب و یک صدای انتخابی. مرزهای ۶۴۰ و ۱۲۸۰ روی ۱۰۸۰×۱۹۲۰، تست صدای ۹۹۰ هرتز و رد ردیف بی‌صدا. نمونهٔ A:\workspace\CAL-rows-r2\deliverable-01\reel.mp4 با صدای یکسان پیش‌نمایش، ۱۵ ثانیه. قاب‌های تکراری نسخهٔ اول در رندر دوم حذف شدند.
- #59 ee7876e و #60 29d2427. PASS اجرای مستقل R03 و R05 و نمودار ستونی، خطی، حلقه‌ای و شمارنده. سه تست شامل جلوگیری از نمایش متن مخفی در تایم‌لاین و رویداد، رد دادهٔ خالی و کنترل جمع. مسیرهای A:\workspace\CAL-R03-r2 و CAL-R05 و CAL-charts-r2، هرکدام preset.json و timeline.ass و دو MP4. R03 اطلاعات صفحهٔ واقعی را تشخیص نمی‌دهد. اتصال این قالب‌ها به فرم برنامه باز است.
- #61 959a860 و #62 bda7d2c. پنج ظاهر عبارتی و نسخهٔ پاک از همان گفتار، حفظ صدا و برش و عدم درخواست مدل تدوین. PASS کنترل PCM و زمان‌ها، آزمون اصلاح نسخهٔ قبلی و ۶ نمونهٔ متن مرجع با عرض ۳۶۰ در A:\workspace\CAL-style-checked\qa.png. در اجرای واقعی Whisper روی نمونهٔ سه ردیف و سه لایه، متن خام ۸ عبارت داشت و «مستقیم» و API غلط بود. آزمون مستقیم PyAV خطای metadata_errors داشت. PCM از FFmpeg با beam 5 و راهنمای متنی نیز دقیق نبود و تنظیمات عوض نشد. شواهد خام A:\workspace\CAL61-proof. برای نمایش، با اسکریپت مستقل A:\workspace\cal61.py از پنج عبارت زمان‌دار مرجع مصنوعی استفاده شد، نه تصحیح خودکار. فایل A:\workspace\CAL61-corrected\deliverable-01\reel.mp4 و proof.png. تحت آزمون پیکسلی، موقعیت زیرنویس از چشم ربات به مرز ردیف جابه‌جا شد. هش PCM هر دو خروجی و پیش‌نمایش برابر ea30ab1b34247f20e8f5cb452d2e54fb73a6081a95d23bd77747f7ca4ece16dc.
- #63 9764c44. PASS ۱۴ افکت مصنوعی و دو قطعهٔ اصلی ۹۶ و ۱۲۰ BPM، فهرست و هش WAV و ZIP، تست افت موسیقی ۲۳٫۴ dB هنگام پخش تون گفتار و سلامت استریم تصویر. A:\workspace\Cutora-Sounds-01.zip و A:\workspace\CAL-sounds\education.mp4. بازبینی شنیداری انسانی و اتصال UI بازند. گالری شش نمونه در A:\workspace\Cutora-Review-03\index.html و ZIP کنار آن، کنترل CRC. هیچ دارایی خصوصی یا مدل به Git اضافه نشده و تعداد تلاش مدل تدوین نمونه‌ها صفر است.
- دستورها از A:\workspace\cutora-win، با Python محیط آزمایش و والد دارایی‌ها. بازسازی آلفا باید در مقصد تازه طبق README انجام شود. برای جلوگیری از تکرار، در اینجا دستورهای تست روی خروجی موجود آمده است.

~~~powershell
$env:CAL_MOTION_TEST='A:\workspace\cal-runtime\assets-r2'
$env:CAL_TEST_DIR="$env:CAL_MOTION_TEST\Cutora-CAL-01"
$env:CUTORA_ASSETS=$env:CAL_MOTION_TEST
$env:CUTORA_STORY_TEST_ROOT='A:\workspace\story-smoke'
$env:CUTORA_TEST_LAYERS='1'
$env:CUTORA_SYNTHETIC_SPEECH='A:\workspace\speech-proof\voice1.mp4'
node node_modules/vite/bin/vite.js build --config vite.test-worker.config.ts
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts tests/creative.test.ts tests/reel-story.test.ts
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts -t 'corrects recognized'
npm.cmd run typecheck
node node_modules/vite/bin/vite.js build --config vite.production-smoke.config.ts
$env:CUTORA_REEL_ROOT='A:\workspace\cal-runtime\Local61\Cutora-ReelFactory'
$py="$env:CUTORA_REEL_ROOT\win-venv\Scripts\python.exe"
& $py scripts/reel-factory/test_chatgpt.py
& $py scripts/reel-factory/test_rows.py
& $py scripts/creative/test_templates.py
& $py scripts/creative/test_sound_mix.py
~~~

- PASS ۱۴ تست Vitest پیش از تغییر سبک و تکرار تست گفتار پس از آن، ۱۵ تست Python و کنترل‌های مستقل بالا. نسخهٔ پوشه‌ای #61 با npm.cmd run package و همان تنظیمات موقت کش Electron و SQLite بخش قبلی، سپس worker.py از #62. مسیر A:\workspace\cal-runtime\Try-Cutora-61.cmd. SQLite عدد ۴۲ داد، مدل محلی و پردازندهٔ بسته با FFmpeg خود بسته کار کردند. در پروفایل جدا، کپی فایل‌های اجرایی آزمون و مدل محلی از story-smoke استفاده شده است. این آزمون پوشش کامل تک‌کلیپ یا نصب پاک ندارد.
- FAIL اجرای Electron در محیط محدود 0x80000003. NOT RUN تعامل CAL-016 و تست دسترسی، پذیرش Blender و Resolve و نصب پاک. CAL-001، 003 تا 018 و مقیاس تولید نهایی بازند. قدم بعد بررسی Try-Cutora-61.cmd در دسکتاپ عادی، انتخاب ۳ کلیپ آزمون از A:\workspace\CAL-rows-r2 و تعیین programmer.mp4 به عنوان صدای اصلی، پیش‌نمایش، جابه‌جایی لایه و تأیید خروجی، سپس کنترل مدل‌ها در Blender قبل از افزایش تعداد است.

## ۲ دی ۱۴۰۵ — کتابخانهٔ محلی، #49، نسخهٔ آزمایشی دوم

- مبدأ 0e0213f. شاخهٔ اصلی محلی دارای docs/Jarvis_Studio_Research/ بود و دست‌نخورده ماند. fetch در checkout اصلی با Permission denied روی FETCH_HEAD متوقف شد. درخت کار جدا در A:\workspace\cutora-win با درخت origin/main برابر بود. SHA ادغام‌ها از GitHub تأیید شد.
- #50 0215497 فهرست و نصب پک اول و لایهٔ MOV، #51 a45d581 سازندهٔ مش و گالری، #52 5b0bad9 دو نمونهٔ محصول و نصب آفلاین، #53 f17d2b0 مرورگر داخل برنامه، #54 1ba1c91 ترکیب اشاره و گفتار. CAL-002 و CAL-019 در #49 تیک دارند. تمام اهداف کمی و پذیرش‌های دیگر بازند.
- Windows 10.0.26300، Node 24.22.3، Python 3.12.10، Pillow 13.0.0، FFmpeg 9.1 و بسته 9.0.2، Electron 45.1.0. رندر CPU با مش واقعی، z-buffer و تبدیل‌های سلسله‌مراتبی. هیچ مدل تدوین یا سرویس ابری برای تولید خروجی فراخوانی نشد. پنج عبارت با Piper محلی و مجزا از تدوین تولید شد. وزن صوت، رسانه خصوصی و بستهٔ باینری به Git نرفتند.
- PASS کنترل ۲۷ حلقه در ۱۳۵۰ فریم روی دو زمینه و مرز لوپ، A:\workspace\motion-qa.png. حذف و جایگزینی یک لایه روی داستان با انتخاب شروع، پایان، رنگ، مکان، سرعت و اندازه. اجرای واقعی چهار منبع مصنوعی، ۳ پیش‌نمایش، یک تأیید و خروجی در A:\workspace\story-smoke\batches\49769f7f-7781-475d-ab52-2b46b92e3f70. در ۱ ثانیه قابل مشاهده و در ۳ ثانیه غایب. هش صدای دیکودشده هر دو 89fabb9ffcf8dda2337464c8a896fb1f374d4adca7a5d8d7658a75b342684990. تصویر A:\workspace\cal-proof.png. نمونه از API داخلی تأیید شد، کلیک و پخش در پنجره هنوز تست نشده.
- PASS پک دوم در A:\workspace\CAL01\revision شامل index.html، inventory.json، ۳ شخصیت، ۱۲ حرکت، ۲۰ شیء، ۳ محیط. ۴۱ GLB شامل ۳ صحنهٔ نمایشی فقط بررسی ساختار، ۱۶ MP4 دیکود کامل، ۳ ریل 720×1280 H.264/AAC در ۲۵fps. final.mp4 پانزده ثانیه، yalda.mp4 بیست ثانیه طرح مفهومی، renovation.mp4 پانزده ثانیه شبیه‌سازی. بازبینی قاب‌ها A:\workspace\CAL01\reels-r2.png و A:\workspace\CAL01\gesture.png. صدای ربات با تغییر زیر و بمی ساخته شد. دهان تابع انرژی صداست و تطبیق واج ندارد. صداهای یلدا و بازسازی ساختهٔ محلی با ۹۶ BPM. حقوق و منشأ در scripts/creative/README.md، inventory.json و scripts/reel-factory/motion01.json.
- PASS A:\workspace\CAL01\Cutora-CAL-01-r2.zip با SHA256 برابر 42757e72624f2765c3b0574a4dffe013f968ce7c134c48a3e3783d74423dca9b، ۱۳۹ فایل ثبت‌شده و فهرست هش. آزمون CRC، نصب تازه، نصب تکراری، حذف روی پوشهٔ موقت با حفظ فایل نامرتبط. پوشهٔ فعال تست A:\workspace\cal-runtime\assets-r2. ۹ آزمون شامل خواندن ۷۶ فایل از بستهٔ واقعی و جست‌وجوی API، آزمون شناسه تکراری و هش و فایل غایب، typecheck و build رابط موفق. اسکریپت گالری در Node با DOM آزمایشی بررسی شد. فرمان‌های بازسازی کامل در scripts/creative/README.md، نمونهٔ فرمان‌های ویندوز از worktree با Python محیط Reel Factory در PATH و مسیر خروجی تازه در $dest:

~~~powershell
python scripts/motion-pack/check_loops.py ../Cutora-Motion-01
python scripts/motion-pack/test_catalog.py
python scripts/motion-pack/catalog.py ../Cutora-Motion-01 ../story-smoke/assets
$env:CUTORA_STORY_TEST_ROOT='A:\workspace\story-smoke'
$env:CUTORA_TEST_OVERLAY='1'
node node_modules/vite/bin/vite.js build --config vite.test-worker.config.ts
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts -t 'tags four'
$env:CAL_TEST_DIR='A:\workspace\cal-runtime\assets-r2\Cutora-CAL-01'
node node_modules/vitest/vitest.mjs run tests/creative.test.ts tests/reel-story.test.ts
npm.cmd run typecheck
node node_modules/vite/bin/vite.js build --config vite.production-smoke.config.ts
python scripts/creative/check.py ../CAL01/revision
python scripts/creative/package.py ../CAL01/revision ../CAL01/Cutora-CAL-01-r2.zip
~~~

- PASS npm.cmd run package روی #53 با تنظیم موقت همان electronZipDir تأییدشدهٔ d7810ab و rebuildConfig.onlyModules خالی، سپس بازگردانی تنظیمات. SQLite نسخهٔ بازشده SELECT 42، وجود هر دو انتخابگر و worker و فهرست تأیید شد. FAIL اجرای Try-Cutora.cmd و electron.exe --version هر دو 0x80000003. نصب اصلی و آرشیو واقعی تغییری نکردند. نسخهٔ تست پروفایل تازه دارد و ابزارهای کامل تدوین در آن کپی نشده‌اند.
- NOT RUN تست دستی و نصب پاک، Resolve نصب است ولی در حال اجرا نبود و پروژهٔ واقعی باز نشد. Blender در مسیرها و رجیستری پیدا نشد و pypi.org خطای DNS داشت. فایل blend ساخته نشده، اسکریپت واردکردن آزموده نشده است. GLBها ریگ مفصلی دارند. بازبینی کیفی Blender و ریگ استخوانی پیش از تکثیر ضروری است. کنترل سه‌بعدی روی فیلم، همهٔ قالب‌های R01 تا R11، چندلایه، صدای اختصاصی برندها و تعدادهای نهایی کامل نیست. انتخاب محلی مبتنی بر قواعد محدود است.
- گام بعد اجرای A:\workspace\cal-runtime\Try-Cutora.cmd در دسکتاپ معمولی و انتخاب «کتابخانهٔ سه‌بعدی» و «نمونهٔ API»، سپس اجرای دستور Blender مستند روی نسخهٔ کپی بسته با ابزار نصب‌شده و کنترل دوربین‌ها، سایه، نگاه و ریگ پیش از گسترش تولید.

## ۱ دی ۱۴۰۵ — S07، بستهٔ اول المان‌های متحرک

- روی Windows 10.0.26300 با Python 3.12.10 و Pillow 13.0.0 و FFmpeg 9.1 در A:\workspace\Cutora-Motion-01 اجرا شد. با Python محیط Reel Factory، دستورهای python motion.py و python preview.py و python verify.py را از پوشهٔ خالی حاوی اسکریپت‌های scripts/motion-pack اجرا کنید.
- PASS سه شخصیت با سه حرکت و ۹ آیکون با دو حرکت. ۲۷ فایل MOV با ۵۰ فریم، دیکد کامل و کنترل آلفا، تغییر حرکت و حاشیه. پیش‌نمایش PNG بازبینی شد. فونت گالری پس از رندر برای قابلیت انتقال تغییر کرد. آزمون zipfile.testzip روی A:\workspace\Cutora-Motion-01.zip با ۶۱ فایل موفق بود. خروجی‌ها خارج از Git هستند.
- NOT RUN تطبیق با تصویر مرجع، وارد کردن در Resolve و اتصال به انتخابگر داخل برنامه. قدم بعدی بررسی Miso-wave.mov روی لایهٔ دوم ویدئوی مصنوعی در Resolve و بررسی شفافیت و حلقهٔ حرکت است.

## ۱ دی ۱۴۰۵ — نسخهٔ آزمایشی c9aa16d

- #45 ادغام 34bb76f. تست چهار نمای سیاه و سفید با نرخ‌های ۱۲ و ۳۰ پیش از اصلاح با story-footage شکست خورد. پس از اصلاح هر ۲۰۴ فریم و مرزهای ۵۱ فریمی درست بود. #46 ادغام c9aa16d. شنیدن عبارت با صدای پیش‌نمایش و ۱۶۰ میلی‌ثانیه زمینه در هر طرف. هیچ فراخوانی جدید تدوین یا ASR ندارد.
- PASS Windows 10.0.26300، FFmpeg سیستم 9.1 و بسته 9.0.2، Python 3.12.10، Electron 45.1.0. ۱۵ تست پایتون شامل رقابت سهمیه، دو تست واقعی ویندوز، typecheck و build رابط. اجرای اول Vitest به دلیل نبود catalog-worker بعد از بسته‌بندی شکست خورد. ساخت test-worker و تکرار موفق بود. پنج بازهٔ گفتار speech-proof/preview-01.mp4 با FFmpeg به PCM تبدیل و وجود سیگنال بررسی شد. بررسی دیداری فایل‌های پیش‌نمایش و خروجی در عرض ۳۶۰، زمان‌های ۸٫۵ و ۱۰٫۵ و ۱۲٫۱۲، متن ترکیبی خوانا و نمای دوم بدون برچسب. شواهد در A:\workspace\rc-c9aa16d\labels.png و A:\workspace\story-smoke\batches\c7f149bf-ccc2-41c0-b382-cb29549b2b3d.
- فرمان‌ها از A:\workspace\cutora-win با محیط PowerShell بخش انتخاب تصویری همین سند، با همان تنظیمات آفلاین موقت Forge بخش d7810ab برای make که پس از اجرا بازگردانده شدند.

~~~powershell
& $py scripts/reel-factory/test_chatgpt.py
node node_modules/vite/bin/vite.js build --config vite.test-worker.config.ts
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts
npm.cmd run typecheck
node node_modules/vite/bin/vite.js build --config vite.production-smoke.config.ts
npm.cmd run make
& ../rc-c9aa16d/check.ps1
~~~

- PASS پوشهٔ A:\workspace\rc-c9aa16d شامل build.log، check.log و Cutora-c9aa16d-Setup.exe با SHA256 برابر CFDB1E2A5356C766F1B17A25C4927DA5248F89AF2B568C0F659A8DA771942064. تطبیق worker و asar، حضور «شنیدن عبارت»، اجرای sqlite.cjs مثل نسخهٔ قبل و ثبت ۴۲ در sqlite.txt. منتشر یا نصب نشد. نسخهٔ داخلی 0.2.14 است.
- FAIL نسخهٔ استخراج‌شده در محیط محدود با 0x80000003 خارج شد. NOT RUN پذیرش تعاملی و نصب پاک. قدم بعدی اجرای A:\workspace\rc-c9aa16d\Try-Cutora.cmd در دسکتاپ عادی با دادهٔ مصنوعی و کنترل شنیدن، توقف، اصلاح و تأیید نسخه، سپس تست نصب در ویندوز جداگانه است.

## ۱ دی ۱۴۰۵ — بستهٔ آزمایشی d7810ab پس از #41 تا #43

- PASS Windows 10.0.26300، Electron 45.1.0، FFmpeg 9.0.2 بسته. npm.cmd run make با همان تنظیم موقت آفلاین electronZipDir و onlyModules و vendorDirectory ثبت‌شده برای make7 و کنترل SHA256 کش. تنظیمات بازگردانده شد. فایل محلی A:\workspace\rc-d7810ab\Cutora-d7810ab-Setup.exe با SHA256 برابر 7CA205C2E7B842FAD9A52421D2F793A313821525844DCAD3BB1B5AAEC889B8A4 و نسخهٔ داخلی 0.2.14. نصب یا منتشر نشد.
- PASS از A:\workspace\cutora-win اجرای & ../rc-d7810ab/check.ps1 برای 7z t و استخراج، اندازه و هش RELEASES و تطبیق app.asar و worker.py. هر دو متن «رفتن به نما» و «انتخاب تصویری» در JS بسته پیدا شد. اجرای جداگانه با ELECTRON_RUN_AS_NODE=1 و دستور Start-Process .\expanded\lib\net45\Cutora.exe -ArgumentList "$PWD\sqlite.cjs" -Wait از پوشهٔ شواهد، SELECT 42 را در sqlite.txt ثبت کرد. گزارش‌ها در A:\workspace\rc-d7810ab شامل build.log و check.log هستند.
- FAIL اجرای عادی Try-Cutora.cmd با پروفایل جدا و همچنین electron.exe --version از A و مسیر موقت C هر سه با 0x80000003 بسته شدند. دسترسی Get-WinEvent مجاز نبود. علت قطعی مشخص نیست. NOT RUN نصب تمیز و پذیرش تعاملی.
- گام بعدی در دسکتاپ عادی ویندوز اجرای A:\workspace\rc-d7810ab\Try-Cutora.cmd است. با دادهٔ مصنوعی، انتخاب تصویری و پرش بین نماها، تغییر نسخه و تأیید خروجی را بررسی کنید. پیش از توزیع نسخهٔ داخلی را افزایش دهید.

## ۱ دی ۱۴۰۵ — انتخاب تصویری و بازبینی نماها

- پایهٔ GitHub 44c9f6a با درخت worktree مستقل A:\workspace\cutora-win یکسان بود. fetch در پوشهٔ اصلی به دلیل مجوز FETCH_HEAD ممکن نشد. SHA هر مرج از GitHub بررسی شد. #41 در 387d6ba انتخاب تصویری محلی، دلیل انتخاب، هشدار بخش کوتاه و تنظیمات روایت را اضافه کرد. #42 در a883341 پرش به نما در زمان تدوین‌شده و جداسازی پخش نسخه‌ها را اضافه کرد.
- پیشرفت RF04 و RF06 و RF07 و S03 جزئی است. شروع دستی از جمله صفر اولویت دارد. اگر نمونه‌ها ناکافی یا مشابه باشند، برش وسط بخش حفظ می‌شود. نور، جزئیات و تغییر تصویر معیار هستند. انتخاب موضوعی یا درک محتوای گفتار در این مرحله انجام نمی‌شود. برای بازبینی متن و خروجی همان برش حفظ می‌شود.
- PASS روی Windows 10.0.26300، Python 3.12.10، FFmpeg بستهٔ 9.0.2 و سیستم 9.1. ۱۴ تست Python، ۱۰ تست Vitest هدفمند شامل دو اجرای واقعی ویندوز با فیلم مصنوعی و سپس ۵ تست داستان شامل پرش روی مرز فریم، typecheck و ساخت renderer. اولین اجرای یکپارچه به‌دلیل نبود catalog-worker.cjs شکست خورد و پس از ساخت وابستگی گذشت. در تست جداگانه با دو فیلم ۲۵ و ۳۰ فریم و میانهٔ تاریک، شروع‌های ۱ و ۱۰ ثانیه انتخاب شدند. دیکد پیش‌نمایش و خروجی، ثبات SHA256 و صفر تلاش مدل تأیید شد. شواهد در A:\workspace\smart-review-zq3v8q47 و گزارش‌های smart-tests.log و jump-test.log زیر A:\workspace است.

~~~powershell
$env:CUTORA_REEL_ROOT = "$env:USERPROFILE\AppData\Local\Cutora-ReelFactory"
$env:PYTHONUTF8 = '1'
$py = "$env:CUTORA_REEL_ROOT\win-venv\Scripts\python.exe"
& $py scripts/reel-factory/test_chatgpt.py
& $py ../smart-proof.py
$env:CUTORA_STORY_TEST_ROOT='A:\workspace\story-smoke'
$env:CUTORA_SYNTHETIC_SPEECH='A:\workspace\speech-proof\voice1.mp4'
node node_modules/vite/bin/vite.js build --config vite.test-worker.config.ts
node node_modules/vitest/vitest.mjs run tests/chatgpt-plan.test.ts tests/reel-story.test.ts tests/story-windows.integration.test.ts
node node_modules/vitest/vitest.mjs run tests/reel-story.test.ts
npm.cmd run typecheck
node node_modules/vite/bin/vite.js build --config vite.production-smoke.config.ts
~~~

- NOT RUN آزمون مجدد کل مجموعه، نصب و مشاهدهٔ پنجره. نصاب قبلی شامل #41 و #42 نیست. قدم بعدی در دسکتاپ ایزوله npm.cmd start و بررسی عرض کم و زیاد، «انتخاب تصویری نما»، دلیل بازه‌ها، «رفتن به نما» و تعویض سریع پیش‌نمایش پیش از تأیید است. مانع اجرای قبلی Electron با کد 0x80000003 هنوز تعیین تکلیف نشده است.

## ۳۰ آذر ۱۴۰۵ — بازبینی متن گفتار داستان

- #39 روی main با 8f69acf مرج شد. اصلاح عبارت‌های فارسی از پیش‌نمایش داستان جدید، ساخت دستهٔ مستقل و تأیید جداگانه اضافه شد. تنها متن از رابط می‌آید. شناسهٔ پروژه، هش طرح، شمار عبارت‌ها و بازه‌ها بررسی می‌شوند. نسخهٔ قبلی و حافظهٔ Whisper تغییر نمی‌کنند. محدودیت فعلی، ویرایش فقط متن در زمان‌های ثابت و فقط در روایت‌های گفتاری تولیدشده با این نسخه است. دقت تشخیص خودکار تغییر نکرد.
- PASS روی Windows 10.0.26300 با FFmpeg 9.0.2 بسته و 9.1 سیستم، Python 3.12.10 و Electron 45.1.0. اجرای نخست با Whisper واقعی و فایل مصنوعی Piper انجام شد. تست تکراری با زمان‌های ذخیره‌شده هم گذشت. هش نامعتبر، فهرست خالی و متن کنترلی رد شدند. صدا پس از دیکد به PCM در هر دو پیش‌نمایش و خروجی دقیقاً یکسان بود. زمان‌ها و هش منابع تغییر نکرد. خروجی به‌طور کامل دیکد شد. صفر تلاش مدل تدوین. شواهد محلی زیر A:\workspace\story-smoke\batches در 27ac59a4-420a-4d7f-8206-eaa46a744012 و 177f2da5-dbb1-4baa-905c-f2df79033a90 و تصویر A:\workspace\check-reviewed.png. متن نهایی را تست به‌عنوان اصلاح انسانی وارد کرد.
- PASS اجرای npm.cmd run typecheck و ۱۲ تست Python. اجرای گسترده با متغیرهای بخش قبل و متغیر گفتار زیر، ۸۱ موفق، ۴ ناموفق و ۳ اجرا‌نشده در A:\workspace\suite-review.log. همان سه EPERM تغییر نام و یک EPERM ساخت junction و سه تست وابسته به دیسک. پس از افزودن مقایسهٔ PCM آزمون هدفمند و typecheck دوباره گذشتند.

~~~powershell
$env:CUTORA_STORY_TEST_ROOT = 'A:\workspace\story-smoke'
$env:CUTORA_SYNTHETIC_SPEECH = 'A:\workspace\speech-proof\voice1.mp4'
$env:CUTORA_FFMPEG_DIR = "$pwd\.tools\runtime\ffmpeg"
$env:CUTORA_LARGE_FIXTURE = '1'
npm.cmd test
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts -t 'corrects'
~~~

- PASS اجرای npm.cmd run make با تنظیمات آفلاین موقت بخش قبل. نصاب محلی A:\workspace\cutora-win\out\make\squirrel.windows\x64\Cutora-0.2.14 Setup.exe با SHA256 برابر 7C5066058D013AD7A7C7A45C2A1ED4364281A2272C9CAEDF47F302D1195E3B70 جایگزین خروجی ساخت قبلی شد. بررسی 7z، RELEASES، هش worker و SQLite داخل بسته در A:\workspace\setup-check-b11e290a0a634440bf8ee66c038857fc موفق بود. نصب فعال تغییر نکرد.
- FAIL اجرای مستقیم برنامهٔ استخراج‌شده با پروفایل ایزوله و Chrome هر دو 0x80000003. مرورگر موجود هم به صفحهٔ تست محلی متصل نشد. NOT RUN کلیک، seek و نصب پاک. گام بعدی اجرای بسته در دسکتاپ آزمایشی مستقل، بازکردن «اصلاح متن زیرنویس» و بررسی «ساخت پیش‌نمایش اصلاح‌شده» پیش از تأیید است. پذیرش RF12 باز است.

## ۳۰ آذر ۱۴۰۵ — ادامهٔ آزمون واقعی ویندوز، پس از #31

- مبنای تأییدشدهٔ GitHub برابر c2b8cc6 و درخت محلی دقیقاً یکسان بود. پوشهٔ اصلی تغییر محلی دارد و دست‌نخورده ماند. کار در A:\workspace\cutora-win روی شاخهٔ fix/exclusive-publish انجام شد. git fetch origin مجوز نوشتن FETCH_HEAD ندارد و git ls-remote origin HEAD خطای DNS می‌دهد. هر درخت با GitHub مقایسه و SHA مرج دوباره خوانده شد.
- مرج‌های main شامل #32 در 2de2ace برای انتقال تأییدشدهٔ بدون بازنویسی، #33 در d01b3c7 برای آزمون تگ و جلوگیری از صف ناقص، #34 در bf406c1 برای توقف AAC روی گفتار، #35 در 5f40ac5 برای استفادهٔ مجدد از زمان واژه‌ها، #36 در 540d5ca برای احراز پیش‌نمایش تأییدشده و #37 در 27b1f41 برای پروکسی و thumbnail است. پذیرش کامل رابط و نصب RF12 باز است.
- Windows 10.0.26300، Node 24.22.3، Electron 45.1.0، Python 3.12.10، FFmpeg 9.1 و 9.0.2 بسته، faster-whisper 1.2.1، HyperFrames 0.8.159، 7-Zip 26.00. مسیرهای زیر مختص این آزمون محلی‌اند. هیچ فیلم یا متن شخصی در آزمون استفاده نشد.

### شواهد

- PASS دو آزمون واقعی سرویس‌ها با SQLite و FFmpeg. محیط جداگانه در A:\workspace\story-smoke شامل win-venv، کد و پیکربندی rf-win و ghost-native/scripts است. چهار فیلم ۲۴، ۲۵، ۳۰ و ۵۰ فریم با یک منبع بدون صدا، ثبت دو تگ، انتخاب، سه پیشنهاد، تغییر بازه و ترتیب، fade، بررسی هش و زمان نماها، بازخوانی پیش‌نمایش‌ها و تأیید فقط یکی از سه خروجی انجام شد. شش تصویر در test-SecSQb از ۸٫۵، ۱۰٫۵ و ۱۲٫۱۲ ثانیه بررسی شدند. کاشی در راست، Atlas 60 در وسط و نصب در چپ خواناست. نمای بعدی بدون نوشته است. مدرک در batches/db686c0f-e729-45bf-a79b-6384f7c1ce80 و اجرای بعدی با تست پیکسلی در همان ریشه است. اجرای نخست به علت نبود Ghost در صف ماند. از #33 وجود فایل‌های لازم پیش از ایجاد دسته بررسی می‌شود.
- PASS تولید صدا با Piper محلی fa_IR-amir-medium، عبارت دارای Atlas 60 و مکث ۸۵۰ میلی‌ثانیه‌ای. در A:\workspace\speech-proof دو تلفظ، نمای ساکت، تغییر ترتیب و fade با مدل واقعی محلی و بدون متن مرجع رندر شدند. فایل story-check.png و deliverable-01/reel.mp4 موجودند. در مکث و نمای بی‌صدا متنی نمایش داده نشد. FAIL دقت واژگانی Whisper small در نام برند، عدد و بخشی از کلمات فارسی. زیرنویس هنوز نیازمند بازبینی است. آزمون جداگانهٔ Qwen3-ASR-1.7B روی CPU پس از بیش از شش دقیقه بدون پاسخ متوقف شد. مدل برنامه تغییر نکرد. تغییر رنگ و ترتیب با زمان‌های ذخیره‌شده و بدون فراخوانی تشخیص مجدد با reuse-words.py گذشت.
- PASS در speech-proof/ac38abce-6fb4-4f35-9824-d37908562afb از یک برش ثابت روی کلمات تشخیص‌داده‌شده، سه سبک و نسخهٔ بدون نوشته تولید شد. انتخاب برش در این آزمون ثابت بود، هیچ درخواست تدوین یا توکن واقعی اندازه‌گیری نشد. نسخهٔ بدون نوشته روی ۱۹۲ کیلوبیت تک‌کاناله در زمان ۰٫۲۱ متوقف می‌شد. تنظیم aac_coder fast روی هر دو FFmpeg گذشت. خروجی fill در اجرای اول به علت نبود پیش‌نمایش داخل فضای رندر توسط Ghost رد شد. پس از #36، کپی انحصاری پیش‌نمایش با بررسی مجدد هش و بدون اجبار رندر، خروجی موفق داد. تأیید برنامه‌ای با هش برای clean و fill، بررسی approval.json، دیکد کامل، تطبیق سه فریم در عرض ۳۶۰ پیکسل، مدت ۵٫۸۴ ثانیه برای هر جریان و همبستگی صدا با voice.wav بیش از ۰٫۹۹۹۹۵ ثبت شد. تعداد تلاش ثبت‌شده صفر ماند. تست با متن مرجع قدیمی از این اجرا جداست.
- PASS دوازده آزمون Python و typecheck. مجموعهٔ گسترده در A:\workspace\suite-final.log با فایل بزرگ‌تر از ۴ گیگابایت، تحلیل رسانه، پروکسی CPU، thumbnail و دو تست روایت، ۸۰ موفق، ۴ ناموفق و ۳ اجرا‌نشده داشت. پس از تنظیم پاک‌سازی فایل موقت، شش آزمون هدفمند مشتقات و انتقال و typecheck نیز گذشتند. FAIL سه آزمون تغییر نام به دلیل EPERM ساخت hard link و یک آزمون junction به دلیل EPERM ساخت symlink. اصل فایل هنگام تغییر نام باید تا ثبت کاتالوگ باقی بماند. این الزام تضعیف نشد. NOT RUN سه آزمون دیسک مستقل و پارتیشن هم‌دیسک، چون Get-Partition -DriveLetter A,C با خطای دسترسی CIM روبه‌رو شد.

~~~powershell
$env:CUTORA_REEL_ROOT = "$env:USERPROFILE\AppData\Local\Cutora-ReelFactory"
$env:PYTHONUTF8 = '1'
$py = "$env:CUTORA_REEL_ROOT\win-venv\Scripts\python.exe"
& $py scripts/reel-factory/test_chatgpt.py
npm.cmd run typecheck
$env:CUTORA_STORY_TEST_ROOT = 'A:\workspace\story-smoke'
$env:CUTORA_FFMPEG_DIR = "$pwd\.tools\runtime\ffmpeg"
$env:CUTORA_LARGE_FIXTURE = '1'
npm.cmd test
node node_modules/vitest/vitest.mjs run tests/story-windows.integration.test.ts tests/folder-studio.integration.test.ts -t 'tags four|scans four' --maxWorkers=1
~~~

اسکریپت‌های این اجرا بیرون Git و مخصوص همان داده‌های مصنوعی‌اند. برای تکرار از فضای تازه استفاده کنید. دستورهای اجرا شامل & $py ../speech.py و & $py ../reuse-words.py و & $py ../realstyle.py و & $py ../approve-variants.py بودند. شناسهٔ دسته در آخری مخصوص همان اجراست.

### بستهٔ محلی و ادامه

- PASS ساخت از 27b1f41 با npm.cmd run make در A:\workspace\make7.log. برای ساخت آفلاین، در نسخهٔ موقت تنظیمات Forge، electronZipDir روی پوشهٔ آرشیو کش Electron 45.1.0 با SHA256 برابر 55EABA17ABFF7B5BBA6C3BBC85068967379024FE742FE9C7FDBA9118922CCBE2 و rebuildConfig.onlyModules روی [] قرار گرفت تا از N-API موجود استفاده شود. vendorDirectory سازندهٔ Squirrel روی A:\workspace\squirrel-tools بود. این پوشه کپی vendor مربوط به electron-winstaller است که 7z.exe و 7z.dll آن از نسخهٔ محلی ۲۶ جایگزین شدند. نسخهٔ پیش‌فرض خطای Illegal System DLL Relocation داشت. تنظیمات موقت در مخزن نماند.
- فایل محلی A:\workspace\cutora-win\out\make\squirrel.windows\x64\Cutora-0.2.14 Setup.exe با اندازهٔ 235839488 بایت و SHA256 برابر 9D94CC14250036CDD876B03F222600DF6F5591D58A1A814E376B873AA4A41330. منتشر یا نصب نشده است. PASS آزمون 7z t و بازکردن با 7z x در A:\workspace\setup-check-5fe972d667ea4e25958268fc51334326، انطباق RELEASES با هش و اندازهٔ nupkg، تطبیق worker.py، اجرای SQLite بسته در حالت ELECTRON_RUN_AS_NODE=1 با SELECT 42 و نتیجه ۴۲.
- FAIL اجرای پنجرهٔ نسخهٔ استخراج‌شده با --user-data-dir جدا و --disable-gpu با کد 0x80000003 خارج شد. npm.cmd start -- -- --user-data-dir=A:\workspace\isolated-dev\profile با APPDATA و LOCALAPPDATA جدا فقط ساخت Vite را نشان داد. کد خروج صفر Forge شاهد بازشدن پنجره نیست. رویدادهای ویندوز نیز در دسترس نبودند. NOT RUN نصب روی ویندوز پاک یا نصب فعال کاربر، کلیک‌ها و seek داخل پنجره. نسخهٔ نصب‌شده و کتابخانهٔ واقعی تغییر نکردند.
- قدم بعدی در Windows مجزا با پروفایل خالی و محیط آمادهٔ ریل فکتوری، اجرای مستقیم برنامه و بررسی گزارش Application در صورت تکرار خروج. با فایل‌های مصنوعی پوشهٔ story-smoke تگ، بازبینی در ۸٫۵ و ۱۰٫۵ و پس از ۱۲، تأیید یک نسخه و خروجی را از رابط اجرا کنید. در همان محیط با امکان ساخت لینک و دسترسی خواندن اطلاعات دیسک، چهار تست ناموفق و سه تست سخت‌افزاری را تکرار کنید. دقت گفتار فارسی و امکان اصلاح کلمات پیش از تأیید هنوز نیازمند کار است.

## ۳۰ آذر ۱۴۰۵ — شواهد ویندوز و موارد باز

- مبنا با GitHub تأیید شد. fetch در checkout اصلی به دلیل منع نوشتن FETCH_HEAD و DNS ناموفق بود. تغییرات محلی حفظ شد. worktree جداگانه A:\workspace\cutora-win روی 0f91ef3 از object store محلی ساخته شد. انتقال تغییرات با GitHub و تطبیق SHA درخت انجام شد.
- مرج‌های تأییدشده روی main شامل #27 (748dce7، زمان متن دستی)، #28 (b114df9، زیرنویس عبارتی محلی آزمایشی)، #29 (aec8255، رزرو پروژه) و #30 (8a44426، زمان نسخهٔ بدون نوشته) است. پذیرش کامل RF02/RF03/RF05/RF10/RF12 باز است.
- Windows 10.0.26300، Node 24.22.3، Electron 45.1.0، Python 3.12.10، faster-whisper 1.2.1، HyperFrames 0.8.159، FFmpeg 9.1 و بستهٔ 9.0.2. دستورها در PowerShell از worktree اجرا شدند. اسکریپت‌های شواهد بیرون Git هستند و برای تکرار باید پوشهٔ مقصد تازه تعیین شود.

~~~powershell
$env:CUTORA_REEL_ROOT = "$env:USERPROFILE\AppData\Local\Cutora-ReelFactory"
$env:PYTHONUTF8 = '1'
$py = "$env:CUTORA_REEL_ROOT\win-venv\Scripts\python.exe"
& $py scripts/reel-factory/test_chatgpt.py
node node_modules/vitest/vitest.mjs run tests/chatgpt-plan.test.ts tests/reel-story.test.ts tests/reel-factory-history.test.ts
npm.cmd run typecheck
npm.cmd test
& $py ../proof.py
& $py ../asr.py
& $py ../reference.py
& $py ../final.py
& $py ../clean2.py
$env:PATH = "$pwd\.tools\runtime\ffmpeg;$env:PATH"
& $py ../proof902.py
~~~

- PASS ده آزمون Python و شانزده Vitest متمرکز. typecheck پیش از اصلاح آخر گذشت. رقابت دو اتصال SQLite فقط یک برنده داشت. سیاست در اولین رزرو ثابت می‌شود. پیش‌فرض personal بدون سقف پروژه است. سقف را پیش از اولین اجرا طبق راهنمای ویندوز تعیین کنید. رزرو تماس قطعی یا هزینه نیست. رکورد قدیمی بدون شمارنده نامعلوم باقی می‌ماند.
- PASS پردازشگر در A:\workspace\evidence1 و A:\workspace\evidence902 با چهار فیلم مصنوعی ۲۵، ۳۰، ۲۴ و ۵۰ فریم، یکی بی‌صدا. سه طرح مستقیم با ترتیب متفاوت و زمان و هش در project-*.json، تنها یک finalize_story. شش PNG در هر پوشه، متن فارسی و Atlas 60 خوانا در ۸٫۵ و ۱۰٫۵ و غایب در ۱۲٫۱۲ ثانیه. هش منابع ثابت ماند. انتخاب دو تگ و ویرایش از UI آزمایش نشده.
- PASS تشخیص واقعی محلی روی سکوت و بوق با نتیجهٔ no-speech. رندر برش با fade از متن مرجع در evidence1/asr/reference.mp4. تکرار بازه در همان دسته و خروجی از متن قبلی استفاده می‌کند. دستهٔ جدید دوباره ASR اجرا می‌کند. NOT RUN گفتار مثبت فارسی، فقط صداهای انگلیسی OneCore موجود بود. سبک‌های کلمه‌ای چندمنبعی هنوز پیاده نشده‌اند.
- PASS برش منفرد با متن مرجع ده‌کلمه‌ای و صدای سینوسی، بدون مدل تدوین. رندر واقعی plain.mp4، color.mp4 و fill.mp4، تأیید برنامه‌ای هش fill و رندر fill-final.mp4. مقایسهٔ تصویری check-fill.png و check-fill-final.png در ۰٫۹، ۲٫۱۳ و ۳٫۰۷ ثانیه. clean-preview2.mp4 و clean-final2.mp4 پس از اصلاح هر دو جریان ۴٫۸ ثانیه، همبستگی صدا با WAV بیشتر از ۰٫۹۹۹۹ و انتهای ساکت. دیکد کامل با ffmpeg -v error -xerror -i INPUT -f null - برای سه پیش‌نمایش داستان و خروجی، سه سبک، نسخهٔ نهایی fill و دو نسخهٔ بدون نوشته گذشت. تطابق گفتار واقعی و تأیید کاربر در UI اثبات نشده.
- FAIL مجموعهٔ عمومی در A:\workspace\suite2.log با ۶۹ موفق، ۱۰ ردشده از اجرا و ۶ شکست در folder-studio و importer شامل EPERM لینک، ENOENT و وضعیت انتقال. علت تمامی شکست‌ها مستقل تأیید نشده. npm.cmd run test:production-ui فقط build را نشان داد. اجرای مستقیم node_modules/electron/dist/electron.exe --version و out/Cutora-win32-x64/Cutora.exe --user-data-dir=A:\workspace\cutora-smoke-profile --disable-gpu با پروفایل جدا، کد 0x80000003. NOT RUN مسیر تعاملی.
- FAIL npm.cmd run make ابتدا fetch و سپس node-gyp. با تنظیم موقت packagerConfig.electronZipDir به کش بررسی‌شده و rebuildConfig.onlyModules به آرایهٔ خالی برای SQLite آمادهٔ N-API، بستهٔ بازشدهٔ قبل از #30 ساخته شد. Squirrel هنگام اجرای 7z.exe با Illegal System DLL Relocation متوقف شد. هر دو 7z و 7z-x64 همین خطا را دارند. گزارش A:\workspace\make3.log. فایل ناقص nupkg نصاب نیست. نصب و آزمون سیستم پاک انجام نشد. هیچ نصب فعالی تغییر نکرد.
- اقدام بعدی در نشست دسکتاپ ایزوله با پروفایل آزمایشی و محیط محلی مستقل، npm.cmd start و بررسی دو تگ «خرید کاشی» و «کاشی‌کاری»، seek و تأیید تنها یک خروجی. صدای مصنوعی فارسی با مکث تهیه و زمان کلمات را با تشخیص واقعی مقایسه کنید. شکست‌های فایل‌سیستم را بازآزمایی و سپس از main جدید نصاب بسازید و در ماشین پاک بررسی کنید.

## ۲۰ دسامبر ۲۰۲۶ — گزارش تلاش‌های مدل در تاریخچه (RF05، بخشی)

- از main پس از #25، یعنی `a21f377`، ادامه یافت. تاریخچه برای هر دسته و مجموع حداکثر ۵۰ دستهٔ خوانده‌شده، تلاش‌های رزروشده را برای ChatGPT و مدل محلی جدا نمایش می‌دهد. دادهٔ قدیمی یا نامعتبر «نامشخص» است؛ این عدد توکن، هزینه یا رسید ارسال سرویس نیست. نسخهٔ مقایسهٔ زیرنویس به جمع اضافه نمی‌شود. گزارش از وضعیت محلی می‌آید و متن گفتار، مسیر رسانه و اعتبارنامه را نمی‌خواند.
- فیکسچر UI قدیمی با قرارداد چندتگی هماهنگ شد. در لینوکس typecheck کامل، ۷۵ تست Vitest (۱۰ اجرا نشده به‌علت شرط محیط)، ۱۸ تست Python و build رابط و فیکسچر رابط پاس شدند. اجرای تعاملی Windows/Electron انجام نشد. هیچ مدل یا حسابی فراخوانی نشد.
- قدم بعدی مستقل: تعریف تعلق دسته به پروژه و رزرو اتمی سقف پروژه پیش از درخواست. این گزارش سقف جدید اعمال نمی‌کند. آزمون بومی ویندوز، نصاب و حساب زنده بازند.

## ۲۰ دسامبر ۲۰۲۶ — تحویل‌های RF10، RF06، RF07، RF03 و اصلاح RF02

مبنا c2cf4ef621ae143bc32d724c5eaaf4cb38b8db19. اتصال این نشست Linux بود. A:\Projects\Cutora و /mnt/a/Projects/Cutora موجود نبودند. پوشهٔ اولیه گیت بدون remote و با تغییرات قبلی بود و دست‌نخورده ماند. fetch مستقیم در نسخهٔ مستقل خطای زنجیرهٔ TLS داشت. فایل‌های موردنیاز از GitHub در SHA مشخص خوانده شدند. تست‌ها روی زیرمجموعهٔ مرتبط ریپو انجام شده‌اند. هیچ آزمون یا به‌روزرسانی روی رایانهٔ کاربر انجام نشد.

- #21 581d3fcbe750a103868df08bf1064e3346ad6a06، ادغام cbe4fc37d23ff248c65f0f7d840b006ec8163ff4. تأیید نسخه در پخش‌کننده، بررسی هش پیش‌نمایش، طرح، ساخت و محتوای نسخه، خروجی جدا در deliverable-01-caption-{plain,color,fill,clean}/reel.mp4 و approval.json. برای مقایسه‌های قدیمی بدون snapshot یک بار ساخت دوباره لازم است. نسخهٔ پاک از plate.mp4 و voice.wav همان برش ساخته می‌شود. رسانه و پوشهٔ اولیه تغییر نمی‌کنند. این شاخهٔ خروجی بستهٔ کامل متادیتا نیست. آزمون رندر نهایی زیرنویس‌دار از جایگزین HyperFrames استفاده کرد.
- #22 162fd5b1a6b9558c8003eb022eae8cfa78b3aa27، ادغام d01c3214c7aedc0eff7f7836fc0157f590bbfab0. اجتماع تگ‌ها، مسیر مستقل یا داستان محلی از ۲ تا ۱۲ منبع متمایز، سه پیشنهاد بر اساس دو تگ، ترتیب، ریتم، رنگ، برش یا محو، نوشتهٔ دستی و تأیید مستقل. پیشنهادها طبق تگ و نیمه‌های مجزای فایل‌اند. تحلیل معنایی، تشخیص نتیجهٔ کار و زیرنویس خودکار گفتار برای روایت ترکیبی هنوز باز است. کمبود منبع یا زمان قابل استفاده خطا می‌دهد. ویرایش مجدد با همان انتخاب یک دستهٔ جدید می‌سازد.
- #23 1f50ed088e22b840baafb74d2b698c572ea18112، ادغام 4522c7b0ed627bedb594d734b4c6320f7676f1dc. بازهٔ دستی نسبت به بخش تخصیص‌یافته، قاب عمودی، افقی و مربع، نام و زمان منبع. زمان‌ها با دقت ۱/۲۵ ثانیه. story.json شامل هش هر منبع، بازه و تنظیمات. رندر مجدد با طرح یا منبع متفاوت رد می‌شود.
- #24 59230bd5d77ac34d991a71aeec0a57759c2aa284، ادغام fd5548a01e81bd2e011ff82f8cadf8cec71de3c6. صف محلی در مرز بین دو مورد توقف، ادامه و لغو دارد. پایان کار جاری حفظ می‌شود. بازیابی وسط مرحله، درخواست ابری و ادامهٔ اجرای نامطمئن مجاز یا تکمیل‌شده فرض نشود. بررسی دستی قطع و تکرار روی CLI با وضعیت paused، cancelled و زمان تغییر ثابت پیش‌نمایش موفق.
- 89e1a48d6b985623be18cf0187a5889569d9186e. آزمون تاریخچه در ابتدا به‌دلیل story=false اضافی برای دستهٔ قدیمی شکست خورد. اکنون فقط برای روایت مشترک فیلد story ثبت می‌شود. آزمون جداگانهٔ عدم افشای جزئیات منبع موفق بود.

### شواهد قابل تکرار

- Node 24.24.0، نصب npm ci --ignore-scripts و npm rebuild better-sqlite3. typecheck محدودهٔ بازیابی‌شده با تعریف محلی Window.cutora از نوع CutoraApi و ساخت Vite renderer و test-worker موفق. ۲۶ Vitest در چهار فایل chatgpt-plan، folder-studio.integration، reel-factory-history و reel-story موفق. یک آزمون دیسک دوم بدون CUTORA_STUDIO_SECOND_DISK اجرا نشد. ۱۸ آزمون Python با unittest discovery در tests موفق. این تعداد جای نتیجهٔ کل مجموعه را نمی‌گیرد.
- فایل‌های آزمایشی زیر /tmp/rft/batches در محیط موقت لینوکس بودند و وارد ریپو نشدند. آزمون مستقل 60acc64f-b685-4c1d-be77-a521def5f983/ از ورودی CLI تا کلیپ بدون ترک صدا، پیش‌نمایش، تأیید آزمایشی، خروجی و کاور موفق. برای 00000000-0000-0000-0000-000000000020/ از پروژهٔ برش مصنوعی آماده و صدای eSpeak فارسی «کاشی Atlas 60 رو انتخاب کردیم… بعد نوبت نصب رسید» استفاده شد. خروجی پاک H.264 پنج ثانیه، AAC با مدت ۴٫۸۸۳ ثانیه، دیکود کامل، SHA-256 منبع ثابت، شمارندهٔ مدل صفر. این مسیر صحت ASR یا زمان‌بندی کلمه را اثبات نمی‌کند.
- 95f998bd-7c6c-4e1d-b6cb-44909900d277/ شامل preview-01.mp4 تا preview-03.mp4 و فقط deliverable-03/{reel.mp4,cover.png,story.json} است. تست از SQLite و تگ‌های خرید کاشی و کاشی‌کاری به ReelFactory و worker.py واقعی با کد بالادست پین‌شده و راه‌انداز Python لینوکسی رسید. نرخ‌های ۲۴، ۳۰، ۲۵ و ۶۰، یک منبع بدون صدا و نرخ‌های صوتی متفاوت. خروجی ۱۹۲۰×۱۰۸۰، شروع دستی ۲٫۱۶ و مدت ۱٫۶ برای شات اول، حفظ چهار هش و دیکود کامل. در نمونهٔ 360×640 ترتیب اشتباه متن ترکیبی دستی با جهت‌دهی و فونت اصلاح و فریم دوباره بررسی شد. پشتیبانی libass و فونت‌های واقعی ویندوز بررسی نشده است.
- مدل تدوین در تست سری درخواست نداشت. مصرف حساب توسعه در دسترس نبود. این شمارنده برآورد توکن یا پول نیست. هیچ رسانهٔ شخصی، نشست حساب یا سرویس پولی به کار نرفت.

### قدم بعد روی ویندوز

۱. از PowerShell مسیر، remote و وضعیت محلی را بررسی کن. پس از fetch و حفظ تغییرات فقط روی نسخهٔ سازگار به‌روز ادامه بده. از محیط آمادهٔ Reel Factory و FFmpeg دارای subtitles استفاده کن. دستور زیر برای fixture مصنوعی است و پوشهٔ آزمایشی جدا در محیط ریل می‌سازد. روی ویندوز سازگاری ABI ماژول SQLite با Node اجرای تست را بررسی کن.

```powershell
$env:CUTORA_STORY_TEST_ROOT = Join-Path $env:LOCALAPPDATA 'Cutora-ReelFactory'
npm test -- tests/folder-studio.integration.test.ts tests/reel-story.test.ts tests/reel-factory-history.test.ts tests/chatgpt-plan.test.ts
Remove-Item Env:CUTORA_STORY_TEST_ROOT
```

۲. برنامهٔ واقعی را با npm start اجرا کن. فقط گفتار فارسی مصنوعی با نام لاتین، عدد و مکث و کلیپ مصنوعی بدون ترک صدا را تگ بزن. seek، پخش بومی، توقف و ادامه، مقایسه و تأیید صریح رنگ/پرشدن/عبارت و پاک، دیکود، صدا، SHA و همگامی متن را روی نمایشگر باریک کنترل کن. بررسی دستی نتیجهٔ نهایی HyperFrames و پوشه‌های جدا الزامی است. RF01 ورود زنده پس از مجوز جدا، RF03 بازیابی کامل، RF05 بودجه پروژه، RF12 نصب تمیز و سایر شروط بازند. هیچ Issue در این نوبت بسته نشد.


## ۲۰ دسامبر ۲۰۲۶ — مقایسهٔ زیرنویس از روی پیش‌نمایش موجود

- RF10: برای پیش‌نمایش گفتاری ساخته‌شده، عبارت، تغییر رنگ یا پرشدن کلمه را می‌توان از همان ویدیو مقایسه کرد. نسخهٔ مقایسه از پروژهٔ برش‌خورده و صدای همان خروجی کپی جدا می‌گیرد؛ ASR، انتخاب برش و مدل تدوین دوباره اجرا نمی‌شوند. نسخهٔ قبلی هم دست‌نخورده می‌ماند و تکرار سبک آماده فایل موجود را استفاده می‌کند.
- نسخهٔ مقایسه فعلاً برای تماشا است؛ تأیید رندر نهایی همچنان برای پیش‌نمایش اولیه است. خروجی پاک همراه صدا و تأیید رندر نسخهٔ منتخب گام بعد RF10 هستند.
- ۶۸ آزمون TypeScript، ۱۴ آزمون Python و typecheck پاس شدند. دو آزمون جدید مرز پروژه/طرح/صدا، بازیافت نسخه، نبود فراخوانی مدل و رفتار خطا را بررسی می‌کنند. در این دو آزمون رندر HyperFrames جایگزین شده؛ کیفیت بصری فارسی و پخش رابط Electron ویندوز تأیید نشده‌اند.



## ۲۰ دسامبر ۲۰۲۶ — جلوگیری از پردازش مجدد پس از قطع

- RF03: بررسی دوبارهٔ دسته زیر قفل مشترک، پیش‌نمایش و خروجی کامل را دست نمی‌زند. آیتمی که در وضعیت میانی باقی مانده به «نیاز به بررسی» می‌رود و شمارندهٔ درخواستش حفظ می‌شود. بدون رضایت معتبر، فقط آیتم‌های در صف به خطای ورود می‌روند؛ پیش‌نمایش و خروجی قبلی از بین نمی‌روند. رندر نیمه‌کاره خودکار از نو اجرا نمی‌شود.
- آزمون مصنوعی بازگشایی بدون رضایت پاس شد. تشخیص خودکار قطع بعد از بستن برنامه، لغو/ادامهٔ کنترل‌شده از رابط، و آزمون قطع واقعی Windows بازند.

## ۲۰ دسامبر ۲۰۲۶ — انتخاب سبک زیرنویس پیش از ساخت پیش‌نمایش

- RF10: پیش از ارسال دسته، بین سبک پیش‌فرض، عبارتی، تغییر رنگ کلمه و پرشدن کلمه انتخاب می‌شود. انتخاب در دسته ذخیره و بعد از دریافت طرح تدوین اعمال می‌شود، پس خود انتخاب درخواست مدل نمی‌سازد و برش‌ها را تغییر نمی‌دهد.
- این رفتار در سطح قرارداد و کش آزموده شد. آزمایش دیداری فارسی/انگلیسی روی خروجی Windows، مقایسهٔ A/B از یک پیش‌نمایش موجود، و امکان خروجی پاک بدون زیرنویس هنوز بازند.

## ۲۰ دسامبر ۲۰۲۶ — پخش پیش‌نمایش داخل کتابخانه

- RF07: پیش‌نمایش از داخل همان پنل قابل پخش، توقف و جابه‌جایی روی زمان است. مسیر فایل به رابط نمی‌رسد؛ پروتکل محلی تنها فایل معتبر همان دسته را با مجوز کوتاه‌مدت پخش می‌کند. در صورت خطای codec، باز کردن با پخش‌کنندهٔ سیستم در دسترس است.
- تاریخچه و جزئیات دسته دیگر دو پنل هم‌پوشان نیستند. رندر نهایی همچنان تأیید صریح می‌خواهد. ساخت/تغییر بازه به‌صورت دستی و نمایش منشأ هر برش هنوز در RF07 باز است.
- آزمون واقعی خواندن بازهٔ فایل و رد شناسه یا مرحلهٔ نامعتبر پاس شد؛ پخش در رابط Electron ویندوز هنوز بررسی نشده.

## ۲۰ دسامبر ۲۰۲۶ — نخستین پیش‌نمایش محلی فیلم بی‌گفتار

- RF04: در گزینهٔ محلی، اگر گفتار پیدا نشود، FFmpeg نماهای زمان‌دار را نمونه‌برداری می‌کند و بر اساس روشنایی، جزئیات و تغییر تصویر یک بازهٔ پیوستهٔ حداکثر ۱۰ ثانیه‌ای پیشنهاد می‌دهد. کلیپ سیاه به «نیاز به بررسی» می‌رود. این انتخاب بدون مدل تدوین یا انتقال فریم است؛ مسیر صریح ChatGPT همچنان در نبود گفتار متوقف می‌شود.
- پیش‌نمایش ۳۶۰×۶۴۰ است. پس از تأیید و بررسی دوبارهٔ هش اصل، پیش‌نمایش و بازه، خروجی ۱۰۸۰×۱۹۲۰، کاور و مشخصات بازه ساخته می‌شوند. صدای محیط در صورت وجود در پیش‌نمایش حفظ می‌شود. هیچ SRT یا کپشن گفتاری ساختگی تولید نمی‌شود.
- سه آزمون FFmpeg مصنوعی روی لینوکس پاس شدند: ویدیوی بدون ترک صوتی با پیش‌نمایش/خروجی و حفظ هش اصل، رد پیش‌نمایش دستکاری‌شده و حفظ ترک صوتی، و رد کلیپ سیاه. معیار کامل RF04 شامل تشخیص قابل‌ارزیابی لرزش/تکرار و آزمون مسیر واقعی ویندوز هنوز باز است. تدوین مشترک RF06 پیاده نشده.

## ۲۰ دسامبر ۲۰۲۶ — شمارنده و سقف درخواست هر ویدیو

- RF05، بخش محلی و قابل آزمون: تلاش مدل پیش از ارسال در وضعیت دسته به‌صورت اتمیک ثبت می‌شود. در مسیر ChatGPT سقف هر ویدیو یک تلاش و در Qwen محلی دو تلاش است. استفاده از طرح کش‌شده تلاش جدید نمی‌سازد. اگر پردازش وسط کار قطع شود، ممکن است آخرین تلاش رزروشده به سرویس نرسیده باشد؛ این عدد توکن یا مبلغ نیست.
- عدد در تاریخچهٔ هر ویدیو هم دیده می‌شود؛ وضعیت‌های قدیمی بدون شمارنده صفر تلقی نمی‌شوند. درخواست‌های بررسی مدل محلی شمارش تولید را تغییر نمی‌دهند. اجرای دوبارهٔ دسته فقط آیتم‌های در صف را پردازش می‌کند؛ بازیابی صریح آیتم نیمه‌کاره برای RF03 باز است.
- هفت تست Python، هشت تست متمرکز TypeScript و typecheck پاس شدند. ورود واقعی، اندازه‌گیری توکن/هزینه و بودجهٔ سطح پروژه هنوز پذیرش نشده‌اند. برای ویدیوی بی‌گفتار یا خروجی واقعی، RF04/RF10 مستقل‌اند.

## ۲۰ دسامبر ۲۰۲۶ — خط مبنا و تاریخچهٔ Reel Factory

- PR #13 پس از چهار آزمون کش طرح و بررسی diff در main ادغام شد. کش فقط همان دسته است و صرفه‌جویی واقعی هر ویدیو هنوز اندازه‌گیری نشده.
- آزمون محلی مشخص کرد تغییر worker در #13 با fingerprint ثابت مسیر آنلاین همگام نبود. fingerprint دقیق نسخهٔ بررسی‌شده به‌روزرسانی شد و آزمون نگهبان همگامی بسته اضافه شد؛ این نتیجه آزمون ورود واقعی نیست.
- RF02: تاریخچهٔ اخیر از فایل‌های وضعیت واقعی دیسک خوانده می‌شود و در کتابخانه می‌توان دستهٔ قبلی را باز کرد. فهرست حداکثر ۵۰ دستهٔ اخیر است؛ دستهٔ ناخوانا خطای جدا دارد و مسیرهای منبع به رابط ارسال نمی‌شوند. چهار آزمون تاریخچه/fingerprint، چهار تست mock مدل، چهار تست کش و typecheck پاس شدند. نصب، رابط Electron ویندوز و بازیابی کارِ قطع‌شده تأیید نشده‌اند؛ RF02/RF03 باز می‌مانند.
- گام بعد: سنجش درخواست هر فایل و سقف بودجه، سپس آزمون مسیر پردازش در ویندوز با دادهٔ مصنوعی. ورود زنده، انتشار و دسترسی به رسانهٔ شخصی انجام نشد.


## ۱۸ دسامبر ۲۰۲۶ — مصرف توسعه و برنامه تدوین
- [راهنما](../planning/TOKEN_ECONOMY.md) و RF01 تا RF12. اسکریپت scripts/dev/graphify_local.py از graphifyy 0.9.131 در محیط مجزا استفاده می‌کند. در لینوکس روی سه فایل مرتبط ۵۱ گره و ۹۰ یال، اجرای دوم ۳/۳ از کش، explain و path موفق. ایندکس کامل ویندوز اجرا نشد.
- worker.py فقط طرح موفق با مدل، متن و زمان‌بندی یکسان را در حافظهٔ همان دسته استفاده مجدد می‌کند. چهار آزمون مصنوعی python tests/test_cutora_plan_cache.py موفق. اتصال زنده، رندر و آزمون جامع ویندوز بازند. هیچ RF به‌طور کامل پذیرش نشده.
- بعد از پیشنهاد مدل، روی ویندوز ایندکس و آزمون‌های موجود RF01 را اجرا کن. سپس RF02 و RF05 را برای سنجش درخواست، کنترل سقف و گزارش هزینه هر خروجی ادامه بده. وضعیت اجرای قبلی در پایین حفظ شده.

## ۱۵ دسامبر ۲۰۲۶ — [نقشهٔ توسعه](../planning/REEL_AUTOMATION.md) و RF01 در حال آزمون

- تسک‌های GitHub شمارهٔ ۱ تا ۱۲ ایجاد شدند. RF01 در سورس شامل اتصال اختیاری تک‌حساب، PKCE و بررسی امضا، فهرست مدل، رضایت در پنجرهٔ بومی، انتقال توکن در ورودی خصوصی پردازشگر و درخواست محدود برای متن گفتاری است. وضعیت مرحله و مدل در آخرین دسته نمایش داده می‌شود. مرکز کامل پردازش و فیلم بی‌گفتار هنوز RF02 و RF04 هستند.
- Node 24.22.3 و محیط پایتون ریل فکتوری قبلی. typecheck موفق، چهار آزمون TypeScript با بازگشت واقعی loopback و سرویس شبیه‌سازی‌شده و چهار آزمون پایتون با پاسخ مصنوعی موفق. پوشش شامل رد ورود، امضای نامعتبر، انتخاب مدل، قطعی جریان، محدودیت مصرف و برش نامعتبر است. آزمون کامل Vitest شامل ۵۶ موفق، ۹ ردشده از اجرا و ۶ ناموفق بود. همان شش شکست در دو مجموعهٔ folder-studio و importer روی کپی مستقل 67f6a81 هم بازتولید شد. محدودیت ساخت link و junction، وضعیت انتقال و فایل جانبی در این محیط نیازمند بازبینی بیرون از محیط محدودند.
- پذیرش زندهٔ RF01 باز است. DNS محیط برای auth.openai.com خطای ENOTFOUND داد. ورود واقعی، استنتاج حساب، رندر با تصمیم مدل آنلاین، رابط در ویندوز و بسته‌بندی جدید آزمایش نشده‌اند. نسخهٔ نصب‌شده و نصاب ۰٫۲٫۱۴ دست‌نخورده‌اند. رسانهٔ خصوصی منتقل نشد.
- گام بعدی روی ویندوز دارای شبکه، اجرای سورس و [آزمون ورود و پیش‌نمایش گفتاری مصنوعی](REEL_FACTORY_WINDOWS.md) با تأیید صاحب حساب است. نام مدل مجاز، تعداد درخواست، بازه‌های معتبر و پخش پیش‌نمایش را بدون اطلاعات خصوصی ثبت کنید. تا آن زمان RF01 را نبندید.

## ریل فکتوری روی ویندوز — 0.2.14 — ۱۵ دسامبر ۲۰۲۶

- **RF-WIN-01، Pass:** روی Windows، از ویدیوی مصنوعی با گفتار فارسی تولیدشدهٔ محلی، سه بازهٔ نامتوالی در ترتیب روایی متفاوت توسط Reel Factory و Ghost Editor تدوین شدند. پیش‌نمایش، رندر نهایی 1080×1920 H.264/AAC در 25fps و 16.36s، کاور PNG، SRT، عنوان و کپشن واقعاً ساخته شدند. فایل کامل decode شد و SHA-256 ویدیو `E0EACE9B38B985F393B1595005EEC9810624705BB6403203595AF9219938961B` است. این آزمون تدوین با متن مرجع و زمان واژهٔ تقریبی انجام شد. محل محلی artifact، `%LOCALAPPDATA%/Cutora-ReelFactory/pilot-projects/windows-pilot/deliverables/r01` است.
- **RF-BATCH-01، Pass:** در Electron 45.1.0، دو نتیجهٔ فیلتر تگ مصنوعی با دکمهٔ واقعی ارسال شدند. worker ویندوز در پس‌زمینه برای نمونهٔ گفتاری متن محلی، طرح Ollama، پیش‌نمایش و با تأیید مسیر آزمون، رندر نهایی و پنج فایل تحویل ساخت. نمونهٔ بی‌صدا وضعیت صریح نیاز به بررسی گرفت. در این آزمون از SQLite، مسیر UI و bridge واقعی استفاده شد. تأیید native dialog در harness جایگزین شد. نتیجه در `%LOCALAPPDATA%/Cutora-ReelFactory/batches/f0b3a9c4-0e7d-43f3-b6c7-3ce58510226f/deliverable-02` است. هیچ فایل واقعی کتابخانه آزمایش یا ارسال نشد.
- **آزمون‌ها و نسخه‌ها:** typecheck Pass، Vitest ۶۳ Pass و ۴ Skip، smoke واقعی رابط و worker با `CUTORA_REEL_FACTORY_SMOKE=1` سیزده checkpoint Pass. مقایسهٔ اولیهٔ suite upstream پس از اصلاح قفل و UTF-8، ۶۰ Pass، ۳ Skip و ۲ Fail داشت. یکی از تست‌ها SIGKILL یونیکس را انتظار دارد و دیگری پروفایل Codex upstream را مقابل مدل‌های موجود می‌سنجد. بازه‌گزینی Qwen با JSON schema و اعتبارسنجی محلی به پایلوت UI رسید. کیفیت گفتار روی صدای مصنوعی محدود بود. پوشش طولانی‌مدت، تایم‌لاین مشترک چند منبع و تحلیل نماهای بی‌گفتار آزموده نشده‌اند.
- **محیط و انتشار:** Python 3.12، Node 24.22.3، FFmpeg ویندوز، Chrome، HyperFrames 0.8.159، Ghost Editor `a87f400` و Reel Factory `e66e50b`. ASR با faster-whisper-small روی CPU و پیشنهاد با Ollama و `qwen3.5:4b` موجود اجرا شد. راه‌انداز و مراحل استفاده در [راهنمای ویندوز](REEL_FACTORY_WINDOWS.md) هستند. ساخت Squirrel 0.2.14 Pass. فایل نصاب در `out/make/squirrel.windows/x64/Cutora-0.2.14 Setup.exe` است. گزارش‌ها و تصاویر شخصی پژوهش Jarvis از Git عمومی خارج ماندند و جزئیات قبلی STATUS در یادداشت محلی حفظ شدند.
- **RF-INSTALL-01، Pass:** راه‌انداز مستقل محیط ریل فکتوری روی همین سیستم با نسخه‌های pin‌شده تکمیل شد و وزن‌های YuNet و Whisper با SHA-256 بررسی شدند. نصب silent کاتورا exit=0 و ProductVersion برابر 0.2.14 بود. پس از شروع برنامه، پنجره و نمای کتابخانه در فایل اجرایی پوشهٔ app-0.2.14 مشاهده شدند. SHA-256 نصب‌کننده `85879FEF3DC9BB34D3BAF3E9142033E54BA11E1EE71E1BF413B1492DE9C4E4F6` است.
- **اقدام بعدی دقیق:** روی یک کپی مجاز از یک ویدیوی واقعی و گفتاری فارسی، کیفیت انتخاب روایت و دقت SRT را قبل از استفادهٔ روزمره بازبینی کن.

## تعیین مسیر Reel Factory — ۱۴ دسامبر ۲۰۲۶

- کاربر نقش کاتورا را برای این جریان مشخص کرد: دسته‌بندی و تگ، فیلتر، انتخاب چند فایل و تحویل به Reel Factory. موتور خود Reel Factory مسئول تدوین و خروجی است و Resolve پیش‌نیاز این جریان نیست. پیشنهاد Resolve در گزارش پژوهش پایین، وضعیت پیش از این تصمیم است.
- قرارداد آماده‌سازی فایل منتخب از قابلیت پردازش آن جداست. ورودی فعلی upstream یک ویدیوی گفتاری به‌ازای هر پروژه است. اجرای گروهی مستقل به صف نیاز دارد؛ ریلز مشترک از چند منبع و تحلیل بصری کاشی‌کاری بی‌گفتار نیازمند توسعه و آزمون‌اند. در این به‌روزرسانی کد یا نصب تغییر نکرد و آزمون تازه اجرا نشد.
- اقدام بعدی برای شروع پیاده‌سازی: پیش از کدنویسی رابط کاتورا، یک اجرای آزمایشی مستقل از خط تدوین Reel Factory با fixture گفتاری فارسی روی محیط سازگار یا پورت ویندوز انجام شود و ایجاد MP4، کاور و SRT با خط تولید اصلی اثبات شود. آزمون باید بدون ارسال رسانه، متن یا فریم خصوصی انجام شود.

## بررسی Reel Factory — ۱۴ دسامبر ۲۰۲۶

- [گزارش بررسی و طرح اتصال](../research/REEL_FACTORY_REVIEW_2026-12-14.md) برای Reel Factory در commit `e66e50b` و checkout کاتورا `0.2.13`. پیشنهاد فنی بررسی، اقتباس از منطق سناریو، نقد و زیرنویس محلی و استفاده از بستهٔ فعلی کاتورا برای تدوین در Resolve است.
- شواهد جدید: در Python 3.12/pytest 9.2.0 روی Windows، ۱۵ تست مستقل فارسی/کادربندی upstream Pass. اجرای CLI و جمع‌آوری سه ماژول تست upstream به‌علت نبود `fcntl` Fail. آزمون‌های موجود تولید و تحلیل کاتورا با FFmpeg همین checkout، ۱۰ Pass. پذیرش یکپارچهٔ ریلز/Resolve، رندر upstream و استنتاج مدل محلی Not Run. تغییرات این بررسی محدود به مستندات است.
- اقدام بعدی پیشنهادی برای پیاده‌سازی: یک سناریوی fixture با سه بازهٔ نامتوالی را از طریق `ProductionShot` و handoff فعلی به پروژه‌ای آزمایشی در Resolve وارد کن و ترتیب و نقاط برش را تا یک فریم بسنج.

## اتصال محلی به جارویس

- مشاهدهٔ همین سیستم: Resolve 21.1.2.10 و `ResolveMCP.exe` با امضای معتبر Blackmagic نصب‌اند. ابزار رسمی فهرست قابلیت‌ها را برگرداند. پس از باز شدن Project Manager، درخواست فقط‌خواندنی `get_resolve_status` پاسخ نداد. اتصال زنده و امکان ساخت تایم‌لاین هنوز تأیید نشده‌اند. ابتدا یک پروژهٔ آزمایشی جدا در Resolve باز شود، سپس خواندن وضعیت و ورود handoff دوباره بررسی شود.

- بستهٔ موجود تدوین از طریق همان دکمهٔ کپی درخواست به جارویس یا Codex داده می‌شود. `scripts/inspect-director-job.mjs` نسخهٔ تأییدشده، بازه‌ها و در حالت `--verify-media` هش منابع را می‌سنجد و نقشهٔ پیشنهادی زمان‌بندی را برمی‌گرداند. این مرحله فقط خواندنی است.
- TypeScript typecheck موفق بود. روی یک ویدئوی مصنوعی، تطابق SHA-256 و زمان ۱٫۲۵ ثانیه تأیید شد و بسته با نسخهٔ نامنطبق رد شد. OpenClaw مهارت محلی `cutora-handoff` را شناسایی کرد.
- گام بعد اجرای بستهٔ تأییدشدهٔ واقعی از نسخهٔ ساخته‌شدهٔ Cutora و سنجش اتصال Resolve، ساخت تایم‌لاین و بازگشت خروجی است. در این تغییر بستهٔ جدید نصب یا پروژه‌ای در Resolve ساخته نشد.

## ویرایش آدرس کتابخانه — 0.2.12 — ۱۳ نوامبر ۲۰۲۶

درخواست کاربر: آدرس پوشه در همان پنجرهٔ ویرایش کتابخانه قابل تغییر باشد. فیلد قابل تایپ LTR و دکمهٔ «انتخاب پوشهٔ جدید» با متن فارسی/انگلیسی و ظاهر فعلی اضافه شد. انتخاب پوشه تا قبل از «ذخیرهٔ تغییرات» داده را تغییر نمی‌دهد؛ انصراف مسیر را حفظ می‌کند. تغییر صرف نام/رنگ همچنان در حالت آفلاین ممکن است. پوشهٔ ناموجود، مسیر نسبی، ریشهٔ درایو، reparse و هم‌پوشانی با کتابخانهٔ دیگر رد می‌شوند.

FolderStudio.update قبل از تغییر، کار فعال و مسیر را بررسی می‌کند. تغییر root و خالی‌کردن فقط index همان پوشه یک transaction SQLite است؛ assets، تگ‌ها، پروژه‌ها و external replica قبلی محفوظ‌اند. سپس scan واقعی با hash کامل اجرا می‌شود. فایل هم‌محتوا حتی با نام تازه همان asset/tags را می‌گیرد؛ فایل صرفاً هم‌نام با محتوای دیگر تگ قبلی نمی‌گیرد. هیچ فایل کاربر کپی/انتقال/حذف نمی‌شود. scan قطع‌شده وضعیت needs-review دارد؛ «دوباره بخون» قابل استفاده است. برنامه‌های transfer ناتمامِ وابسته needs-review می‌شوند و تا preview تازه امکان resume/release ندارند؛ کپی‌های فیزیکی قبلی دست‌نخورده‌اند. tokenهای پخش قبلی با تغییر مسیر باطل می‌شوند.

**پذیرش‌ها:** ROOT-EDIT-01 تایپ/انتخاب/انصراف/ذخیره، ROOT-EDIT-02 اعتبارسنجی و حفظ حالت قبلی هنگام خطا، ROOT-EDIT-03 hash/tag صحیح و حفظ اصل، ROOT-EDIT-04 بی‌اعتبارشدن برنامهٔ انتقال قدیمی: Pass. `typecheck` Pass؛ تست واقعی folder-studio با worker/SQLite: ۱۰ Pass، ۱ Skip (هارد مستقل اختیاری). `test:production-ui` در Electron 45.1.0: ۱۲ checkpoint Pass شامل پنجرهٔ واقعی StudioApp، انصراف picker، انتخاب مسیر، ذخیره، اسکن و حفظ source. در تست ابتدا assertion مسیر کوتاه/بلند ویندوز اصلاح شد؛ اجرای مستقل بعدی به‌علت پاک‌شدن .vite/test-worker در make شکست خورد و پس از build مجدد worker، Pass شد. تست‌ها فقط روی fixture مصنوعی‌اند؛ مسیر کتابخانهٔ واقعی کاربر تغییر داده نشد. `git diff --check` بدون خطای whitespace؛ هشدار معمول CRLF موجود است.

**بسته/نصب:** `npm run make` نهایی Pass. installer: `out/make/squirrel.windows/x64/Cutora-0.2.12 Setup.exe`، 235819520 bytes، SHA256 `A1CA70F27AA23820EF83AD5AEE467E773EB1C915AC178FA85E5CDAA880D53BAF`. نصب silent exit=0؛ ProductVersion فایل نصب‌شده 0.2.12 و پنجرهٔ واقعی با executable داخل app-0.2.12 تأیید و باز شد. snapshot پیش از نصب در catalog بیرون repo با نام `cutora-before-0.2.0-1794577382227.sqlite` ذخیره است (نام helper تاریخی است). Node/Electron/FFmpeg و dependencyها تغییر نکردند.

**اقدام بعدی دقیق:** این درخواست تکمیل شد. برای تغییر واقعی مسیر، کاربر از ویرایش کتابخانه آدرس دلخواهش را وارد/انتخاب و ذخیره می‌کند؛ هیچ مسیر جایگزینی به جای او انتخاب نشد. توسعهٔ بعدی: ادامهٔ موج ابزارهای محلی از FREE_LOCAL_TOOLS_PLAN.md؛ تدوین متوقف‌شده ازسر گرفته نشود.

---

## ابزارهای رایگان محلی — نسخهٔ 0.2.11 ساخته و نصب شد — ۱۳ نوامبر ۲۰۲۶

درخواست تازهٔ کاربر شروع پیاده‌سازی نامزدهای پژوهش، به‌جز موارد غیررایگان است. تفسیر «غیر رایان» در پیام پیشرفت به کاربر گفته شد. [برنامهٔ موج‌ها و پذیرش‌ها](FREE_LOCAL_TOOLS_PLAN.md) مرجع جاری است؛ ادعای تکمیل تمام ابزارهای پژوهش‌شده نمی‌شود. تدوین قبلی طبق «فعلاً ادامه نده» همچنان متوقف است.

**انجام‌شده:** FREE-01/03/04/05/08 با شواهد Pass. در پیش‌نمایش رسانه، «لحظه‌های فیلم رو پیدا کن» تحلیل محلی واقعی FFmpeg، برش‌های تقریبی ۲fps، تا ۱۸ JPEG، seek، توقف، journal و ذخیرهٔ نتیجهٔ وابسته به SHA256 را ارائه می‌کند. ابتدا کل فایل hash می‌شود و روی فیلم بلند ممکن است زمان ببرد؛ درصد ساختگی نمایش داده نمی‌شود. شکست/توقف نتیجهٔ قبلی را نگه می‌دارد؛ فایل اصلی و تگ دستی تغییر خودکار نمی‌کنند. شرح/پیشنهادها در جست‌وجوی متنی می‌آیند، با برچسب تأییدشده یکسان نیستند. ورود/خروج SRT فارسی/انگلیسی اعتبارسنجی دارد؛ ASR خودکار پیاده نشده است. manifest تحویل director فقط تحلیل هم‌هش و نمونه‌های داخل بازه را با پوشش sampled و زمان منبع زیرنویس همراه می‌کند؛ thumbnails حجیم داخل handoff کپی نمی‌شوند.

**قابلیت مشروط/آزمایشی:** FREE-02 مسیر واقعی اختیاری Ollama روی localhost، رد نام/model ابری و metadata وزن نامعتبر، شرح و تگ پیشنهادی و تأیید تک‌تگ دارد. تست مرزها Pass؛ استنتاج مدل واقعی **Not Run**، Ollama/وزن تصویری نصب نیست. اپ آن را آماده نشان نمی‌دهد و fallback ابری ندارد. FREE-06 probe رسمی فقط dump-tools/get_resolve_status است؛ ۱۴ ابزار معرفی شد ولی پاسخ زنده ناموفق بود، serverResponded=false. run_script و ابزار مخرب/دلخواه expose نشدند؛ هیچ پروژه‌ای باز/تغییر داده نشد. FREE-07 سه عنوان تألیفی ساده/یاسی/پاپ و خروجی HTML آفلاین/`.setting` دارد؛ تولید فایل، escaping و parse keyframe Pass، واردکردن و رندر واقعی Fusion **Not Run** و در UI آزمایشی/نیازمند بررسی گفته شده است.

**اسکیل‌ها:** `skills/cutora-free-motion/` منبع نسخه‌پذیر اسکیل تازه است و در محل skills کاربر نصب شد. `cutora-director` با `references/local-tools.md` و route در SKILL.md به‌روز شد. validator رسمی skill-creator برای هر دو Pass؛ مرجع محلی برآورد پوشش، نگاشت زمان source→timeline، محدودیت مدل، ASR انجام‌نشده و QA واقعی Fusion را توضیح می‌دهد. هیچ اسکیل ثالث یا فرمان telemetry/قالب Pro از HyperFrames اجرا/کپی نشد؛ موتور HyperFrames، Remotion، Qwen memory و سرویس اعتباری نصب نشده‌اند.

**آزمون‌ها:** `npm run typecheck` Pass؛ `npm test` با runtime FFmpeg: **۶۱ Pass، ۴ Skip** در ۱۸ فایل (یکی از فایل‌ها Skip). suite سه فایل تحلیل/ابزارهای محلی/production: ۱۳ Pass. `npm run test:production-ui` در Electron 45.1.0: یازده checkpoint Pass شامل چرخهٔ تولید محتوا، دارک/روشن و contrast، فارسی/انگلیسی LTR، تولید/نمایش JPEG واقعی، seek، export Fusion و parse CSS موشن. تست‌ها صرفاً fixture مصنوعی‌اند. `test:electron-worker` با worker داخل ASAR ساخته‌شده Pass: SQLite، label/project/backup. `git diff --check` Pass با هشدار عادی CRLF. native tool probe زنده پاسخ نداد؛ عدم پاسخ به‌جای موفقیت ثبت شد. مدل واقعی، تشخیص گفتار و native Fusion render آزمایش نشده‌اند.

**بسته/نصب:** Node 24.22.2، npm 11.19.1، Electron 45.1.0، FFmpeg/FFprobe 9.0.2 موجود حفظ شدند؛ dependency runtime جدید اضافه نشد. `npm run make` Pass؛ installer در `out/make/squirrel.windows/x64/Cutora-0.2.11 Setup.exe`، اندازهٔ 235818496 bytes، SHA256 `F481584E27CA4ABD3CB5C5FCCA69FDA9D8D7ABB804FD0F82CB4A36E7AE402249`. نصب `--silent` exit=0، executable مشاهده‌شدهٔ `app-0.2.11/Cutora.exe` ProductVersion=0.2.11. مسیر نصب تازه از میانبر واقعی کشف شد؛ مسیر تاریخی sandbox در installation-root.txt که دیگر معتبر نبود اصلاح شد، path در اپ hardcode نشد. میانبر هدف معتبر و icon موجود دارد. snapshot SQLite پیش از نصب در catalog بیرون repo: `cutora-before-0.2.0-1794574578428.sqlite` با 630784 bytes (نام helper قدیمی است). اجرای واقعی نصب‌شده در accessibility از URL شامل app-0.2.11 مشاهده و کتابخانهٔ قبلی ۶۸فایلی دیده شد؛ تنظیمات/مدیا مهاجرت یا حذف نشدند. آغاز اول پنهان بود؛ فقط instance تازهٔ ایجادشده بسته و اجرای عادی باز شد. پنجرهٔ پلیر شخصی کاربر روی اپ قرار داشت و تغییر داده نشد؛ بررسی تصویری کامل محیط نصب‌شده انجام نشد، UI fixture جدا آزموده شد.

**اقدام بعدی دقیق:** موج ۲ FREE_LOCAL_TOOLS_PLAN: سخت‌افزار/فضای آزاد فعلی را بخوان و راه‌اندازی اختیاریِ مدل تصویری محلی با مجوز و حجم مشخص را پیاده کن؛ سپس fixture واقعی و نمونهٔ مجاز برای دقت شرح فارسی/تگ، سقف منابع و fallback CPU. پس از آن ASR محلی و زیرنویس قابل مرور، صف دسته‌ای/resume و جست‌وجوی معنایی. Resolve ابتدا باید read-only status پاسخ بدهد؛ پایلوت قالب Fusion فقط در پروژهٔ ایزوله، بدون ازسرگیری تدوین متوقف‌شده. هیچ API پولی یا upload مجاز نشده است.

---

## پژوهش مهارت‌ها و پلاگین‌های محتوایی — ۱۳ نوامبر ۲۰۲۶

به درخواست کاربر، فهرست زندهٔ پلاگین‌ها و منابع اصلی سازندگان برای تحلیل/دسته‌بندی، تدوین Resolve، موشن و تولید رسانه بررسی شد. گزارش، ماتریس نامزدها، رویدادهای تاریخ‌دار، مجوزها، وضعیت directory و آزمون‌های لازم در [CONTENT_AI_TOOL_RADAR_2026-11-13.md](../research/CONTENT_AI_TOOL_RADAR_2026-11-13.md) است. یافته‌های شاخص: Runway Dev در ۲ نوامبر، Descript skills/search در changelog ششم نوامبر و PySceneDetect 0.7.3 در هشتم نوامبر. قابلیت رسمی AI/MCP داوینچی از اعلامیهٔ Blackmagic تأیید شد؛ نصب release تازه یا رفع کرش قبلی فرض نشد. Qwen MM Plugins در Windows فقط WSL2 مستند دارد؛ memory build پیش‌فرض ابری است. video-talkcraft محدودیت Noncommercial دارد؛ Remotion موتور با مجوز مشروط است و HyperFrames مسیر محلی Apache-2.0 دارد.

روش: اسناد OpenAI Docs و Plugin Management، جست‌وجو و بازکردن صفحات رسمی/مخازن اصلی. برخی fetchها از جمله manual بسیار بزرگ Resolve ناموفق شدند؛ اعلامیه و جدول edition رسمی جایگزین شواهد آن شدند. ادعای پوشش تمام اینترنت یا رتبهٔ رسمی ترند روز نشد. Runway/Higgsfield در directory نصب‌شده بودند؛ بقیهٔ نامزدها نصب یا حسابشان آزمایش نشد. فایل خصوصی upload، سرویس پولی اجرا، پلاگین نصب و کد اپ تغییر داده نشد. آزمون runtime/عملکرد **Not Run**؛ این پژوهش نتیجهٔ benchmark نیست.

تدوین قبلی طبق آخرین درخواست «فعلاً ادامه نده» متوقف می‌ماند. پس از بازیابی قبلی، تایم‌لاین v02 و DRP v03 ذخیره و پایلوت سوم با گرافیک نماهای بیشتر ساخته شد، اما رندر کامل مجدد کرش کرد و خروجی نهایی تأیید نشد. این نشست آن کار را ازسر نگرفت. کاربر همچنین نبود گفتار مهم و استفاده از موسیقی/تیتر را تأیید کرده است.

**اقدام بعدی دقیق:** پس از درخواست صریح توسعه، probe فقط‌خواندنی ابزار رسمی Resolve و fixture ایزوله را آغاز کن؛ پیشنهاد تحلیل محلی/موشن این گزارش هنوز تصمیم تأییدشده یا قابلیت پیاده‌شده نیست.

---

## اجرای درخواست واقعی تدوین r3 — پیشرفت محفوظ، ادامه پس از بازیابی Resolve — ۵ نوامبر ۲۰۲۶

جزئیات بررسی رسانه و مسیر فایل‌های شخصی در یادداشت محلی این نشست محفوظ‌اند.

## اتصال سبک نمونه به اسکیل و درخواست تدوین — 0.2.10 نصب شد — ۵ نوامبر ۲۰۲۶

اسکیل محلی cutora-director اکنون reference-styles.md و app-jobs.md را دارد؛ SKILL.md به آن‌ها route می‌کند، provenance نمونه‌ها و تاریخچهٔ کنترل داخلی Studio اصلاح شده و انتخاب‌های صریح motion/sound/subtitles بر پیش‌فرض recipe مقدم‌اند. validator رسمی quick_validate.py و تمام لینک‌های مرجع Pass شدند. validator ابتدا به‌علت نبود PyYAML اجرا نشد؛ PyYAML 6.0.3 از PyPI رسمی فقط در پوشهٔ موقت ابزار اعتبارسنجی نصب شد، نه dependency اپ یا Python عمومی. تلاش اول تولید مرجع با API قدیمی TypeScript ناموفق بود؛ transformWithOxc موجود Vite استفاده و هر چهار recipe تولید شدند.

چهار overview دوباره بصری دیده شدند و preset YAML/memo قبلی بررسی شد؛ شنیدن صدا و پخش پیوستهٔ چهار مرجع هنوز Not Run است. انتساب MP4ها به Ahoora Niazi/MoboNews فرض نشد. هیچ فایل ویدئو، موسیقی، لوگو، macro یا تنظیمات اصلی سازندگان وارد خروجی/installer نشده است. recipeها دستور تألیفی الهام‌گرفته‌اند، نه ادعای استخراج دقیق فونت یا preset اصلی.

چهار انتخاب واقعی در «سناریو و سبک»: kinetic-neon-persian، surreal-cinematic-product، expert-explainer-fa و checklist-instruction-fa. تغییر آن‌ها revision/تأییدهای وابسته را باطل می‌کند؛ نرمال‌سازی null در سند قدیمی، تأییدها را بی‌دلیل باطل نمی‌کند. انتخاب عمومی قبلی نیز حفظ شد. هر recipe روایت/گرافیک/موشن/صدا/رنگ/زیرنویس/پیش‌نیاز و محدودیت دارد.

edit-plan.json schema=2، director-job.json schema=1 و DIRECTOR_REQUEST.md ساخته می‌شوند. recipe snapshot، سناریوی تأییدشده، رنج/هش source، اختلاف مدت هدف/بازه‌ها، خروجی و معیار QC داخل job است. handoff.directorProtocol=1 بستهٔ جدید را از بستهٔ قدیمی تفکیک می‌کند. دکمهٔ «کپی درخواست تدوین برای Codex» در مرحلهٔ تدوین، بستهٔ همین نسخه را می‌سازد/بازاستفاده و فقط درخواست را در clipboard می‌گذارد؛ user آن را در گفت‌وگوی Codex paste می‌کند. autoDispatch=false؛ هیچ agent، اتصال خارجی Resolve، upload یا ادیت با کلیک دکمه خودکار اجرا نمی‌شود. Lua همچنان برش اولیه/marker است، نه تدوین نهایی هم‌سبک نمونه.

هفت تست production با worker/FFmpeg واقعی Pass: سازگاری legacy، رد ID نامعتبر، ابطال تأیید پس از تغییر سبک، recipe/job/range واقعی، request نسخهٔ درست، رد request پس از تغییر سبک، کپی/هش و حفظ اصل. native Electron 45.1.0 مسیر انتخاب چهارم در UI→director-job→کپی درخواست→ورود render→کاور→تقویم→export را Pass کرد؛ request در harness capture شد، نه ارسال به agent. Typecheck Pass. انتخاب چهارم در recipe ثبت‌شدهٔ خروجی واقعاً خوانده شد، نه صرف ظاهر دکمه.

Forge make Pass، silent install ExitCode=0؛ لانچر/app/پنجرهٔ واقعی 0.2.10 تأیید شد. چهار ID و دکمهٔ جدید از JS داخل app.asar **نصب‌شده** readback شدند. فرم باز قبل از update ذخیره‌شده بود؛ کاتالوگ/پیش‌نویس حفظ شدند و برای اثبات UI به دادهٔ شخصی job نمایشی افزوده نشد. دست‌کاری پروژهٔ زندهٔ Resolve، کلیپ تست قبلی، خام‌ها و تگ‌ها انجام نشد. skill و محصول به‌روزند اما تدوین واقعی به این چهار سبک و تطبیق کیفیت **Not Run** است. گزارش RD1–RD6 و راه استفاده در REFERENCE_STYLE_WORKFLOW.md است.

Artifact: out/make/squirrel.windows/x64/Cutora-0.2.10 Setup.exe؛ SHA256: 1EA60DCB38AAB8E77E0293F8D0047B547F57543F2F6F41E15C2FC163098974E6. helper لانچر باز no targetable window گزارش داد و refresh پنجرهٔ app-0.2.10 را پیدا کرد. commit/push انجام نشد؛ تغییرات نامرتبط نشست‌های قبل حفظ شدند.

**اقدام بعدی دقیق:** یک درخواست تأییدشدهٔ واقعی را از دکمهٔ کاتورا دریافت و با بررسی تصویر متحرک/صدا، نمونهٔ واقعی ۱۰–۱۵ ثانیه‌ای در پروژهٔ تازهٔ Resolve بساز؛ readback، لایه‌باز بودن، متن فارسی و پوشش بازبینی را ثبت کن تا کیفیت recipe در عمل سنجیده شود. کلیپ تست قبلی ادامه داده نشود.

---

## اصلاح تم تیره — 0.2.9 نصب شد — ۵ نوامبر ۲۰۲۶

کاربر دارک بنفش و گرادیان کدر 0.2.8 را رد کرد. منابع رسمی Linear و VS Code بررسی شدند؛ خاکستری‌های VS Code Dark Modern مبنای دارک تازه شدند و یاسی برند کاتورا برای accent باقی ماند. مرجع و جدول نقش رنگ‌ها در [DARK_THEME.md](../design/DARK_THEME.md) ثبت است. تم روشن و چیدمان تغییر نکردند؛ توکن‌های قدیمی دارک از studio.css حذف و پالت در dark-theme.css متمرکز شد.

گرادیان روشن از دارک حذف شد؛ زمینه #1F1F1F، sidebar/ورودی #181818، پنل #252526، متن #EDEDED و muted #ABABAB است. پیام خطا/موفقیت، دکمهٔ بازخوانی داخل خطا، stepper و نشان مرحلهٔ کامل، انتخاب روز تقویم، CTA، dialog و category picker اصلاح شدند. CTA اکنون متن تیره روی یاسی دارد.

شواهد: تست Chromium ابتدا bug اصلی را بازتولید کرد: CTA و روز انتخابی 2.40:1، شماره مرحله حدود 2:1، تیک تکمیل 1.43:1 و متن بازخوانی خطا 1.99:1. پس از اصلاح، هر ۱۸ جفت متن/زمینهٔ آزموده‌شده بالاتر از 4.5:1 است؛ کمترین نمونه 6.66:1، CTA برابر 7.92:1، متن ورودی 15.16:1 و placeholder برابر 7.73:1. تست نبود gradient در dark و سطح سفید light را هم Pass کرد. این پوشش، audit کامل WCAG کل اپ نیست.

Typecheck، test:dark-theme، test:form-contrast و مسیر کامل test:production-ui با Electron 45.1.0 همه Pass شدند. تست کامل domain که در تحویل 0.2.8 پاس شده بود برای تغییر CSS نامرتبط تکرار نشد. Forge make Pass؛ نصب silent ExitCode=0؛ ProductVersion لانچر و executable هر دو 0.2.9؛ پنجرهٔ واقعی app-0.2.9 با CUA انتخاب و تم گرافیتی مشاهده شد. کتابخانه ۶۸ رسانه و پیش‌نویس قبلی حفظ شدند؛ پیش از بستن، فرم ذخیره‌شده و Save غیرفعال بود. هیچ فیلم یا metadata رسانه تغییر نکرد.

Artifact: out/make/squirrel.windows/x64/Cutora-0.2.9 Setup.exe. SHA256: 93D6F075D79727B8AD05388CC09C6F180E0748473D1E3B3966A9A90BE1338639. هنگام launch، helper ابتدا no targetable window گزارش داد؛ refresh پنجرهٔ واقعی را یافت. نسخهٔ جدید با دارک باز گذاشته شده است. commit/push انجام نشد؛ تغییرات نامرتبط نشست قبلی حفظ شدند.

**اقدام بعدی دقیق:** در ادامهٔ ماژول تولید، آزمون Lua تازه در پروژهٔ مصنوعی Resolve و اعلان واقعی Windows و مسیر مستقل پست تصویریِ ثبت‌شده در بخش قبلی را انجام بده. اصلاح رنگ این نشست آن gateها را تغییر نمی‌دهد.

---


## استودیوی محتوا — نسخهٔ شخصی 0.2.8 نصب شد — ۵ نوامبر ۲۰۲۶

پلن اجرایی و پذیرش‌ها: [CONTENT_STUDIO_PLAN.md](CONTENT_STUDIO_PLAN.md). شش محیط طرح به ماژول واقعی داخل پوستهٔ پاستیلی کاتورا تبدیل شدند؛ دادهٔ نمایشی به کاتالوگ واقعی اضافه نشد. همهٔ صفحه‌ها یک stepper پنج‌مرحله‌ای و پیش‌شرط‌های backend مشترک دارند. تغییر سناریو/رنج تأیید تدوین را باطل می‌کند؛ تغییر کپشن/کاور فقط بسته و یادآوری وابسته را باطل می‌کند. نسخه‌های خروجی قبلی حفظ می‌شوند.

- CS1: Pass برای پروندهٔ پایدار worker/SQLite، ورودی معتبر، جلوگیری از stale write و persistence پس از بازگشایی؛ مهاجرت جدول جدید دادهٔ قبلی را حفظ می‌کند.
- CS2–CS3: پیاده و native smoke Pass برای میز محتوا، پنج فرمت، فیلتر پیج/جست‌وجو، brief، انتخاب رنج از کتابخانه/تگ، پخش، ترتیب شات، سناریو/سبک/صدا/درخواست زیرنویس، تأیید نسخه‌دار و ساخت variant مستقل. پیشنهادهای روایت/کپشن قالب محلی‌اند؛ مدل هوشمند متصل معرفی نشده است.
- CS4: ساخت manifest/hash/راهنما/Lua محلی، ورود واقعی خروجی با hash/probe، پخش قابل decode پیش از تأیید، نسخه‌ها و یادداشت زمان‌دار پیاده و مسیر برگشت native Pass. اجرای Lua تازه داخل Resolve در این نشست **Not Run**؛ خودکار/MCP متصل نیست. اسکریپت فقط rough cut/marker می‌سازد؛ موشن/رنگ/صدا/زیرنویس نهایی در Resolve تکمیل می‌شوند. پروژه و کلیپ آزمایشی قبلی تغییر نکردند.
- CS5: سه چیدمان کاور واقعی از فریم با Vazir/Inter، عنوان/رنگ/نسبت/ثانیهٔ فریم پایدار، PNG واقعی، کپشن/هشتگ و بستهٔ نسخه‌دار با checksum و COMPLETE.json پیاده شد. مسیر ویدئو و cover/export با FFmpeg واقعی و fixture مصنوعی Pass؛ پست تصویری کد مجزا دارد اما end-to-end تصویری مستقل **Not Run**. carousel/استوری چنداسلایدی در این نسخه خروجی گروهی مستقل ندارد؛ variantها مستقل‌اند.
- CS6: ماه/هفته/فهرست، تقویم شمسی فارسی و میلادی انگلیسی، date/time/timezone، رد DST ناموجود/مبهم، ذخیرهٔ یادآوری و ابطال وابستگی Pass. اعلان main با تأیید show و catch-up کدنویسی شد؛ دریافت اعلان واقعی Windows هنگام موعد/بازگشایی **Not Run**. یادآوری با انتشار یکسان نیست؛ انتشار خودکار بدون حساب/API غیرفعال است.
- CS7: Typecheck Pass؛ suite این نشست **۵۱ Pass / ۷ Skip** (آزمون‌های opt-in موجود). تست‌های جدید production پس از آخرین تغییرات **۶ Pass**. smoke Electron **45.1.0** مسیر desk→brief→story→handoff→render→cover→calendar→export، ذخیرهٔ تاریخ از DatePicker شمسی، English/LTR، فرم روشن/تیره (کنتراست متن حداقل 12.91:1) و نبود overflow را Pass کرد. بازبینی CUA میز/تقویم/کاور با fixture و سپس میز و تقویم شمسی نسخهٔ نصب‌شده انجام شد. فونت‌ها/پالت/گوشه‌ها با مرجع مشترک‌اند؛ pixel-diff برابر تصویر مولد ادعا نشده است.

ایمنی: originalها تغییر نمی‌کنند؛ کپی خروجی و بسته whole-file SHA-256 دارند، job پیش از فایل‌نویسی journal می‌شود. لغو کپی واقعی و برگشت job قطع‌شده با needs-review آزموده شد؛ پوشهٔ ناقص موفق اعلام نمی‌شود و auto cleanup/resume مخرب وجود ندارد. sourceهای واقعاً تغییرکرده رد می‌شوند. CSP تصویر به scheme محدود و tokenدار cutora-media اجازه می‌دهد. هیچ رسانه‌ای upload و هیچ حسابی متصل نشد.

شکست‌های اصلاح‌شده: allowlist فرمان worker ابتدا production را رد می‌کرد؛ اضافه و دوباره آزموده شد. تست native ابتدا locale پروفایل مشترک را نگه می‌داشت؛ profile مستقل موقت جایگزین شد. contrast checker ابتدا checkbox بی‌متن را با input متنی مقایسه می‌کرد؛ selector اصلاح شد. wrapper نصب لانچر ابتدا no targetable window گزارش داد؛ refresh پنجرهٔ واقعی app-0.2.8 را پیدا و منوهای تازه را تأیید کرد. هشدار make دربارهٔ path دارای فاصله مانع build نشد.

نسخه‌ها: Cutora **0.2.8**، Electron **45.1.0**، FFmpeg/FFprobe **9.0.2** pin و license تأیید شد. Forge make Pass؛ installer ExitCode **0**؛ ProductVersion لانچر و executable app و شمارهٔ نسخه داخل تنظیمات هر سه **0.2.8**. کتابخانهٔ قبلی با **۶۸** ویدئو/تصویر در اجرای نصب‌شده حفظ و دیده شد؛ production شخصی هنوز خالی است. artifact: out/make/squirrel.windows/x64/Cutora-0.2.8 Setup.exe؛ SHA256: 1C4E62C55243B2156EE72E3647D091670CB4D41CE166AE439F8D7765F8E8A44E. نصب از لانچر پایدار اجرا شد؛ بسته در %LOCALAPPDATA%/Cutora/app-0.2.8 است (Windows در این محیط مسیر را زیر LocalCache بستهٔ Codex هم نشان می‌دهد).

دادهٔ تولید واقعی خارج Git، زیر <libraryRoot>/production/<productionId>/ نگه‌داری می‌شود. هر handoff و publish پوشهٔ مجزا دارد؛ COMPLETE.json فقط پس از فایل‌های لازم نوشته می‌شود. برنامه روی «میز محتوا» باز گذاشته می‌شود. سورس این نشست commit/push نشده؛ درخواست تازهٔ انتشار remote داده نشده است.

**اقدام بعدی دقیق:** اسکریپت تحویل همین نسخه را با رسانهٔ مصنوعی در پروژهٔ تازهٔ Resolve 21.1.2 آزمایش و readback ترتیب/رنج را ثبت کن؛ سپس اعلان واقعی Windows و مسیر کامل پست تصویری را با fixture بررسی کن. بعد از آن، carousel/استوری چنداسلایدی و اتصال اختیاری provider/انتشار در پلن مستقل با مجوزهای لازم تکمیل شوند. gateهای تاریخی Core Release/بکاپ و integrationهای دیگر با ساخت این بخش خودبه‌خود Pass نشده‌اند.

---

## طراحی استودیوی تولید و تقویم محتوا — ۵ نوامبر ۲۰۲۶

کاربر روشن کرد کلیپ قبلی فقط تست بوده و نباید ادامه داده شود؛ درخواست تازه طراحی بخش آماده‌سازی پست/ریلز/یوتیوب/استوری در تم کاتورا، تحویل/بازگشت داوینچی، کاور/کپشن و زمان‌بندی است. شش موکاپ با ابزار داخلی image_gen بر پایهٔ مرجع پاستیلی تأییدشده تولید، بصری بررسی و در `docs/design/content-studio-v1/` ذخیره شدند. همهٔ تصاویر و داده‌ها نمایشی‌اند و مدیای خصوصی به ابزار تصویرسازی نرفت. پرامپت‌ها در PROMPTS.json و مسیرهای عملی/مدل دادهٔ پیشنهادی/فازهای ساخت/موشن/محدودیت‌ها در README.md همان پوشه ثبت شدند.

این مرحله صرفاً طراحی است؛ کد اپ، installer، پروژهٔ داوینچی یا فایل خام تغییر نکرد. یادآوری محلی از انتشار خودکارِ وابسته به حساب/API تفکیک شد؛ هیچ حسابی متصل یا انتشاری زمان‌بندی واقعی نشد. مسیر پست تصویری، استوری چنداسلایدی و variants مستقل در مشخصات آمده‌اند. اختلاف متن stepperها، شمارنده‌ها و تاریخ/مدت نمونه در موکاپ‌ها برای همسان‌سازی پیش از ساخت صریح ثبت شد؛ عکس مولد قرارداد داده نیست. آزمون محصول اجرا نشد، چون قابلیت ساخته نشده است.

**اقدام بعدی دقیق:** بازخورد کاربر را روی شش صفحه بگیر و طرح منتخب/جریان مرحله‌ها را نهایی کن؛ سپس فاز اول پروندهٔ تولید و انتخاب بازه از catalog را مطابق طراحی مصوب بساز.

---

## مرور بستهٔ Jarvis Studio و نظر اولیه — ۵ نوامبر ۲۰۲۶

به درخواست کاربر، CODEX_HANDOFF و محتویات پوشهٔ پژوهش شامل گزارش، preset، داده‌ها، پنج اسکریپت و همهٔ تصاویر بررسی شدند؛ وجود/مدت چهار MP4 اصلی با ffprobe تأیید شد. بازشنوی یا مشاهدهٔ پیوستهٔ فیلم‌ها در این نشست انجام نشد. نظر و پلن کوتاه در `docs/research/jarvis-studio/DECISION_MEMO.md` ثبت شد. تفاوت کیفیت تدوین قبلی با هدف، نیاز به روایت/طراحی صدا/گرافیک اختصاصی و اشکال بازتولید اعداد صوتی literal اسکریپت مشخص شد. کنترل داخلی اثبات‌شدهٔ Resolve از اتصال خارجی/MCP اثبات‌نشده تفکیک شد. هیچ قابلیت، dependency یا تغییر DaVinci اجرا نشد؛ این مرور اولیه جایگزین اجرای کامل workstreamهای تحقیق نیست.

**اقدام بعدی دقیق:** پس از انتخاب کاربر، برای یک موضوع واقعی دو روایت و سپس نمونهٔ عمودی ۱۰–۱۵ ثانیه‌ای با کیفیت هدف آماده کن؛ ساخت ماژول به رضایت از نمونه موکول است.

---

## اولین تدوین واقعی با اسکیل و کنترل کامپیوتر — ۴ نوامبر ۲۰۲۶

جزئیات بررسی رسانه و مسیر فایل‌های شخصی در یادداشت محلی این نشست محفوظ‌اند.

## ساخت اسکیل کارگردان کاتورا — ۴ نوامبر ۲۰۲۶

- درخواست تازهٔ کاربر: ساخت اسکیل شخصی برای کارگردانی و تدوین ریلز، شورت، پست و ولاگ با DaVinci، صدا/رنگ/موشن و زیرنویس فارسی. اسکیل `cutora-director` در مسیر مهارت‌های کاربر، `~/.codex/skills/cutora-director`، ایجاد شد؛ شامل SKILL.md، متادیتای رابط، شش مرجع تخصصی و یک helper فقط‌خواندنی PowerShell برای بررسی ابزار/مشخصات رسانه است. کد اپ و نصب 0.2.7 تغییر نکردند.
- منابع اولیهٔ عمومی بررسی شدند: سه مخزن مهارت Resolve از Forward Future، sepehrsariaslani و LondheShubham153، صفحهٔ رسمی مهارت‌های Remotion، آموزش رسمی Blackmagic، FFmpeg، whisper.cpp، libass و Vazirmatn. انتخاب‌ها، شناسهٔ treeهای بررسی‌شده و حدود اقتباس در references/sources.md ثبت شدند. متن اسکیل تألیف ترکیبی است؛ اسکریپت، فونت، ماکرو یا مدیای شخص ثالث کپی/اجرا/نصب نشد. تنظیمات شخصی سازندگان دیگر به Cutora منتقل نشد.
- مسیر تولید: بررسی واقعی تصویر/صدا و ثبت پوشش مشاهده، ساخت روایت و انتخاب شات، timeline نسخه‌دار، صدا و تطبیق رنگ، عناصر Fusion قابل ویرایش، زیرنویس فارسی با کنترل RTL/نیم‌فاصله/متن ترکیبی، خروجی چند نسبت و QC. اتوماسیون Resolve فقط پس از probe واقعی مجاز است؛ fallback دستی/خروجی کمکی با پروژهٔ native اشتباه معرفی نمی‌شود. اسکیل به‌تنهایی اتصال، مدل ASR، فونت یا موتور تدوین نصب نمی‌کند.
- بررسی helper روی fixture مصنوعی یک‌ثانیه‌ای با دو stream تصویر/صدا Pass شد؛ اندازه/mtime برابر، وضعیت Resolve صریحاً not_probed. رد فایل ناموجود و مسیر پوشه به‌جای ابزار Pass. فایل‌های خصوصی خوانده یا تغییر داده نشدند. اعتبارسنج رسمی ابتدا به‌علت نبود PyYAML اجرا نشد؛ وابستگی صرفاً در temp نصب و اعتبارسنج تکرار شد. لینک‌های مرجع محلی نیز بررسی شدند. آزمون تدوین واقعی، اتصال Resolve، ASR فارسی و رندر زیرنویس با این اسکیل هنوز Not Run هستند؛ مهارت ساخته‌شده معادل اثبات کیفیت خروجی نهایی نیست.

اعتبارسنج رسمی پس از نصب موقت PyYAML به encoding پیش‌فرض Windows هم برخورد؛ با `py -3 -X utf8` اجرا و **Skill is valid** دریافت شد. تمام لینک‌های محلی Pass و بررسی بدون رسانه هم وضعیت اتصال را `not_probed` برگرداند. وابستگی validator داخل محیط عمومی Python یا runtime اپ نصب نشد.

**اقدام بعدی دقیق:** با اسکیل جدید یک پیش‌نمایش کوتاه از ویدئوهای منتخب در پروژهٔ نسخه‌دار بساز؛ ابتدا مسیر کنترل واقعی Resolve و رندر نمونهٔ زیرنویس فارسی را اثبات کن و فقط همان قابلیت‌های آزموده را گزارش بده.

---

## بررسی تصویری و تگ‌گذاری همهٔ ویدئوهای کتابخانه — ۳ نوامبر ۲۰۲۶، نصب 0.2.7

جزئیات بررسی رسانه و مسیر فایل‌های شخصی در یادداشت محلی این نشست محفوظ‌اند.

## نمونهٔ بررسی محتوای فیلم و تگ‌گذاری — ۳ نوامبر ۲۰۲۶

در پاسخ به درخواست بررسی سریع محتوا، سه ویدئوی نمونه از ورودی‌های ثبت‌شده و آنلاین انتخاب شدند. از ابتدای نسبی، میانه و بخش پایانی هرکدام فریم فقط‌خواندنی استخراج و محتوای قابل مشاهده بررسی شد. ۹ فریم با FFmpeg نصب‌شده در ۲٫۱ ثانیه استخراج شد؛ این عدد زمان تحلیل کامل ویدئو یا مدل مستقل محلی نیست. ابتدا pad با ارتفاع فرد خطا داد؛ خروجی به ابعاد زوج تغییر کرد و استخراج موفق شد. فایل‌های تصویری/گزارش خصوصی در temp خارج repository هستند و رسانه به connector یا سرویس بیرونی فرستاده نشد.

شش انتساب تگ موضوعی برای همان سه نمونه با سرویس واقعی catalog اضافه و با خواندن مجدد تأیید شد؛ دسته‌های موجود حفظ و تکرار نام توسط عملیات موجود کنترل شد. نام و شناسهٔ فایل‌ها و مسیرهای خصوصی وارد این سند نمی‌شوند. تگ‌ها دربارهٔ موضوع‌های قابل مشاهده‌اند، نه هویت افراد یا ادعای قطعی دربارهٔ عمل دیده‌نشده. اصل‌ها فقط خوانده شدند و اندازه/mtime پیش و پس از نمونه‌برداری برابر بود. پیشینهٔ تگ‌ها و نتیجهٔ عملیات در گزارش محلی خارج Git نگه‌داری شد.

این یک بررسی نمونه به‌کمک دستیار در همین نشست است؛ تحلیل آفلاین خودکار داخل اپ، گفتار/صدا، مشاهدهٔ تمام ثانیه‌ها و تگ‌گذاری تمام کتابخانه اجرا نشده‌اند. بررسی sparse برای فیلم بلند ممکن است موضوع‌های بین فریم‌ها را از دست بدهد. سورس و installer تغییر نکردند؛ نسخهٔ نصب 0.2.7 است. اجرای اولیهٔ helper به‌علت پاک‌شدن bundle تست در make قبلی ناموفق بود؛ bundle worker از سورس جاری دوباره ساخته شد و هر سه readback Pass شدند. آزمون محصول برای عملیات metadata با API موجود دوباره اجرا نشد. انتشار remote انجام نشد.

این گزارش نمونهٔ کوچک پیش از بررسی مجموعهٔ کامل بود؛ اقدام بعدی در گزارش کامل بالاتر ثبت شده است.

---


## حذف فایل با تأیید و اصلاح خوانایی — ۳ نوامبر ۲۰۲۶، نسخهٔ نصب‌شدهٔ 0.2.7

- درخواست حذف: گزینهٔ قرمز «حذف فایل» در منوی سه‌نقطه و پنل پیش‌نمایش اضافه شد. IPC معتبر فقط folderId/assetId ثبت‌شده را می‌پذیرد؛ مسیر از catalog و resolver امن استخراج می‌شود. تأیید native نام/مسیر واقعی و اثر عملیات را نشان می‌دهد و پیش‌فرض/Cancel حفظ فایل است. shell.trashItem استفاده می‌شود، fallback به unlink دائمی وجود ندارد. فقط همان فایل انتخاب‌شده حذف می‌شود، نه sidecar، پوشه یا کپی دیگر. source read-only پیش‌فرض سایر گردش‌کارها تغییر نکرد.
- قفل عملیات پیش از await، بازبینی هویت/اندازه/زمان فایل پس از تأیید، journal پیش از تماس OS، تأیید نبود مسیر قبلی پس از نتیجهٔ OS و تراکنش metadata/تکمیل journal اضافه شد. metadata خود Asset و عضویت پروژه/تگ حفظ می‌شود؛ فقط محل حذف‌شده از مرور کتابخانه برداشته و replica مربوط اصلاح می‌شود. pending/شکست مشکوک در فهرست کارها needs-review است و حذف خودکار تکرار نمی‌شود. crash واقعی میان trash و commit هنوز Not Run است؛ موفقیتِ آزموده‌نشده اعلام نمی‌شود.
- اصلاح رنگ از کار نیمه‌تمام قبل حفظ شد: CSS تگ قدیمی متن بسیار روشن روی ورودی روشن می‌گذاشت؛ رنگ صریح متن/caret، placeholder، selection و label در modal اضافه شد. تست Chromium ابتدا نسبت 1.07:1 را بازتولید کرد؛ پس از اصلاح متن روشن 13.35:1 و تیره 14.28:1، placeholder حداقل 5.06:1 شد. جست‌وجو، rename دسته، ساخت دسته، select و نام فایل در هر دو تم بررسی شدند. نسخهٔ میانی 0.2.6 نصب شد ولی آزمون دستی آن با پیام جدید کاربر متوقف شد؛ اصلاح در 0.2.7 نهایی است.
- Typecheck Pass. folder-studio.integration: **۸ Pass، ۱ Skip** (همان opt-in دیسک دوم). تست تازه لغو بدون callback حذف، خطای OS و حفظ فایل، تغییر حین تأیید، برداشتن membership فقط محل منتخب، حفظ کپی دیگر/sidecar و journal نیازمند بررسی را پوشش داد. native smoke با Electron 45.1.0 یک fixture مصنوعی را واقعاً به Recycle Bin فرستاد، نبود مسیر، اصلاح catalog و حفظ فایل غیرمنتخب را Pass کرد. contrast smoke هر دو تم Pass. شکست اولیهٔ تست به alias کوتاه/بلند temp در Windows مربوط بود؛ مقایسه و مرز cleanup با realpath اصلاح و هر دو دوباره Pass شدند. suite کامل غیرمرتبط اجرا نشد.
- CUA نصب نهایی: منوی حذف قرمز و dialog واقعی با نام/مسیر، دکمهٔ پیش‌فرض حفظ و دکمهٔ تأیید دیده شد؛ Escape آن را لغو کرد و کارت فایل باقی ماند. حذف واقعی از UI روی رسانهٔ شخصی اجرا نشد. helper در نخستین کلیک indexed دکمهٔ native لغو خطا داد؛ با مشاهدهٔ تازه و Escape لغو تأیید شد. دکمهٔ پنل در کد هست؛ تأیید CUA این نشست از منوی سه‌نقطه انجام شد. اجرا از launcher پایدار نیز برنامهٔ 0.2.7 را باز کرد، هرچند helper به‌علت handoff launcher ابتدا no targetable window گزارش داد؛ پنجرهٔ فرایند app سپس انتخاب و بررسی شد.
- Forge make Pass؛ نصب ExitCode=0، ProductVersion launcher/app هر دو **0.2.7**. artifact: `out/make/squirrel.windows/x64/Cutora-0.2.7 Setup.exe`؛ SHA256 `46579B1471242A443F805F9E0C959685AF77C423DCC0823295D49D6993438B88`. هیچ رسانهٔ شخصی برای آزمون حذف/تغییر نام نشد. source/catalog خصوصی در Git نیست. Core Release Not Ready و Resolve Assistant Unavailable و gateهای قبلی باقی‌اند؛ انتشار remote انجام نشد.

**اقدام بعدی دقیق:** ابزارهای قدیمی بکاپ و پروژه را داخل پوستهٔ پاستیلی همسان کن و جریانشان را با fixture از UI تا فایل خروجی بررسی کن.

---


## تغییر نام بدون پسوند — ۳ نوامبر ۲۰۲۶، نسخهٔ نصب‌شدهٔ 0.2.5

درخواست کاربر اجرا شد: فیلد تغییر نام فقط stem را نشان می‌دهد و هنگام submit پسوند اصلی با همان حروف کوچک/بزرگ دوباره به نام اضافه می‌شود. نقطه‌های میانی نام حفظ می‌شوند؛ فایل بدون پسوند، پسوند تازه نمی‌گیرد. سقف طول ورودی با احتساب پسوند اصلی محاسبه می‌شود. متن فارسی/انگلیسی حفظ خودکار پسوند را توضیح می‌دهد. اعتبارسنجی و عملیات ایمن backend تغییر نکردند.

Typecheck Pass؛ سه تست file-name برای نام فارسی/حفظ دقیق پسوند، نام چندنقطه‌ای و بدون پسوند Pass. Forge make با runtime pin‌شده Pass. نصب ExitCode=0 و ProductVersion launcher/app هر دو 0.2.5. CUA نسخهٔ نصب‌شده: فرم همان فایل تصویر، نام را بدون .JPG نمایش داد و پیام خطای قبلی وجود نداشت؛ هیچ فایل شخصی برای آزمون rename نشد و submit واقعی از UI در این اصلاح اجرا نشد. منطق ترکیب payload تست شده و backend rename شواهد integration قبلی دارد؛ suite فایل/DB برای تغییر صرفاً renderer دوباره اجرا نشد.

Artifact: `out/make/squirrel.windows/x64/Cutora-0.2.5 Setup.exe`؛ SHA256 `603EFB0331262F33F64AEB20F90890753D96207324000E8F6EDED2C84C3BC7A8`. برنامهٔ جدید با فرم اصلاح‌شده باز گذاشته شد. gateهای عمومی و وضعیت Resolve قبلی تغییر نکردند؛ انتشار remote انجام نشد.

**اقدام بعدی دقیق:** ابزارهای قدیمی بکاپ و پروژه را داخل پوستهٔ پاستیلی همسان کن و جریانشان را با fixture از UI تا فایل خروجی بررسی کن.

---


## تحویل پیش‌نمایش، تاریخ و آیکن — ۳ نوامبر ۲۰۲۶، نسخهٔ نصب‌شدهٔ 0.2.4

گزارش در نصب واقعی 0.2.2 بازتولید شد: «FFmpeg و FFprobe پیدا نشدند» و مسیر icon میان‌بر به فایل حذف‌شده اشاره داشت. تأیید تصویری نشست قبل، دسترس‌پذیری runtime در اجرای بعدی را تضمین نکرد. نسخهٔ تقویم 0.2.3 پیش از این نشست فقط ساخته شده بود؛ اکنون تحویل نصب تکمیل شد.

- FFmpeg/FFprobe 9.0.2 همراه README و LICENSE در resources/ffmpeg بسته‌بندی شدند. premake/prepackage وجود مجوز و SHA256 ثابت binaryها را الزام می‌کنند؛ بسته‌سازی بدون runtime بررسی‌شده متوقف می‌شود. مسیر منتخب گم‌شده دیگر fallback نصب‌شده را متوقف نمی‌کند. provenance و محدودیت توزیع عمومی GPL در MEDIA_RUNTIME.md ثبت شد؛ binaryها و دادهٔ شخصی در Git نیستند.
- DatePicker پاستیلی با فونت پنل جایگزین date بومی Windows شد: فارسی شمسی/اعداد فارسی/شروع شنبه، انگلیسی میلادی/LTR؛ ماه و سال، امروز، پاک‌کردن و کیبورد. مقدار IPC تاریخ ISO میلادی می‌ماند. نمایش‌های تاریخ در کارت/پنل و صفحات قدیمی locale با تقویم صریح دارند.
- طبق دستور تازه، وقتی capture موجود نیست، modifiedMs برای نمایش، گروه روزها و فیلتر روز/ساعت استفاده می‌شود؛ capture اصلی جعل یا بازنویسی نمی‌شود و پنل منبع را توضیح می‌دهد. metadata معتبر اولویت دارد. اصل رسانه تغییر نکرد.
- 0.2.3 ابتدا نصب و UI آزموده شد. کنترل بعدی نشان داد app.ico پیش‌فرض Squirrel نیز لوگوی Electron دارد؛ راه‌حل اشاره به آن کنار گذاشته شد. 0.2.4 لوگوی اصلی resources/cutora.ico را در userData/assets پایدار می‌گذارد و میان‌بر را هنگام اجرای نصب‌شده به launcher پایدار و این آیکن وصل می‌کند. development میان‌بر را تغییر نمی‌دهد. پس از اجرا وجود target/icon و برابری SHA256 آیکن میان‌بر با assets/cutora.ico تأیید و refresh آیکن Windows اجرا شد؛ screenshot مستقیم Desktop گرفته نشد.
- Typecheck Pass. آزمون هدفمند چهار فایل calendar، thumbnail-cache، folder-studio.integration، media-tools.integration: **۱۷ Pass، ۱ Skip**؛ Skip همان opt-in دیسک دوم است. نوروز/کبیسه/grid، fallback تاریخ فایل، اولویت metadata، ساخت واقعی تصویر از fixture و حفظ hash اصل و configured tool گم‌شده پوشش دارند. suite کامل غیرمرتبط دوباره اجرا نشد. ASAR worker smoke با Electron 45.1.0 و SQLite native Pass. اولین typecheck به‌علت نام اشتباه متد تست days شکست خورد؛ با فرمان واقعی catalog جایگزین و Pass شد.
- CUA نصب 0.2.3: تصاویر واقعی خانه/grid، فریم و کنترل پخش ویدئو، تاریخ شمسی جزئیات، تقویم آبان ۱۴۰۵؛ انتخاب ۵ آبان فهرست را به همان روز محدود کرد. انگلیسی/LTR، تقویم October 2026 و تاریخ/ساعت میلادی دیده شدند؛ زبان به فارسی برگشت. نصب نهایی 0.2.4 با همان کد تاریخ/preview باز شد و تصاویر خانه دوباره دیده شدند. source/catalog و نام رسانهٔ خصوصی در Git نیستند.
- Forge make هر دو نسخه Pass؛ نصب نهایی ExitCode=0، ProductVersion launcher و app هر دو **0.2.4**. artifact: `out/make/squirrel.windows/x64/Cutora-0.2.4 Setup.exe`؛ SHA256 `D547F917E210325583023236C25B47F07E99CC0F4AD7BF1903C929700B4E1F6E`. برنامهٔ جدید باز گذاشته شد. معیارهای این اصلاح تاریخ/تقویم/thumbnail/میان‌بر پوشش گرفتند؛ milestoneهای عمومی کامل اعلام نمی‌شوند. Core Release همچنان Not Ready و Resolve Assistant Unavailable؛ gateهای قبلی باقی‌اند. انتشار remote انجام نشد.

**اقدام بعدی دقیق:** ابزارهای قدیمی بکاپ و پروژه را داخل پوستهٔ پاستیلی همسان کن و جریانشان را با fixture از UI تا فایل خروجی بررسی کن.

---


## اصلاح پیش‌نمایش کارت‌ها — ۲ نوامبر ۲۰۲۶، 0.2.2

گزارش خالی‌بودن تصاویر بررسی شد. پس از بازکردن دوبارهٔ کتابخانه در نصب 0.2.1، تصاویر دیده شدند؛ بنابراین خرابی دائمی فایل‌های اصلی اثبات نشد. دو ایراد مستقل پیدا و رفع شد: Promise خطادار/نتیجهٔ بدون تصویر تا پایان نشست در Map می‌ماند و خطا هم بی‌صدا نادیده گرفته می‌شد؛ و قاب دارای aspect-ratio/max-height از عرض ۳۵۶ به ۲۸۴ پیکسل جمع می‌شد. ThumbnailRequestCache اکنون فقط درخواست مشترک/نتیجهٔ موفق را نگه می‌دارد، خطا و نتیجهٔ خالی را کنار می‌گذارد و ۱۲۸ ورودی سقف دارد. خطای موقت دو retry محدود دارد؛ وضعیت loading/unavailable و خطای decode دیده می‌شود و «بارگذاری دوبارهٔ تصاویر» بدون اسکن/هش دوبارهٔ همهٔ فایل‌ها، درخواست تصویر را تکرار می‌کند.

قاب width=100% و تصویر/placeholder درون آن absolute شد؛ تصویر کارت‌های مجازی به جای lazy تکراری مرورگر مستقیماً بارگذاری می‌شود. Virtual grid و صف محدود پردازش قبلی حفظ شدند. Typecheck Pass؛ سه regression کش برای شکست درخواست، نبود preview و اشتراک هم‌زمان/تفکیک پوشه Pass. آزمون Electron با CSS واقعی ابتدا ایراد عرض را بازتولید کرد؛ پس از اصلاح، decode و پرشدن کامل قاب در دو عرض کارت Pass شد (`npm run test:thumbnail-layout`). suite فایل/DB برای این تغییر صرفاً renderer دوباره اجرا نشد.

Forge make Pass؛ installer `out/make/squirrel.windows/x64/Cutora-0.2.2 Setup.exe`، SHA256 `D65A8FF3B429FC2E83865A5F8EAEF5F591CC8B01D5818925C21B158ADD72CDCA`. نصب ExitCode=0، launcher و app هر دو ProductVersion=0.2.2؛ پنجرهٔ نسخهٔ نصب‌شده باز شد. CUA کتابخانهٔ واقعی قبلاً مجاز: تصویر کارت‌های قابل مشاهده با عرض کامل و بدون پیام خطا دیده شد؛ اصل‌ها تغییر نکردند. UI خطای تزریق‌شده/کش خراب JPEG از CUA هنوز Not Run است؛ recovery درخواست با unit regression پوشش دارد.

**اقدام بعدی دقیق:** همسان‌سازی رابط قدیمی بکاپ و پروژه با پوستهٔ پاستیلی را ادامه بده؛ gateهای عمومی قبلی همچنان بازند.

---



## اصلاح مسیر ورود دوربین و نام فعالیت‌ها — ۲ نوامبر ۲۰۲۶، 0.2.1

گزارش کاربر از تنظیمات درست بود: دکمهٔ ترکیبی «ورود از دوربین، پشتیبان و پروژه‌ها» مستقیماً setAdvanced(true) می‌کرد و پنل قدیمی را باز می‌کرد. دکمهٔ مستقل «وارد کردن از دوربین» در تنظیمات به همان openCameraImport صفحهٔ خانه وصل شد؛ مقصد پیش‌فرض و preview قبلی با همان handler مشترک بازنشانی می‌شوند. بکاپ/پروژه از آن جدا و صریحاً با عنوان «رابط قبلی» مشخص شد. نام مبهم «کارهای در حال انجام» در ناوبری به «کپی و انتقال» و عنوان صفحه به «کپی و انتقال فایل‌ها» تغییر کرد؛ حالت خالی هم صریحاً کپی/انتقال را توضیح می‌دهد.

Typecheck و Forge make Pass. نصب 0.2.1 ExitCode=0؛ ProductVersion launcher و app هر دو 0.2.1. CUA روی نسخهٔ نصب‌شده: تنظیمات دو دکمهٔ جدا دارد، کلیک دوربین پنجرهٔ پاستیلی «فیلم‌های تازه رو بیار» با مقصد کتابخانه و دکمهٔ انتخاب پوشه را باز کرد؛ پنل قدیمی باز نشد. عنوان جدید ناوبری دیده شد. هیچ import یا تغییر رسانه‌ای برای این آزمون شروع نشد. suite فایل/DB برای این اصلاح مسیریابی رابط دوباره اجرا نشد؛ داده و IPC تغییر نکردند. installer: `out/make/squirrel.windows/x64/Cutora-0.2.1 Setup.exe`؛ SHA256 `670B77F3CE8559EF009EAF156EDFA94C947E8535421CA34247139DCD7D913794`.

**اقدام بعدی دقیق:** ظاهر ابزارهای بکاپ و پروژه را داخل پوستهٔ جدید یکسان کن تا ورود به آن‌ها نیز هیچ بازگشت بصری به پنل قدیمی نداشته باشد.

---



## اجرای طراحی تأییدشده و نصب 0.2.0 — ۲ نوامبر ۲۰۲۶

چهار طرح pastel-v2 با درخواست صریح کاربر وارد پیاده‌سازی شدند. خانهٔ کتابخانه‌های متصل به پوشه، مرور ویدئو/روز/ساعت، تگ و پنل خروجی، انتقال کپی‌سپس‌بررسی، تغییر نام واقعی فایل، پروفایل محلی، جست‌وجو، تم و موشن، و نوار پیشرفت بالای اپ اجرا شدند. UX-01 تا UX-08 در محدودهٔ شواهد جدول `PASTEL_V2.md` پیاده و آزموده‌اند؛ تطبیق پیکسلی تمام DPIها یا تکمیل همهٔ milestoneهای محصول ادعا نمی‌شود. فایل‌های واقعی برای rename/delete تست نشدند. طرح جدید جایگزین رابط قبلی خانه/کتابخانه/تگ شد؛ ابزارهای قدیمی بکاپ/پروژه از تنظیمات قابل دسترسی و هنوز نیازمند همسان‌سازی کامل ظاهرند.

- schema migration 9، حفظ Asset ID و label/project، registry پوشه‌ها و journal عملیات در SQLite worker؛ صف دو‌تایی thumbnail و یک کار اصلی؛ ایمنی مسیر و namespace IPC کنترل شد. کپی دوربین sidecarها را حفظ می‌کند. move بدون retained copy مستقل و تأیید همان مجموعه از UI، نسخهٔ مبدأ را برنمی‌دارد.
- Typecheck Pass؛ Vitest نهایی با opt-in دیسک دوم واقعی: **۳۷ Pass، ۳ Skip** در ۱۱ فایل Pass و یک فایل Skip. همان‌دیسک رد و انتقال fixture میان دو دیسک فیزیکی واقعی همراه حفظ retained و فایل غیرمنتخب Pass شد. تایم‌اوت اولیهٔ سناریوی سخت‌افزار ۵ ثانیه بود؛ فقط آن تست ۳۰ ثانیه شد و Pass کرد. rename نیمه‌تمام، نام کوتاه/بلند Windows، collision، reuse، تگ/پروژه، فیلتر capture time و رزرو/حد صف regression دارند.
- CUA روی بسته با پروفایل synthetic: خانهٔ سه‌پوشه‌ای، grid، روزها، پخش، تغییر نام فارسی واقعی روی دیسک، زبان انگلیسی و LTR و تم شب مشاهده شد. عیب font-family، بریدگی کارت، خروج تنظیمات از viewport و مسیر relative از alias ویندوز در جریان QA اصلاح شدند. انتخاب پوشهٔ native باز/لغو شد ولی helper نتوانست input آن را با index کنترل کند؛ ثبت نهایی آن از CUA Not Run، سرویس همان جریان با فایل واقعی fixture Pass است.
- ASAR worker Electron 45.1.0 شامل SQLite، label/project و backup snapshot Pass. Forge make نهایی Pass. installer: `out/make/squirrel.windows/x64/Cutora-0.2.0 Setup.exe`؛ SHA256 `6AEB2B182051C2492A4FCEBD413F58B98C5B6C895C4E0D8F6E28EBC19BE1BBEC`. نصب ExitCode=0، launcher و app هر دو ProductVersion=0.2.0؛ فرایند و پنجرهٔ نسخهٔ نصب‌شده تأیید شد. Desktop shortcut به launcher پایدار و ICO نسخه‌دار جدید وصل است؛ وجود target و icon بررسی شد.
- پیش از ارتقا، snapshot محلی سازگار SQLite برای بازگشت metadata ذخیره شد؛ مسیر خصوصی در Git ثبت نشد. کتابخانهٔ قبلی و thumbnailهای کاربر در نسخهٔ نصب‌شده حفظ و دیده شدند. نام نمایشی ورودی طبق درخواست «پایه» شد. بازخوانی فقط‌خواندنی منبع قبلاً مجاز، کامل و metadata زمان/مدت ثبت شد؛ اصل‌ها جابه‌جا یا تغییر نام داده نشدند.
- Core Release همچنان Not Ready و Resolve Assistant همچنان Unavailable است. kill واقعی وسط عملیات جدید، cleanup partial، DPI/کیبورد/a11y کامل، مقیاس بزرگ، انگلیسی همهٔ پیام‌های backend و Windows دوم بازند. انتشار قبلی GitHub هنوز تأیید نشده؛ این نشست انتشار remote نداشت. جزئیات در `docs/implementation/PASTEL_V2.md` و راهنمای سریع تازه در `docs/USER_GUIDE.fa.md` است.

**اقدام بعدی دقیق:** ابزارهای قدیمی بکاپ/پروژه را داخل پوستهٔ pastel-v2 همسان کن و جریان ساخت کتابخانه تا کپی/تأیید انتقال را از UI با fixture و انتخابگر native تکمیل کن.

---



## طراحی پیشنهادی جدید — ۲ نوامبر ۲۰۲۶

درخواست جدید کاربر: ابتدا طراحی مشترک و چند تصویر با رنگ‌های پاستیلی؛ پیاده‌سازی فقط بعد از تأیید. چهار تصویر مفهومی خانهٔ کتابخانه‌ها، مرور روز/ساعت و پخش، تگ‌ها و کپی خروجی، و انتقال بین کتابخانه‌های متصل به پوشه در `docs/design/pastel-v2/` ذخیره شد. شرح رفتار، پالت، موشن، محدودیت‌های تصاویر و مجموعهٔ پرامپت در README همان پوشه است. رسانهٔ خصوصی ارسال نشد؛ تمام تصاویر/اعداد نمونه مصنوعی‌اند. طرح‌ها بصری بازبینی شدند؛ یکسان‌سازی لوگو و تصحیح داده/تاریخ نمونه در طراحی نهایی لازم است. این کار پیاده‌سازی یا تست قابلیت‌های جدید نیست؛ کد، نصب و فایل‌های کاربر تغییر نکردند. آزمون محصول اجرا نشد چون تغییر اجرایی نداریم. پذیرش milestone جدیدی Done نشده؛ نسخهٔ ثبت‌شدهٔ نصب همچنان 0.1.15 است. انتشار قبلی GitHub طبق گزارش قبلی هنوز تأیید نشده و در این نشست دنبال نشد.

**اقدام بعدی دقیق:** بازخورد کاربر روی چهار طرح pastel-v2 را بگیر و پس از تأیید طراحی، جزئیات ساخت کتابخانه و انتقال امن را برای پیاده‌سازی نهایی کن.

---


## ثبت سورس در main — ۳۰ اکتبر ۲۰۲۶

سورس نسخهٔ 0.1.15، تست‌ها، آیکن و تنظیمات build در commit محلی `90380b4` ثبت شد. فقط source و مستندات برای انتشار انتخاب شدند؛ media شخصی، catalog، تنظیمات دستگاه، installer و `.tools` وارد Git نشدند. مسیر شخصی Desktop در گزارش قدیمی با متغیر عمومی جایگزین شد. `git diff --cached --check` پس از حذف فاصلهٔ انتهای یک خط مجوز OFL پاس شد. push مستقیم به‌علت نبود credential در CLI شکست خورد؛ انتشار از اتصال GitHub پیگیری می‌شود. شواهد آزمون نسخهٔ 0.1.15 در بخش مربوط ثبت شده‌اند؛ آزمون محصول برای عملیات Git دوباره اجرا نشد.

**اقدام بعدی دقیق:** نتیجهٔ انتشار و یکسانی tree محلی و main ریموت را تأیید کن؛ سپس ادامهٔ TASKS.

---

## دسته‌بندی قابل استفادهٔ مجدد — ۳۰ اکتبر ۲۰۲۶، نسخهٔ 0.1.15

- درخواست کاربر: ساخت دسته‌ها پیش از انتخاب ویدئو، انتخاب از فهرست مشترک، افزودن دستهٔ تازه در همان پنجره و تغییر نام آسان.
- فرمان معتبر create-library-label در IPC/preload/worker اضافه شد؛ دستهٔ خالی بدون Asset قابل ساخت است، نام نرمال‌شدهٔ تکراری دوباره ساخته نمی‌شود، migration جدید لازم نبود. مدل موجود library_labels و asset_labels و عملیات rename/undo حفظ شد.
- CategoryCreator در مدیریت دسته‌ها برای ساخت مستقل؛ CategoryPicker در هر ویدئو با جست‌وجو، checkbox چندانتخابی و ذخیرهٔ فوری، دکمهٔ «افزودن دسته‌بندی جدید» و فرم inline، آیکن مداد و تغییر نام در همان پنجره پیاده شد. تغییر نام سراسری صریحاً توضیح داده شده؛ فایل اصلی تغییر نمی‌کند. دستهٔ تازهٔ داخل ویدئو به آن ویدئو هم متصل می‌شود. زبان فارسی/انگلیسی دارد.
- Typecheck Pass؛ Vitest **۲۹ Pass، ۳ Skip** در ۱۰ فایل Pass و ۱ Skip؛ تست تازه ساخت دستهٔ خالی، dedupe نام، rename روی دو رسانه، حفظ دسته پس از برداشتن همهٔ عضویت‌ها و بازگشایی DB را Pass کرد. نخستین اجرای تست به‌علت ثبت‌نشدن فرمان در allowlist worker شکست خورد؛ allowlist اصلاح و suite مجدد Pass شد. ASAR worker smoke بستهٔ 0.1.15 Pass.
- UI بستهٔ واقعی با پروفایل synthetic: ساخت از داخل پنجرهٔ ویدئو، ظاهرشدن checkbox تیک‌خورده، نمایش label روی کارت، و تغییر نام با مداد و ذخیرهٔ نام تازه مشاهده شد. مدرک محلی ignored: `.tools/categories-proof.jpg`. دسته‌های شخصی کاربر در این آزمون تغییر نکردند.

- نصب 0.1.15 با ExitCode=0 انجام شد؛ ProductVersion هر دو launcher و app برابر 0.1.15؛ برنامه از launcher دوباره اجرا شد. artifact: `out/make/squirrel.windows/x64/Cutora-0.1.15 Setup.exe`، SHA256 `2350C7391A6E8C269253B268BD116F1CB8AEDFB6DD2A7EFC977ED362075F44A1`.

**اقدام بعدی دقیق:** ادامهٔ صف عمومی T03/T04 و T05/T06 از TASKS. تکمیل کل اپ/Resolve همچنان ادعا نمی‌شود.

---

## راه‌اندازی استفادهٔ واقعی با اجازهٔ کاربر — ۳۰ اکتبر ۲۰۲۶

پوشهٔ رسانهٔ معرفی‌شدهٔ کاربر با سرویس واقعی `archive-index` به‌صورت index-only ثبت شد؛ فایل‌های اصل و همراه فقط خوانده شدند و در محل خود باقی ماندند. کتابخانهٔ شخصی خارج repository ساخته و تنظیمات همان نسخهٔ نصب‌شده ذخیره شد. نام/مسیر/فهرست خصوصی رسانه‌ها در این سند ثبت نمی‌شود. به‌علت نرسیدن ورودی CUA به dialog فرعی انتخاب پوشه، راه‌اندازی از API داخلی دامنه با همان prepareLibrary، catalog worker و index journal انجام شد و سپس اپ دوباره باز شد. رابط واقعی Library، thumbnailها و فریم ویدئوی منتخب را نمایش داد؛ کنترل پخش اصل بارگذاری شد. این کار، تأیید backup مستقل یا decode کامل همهٔ رسانه‌ها نیست. source، catalog و تصاویر خصوصی خارج Git باقی ماندند.

کنترل پخش کلیپ منتخب از صفر تا پایان مدت فایل در UI پیش رفت. این شاهد پخش همان نمونه است و decode/صحت همهٔ فایل‌ها یا بکاپ مستقل را ثابت نمی‌کند.

**اقدام بعدی دقیق:** آموزش انتخاب، دسته‌بندی و ساخت پروژه را با کاربر از Library آماده ادامه بده؛ توسعهٔ T03/T04 و باقی صف TASKS همچنان باز است.

---

## پیش‌نمایش سبک CPU — ۳۰ اکتبر ۲۰۲۶، نسخهٔ 0.1.14

- T05 برش واقعی پیاده شد: ساخت proxy H.264/AAC حداکثر 1280×720 بدون بزرگ‌نمایی منبع کوچک، threads=2 و CPU، یک تبدیل هم‌زمان، خروجی موقت UUID در cache/proxies، سقف هر خروجی ۵۱۲ MiB و cache دو GiB و بررسی فضای آزاد. فایل اصلی فقط خوانده می‌شود. source با SHA-256 قبل/بعد و stat بررسی می‌شود؛ خروجی با FFprobe از نظر codec، ابعاد و مدت (اختلاف حداکثر نیم‌ثانیه) و سپس checksum بررسی می‌شود. انتشار با hard-link بدون overwrite و manifest است. cache سالم با checksum reuse می‌شود؛ cache خراب نیازمند بررسی است. خروجی ناقص به‌خاطر سقف حجم موفق اعلام نمی‌شود.
- دکمهٔ ساخت و لغو در MediaInspector و IPC/main/preload متصل شد. بستن پنل تبدیل را لغو می‌کند؛ خروج از برنامه proxy را abort کرده و تا پایان job صبر می‌کند. انتخاب Library هنگام proxy غیرفعال است. پخش نتیجه با همان token protocol محلی انجام می‌شود و UI آن را نسخهٔ بازبینی معرفی می‌کند.
- آزمون واقعی fixture با FFmpeg: تبدیل، reuse، cache خراب، abort پیش از شروع، source hash غلط و حفظ اصل Pass. **لغو وسط encode، کمبود فضای حین نوشتن، crash، codecهای بیشتر و offline-cache هنوز Not Run/بازند**. cache خودکار حذف نمی‌شود؛ partial ناشی از crash ممکن است تا ابزار cleanup بعدی فضا بگیرد. پیش‌نمایش cache موجود فعلاً به آنلاین‌بودن منبع نیاز دارد. اولویت‌بندی proxy در برابر تمام transferها هنوز تکمیل نیست؛ T05 کامل اعلام نمی‌شود.
- کل suite پیش از دو اصلاح کوچک نهایی: ۱۰ فایل Pass و ۱ Skip، ۲۸ تست Pass و ۳ Skip؛ تست proxy پس از اصلاح انتظار close فرایند و scale بدون upscale دوباره Pass. typecheck Pass. worker از ASAR بستهٔ نهایی Pass شامل SQLite، label، پروژه و backup snapshot.
- UI بستهٔ 0.1.14 در پروفایل synthetic: دکمهٔ ساخت اجرا شد، فایل MP4 و manifest واقعاً ساخته شد، player و برچسب «نسخهٔ سبک» ظاهر شدند. اصلاح نهایی scale بدون upscale پس از این بازبینی اعمال و با fixture آزموده شد؛ bundle دوباره ساخته شد. نمونه و تنظیمات شخصی کاربر وارد تست نشدند.
- artifact نهایی: `out/make/squirrel.windows/x64/Cutora-0.1.14 Setup.exe`، SHA256 `608152A24704865F7F58BB7855B9897CD4A17B5339564DD2D2644BB5AA0B2A13`. نصب ارتقایی ExitCode=0؛ launcher و app هر دو ProductVersion=0.1.14 دارند؛ برنامه دوباره اجرا شد.

**اقدام بعدی دقیق:** T03/T04 جریان ورود/بکاپ و ترجمهٔ پیام‌های پویا را در UI کامل کن؛ سپس recovery/cleanup امن و offline-cache مربوط به T05، و relocation کل Library در T06 را اجرا کن. اتصال/ادیت/خروجی Resolve هنوز تکمیل نشده و T07/T08 باز است.

---

## اجرای تسک‌ها و پخش واقعی — ۳۰ اکتبر ۲۰۲۶، سورس 0.1.13

- فهرست اجرایی T01–T11 با معیار پذیرش در `docs/implementation/TASKS.md` ساخته شد. همهٔ اپ تکمیل اعلام نمی‌شود؛ پایان هسته و دستیار Resolve جدا هستند.
- T01 / M3 جزئی: پخش واقعی ویدئو و صدا با کنترل بومی، seek، volume و fullscreen به جزئیات رسانه وصل شد. scheme محلی `cutora-media` فقط با token تصادفیِ درخواست‌شده از IPC معتبر و مسیر ثبت‌شدهٔ catalog سرویس می‌دهد. URL شامل مسیر واقعی نیست؛ token هنگام بستن پنل آزاد و بعد تغییر Library نامعتبر می‌شود. traversal/reparse/ADS کنترل می‌شود. خواندن streaming با Range/HEAD و خطای 416 است؛ فایل اصلی تغییر نمی‌کند. codec ناسازگار پیام روشن دارد و proxy هنوز ساخته نمی‌شود.
- شواهد: `media-stream.test.ts` full/range/suffix/HEAD/invalid range و method را Pass کرد؛ `media-location.test.ts` Pass. کل Vitest: **۹ فایل Pass، ۱ Skip؛ ۲۷ تست Pass، ۳ Skip**. `electron-playback-smoke.cjs` با Electron 45.1.0 و MP4/H.264 مصنوعی: duration=4، seek=1.5 و پخش تا بیش از 1.8، ابعاد 320×180 Pass. تست audio/دیگر codecها/offline از UI هنوز Not Run.
- T02 جزئی: dialog به پنل کنار grid تبدیل شد، تصویر نمونه و player کنار کارت‌ها دیده شد. در UI بستهٔ واقعی 0.1.13 با `--user-data-dir` مجزا و library مصنوعی، thumbnail، فریم ویدئو و scrubber از 0 به 2 ثانیه دیده شد؛ دادهٔ کاربر استفاده نشد. تصویر شاهد محلی و ignored: `.tools/playback-proof.jpg`. تست کشف کرد fixture فاقد cache بود؛ fixture اصلاح شد و thumbnail در اجرای مجدد ظاهر شد. دو نقص UI هم اصلاح شدند: ResizeObserver هنگام loading به grid وصل نمی‌شد؛ ارتفاع پنل از viewport خارج می‌رفت. بسته پس از اصلاح دوباره ساخته و پنل/کارت بصری بازبینی شد.
- T03 جزئی: انتخاب محل Library در صفحهٔ راه‌اندازی به بالای صفحه منتقل شد؛ تکمیل طراحی مراحل و summary همچنان باز است. ترجمه‌های Library و دو اقدام مکان فایل از نشست قبل داخل بستهٔ 0.1.13 آمده‌اند؛ ترجمهٔ پویا هنوز ناقص است.
- Typecheck Pass؛ worker ASAR بستهٔ نهایی با SQLite، پروژه، label و backup snapshot Pass. ساخت اولیهٔ Squirrel به‌علت قفل installer قدیمیِ اجراشده در نشست قبل شکست خورد؛ همان فرایند قدیمی متوقف و make با موفقیت تکرار شد. artifact نهایی: `out/make/squirrel.windows/x64/Cutora-0.1.13 Setup.exe`؛ SHA256 `75AFD31E02C414FF4FB328231BFE55A3B9DD390F61EA9219102BF804DEB61096`.

- نصب ارتقایی 0.1.13 با ExitCode=0 انجام شد؛ launcher و app هر دو ProductVersion=0.1.13 دارند. shortcut Desktop دوباره به launcher واقعی و ICO پایدار وصل شد. پس از ارتقا، فرایند `app-0.1.13/Cutora.exe` با پنجرهٔ `Cutora | کاتورا` مشاهده شد.

**اقدام بعدی دقیق:** T04 ترجمهٔ پویا/خطاها و T03 مراحل ورود/بکاپ را کامل کن؛ سپس T05 proxy و T06 relocation کل Library را با journal/recovery و fixture اجرا کن. T07/T08 Resolve و خروجی پنج‌کلیپی، T09 regression و T11 gateهای سخت‌افزاری بازند.

---

## ادامهٔ بررسی و امکانات — ۳۰ اکتبر ۲۰۲۶

- ۶۹ متن ثابت و برچسب دسترس‌پذیری Library، پنجره‌های label/transfer/archive/project-picker به انگلیسی منتقل شد. اعداد و حجم‌ها در Library مطابق locale هستند. جمله‌های پویای progress/label و پیام‌های backend هنوز کامل ترجمه نشده‌اند؛ انگلیسی کامل اعلام نمی‌شود.
- M3/MW-15 جزئی: در جزئیات رسانه «نمایش در پوشه» و «کپی مسیر فایل» به preload/IPC/main متصل شد. IPC شناسهٔ رسانه و نوع عمل را بررسی می‌کند؛ مسیر فقط از catalog خوانده می‌شود، root واقعی و reparse/traversal/ADS و وجود فایل کنترل می‌شوند. این اقدام صحت بایت‌های فایل را ادعا نمی‌کند و فایل را اجرا یا تغییر نمی‌دهد. مسیر خارجیِ آفلاین پیام قابل اقدام می‌دهد.
- آزمون تازهٔ media-location با fixture واقعی Pass: مسیر nested مجاز، traversal، مسیر مطلق، ADS، جزء خالی، dot، فایل غایب و directory رد می‌شوند. اجرای اول تست به‌علت تفاوت نام کوتاه/بلند Windows شکست خورد؛ انتظار تست به canonical realpath اصلاح و همان تست Pass شد. suite قبلی در همان اجرا ۲۵ Pass/۳ Skip داشت. typecheck نهایی Pass. آزمون UI/IPC این قابلیت تازه هنوز Not Run.
- راهنمای فارسی شروع، ورود، بکاپ، دسته‌بندی، پروژه، انتقال و handoff در `docs/USER_GUIDE.fa.md` نوشته شد؛ محدودیت‌ها صریح‌اند.
- سورس پس از 0.1.12 تغییر کرده ولی installer جدید ساخته نشده است. نسخهٔ نصب‌شده همچنان 0.1.12 است. Core Release و Resolve Assistant همچنان آماده اعلام نمی‌شوند.

**اقدام بعدی دقیق:** جریان واقعی UI با fixture synthetic را از انتخاب Library تا import، پروژه و پنل جزئیات اجرا کن و دو اقدام جدید مکان فایل را در بستهٔ ساخته‌شده تأیید کن؛ نقص‌ها و ترجمهٔ پویا را اصلاح کن، سپس M3 preview/proxy و M4 relocation کل Library را تکمیل کن. خروجی واقعی پنج‌کلیپی Resolve، crash/hardware gates و نصب سیستم دوم همچنان بازند.

---

## نصب واقعی 0.1.12 و رفع موارد تصویر کاربر — ۳۰ اکتبر ۲۰۲۶

- آیکن اختصاصی چنداندازهٔ ICO ساخته و در exe و Squirrel Setup تعریف شد. میان‌بر Desktop اکنون از فایل ICO پایدار داخل محل نصب استفاده می‌کند؛ آیکن عنوان پنجره در نسخهٔ نصب‌شده دیده شد. نمایش آیکن خود Desktop بعد از refresh Explorer هنوز مشاهده نشده است.
- منوی «به‌زودی» برای Library/Favorites/Projects/Import اشتباه بود: علت، Library تنظیم‌نشده است. اکنون «راه‌اندازی / Set up» نمایش داده می‌شود و کلیک همان گزینه به انتخاب محل Library متصل است. خود گفت‌وگوی انتخاب مسیر پس از این اصلاح هنوز آزموده نشده است.
- 0.1.12 ساخته و installer با ExitCode=0 اجرا شد. Windows بسته را در LocalCache مربوط به Codex نصب می‌کند؛ مسیر واقعی از فرایند/CUA مشاهده شد و shortcut به launcher همان نصب متصل شد. launcher و app هر دو ProductVersion=0.1.12؛ پنجرهٔ اجرای 0.1.12 در CUA تأیید شد. تلاش اول ارتقا پیش از بستن فرایند واقعیِ مسیر مجازی‌شده نتیجهٔ قابل اتکا نداشت؛ پس از بستن عادی همان پنجره، اجرای دوباره با exit صفر موفق شد.
- English در خود Electron نصب‌شده از تنظیمات انتخاب شد؛ متن Home، تنظیمات و ناوبری انگلیسی و چیدمان LTR بصری تأیید شدند. ترجمهٔ Library/transfer/label و برخی پیام‌ها هنوز کامل نیست؛ Core Release Ready اعلام نمی‌شود.
- `npm run typecheck` Pass؛ Vitest: ۲۵ Pass، ۳ Skip در ۷ فایل Pass و ۱ Skip. worker از ASAR بستهٔ جدید با Electron 45.1.0، SQLite، label rename/merge/split/undo، پروژه و backup snapshot Pass.
- artifact: `out/make/squirrel.windows/x64/Cutora-0.1.12 Setup.exe`؛ SHA256 `51B2635FA7DBFF39892A65208AA409F2A07B7A23E314F89D3E7E3C57B7740148`.

**اقدام بعدی دقیق:** جریان انتخاب Library و import پنج کلیپ synthetic را در UI نصب‌شده تا مشاهده در Library/Projects و پنل جزئیات اجرا کن؛ هم‌زمان ترجمهٔ باقی‌ماندهٔ Library و پیام‌ها را کامل کن و بعد gateهای M3–M7 را ادامه بده. Resolve automation و خروجی چندنسبتی هنوز تکمیل نشده‌اند.

---

## ادامهٔ طراحی و زبان — ۳۰ اکتبر ۲۰۲۶

- هر سه موکاپ safe-import، media-library و resolve-assistant بازبینی شدند. جهت طراحی: تصویر رسانه در مرکز توجه، کنترل‌های نعنایی، وضعیت هشدار متمایز و حرکت کوتاه در پاسخ به عمل کاربر. نام/دادهٔ نمونهٔ تصاویر وارد محصول نشده است.
- پنل جزئیات رسانه با dialog بومی، Escape و بازگشت focus، تصویر نمونهٔ بزرگ، اندازه، تاریخ، مسیر، label و وضعیت availability/decoding اضافه شد. کلیک نام فایل کارت آن را باز می‌کند. UI فارسی/انگلیسی و موشن کوتاه با رعایت کاهش حرکت دارد. تصویر نمونه صریحاً پخش ویدئو یا تأیید decode کامل معرفی نمی‌شود. آزمون تعاملی Electron برای این پنل هنوز Not Run است.
- کارت‌های بازیابی import/backup، نتیجهٔ FFprobe و نوارهای progress اصلی App دو‌زبانه شدند؛ پنجره‌های Library/label/transfer و پیام‌های backend هنوز نیازمند تکمیل ترجمه‌اند.
- `npm run typecheck` Pass؛ `npm test`: ۷ فایل Pass، ۱ فایل Skip؛ ۲۵ تست Pass، ۳ تست Skip. این suite منطق فایل/DB را می‌آزماید و اثبات پنل جدید نیست. source همچنان 0.1.11 است؛ بستهٔ تازه ساخته نشده و اپ نصب‌شده آپدیت نشده است.

**اقدام بعدی دقیق:** ترجمهٔ Library شامل transfer/archive/label و پیام‌های عملیات را کامل کن، سپس پنل جزئیات و تغییر زبان را در Electron با رسانهٔ synthetic و صفحه‌کلید آزمون کن؛ پس از عبور gateهای UI/build، نسخهٔ جدید بساز و نصب ارتقایی را تأیید کن. gateهای M3–M7 در بخش‌های پایین همچنان بازند؛ تکمیل همهٔ اپ ادعا نمی‌شود.

---

## اصلاح دسترسی دسکتاپ — ۳۰ اکتبر ۲۰۲۶

نصب نسخهٔ 0.1.11 در `%LOCALAPPDATA%/Cutora` موجود بود، اما میان‌بر Desktop ساخته نشده بود. میان‌بر `%USERPROFILE%/Desktop/Cutora.lnk` به launcher نصب‌شدهٔ 0.1.11 ساخته و target/icon آن بررسی شد. اجرای خود میان‌بر فرایند `app-0.1.11/Cutora.exe` و پنجرهٔ `Cutora | کاتورا` را باز کرد. نصب‌کننده یا سورس تغییر نکرد. اقدام بعدی توسعه همان تکمیل انگلیسی/LTR و gateهای ثبت‌شده در بخش زیر است.

---

آخرین به‌روزرسانی: ۳۰ اکتبر ۲۰۲۶، ۰۲:۲۰ به وقت تهران

## ادامهٔ جاری — مبنای نصب‌شدهٔ 0.1.11 و اولویت زبان انگلیسی

- نسخهٔ نصب‌شدهٔ 0.1.11 همچنان مبنای قابل‌استفاده و قابل‌به‌روزرسانی است. تغییرات انگلیسی این نشست **فقط در سورس** هستند؛ هنوز installer جدید ساخته یا نصب نشده و English Release Ready نیست. شواهد نصب و SHA-256 بستهٔ 0.1.11 در بخش تاریخی پایین ثبت شده است.
- زبان `fa/en` با ماندگاری در تنظیمات محلی، `lang` و `dir` سند، جهت RTL/LTR، فونت محلی Inter Variable با مجوز OFL، و چیدمان LTR برای ناوبری/هدر/وضعیت‌ها افزوده شد. متن‌های اصلی Home، Projects، grid و فیلترهای Library، تم و تنظیمات به انگلیسی منتقل شدند. بازبینی مرورگر در 1440×900 نشان داد Home انگلیسی چپ‌به‌راست و منظم است؛ پس از reload نیز `lang=en` و `dir=ltr` و عنوان انگلیسی حفظ شد. این پیش‌نمایش preload ندارد و تست عملیات فایل نیست.
- پنجره‌های پیش‌نمایش import، backup و restore، شمارنده‌ها و حجم‌های آن‌ها، چند پیام مشترک Home و footer ترجمه شدند. پنجره‌های progress/transfer و مدیریت label، کارت‌های بازیابی و پیام‌های برخی عملیات هنوز ناقص‌اند. در صفحهٔ انگلیسی نباید این بخش‌ها کامل ادعا شوند. گزینهٔ English در سورس توسعه فعال است؛ بستهٔ نصب‌شدهٔ 0.1.11 تغییر نکرده است.
- `npm run typecheck` و `npm test` پس از ویرایش‌های فعلی Pass؛ Vitest: ۷ فایل Pass، ۱ فایل Skip، ۲۵ تست Pass، ۳ تست Skip (fixture بزرگ پیش‌فرض و دو gate دیسک فیزیکی). `git diff --check` برای فایل‌های tracked Pass. بسته‌سازی و آزمون UI نصب‌شده پس از این تغییرها هنوز **Not Run**؛ شواهد installer 0.1.11 پایین مربوط به نسخهٔ قبلی است.
- روی همین سیستم DaVinci Resolve **21.1.2.10** در `C:/Program Files/Blackmagic Design/DaVinci Resolve/Resolve.exe` نصب و در حال اجرا مشاهده شد. نام نسخه در Windows «DaVinci Resolve» بدون Studio است. probe خواندنی با `ResolvePython.exe` رسمی، `scriptapp('Resolve')` را `UNAVAILABLE` گزارش کرد. README رسمی محلی، external scripting را قابلیت Studio می‌داند و بستهٔ MCP موجود نیز Studio/Claude Desktop را پیش‌نیاز نوشته؛ بنابراین کنترل ChatGPT/Codex روی نصب فعلی **اثبات نشده**. اعلامیهٔ رسمی Blackmagic برای 21.1، پشتیبانی ChatGPT Codex را ذکر می‌کند، اما این شواهد شرط نسخه/قابلیت محلی را جایگزین نمی‌کند. handoff JSON دستی پروژه فعلاً مسیر قابل‌استفاده است؛ export و render خودکار هنوز ساخته/تست نشده‌اند.
- قرارداد قابلیت، جریان تحویل، staging/final، نسبت‌های خروجی و gateهای آزمون در `docs/implementation/RESOLVE_INTEGRATION.md` ثبت شد؛ این سند خودِ integration نیست.

**اقدام بعدی دقیق:** تمام متن‌ها، شمارنده‌ها و حالت‌های خطای progress/recovery/transfer/label را در English کامل کن؛ آزمون جابه‌جایی زبان، ماندگاری و چیدمان LTR را با fixture مصنوعی در Electron نصب‌شده انجام بده. سپس نسخه را بالا ببر، typecheck/integration/ASAR/build را اجرا کن، برنامهٔ فعلی را برای جلوگیری از قفل `ffmpeg.dll` ببند و installer ارتقایی را نصب و با metadata، اجرای پنجره و گردش‌کار رسانه تأیید کن. بعد از تثبیت انگلیسی، M3/M4 باقی‌مانده و M5/M6 را با capability probe واقعی Resolve، import دستی ایمن، خروجی نسبت‌های پلتفرم‌ها و پوشهٔ نهایی محلی پیش ببر. خرید Studio، upload و انتشار انجام نشود.

---

آخرین به‌روزرسانی: ۳۰ اکتبر ۲۰۲۶، ۰۱:۵۹ به وقت تهران

## وضعیت جاری — نسخهٔ نصب‌شدهٔ 0.1.11

**Cutora 0.1.11 روی همین Windows 11 x64 نصب و اجرا شد؛ Core Release Ready هنوز اعلام نمی‌شود.** نصب Squirrel با `ExitCode=0` پایان یافت؛ launcher و `app-0.1.11/Cutora.exe` هر دو ProductVersion=0.1.11 دارند و فرایند دارای پنجرهٔ `Cutora | کاتورا` مشاهده شد. چرخهٔ تعاملی رسانه از خود UI نصب‌شده هنوز Not Run است.

### پیشرفت این نشست

- M4 / MW-09 و MW-11 (جزئی): اتصال دوبارهٔ بسته‌های working/archive پس از تغییر محل یا حرف درایو به UI/IPC/worker افزوده شد. شناسنامهٔ `cutora-package.json` با libraryId و role، سپس checksum کل فایل‌های ثبت‌شده بررسی می‌شود؛ تغییر root همهٔ نسخه‌های همان بسته در یک تراکنش SQLite رخ می‌دهد. اجرای دوباره پس از ثبت DB و شکست احتمالی ذخیرهٔ settings نیز با بررسی مجدد فایل‌ها قابل بازیابی است. آزمون fixture جابه‌جایی، خرابی فایل، عدم تغییر DB در حالت خطا و rerun Pass. جابه‌جایی کل Library و سناریوی حرف درایو فیزیکی هنوز Not Run؛ بدون progress/cancel مخصوص relink، بسته‌های بسیار بزرگ می‌توانند زمان‌بر باشند.
- M5 (handoff دستی، جزئی): هر پروژه اکنون می‌تواند فهرست JSON ترتیب‌دارِ مسیرهای قطعی برای ورود دستی به DaVinci بسازد. برای هر رسانه، نسخهٔ working/original/archive/external آنلاین با اندازه و SHA-256 کامل تأیید می‌شود؛ در صورت غیاب یا خرابی یک مورد، manifest ناقص ساخته نمی‌شود. فایل در `handoff/<projectId>/` داخل Library ذخیره و در Explorer نمایش داده می‌شود؛ هیچ ادعای import خودکار، کنترل Resolve، montage یا render وجود ندارد. آزمون fixture سالم/خراب Pass. Resolve روی این کیس در بررسی‌های قبلی تشخیص داده نشد و gate واقعی M5/M6 باز است.
- کیفیت: `npm run typecheck` Pass؛ `npm test` با FFmpeg 9.0.2 محلی: **۷ فایل Pass، ۱ فایل Skip؛ ۲۵ تست Pass، ۳ تست Skip**. Skipها همان fixture بزرگ پیش‌فرض و دو gate دیسک فیزیکی‌اند. `npm audit --omit=dev --audit-level=high`: صفر آسیب‌پذیری. `git diff --check`: Pass برای فایل‌های tracked؛ source جدید هنوز untracked است. آزمون worker در ASAR 0.1.10 Pass، شامل SQLite، project، backup snapshot.
- Artifact نهایی این نشست: `out/make/squirrel.windows/x64/Cutora-0.1.11 Setup.exe`، **۱۵۸٬۸۳۲٬۱۲۸ بایت**، SHA-256 `51BCB45B253CB759690A7B6C18F45CCD7FC577203BD9C53AC9BA73297871A138`. نسخهٔ نصب‌شده در `%LOCALAPPDATA%/Cutora/app-0.1.11/` است. فایل‌های media واقعی و تنظیمات شخصی وارد repository نشدند.
- نصب اولیهٔ 0.1.11 هنگام بازبودن پنجرهٔ 0.1.10 با `UnauthorizedAccessException` روی `ffmpeg.dll` شکست خورد و مسیر نصب را ناقص گذاشت. فرایند نصب شکست‌خورده و همان پنجرهٔ اجراشده در این نشست بسته شد؛ اجرای مجدد installer با `ExitCode=0`، metadata هر دو exe برابر 0.1.11 و پنجرهٔ تازه تأیید شد. این شکست/بازیابی جزو شواهد release است.

### وضعیت باقی‌مانده و اقدام بعدی

M0–M2 مسیرهای پایهٔ واقعی و تست fixture دارند ولی gateهای سخت‌افزاری/crash/UI بازند. M3 preview/proxy و فیلترهای کامل و آزمون مقیاس باز است. M4 relink بسته اضافه شد، اما relocation کل Library، companion coverage، تغییر حرف درایو واقعی و UI flow کامل بازند. M5 manifest دستی دارد ولی مونتاژ/خروجی پنج‌کلیپی واقعی ندارد. M6 بدون Resolve روی این کیس Unavailable است. M7 نصب همین سیستم Pass؛ regression کامل UI، DPI/RTL/reduced-motion، راهنمای نهایی و نصب سیستم دوم باز است. درخواست بازطراحی همهٔ صفحه‌ها و زبان دوم نیز تکمیل نشده. درصد واحد و دقیق برای این gateهای متفاوت قابل استنتاج نیست؛ نسخهٔ نصب‌شده برای مشاهده و ادامهٔ تست شخصی در دسترس است، اما تحویل نهایی هنوز باقی است.

**اقدام بعدی دقیق:** ابتدا UI نصب‌شدهٔ 0.1.11 را با Library و رسانهٔ synthetic از انتخاب منبع تا پروژه، انتقال، relink و handoff دستی smoke-test کن؛ نقص‌ها را اصلاح کن. سپس relocation کل Library با mapping معتبر/آزمون fixture و gateهای M4 را تکمیل کن. پس از آن preview/proxy و سناریوی خروجی پنج‌کلیپی را فقط با ابزار/Resolve واقعاً موجود پیاده و آزمون کن؛ اگر Resolve موجود نیست، fallback دستی و خروجی محلی قابل پخش را جداگانه اثبات کن. در پایان M7، راهنمای فارسی و installer نهایی را بازسازی و آزمون کن.

## گزارش نشست پیشین — نسخهٔ 0.1.9

## وضعیت تازه و بازبینی کیفیت — ۳۰ اکتبر

نسخهٔ جاری سورس و نصب‌کننده **0.1.9** است. ساخت و نصب ارتقایی Squirrel روی Windows 11 x64 با `ExitCode=0` پاس شد؛ launcher و `app-0.1.9/Cutora.exe` هر دو ProductVersion برابر 0.1.9 دارند. worker در `resources/app.asar` با Electron 45.1.0 ساخت/خواندن SQLite، مدیریت label، انتخاب پروژه و snapshot بکاپ را پاس کرد. این شواهد به معنی **Core Release Ready نیست**؛ چرخهٔ کامل UI نصب‌شده با دادهٔ مجاز، انتقال کتابخانه، handoff داوینچی و Windows دوم هنوز آزموده نشده‌اند.

### تغییرات این نشست

- MW-19: pause/resume واقعی import، backup، restore و index/relink آرشیو، همراه cancel هنگام مکث و progress متصل به chunk اجرا شد. آزمون importer با fixture مصنوعی پاس؛ مقیاس بزرگ UI همچنان باز است.
- M4: انتخاب مقصد فضای کاری و آرشیو، انتخاب چند رسانه از کتابخانه، پیش‌نمایش حجم/فضا/reuse، کپی با hash کامل و readback، plan ماندگار، pause/cancel/resume، package/manifest و ثبت replica مدیریت‌شده ساخته شد. منبع و فایل مقصد متفاوت هرگز بازنویسی نمی‌شوند. چهار آزمون integration M4 برای کپی/reuse/آرشیو، لغو و ادامه، collision و تغییر منبع پاس. library relocation، relink replica مدیریت‌شده پس از تغییر حرف درایو، companionهای مرتبط و آزمون UI نصب‌شده هنوز بازند؛ بنابراین MW-07/08 فقط **Partial** هستند و MW-11 پاس نشده است.
- کیفیت/امنیت: `will-navigate` پنجره و اعتبارسنجی IPC از «هر localhost/file» به URL دقیق renderer محدود شد؛ مسیر مقصد در Windows با `realpath` تطبیق داده می‌شود؛ plan و marker انتقال fsync می‌شوند؛ فضای مقصد هنگام شروع دوباره بررسی می‌شود؛ خطای تکراری progress حذف شد. `npm audit --omit=dev` هیچ آسیب‌پذیری گزارش نکرد. این بازبینی همهٔ gateهای crash/reparse/low-space را جایگزین نمی‌کند.
- UI از رنگ‌های سدر/کرم پنل Mazeduneh و تم تاریک/ساختار پنل Stratino الهام گرفت: فونت Vazir محلی با `OFL.txt` و provenance، تم روشن/تیره ذخیره‌شونده، کنترل هدر، تنظیم کاهش موشن و modal تنظیمات. نمای روشن و تاریک در مرورگر محلی دیده شد؛ این مرورگر فاقد preload است و تست عملیات فایل/UI نصب‌شده محسوب نمی‌شود. ترجمهٔ کامل انگلیسی و بازطراحی تک‌تک صفحه‌ها هنوز انجام نشده‌اند.
- مسیر ناوبری «هاردها و بکاپ» پس از render اسکرول می‌کند؛ دکمه‌های «واردکردن فیلم‌ها» و «انتخاب برای تدوین» به جریان واقعی وصل شدند. این اصلاح در بستهٔ 0.1.9 وجود دارد.
- چند پروژه/پیج: جدول‌های `content_projects` و `project_assets` با migration v8، API/IPC اعتبارسنجی‌شده، صفحهٔ پروژه‌ها و افزودن انتخاب کتابخانه به پروژه اجرا شد. آزمون fixture نشان داد رسانه در دو پروژه مستقل می‌ماند، افزودن تکراری idempotent است و برداشتن از پروژه Asset/occurrence را حذف نمی‌کند. انتخاب‌های پروژه هنوز handoff و خروجی DaVinci ندارند.

### آزمون‌های تازه و artifact

- `npm run typecheck` — Pass روی 0.1.9 (تنها تغییر پس از آخرین typecheck شمارهٔ نسخه بود).
- `npm test` با FFmpeg 9.0.2 موجود در `.tools` — ۶ فایل Pass، ۱ فایل Skip؛ **۲۳ تست Pass، ۳ تست Skip**. Skipها شامل fixture >4 GiB و دو gate دیسک فیزیکی‌اند؛ fixture >4 GiB در نشست قبلی جداگانه پاس شده بود.
- `npm run test:electron-worker` روی ASAR 0.1.9 — Pass؛ پروژه و backup snapshot نیز بررسی شد.
- `npm run make` — Pass؛ `out/make/squirrel.windows/x64/Cutora-0.1.9 Setup.exe`، ۱۵۸٬۸۳۰٬۰۸۰ بایت، SHA-256 `A64162967989710144E00A75B7918D9D392F1EB3A12265BD96613F902B2F1810`. `Cutora-0.1.9-full.nupkg`، ۱۵۸٬۰۶۸٬۷۷۴ بایت.
- نصب ارتقایی 0.1.9 — Pass با exit code صفر و metadata نسخهٔ نصب‌شده؛ اجرای تعاملی پنجره و مسیرهای رسانه از خود نسخهٔ 0.1.9 هنوز Not Run. پیش‌نمایش وب تم روشن/تیره و modal تنظیمات Pass بصری، ولی فاقد IPC.
- `git diff --check` — Pass؛ فایل‌های جدید هنوز untracked هستند و این دستور آن‌ها را پوشش نمی‌دهد. تغییرات commit نشده‌اند؛ هیچ رسانهٔ شخصی وارد repo نشده است.

### میزان پیشرفت و کار باقی‌مانده

M0 برای مسیر نصب/SQLite پاس جزئی دارد؛ M1 و M2 backend عملی و با fixture آزموده‌اند؛ M3 کتابخانه/label/index عملی ولی preview/proxy و فیلترهای کامل بازند؛ M4 انتقال کار/آرشیو یک برش واقعی پاس کرده اما portability/relink باز است؛ M5 handoff و خروجی واقعی آغاز نشده؛ M6 به دلیل تشخیص‌ندادن Resolve در این کیس unavailable؛ M7 نصب میانی پاس اما regression/guide/سیستم دوم باز است. بنابراین شمار آزمون‌های پاس‌شده را می‌توان دقیق گفت، اما درصد کل محصول بدون gateهای M4–M7 گمراه‌کننده است. درخواست تازهٔ طراحی و چند پروژه نیز فقط در سطح پایه اجرا شده و تکمیل تمام UI/UX و زبان دوم باقی است.

**اقدام بعدی دقیق:** در M4، relink نسخه‌های working/archive را پس از تغییر مسیر یا حرف درایو با تطبیق marker کتابخانه و hash همهٔ فایل‌های انتخاب‌شده پیاده‌سازی و روی fixture جابه‌جاشده آزمون کن؛ سپس handoff هر پروژه را به همان مسیرهای تأییدشده وصل کن.

## شواهد تاریخی تا ۲۹ اکتبر ۲۰۲۶

شاخه و مبنای Git: `main` / `849b9e0`؛ پیاده‌سازی این checkout commit نشده است.

## خلاصهٔ اجرایی

از وضعیت «فقط اسناد و موکاپ» به برنامهٔ واقعی Electron/React/TypeScript با worker پایگاه‌داده، ورود امن اولیه، بکاپ/بازیابی و کتابخانهٔ جست‌وجوپذیر رسیده‌ایم. نسخهٔ 0.1.6 ساخته و per-user نصب شد؛ هر دو فایل اجرایی launcher و app نسخهٔ 0.1.6 دارند، پنجرهٔ برنامه باز شد و Setup/Update نهایتاً پس از چند دقیقه پایان یافتند. exit code installer در انتظار اولیه جمع‌آوری نشد؛ تکرار نصب لازم نیست مگر شواهد خطای تازه پیدا شود. **Core Release هنوز آماده نیست.** تنظیمات شخصی برنامه روی کتابخانهٔ خالی باقی ماند و رسانهٔ واقعی برای آزمون استفاده نشد.

## وضعیت milestoneها

| مرحله | وضعیت | شواهد و معیارهای پذیرش |
|---|---|---|
| M0 — شناخت کیس و مسیر بیلد | مسیر بیلد/DB/app روی کیس فعلی Pass؛ چند gate سخت‌افزاری باز | Windows 11 x64، installer Squirrel 0.1.6 ساخته و per-user نصب شد؛ metadata launcher و `app-0.1.6` برابر نسخهٔ 0.1.6 است؛ پنجرهٔ «Cutora | کاتورا» باز شد. Setup/Update چند دقیقه طول کشیدند و نهایتاً بسته شدند؛ exit code نهایی ثبت نشده. worker بسته‌شده در Electron 45.1.0 Pass. انتخاب کتابخانه و تعامل کامل UI نصب‌شده دستی smoke-test نشده. Resolve روی این کیس تشخیص داده نشد و USB مستقیم Not Run است. |
| M1 — ورود امن و شناسهٔ رسانه | پیاده‌سازی اولیه؛ پذیرش جزئی | اسکن فقط‌خواندنی، SHA-256 کامل، preview فضا، copy-to-temp، fsync/readback، rename، JSONL journal، SQLite reconciliation و recovery موجود است. آزمون‌های قبلی برای MW-01/02/13/15/18 و فایل مصنوعی بالای ۴ GiB پاس شده‌اند. kill واقعی، low-space حین نوشتن، ACL read-only و crash/restart واقعی هنوز Not Run هستند. |
| M2 — replica، بکاپ و restore | backend Pass؛ آزمون UI/سخت‌افزار نسخهٔ تازه باز | آزمون‌های قبلی روی fixture و دو دیسک فیزیکی برای استقلال مقصد، حالت‌های pending/offline، sync افزایشی و restore به مسیر تازه پاس شده‌اند؛ دو partition یک دیسک رد می‌شوند. worker داخل `resources/app.asar` در 0.1.4 ساخت و خواندن snapshot SQLite را Pass کرد. smoke جریان کامل بکاپ/restore از UI نصب‌شدهٔ 0.1.4 هنوز Not Run است. |
| M3 — کتابخانه و دسته‌بندی کاربردی | در حال انجام؛ MW-12 اکنون Pass با fixture و ASAR | جست‌وجو، نوع رسانه، فهرست مجازی، منتخب، thumbnail cache، فیلتر ترکیبی event+topic و مدیریت سراسری برچسب‌ها با rename/merge/split/undo اتمیک پیاده شده‌اند. تاریخچهٔ واگرد در SQLite می‌ماند و migration از `label_changes` قدیمی آزموده شد. index-only آرشیو خارجی full-hash، preview، رد فایل تغییرکرده، ثبت replica با `unknown`، offline browse، cache thumbnail و relink پس از تطبیق همهٔ hashها به UI/worker وصل‌اند. MW-06 با fixture synthetic Pass؛ هستهٔ MW-09 با جابه‌جایی پوشهٔ synthetic Pass، اما تغییر letter واقعی HDD هنوز Not Run. MW-19 grid مجازی، جست‌وجو و progress/cancel اسکن/index/relink دارد؛ pause/resume و آزمون مقیاس بزرگ بازند. preview/proxy و فیلتر تاریخ/دیسک/مدت کامل نیستند. MW-15 فقط بخشی از آزمون مسیرها را دارد و باید gate کامل شود. |
| M4 — هارد ↔ SSD و قابل‌حمل بودن Library | شروع نشده | working copy، archive package، relocation، relink و جریان‌های UI هنوز عملیاتی نشده‌اند. |
| M5 — handoff و خروجی واقعی DaVinci | شروع نشده؛ Resolve روی این کیس تشخیص داده نشد | handoff پنج کلیپ و render واقعی آزموده نشده؛ باید fallback دستی روشن بماند. |
| M6 — Resolve Assistant | Unavailable فعلی | edition/API روی این کیس تشخیص داده نشده؛ اتصال یا موفقیت جعلی نمایش داده نمی‌شود. |
| M7 — مقاوم‌سازی و تحویل | شروع نشده؛ artefact میانی قابل اجراست | installer 0.1.6 ساخته و فایل اجرایی نصب‌شده/اجرای برنامه مشاهده شد؛ Setup/Update پس از چند دقیقه بسته شدند اما exit code ثبت نشد. regression نهایی، noticeهای توزیع، راهنمای فارسی و آزمون سیستم دوم باقی است. |

## محیط و نسخه‌ها

- Windows 11 x64؛ Node توسعه 24.22.2، npm 11.19.1.
- Electron 45.1.0، Chromium 156.0.8078.49، Node همراه Electron 24.22.1؛ Forge 8.0.1، React 19.3.1، TypeScript 7.0.2، Vite 8.3.5، Vitest 5.0.5، `better-sqlite3` 13.0.3.
- FFmpeg/FFprobe 9.0.2 از build محلی Gyan در `.tools/` برای آزمون استفاده شد؛ SHA-256 آرشیو `60f467265b1e312373dbcd92200c2618a74850f98d3d078e94296bb3fa2047ba`. مجوز گزارش‌شده GPLv3+ است؛ binary در installer نیست و notice/source obligations آن پیش از توزیع باید بررسی شود.
- FFmpeg داخل installer بسته نشده؛ کاربر باید مسیر FFprobe را انتخاب کند و FFmpeg هم‌پوشه باشد. GPU encode/runtime fallback هنوز milestone نشده است.

## آزمون‌ها و نتیجه‌ها

- `npm run typecheck` — Pass پس از پیاده‌سازی مدیریت سراسری event/topic.
- `npm test` با `CUTORA_FFMPEG_DIR` که از `.tools` همین checkout پیدا شد — Pass؛ ۵ فایل آزمون Pass، ۱۶ تست Pass، ۳ تست Skip. Skipها: fixture بالای ۴ GiB و دو gate نیازمند مسیرهای دیسک سخت‌افزاری؛ آزمون >۴ GiB قبلاً جداگانه با fixture مصنوعی Pass شده بود.
- آزمون catalog — rename، رد نام تکراری، merge با membership هم‌پوشان، split انتخابی، stale selection rejection، undo هر عملیات، حذف برچسب تازه پس از undo و migration دفترچهٔ قدیمی Pass.
- `npm run test:electron-worker` با `CUTORA_WORKER_PATH` روی `out/Cutora-win32-x64/resources/app.asar/.vite/build/catalog-worker.cjs` نسخهٔ 0.1.6 — Pass در Electron 45.1.0؛ migration/ثبت SQLite، جست‌وجو، منتخب، rename/merge/split/undo و snapshot بکاپ.
- آزمون index-only آرشیو — Pass؛ preview/hash فقط‌خواندنی، رد plan stale، ثبت video و companion با checksum، مخفی‌ماندن companion از grid، رد پوشهٔ relink نامنطبق، offline detection بعد از جابه‌جایی پوشه و online شدن پس از تطبیق کامل hash.
- `git diff --check` — Pass در به‌روزرسانی جاری.
- `npm run make` — Pass؛ Squirrel installer ویندوز x64 ساخته شد.
- `npm run make` — Pass؛ installer Squirrel ویندوز x64 نسخهٔ 0.1.6 ساخته شد.
- نصب ارتقایی per-user نسخهٔ 0.1.6 — فایل اجرایی launcher و `app-0.1.6` metadata نسخهٔ 0.1.6 دارند؛ پنجرهٔ نصب‌شده اجرا و بسته شد. Setup/Update در انتظار اولیه بیش از ۶۰ ثانیه فعال ماندند، اما بعداً هر دو process بدون ثبت خطای تازه پایان یافتند. exit code اولیه در دسترس نیست؛ نصب از نظر فایل و اجرا Pass، exit code Not captured.
- آزمون‌های پیشین M1/M2 حفظ‌اند: importer و media-tools با fixture synthetic، sparse file بالای ۴ GiB، backup مستقل روی دیسک فیزیکی جدا، cancellation/resume و restore catalog+media به مسیر تازه Pass. UI کامل بکاپ در 0.1.4 هنوز تأیید نشده.

## Artifact فعلی

- Installer: `out/make/squirrel.windows/x64/Cutora-0.1.6 Setup.exe`، اندازهٔ ۱۵۸٬۷۲۸٬۱۹۲ بایت، SHA-256 `2317E534D63400F14A6A528E396AF9C1262FA8DF0E51BC62729832BBA2C89CD2`.
- بستهٔ فشرده: `out/make/squirrel.windows/x64/Cutora-0.1.6-full.nupkg`، اندازهٔ ۱۵۷٬۹۶۶٬۷۱۸ بایت.
- خروجی‌ها و `.tools` در Git نگه‌داری نمی‌شوند. آزمون‌های فعلی فقط از fixtureهای مصنوعی استفاده کردند؛ ویدئوی شخصی یا اطلاعات شخصی سیستم وارد repo نشده است.

## محدودیت‌ها و ادامه

این یک build میان‌مرحله‌ای است، نه Core Release. M0 تا M3 اجرا شده‌اند، اما فقط بخشی از acceptanceهای M3 Pass هستند؛ M4 تا M7 هنوز کارهای اصلی باز دارند. UI نصب‌شده اجرا شد، ولی آزمون دستی انتخاب کتابخانه و پنل مدیریت برچسب انجام نشده. USB/MTP، Windows دوم، قطع برق/kill، کمبود فضای واقعی و تغییر واقعی letter روی HDD Not Run هستند. relink و دسته‌بندی با fixture synthetic آزموده شدند؛ رسانهٔ شخصی استفاده نشده است.

اقدام بعدی این snapshot تاریخی در بخش «وضعیت تازه و بازبینی کیفیت» جایگزین شده است.

## نشان‌های تحویل

- **Core Release:** Not Ready.
- **Resolve Assistant:** Unavailable (Resolve روی این کیس تشخیص داده نشد).
