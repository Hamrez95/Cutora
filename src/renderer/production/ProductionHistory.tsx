import { useEffect, useState } from "react";
import { FolderOpen, History, RotateCcw } from "lucide-react";
import type { Production, ProductionHistoryEntry } from "../../shared/production";
import { useLanguage } from "../i18n";

export function ProductionHistory({doc,busy,restore}:{doc:Production;busy:boolean;restore:(version:number)=>void}) {
  const {text:t,locale,number}=useLanguage();
  const [entries,setEntries]=useState<ProductionHistoryEntry[]>([]);
  const [error,setError]=useState("");
  const [open,setOpen]=useState(false);
  useEffect(()=>{
    if(!open) return;
    let active=true;
    window.cutora.productionHistory(doc.id).then(x=>{if(active){setEntries(x);setError("");}})
      .catch(e=>active && setError(String(e)));
    return ()=>{active=false;};
  },[doc.id,doc.version,open]);
  return <section className="p-workspace-bar">
    <button className="s-button" disabled={busy} onClick={()=>void window.cutora.revealProduction(doc.id).catch(e=>setError(String(e)))}>
      <FolderOpen size={17}/>{t("پوشهٔ این پروژه","Project folder")}
    </button>
    <button className="s-button" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <History size={17}/>{t("تاریخچه و بازگشت","History & restore")}
    </button>
    {error && <p role="alert" className="p-error">{error}</p>}
    {open && <div className="p-history-list">
      <p className="p-hint">{t("بازگشت، نسخهٔ تازه می‌سازد؛ فایل‌های قبلی حذف نمی‌شن.","Restore creates a new revision; previous files are retained.")}</p>
      {!entries.length && !error && <p>{t("هنوز نسخهٔ قبلی ثبت نشده.","No previous snapshots yet.")}</p>}
      {entries.map(e=><div key={e.version}>
        <span>{t("نسخه","Version")} {number(e.version)} · {new Intl.DateTimeFormat(locale==="fa"?"fa-IR":"en-US",{dateStyle:"medium",timeStyle:"short"}).format(new Date(e.savedAt))}</span>
        <button className="s-button" disabled={busy} onClick={()=>restore(e.version)}><RotateCcw size={15}/>{t("بازگردانی","Restore")}</button>
      </div>)}
    </div>}
  </section>;
}
