import {useEffect,useState} from 'react';
import {suggestAssets} from '../../shared/creative';
import {useLanguage} from '../i18n';
import {Modal} from './Primitives';

export function CreativeShelf(){
  const {text:t}=useLanguage();
  const [open,setOpen]=useState(false);
  const [query,search]=useState('');
  const [id,select]=useState('');
  const [media,setMedia]=useState<{id:string;url:string}>();
  const [error,setError]=useState(false);
  const results=suggestAssets(query);
  const chosen=results.find(a=>a.id===id) ?? results[0];
  const key=open?chosen?.id:undefined;
  const animated=chosen?.animated;
  useEffect(()=>{
    if(!key)return;
    let active=true,url='';
    setError(false);
    setMedia(undefined);
    window.cutora.creativeAsset(key,false).then(bytes=>{
      if(!active||!bytes)return;
      url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:animated?'video/mp4':'image/png'}));
      setMedia({id:key,url});
    }).catch(()=>{if(active)setError(true)});
    return ()=>{active=false;if(url)URL.revokeObjectURL(url)};
  },[key,animated]);
  return <>
    <button className="s-button" type="button" onClick={()=>setOpen(true)}>{t('کتابخانهٔ سه‌بعدی','3D library')}</button>
    {open && <Modal wide title={t('کتابخانهٔ سه‌بعدی','3D library')} onClose={()=>setOpen(false)}>
      <div className="cal-controls">
        <input type="search" aria-label={t('شرح صحنه','Scene brief')} placeholder={t('شرح صحنه یا نام المان','Scene brief or asset')} value={query} onChange={e=>{search(e.target.value);select('')}}/>
        <button type="button" className="s-button" onClick={()=>{search('برنامه‌نویس از طریق API به دیتابیس وصل می‌شود');select('')}}>{t('نمونهٔ API','API example')}</button>
      </div>
      {!chosen ? <p>{t('نتیجه‌ای پیدا نشد','No matches')}</p> : <div className="cal-shelf">
        <div className="cal-list">{results.map(row=><button type="button" key={row.id} className="s-button"
          aria-pressed={chosen.id===row.id} onClick={()=>select(row.id)}>{t(row.title,row.id)} · {t(row.kind,row.animated?'Motion':'3D')}</button>)}</div>
        <div>
          <strong>{t(chosen.title,chosen.id)}</strong>
          {error ? <p role="alert">{t('فایل پیدا نشد یا تغییر کرده است. نصب بستهٔ Cutora-CAL-01 را بررسی کن.','Check your Cutora-CAL-01 installation.')}</p> :
            media?.id===key && media ? (animated ? <video key={key} src={media.url} controls muted playsInline onError={()=>setError(true)}/> :
            <img src={media.url} alt={chosen.title} onError={()=>setError(true)}/>) : <p role="status">{t('در حال بررسی فایل…','Checking file…')}</p>}
          <button type="button" className="s-button" onClick={()=>void window.cutora.creativeAsset(chosen.id,true).catch(()=>setError(true))}>{t('نمایش فایل GLB در پوشه','Reveal GLB')}</button>
        </div>
      </div>}
    </Modal>}
  </>;
}
