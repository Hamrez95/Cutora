import { useState } from 'react';
import { editStyles, matchingStyle, stylePatch, stylePresentation, suggestedRhythm, type EditStyle } from '../../shared/edit-style';
import type { Story } from '../../shared/reel-story';
import { useLanguage } from '../i18n';
import natural from '../assets/style-samples/natural.webm?url';
import cinematic from '../assets/style-samples/cinematic.webm?url';
import dynamic from '../assets/style-samples/dynamic.webm?url';
import warm from '../assets/style-samples/warm.webm?url';

import naturalPoster from '../assets/style-samples/natural.jpg?url';
import cinematicPoster from '../assets/style-samples/cinematic.jpg?url';
import dynamicPoster from '../assets/style-samples/dynamic.jpg?url';
import warmPoster from '../assets/style-samples/warm.jpg?url';
const posters: Record<EditStyle,string> = {natural:naturalPoster,cinematic:cinematicPoster,dynamic:dynamicPoster,warm:warmPoster};

const samples: Record<EditStyle,string> = {natural,cinematic,dynamic,warm};

export function StyleSamples({story,onChange}:{story:Story;onChange:(patch:Partial<Story>)=>void}) {
  const {text:t,locale}=useLanguage();
  const [playing,setPlaying]=useState<EditStyle>();
  const selected=matchingStyle(story);
  const presentation=selected ? stylePresentation(selected, story) : {};
  const applyLook = !!presentation.grade;
  const applyCaptions = !!presentation.style && presentation.style !== (story.style ?? 'standard');
  const rhythm=suggestedRhythm(story);
  return <section className="s-style-samples" aria-label={t('نمونه‌های سبک تدوین','Editing style samples')}>
    <h3>{t('سبک تدوین را ببین و انتخاب کن','Preview and choose an editing style')}</h3>
    <small>{t('نمونهٔ ۶ ثانیه‌ای · برای دیدن نتیجه روی ویدیوی خودت، پیش‌نمایش بساز.', '6-second samples. Build a preview to see your own video.')}</small>
    <div className="s-style-cards">
      {(Object.keys(editStyles) as EditStyle[]).map(id=><article key={id} className={selected===id?'is-selected':''}>
        {playing===id
          ? <video key={id} src={samples[id]} controls autoPlay playsInline loop muted aria-label={locale==='fa'?editStyles[id].fa:editStyles[id].en}/>
          : <button type="button" className="s-style-play" onClick={()=>setPlaying(id)} aria-label={t('پخش نمونه','Play sample')+' '+(locale==='fa'?editStyles[id].fa:editStyles[id].en)}>
              <img src={posters[id]} alt=""/>
              <span>▶</span>
            </button>}
        <strong>{locale==='fa'?editStyles[id].fa:editStyles[id].en}</strong>
        <button type="button" className="s-button" aria-pressed={selected===id} onClick={()=>onChange(stylePatch(id))}>
          {selected===id?t('انتخاب‌شده','Selected'):t('انتخاب این سبک','Choose this style')}
        </button>
      </article>)}
    </div>
    {selected && (rhythm || applyLook || applyCaptions) && <details className="s-style-options">
      <summary>{t('تنظیمات پیشنهادی سبک', 'Suggested style settings')}</summary>
      {rhythm && <div>
        <button type="button" className="s-button" onClick={()=>onChange(rhythm)}>
          {t('اعمال مدت پیشنهادی برای نماها','Apply suggested shot lengths')}
        </button>
        <small>{t('بازه‌های طولانی‌تر کوتاه می‌شوند؛ شروع نماها ثابت می‌ماند. ممکن است بخشی از گفتار حذف شود.',
          'Longer cuts are shortened; start points stay fixed. Some speech may be cut.')}</small>
      </div>}
      {(applyLook || applyCaptions) && <button type="button" className="s-button" onClick={()=>onChange(presentation)}>
        {applyLook && applyCaptions ? t('اعمال رنگ و ظاهر زیرنویس', 'Apply grade and caption style')
          : applyLook ? t('اعمال رنگ پیشنهادی این سبک','Apply this style’s suggested grade')
          : t('اعمال ظاهر زیرنویس', 'Apply caption style')}
      </button>}
    </details>}
  </section>;
}
