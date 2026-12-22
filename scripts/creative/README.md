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

## موشن ۰۱ در Reel Factory

این پک جدا از بستهٔ سه‌بعدی است. پوشهٔ ۲۷ حرکت بازشدهٔ اصلی را به ابزار نصب بدهید. متغیر CUTORA_ASSETS را در همان محیطی که Cutora اجرا می‌شود روی پوشهٔ مقصد تنظیم کنید. پیش‌فرض پوشهٔ assets داخل ریشهٔ Reel Factory است. برای ترکیب روی دو یا چند ویدئو، در فرم روایت مشترک، «المان متحرک» را باز کنید. پس از ساخت پیش‌نمایش، نسخهٔ مورد نظر را تأیید کنید. فقط یک لایه پشتیبانی می‌شود. زمان بر حسب ثانیه و اندازه نسبتی از ضلع کوچک است. صفر در محور افقی چپ و در محور عمودی بالا است.

    python scripts/motion-pack/catalog.py PATH_TO_MOTION_01 PATH_TO_ASSETS

## منشأ و حقوق

هندسه، مواد، مسیر دوربین، حرکت و صداهای ساخته‌شده با فرمول برای کاتورا تولید شده‌اند. استفاده و تغییر در تولیدات ویدئویی مالک پروژه مجاز است. اجازهٔ بازتوزیع عمومی فایل خام در این بسته صادر نشده است. صدای مصنوعی نمونه برای بازبینی داخلی است. کارت محلی Piper برای دیتاست amir مجوز CC0 و نشانی https://datacula.com/tts-databases را ذکر می‌کند. وزن‌های صدا، فونت Tahoma، موتور رندر و نرم‌افزارهای بیرونی داخل بسته نیستند. پیش از استفادهٔ تبلیغاتی، حقوق صدای نهایی و طرح برند را جداگانه تأیید کنید. موسیقی دو نمونهٔ بدون گفتار، ساختهٔ محلی با سرعت ۹۶ ضرب در دقیقه است.
