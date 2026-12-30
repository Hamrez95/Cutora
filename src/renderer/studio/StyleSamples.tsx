import { useState } from 'react';
import { editStyles, matchingStyle, stylePatch, suggestedLook, suggestedRhythm, type EditStyle } from '../../shared/edit-style';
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
  const look=selected ? suggestedLook(selected) : undefined;
  const rhythm=suggestedRhythm(story);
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
    {selected && <div className="s-style-options">
      {rhythm && <div>
        <button type="button" className="s-button" onClick={()=>onChange(rhythm)}>
          {t('اعمال مدت پیشنهادی برای نماها','Apply suggested shot lengths')}
        </button>
        <small>{t('بازه‌های طولانی‌تر کوتاه می‌شوند؛ شروع نماها ثابت می‌ماند. ممکن است بخشی از گفتار حذف شود.',
          'Longer cuts are shortened; start points stay fixed. Some speech may be cut.')}</small>
      </div>}
      {look && <button type="button" className="s-button" onClick={()=>onChange({grade:look,color:'natural'})}>
        {t('اعمال رنگ پیشنهادی این سبک','Apply this style’s suggested grade')}
      </button>}
    </div>}
    <small>{t('نمونه‌ها نمایشی‌اند؛ انتخاب سبک، رنگ و مدت دستی را تغییر نمی‌دهد. برای تغییر مدت یا رنگ از گزینه‌های بالا استفاده کن. روی یک نما ریتم ممکن است یکسان بماند.',
      'Samples are illustrative. Style selection preserves color and manual lengths. Use the optional actions above to change them. A single shot may have identical pace.')}</small>
  </section>;
}
