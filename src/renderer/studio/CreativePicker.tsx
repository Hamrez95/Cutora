import { useState } from 'react';
import { chooseAsset, findAssets, ranges, type Overlay } from '../../shared/creative';
import icons from './creative-icons.json';
import { useLanguage } from '../i18n';

export function CreativePicker({value, change}:{value?: Overlay; change:(op?:Overlay)=>void}) {
  const {text:t}=useLanguage();
  const [query,search]=useState('');
  const [filter,category]=useState('');
  const [undo,remember]=useState<Overlay>();
  const [saved,save]=useState(() => new Set((localStorage.getItem('cutora.motion.saved') || '').split(',').filter(Boolean)));
  const items=findAssets(query).filter(a => !filter || (filter==='saved' ? saved.has(a.id) : a.type===filter));
  const labels={start:t('شروع (ثانیه)','Start (s)'),end:t('پایان (ثانیه)','End (s)'),speed:t('سرعت','Speed'),
    size:t('اندازه','Size'),x:t('از چپ','From left'),y:t('از بالا','From top'),hue:t('چرخش رنگ','Hue')};
  function select(next?:Overlay) { remember(value); change(next); }
  return <details className="cal-picker">
    <summary>{t('المان متحرک','Motion overlay')} · {value?.id ?? t('بدون المان','None')}</summary>
    <div className="cal-controls">
      <input type="search" value={query} onChange={e=>search(e.target.value)}
        placeholder={t('مثلاً سلام یا فلش','Search motion')} aria-label={t('جست‌وجوی المان','Find asset')}/>
      <select aria-label={t('نوع المان','Asset type')} value={filter} onChange={e=>category(e.target.value)}>
        <option value="">{t('همه','All')}</option><option value="character">{t('شخصیت','Character')}</option>
        <option value="icon">{t('آیکون','Icon')}</option><option value="saved">{t('محبوب‌ها','Favorites')}</option>
      </select>
    </div>
    <div className="cal-grid">
      {items.map(a=><button type="button" className="s-button" key={a.id} aria-pressed={a.id===value?.id}
        onClick={()=>select(chooseAsset(a.id,value))}>
        <img width="48" height="48" loading="lazy" alt="" src={'data:image/webp;base64,'+icons[a.id as keyof typeof icons]}/>
        {t(a.tags.slice(0,2).join(' · '),a.id)}
      </button>)}
    </div>
    {!items.length && <small>{t('موردی پیدا نشد','No matches')}</small>}
    {value && <>
      <div className="cal-controls">
        {(Object.keys(ranges) as (keyof typeof ranges)[]).map(k=>{
          const [min,max,step]=ranges[k];
          return <label key={k}>{labels[k]}<input type="number" dir="ltr" {...{min,max,step}} value={value[k]}
            onChange={e=>change({...value,[k]:Number(e.target.value)})}/></label>;
        })}
      </div>
      {value.start>=value.end && <small role="alert">{t('پایان باید بعد از شروع باشد.','End must follow start.')}</small>}
      <button type="button" className="s-button" aria-pressed={saved.has(value.id)} onClick={()=>{
        const next=new Set(saved);
        if (!next.delete(value.id)) next.add(value.id);
        localStorage.setItem('cutora.motion.saved',[...next].join(',')); save(next);
      }}>{saved.has(value.id) ? '★' : '☆'} {t('محبوب','Favorite')}</button>
      <button type="button" className="s-button" onClick={()=>select()}>{t('حذف المان','Remove')}</button>
    </>}
    {undo && <button type="button" className="s-button" onClick={()=>select(undo)}>{t('برگرداندن','Undo')}</button>}
  </details>;
}
