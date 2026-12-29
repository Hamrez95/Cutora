# از اینجا شروع کن | Cutora

منبع واحد مستندات توسعه از این نسخه **[OpenSpec](openspec/README.md)** است. شروع عادی توسط کاربر مجوز توسعه، تست، commit/push و merge آزموده‌شده است؛ مجوز حذف اصل، خرید، انتشار، ورود زنده یا ارسال خصوصی نیست.

۱. [AGENTS.md](AGENTS.md)، [تصمیمات و معماری](openspec/context.md) و [وضعیت دقیق](openspec/status.md) را بخوان.
۲. مسیر checkout، origin/main، شاخه و تغییرات محلی را بررسی کن. Windows واقعی را از Linux و build/worker از GUI متمایز کن.
۳. `openspec list` و `openspec validate --all --strict`؛ پوشهٔ change مرتبط و delta و taskها را مطالعه کن. از skillهای رسمی OpenSpec استفاده کن.
۴. هر گروه حداکثر سه تسک: سبک‌ترین مدل مناسب و دلیل ارتقا را فارسی بگو؛ مدل خودسرانه عوض نشود. با تست‌های متمرکز و fixture مصنوعی جلو برو، تغییرات نامرتبط را حفظ کن.
۵. پیشرفت را با commit/PR، دستور، OS/نسخه، PASS/FAIL/NOT RUN و شواهد در [status](openspec/status.md) ثبت کن. تست بومی Windows برای UI و installer لازم است. پس از پذیرش کامل تغییر، deltas را با CLI archive کن؛ موارد نیمه‌کاره باز بمانند.
۶. اگر مانع واقعی رخ داد، حداقل اقدام لازم را بنویس و کارهای مستقل را ادامه بده. هیچ رسانهٔ شخصی را دستکاری یا آپلود نکن، نصب فعال را جایگزین نکن و force push نزن.
۷. **اولویت D13:** ابتدا [دستیار تدوین و تولید محتوا داخل اپ](openspec/changes/embedded-codex-director/tasks.md) (CD01–CD14 و [Issue #79](https://github.com/Hamrez95/Cutora/issues/79)) را اجرا کن؛ رفع اجرای بومی [Windows](openspec/changes/windows-release-acceptance/tasks.md) (#12) هم‌زمان شرط پذیرش است. بخش‌های موردنیاز RF/CAL را فقط به اندازهٔ مسیر کامل اول جلو ببر. پس از پذیرش CD14، تکمیل تدریجی موتور داخلی در مسیر توسعهٔ ثانویه LE01–LE06 برای کاهش درخواست و وابستگی به Codex انجام می‌شود. هیچ پردازش خودکار زمان‌بندی‌شده یا مصرف مدل خارج از مجوز کاربر ایجاد نکن.

تاریخچهٔ تصمیم‌ها، تمام گزارش‌های قبلی، طرح‌های اولیه، Notion و معیارهای مسئله‌ها در [evidence](openspec/evidence/README.md) حفظ شده‌اند، نه به عنوان دستور فعلی.
