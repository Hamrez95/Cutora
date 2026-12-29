import { useState, useEffect, useRef } from 'react';
import { chooseAsset, findAssets, ranges, type Overlay } from '../../shared/creative';
import {referencePaths} from '../../shared/referenceMotion';
import icons from './creative-icons.json';
import { useLanguage } from '../i18n';

export function Thumbnail({id}:{id:string}){
  const host=useRef<HTMLSpanElement>(null);
  const [url,setUrl]=useState('');
  useEffect(()=>{
    const el=host.current;
    if(!el)return;
    let active=true,src='';
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      observer.disconnect();
      window.cutora.motionThumbnail(id).then(bytes=>{
        if(!active)return;
        src=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'image/webp'}));
        setUrl(src);
      }).catch(()=>{ /* Static fallback on installations without the optional animation cache. */ });
    });
    observer.observe(el);
    return ()=>{active=false;observer.disconnect();if(src)URL.revokeObjectURL(src)};
  },[id]);
  const still=icons[id as keyof typeof icons];
  return <span ref={host}>{url||still ? <img width="58" height="58" alt="" src={url||'data:image/webp;base64,'+still}/> : '3D'}</span>;
}

function ReferenceMotion({value, apply}:{value:Overlay;apply:(op:Overlay)=>void}){
  const {text:t}=useLanguage();
  const [choices,setChoices]=useState<ReturnType<typeof referencePaths>>([]);
  const [selected,setSelected]=useState(0);
  const [failed,setFailed]=useState(false);
  const request=useRef(0);
  const path=choices[selected]?.path ?? value.path;
  return <details>
    <summary>{value.path?t('مسیر حرکت فعال','Motion path active'):t('گرفتن حرکت از Lottie','Import Lottie motion')}</summary>
    <small>{t('فقط مسیر دوبعدی در بازهٔ شروع تا پایان المان اعمال می‌شود.','Only the 2D path is fitted to the layer duration.')}</small>
    <input type="file" accept=".json,application/json" aria-label={t('فایل حرکت','Motion file')}
      onChange={async e=>{
        const file=e.target.files?.[0];
        if(!file)return;
        const id=++request.current;
        e.target.value='';
        setFailed(false);setChoices([]);setSelected(0);
        try{
          if(file.size>2_000_000)throw Error();
          const paths=referencePaths(await file.text());
          if(!paths.length)throw Error();
          if(id===request.current)setChoices(paths);
        }catch{if(id===request.current)setFailed(true)}
      }}/>
    {failed && <small role="alert">{t('مسیر سازگار پیدا نشد. فایل JSON دوبعدی تا ۲ مگابایت انتخاب کنید.','No supported path. Choose 2D Lottie JSON up to 2 MB.')}</small>}
    {choices.length>0 && <select aria-label={t('لایهٔ مرجع','Reference layer')} value={selected}
      onChange={e=>setSelected(Number(e.target.value))}>
      {choices.map(({name},i)=><option key={i} value={i}>{name}</option>)}
    </select>}
    {path && <svg viewBox="-4 -4 108 108" width="104" height="104" role="img" aria-label={t('مسیر از نقطهٔ سبز','Path from green dot')}>
      <polyline fill="none" stroke="currentColor" strokeWidth="2" points={path.map(([x,y])=>[x*100,y*100].join(',')).join(' ')}/>
      <circle cx={path[0][0]*100} cy={path[0][1]*100} r="4" fill="#24bd80"/>
    </svg>}
    {choices[selected] && <button className="s-button" type="button" onClick={()=>{
      apply({...value,path:choices[selected].path});setChoices([]);
    }}>{t('اعمال مسیر','Apply path')}</button>}
    {value.path && <button className="s-button" type="button" onClick={()=>{
      const next={...value};delete next.path;apply(next);
    }}>{t('بازگشت به موقعیت ثابت','Restore fixed position')}</button>}
  </details>;
}

export function CreativePicker({layers,change}:{layers:Overlay[];change:(ops:Overlay[])=>void}){
  const [index,focus]=useState(0);
  const [open,toggle]=useState(false);
  const value=layers[index];
  const [recent,rememberRecent]=useState(()=> (localStorage.getItem('cutora.motion.recent')||'').split(',').filter(Boolean));
  const {text:t}=useLanguage();
  const [query,search]=useState('');
  const [filter,category]=useState('');
  const [undo,remember]=useState<Overlay[]>();
  const [saved,save]=useState(() => new Set((localStorage.getItem('cutora.motion.saved') || '').split(',').filter(Boolean)));
  const items=findAssets(query).filter(a => !filter || (filter==='saved' ? saved.has(a.id) : filter==='recent'?recent.includes(a.id):a.type===filter));
  const labels={start:t('شروع (ثانیه)','Start (s)'),end:t('پایان (ثانیه)','End (s)'),speed:t('سرعت','Speed'),
    size:t('اندازه','Size'),x:t('از چپ','From left'),y:t('از بالا','From top'),hue:t('چرخش رنگ','Hue')};
  function replace(next:Overlay[]) {
    remember(layers);
    change(next);
    focus(Math.max(0,Math.min(index,next.length-1)));
  }
  function select(next?:Overlay){
    if(!next){replace(layers.filter((_,i)=>i!==index));return}
    const history=[next.id,...recent.filter(id=>id!==next.id)].slice(0,8);
    localStorage.setItem('cutora.motion.recent',history.join(','));
    rememberRecent(history);
    const list=layers.slice();
    list[index]=next;
    replace(list);
  }
  function move(delta:number){
    const target=index+delta;
    const next=layers.slice();
    [next[index],next[target]]=[next[target],next[index]];
    replace(next);
    focus(target);
  }
  return <details className="cal-picker" onToggle={e=>toggle(e.currentTarget.open)}>
    <summary>{t('المان متحرک','Motion overlay')} · {layers.length}/3</summary>
    {open && <>
    <div className="cal-controls">
      {layers.map((layer,i)=><button type="button" className="s-button" key={i} aria-pressed={i===index}
        onClick={()=>focus(i)}>{i+1} · {layer.id}</button>)}
      {layers.length>0&&layers.length<3&&<button type="button" className="s-button" disabled={!value}
        onClick={()=>focus(layers.length)}>{t('افزودن لایه','Add layer')}</button>}
    </div>
    {layers.length>1&&value&&<div className="cal-controls">
      <button type="button" className="s-button" disabled={!index} onClick={()=>move(-1)}>{t('یک لایه عقب','Move back')}</button>
      <button type="button" className="s-button" disabled={index===layers.length-1} onClick={()=>move(1)}>{t('یک لایه جلو','Move forward')}</button>
    </div>}
    <small>{value?t('انتخاب بعدی جای این المان را می‌گیرد.','Choose to replace this layer.'):t('یک المان برای لایهٔ جدید انتخاب کن.','Choose an asset for the new layer.')}</small>
    <div className="cal-controls">
      <input type="search" value={query} onChange={e=>search(e.target.value)}
        placeholder={t('مثلاً سلام یا فلش','Search motion')} aria-label={t('جست‌وجوی المان','Find asset')}/>
      <select aria-label={t('نوع المان','Asset type')} value={filter} onChange={e=>category(e.target.value)}>
        <option value="">{t('همه','All')}</option><option value="character">{t('شخصیت','Character')}</option>
        <option value="3d">{t('حرکت سه‌بعدی','3D motion')}</option>
        <option value="recent">{t('اخیر','Recent')}</option><option value="icon">{t('آیکون','Icon')}</option><option value="saved">{t('محبوب‌ها','Favorites')}</option>
      </select>
    </div>
    <div className="cal-grid">
      {items.map(a=><button type="button" className="s-button" key={a.id} aria-pressed={a.id===value?.id}
        onClick={()=>select(chooseAsset(a.id,value))}>
        <Thumbnail id={a.id}/>
        {t(a.tags.slice(0,2).join(' · '),a.id)}
      </button>)}
    </div>
    {!items.length && <small>{t('موردی پیدا نشد','No matches')}</small>}
    {value && <>
      {value.concept && <small role="status">{t('تصویرسازی مفهومی؛ برچسب توضیحی در خروجی حفظ می‌شود.','Concept illustration; disclosure stays in the output.')}</small>}
      <ReferenceMotion key={index+value.id} value={value}
        apply={next=>replace(layers.map((op,i)=>i===index?next:op))}/>
      <div className="cal-controls">
        {(Object.keys(ranges) as (keyof typeof ranges)[]).map(k=>{
          if(value.path && (k==='x'||k==='y'))return null;
          const [min,max,step]=ranges[k];
          return <label key={k}>{labels[k]}<input type="number" dir="ltr" {...{min,max,step}} value={value[k]}
            onChange={e=>replace(layers.map((op,i)=>i===index?{...op,[k]:Number(e.target.value)}:op))}/></label>;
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
    {undo && <button type="button" className="s-button" onClick={()=>replace(undo)}>{t('برگرداندن','Undo')}</button>}
    </>}
  </details>;
}
