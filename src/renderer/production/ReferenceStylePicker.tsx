import { useState } from "react";
import { Check, Layers3, Play, Square } from "lucide-react";
import { referenceStyles, referenceStyle, type ReferenceStyleId } from "../../shared/reference-styles";
import { useLanguage } from "../i18n";
import type { EditorProps } from "./common";
import natural from "../assets/style-samples/natural.webm?url";
import cinematic from "../assets/style-samples/cinematic.webm?url";
import dynamic from "../assets/style-samples/dynamic.webm?url";
import warm from "../assets/style-samples/warm.webm?url";
import naturalPoster from "../assets/style-samples/natural.jpg?url";
import cinematicPoster from "../assets/style-samples/cinematic.jpg?url";
import dynamicPoster from "../assets/style-samples/dynamic.jpg?url";
import warmPoster from "../assets/style-samples/warm.jpg?url";
import kineticReference from "../../../docs/Jarvis_Studio_Research/1000052389_overview.jpg?url";
import cinematicReference from "../../../docs/Jarvis_Studio_Research/1000052391_overview.jpg?url";
import explainerReference from "../../../docs/Jarvis_Studio_Research/1000052394_overview.jpg?url";
import checklistReference from "../../../docs/Jarvis_Studio_Research/1000052395_overview.jpg?url";

// Original local illustrations demonstrate graphic treatments, not the reference
// creator's footage or an exact render of the user's project.
const demos: Record<ReferenceStyleId, {video:string;poster:string;kind:string;reference:string}> = {
  "kinetic-neon-persian": {video:dynamic,poster:dynamicPoster,kind:"kinetic",reference:kineticReference},
  "surreal-cinematic-product": {video:cinematic,poster:cinematicPoster,kind:"cinematic",reference:cinematicReference},
  "expert-explainer-fa": {video:natural,poster:naturalPoster,kind:"explainer",reference:explainerReference},
  "checklist-instruction-fa": {video:warm,poster:warmPoster,kind:"checklist",reference:checklistReference},
};
export function ReferenceStylePicker({input,change}:Pick<EditorProps,"input"|"change">) {
  const {text:t}=useLanguage();
  const selected=referenceStyle(input.referenceStyle);
  const [playing,setPlaying]=useState<ReferenceStyleId|null>(null);
  return <section className="p-panel p-reference-styles">
    <div className="p-toolbar">
      <h2><Layers3 size={20}/>{t("قالب تدوین رو ببین و انتخاب کن","Preview and choose a direction")}</h2>
      <button className="s-button" disabled={!selected} onClick={()=>change({...input,referenceStyle:null})}>{t("بدون قالب مرجع","No reference")}</button>
    </div>
    <p className="p-hint">{t("پیش‌نمایش‌های محلی، نمایش تقریبی زبان گرافیک و حرکت‌اند؛ انتخاب قالب به معنی رندر آماده نیست. اجرای نهایی در Resolve و با نظارت Codex انجام می‌شه.",
      "Local previews illustrate graphic and motion direction, not a finished render. Final editing is supervised in Resolve.")}</p>
    <div className="p-reference-grid">
      {referenceStyles.map(style=>{
        const demo=demos[style.id], active=playing===style.id;
        return <article key={style.id} className={`p-reference-card p-demo-card ${selected?.id===style.id?"selected":""}`}>
          <div className={`p-demo-screen p-demo-${demo.kind} ${active?"is-playing":""}`}>
            {active ? <video src={demo.video} poster={demo.poster} autoPlay loop muted playsInline controls
              aria-label={t(style.title[0],style.title[1])}/> : <img src={demo.poster} alt=""/>}
            <div className="p-demo-graphics" aria-hidden="true">
              <span className="p-demo-mark">{demo.kind==="kinetic"?"Aa":demo.kind==="cinematic"?"✦":demo.kind==="explainer"?"◎":"01"}</span>
              <span className="p-demo-title">{demo.kind==="kinetic"?t("نکتهٔ مهم","Key moment"):demo.kind==="cinematic"?t("نمای محصول","Hero shot"):demo.kind==="explainer"?t("جزئیات","Detail"):t("مرحلهٔ اول","Step one")}</span>
            </div>
          </div>
          <div className="p-demo-actions">
            <button className="s-button" onClick={()=>setPlaying(active?null:style.id)}>{active?<Square size={14}/>:<Play size={14}/>}
              {active?t("توقف","Stop"):t("دیدن نمونه","Play sample")}</button>
          </div>
          <strong>{t(style.title[0],style.title[1])}</strong>
          <small>{t(style.description[0],style.description[1])}</small>
          <details className="p-reference-evidence">
            <summary>{t("دیدن فریم‌های مرجع","View reference frames")}</summary>
            <img src={demo.reference} alt={t("مرور فریم‌های مرجع","Reference frame overview")} loading="lazy"/>
          </details>
          <button className="s-button" aria-pressed={selected?.id===style.id} onClick={()=>change({...input,referenceStyle:style.id,style:style.baseStyle,motion:style.motion})}>
            {selected?.id===style.id && <Check size={16}/>}
            {selected?.id===style.id?t("انتخاب‌شده","Selected"):t("انتخاب قالب","Choose direction")}
          </button>
        </article>;
      })}
    </div>
    {selected && <details className="p-reference-details">
      <summary>{t("جزئیات اجرای قالب","Execution details")}</summary>
      <dl>{[
        [t("روایت","Story"),selected.story],[t("گرافیک","Graphics"),selected.graphics],
        [t("موشن","Motion"),selected.movement],[t("صدا","Sound"),selected.sound],
        [t("رنگ","Color"),selected.color],[t("زیرنویس","Captions"),selected.captions],
        [t("پیش‌نیاز","Requirements"),selected.requirements],
      ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </details>}
  </section>;
}
