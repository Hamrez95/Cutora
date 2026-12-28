# تسک‌های تکمیل نسخهٔ شخصی Cutora

مرجع پذیرش: PLAN و MEDIA_WORKFLOWS. «پیاده‌شده» بدون آزمون UI به معنی تحویل نهایی نیست.

| تسک | خروجی و پذیرش | وضعیت |
|---|---|---|
| T01 | پخش واقعی ویدئو/صدا، seek و volume با دسترسی محدود به رسانهٔ catalog؛ خطای codec/offline روشن؛ آزمون range و UI | MP4 در Electron و UI بسته Pass؛ audio/codecهای دیگر و offline UI باز |
| T02 | پنل کنار کتابخانه با جزئیات، انتخاب‌ها و handoff؛ چیدمان RTL/LTR مطابق موکاپ | پنل کنار کارت و پخش پیاده/دیده شد؛ selection tray و بازبینی کامل LTR باز |
| T03 | ورود و بکاپ با یک اقدام اصلی، مراحل واقعی copy/verify/backup و summary روشن | جزئی؛ تست UI باز |
| T04 | ترجمهٔ همهٔ پنجره‌ها، progress و پیام‌های کاربر؛ فونت و جهت و ماندگاری | جزئی |
| T05 | proxy قابل لغو و cache محدود و امن؛ CPU fallback و آزمون codec | تبدیل CPU، کنترل لغو، سقف cache و بررسی/reuse خروجی پیاده؛ fixture و UI ساخت proxy Pass؛ لغو وسط تبدیل، offline-cache و cleanup/recovery باز |
| T06 | انتقال کامل Library با snapshot، copy/verify/switch و حفظ root قبلی؛ relink و recovery | باز |
| T07 | probe واقعی Resolve با تفکیک نصب/manual/automation؛ adapter مجاز یا fallback قابل استفاده | بررسی محلی انجام شده؛ اتصال unavailable |
| T08 | پروژهٔ پنج‌کلیپی واقعی Resolve و خروجی افقی/عمودی/مربع؛ probe نهایی و final manifest | باز |
| T09 | بررسی UI فارسی/انگلیسی، DPI، keyboard، reduced motion و تمام گردش‌کار با synthetic | باز |
| T10 | installer جدید، ASAR smoke، ارتقای نصب و shortcut، راهنمای دقیق | 0.1.14 با exit=0 نصب و metadata/ASAR تأیید شد؛ regression نهایی باز |
| T11 | gateهای crash، دیسک فیزیکی، تغییر حرف درایو، دادهٔ مجاز واقعی و Windows دوم | جزئی/Not Run؛ وابسته به دسترسی سخت‌افزار |

ترتیب اجرا: T01 → T02 → T03/T04 → T05/T06 → T07/T08 → T09/T10. gateهای T11 مستقل ثبت می‌شوند. خرید مجوز، upload خصوصی و انتشار اجتماعی جزو این تسک‌ها نیست.
