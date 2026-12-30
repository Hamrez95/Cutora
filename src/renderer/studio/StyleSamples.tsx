import { useState } from 'react';
import { editStyles, matchingStyle, stylePatch, type EditStyle } from '../../shared/edit-style';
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
  return <section className="s-style-samples" aria-label={t('نمونه‌های سبک تدوین','Editing style samples')}>
    <h3>{t('سبک تدوین را ببین و انتخاب کن','Preview and choose an editing style')}</h3>
    <p>{t('نمونه‌های ثابت ۶ ثانیه‌ای از یک صحنهٔ ساختگی؛ پخش آن‌ها نیازی به مدل یا فایل شخصی ندارد. برای دیدن نتیجه روی فیلم خودت، «ساخت پیش‌نمایش» را بزن.',
      'Fixed 6-second samples of the same original scene. Playback needs no model or personal media. Build a preview to see the result on your clip.')}</p>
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
    <small>{t('نمونه‌ها نمایشی‌اند؛ روی یک کلیپ، تفاوت ریتم به زمان برش وابسته است. اصلاح رنگ فقط برای منابع سازگار اعمال می‌شود.',
      'Samples are illustrative. On a single clip, pace depends on the trim. Grading requires a compatible source.')}</small>
  </section>;
}
