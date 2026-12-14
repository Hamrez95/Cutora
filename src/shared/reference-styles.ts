/** Immutable v1 creative recipes. They are supervised editing instructions, not
 *  executed Fusion templates or reverse-engineered settings from the references. */
export const referenceStyles = [
  {
    id: "kinetic-neon-persian",
    version: 1,
    title: ["تایپوگرافی پرانرژی", "Kinetic typography"],
    description: [
      "تأکید کلمه‌ای، تغییر قاب و گرافیک بازیگوش",
      "Word emphasis, reframing and playful graphics",
    ],
    sourceFile: "1000052389.mp4",
    baseStyle: "playful",
    motion: "high",
    symbol: "Aa ✦",
    observations: [
      "00–04s: جابه‌جایی جهت و جای سوژه همراه تیتر بزرگ در فریم‌های نمونه.",
      "06–22s: واژه‌های رنگی بزرگ روی گفتار؛ 32s: ترکیب چندپنلی؛ 46s: قاب کم‌رنگ/سیاه‌وسفید.",
    ],
    story:
      "شروع با یک وعده یا تضاد واقعی؛ هر نکته یک شاهد تصویری؛ پایان با نتیجه و دعوت کوتاه.",
    graphics:
      "Text+ جدا برای تیترهای کوتاه، رنگ تأکید محدود، یک قاب چندپنلی در نقطهٔ مناسب؛ متن پشت سوژه فقط با ماسک بررسی‌شده.",
    movement:
      "حرکت را به تأکید گفتار یا عوض‌شدن معنا وصل کن؛ punch-in و Transform محدود و ورودی کوتاه با ease-out، نه زوم روی تمام نماها.",
    sound:
      "گفتار واضح روی موسیقی دارای مجوز؛ ضربهٔ کوتاه فقط برای تأکید؛ ضرب یا BPM از گزارش مرجع حدس زده نشود.",
    color:
      "هماهنگی نور و پوست پیش از look؛ رنگ نئون مرجع گزینهٔ هنری است و نباید روی همهٔ فیلم‌های خانه تحمیل شود.",
    captions:
      "زیرنویس واقعی گفتار از تیترهای تأکیدی جدا باشد؛ تیترها ۱ تا ۴ کلمه، عبارت‌های بلند چند خط خوانا.",
    requirements:
      "گفتار یا روایتِ دارای محتوای کافی؛ کادری با فضای متن. پشت‌سوژه‌نویسی و چندپنلی نیازمند preview واقعی‌اند.",
    avoid:
      "کپی جمله‌ها، لوگو، موسیقی یا هویت سازنده؛ رنگ پوست سبز؛ افکت یکسان روی تمام شات‌ها.",
  },
  {
    id: "surreal-cinematic-product",
    version: 1,
    title: ["سینمایی و معرفی محصول", "Cinematic product"],
    description: [
      "نمای قهرمان، نور کنترل‌شده و موشن اختصاصی",
      "Hero shots, controlled lighting and bespoke motion",
    ],
    sourceFile: "1000052391.mp4",
    baseStyle: "cinematic",
    motion: "medium",
    symbol: "◐ ✧",
    observations: [
      "00–04s: مجری و نوشتهٔ درشت محیطی؛ 06–08s: تغییر فضای نور و نوشته‌های درخشان.",
      "10–18s: نمایش محصول و جزئیات؛ در نمونهٔ 12s گرافیک خطی سوژه دیده می‌شود.",
    ],
    story:
      "مسئله یا کنجکاوی → تجربهٔ واقعی → نماهای جزئیات و معرفی محصول → جمع‌بندی بدون ادعای ساختگی.",
    graphics:
      "تیترهای کوتاه، hero frame و ماسک/گرافیک متناسب با خود شات؛ VFX پیچیده مرحلهٔ جدا و قابل بازبینی باشد.",
    movement:
      "match cut براساس جهت و شکل، حرکت آرام در جزئیات و وقفهٔ خوانا روی محصول؛ parallax یا glow فقط در شات مناسب.",
    sound:
      "بافت محیط و صدای شیء را حفظ کن؛ موسیقی دارای مجوز با فضای نفس‌کشیدن؛ طراحی صدای اختصاصی برای چند لحظهٔ مهم.",
    color:
      "شات‌ها را همسان و highlight را محافظت کن؛ گرمی/کنتراست مرجع پیشنهاد است، مشخصات دوربین را log فرض نکن.",
    captions:
      "خوانا و کم‌ازدحام؛ نام/ادعای محصول فقط از brief و مدرک تأییدشده؛ گفتار واقعی زمان‌گذاری شود.",
    requirements:
      "نماهای جزئیات و نور مناسب؛ masking/tracking/compositing ممکن است دستی باشد. انتخاب سبک قابلیت VFX نصب نمی‌کند.",
    avoid:
      "ساخت محصول یا نتیجهٔ قبل/بعد خیالی؛ کپی دارایی یا موسیقی مرجع؛ ادعای VFX آماده بدون رندر نمونه.",
  },
  {
    id: "expert-explainer-fa",
    version: 1,
    title: ["آموزشی با توضیح تصویری", "Visual explainer"],
    description: [
      "فلش و هایلایت، شاهد تصویری و تیترهای روشن",
      "Callouts, visual evidence and clear titles",
    ],
    sourceFile: "1000052394.mp4",
    baseStyle: "explainer",
    motion: "medium",
    symbol: "◎ →",
    observations: [
      "00–02s: حلقه/نشانهٔ گرافیکی نزدیک سوژه؛ 04–10s: مجری، متن و insert هم‌زمان.",
      "12–14s: تصویر توضیحی مجزا؛ 16–20s: تیترهای سفید با تأکید متغیر؛ 26–34s: نمای نزدیک و معرفی محصول.",
    ],
    story:
      "یک سؤال مشخص → توضیح کوتاه → شاهد نزدیک یا دیاگرام برای هر ادعا → نمایش عملی → نتیجه.",
    graphics:
      "callout یا فلش به چیز قابل مشاهده؛ insert آموزشی با منبع/حق استفاده؛ متن اصلی و زیرنویس روی لایه‌های جدا.",
    movement:
      "هایلایت دنبال سوژه فقط بعد از tracking واقعی؛ دیاگرام ساده را مرحله‌ای reveal کن و زمان کافی برای فهم بده.",
    sound:
      "اولویت با فهم گفتار؛ music bed کم‌حجم و SFX محدود به reveal معنی‌دار؛ صدای کار واقعی قطع نشود.",
    color:
      "تراز سفید و تطابق نور؛ تیتر با backplate مناسب روی قاب شلوغ؛ حفظ جزئیات مصالح و پوست.",
    captions:
      "فارسی و عبارت فنی انگلیسی با ترتیب صحیح؛ بررسی نیم‌فاصله و عدد؛ تأکید کلیدواژه از transcript واقعی.",
    requirements:
      "مدرک یا نمای واضح برای توضیح؛ برای موضوع فنی، نکتهٔ تأییدنشده به‌عنوان توصیهٔ قطعی ساخته نشود.",
    avoid:
      "نکتهٔ فنی بدون منبع؛ insert نامربوط؛ متن روی دست یا ابزار اصلی؛ motion برای هر جمله.",
  },
  {
    id: "checklist-instruction-fa",
    version: 1,
    title: ["چک‌لیستی و مرحله‌به‌مرحله", "Step-by-step checklist"],
    description: [
      "کارت شماره‌دار، تمرکز روی مرحله و جمع‌بندی",
      "Numbered cards, focused steps and a recap",
    ],
    sourceFile: "1000052395.mp4",
    baseStyle: "explainer",
    motion: "medium",
    symbol: "01 ✓",
    observations: [
      "00–04s: مجری کنار فهرست شماره‌دار؛ 06–12s: insert صفحه و کادر تأکید.",
      "14–34s: بازگشت مکرر به فهرست و بازشدن هر مرحله؛ 36–40s: جمع‌بندی رو به دوربین.",
    ],
    story:
      "وعدهٔ روشن → تعداد مرحلهٔ واقعی → هر مرحله با شاهد اختصاصی → مرور نتیجه → دعوت مشخص.",
    graphics:
      "کارت شماره‌دار بومی Text+، مرحلهٔ جاری روشن و بقیه آرام؛ rounded focus box فقط دور موضوع درست؛ split layout در صورت فضای کافی.",
    movement:
      "reveal با پیشرفت واقعی کار؛ نگه‌داشتن هر مرحله به‌اندازهٔ خواندن؛ ورود ۶ تا ۱۲ فریم در ۳۰fps نقطهٔ شروع است، نه اندازه‌گیری مرجع.",
    sound:
      "گفتار پیوسته و واضح؛ ضربهٔ کوتاه ملایم برای تغییر مرحله؛ تغییر موسیقی جای توضیح را نگیرد.",
    color:
      "پس‌زمینهٔ آرام با یک رنگ تأکید؛ مصالح و نتیجهٔ کار رنگ طبیعی داشته باشند؛ فهرست کنتراست موبایل داشته باشد.",
    captions:
      "شمارهٔ مرحله از متن گفتار جدا؛ برچسب کوتاه و transcript اصلاح‌شده؛ خواندن در اندازهٔ تلفن بررسی شود.",
    requirements:
      "مراحل واقعاً در فیلم یا روایت ثبت شده باشند؛ اگر توالی کافی نیست، داستان فرایندی بهتر از چک‌لیست ساختگی است.",
    avoid:
      "۶ مرحلهٔ اجباری صرفاً چون مرجع ۶ مورد دارد؛ پوشاندن صورت؛ کپی توصیه‌های داخل ریفرنس به موضوع دیگر.",
  },
] as const;
export type ReferenceStyleId = (typeof referenceStyles)[number]["id"];
export function referenceStyle(id: unknown) {
  return referenceStyles.find((style) => style.id === id) ?? null;
}

export function referenceRecipeMarkdown(id: unknown) {
  const recipe = referenceStyle(id);
  if (!recipe)
    return "سبک عمومی انتخاب شده؛ دستور روایت، شدت حرکت و صدا را از brief بگیر. سبک مرجع خاصی تأیید نشده است.";
  return (
    `## ${recipe.title[0]} / ${recipe.title[1]}\n\nشناسه: ${recipe.id} · نسخه ${recipe.version}\nمرجع: ${recipe.sourceFile}\nوضعیت: الهام از فریم‌های نمونه؛ پخش کامل/شنیدن صدا و تنظیمات اصلی افکت‌ها تأیید نشده‌اند.\n\n` +
    [
      ["روایت", recipe.story],
      ["گرافیک", recipe.graphics],
      ["موشن", recipe.movement],
      ["صدا", recipe.sound],
      ["رنگ", recipe.color],
      ["زیرنویس", recipe.captions],
      ["پیش‌نیاز", recipe.requirements],
      ["پرهیز", recipe.avoid],
    ]
      .map(([name, value]) => `### ${name}\n${value}`)
      .join("\n\n") +
    "\n\n### شاهد تصویریِ محدود\n" +
    recipe.observations.map((v) => "- " + v).join("\n")
  );
}
