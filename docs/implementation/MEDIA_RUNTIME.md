# Runtime رسانه در نسخهٔ شخصی Windows

از 0.2.3، FFmpeg و FFprobe همراه installer و در resources/ffmpeg نصب می‌شوند. مسیر قدیمیِ انتخاب‌شده اگر دیگر موجود نباشد، جست‌وجوی runtime نصب‌شده را متوقف نمی‌کند. به PATH، درایو توسعه یا Node نصب‌شدهٔ سیستم کاربر وابسته نیست.

بیلد pin‌شدهٔ محلی: Gyan essentials 9.0.2، مجوز GPLv3+؛ README و LICENSE همان بسته همراه binaryها کپی می‌شوند. سورس معرفی‌شده در README سازنده: https://github.com/FFmpeg/FFmpeg/commit/946fcce07b . هش آرشیو دریافت‌شده در spike: `60f467265b1e312373dbcd92200c2618a74850f98d3d078e94296bb3fa2047ba`.

پیش از make/package، متغیر CUTORA_FFMPEG_DIR را به پوشهٔ bin این build بدهید. scripts/prepare-media-runtime.mjs فایل‌ها و مجوز را به .tools/runtime/ffmpeg می‌برد و SHA256 هر دو exe را بررسی می‌کند؛ اجراهای بعدی همان cache بررسی‌شده را استفاده می‌کنند. بسته‌سازی بدون runtime یا با hash متفاوت متوقف می‌شود. binary و خروجی نصب در Git نیستند. این artifact برای نصب شخصی محلی است؛ توزیع عمومی همچنان نیازمند انجام تعهدات ارائهٔ سورس تمام اجزای build GPL منتخب است.

از 0.2.4، در اجرای نسخهٔ نصب‌شده، خود Cutora آیکن اصلی resources/cutora.ico را به assets/cutora.ico در userData پایدار کپی می‌کند و میان‌بر Desktop را به launcher پایدار و این آیکن وصل می‌کند. app.ico پیش‌فرض Electron و فایل دستی کنار نصب استفاده نمی‌شوند؛ محیط development نیز میان‌بر کاربر را تغییر نمی‌دهد.
