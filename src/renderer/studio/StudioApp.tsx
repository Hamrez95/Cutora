import { renamedFileName, splitFileName } from './file-name';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Clapperboard,
  CalendarDays,
  Check,
  CheckCheck,
  Clock3,
  Copy,
  Folder,
  FolderInput,
  Link2,
  LoaderCircle,
  Moon,
  MoreVertical,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import type { AppSnapshot, LibraryLabel } from '../../shared/contracts';
import type {
  FolderColor,
  FolderLibrary,
  FolderMedia,
  FolderTransferPlan,
  StudioProgress,
} from '../../shared/studio';
import { useLanguage } from '../i18n';
import { CategoryPicker } from '../screens/CategoryPicker';
import { CoverArt, errorText, FilmLogo, MediaThumb, Modal, StudioFeedback } from './Primitives';
import { MediaBrowser } from './MediaBrowser';
import { LocalTools } from './LocalTools';
import './studio.css';
import './dark-theme.css';

const ProductionStudio = lazy(() => import('../production/ProductionStudio'));
const LegacyApp = lazy(() => import('../screens/App').then((m) => ({ default: m.App })));
type Screen = 'home' | 'library' | 'tags' | 'jobs' | 'production' | 'calendar';
const colors: FolderColor[] = ['lavender', 'mint', 'peach'];
export function StudioApp() {
  const { text: t, locale, setLocale, number } = useLanguage();
  const [screen, setScreenState] = useState<Screen>('home');
  const setScreen = (next:Screen) => {
    const waits:Promise<void>[]=[];
    window.dispatchEvent(new CustomEvent('cutora:before-navigation',{detail:{waits}}));
    void Promise.all(waits).then(()=>setScreenState(next)).catch(e=>setError(String(e)));
  };
  const [folders, setFolders] = useState<FolderLibrary[]>([]);
  const [planning,setPlanning] = useState(false);
  const [handoff,setHandoff] = useState<{sources:FolderMedia[]; tags:string[]}>();
  const openDesk = (sources?: FolderMedia[], storyTags:string[] = []) => {
    setPlanning(!!sources && storyTags.length !== 2);
    setHandoff(sources ? {sources, tags:storyTags} : undefined);
    setSearch('');
    setScreen('production');
  };
  const [folder, setFolder] = useState<FolderLibrary | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [labels, setLabels] = useState<LibraryLabel[]>([]);
  const [recent, setRecent] = useState<FolderMedia[]>([]);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('cutora-studio-theme') || 'light');
  const [reduced, setReduced] = useState(
    () => localStorage.getItem('cutora-studio-motion') === 'reduced',
  );
  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('cutora-studio-profile') || '{"name":"","avatar":"🎬"}',
      ) as { name: string; avatar: string };
    } catch {
      return { name: '', avatar: '🎬' };
    }
  });
  const [dialog, setDialog] = useState<
    'create' | 'settings' | 'profile' | 'tag-create' | 'import' | 'folder-edit' | null
  >(null);
  const [editingFolder, setEditingFolder] = useState<FolderLibrary | null>(null);
  const [newRoot, setNewRoot] = useState('');
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<FolderColor>('lavender');
  const [newTag, setNewTag] = useState('');
  const [tagAsset, setTagAsset] = useState<FolderMedia | null>(null);
  const [renameAsset, setRenameAsset] = useState<FolderMedia | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [transfer, setTransfer] = useState<{
    assets: FolderMedia[];
    mode: 'copy' | 'move' | 'export';
  } | null>(null);
  const [destinationId, setDestinationId] = useState('');
  const [plan, setPlan] = useState<FolderTransferPlan | null>(null);
  const [jobs, setJobs] = useState<StudioProgress[]>([]);
  const [advanced, setAdvanced] = useState(false);
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [started, setStarted] = useState(false);
  const [estimated, setEstimated] = useState('');
  const clocks = useRef(new Map<string, { at: number; bytes: number }>());
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 220);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    document.documentElement.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
    localStorage.setItem('cutora-studio-theme', theme);
  }, [theme, advanced]);
  useEffect(() => {
    localStorage.setItem('cutora-studio-motion', reduced ? 'reduced' : 'full');
  }, [reduced]);
  useEffect(() => {
    localStorage.setItem('cutora-studio-profile', JSON.stringify(profile));
  }, [profile]);
  const refresh = useCallback(async () => {
    const results = await Promise.allSettled([
      window.cutora.listFolders(),
      window.cutora.listLibraryLabels(),
      window.cutora.listFolderMedia({ search: '', offset: 0, limit: 4 }),
      window.cutora.getSnapshot(),
    ]);
    if (results[0].status === 'fulfilled') {
      setFolders(results[0].value);
      setFolder((current) =>
        current
          ? results[0].status === 'fulfilled'
            ? (results[0].value.find((f) => f.id === current.id) ?? null)
            : current
          : null,
      );
    } else setError(errorText(results[0].reason));
    if (results[1].status === 'fulfilled') setLabels(results[1].value);
    if (results[2].status === 'fulfilled') setRecent(results[2].value.items);
    if (results[3].status === 'fulfilled') setSnapshot(results[3].value);
    setStarted(true);
  }, []);
  const changed = useCallback(() => {
    setRevision((v) => v + 1);
    void refresh();
  }, [refresh]);
  useEffect(()=>{ window.addEventListener('cutora:labels-updated',changed);return ()=>window.removeEventListener('cutora:labels-updated',changed);},[changed]);
  useEffect(() => {
    void refresh();
    void window.cutora
      .listStudioJobs()
      .then(setJobs)
      .catch((e) => setError(errorText(e)));
    const off = window.cutora.onSnapshotChanged((s) => {
      setSnapshot(s);
      changed();
    });
    return off;
  }, [refresh, changed]);
  useEffect(() => {
    const update = (p: StudioProgress) => {
      setJobs((current) => [p, ...current.filter((j) => j.id !== p.id)].slice(0, 30));
      if (['completed', 'cancelled', 'failed', 'needs-review'].includes(p.phase)) {
        if (p.message) setNotice(p.message);
        changed();
      }
    };
    const a = window.cutora.onStudioProgress(update);
    const normalize = (
      title: string,
      p: {
        jobId: string;
        phase: string;
        bytesDone: number;
        totalBytes: number | null;
        filesDone: number;
        filesTotal: number | null;
        message?: string;
      },
    ) =>
      update({
        kind: 'legacy',
        id: p.jobId,
        title,
        phase: (['copying', 'completed', 'cancelled', 'failed'].includes(p.phase)
          ? p.phase
          : p.phase === 'completed-with-errors'
            ? 'needs-review'
            : 'scanning') as StudioProgress['phase'],
        bytesDone: p.bytesDone,
        totalBytes: p.totalBytes,
        filesDone: p.filesDone,
        filesTotal: p.filesTotal,
        message: p.message,
      });
    const b = window.cutora.onImportProgress((p) =>
      normalize(t('ورود فیلم‌ها', 'Importing media'), p),
    );
    const c = window.cutora.onTransferProgress((p) =>
      normalize(t('کپی فایل‌ها', 'Copying files'), p),
    );
    const d = window.cutora.onBackupProgress((p) => normalize(t('پشتیبان‌گیری', 'Backing up'), p));
    return () => {
      a();
      b();
      c();
      d();
    };
  }, [changed, locale]);
  const active = jobs.find((j) => ['copying', 'scanning', 'verifying'].includes(j.phase));
  useEffect(() => {
    if (!active) {
      setEstimated('');
      return;
    }
    let clock = clocks.current.get(active.id);
    if (!clock) {
      clock = { at: Date.now(), bytes: active.bytesDone };
      clocks.current.set(active.id, clock);
    }
    const elapsed = (Date.now() - clock.at) / 1000;
    const rate = (active.bytesDone - clock.bytes) / elapsed;
    setEstimated(
      active.phase === 'copying' && active.totalBytes && elapsed > 3 && rate > 0
        ? t(
            `حدود ${number(Math.max(1, Math.ceil((active.totalBytes - active.bytesDone) / rate / 60)))} دقیقه مونده`,
            `About ${Math.max(1, Math.ceil((active.totalBytes - active.bytesDone) / rate / 60))} min left`,
          )
        : '',
    );
  }, [active?.id, active?.bytesDone, active?.phase, locale]);
  const action = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const openCreate = (name = '') => {
    setNewName(name);
    setNewColor(colors[folders.length % 3]);
    setDialog('create');
  };
  const openCameraImport = () => {
    setError('');
    setDestinationId(folders[0]?.id || '');
    setPlan(null);
    setDialog('import');
  };
  const openTransfer = (assets: FolderMedia[], mode: 'copy' | 'move' | 'export') => {
    setTransfer({ assets, mode });
    setPlan(null);
    setDestinationId(folders.find((f) => !assets.some((a) => a.folderId === f.id))?.id || '');
  };
  const prepare = () =>
    action(async () => {
      if (!transfer) return;
      const folderIds = new Set(transfer.assets.map((a) => a.folderId));
      const source = folderIds.size === 1 ? transfer.assets[0].folderId : null;
      const result = await window.cutora.previewFolderTransfer(
        source,
        transfer.mode === 'export' ? null : destinationId,
        transfer.assets.map((a) => a.assetId),
        transfer.mode,
      );
      if (result) setPlan(result);
    });
  const closeDialog = () => {
    if (!busy) {
      setDialog(null);
      setError('');
    }
  };
  if (advanced)
    return (
      <>
        <Suspense fallback={<div className="s-empty">{t('دارم بازش می‌کنم…', 'Opening…')}</div>}>
          <LegacyApp />
        </Suspense>
        <button
          className="s-return-studio"
          onClick={() => {
            setAdvanced(false);
            changed();
          }}
        >
          <ArrowRight size={18} />
          {t('برگشت به کتابخانه‌های من', 'Back to my libraries')}
        </button>
      </>
    );
  return (
    <StudioFeedback.Provider value={error}>
      <div className="studio" data-theme={theme} data-motion={reduced ? 'reduced' : 'full'}>
        <aside className="s-sidebar">
          <button
            className="s-brand"
            onClick={() => {
              setScreen('home');
              setSearch('');
            }}
            aria-label="Cutora"
          >
            <FilmLogo />
            <strong>{t('کاتورا', 'Cutora')}</strong>
          </button>
          <nav aria-label={t('منوی اصلی', 'Main menu')}>
            <button
              className={screen === 'home' || screen === 'library' ? 'selected' : ''}
              onClick={() => {
                setScreen('home');
                setSearch('');
              }}
            >
              <Folder size={24} />
              {t('کتابخانه‌ها', 'Libraries')}
            </button>
            <button
              className={screen === 'tags' ? 'selected' : ''}
              onClick={() => {
                setScreen('tags');
                setFolder(null);
                setSearch('');
              }}
            >
              <Tag size={24} />
              {t('تگ‌ها', 'Tags')}
            </button>
            <button
              className={screen === 'jobs' ? 'selected' : ''}
              onClick={() => setScreen('jobs')}
            >
              <CheckCheck size={24} />
              {t('کپی و انتقال', 'Copies and transfers')}
              {active && <i className="s-dot" />}
            </button>
            <button className={screen === 'production' ? 'selected' : ''} onClick={() => openDesk()}><Clapperboard size={24}/>{t('میز محتوا', 'Content desk')}</button>
            <button className={screen === 'calendar' ? 'selected' : ''} onClick={() => { setScreen('calendar'); setSearch(''); }}><CalendarDays size={24}/>{t('تقویم انتشار', 'Release calendar')}</button>
          </nav>
          <button className="s-settings-link" onClick={() => setDialog('settings')}>
            <Settings size={24} />
            {t('تنظیمات', 'Settings')}
          </button>
        </aside>
        <main className="s-main">
          <div className="s-topbar">
            <label className="s-search">
              <Search size={21} />
              <input
                maxLength={120}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={screen==='production' ? t('جست‌وجوی ویدیو برای تدوین…','Find a video to edit…') : t('توی کتابخانه‌ها بگرد…', 'Search your libraries…')}
                aria-label={t('جست‌وجو', 'Search')}
              />
              {search && (
                <button
                  className="s-icon"
                  aria-label={t('پاک‌کردن جست‌وجو', 'Clear search')}
                  onClick={() => setSearch('')}
                >
                  <X size={16} />
                </button>
              )}
            </label>
            <button
              className="s-theme-toggle"
              aria-label={t('تغییر تم', 'Toggle theme')}
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            >
              {theme === 'light' ? <Moon size={19} fill="currentColor" /> : <Sun size={19} />}
              <span />
            </button>
            <button
              className="s-avatar"
              title={t('پروفایل من', 'My profile')}
              aria-label={t('پروفایل من', 'My profile')}
              onClick={() => setDialog('profile')}
            >
              {profile.avatar}
            </button>
          </div>
          {active && (
            <section
              className="s-global-progress"
              aria-label={t('پیشرفت کپی و بررسی', 'Copy and verification progress')}
            >
              <div>
                <LoaderCircle size={17} className="s-spin" />
                <strong>{active.title}</strong>
                <span>
                  {active.phase === 'verifying'
                    ? t('دارم سالم بودن کپی رو بررسی می‌کنم…', 'Verifying the copy…')
                    : active.phase === 'scanning'
                      ? t('دارم فایل‌ها رو می‌خونم…', 'Reading your files…')
                      : estimated || t('دارم کپی می‌کنم…', 'Copying…')}
                </span>
                <span className="s-spacer" />
                <b>
                  {active.totalBytes
                    ? number(
                        Math.min(100, Math.floor((active.bytesDone / active.totalBytes) * 100)),
                      ) + '٪'
                    : number(active.filesDone) + ' ' + t('فایل', 'files')}
                </b>
                <button
                  className="s-icon"
                  aria-label={t('دیدن کارها', 'View activity')}
                  onClick={() => setScreen('jobs')}
                >
                  <MoreVertical size={18} />
                </button>
              </div>
              <progress
                max={active.totalBytes || undefined}
                value={active.totalBytes ? active.bytesDone : undefined}
              />
            </section>
          )}
          {error && (
            <div className="s-alert" role="alert">
              <span>{error}</span>
              <button
                className="s-icon"
                aria-label={t('بستن پیام', 'Dismiss')}
                onClick={() => setError('')}
              >
                <X size={17} />
              </button>
            </div>
          )}
          {notice && (
            <div className="s-toast" role="status">
              <Check size={18} />
              <span>{notice}</span>
              <button
                className="s-icon"
                aria-label={t('بستن پیام', 'Dismiss')}
                onClick={() => setNotice('')}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <div
            key={screen}
            className={`s-content ${screen === 'library' || screen === 'tags' || (screen === 'production' && !planning) ? 's-content--browser' : ''}`}
          >
            {screen === 'production' && <div className="s-desk-header">
              <h1>{t('میز محتوا','Content desk')}</h1>
              <button className="s-button" onClick={()=>{setHandoff(undefined);setPlanning(!planning);}}>
                {planning ? t('بازگشت به تدوین','Back to editing') : t('پروژه‌ها و ادامهٔ تدوین','Projects & resume')}
              </button>
            </div>}
            {((screen === 'production' && planning) || screen === 'calendar') && <Suspense fallback={<p>{t('در حال آماده‌شدن…','Loading…')}</p>}>
              <ProductionStudio mode={screen === 'calendar' ? 'calendar' : 'desk'} search={debouncedSearch} onQuickStart={()=>openDesk()} initialSources={handoff} onSourcesUsed={()=>setHandoff(undefined)}/>
            </Suspense>}
            {screen !== 'production' && screen !== 'calendar' && <header className="s-page-heading">
              <div>
                {screen === 'library' && (
                  <button
                    className="s-breadcrumb"
                    onClick={() => {
                      setScreen('home');
                      setSearch('');
                    }}
                  >
                    {t('کتابخانه‌ها', 'Libraries')} /{' '}
                    {folder?.name || t('همه ویدئوها', 'All videos')}
                  </button>
                )}
                <h1>
                  {screen === 'home'
                    ? t('کتابخانه‌های من', 'My libraries')
                    : screen === 'library'
                      ? folder?.name || t('همه ویدئوها', 'All videos')
                      : screen === 'tags'
                        ? t('تگ‌هات، یک‌جا', 'Your tags, together')
                        : t('کپی و انتقال فایل‌ها', 'Copies and transfers')}
                </h1>
                <p>
                  {screen === 'home' ? (
                    t('هر پوشه، یک جای مشخص برای ویدئوها', 'A home for every folder of videos')
                  ) : screen === 'tags' ? (
                    t('یک یا چند تگ انتخاب کن. ویدیوهای هر کدام نمایش داده می‌شوند.', 'Pick a tag to see its videos.')
                  ) : screen === 'jobs' ? (
                    t(
                      'کپی، انتقال و بررسی فایل‌ها رو اینجا دنبال کن.',
                      'Follow your copies, transfers and file checks here.',
                    )
                  ) : (
                    <>
                      <Link2 size={14} />
                      {folder?.root ||
                        t('نتیجه‌ها از همهٔ کتابخانه‌ها', 'Results from all libraries')}
                    </>
                  )}
                </p>
              </div>
              <div>
                {screen === 'home' ? (
                  <div className="s-home-actions">
                    {folders.length > 0 && <button className="s-button s-primary" onClick={() => openDesk()}><Clapperboard size={20}/>{t('شروع تولید محتوا', 'Start creating content')}</button>}
                    <button className="s-button" onClick={() => openCreate()}><Plus size={20}/>{t('کتابخانه جدید', 'New library')}</button>
                  </div>
                ) : screen === 'tags' ? (
                  <button
                    className="s-button"
                    onClick={() => {
                      setNewTag('');
                      setDialog('tag-create');
                    }}
                  >
                    <Plus size={18} />
                    {t('تگ جدید', 'New tag')}
                  </button>
                ) : (
                  folder && (
                    <button
                      className="s-button"
                      disabled={Boolean(active)}
                      onClick={() =>
                        void action(async () => {
                          await window.cutora.scanFolder(folder.id);
                        })
                      }
                    >
                      <RefreshCw size={18} />
                      {t('دوباره بخون', 'Refresh folder')}
                    </button>
                  )
                )}
              </div>
            </header>}
            {screen === 'home' && (
              <>
                <section className="s-folder-grid">
                  {folders
                    .filter((f) =>
                      f.name.toLocaleLowerCase().includes(debouncedSearch.toLocaleLowerCase()),
                    )
                    .map((f) => (
                      <article key={f.id} className={`s-folder-card ${f.color}`}>
                        <button
                          className="s-folder-cover"
                          onClick={() => {
                            setFolder(f);
                            setScreen('library');
                            setSearch('');
                          }}
                          aria-label={f.name}
                        >
                          <CoverArt type={f.color} />
                        </button>
                        <div className="s-folder-info">
                          <h2>{f.name}</h2>
                          <button
                            className="s-icon"
                            aria-label={t('ویرایش کتابخانه', 'Edit library')}
                            onClick={() => {
                              setEditingFolder(f);
                              setNewRoot(f.root);
                              setNewName(f.name);
                              setNewColor(f.color);
                              setDialog('folder-edit');
                            }}
                          >
                            <MoreVertical size={22} />
                          </button>
                        </div>
                        <div className="s-folder-meta">
                          <span>
                            <Play size={15} fill="currentColor" />
                            {number(f.assetCount)} {t('ویدئو و تصویر', 'media items')}
                          </span>
                          <span title={f.root}>
                            <Link2 size={16} />
                            {f.state === 'ready'
                              ? t('پوشه ثبت شده', 'Folder linked')
                              : f.state === 'scanning'
                                ? t('در حال خواندن', 'Reading folder')
                                : t('نیاز به بررسی', 'Needs review')}
                          </span>
                        </div>
                        <button
                          className="s-folder-open"
                          onClick={() => {
                            setFolder(f);
                            setScreen('library');
                            setSearch('');
                          }}
                        >
                          <Folder size={18} />
                          {t('مشاهده کتابخانه', 'Open library')}
                        </button>
                      </article>
                    ))}
                  {started &&
                    folders.length === 0 &&
                    ['پایه', 'بازسازی', 'آشپزی'].map((name, i) => (
                      <article
                        key={name}
                        className={`s-folder-card ${colors[i]} s-folder-suggestion`}
                      >
                        <div className="s-folder-cover">
                          <CoverArt type={colors[i]} />
                        </div>
                        <h2>{locale === 'fa' ? name : ['Base', 'Renovation', 'Cooking'][i]}</h2>
                        <p>{t('پوشهٔ خودت رو بهش وصل کن', 'Connect your own folder')}</p>
                        <button
                          className="s-folder-open"
                          onClick={() =>
                            openCreate(
                              locale === 'fa' ? name : ['Base', 'Renovation', 'Cooking'][i],
                            )
                          }
                        >
                          <Plus size={18} />
                          {t('انتخاب پوشه و ساخت', 'Connect folder')}
                        </button>
                      </article>
                    ))}
                </section>
                {debouncedSearch && (
                  <button
                    className="s-button s-tinted"
                    onClick={() => {
                      setFolder(null);
                      setScreen('library');
                    }}
                  >
                    <Search size={18} />
                    {t('جست‌وجوی این عبارت بین ویدئوها', 'Search videos for this phrase')}
                  </button>
                )}
                <section className="s-recent">
                  <div className="s-section-heading">
                    <h3>
                      <Clock3 size={21} />
                      {t('تازه اضافه‌شده‌ها', 'Recently added')}
                    </h3>
                    <button
                      onClick={() => {
                        setFolder(null);
                        setScreen('library');
                      }}
                    >
                      {t('همه ویدئوها', 'All videos')} <ArrowRight size={18} />
                    </button>
                  </div>
                  {recent.length ? (
                    <div className="s-recent-grid">
                      {recent.map((a) => (
                        <button
                          key={a.folderId + a.assetId}
                          className="s-recent-card"
                          onClick={() => {
                            setFolder(folders.find((f) => f.id === a.folderId) || null);
                            setSearch(a.fileName);
                            setScreen('library');
                          }}
                        >
                          <MediaThumb asset={a} />
                          <strong dir="auto">{a.fileName}</strong>
                          <small>{a.folderName}</small>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="s-empty-recent">
                      {t(
                        'پوشه‌ات رو وصل کن؛ ویدئوهای خودت اینجا دیده می‌شن.',
                        'Connect a folder to see your videos here.',
                      )}
                    </p>
                  )}
                </section>
                <section className="s-camera-strip">
                  <div>
                    <h2>{t('فیلم تازه داری؟', 'New footage?')}</h2>
                    <p>
                      {t(
                        'ویدئوهای دوربین یا کارت حافظه رو به کتابخانهٔ پایه وارد کن.',
                        'Bring your camera or card footage into your base library.',
                      )}
                    </p>
                  </div>
                  <button
                    className="s-button s-primary"
                    onClick={openCameraImport}
                  >
                    <Upload size={20} />
                    {t('وارد کردن از دوربین', 'Import from camera')}
                  </button>
                  <CoverArt type="camera" />
                </section>
              </>
            )}
            {screen === 'tags' && (
              <label className="s-library-scope">
                {t('کتابخانه', 'Library')}
                <select
                  value={folder?.id || ''}
                  onChange={(e) => setFolder(folders.find((f) => f.id === e.target.value) || null)}
                >
                  <option value="">{t('همه کتابخانه‌ها', 'All libraries')}</option>
                  {folders.map((f) => (
                    <option value={f.id} key={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {screen === 'tags' && (
              <div className="s-tag-collection">
                <button className={`s-tag-tile ${!tags.length ? 'active' : ''}`} onClick={() => setTags([])}>
                  <Tag size={23} />
                  {t('همه تگ‌ها', 'All tags')}
                </button>
                {labels.map((l, i) => (
                  <button
                    key={l.kind + l.name}
                    className={`s-tag-tile ${colors[i % 3]} ${tags.includes(l.name) ? 'active' : ''}`}
                    aria-pressed={tags.includes(l.name)}
                    disabled={tags.length >= 12 && !tags.includes(l.name)}
                    onClick={() => setTags(prev => prev.includes(l.name) ? prev.filter(x => x !== l.name) : [...prev, l.name])}
                  >
                    <Tag size={23} />
                    <strong>{l.name}</strong>
                    <span>{number(l.assetCount || 0)}</span>
                  </button>
                ))}
              </div>
            )}
            {(screen === 'library' || screen === 'tags' || (screen==='production' && !planning)) && (
              <MediaBrowser
                key={screen + String(folder?.id)}
                desk={screen==='production'}
                initialSources={screen==='production' ? handoff : undefined}
                onEdit={openDesk}
                onHandoff={()=>setHandoff(undefined)}
                tagMode={screen === 'tags'}
                folder={screen==='production' ? null : folder}
                tags={screen === 'tags' ? tags : []}
                search={debouncedSearch}
                revision={revision}
                onError={setError}
                onCreateLibrary={folders.length === 0 ? () => openCreate() : undefined}
                onTag={setTagAsset}
                onRename={(a) => {
                  setRenameAsset(a);
                  setRenameValue(splitFileName(a.fileName).stem);
                }}
                onDelete={async (a) => {
                  if (busy) return false;
                  setBusy(true); setError('');
                  try {
                    const deleted = await window.cutora.trashFolderFile(a.folderId, a.assetId, locale);
                    if (deleted) { setNotice(t('فایل به سطل زبالهٔ ویندوز رفت.', 'File moved to the Windows Recycle Bin.')); changed(); }
                    return deleted;
                  } catch (e) { setError(errorText(e)); return false; }
                  finally { setBusy(false); }
                }}
                onTransfer={openTransfer}
              />
            )}
            {screen === 'jobs' && (
              <div className="s-jobs">
                {jobs.length === 0 ? (
                  <div className="s-empty">
                    <CheckCheck size={48} />
                    <h3>{t('فعلاً کپی یا انتقالی نداریم', 'No copies or transfers yet')}</h3>
                    <p>
                      {t(
                        'وقتی کپی یا انتقال رو شروع کنی، اینجا می‌بینیش.',
                        'Your copies and transfers will show up here.',
                      )}
                    </p>
                  </div>
                ) : (
                  jobs.map((j) => (
                    <article key={j.id}>
                      <div className="s-job-icon">
                        <FolderInput size={26} />
                      </div>
                      <div className="s-job-body">
                        <h3>{j.title}</h3>
                        <p>
                          {j.message ||
                            {
                              copying: t('در حال کپی', 'Copying'),
                              scanning: t('در حال خواندن', 'Reading files'),
                              verifying: t('در حال بررسی کپی', 'Verifying'),
                              completed: t('تموم شد', 'Completed'),
                              cancelled: t('لغو شد', 'Cancelled'),
                              failed: t('انجام نشد', 'Failed'),
                              'needs-review': t('نیاز به بررسی', 'Needs review'),
                            }[j.phase]}
                        </p>
                        <progress
                          max={j.totalBytes || undefined}
                          value={j.totalBytes ? j.bytesDone : undefined}
                        />
                        <small>
                          {number(j.filesDone)} /{' '}
                          {j.filesTotal === null ? '—' : number(j.filesTotal)} {t('فایل', 'files')}
                        </small>
                      </div>
                      {['copying', 'scanning', 'verifying'].includes(j.phase) ? (
                        <button
                          className="s-button"
                          onClick={() =>
                            void (
                              j.kind === 'legacy'
                                ? Promise.all([
                                    window.cutora.cancelImport(j.id),
                                    window.cutora.cancelBackup(j.id),
                                    window.cutora.cancelTransfer(j.id),
                                  ])
                                : window.cutora.cancelStudioJob(j.id)
                            ).catch((e) => setError(errorText(e)))
                          }
                        >
                          {t('لغو', 'Cancel')}
                        </button>
                      ) : (
                        j.canResume && (
                          <button
                            className="s-button"
                            onClick={() =>
                              void action(async () => {
                                await window.cutora.startFolderTransfer(j.id);
                              })
                            }
                          >
                            {t('ادامه کپی', 'Resume copy')}
                          </button>
                        )
                      )}
                      {j.canRelease && (
                        <button
                          className="s-button s-tinted"
                          disabled={busy}
                          onClick={() =>
                            void action(async () => {
                              await window.cutora.finalizeFolderMove(j.id);
                              changed();
                            })
                          }
                        >
                          {t('بررسی بکاپ و تأیید نهایی', 'Check backup and confirm move')}
                        </button>
                      )}
                    </article>
                  ))
                )}
              </div>
            )}
          </div>
        </main>
        {dialog === 'import' && (
          <Modal title={t('فیلم‌های تازه رو بیار', 'Bring in new footage')} onClose={closeDialog}>
            <p>
              {t(
                'اول کتابخانهٔ مقصد رو انتخاب کن؛ بعد پوشهٔ دوربین یا کارت رو می‌خونیم. اصل‌های دوربین پاک نمی‌شن.',
                'Choose your destination library, then your camera folder. Camera originals stay untouched.',
              )}
            </p>
            {!plan ? (
              <>
                <label>
                  {t('کتابخانهٔ مقصد', 'Destination library')}
                  <select value={destinationId} onChange={(e) => setDestinationId(e.target.value)}>
                    <option value="">{t('انتخاب کن…', 'Choose…')}</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </label>
                {!folders.length && (
                  <button className="s-button" onClick={() => openCreate(t('پایه', 'Base'))}>
                    {t('اول کتابخانهٔ پایه رو بساز', 'Create your base library first')}
                  </button>
                )}
                <footer>
                  <button
                    className="s-button s-primary"
                    disabled={busy || !destinationId}
                    onClick={() =>
                      void action(async () => {
                        const p = await window.cutora.previewCameraImport(destinationId);
                        if (p) setPlan(p);
                      })
                    }
                  >
                    {busy ? <LoaderCircle className="s-spin" size={18} /> : <Camera size={18} />}
                    {t('انتخاب پوشهٔ دوربین و بررسی', 'Choose camera folder and review')}
                  </button>
                </footer>
              </>
            ) : (
              <>
                <div className="s-transfer-review">
                  <h3>{t('آمادهٔ ورود', 'Ready to import')}</h3>
                  <p>
                    {number(plan.count)}{' '}
                    {t('فایل، همراه با فایل‌های جانبی', 'files, including sidecars')} ·{' '}
                    {number(plan.totalBytes / 1024 / 1024, { maximumFractionDigits: 1 })} MB
                  </p>
                  <p dir="auto">{plan.destination}</p>
                  <p>
                    {t(
                      'کپی هم‌نام سالم دوباره نوشته نمی‌شه. اصل‌ها در دوربین می‌مونن.',
                      'Existing matching copies are reused. Originals stay on the camera.',
                    )}
                  </p>
                </div>
                <footer>
                  <button
                    className="s-button s-primary"
                    disabled={busy}
                    onClick={() =>
                      void action(async () => {
                        await window.cutora.startFolderTransfer(plan.id);
                        setPlan(null);
                        setDialog(null);
                      })
                    }
                  >
                    {t('شروع ورود فیلم‌ها', 'Start importing')}
                  </button>
                </footer>
              </>
            )}
          </Modal>
        )}
        {dialog === 'folder-edit' && editingFolder && (
          <Modal title={t('کتابخانه‌ات رو ویرایش کن', 'Edit your library')} onClose={closeDialog}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  await window.cutora.updateFolder(editingFolder.id, newName, newColor, newRoot.trim()===editingFolder.root?undefined:newRoot.trim());
                  setDialog(null);
                  changed();
                });
              }}
            >
              <label>
                {t('اسم کتابخانه', 'Library name')}
                <input
                  required
                  autoFocus
                  maxLength={64}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </label>
              <label>
                {t('آدرس پوشهٔ کتابخانه', 'Library folder path')}
                <input required dir="ltr" maxLength={4096} value={newRoot} disabled={busy} onChange={e=>setNewRoot(e.target.value)} spellCheck={false}/>
              </label>
              <button type="button" className="s-button s-tinted" disabled={busy} onClick={()=>void action(async()=>{const root=await window.cutora.chooseFolderRoot(editingFolder.id);if(root!==null)setNewRoot(root);})}>
                <Folder size={18}/>{t('انتخاب پوشهٔ جدید', 'Choose a new folder')}
              </button>
              <p>{t('می‌تونی آدرس رو بنویسی یا پوشه رو انتخاب کنی. بعد از ذخیره، فایل‌های این پوشه دوباره خونده می‌شن؛ هیچ فایلی جابه‌جا یا حذف نمی‌شه.', 'Type a path or choose a folder. Saving rescans that folder; no files are moved or deleted.')}</p>
              {newRoot.trim()!==editingFolder.root&&<p role="status">{t('لیست کتابخانه از پوشهٔ جدید ساخته می‌شه. تگ‌ها برای فایل‌های با محتوای یکسان حفظ می‌شن. پیش‌نمایش کپی یا انتقالِ قبلی رو دوباره بساز.', 'The library list will be rebuilt from the new folder. Identical files keep their tags. Create a fresh preview for any previous copy or move.')}</p>}
              <div className="s-color-options">
                {colors.map((c) => (
                  <button
                    className={c}
                    type="button"
                    key={c}
                    aria-label={c}
                    aria-pressed={newColor === c}
                    onClick={() => setNewColor(c)}
                  >
                    {newColor === c && <Check size={20} />}
                  </button>
                ))}
              </div>
              <footer>
                <button className="s-button s-primary" disabled={busy || !newName.trim() || !newRoot.trim()}>
                  {t('ذخیره تغییرات', 'Save changes')}
                </button>
              </footer>
            </form>
          </Modal>
        )}
        {dialog === 'create' && (
          <Modal title={t('یه کتابخانه بساز', 'Create a library')} onClose={closeDialog}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  const result = await window.cutora.createFolder(newName, newColor);
                  if (result.folder) {
                    setDialog(null);
                    changed();
                  }
                });
              }}
            >
              <div className={`s-new-folder ${newColor}`}>
                <Folder size={58} />
              </div>
              <label>
                {t('اسم کتابخانه', 'Library name')}
                <input
                  autoFocus
                  required
                  maxLength={64}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t('مثلاً بازسازی', 'e.g. Renovation')}
                />
              </label>
              <p>
                {t(
                  'پوشه‌ای که روی سیستم ساختی رو انتخاب کن. ویدئوها همون‌جا می‌مونن و توی کاتورا می‌بینیشون.',
                  'Choose a folder on your computer. Videos stay there and appear in Cutora.',
                )}
              </p>
              <div className="s-color-options">
                {colors.map((c) => (
                  <button
                    key={c}
                    className={c}
                    type="button"
                    aria-label={c}
                    aria-pressed={newColor === c}
                    onClick={() => setNewColor(c)}
                  >
                    {newColor === c && <Check size={20} />}
                  </button>
                ))}
              </div>
              <footer>
                <button className="s-button s-primary" disabled={busy || !newName.trim()}>
                  <Folder size={18} />
                  {busy
                    ? t('در حال ساخت…', 'Creating…')
                    : t('انتخاب پوشه و ساخت', 'Choose folder and create')}
                </button>
              </footer>
            </form>
          </Modal>
        )}
        {dialog === 'profile' && (
          <Modal title={t('پروفایل من', 'My profile')} onClose={closeDialog}>
            <p>{t('این پروفایل فقط روی سیستم خودته.', 'This profile stays on your computer.')}</p>
            <div className="s-profile-avatars">
              {['🎬', '👩🏻‍🍳', '🧑🏻‍🔧', '🌸', '🪴', '🚀'].map((avatar) => (
                <button
                  className="s-avatar"
                  key={avatar}
                  aria-label={avatar}
                  aria-pressed={profile.avatar === avatar}
                  onClick={() => setProfile((p) => ({ ...p, avatar }))}
                >
                  {avatar}
                </button>
              ))}
            </div>
            <label>
              {t('چی صدات کنیم؟', 'What should we call you?')}
              <input
                maxLength={48}
                value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
              />
            </label>
            <footer>
              <button className="s-button s-primary" onClick={closeDialog}>
                {t('ذخیره شد، بریم!', 'Saved, let’s go!')}
              </button>
            </footer>
          </Modal>
        )}
        {dialog === 'settings' && (
          <Modal title={t('تنظیمات', 'Settings')} onClose={closeDialog}>
            <LocalTools/>
            <div className="s-setting-row">
              <div>
                <h3>{t('ظاهر برنامه', 'Appearance')}</h3>
                <p>{t('روشن و پاستیلی یا شب آروم', 'Light pastels or a calm night')}</p>
              </div>
              <button
                className="s-button"
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              >
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
                {theme === 'light' ? t('تم شب', 'Dark theme') : t('تم روشن', 'Light theme')}
              </button>
            </div>
            <div className="s-setting-row">
              <h3>{t('زبان', 'Language')}</h3>
              <select value={locale} onChange={(e) => setLocale(e.target.value as 'fa' | 'en')}>
                <option value="fa">فارسی</option>
                <option value="en">English</option>
              </select>
            </div>
            <label className="s-setting-row">
              <span>{t('حرکت کمتر', 'Reduce motion')}</span>
              <input
                type="checkbox"
                checked={reduced}
                onChange={(e) => setReduced(e.target.checked)}
              />
            </label>
            <button className="s-button s-tinted" onClick={openCameraImport}>
              <Camera size={18} />
              {t('وارد کردن از دوربین', 'Import from camera')}
            </button>
            <button
              className="s-button s-quiet"
              onClick={() => {
                setDialog(null);
                setAdvanced(true);
              }}
            >
              <Upload size={18} />
              {t('پشتیبان و پروژه‌ها (رابط قبلی)', 'Backups and projects (previous interface)')}
            </button>
            <p className="s-settings-note">
              Cutora {snapshot?.app.version} ·{' '}
              {t('فایل‌ها روی سیستم خودت می‌مونن.', 'Your files stay on your computer.')}
            </p>
          </Modal>
        )}
        {dialog === 'tag-create' && (
          <Modal title={t('یه تگ جدید', 'Create a tag')} onClose={closeDialog}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  await window.cutora.createLibraryLabel(newTag, 'topic');
                  setDialog(null);
                  changed();
                });
              }}
            >
              <label>
                {t('اسم تگ', 'Tag name')}
                <input
                  autoFocus
                  required
                  maxLength={64}
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  placeholder={t('مثلاً لوله‌کشی', 'e.g. Plumbing')}
                />
              </label>
              <footer>
                <button className="s-button s-primary" disabled={busy || !newTag.trim()}>
                  <Plus size={18} />
                  {t('ساخت تگ', 'Create tag')}
                </button>
              </footer>
            </form>
          </Modal>
        )}
        {tagAsset && (
          <Modal
            title={t('تگ‌های این ویدئو', 'Tags for this video')}
            onClose={() => {
              if (!busy) setTagAsset(null);
            }}
          >
            <p dir="auto">{tagAsset.fileName}</p>
            <CategoryPicker
              categories={labels}
              selected={tagAsset.labels}
              busy={busy}
              onToggle={async (l, selected) => {
                if (selected) await window.cutora.addAssetLabel(tagAsset.assetId, l.name, l.kind);
                else await window.cutora.removeAssetLabel(tagAsset.assetId, l.name, l.kind);
                setTagAsset((a) =>
                  a
                    ? {
                        ...a,
                        labels: selected
                          ? [...a.labels, l]
                          : a.labels.filter((x) => x.kind !== l.kind || x.name !== l.name),
                      }
                    : a,
                );
                changed();
              }}
              onCreate={async (name, kind) => {
                const l = await window.cutora.addAssetLabel(tagAsset.assetId, name, kind);
                setTagAsset((a) => (a ? { ...a, labels: [...a.labels, l] } : a));
                changed();
              }}
              onRename={async (l, name) => {
                await window.cutora.renameLibraryLabel(l.name, name, l.kind);
                setTagAsset((a) =>
                  a
                    ? {
                        ...a,
                        labels: a.labels.map((x) =>
                          x.kind === l.kind && x.name === l.name ? { ...x, name } : x,
                        ),
                      }
                    : a,
                );
                changed();
              }}
            />
          </Modal>
        )}
        {renameAsset && (
          <Modal
            title={t('اسم فایل رو عوض کن', 'Rename the file')}
            onClose={() => {
              if (!busy) setRenameAsset(null);
            }}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  await window.cutora.renameFolderFile(
                    renameAsset.folderId,
                    renameAsset.assetId,
                    renamedFileName(renameAsset.fileName, renameValue),
                  );
                  setRenameAsset(null);
                  setNotice(
                    t(
                      'اسم خود فایل عوض شد؛ تگ‌ها و پروژه‌ها حفظ شدن.',
                      'File renamed. Tags and projects are preserved.',
                    ),
                  );
                  changed();
                });
              }}
            >
              <p>
                {t(
                  'فقط اسم فایل رو بنویس؛ پسوند اصلی خودش حفظ می‌شه.',
                  'Enter just the name. The original file extension is kept automatically.',
                )}
              </p>
              <label>
                {t('اسم جدید فایل', 'New filename')}
                <input
                  autoFocus
                  required
                  maxLength={180 - splitFileName(renameAsset.fileName).extension.length}
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  dir="auto"
                />
              </label>
              <footer>
                <button className="s-button s-primary" disabled={busy || !renameValue.trim()}>
                  {busy ? <LoaderCircle className="s-spin" size={18} /> : <Check size={18} />}
                  {t('تغییر اسم فایل', 'Rename file')}
                </button>
              </footer>
            </form>
          </Modal>
        )}
        {transfer && (
          <Modal
            title={t('ویدئوها کجا برن؟', 'Where should these videos go?')}
            onClose={() => {
              if (!busy) {
                setTransfer(null);
                setPlan(null);
              }
            }}
            wide
          >
            <div className="s-transfer-intro">
              <div>
                <p>
                  {number(transfer.assets.length)} {t('ویدئو انتخاب شده', 'selected videos')}
                </p>
                <div className="s-transfer-thumbs">
                  {transfer.assets.slice(0, 3).map((a) => (
                    <MediaThumb key={a.assetId} asset={a} playable={false} />
                  ))}
                </div>
              </div>
              <div className="s-floating-folders">
                <Folder size={52} />
                <Folder size={52} />
              </div>
            </div>
            {!plan ? (
              <>
                {transfer.mode !== 'export' && (
                  <>
                    <h3>{t('کتابخانه مقصد رو انتخاب کن', 'Choose a destination library')}</h3>
                    <div className="s-destinations">
                      {folders
                        .filter((f) => !transfer.assets.some((a) => a.folderId === f.id))
                        .map((f) => (
                          <button
                            className={`${f.color} ${destinationId === f.id ? 'selected' : ''}`}
                            key={f.id}
                            onClick={() => setDestinationId(f.id)}
                          >
                            <Folder size={27} />
                            <div>
                              <strong>{f.name}</strong>
                              <small>{t('پوشه متصل است', 'Folder linked')}</small>
                            </div>
                            <input
                              type="radio"
                              checked={destinationId === f.id && transfer.mode !== 'export'}
                              readOnly
                              tabIndex={-1}
                            />
                          </button>
                        ))}
                      <button
                        onClick={() => {
                          setTransfer(null);
                          openCreate();
                        }}
                      >
                        <Plus size={24} />
                        {t('کتابخانه جدید', 'New library')}
                      </button>
                    </div>
                    <div className="s-transfer-modes">
                      <button
                        className={transfer.mode === 'copy' ? 'selected' : ''}
                        onClick={() => setTransfer({ ...transfer, mode: 'copy' })}
                      >
                        <Copy size={23} />
                        <div>
                          <strong>{t('فقط کپی کن', 'Just copy')}</strong>
                          <small>{t('اصل فایل سر جاش بمونه', 'Keep the source file')}</small>
                        </div>
                      </button>
                      <button
                        className={transfer.mode === 'move' ? 'selected' : ''}
                        onClick={() => setTransfer({ ...transfer, mode: 'move' })}
                      >
                        <FolderInput size={23} />
                        <div>
                          <strong>{t('انتقال بده', 'Move')}</strong>
                          <small>
                            {t('کپی، بررسی، بعد تأیید من', 'Copy, verify, then my confirmation')}
                          </small>
                        </div>
                      </button>
                    </div>
                  </>
                )}
                <button
                  className={`s-button ${transfer.mode === 'export' ? 's-tinted' : ''}`}
                  onClick={() => setTransfer({ ...transfer, mode: 'export' })}
                >
                  <Folder size={18} />
                  {t('کپی در پوشهٔ دلخواه برای تدوین', 'Copy to an editing folder')}
                </button>
                <p className="s-transfer-note">
                  {transfer.mode === 'move'
                    ? t(
                        'اول کپی می‌کنیم و سالم بودنش رو بررسی می‌کنیم. برداشتن مبدأ بعد از بررسی بکاپ جدا و تأیید نهایی تو انجام می‌شه.',
                        'We copy and verify first. Removing the source requires a separate backup and your final confirmation.',
                      )
                    : t(
                        'فایل‌ها کپی می‌شن؛ نسخهٔ مبدأ سر جاش می‌مونه.',
                        'Files are copied; the source stays in place.',
                      )}
                </p>
                {transfer.mode === 'move' && (
                  <div className="s-transfer-steps">
                    <span>
                      <Copy size={20} />
                      {t('کپی', 'Copy')}
                    </span>
                    <span>
                      <Search size={20} />
                      {t('بررسی', 'Verify')}
                    </span>
                    <span>
                      <Check size={20} />
                      {t('تأیید نهایی', 'Final confirmation')}
                    </span>
                  </div>
                )}
                <footer>
                  <button
                    className="s-button s-primary"
                    disabled={busy || (transfer.mode !== 'export' && !destinationId)}
                    onClick={() => void prepare()}
                  >
                    {busy ? (
                      <LoaderCircle className="s-spin" size={18} />
                    ) : (
                      <FolderInput size={18} />
                    )}
                    {t('بررسی و ادامه', 'Review and continue')}
                  </button>
                  <button className="s-button" onClick={() => setTransfer(null)}>
                    {t('بی‌خیال', 'Cancel')}
                  </button>
                </footer>
              </>
            ) : (
              <>
                <div className="s-transfer-review">
                  <h3>{t('همه‌چیز آمادهٔ کپی است', 'Ready to copy')}</h3>
                  <p>
                    {number(plan.count)} {t('فایل', 'files')} ·{' '}
                    {number(plan.totalBytes / 1024 / 1024, { maximumFractionDigits: 1 })} MB
                  </p>
                  <p dir="auto">{plan.destination}</p>
                  <p>
                    {t(
                      'فایل هم‌نام متفاوت بازنویسی نمی‌شه. سالم بودن کپی قبل از اعلام پایان بررسی می‌شه.',
                      'Different files are never overwritten. Copies are verified before completion.',
                    )}
                  </p>
                </div>
                <footer>
                  <button
                    className="s-button s-primary"
                    disabled={busy}
                    onClick={() =>
                      void action(async () => {
                        await window.cutora.startFolderTransfer(plan.id);
                        setTransfer(null);
                        setPlan(null);
                      })
                    }
                  >
                    <Copy size={19} />
                    {t('شروع کپی', 'Start copying')}
                  </button>
                  <button className="s-button" onClick={() => setPlan(null)}>
                    {t('برگشت', 'Back')}
                  </button>
                </footer>
              </>
            )}
          </Modal>
        )}
        {busy && (
          <span className="s-busy-indicator" role="status">
            <LoaderCircle size={17} className="s-spin" />
            {t('یه لحظه…', 'One moment…')}
          </span>
        )}
      </div>
    </StudioFeedback.Provider>
  );
}
