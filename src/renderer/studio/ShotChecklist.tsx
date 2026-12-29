import {composeConcept,withConcept,type SceneKind} from '../../shared/motion-recipe';
import {Thumbnail} from './CreativePicker';
import {useState} from 'react';
import {useLanguage} from '../i18n';
import type {FolderMedia} from '../../shared/studio';
import {coverageSuggestions} from '../../shared/shot-evidence';
import {appendGapIllustration,existingLayers,gapMotionSuggestions} from '../../shared/shot-gap';
import {motionItems} from '../../shared/creative';
import type {Story} from '../../shared/reel-story';

const presets=[
  ['بازسازی','Renovation','خرید کاشی\nکاشی‌کاری\nنمای نهایی','Tile shopping\nInstallation\nFinal room'],
  ['آشپزی','Cooking','مواد اولیه\nپخت\nبافت نهایی','Ingredients\nCooking\nTexture'],
  ['محصول','Product','نمای نزدیک\nبسته بندی\nهدیه','Close up\nPacking\nGift'],
  ['آموزش','Tutorial','مسئله\nآموزش\nنتیجه','Problem\nDemo\nResult'],
];

export function ShotChecklist({files,drafts,onChange}:{files:FolderMedia[];drafts:Story[];onChange:(drafts:Story[])=>void}){
  const {text:t}=useLanguage();
  const [brief,setBrief]=useState('');
  const [target,setTarget]=useState(0);
  const [scene,setScene]=useState<SceneKind>('guide');
  const [undo,setUndo]=useState<{before:Story[];after:Story[]}>();
  const [notice,setNotice]=useState('');
  const requests=brief.split('\n').map(s=>s.trim()).filter(Boolean);
  const coverage=coverageSuggestions(files,requests);
  const missing=coverage.filter(row=>!row.matches.length);
  const matched=coverage.filter(row=>row.matches.length);
  const draft=drafts[target]??drafts[0];
  const index=drafts.indexOf(draft);
  const layers=draft?existingLayers(draft):[];
  function add(id:string){
    if(!draft)return;
    try{
      const next=appendGapIllustration(draft,id);
      const after=drafts.map((d,i)=>i===index?next:d);
      setUndo({before:drafts,after});
      onChange(after);
      setNotice(t('تصویرسازی اضافه شد؛ در انتخابگر المان زمان و موقعیت را تنظیم کن.','Illustration added; adjust timing and placement in the motion picker.'));
    }catch{
      setNotice(t('لایه اضافه نشد؛ ظرفیت یا انتخاب را بررسی کن.','Layer not added; check capacity or selection.'));
    }
  }
  return <details>
    <summary>{t('بررسی نماها پیش از تدوین','Check shot coverage')}</summary>
    <p>{t('فقط نام و برچسب فایل‌های انتخابی بررسی می‌شود. محتوای فیلم را خودت تأیید کن. این یادداشت با بستن پنجره پاک می‌شود.',
      'Search selected filenames and tags only. Verify footage yourself. Notes clear when this dialog closes.')}</p>
    <select aria-label={t('افزودن الگو','Append template')} value="" onChange={e=>{
      const preset=presets[Number(e.target.value)];
      if(preset)setBrief(old=>[old.trim(),t(preset[2],preset[3])].filter(Boolean).join('\n').slice(0,600));
    }}>
      <option value="" disabled>{t('افزودن الگو…','Append template…')}</option>
      {presets.map(([fa,en],i)=><option key={i} value={i} disabled={brief.length+1+t(presets[i][2],presets[i][3]).length>600}>{t(fa,en)}</option>)}
    </select>
    <textarea rows={4} maxLength={600} dir="auto" style={{width:'100%',boxSizing:'border-box'}}
      aria-label={t('فهرست نماها','Shot list')} placeholder={t('هر نما در یک خط','One shot per line')}
      value={brief} onChange={e=>{setBrief(e.target.value);setNotice('');}}/>
    <ul>{coverage.map(({request:q,matches},i)=><li key={i}><strong><bdi>{q}</bdi></strong> · {matches.length
        ? matches.map(m=><span key={m.index}> <bdi>{m.file}</bdi> ({m.tag?<bdi>{m.tag}</bdi>:t('نام فایل','Filename')}) </span>)
        : t('تطابقی پیدا نشد؛ شاید نما در فایل‌ها وجود داشته باشد.','No metadata match; the footage may still contain this shot.')}</li>)}</ul>
    {!!missing.length && <section className="s-gap-options" aria-label={t('راهکارهای نماهای ناقص','Missing shot options')}>
      <h3>{t('برای نماهای بدون تطابق، انتخاب با توست','Choose how to handle unmatched shots')}</h3>
      <div className="s-gap-option s-gap-motion">
        <h4>{t('پیشنهاد ویژه · تصویرسازی با موشن','Featured · Motion illustration')}</h4>
        <p>{t('به‌جای وانمود کردن به ضبط یک اتفاق، از گرافیک توضیحی روی فیلم موجود استفاده کن. برچسب «تصویرسازی مفهومی» در پیش‌نمایش و خروجی باقی می‌ماند. این پیشنهاد محلی و قاعده‌محور است.',
          'Illustrate on existing footage rather than pretend an event was filmed. The concept disclosure remains in preview and export. These are local rule-based suggestions.')}</p>
        <label>{t('افزودن به روایت','Add to story')} <select value={index} onChange={e=>{setTarget(Number(e.target.value));setNotice('');}}>
          {drafts.map((d,i)=><option key={i} value={i}>{i+1} · {d.title}</option>)}
        </select></label>
        <details>
          <summary>{t('ترکیب متحرک چندلایه','Layered motion')}</summary>
          <select aria-label={t('صحنه','Scene')} value={scene} onChange={e=>setScene(e.target.value as SceneKind)}>
            <option value="guide">{t('مجری و کاشی','Presenter and tiles')}</option>
            <option value="data">{t('انتقال داده','Data transfer')}</option>
            <option value="product">{t('معرفی با درخشش','Spotlight')}</option>
          </select>
          <div className="s-gap-actions">{composeConcept(scene).map(a=><Thumbnail key={a.id} id={a.id}/>)}</div>
          <small>{t('نمونهٔ لایه‌ها · زمان و مسیر را در المان متحرک ویرایش کن.','Layer samples · edit timing and path in Motion overlay.')}</small>
          <button type="button" className="s-button" onClick={()=>{
            try{
              const next=withConcept(draft,scene);
              const after=drafts.map((d,i)=>i===index?next:d);
              setUndo({before:drafts,after});onChange(after);
              setNotice(t('تصویرسازی اضافه شد. پیش‌نمایش را بررسی کن.','Illustration added. Review the preview.'));
            }catch{setNotice(t('ظرفیت کافی نیست یا لایه تکراری است.','Insufficient space or duplicate layer.'))}
          }}>{t('افزودن ترکیب · ۱٫۵۲ ثانیه','Add composition · 1.52 s')}</button>
        </details>
        {undo?.after===drafts && <button className="s-button" type="button" onClick={()=>{
          onChange(undo.before);setNotice('');setUndo(undefined);
        }}>{t('برگرداندن افزودن','Undo addition')}</button>}
        {missing.map(({request},i)=><div key={i} className="s-gap-row">
          <strong><bdi>{request}</bdi></strong>
          <div className="s-gap-actions">{gapMotionSuggestions(request).map(id=>{
            const asset=motionItems.find(a=>a.id===id);
            if(!asset)return null;
            return <button key={id} type="button" className="s-button"
              disabled={layers.length>=3||layers.some(l=>l.concept&&l.id===id)}
              onClick={()=>add(id)}>{t(asset.tags.slice(0,2).join(' · '),id)}</button>;
          })}</div>
        </div>)}
        <small>{t('لایه‌ها','Layers')}: {layers.length}/3 · {t('زمان و موقعیت قابل ویرایش است.','Timing and position are editable.')}</small>
        {notice&&<p role="status">{notice}</p>}
      </div>
      <div className="s-gap-option">
        <h4>{t('داستان جایگزین با فیلم‌های موجود','Alternative story with available footage')}</h4>
        <p>{t('فقط بخش‌های دارای تطابق را پس از مشاهدهٔ واقعی روایت کن؛ پایان باز یا «تا اینجای کار» بگذار. این پیشنهاد به‌تنهایی برش‌ها را تغییر نمی‌دهد.',
          'After reviewing actual footage, tell only matched steps; use an open ending or progress-so-far story. This suggestion does not change cuts.')}</p>
        {matched.length?<ol>{matched.map(({request},i)=><li key={i}><bdi>{request}</bdi></li>)}</ol>
          :<p>{t('هیچ مرحله‌ای با نام یا برچسب تطابق ندارد. اول فیلم‌ها را بررسی کن.','No steps match metadata. Review footage first.')}</p>}
      </div>
      <div className="s-gap-option">
        <h4>{t('فهرست برداشت‌های بعدی','Next shots to record')}</h4>
        <ul>{missing.map(({request},i)=><li key={i}><bdi>{request}</bdi></li>)}</ul>
        <p>{t('می‌توانی بعداً این نماها را بگیری و به پروژه برگردی.','Record these shots later and return to the project.')}</p>
      </div>
    </section>}
  </details>;
}
