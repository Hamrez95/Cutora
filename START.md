# از اینجا شروع کن | Cutora

منبع واحد مستندات توسعه از این نسخه **[OpenSpec](openspec/README.md)** است. شروع عادی توسط کاربر مجوز توسعه، تست، commit/push و merge آزموده‌شده است؛ مجوز حذف اصل، خرید، انتشار، ورود زنده یا ارسال خصوصی نیست.

۱. [AGENTS.md](AGENTS.md)، [تصمیمات و معماری](openspec/context.md) و [وضعیت دقیق](openspec/status.md) را بخوان.
۲. مسیر checkout، origin/main، شاخه و تغییرات محلی را بررسی کن. Windows واقعی را از Linux و build/worker از GUI متمایز کن.
۳. `openspec list` و `openspec validate --all --strict`؛ پوشهٔ change مرتبط و delta و taskها را مطالعه کن. از skillهای رسمی OpenSpec استفاده کن.
۴. هر گروه حداکثر سه تسک: سبک‌ترین مدل مناسب و دلیل ارتقا را فارسی بگو؛ مدل خودسرانه عوض نشود. با تست‌های متمرکز و fixture مصنوعی جلو برو، تغییرات نامرتبط را حفظ کن.
۵. پیشرفت را با commit/PR، دستور، OS/نسخه، PASS/FAIL/NOT RUN و شواهد در [status](openspec/status.md) ثبت کن. تست بومی Windows برای UI و installer لازم است. پس از پذیرش کامل تغییر، deltas را با CLI archive کن؛ موارد نیمه‌کاره باز بمانند.
۶. اگر مانع واقعی رخ داد، حداقل اقدام لازم را بنویس و کارهای مستقل را ادامه بده. هیچ رسانهٔ شخصی را دستکاری یا آپلود نکن، نصب فعال را جایگزین نکن و force push نزن.
۷. ابتدا تغییر [windows-release-acceptance](openspec/changes/windows-release-acceptance/tasks.md) و [creative-asset-library](openspec/changes/creative-asset-library/tasks.md) را روی Windows بررسی کن؛ دستورهای دقیق در status.

تاریخچهٔ تصمیم‌ها، تمام گزارش‌های قبلی، طرح‌های اولیه، Notion و معیارهای مسئله‌ها در [evidence](openspec/evidence/README.md) حفظ شده‌اند، نه به عنوان دستور فعلی.
