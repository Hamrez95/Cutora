import {useState} from 'react';
import {useLanguage} from '../i18n';
import type {FolderMedia} from '../../shared/studio';
import {shotCandidates} from '../../shared/shot-evidence';

const presets=[
  ['بازسازی','Renovation','خرید کاشی\nکاشی‌کاری\nنمای نهایی','Tile shopping\nInstallation\nFinal room'],
  ['آشپزی','Cooking','مواد اولیه\nپخت\nبافت نهایی','Ingredients\nCooking\nTexture'],
  ['محصول','Product','نمای نزدیک\nبسته بندی\nهدیه','Close up\nPacking\nGift'],
  ['آموزش','Tutorial','مسئله\nآموزش\nنتیجه','Problem\nDemo\nResult'],
];

export function ShotChecklist({files}:{files:FolderMedia[]}){
  const {text:t}=useLanguage();
  const [brief,setBrief]=useState('');
  const requests=brief.split('\n').map(s=>s.trim()).filter(Boolean);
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
      value={brief} onChange={e=>setBrief(e.target.value)}/>
    <ul>{requests.map((q,i)=>{
      const matches=shotCandidates(files,q);
      return <li key={i}><strong><bdi>{q}</bdi></strong> · {matches.length
        ? matches.map(m=><span key={m.index}> <bdi>{m.file}</bdi> ({m.tag?<bdi>{m.tag}</bdi>:t('نام فایل','Filename')}) </span>)
        : t('تطابقی پیدا نشد؛ فیلم‌ها را بررسی کن یا این نما را بگیر.','No match. Check footage or record this shot.')}</li>;
    })}</ul>
  </details>;
}
