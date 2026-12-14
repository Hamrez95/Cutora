import { useEffect, useState } from 'react';
import { Download, ScanEye, Square, Tag, Upload } from 'lucide-react';
import type { MediaAnalysis, LocalVisionStatus } from '../../shared/analysis';
import type { FolderMedia } from '../../shared/studio';
import { useLanguage } from '../i18n';
import { errorText } from './Primitives';
import './analysis.css';

export function AnalysisPanel({ asset, seek, accepted }: { asset: FolderMedia; seek: (seconds: number) => void; accepted: (tag: string) => void }) {
  const { text: t, number } = useLanguage();
  const [open, setOpen] = useState(false);
  const [doc, setDoc] = useState<MediaAnalysis | null>(null);
  const [vision, setVision] = useState<LocalVisionStatus | null>(null);
  const [model, setModel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [adding, setAdding] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    let active = true;
    window.cutora.getMediaAnalysis(asset.assetId).then(v => { if(active)setDoc(v); }).catch(e=>{if(active)setError(errorText(e));});
    return () => { active=false; };
  }, [asset.assetId, open]);
  useEffect(() => window.cutora.onStudioProgress(p=>{if(p.kind==='analysis' && p.message)setMessage(p.message);}), []);
  async function run() {
    setError('');setBusy(true);
    try { setDoc(await window.cutora.analyzeMedia(asset.folderId,asset.assetId,model||null)); }
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  async function connect() { setError('');try{setVision(await window.cutora.localVisionStatus());}catch(e){setError(errorText(e));} }
  async function add(tag: string) {
    setAdding(tag);setError('');
    try{await window.cutora.addAssetLabel(asset.assetId,tag,'topic');accepted(tag);window.dispatchEvent(new Event('cutora:labels-updated'));}
    catch(e){setError(errorText(e));}finally{setAdding(null);}
  }
  const time=(n:number)=>`${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,'0')}`;
  return <section className="s-analysis" aria-label={t('بررسی محلی محتوا','Local content analysis')}>
    <button className="s-button s-tinted" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><ScanEye size={18}/>{t('لحظه‌های فیلم رو پیدا کن','Explore this clip')}</button>
    {open&&<div className="s-analysis-body">
      <p>{t('رایگان و روی همین سیستم. مرز نماها و چند فریم شاهد ذخیره می‌شوند؛ اصل فایل دست نمی‌خورد.','Free, on this computer. Saves shot boundaries and sampled frames; keeps your original.')}</p>
      <label>{t('نوع بررسی','Analysis mode')}<select value={model} disabled={busy} onChange={e=>setModel(e.target.value)}><option value="">{t('فقط نماها و فریم‌های شاهد','Shots and sampled frames')}</option>{vision?.models.map(m=><option key={m} value={m}>{m}</option>)}</select></label>
      <button className="s-button s-quiet" disabled={busy} onClick={()=>void connect()}>{t('بررسی مدل تصویری محلی','Check local vision models')}</button>
      {vision&&<small role="status">{vision.available?t('مدل تصویری محلی آماده است. پیشنهادها را مرور کن.','Local vision is ready. Review its suggestions.'):t('مدل محلی آماده نیست. Ollama و یک مدل تصویریِ دانلودشده لازم است؛ فایل‌ها به سرویس ابری فرستاده نمی‌شوند.','Local vision is unavailable. Ollama with downloaded vision weights is required; no cloud model is used.')}</small>}
      <div className="s-analysis-buttons"><button className="s-button s-primary" disabled={busy} onClick={()=>void run()}>{busy?t('در حال بررسی…','Analyzing…'):doc?t('دوباره بررسی کن','Analyze again'):t('شروع بررسی','Analyze clip')}</button>{busy&&<button className="s-button" onClick={()=>void window.cutora.cancelMediaAnalysis().catch(e=>setError(errorText(e)))}><Square size={14}/>{t('توقف','Stop')}</button>}</div>
      {busy&&<p role="status">{message||t('در حال بررسی هویت فایل…','Checking file identity…')}</p>}
      {error&&<p className="s-analysis-error" role="alert">{error}</p>}
      {doc&&<>
        <p>{number(doc.cuts.length)} {t('تغییر نما','shot changes')} · {number(doc.samples.length)} {t('فریم نمونه؛ این بررسی پخش کامل فیلم نیست.','sampled frames; this is not a full viewing.')}</p>
        <div className="s-analysis-cuts">{[0,...doc.cuts].map(s=><button key={s} className="s-button" dir="ltr" onClick={()=>seek(s)}>{time(s)}</button>)}</div>
        <div className="s-analysis-samples">{doc.samples.map((s,i)=><article key={i}>
          <button className="s-analysis-frame" onClick={()=>seek(s.seconds)} aria-label={t('رفتن به این لحظه','Seek to this moment')}><img src={s.thumbnail} alt={t('فریم شاهد در','Sampled frame at')+' '+time(s.seconds)}/><span dir="ltr">{time(s.seconds)}</span></button>
          {s.description&&<p dir="auto">{s.description}</p>}
          <div className="s-tags-line">{s.tags.map(tag=><button key={tag} disabled={adding!==null||asset.labels.some(l=>l.kind==='topic'&&l.name===tag)} onClick={()=>void add(tag)}><Tag size={12}/>{tag} · {asset.labels.some(l=>l.name===tag)?t('ثبت شد','Added'):t('تأیید تگ','Accept tag')}</button>)}</div>
        </article>)}</div>
        {doc.model&&<small>{t('شرح و تگ‌ها پیشنهاد مدل‌اند؛ ممکن است اشتباه کنند. فقط تگ‌هایی که تأیید می‌کنی به فایل اضافه می‌شوند.','Descriptions and tags are model suggestions and may be wrong. Only accepted tags are applied.')}</small>}
        <div className="s-analysis-buttons"><button className="s-button" disabled={busy} onClick={()=>void window.cutora.exportMediaAnalysis(asset.assetId).catch(e=>setError(errorText(e)))}><Download size={15}/>{t('ذخیرهٔ شات‌لیست','Export shot list')}</button>
          <button className="s-button" disabled={busy} onClick={()=>void window.cutora.importMediaCaptions(asset.assetId).then(setDoc).catch(e=>setError(errorText(e)))}><Upload size={15}/>{t('واردکردن زیرنویس SRT','Import SRT captions')}</button>
          {doc.transcript&&<button className="s-button" disabled={busy} onClick={()=>void window.cutora.exportMediaAnalysis(asset.assetId,'srt').catch(e=>setError(errorText(e)))}>{t('خروجی زیرنویس برای داوینچی','Export captions for Resolve')}</button>}
        </div>
        {doc.transcript&&<p>{t('زیرنویس واردشده ذخیره است؛ متن و زمان‌بندی را پیش از انتشار مرور کن.','Imported captions saved. Review wording and timing before publishing.')}</p>}
      </>}
    </div>}
  </section>;
}
