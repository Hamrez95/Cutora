import { useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import type { MotionPreset } from '../../shared/motion';
import { useLanguage } from '../i18n';
import { errorText } from '../studio/Primitives';
export function MotionTitle({title,ratio}:{title:string;ratio:'9:16'|'4:5'|'16:9'}){
  const{text:t}=useLanguage();const[preset,setPreset]=useState<MotionPreset>('keyword');const[message,setMessage]=useState('');
  async function save(format:'html'|'setting'){setMessage('');try{if(await window.cutora.exportMotionTitle({title,preset,ratio,seconds:3},format))setMessage(t('قالب ذخیره شد. فایل setting را در Fusion وارد کن و رندر را مرور کن.','Template saved. Import the setting into Fusion and review its render.'));}catch(e){setMessage(errorText(e));}}
  return <section className="s-analysis"><h3><Sparkles size={18}/> {t('عنوان متحرک رایگان','Free motion title')}</h3><p>{t('یک لایهٔ گرافیکی جدا برای داوینچی؛ بدون حساب، اعتبار یا آپلود.','A separate graphic layer for Resolve, without accounts, credits, or uploads.')}</p>
    <label>{t('حال‌وهوای عنوان','Title treatment')}<select value={preset} onChange={e=>setPreset(e.target.value as MotionPreset)}><option value="calm">{t('ساده و نرم','Calm')}</option><option value="keyword">{t('تأکید یاسی','Lilac emphasis')}</option><option value="pop">{t('ورود پاپ','Pop entrance')}</option></select></label>
    <div className="s-analysis-buttons"><button className="s-button" disabled={!title.trim()} onClick={()=>void save('html')}>{t('ذخیرهٔ پیش‌نمایش HTML','Save HTML preview')}</button><button className="s-button s-tinted" disabled={!title.trim()} onClick={()=>void save('setting')}><Download size={16}/>{t('قالب قابل ویرایش Fusion','Editable Fusion template')}</button></div><small>{t('پیش‌نمایش HTML نمونهٔ طراحی است؛ همسانی با رندر داوینچی هنوز باید بررسی شود.','HTML previews demonstrate the design; Resolve render parity still needs verification.')}</small>{message&&<p role="status">{message}</p>}
  </section>;
}
