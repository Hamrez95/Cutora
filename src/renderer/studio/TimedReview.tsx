import { useState } from 'react';
import type { SpeechReview, ReviewNote } from '../../shared/studio';
import { suggestMoment } from '../../shared/director-local';
import { useLanguage } from '../i18n';
import { errorText } from './Primitives';

type Props = {
  review: SpeechReview & {id:string; index:number; texts:string[]};
  frame: number;
  cuts: number[];
  disabled: boolean;
  update: (patch:{notes?:ReviewNote[]; clicks?:number[]; texts?:string[]; edited?:boolean})=>void;
  onError: (value:string)=>void;
  recut?: (frame?:number)=>void;
};

export function TimedReview({review,frame,cuts,disabled,update,onError,recut}:Props) {
  const {text:t,number} = useLanguage();
  const notes = review.notes ?? [];
  const recent = notes[notes.length - 1];
  const [time,setTime] = useState(recent?.frame ?? frame);
  const [text,setText] = useState('');
  const [selected,setSelected] = useState<ReviewNote | undefined>(recent);
  const [busy,setBusy] = useState(false);
  const cue = review.cues.findIndex(c=>c.startMs<=time*40 && c.endMs>time*40);
  const proposal = selected && suggestMoment(selected.text,time,{
    ...review,cues:review.cues.map((c,i)=>({...c,text:review.texts[i]}))
  },cuts);
  const save = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const note = {frame:time,text:text.trim()};
      const saved = await window.cutora.saveReviewNote(review.id,review.index,review.hash,note);
      update({notes:saved});
      setSelected(note);
      setText('');
    } catch (error) {onError(errorText(error));}
    finally {setBusy(false);}
  };
  return <section className="s-timed-review">
    <div className="cd-row">
      <strong>{t('نظر روی این لحظه','Comment on this moment')}</strong>
      <bdi>{(time/25).toFixed(2)} s</bdi>
      {cue>=0 && <span dir="auto">{review.texts[cue]}</span>}
    </div>
    <input dir="auto" value={text} maxLength={400} disabled={busy||disabled}
      aria-label={t('نظر برای دستیار','Comment for assistant')}
      placeholder={t('مثلاً کل ویدیو رو دوباره برش بزن یا اینجا صدای تق بذار','Recut the whole video or add a click here')}
      onChange={e=>{
        setText(e.target.value);
        setSelected(undefined);
        setTime(frame);
      }}/>
    <div className="cd-row">
      <button className="s-button" disabled={busy||disabled||!text.trim()} onClick={()=>void save()}>
        {t('ثبت نظر و بررسی پیشنهاد','Save comment and review suggestion')}
      </button>
      {notes.length>0 && <select aria-label={t('نظرهای این نسخه','Comments on this version')}
        value={selected ? notes.findIndex(n=>n.frame===time&&n.text===selected.text) : -1} disabled={disabled||busy}
        onChange={e=>{
          const note=notes[Number(e.target.value)];
          setSelected(note);
          setTime(note?.frame??frame);
        }}>
        <option value={-1}>{t('نظرهای قبلی','Previous comments')} · {number(notes.length)}</option>
        {notes.map((n,i)=><option key={i} value={i}>{(n.frame/25).toFixed(2)} · {n.text}</option>)}
      </select>}
    </div>
    {selected && <div className="cd-row" role="status">
      <bdi>{selected.text}</bdi>
      {recut && /کات|برش|تدوین مجدد|recut/i.test(selected.text) ? <button className="s-button"
        disabled={disabled||busy} onClick={()=>recut(/کل|همه|کات[‌ ]?ها|برش[‌ ]?ها|دوباره|مجدد|whole|all cuts/i.test(selected.text) ? undefined : time)}>
        {t('پیشنهاد برش تازه','Suggest new cuts')}
      </button> : proposal ? <>
        <span>{proposal.value ?? (t('تعداد افکت‌های تق','Clicks')+' '+number(proposal.clicks?.length??0))}</span>
        <button className="s-button" disabled={disabled||busy} onClick={()=>{
          if (proposal.cue !== undefined && proposal.value) {
            const texts=[...review.texts];
            texts[proposal.cue]=proposal.value;
            update({texts,edited:true});
          } else if (proposal.clicks) update({clicks:proposal.clicks,edited:true});
          setSelected(undefined);
        }}>{t('افزودن به اصلاحات','Stage change')}</button>
      </> : <small>{t('نظر ذخیره شد. برای پیشنهاد خودکار، اصلاح کلمه یا صدای تق را مشخص کن.','Comment saved. Specify a word replacement or a click for a suggestion.')}</small>}
    </div>}
    {review.fusion && <div className="cd-row">
      <button className="s-button" disabled={disabled||busy||(!review.clicks?.some(f=>Math.abs(f-time)<5) &&
        (time>review.frames-5 || (review.clicks?.length??0)>=64))}
        onClick={()=>{
          const existing=review.clicks??[];
          const near=existing.some(f=>Math.abs(f-time)<5);
          update({clicks:near?existing.filter(f=>Math.abs(f-time)>=5):[...existing,time].sort((a,b)=>a-b),edited:true});
        }}>{review.clicks?.some(f=>Math.abs(f-time)<5)?t('حذف تق این لحظه','Remove click here'):t('تق در این لحظه','Click here')}</button>
      {cuts.length>1 && <button className="s-button" disabled={disabled||busy}
        onClick={()=>update({clicks:cuts.slice(1),edited:true})}>
        {t('تق بین همهٔ نماها','Click between all shots')}
      </button>}
      {!!review.clicks?.length && <button className="s-button" disabled={disabled||busy}
        onClick={()=>update({clicks:[],edited:true})}>{t('حذف تق‌ها','Remove clicks')}</button>}
      <small>{t('افکت تق','Clicks')} · {number(review.clicks?.length??0)}</small>
    </div>}
  </section>;
}
