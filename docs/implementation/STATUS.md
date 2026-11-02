# وضعیت اجرای Cutora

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
