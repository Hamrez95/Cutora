# رادار ابزارهای تولید و مدیریت محتوا برای کاتورا

تاریخ بررسی: ۱۳ نوامبر ۲۰۲۶، ۲۲ آبان ۱۴۰۵. این سند پژوهش و پیشنهاد است؛ نصب، اتصال، تست عملی یا تصمیم تأییدشدهٔ توسعه محسوب نمی‌شود. تدوین قبلی بنا به درخواست کاربر متوقف مانده است.

## روش و حدود اعتبار

فهرست زندهٔ Plugin Management با چند جست‌وجوی مستقل، اسناد رسمی سازندگان، changelogها و مخزن اصلی پروژه‌ها بررسی شد. صفحات واسطه و Reddit فقط برای پیدا کردن منبع اصلی استفاده شدند. پوشش کامل تمام مهارت‌های اینترنت یا رتبه‌بندی رسمی ترند روز قابل ادعا نیست. تعداد ستاره فقط نشانهٔ استقبال تجمعی است؛ کیفیت، رشد هفتگی یا پایداری روی این PC را ثابت نمی‌کند.

از OpenAI Docs و Plugin Management برای بررسی قابلیت‌های ChatGPT/Codex و موجودبودن پلاگین‌ها استفاده شد. skill دستور کار است؛ MCP ابزار و اتصال را فراهم می‌کند؛ SDK/API مسیر ادغام در خود کاتورا است. نصب پلاگین در ChatGPT به‌تنهایی قابلیت جدیدی به executable کاتورا اضافه نمی‌کند. [تعریف رسمی skill](https://developers.openai.com/plugins/concepts/skills)، [پلاگین‌ها](https://learn.chatgpt.com/docs/plugins).

## تغییرهای تازه با تاریخ قابل استناد

| تاریخ | اتفاق | اثر برای کاتورا |
|---|---|---|
| ۸ نوامبر ۲۰۲۶ | PySceneDetect 0.7.3 | نامزد تازه برای تشخیص مرز نما؛ تشخیص معنای فعالیت نیست |
| ۶ نوامبر ۲۰۲۶ | Descript: مهارت‌های Underlord، layout برند؛ جست‌وجوی تصویری Enterprise در MCP/API | نمونهٔ مناسب برای workflow و style pack؛ هزینه و محدودیت پلن مهم‌اند |
| ۲ نوامبر ۲۰۲۶ | Runway Dev plugins برای Codex/Claude Code/Cursor | راه رسمی کمک به توسعهٔ قابلیت API؛ با پلاگین معمولی Runway فرق دارد |
| ۲۳–۲۸ اکتبر ۲۰۲۶ | انتشار و آموزش Tellers skills برای تدوین و پیش‌نمایش محلی | گزینهٔ آزمایش مستقل OTIO؛ جایگزین خودکار پروژهٔ لایه‌باز Resolve نیست |
| سپتامبر/اکتبر ۲۰۲۶ | Qwen MM Plugins و تازه‌سازی کتابخانهٔ video-shotcraft | حافظهٔ ویدئو و دستورهای موشن قابل بررسی‌اند؛ جدیدبودن با مناسب‌بودن برای Windows فرق دارد |

منابع: [PySceneDetect](https://www.scenedetect.com/)، [Descript changelog](https://feedback.descript.com/changelog/release-roundupnovember-6-2026)، [Runway announcement](https://runway.com/news/developers%2Frunway-dev-plugins-for-coding-agents)، [Tellers changelog](https://tellers.ai/changelog)، [Qwen repository](https://github.com/QwenLM/Qwen-MM-Plugins)، [Shotcraft](https://github.com/Vincentwei1021/video-shotcraft).

## دسته‌بندی و ارزیابی نامزدها

رتبه‌ها نظر مهندسی برای نیاز کاتورا هستند، نه امتیاز benchmark. P0 یعنی نخستین آزمایش پیشنهادی، P1 یعنی بعد از اثبات هسته، P2 یعنی اختیاری، و «نگه‌دار» یعنی وارد محصول نشود تا ابهام مشخص رفع شود.

| نام | نوع | کاربرد مشخص | محل پردازش / هزینه | تصمیم پیشنهادی و محدودیت |
|---|---|---|---|---|
| DaVinci native AI/MCP | اتصال رسمی تدوینگر | خواندن پروژه، سازمان‌دهی رسانه، درخواست تدوین و رندر | کنترل محلی؛ edition/مجوز و هزینهٔ دستیار جدا | P0؛ ابتدا capability probe و آزمون روی fixture. اتصال رسمی به‌معنی تضمین تدوین خلاق یا رفع کرش نیست |
| samuelgursky/davinci-resolve-mcp | MCP جامعه‌محور، MIT | پوشش API و workflowهای بیشتر | محلی؛ نیازمندی‌های Resolve و Python | P1، فقط fallback برای خلأ ابزار رسمی؛ اجرای arbitrary script و سطح دسترسی باید محدود شوند |
| Qwen MM Plugins | مجموعه skill + MCP | core، video-memory، omni-memory، video-edit و ابزارهای تحلیل | core محلی؛ ساخت memory و سرویس‌های API طبق تنظیمات به DashScope وابسته‌اند | P1 پژوهشی؛ مستندات فعلی Windows را فقط در Ubuntu WSL2 پشتیبانی می‌کنند؛ بستهٔ کاملاً آفلاین فرض نشود |
| TwelveLabs / Jockey | MCP + Agents/Models API | جست‌وجوی لحظه و رویداد میان ویدئوها، پاسخ با بازهٔ زمانی | ابری، upload و حساب/مصرف سرویس | P1 اختیاری؛ مناسب کتابخانهٔ بزرگ در صورت اجازهٔ ارسال فایل؛ برای حالت پیش‌فرض محلی انتخاب نشود |
| PySceneDetect | کتابخانه/CLI | مرز برش و fade، فهرست نماها | محلی، متن‌باز | P0؛ برای فیلم GoPro تک‌برداشت، فهم «نصب کاشی» را به‌تنهایی نمی‌دهد |
| WhisperX | کتابخانه ASR/alignment، BSD-2-Clause | متن گفتار، زمان کلمه، گوینده | قابل اجرای محلی؛ مدل/وابستگی جدا | P1؛ کیفیت فارسی، Windows و مدل alignment باید واقعی آزموده شوند؛ سکوت/صدای ابزار نباید متن ساختگی بسازد |
| Remotion Agent Skills | skill رسمی + موتور React | typography، captions، ساخت/پیش‌نمایش/رندر موشن | محلی؛ مجوز موتور مشروط به شرایط استفاده | P0 برای آزمایش موشن و overlay؛ به‌دلیل React/TS مناسب stack فعلی. renderer جای native Text+ نیست |
| HyperFrames | skill/plugin + موتور HTML/CSS/JS، Apache-2.0 | تیتر، overlay، کاور متحرک، گرافیک توضیحی | رندر محلی؛ connector چتِ beta مسیر ابری جدا دارد | P0 در مقایسه با Remotion؛ یکی به‌عنوان موتور انتخاب شود، نه دو dependency موازی. RTL/alpha/خروجی Resolve هنوز تست نشده |
| video-shotcraft | skill جامعه‌محور، Apache-2.0 | شات‌بوک، recipe موشن، ضرب‌آهنگ و QA برای معرفی محصول | رندر مبتنی بر Remotion؛ مجوز صوت/asset جدا | P1 برای موشن و الهام روش؛ مونتاژ خودکار GoPro تخصص اصلی آن نیست؛ انتقال تکنیک، نه برند/موسیقی نمونه |
| video-talkcraft | skill و toolkit روایت/موشن | هماهنگی تصویر با voiceover و توضیح تصویری | محلی با سرویس‌های اختیاری؛ PolyForm Noncommercial | نگه‌دار برای ادغام محصول؛ Chinese-first و محدودیت تجاری دارد. فارسی و مجوز باید جدا حل شوند |
| Tellers local skills | skill + player و OTIO | مرور برش اولیه و MP4 محلی | مسیر محلی طبق سازنده رایگان/بدون حساب؛ فهم/تولید AI و cloud جدا | P2 آزمایش مستقل؛ fidelity افکت/فونت/صدا در OTIO→Resolve اثبات نشده؛ editor رقیب داخل کاتورا ساخته نشود |
| Runway Dev | پلاگین توسعه + MCP/SDK/API | افزودن generation، upscale و workflow به نرم‌افزار | ابری، اعتبار/مصرف API | P1 فقط ماژول اختیاری؛ نصب پلاگین عادی Runway با نصب Dev یکسان نیست |
| Higgsfield | پلاگین تولید رسانه | کاور، visual، تبلیغ و motion reference | ابری، اعتبار | P2؛ در محیط فعلی installed است؛ API عمومی مناسب کاتورا در این پژوهش اثبات نشد. از وجود connector نتیجهٔ SDK قابل جاسازی نگیریم |
| Descript MCP/API | پلاگین و سرویس تدوین | تدوین بر اساس گفتار، بازاستفادهٔ کلیپ، export متن و Resolve XML | ابری، حساب/پلن و اعتبار | P1 برای فیلم‌های گفتاری؛ جست‌وجوی تصویری تازه Enterprise است. XML همهٔ جلوه‌های Underlord را native منتقل نمی‌کند مگر تست شود |
| vidIQ MCP | پلاگین تحقیق محتوا | ایده، keyword، تحلیل نمونهٔ عمومی، عنوان و thumbnail | ابری؛ پلن Free هم allowance اعتباری دارد | P1 برای مرحلهٔ ایده و بستهٔ انتشار؛ ابزار مدیریت فایل محلی نیست و upload ویدئوی تازه به YouTube انجام نمی‌دهد |
| Adobe | پلاگین کاتالوگ | طراحی social asset، ویرایش تصویر و بازقاب‌بندی ویدئو | سرویس/حساب Adobe | P2؛ مفید برای کاور، اما وجود connector مجوز ادغام Creative Cloud در کاتورا نیست |
| HeyGen / fal | پلاگین‌های تولید | آواتار، دوبله/voiceover یا دسترسی به مدل‌های تولیدی | ابری و اعتبار؛ وابسته به ابزار و مدل | P2؛ برای ولاگ واقعی و دسته‌بندی خام اولویت پایین‌تر از تحلیل و تدوین دارند |

منابع فنی این جدول:

- [اعلام رسمی Blackmagic، ۸ سپتامبر](https://www.blackmagicdesign.com/media/partial/release/20260908-03)، [جدول editionها](https://documents.blackmagicdesign.com/SupportNotes/DaVinci_Resolve_Studio_21_Features.pdf?_v=1790578810000)، [خلاصهٔ رسمی releaseهای فعلی شامل 21.2](https://www.blackmagicdesign.com/support/partial/llm-release-notes-summary). وجود release تازه، اثبات رفع کرش تجربه‌شدهٔ قبلی نیست؛ update اجرا نشد.
- [Community Resolve MCP](https://github.com/samuelgursky/davinci-resolve-mcp)، [Qwen installation و محدودیت WSL2](https://github.com/QwenLM/Qwen-MM-Plugins/blob/main/docs/en/installation.md)، [Video Memory](https://qwenlm.github.io/qwen-mm-plugins-hub/plugins/video-memory/cookbook/).
- [TwelveLabs](https://docs.twelvelabs.io/home)، [Jockey MCP](https://docs.twelvelabs.io/v1.3/agents/get-started/start-with-jockey)، [WhisperX](https://github.com/m-bain/whisperX).
- [Remotion skills](https://www.remotion.dev/docs/ai/skills)، [مجوز موتور Remotion](https://www.remotion.dev/docs/license/pricing)، [HyperFrames](https://hyperframes.heygen.com/)، [مخزن HyperFrames](https://github.com/heygen-com/hyperframes).
- [Talkcraft و مجوز](https://github.com/Vincentwei1021/video-talkcraft/blob/main/README_EN.md)، [Tellers local workflow](https://tellers.ai/blog/edit_local_videos_with_ai_agent_2026-10-28)، [Descript MCP و export](https://www.descript.com/mcp)، [vidIQ MCP و اعتبار/محدودیت انتشار](https://support.vidiq.com/en/articles/15082430-vidiq-mcp).
- Adobe، Higgsfield، HeyGen و fal از شرح زندهٔ Plugin Management ارزیابی شدند؛ API/هزینه/تاریخ انتشار مستقلشان در این بررسی اعتبارسنجی نشده و به‌عنوان ادغام آماده توصیه نمی‌شوند.

## نشانه‌های استقبال، نه رتبهٔ ترند روز

مقادیر گرد‌شدهٔ نمایش‌داده‌شده در صفحات اصلی GitHub هنگام بررسی: HyperFrames حدود 83.6k، video-shotcraft حدود 19.1k، Remotion skills حدود 6.9k و community Resolve MCP حدود 4.1k ستاره. Tellers در snapshot جست‌وجو استقبال بسیار کمتری داشت؛ جدیدبودنش دلیل برتری نیست. برای این اعداد زمان snapshot، rounding و cache محتمل است؛ growth روزانه بررسی نشده است.

## موجودبودن در همین محیط

- Runway و Higgsfield در پاسخ directory، installed=true بودند؛ دسترسی عملی به حساب، موجودی اعتبار و موفقیت generation در این کار آزمایش نشد.
- Descript، vidIQ، Adobe، HeyGen و fal پیدا شدند و installed=false بودند.
- جست‌وجوی دقیق TwelveLabs/Jockey و HyperFrames نتیجه‌ای در directory فعلی نداد. این به معنی نبود MCP آن‌ها نیست؛ مستندات مستقیم سازندگان اتصال را معرفی می‌کنند. نتایج directory جامع نیستند.
- جست‌وجوی Runway Dev تنها Runway عادی را برگرداند؛ نصب‌بودن Dev تأیید نشد، هرچند سازنده مسیر نصب رسمی را مستند کرده است.
- نصب/پیشنهاد تعاملی نصب/ورود به حساب، تغییر permission، upload یا مصرف اعتبار انجام نشد.

## ترکیب پیشنهادی برای کاتورا

۱. **هستهٔ تحلیل محلی:** FFprobe/FFmpeg موجود + مرز نما از PySceneDetect + تشخیص گفتار اختیاری + adapter یک مدل تصویری قابل اجرای محلی. مدل باید پس از مشاهدهٔ سخت‌افزار انتخاب شود؛ انتخاب مدل نهایی یا سرعتش در این پژوهش اثبات نشده است. خروجی: assetId، hash، بازهٔ زمانی، شرح عمل، تگ پیشنهادی، confidence و چند فریم شاهد. تگ دستی کاربر حفظ شود و پیشنهاد AI قابل رد/اصلاح باشد.

۲. **اتصال محدود به Resolve:** اولین آزمایش توسعه، query فقط‌خواندنی از ابزار رسمی برای نسخه/پروژه/قابلیت‌هاست. سپس fixture مصنوعی با import، trim، Text+ فارسی، save، render، readback و بازیابی. اسکیل و MCP از کرش یا تفاوت API مصون نیستند. فرمان‌ها به job/revision تأییدشده محدود شوند؛ حذف خام و تغییر پروژهٔ دیگر مجاز نباشد. IntelliSearch نصب‌شدهٔ خود Resolve هم پیش از خرید تحلیل ابری مقایسه شود؛ در SDK محلی AnalyzeForIntellisearch به Extras و Studio وابسته است و اینجا اجرا نشد.

۳. **موشن:** یک آزمون یکسان ۱۰ثانیه‌ای برای Remotion و HyperFrames: متن فارسی/انگلیسی، نیم‌فاصله و عدد، preset برند هر پیج، preview و export، alpha و ورود در Resolve. انتخاب فقط یکی بعد از آزمون. فایل رندرشده native Text+ نیست؛ طرح JSON و منبع موشن برای ویرایش بعدی حفظ شود. رندر overlay به معنی ساخت timeline/compositor جدید داخل Cutora نیست.

۴. **پروفایل هر پروژه:** style pack شامل رنگ، فونت، safe area، طول تیتر، شدت موشن و صدای مجاز؛ سناریو و shot-map مستقل از ابزار. ایده/کپشن/کاور از metadata و نسخهٔ تأییدشده تولید شود؛ اجازهٔ نشر یا upload از انتخاب سبک نتیجه گرفته نشود.

۵. **ابری اختیاری:** برای هر job، provider/فایل‌های منتخب/هزینه/اجازهٔ upload مشخص شود. اول Runway API برای دارایی تولیدی اختیاری؛ سپس vidIQ برای تحقیق عمومی. TwelveLabs فقط اگر جست‌وجوی محلی کیفیت یا مقیاس لازم را نداد و upload مجاز شد. Descript برای گفتارمحور؛ نه dependency اجباری همهٔ پروژه‌ها.

## آزمایش‌های لازم پیش از اعلام «اضافه شد»

- دسته‌بندی: مجموعهٔ ارزیابی فارسی با نمونهٔ مثبت/منفی و زمان واقعی فعالیت؛ precision/recall تگ‌ها و خطای زمانی گزارش شود. فقط thumbnail یا نام فایل کافی نیست.
- ASR: گفتار فارسی، سکوت، ابزار و موسیقی؛ نرخ متن کاذب، اصلاح انسانی و alignment بررسی شود.
- تدوین: بازشدن DRP، اتصال مدیا، متن RTL، صدای جدا، خروجی و decode/hash، cancel و crash recovery. موفقیت tool call کافی نیست.
- موشن: preview/render یکسان، alpha، فونت و latency/حافظه روی همین Windows؛ مجوز assetها مستقل از license کد.
- ابری: quota، هزینهٔ هر دقیقه/فراخوانی، retry بدون هزینهٔ تکراری، retention و امکان حذف نسخهٔ ارسالی مشخص شوند. هیچ‌یک در این نشست اجرا نشده‌اند.

**اقدام توسعهٔ پیشنهادی بعدی:** پس از دستور اجرای جدید، probe فقط‌خواندنی اتصال رسمی Resolve و fixture ایزوله؛ هم‌زمان انتخاب benchmark دسته‌بندی. این سند مجوز ازسرگیری تدوین متوقف‌شده یا نصب سرویس نیست.
