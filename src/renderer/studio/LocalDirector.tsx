import {useState} from 'react';
import {useLanguage} from '../i18n';
import type {FolderMedia} from '../../shared/studio';
import type {Story} from '../../shared/reel-story';
import {looks,preset,type Look,type Grade} from '../../shared/story-look';
import {applySuggestion,suggestEdit,type DirectorMessage} from '../../shared/director-local';
import {MediaThumb} from './Primitives';
import './director.css';

const sample:Record<Look,string> = {
  natural:'brightness(1.05) contrast(1.02)', 'warm-home':'sepia(.18) brightness(1.1) saturate(1.1)',
  'clean-product':'contrast(1.08) brightness(1.07)', 'low-light-soft':'contrast(.96) brightness(1.24)',
  'cool-cinematic':'contrast(1.1) saturate(.92) hue-rotate(7deg)',
};

export function LocalDirector({drafts,files,context,onChange,messages,setMessages}:{
  messages:DirectorMessage[];setMessages:(messages:DirectorMessage[])=>void;
  drafts:Story[];files:FolderMedia[];context:string;onChange:(drafts:Story[])=>void;
}) {
  const {text:t,locale}=useLanguage();
  const [index,select]=useState(0);
  const [connection,setConnection]=useState<'idle'|'checking'|'offline'|'unconfigured'|'unavailable'|'cleanup-pending'>('idle');
  const [brief,write]=useState('');
  const [reply,respond]=useState<ReturnType<typeof suggestEdit>>();
  const [undo,remember]=useState<{before:Story[];after:Story[];messages:DirectorMessage[]}>();
  const [notice,notify]=useState('');
  const draft=drafts[index], grade=draft.grade;
  const ask=()=>{
    if (brief.trim()) respond(suggestEdit(brief));
  };
  const social=draft.social??{coverFrame:10,caption:'',hashtags:'',description:''};
  const source=files[draft.shots[0]?.source];
  const change=(patch:Partial<Story>)=>{
    const after=drafts.map((d,i)=>i===index?{...d,...patch}:d);
    remember({before:drafts,after,messages});
    onChange(after);
    notify(t('ویرایش شد. پیش‌نمایش تازه بساز.','Edited. Render a new preview.'));
  };
  const adjust=(patch:Partial<Grade>)=>grade&&change({grade:{...grade,...patch}});
  const labels={top:t('بالا','Top'),middle:t('وسط','Middle'),bottom:t('پایین','Bottom')};
  const name=(key:Look)=>locale==='fa'?looks[key].fa:looks[key].en;
  const suggestion=reply?.patch;
  const summary=suggestion && [
    suggestion.grade && name(suggestion.grade.look),
    reply?.deflicker !== undefined && (reply.deflicker ? t('کاهش نوسان نور','Deflicker on') : t('حذف کاهش نوسان نور','Deflicker off')),
    suggestion.pace && (suggestion.pace==='quick'?t('سریع','Quick'):t('آرام','Slow')),
    suggestion.motion && t('گذار محو','Fade'),
    suggestion.speech===false && t('بدون زیرنویس','No subtitles'),
    suggestion.captionPosition && t('گفتار جایگزین برچسب دستی، ','Speech replaces labels, ')+labels[suggestion.captionPosition],
    reply?.scene && t('موشن با برچسب مفهومی','Disclosed illustration')+' · '+reply.scene,
  ].filter(Boolean).join(' / ');
  return <details className="cd-local" dir={locale === "fa" ? "rtl" : "ltr"} open>
    <summary>{t('دستیار تدوین کاتورا','Cutora editing assistant')}</summary>
    <div className="cd-row">
      <bdi>{context}</bdi>
      <select aria-label={t('روایت هدف','Target story')} value={index} onChange={e=>{
        select(+e.target.value);write('');respond(undefined);notify('');remember(undefined);
      }}>{drafts.map((d,i)=><option key={i} value={i}>{i+1} · {d.title}</option>)}</select>
      <small>{t('پیشنهاد محلی · بدون ارسال اطلاعات','Local suggestions · No data sent')}</small>
      <button type="button" className="s-button" disabled={connection==='checking'} onClick={async()=>{
        setConnection('checking');
        try { setConnection(await window.cutora.checkDirector()); }
        catch { setConnection('unavailable'); }
      }}>{t('بررسی اتصال Codex','Check Codex')}</button>
      <small role="status">{{
        idle:t('Codex غیرفعال است','Codex inactive'),
        checking:t('در حال بررسی محلی…','Checking locally…'),
        offline:t('بررسی محلی موفق بود. در نشست جدا حسابی متصل نیست.','Local check passed. The isolated session is signed out.'),
        unconfigured:t('مسیر برنامهٔ Codex تنظیم نشده است.','Codex binary is not configured.'),
        'cleanup-pending':t('پاک‌سازی نشست موقت Codex کامل نشد. تدوین محلی در دسترس است.','Temporary Codex session cleanup is incomplete. Local editing is available.'),
        unavailable:t('سرویس یا نسخهٔ تأییدشده در دسترس نیست.','Verified service unavailable.'),
      }[connection]}</small>
      {undo?.after===drafts && <button type="button" className="s-button" onClick={()=>{
        onChange(undo.before);setMessages(undo.messages);remember(undefined);notify('');
      }}>{t('برگردان','Undo')}</button>}
    </div>
    <div role="log" aria-live="polite" aria-label={t('گفت‌وگوی محلی','Local conversation')}>
      {messages.filter(m=>m.story===index).map((m,i)=><div key={i} className="cd-row">
        <bdi>{m.brief}</bdi><small>{t('اعمال شد', 'Applied')} · <bdi>{m.summary}</bdi></small>
      </div>)}
    </div>
    <div className="cd-row">
      <input dir="auto" maxLength={600} value={brief} aria-label={t('درخواست تدوین','Editing brief')}
        placeholder={t('مثلاً رنگ گرم، محو، زیرنویس بالا، موشن محصول','Warm, fade, top subtitles, product motion')}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();ask();}}}
        onChange={e=>{write(e.target.value.replace(/[\x00-\x1f]/g,' '));respond(undefined);notify('');}}/>
      <button className="s-button" type="button" disabled={!brief.trim()} onClick={ask}>{t('پیشنهاد محلی','Suggest')}</button>
    </div>
    {reply && <div className="cd-row" role="status">{summary||t('رنگ، ریتم، موشن یا جای زیرنویس را مشخص کن.','Try a look, pace, motion or subtitle position.')}
      {summary && <button className="s-button" type="button" onClick={()=>{
        try {
          change(applySuggestion(draft,reply));
          setMessages([...messages,{brief:brief.trim(),summary,story:index}].slice(-12));
          respond(undefined);
          write('');
        }
        catch {
          notify(reply.deflicker !== undefined && !grade && !reply.patch.grade
            ? t('برای کنترل نوسان نور، ابتدا یک تنظیم رنگ انتخاب کن.','Choose a grade before adjusting flicker.')
            : t('لایه‌ها تکراری‌اند یا از سه لایه بیشتر می‌شوند.','Duplicate or too many layers.'));
        }
      }}>{t('اعمال روی این روایت','Apply to this story')}</button>}
    </div>}
    <small role="status">{notice}</small>
    <details>
      <summary>{t('مقایسهٔ رنگ و اصلاح نور','Compare looks and adjust lighting')}</summary>
      <small>{t('نمونهٔ تقریبی روی تصویر بندانگشتی اولین نما. رنگ دقیق را در پیش‌نمایش ویدیو بررسی کن.','Approximation on the first clip thumbnail. Review actual video before approval.')}</small>
      <div className="cd-looks">{([null,...Object.keys(looks)] as (Look|null)[]).map(key=>
        <button key={key??'off'} type="button" aria-pressed={key?grade?.look===key:!grade&&draft.color==='natural'}
          onClick={()=>change({color:'natural',grade:key?preset(key):undefined})}>
          {source && <div style={{filter:key?sample[key]:'none'}}><MediaThumb asset={source} playable={false}/></div>}
          {key?name(key):t('بدون اصلاح','Original')}
        </button>)}</div>
      {grade && <>
        <div className="cd-row">
          <label>{t('نور','Exposure')} {grade.exposure}
            <input type="range" min="-.7" max=".7" step=".01" value={grade.exposure} onChange={e=>adjust({exposure:+e.target.value})}/></label>
          <label>{t('دما','Temperature')} {grade.temperature??'—'}
            <input type="range" min="4500" max="8500" step="50" value={grade.temperature??6500} onChange={e=>adjust({temperature:+e.target.value})}/></label>
          {(['denoise','deflicker','sharpen'] as const).map((key,i)=><label key={key}>
            <input type="checkbox" checked={grade[key]} onChange={e=>adjust({[key]:e.target.checked})}/>
            {[t('نویزگیری','Denoise'),t('کاهش نوسان نور','Deflicker'),t('وضوح','Sharpen')][i]}</label>)}
        </div>
        <label><input type="checkbox" checked={grade.assumeSDR} onChange={e=>adjust({assumeSDR:e.target.checked})}/>
          {t('تأیید می‌کنم ویدیوهای بدون اطلاعات رنگ این روایت SDR هستند.','I confirm untagged clips in this story are SDR.')}</label>
      </>}
    </details>
    <details>
      <summary>{t('جای زیرنویس، کاور و متن انتشار','Caption position, cover and social copy')}</summary>
      <div className="cd-row">
        <label>{t('جای زیرنویس فعال','Active caption position')}
          <select value={draft.captionPosition??'bottom'} onChange={e=>change({captionPosition:e.target.value as Story['captionPosition']})}>
            {Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>{t('فریم کاور از صفر · ۲۵ فریم در ثانیه','Cover frame from zero · 25 fps')}
          <input type="number" min={0} max={4499} value={social.coverFrame}
            onChange={e=>change({social:{...social,coverFrame:+e.target.value}})}/></label>
      </div>
      {(['caption','hashtags','description'] as const).map((key,i)=><label key={key}>
        {[t('کپشن','Caption'),t('هشتگ‌ها','Hashtags'),t('توضیحات','Description')][i]}
        <textarea dir="auto" rows={2} maxLength={2000} value={social[key]}
          onChange={e=>change({social:{...social,[key]:e.target.value}})}/></label>)}
      <small>{t('همراه عنوان روایت در social.json ذخیره می‌شود. انتشار خودکار ندارد.','Saved with the story title in social.json. No publishing.')}</small>
    </details>
  </details>;
}
