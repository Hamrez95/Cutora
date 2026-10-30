import { useEffect, useState, type FormEvent } from 'react';
import { Clapperboard, FolderPlus, Layers3, X } from 'lucide-react';
import type { ContentProject, ProjectAsset } from '../../shared/contracts';
import { useLanguage } from '../i18n';

export function ProjectsView() {
  const { text: t, number } = useLanguage();
  const [projects, setProjects] = useState<ContentProject[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [assets, setAssets] = useState<ProjectAsset[]>([]);
  const [name, setName] = useState('');
  const [pageName, setPageName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [handoff, setHandoff] = useState<string | null>(null);

  const refresh = async (selectedId?: string | null) => {
    const next = await window.cutora.listProjects();
    setProjects(next);
    const id = selectedId === undefined ? activeId : selectedId;
    const chosen = id && next.some((item) => item.projectId === id) ? id : next[0]?.projectId ?? null;
    setActiveId(chosen);
    setAssets(chosen ? await window.cutora.listProjectAssets(chosen) : []);
  };

    useEffect(() => { void refresh().catch((reason) => setError(reason instanceof Error ? reason.message : t('خواندن پروژه‌ها انجام نشد.', 'Could not load projects.'))); }, []);

  const createProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !pageName.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const created = await window.cutora.createProject(name, pageName);
      setName('');
      setPageName('');
      await refresh(created.projectId);
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('ساخت پروژه انجام نشد.', 'Could not create project.')); }
    finally { setBusy(false); }
  };

  const chooseProject = async (id: string) => {
    setError(null);
    try { setAssets(await window.cutora.listProjectAssets(id)); setActiveId(id); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('رسانه‌های پروژه خوانده نشدند.', 'Could not load project media.')); }
  };

  const removeAsset = async (assetId: string) => {
    if (!activeId || busy) return;
    setBusy(true);
    setError(null);
    try { await window.cutora.removeProjectAsset(activeId, assetId); await refresh(activeId); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('برداشتن رسانه از پروژه انجام نشد.', 'Could not remove media from project.')); }
    finally { setBusy(false); }
  };

  const prepareHandoff = async () => {
    if (!activeId || busy) return;
    setBusy(true);
    setError(null);
    setHandoff(null);
    try {
      const result = await window.cutora.prepareProjectHandoff(activeId);
      if (result.error) setError(result.error);
      else if (result.manifestPath) setHandoff(t(`فهرست ${number(result.assetCount ?? 0)} رسانهٔ تأییدشده ساخته شد. مسیر فایل در پنجرهٔ پوشه باز شده است؛ رسانه‌ها را از مسیرهای داخل فهرست، دستی به DaVinci وارد کنید.`, `A verified list of ${number(result.assetCount ?? 0)} media files is ready. The folder is open; import the listed paths into DaVinci manually.`));
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('تحویل پروژه ساخته نشد.', 'Could not prepare the handoff.')); }
    finally { setBusy(false); }
  };

  const active = projects.find((project) => project.projectId === activeId);

  return <section className="projects-page" aria-labelledby="projects-heading">
    <header className="library-page-heading"><div><p className="section-kicker">{t('چند پروژه، یک کتابخانهٔ رسانه', 'Multiple projects, one media library')}</p><h1 id="projects-heading">{t('پروژه‌های تولید محتوا', 'Content projects')} <span>{number(projects.length)}</span></h1></div></header>
    <p className="projects-intro">{t('هر پروژه را به صفحهٔ خودش وصل کنید و رسانه‌ها را بدون کپی اضافی انتخاب کنید. حذف از فهرست پروژه هیچ فایل اصلی را پاک نمی‌کند.', 'Assign each project to its page and select media without duplicating files. Removing media from a project never deletes the original.')}</p>
    {error && <p className="project-error" role="alert">{error}</p>}
    {handoff && <p className="project-success" role="status">{handoff}</p>}
    <form className="project-create" onSubmit={(event) => void createProject(event)}>
      <label>{t('نام پروژه', 'Project name')}<input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder={t('مثلاً ویدیوی بازسازی آشپزخانه', 'e.g. Kitchen renovation video')} required /></label>
      <label>{t('پیج یا کانال', 'Page or channel')}<input value={pageName} onChange={(event) => setPageName(event.target.value)} maxLength={80} placeholder={t('مثلاً پیج بازسازی', 'e.g. Renovation page')} required /></label>
      <button className="button button--primary" type="submit" disabled={busy || !name.trim() || !pageName.trim()}><FolderPlus size={17} /> {t('ساخت پروژه', 'Create project')}</button>
    </form>
    <div className="projects-layout">
      <div className="project-list" role="list" aria-label={t('پروژه‌ها', 'Projects')}>
        {projects.length === 0 ? <div className="project-empty">{t('اولین پروژه را با نام و پیج آن بسازید.', 'Create your first project and assign it to a page.')}</div> : projects.map((project) =>
          <button key={project.projectId} className={`project-card${project.projectId === activeId ? ' is-active' : ''}`} type="button" onClick={() => void chooseProject(project.projectId)} aria-current={project.projectId === activeId ? 'true' : undefined}>
            <span className="project-card-icon"><Clapperboard size={20} /></span><span><strong dir="auto">{project.name}</strong><small dir="auto">{project.pageName} · {number(project.assetCount)} {t('رسانه', 'media files')}</small></span>
          </button>)}
      </div>
      <div className="project-detail">
        {active ? <><div className="project-detail-heading"><Layers3 size={19} /><div><strong>{active.name}</strong><span>{active.pageName}</span></div></div>
          <button className="button button--outline button--small" type="button" disabled={busy || assets.length === 0} onClick={() => void prepareHandoff()}>{t('آماده‌سازی فهرست برای DaVinci', 'Prepare DaVinci handoff')}</button>
          {assets.length === 0 ? <p className="project-empty">{t('هنوز رسانه‌ای برای این پروژه انتخاب نشده است. از کتابخانه چند کلیپ انتخاب کنید و «افزودن به پروژه» را بزنید.', 'No media selected yet. Choose clips in the library and add them to this project.')}</p> :
            <ul className="project-assets">{assets.map((asset) => <li key={asset.assetId}><Clapperboard size={16} /><span><strong dir="auto">{asset.fileName || t('رسانهٔ بدون نام', 'Unnamed media')}</strong><small>{asset.mediaKind} · {number(asset.sizeBytes / 1024 / 1024, { maximumFractionDigits: 1 })} {t('مگابایت', 'MB')}</small></span><button className="icon-button" type="button" aria-label={t(`برداشتن ${asset.fileName} از پروژه`, `Remove ${asset.fileName} from project`)} title={t('برداشتن از فهرست پروژه؛ فایل اصلی حفظ می‌شود', 'Remove from project; the original file remains untouched')} onClick={() => void removeAsset(asset.assetId)} disabled={busy}><X size={16} /></button></li>)}</ul>}
        </> : <p className="project-empty">{t('پروژه‌ای برای نمایش وجود ندارد.', 'No project to display.')}</p>}
      </div>
    </div>
  </section>;
}
