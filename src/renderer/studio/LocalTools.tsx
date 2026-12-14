import { useState } from 'react';
import { Cable, RefreshCw } from 'lucide-react';
import type { ResolveCapability } from '../../shared/analysis';
import { useLanguage } from '../i18n';
import { errorText } from './Primitives';
export function LocalTools(){
  const {text:t,number}=useLanguage();const[busy,setBusy]=useState(false);const[value,setValue]=useState<ResolveCapability|null>(null);const[error,setError]=useState('');
  async function check(){setBusy(true);setError('');try{setValue(await window.cutora.probeResolveCapabilities());}catch(e){setError(errorText(e));}finally{setBusy(false);}}
  return <section className="s-analysis"><h3><Cable size={18}/> {t('ابزارهای محلی و رایگان','Free local tools')}</h3>
    <p>{t('بررسی نماها در پیش‌نمایش فیلم‌هاست. پیشنهاد تگ به مدل تصویری محلی نیاز دارد. هیچ سرویس اعتباری فعال نیست.','Shot analysis is in each clip preview. Tag suggestions require a local vision model. No paid service is enabled.')}</p>
    <button className="s-button s-tinted" disabled={busy} onClick={()=>void check()}><RefreshCw size={16}/>{busy?t('بررسی ابزار رسمی…','Checking official tools…'):t('بررسی ارتباط با داوینچی','Check Resolve connection')}</button>
    {error&&<p role="alert">{error}</p>}
    {value&&<div role="status"><p>{value.installed?t('ابزار رسمی پیدا شد','Official tool found'):t('ابزار رسمی پیدا نشد','Official tool not found')} · {number(value.tools.length)} {t('ابزار معرفی‌شده','advertised tools')}</p>
      <p>{t('فقط وضعیت خوانده می‌شود؛ برنامه باز یا پروژه‌ای تغییر داده نمی‌شود.','Reads status only; does not launch Resolve or change a project.')}</p>
      <pre dir="auto" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',font:'inherit'}}>{value.statusText}</pre>
      <small>{t('وجود ابزار به معنی انجام تدوین نیست. پاسخ وضعیت بالا ملاک دسترسی فعلی است.','Tool availability does not mean an edit has run. The response above describes current access.')}</small></div>}
  </section>;
}
