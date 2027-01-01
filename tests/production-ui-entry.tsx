import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import { AnalysisPanel } from '../src/renderer/studio/AnalysisPanel';
import { MotionTitle } from '../src/renderer/production/MotionTitle';
import type { FolderMedia } from '../src/shared/studio';
import { StudioApp } from '../src/renderer/studio/StudioApp';
import { MediaBrowser } from '../src/renderer/studio/MediaBrowser';
import { LanguageProvider, useLanguage } from "../src/renderer/i18n";
import ProductionStudio from "../src/renderer/production/ProductionStudio";
import "@fontsource-variable/inter/wght.css";
import "../src/renderer/styles.css";
import "../src/renderer/themes.css";
import "../src/renderer/studio/studio.css";
import "../src/renderer/studio/dark-theme.css";
function Harness() {
  const { setLocale } = useLanguage();
  const [theme, setTheme] = useState("light");
  return (
    <div
      className="studio"
      data-theme={theme}
      style={{ display: "block", padding: 30, minHeight: "100vh" }}
    >
      <button id="english" onClick={() => setLocale("en")}>
        English
      </button>
      <button
        id="dark"
        onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      >
        Theme
      </button>
      {location.search.includes('reel-factory') ? (
        <MediaBrowser desk tagMode onEdit={()=>{}} onHandoff={()=>{}} folder={null} tags={["کاشی‌کاری آزمایشی"]} search="" revision={0}
          onError={(error) => { document.body.dataset.fixtureError = error; }}
          onTag={() => {}} onRename={() => {}} onDelete={async () => false} onTransfer={() => {}} />
      ) : location.search.includes('folder-edit')?<StudioApp/>:location.search.includes('analysis')?<AnalysisHarness/>:<ProductionStudio mode="desk" search="" />}
    </div>
  );
}
function AnalysisHarness(){
  const[asset,setAsset]=useState<FolderMedia|null>(null);const[seek,setSeek]=useState(-1);
  useEffect(()=>{void window.cutora.listFolders().then(f=>window.cutora.listFolderMedia({folderId:f[0].id,search:'',offset:0,limit:10})).then(r=>setAsset(r.items[0]));},[]);
  return <div style={{maxWidth:600}}>{asset&&<AnalysisPanel asset={asset} seek={setSeek} accepted={()=>{}}/>}<output id="seek">{seek}</output><MotionTitle title="عنوان آزمایشی" ratio="9:16"/></div>;
}
createRoot(document.getElementById("root")!).render(
  <LanguageProvider>
    <Harness />
  </LanguageProvider>,
);
