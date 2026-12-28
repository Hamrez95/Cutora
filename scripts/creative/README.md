# Cutora Creative 01

گالری را با index.html باز کنید. «مثال API» از قوانین محلی استفاده می‌کند. GLBها هندسه و مواد قابل ویرایش دارند. حرکت‌ها روی گره‌های تو در تو اجرا می‌شوند. در این نسخه اسکلت وزنی و کنترل‌های IK موجود نیست. برای مشاهدهٔ صدا و زیرنویس از MP4 استفاده کنید. نسخه‌های سه‌بعدی هنوز در Blender و Resolve پذیرش نشده‌اند.

## نصب محلی

ZIP را در مسیر جدید باز کنید. از داخل پوشهٔ استخراج‌شده، برای نصب در یک پوشهٔ موجود و تازه از فرمان زیر استفاده کنید. مسیر مقصد دلخواه است. برای برداشتن نسخهٔ نصب‌شده همین دستور را از منبع اولیه با گزینهٔ --remove اجرا کنید. فایل تغییرکرده مانع حذف است. فایل اضافه در پوشه باقی می‌ماند. فایل checksums.json برای بررسی سلامت نسخه است و امضای دیجیتال نیست.

    python install.py PATH_TO_PARENT

## بازسازی

از ریشهٔ مخزن، Node 24، Python 3.12 دارای NumPy، FFmpeg دارای libass و Piper محلی لازم است. متغیر PIPER را روی فایل اجرایی و VOICE را روی مدل fa_IR-amir-medium با فایل تنظیمات مجاور قرار دهید. از پوشهٔ خروجی تازه استفاده کنید. برای تغییر رنگ و نور scene.mjs و mesh.mjs و برای تنظیم دیالوگ speech.py و mix.py را ویرایش کنید. هنگام بازسازی تنها تصویر، WAV و voice.json قبلی قابل استفاده‌اند. در اجرای گزینشی gallery نام دارایی‌های تغییرکرده را پس از gallery اضافه کنید. برای جلوگیری از جایگزینی ویدئو، مقصد تازه به رندر بدهید.

    $dest = New-Item -ItemType Directory ./creative-output-01
    python scripts/creative/speech.py $dest
    python scripts/creative/mix.py $dest
    python scripts/creative/spots.py $dest
    foreach ($action in 'gallery','motions','preview','final','yalda','renovation') {
      node scripts/creative/render.mjs $dest $action
    }
    python scripts/creative/glb.py $dest
    node scripts/creative/gallery.mjs $dest
    python scripts/creative/check.py $dest
    python scripts/creative/package.py $dest

برای ایجاد فایل Blender جداگانه، در محیط دارای Blender از ریشهٔ مخزن اجرا کنید. اسکریپت فقط در حالت پس‌زمینه اجرا می‌شود. نتیجهٔ واردکردن دوربین‌ها، صدا و نور نیاز به بررسی دارد.

    blender --background --factory-startup --python scripts/creative/blender_import.py -- $dest

## کاتورا

نسخهٔ #53 به بعد در بخش Reel Factory گزینهٔ «کتابخانهٔ سه‌بعدی» دارد. برای دیدن دارایی‌ها، پوشهٔ والد Cutora-CAL-01 را همان CUTORA_ASSETS قرار دهید. جست‌وجو، تماشای پیش‌نمایش، پیشنهاد بر اساس چند موضوع شناخته‌شده و نمایش محل فایل GLB فعال‌اند. ترکیب مستقیم مدل سه‌بعدی با تایم‌لاین ویدئو هنوز اضافه نشده است.

## موشن ۰۱ در Reel Factory

این پک جدا از بستهٔ سه‌بعدی است. پوشهٔ ۲۷ حرکت بازشدهٔ اصلی را به ابزار نصب بدهید. متغیر CUTORA_ASSETS را در همان محیطی که Cutora اجرا می‌شود روی پوشهٔ مقصد تنظیم کنید. پیش‌فرض پوشهٔ assets داخل ریشهٔ Reel Factory است. برای ترکیب روی دو یا چند ویدئو، در فرم روایت مشترک، «المان متحرک» را باز کنید. پس از ساخت پیش‌نمایش، نسخهٔ مورد نظر را تأیید کنید. فقط یک لایه پشتیبانی می‌شود. زمان بر حسب ثانیه و اندازه نسبتی از ضلع کوچک است. صفر در محور افقی چپ و در محور عمودی بالا است.

    python scripts/motion-pack/catalog.py PATH_TO_MOTION_01 PATH_TO_ASSETS

## منشأ و حقوق

هندسه، مواد، مسیر دوربین، حرکت و صداهای ساخته‌شده با فرمول برای کاتورا تولید شده‌اند. استفاده و تغییر در تولیدات ویدئویی مالک پروژه مجاز است. اجازهٔ بازتوزیع عمومی فایل خام در این بسته صادر نشده است. صدای مصنوعی نمونه برای بازبینی داخلی است. کارت محلی Piper برای دیتاست amir مجوز CC0 و نشانی https://datacula.com/tts-databases را ذکر می‌کند. وزن‌های صدا، فونت Tahoma، موتور رندر و نرم‌افزارهای بیرونی داخل بسته نیستند. پیش از استفادهٔ تبلیغاتی، حقوق صدای نهایی و طرح برند را جداگانه تأیید کنید. موسیقی دو نمونهٔ بدون گفتار، ساختهٔ محلی با سرعت ۹۶ ضرب در دقیقه است.
## بستهٔ ترکیبی ۰۳

فایل ZIP را در پوشهٔ تازه باز کنید. از داخل آن با Python 3.12 دستور زیر را اجرا کنید. مسیر والد باید موجود باشد. برای تنظیم CUTORA_ASSETS از مسیری که چاپ می‌شود استفاده کنید. برای بازبینی گالری بدون نصب، فایل Cutora-CAL-01/index.html را باز کنید. حذف اختیاری فقط از منبع اولیه با افزودن --remove انجام می‌شود و در صورت تغییر فایل‌های ثبت‌شده متوقف خواهد شد.

    python install_bundle.py PATH_TO_PARENT

بخش «المان متحرک» در روایت مشترک تا سه لایه دارد. ترتیب از پشت به جلو است. ۳۳ حرکت رندرشده از شخصیت‌های سه‌بعدی به علاوهٔ ۲۷ حرکت پک اول قابل استفاده‌اند. ویرایش رنگ به چرخش رنگ کل لایه محدود است. کلیپ‌های شخصیت به صورت MOV آلفادار آماده شده‌اند. تغییر زاویهٔ دوربین نیاز به رندر مجدد دارد. مدت پایه دو ثانیه است. حرکت‌های تکرارشونده و ژست‌های ثابت در این مجموعه وجود دارند. استفاده در ویدئوهای کاتورا مجاز است. بسته برای استفادهٔ محلی است و مجوز بازتوزیع عمومی ندارد.

برای بازسازی از مخزن، ابتدا motion01 را با catalog.py و بستهٔ سه‌بعدی را با install.py در یک والد تازه نصب کنید. دستورهای زیر را با همان والد اجرا کنید. هش‌ها به نسخهٔ فایل‌ها وابسته‌اند. اگر بازسازی با نسخهٔ دیگری از ابزارها انجام شده باشد، بسته‌ساز فایل متفاوت را رد می‌کند و لازم است پس از بازبینی نسخهٔ جدید فهرست منتشر شود.

    node scripts/creative/alpha.mjs PATH_TO_ASSETS/motion3d
    python scripts/creative/check_alpha.py PATH_TO_ASSETS
سپس فایل‌های تأییدشدهٔ Wave را طبق راهنمای پایین به پوشهٔ motion3d اضافه کنید و بسته را بسازید.

    python scripts/creative/bundle.py PATH_TO_ASSETS OUTPUT.zip

## قالب‌های داده و آموزش

فرمان‌های زیر از ریشهٔ مخزن اجرا می‌شوند. هر خروجی در پوشهٔ تازه شامل preview.mp4، final.mp4، فایل ASS، رویدادهای زمان‌بندی و ورودی ویرایش‌پذیر است. برای تغییر رنگ، نوشته یا مدت، JSON را کپی و ویرایش کنید. دادهٔ آزمایشی را با sample=true مشخص کنید. این ابزارهای مستقل هنوز از فرم داخل برنامه اجرا نمی‌شوند. privateRows فقط متن ردیف‌های تولیدشده را می‌پوشاند. فیلم صفحه را بررسی یا ناشناس نمی‌کند.

    python scripts/creative/ui_templates.py scripts/creative/R03.json ../portrait-mobile
    python scripts/creative/ui_templates.py scripts/creative/R05.json ../portrait-desktop
    python scripts/creative/ui_templates.py scripts/creative/charts.json ../portrait-data

برای ساخت نمونهٔ سه‌قاب از فایل‌های گفتار تولید شده در پوشهٔ نسخهٔ سه‌بعدی، فرمان‌های زیر را با مسیر پوشهٔ گفتار اجرا کنید. در اپ، دو یا سه نما در «روایت مشترک» انتخاب کنید. از «چیدمان و صدای اصلی» فایل صدادار را مشخص کنید. ترتیب نماها برابر ترتیب ردیف‌هاست. کانون عمودی و شروع را برای هر ردیف جدا تعیین کنید. مدت خروجی از کوتاه‌ترین برش به دست می‌آید.

    node scripts/creative/rows.mjs ../portrait-rows PATH_TO_CREATIVE_OUTPUT
    python scripts/creative/rows.py ../portrait-rows

## صدای محلی

فرمان اول ۱۴ افکت مصنوعی و دو قطعهٔ بی‌کلام را در پوشهٔ تازه می‌سازد. عنوان، سبک، حس، سرعت، منشأ و هش در sounds.json ثبت می‌شوند. در index.html می‌توانید جداگانه بشنوید. فرمان دوم برای MP4 دارای گفتار است. موسیقی با سطح گفتار کم می‌شود. ویدئو مجدداً فشرده نمی‌شود. نتیجه در فایل تازه ذخیره می‌شود. هنوز داخل انتخابگر دسکتاپ نیست.

    python scripts/creative/sounds.py ../sounds
    python scripts/creative/sounds.py ../mix.mp4 --mix INPUT.mp4 ../sounds/morning.wav
    python scripts/creative/test_sound_mix.py

## پایلوت ریگ وزنی در Blender (دو شخصیت انسانی)

این مسیر مستقل، مدل‌های برنامه‌نویس و مجری زن موجود را از همان هندسه و رنگ‌های `scene.mjs` بازسازی می‌کند. آستین هر دست یک مش پیوسته با وزن‌های نرمال‌شده و مشترک در آرنج است، نه دو قطعهٔ سفت. کنترل‌های `hand_ik.L` و `hand_ik.R` در Pose Mode قابل جابه‌جایی‌اند؛ زنجیرهٔ دو استخوانی بدون کشش به هدف دست می‌رسد. اکشن نمونه حرکت دست چپ و بازگشت در ۵۰ فریم با ۲۵fps دارد. بقیهٔ قسمت‌ها هنوز وزن سفت روی یک استخوان دارند؛ این نسخه ریگ انگشت، پا، صورت یا ربات، کنترل pole، کتابخانهٔ ۴۰ حرکت یا اتصال جدید به انتخابگر نیست.

Blender 4.3.2 و Node 24 در لینوکس آزموده شدند. مقصد باید تازه باشد. هیچ فایل نمونهٔ قبلی یا صوت لازم نیست. در Windows در PowerShell، مسیر Blender را در PATH قرار دهید، یا نام executable را با مسیر نصب جایگزین کنید. آزمون بعدی هر دو BLEND را باز می‌کند و GLB را دوباره داخل Blender وارد می‌کند تا وزن‌ها و حرکت واقعی تأیید شوند. PNGها دو فریم رندر Blender هستند؛ فایل‌های ویرایش‌پذیر و پیش‌نمایش‌ها در مقصد محلی باقی می‌مانند، نه Git.

    blender --background --factory-startup --threads 4 --python-exit-code 1 --python scripts/creative/blender_rig.py -- PATH_TO_NEW_OUTPUT
    blender --background --factory-startup --python-exit-code 1 --python scripts/creative/check_rig.py -- PATH_TO_NEW_OUTPUT

برای بازبینی در Blender، فایل programmer.blend یا presenter.blend را باز کنید، Cutora_Rig را انتخاب کنید و در Pose Mode کنترل دست را جابه‌جا کنید. GLB حرکت پخته‌شده و skin را دارد؛ کنترل IK قابل ویرایش Blender در GLB تضمین نشده است. برای ریگ‌کردن ربات و استفاده از حرکت‌های جدید در Cutora/Resolve، تست جدا لازم است. بستهٔ قبلی دست‌نخورده است.

## ریگ مکانیکی ربات (پایلوت)

ربات همان مدل قبلی با پنج استخوان (root، body، head و دو fin) است. قطعات مکانیکی هر کدام وزن کامل یک استخوان دارند تا شکل صلب بدنه حفظ شود. دو Action مستقل `Cutora Robot Nod` و `Cutora Robot Wave` در robot.blend ذخیره شده‌اند و با Action Editor قابل انتخاب‌اند. GLB جدا برای هر حرکت با پخت صحنه صادر می‌شود؛ آزمون ورود مجدد باید حرکت مخصوص همان فایل و حفظ فاصلهٔ رأس‌های بدنه را تأیید کند. در این نسخه هنوز حرکت صورت، مسیر لب‌خوانی، IK ربات، کنترل‌های کتابخانه داخل Cutora اضافه نشده‌اند.

    blender --background --factory-startup --threads 4 --python-exit-code 1 --python scripts/creative/blender_robot.py -- PATH_TO_NEW_ROBOT_OUTPUT
    blender --background --factory-startup --python-exit-code 1 --python scripts/creative/check_robot.py -- PATH_TO_NEW_ROBOT_OUTPUT

مقصد تازه شامل BLEND، دو GLB، دو PNG و robot-proof.json است. هیچ فایل قبلی جایگزین نمی‌شود.

### Robot Wave · Cutora-Assets-04

پس از بررسی BLEND و GLB با دستورهای بالا، برای ساخت خروجی در دو پوشهٔ تازه از Blender 4.3.2 و FFmpeg استفاده کنید.

    blender -b --factory-startup -t 12 --python-exit-code 1 -P scripts/creative/render_wave.py -- PATH_TO_NEW_ROBOT_OUTPUT FRAMES
    python scripts/creative/encode_wave.py FRAMES CANDIDATE

فایل review.png را روی هر دو پس‌زمینه ببینید. خروجی ۵۰ فریم شفاف ۵۱۲ پیکسل در ۲۵fps است. برای نصب محلی، فقط robot-rig-wave.mov و robot-rig-wave.webp را با هش مطابق کاتالوگ به motion3d اضافه کنید. رندر مجدد ممکن است در نسخهٔ دیگر Cycles یا روی پردازندهٔ دیگر هش متفاوتی داشته باشد. در آن صورت manifest پیشنهادی را پیش از پذیرش بازبینی کنید. هیچ شناسه یا هش قبلی را تغییر ندهید. فایل‌های تولیدی متعلق به Cutora هستند و برای بازتوزیع عمومی مجوز ندارند. نصب بستهٔ جدید کنار نسخهٔ ۰۳ انجام می‌شود.
