import { useEffect, useState } from 'react';
import {
  Archive,
  Aperture,
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowUpRight,
  Check,
  ChevronLeft,
  CircleHelp,
  Clapperboard,
  Database,
  Disc3,
  FolderOpen,
  HardDrive,
  Heart,
  Library,
  Layers3,
  ListFilter,
  LoaderCircle,
  MonitorPlay,
  Moon,
  Pause,
  Plus,
  Play,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Video,
  X,
} from 'lucide-react';
import type { AppSnapshot } from '../../shared/contracts';
import type { BackupPreview, BackupProgress, BackupRecovery, ImportPreview, ImportProgress, ImportRecovery, MediaSamplePreview, RestorePreview } from '../../shared/contracts';
import { LibraryView } from './Library';
import { ProjectsView } from './Projects';
import { useLanguage } from '../i18n';

type Notice = { tone: 'good' | 'warning' | 'error'; text: string } | null;

function StatusDot({ tone = 'quiet' }: { tone?: 'quiet' | 'good' | 'warning' }) {
  return <span className={`status-dot status-dot--${tone}`} aria-hidden="true" />;
}

function NavigationItem({
  icon: Icon,
  label,
  active = false,
  disabled = false,
  badge,
  onClick,
  onSetup,
}: {
  icon: typeof Library;
  label: string;
  active?: boolean;
  disabled?: boolean;
  badge?: string;
  onClick?: () => void;
  onSetup?: () => void;
}) {
  const { text: t } = useLanguage();
  return (
    <button
      className={`nav-item${active ? ' nav-item--active' : ''}`}
      type="button"
      aria-current={active ? 'page' : undefined}
      aria-disabled={disabled && !onSetup}
      onClick={disabled ? onSetup : onClick}
      title={disabled ? t('برای استفاده، ابتدا محل کتابخانه را انتخاب کنید.', 'Choose a library location to use this section.') : undefined}
    >
      <Icon size={18} strokeWidth={1.8} />
      <span>{label}</span>
      {badge && <span className="nav-badge">{badge}</span>}
      {disabled && <span className="nav-soon">{t('راه‌اندازی', 'Set up')}</span>}
    </button>
  );
}

function EmptyLibrary({
  onChooseLibrary,
  loading,
  disabled,
}: {
  onChooseLibrary: () => void;
  loading: boolean;
  disabled: boolean;
}) {
  const { text: t } = useLanguage();
  return (
    <section className="empty-workspace" aria-labelledby="empty-title">
      <div className="empty-illustration" aria-hidden="true">
        <div className="illustration-orbit orbit-one" />
        <div className="illustration-orbit orbit-two" />
        <div className="illustration-core"><Aperture size={41} strokeWidth={1.35} /></div>
        <div className="illustration-folder folder-back" />
        <div className="illustration-folder folder-front"><span /></div>
        <span className="illustration-star star-a">✳</span>
        <span className="illustration-star star-b">✳</span>
      </div>
      <p className="section-kicker">{t('شروع کتابخانهٔ شما', 'Your media library starts here')}</p>
      <h2 id="empty-title">{t('هنوز کتابخانه‌ای تنظیم نشده', 'No library selected yet')}</h2>
      <p className="empty-copy">
        {t('یک پوشهٔ خالی یا کتابخانهٔ Cutora را انتخاب کنید. فایل‌های کارت و دوربین تا وقتی خودتان واردکردن را آغاز نکنید، دست‌نخورده می‌مانند.', 'Choose an empty folder or an existing Cutora library. Camera and card files remain untouched until you start an import.')}
      </p>
      <button className="button button--primary button--wide" type="button" onClick={onChooseLibrary} disabled={disabled}>
        {loading ? <LoaderCircle className="spin" size={17} /> : <FolderOpen size={17} />}
        <span>{loading ? t('در حال آماده‌سازی', 'Preparing…') : t('انتخاب محل کتابخانه', 'Choose library location')}</span>
      </button>
      <div className="safety-note"><ShieldCheck size={15} /> {t('منبع دوربین و کارت همیشه فقط‌خواندنی است', 'Camera and card sources are always read only')}</div>
    </section>
  );
}

function LibraryOverview({ snapshot, onChooseSource, onChooseLibrary }: {
  snapshot: AppSnapshot;
  onChooseSource: () => void;
  onChooseLibrary: () => void;
}) {
  const { text: t, number } = useLanguage();
  const offline = snapshot.library.state === 'offline' || snapshot.library.state === 'needs-review';
  const isReady = snapshot.library.state === 'ready' && snapshot.catalog.state === 'ready';

  return (
    <>
      <section className="welcome-row">
        <div>
          <p className="section-kicker">{t('کتابخانهٔ فیلم‌ها', 'Media library')}</p>
          <h2>{t('هر برداشت، جای خودش.', 'Every shot in its place.')}</h2>
          <p className="welcome-copy">{t('نسخه‌های اصلی را مرتب نگه دارید و برای تدوین آماده‌شان کنید.', 'Keep originals organized and prepare verified copies for editing.')}</p>
        </div>
        <button className="button button--primary" type="button" onClick={onChooseSource} disabled={!isReady}>
          <Plus size={17} /> {t('واردکردن فیلم‌ها', 'Import media')}
        </button>
      </section>

      {offline ? (
        <section className="offline-banner" role="alert">
          <div className="offline-symbol"><HardDrive size={20} /></div>
          <div className="offline-message">
            <strong>{snapshot.library.state === 'offline' ? t('کتابخانه در دسترس نیست', 'Library is offline') : t('کتابخانه نیاز به بررسی دارد', 'Library needs review')}</strong>
            <span>{snapshot.library.message ?? t('دیسک را وصل کنید یا مسیر کتابخانه را دوباره تعیین کنید.', 'Reconnect the drive or select the library again.')}</span>
          </div>
          <button className="button button--quiet" onClick={onChooseLibrary} type="button">{t('پیداکردن کتابخانه', 'Locate library')}</button>
        </section>
      ) : (
        <>
          <section className="stats-row" aria-label={t('وضعیت کتابخانه', 'Library status')}>
            <article className="stat-panel stat-panel--accent">
              <div className="stat-label"><span>{t('فایل در کتابخانه', 'Library files')}</span><Video size={16} /></div>
              <strong className="stat-value">{number(snapshot.catalog.assets)}</strong>
              <span className="stat-caption">{t('محتوای یکتای ثبت‌شده', 'Unique media items')}</span>
            </article>
            <article className="stat-panel">
              <div className="stat-label"><span>{t('نسخه‌های ثبت‌شده', 'Recorded copies')}</span><Database size={16} /></div>
              <strong className="stat-value">{number(snapshot.catalog.occurrences)}</strong>
              <span className="stat-caption">{t('نام و محل هر بار دیده‌شدن فایل', 'Names and locations found during import')}</span>
            </article>
            <article className="stat-panel">
              <div className="stat-label"><span>{t('بکاپ مستقل', 'Independent backup')}</span><Disc3 size={16} /></div>
              <strong className="stat-value stat-value--text">{t(backupStateLabel(snapshot.backup.state), ({ pending: 'Pending', verified: 'Verified', offline: 'Offline', 'needs-review': 'Needs review', 'not-configured': 'Not configured', unknown: 'Not configured' } as Record<string, string>)[snapshot.backup.state] ?? 'Not configured')}</strong>
              <span className="stat-caption">{snapshot.backup.state === 'verified' ? `${number(snapshot.backup.assetCount)} ${t('فایل', 'files')} · ${snapshot.backup.verifiedAt ? new Date(snapshot.backup.verifiedAt).toLocaleDateString(t('fa-IR-u-ca-persian', 'en-US-u-ca-gregory')) : t('تاریخ نامشخص', 'Unknown date')}` : snapshot.backup.message ?? t('دیسک بکاپ جداگانه تنظیم نشده است', 'No separate backup drive configured')}</span>
            </article>
          </section>

          <section className="next-step-panel">
            <div className="next-step-icon"><ArrowDownToLine size={20} /></div>
            <div className="next-step-copy">
              <p className="section-kicker">{t('کار بعدی', 'Next step')}</p>
              <h3>{t('فایل‌ها را به کتابخانه بیاورید', 'Bring media into your library')}</h3>
              <p>{t('پوشهٔ کارت یا دوربین را انتخاب کنید؛ پیش از هر کپی، حجم و نتیجهٔ بررسی را می‌بینید.', 'Choose a card or camera folder. Review the size and scan results before copying.')}</p>
            </div>
            <button className="button button--outline" onClick={onChooseSource} type="button" disabled={!isReady}>
              {t('انتخاب پوشهٔ منبع', 'Choose source folder')} <ChevronLeft size={16} />
            </button>
          </section>

          <section className="library-footnote">
            <div className="footnote-icon"><Archive size={18} /></div>
            <div>
              <strong>{t('نسخه‌های اصلی در این مسیر نگه‌داری می‌شوند', 'Original copies are stored here')}</strong>
              <span className="path-value" dir="ltr">{snapshot.library.root ?? t('مسیر کتابخانه ثبت نشده', 'Library location not set')}</span>
            </div>
            <button className="icon-button" type="button" title={t('تغییر محل کتابخانه', 'Change library location')} aria-label={t('تغییر محل کتابخانه', 'Change library location')} onClick={onChooseLibrary}>
              <Settings2 size={17} />
            </button>
          </section>
        </>
      )}
    </>
  );
}

export function App() {
  const { locale, setLocale, text: t, number } = useLanguage();
  const [theme, setTheme] = useState<'dark' | 'light'>(() => localStorage.getItem('cutora-theme') === 'light' ? 'light' : 'dark');
  const [motion, setMotion] = useState<'auto' | 'reduced'>(() => localStorage.getItem('cutora-motion') === 'reduced' ? 'reduced' : 'auto');
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [section, setSection] = useState('خانه');
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [planning, setPlanning] = useState(false);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const [recoverableImports, setRecoverableImports] = useState<ImportRecovery[]>([]);
  const [recoverableBackups, setRecoverableBackups] = useState<BackupRecovery[]>([]);
  const [recoveryBusy, setRecoveryBusy] = useState<string | null>(null);
  const [mediaProbe, setMediaProbe] = useState<MediaSamplePreview | null>(null);
  const [backupPreview, setBackupPreview] = useState<BackupPreview | null>(null);
  const [restorePreview, setRestorePreview] = useState<RestorePreview | null>(null);
  const [backupProgress, setBackupProgress] = useState<BackupProgress | null>(null);
  const [restoreRunning, setRestoreRunning] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.motion = motion;
    localStorage.setItem('cutora-theme', theme);
    localStorage.setItem('cutora-motion', motion);
  }, [theme, motion]);

  useEffect(() => {
    if (section === 'هاردها و بکاپ') document.getElementById('backup-actions')?.scrollIntoView({ behavior: motion === 'reduced' ? 'instant' : 'smooth' });
  }, [section, motion]);

  useEffect(() => {
    let alive = true;
    const api = window.cutora;
    if (!api) {
      setLoading(false);
      setNotice({ tone: 'warning', text: 'این پیش‌نمایش مرورگری به پنجرهٔ Cutora وصل نیست؛ عملیات فایل فقط در برنامهٔ نصب‌شده فعال است.' });
      return () => { alive = false; };
    }
    const refresh = () => api.getSnapshot().then((value) => {
      if (alive) setSnapshot(value);
    }).catch((error: unknown) => {
      if (alive) setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'خواندن وضعیت برنامه انجام نشد.' });
    }).finally(() => { if (alive) setLoading(false); });
    void refresh();
    void api.getRecoverableImports().then((imports) => { if (alive) setRecoverableImports(imports); });
    void api.getRecoverableBackups().then((backups) => { if (alive) setRecoverableBackups(backups); });
    const unsubscribe = api.onSnapshotChanged((value) => setSnapshot(value));
    const unsubscribeImport = api.onImportProgress((progress) => {
      setImportProgress(progress);
      if (progress.phase !== 'copying') void api.getRecoverableImports().then(setRecoverableImports);
      if (progress.phase === 'completed') setNotice({ tone: 'good', text: `ورود کامل شد؛ ${progress.filesDone.toLocaleString('fa-IR')} فایل با خواندن مجدد تأیید شد.` });
      if (progress.phase === 'completed-with-errors') setNotice({ tone: 'warning', text: progress.message ?? 'برخی فایل‌ها به بررسی نیاز دارند.' });
      if (progress.phase === 'cancelled') setNotice({ tone: 'warning', text: 'ورود لغو شد؛ فایل‌های تأییدشده حفظ شدند و منبع دست‌نخورده ماند.' });
      if (progress.phase === 'failed') setNotice({ tone: 'error', text: progress.message ?? 'ورود رسانه انجام نشد.' });
    });
    const unsubscribeBackup = api.onBackupProgress((progress) => {
      setBackupProgress(progress);
      if (progress.phase !== 'copying') void api.getRecoverableBackups().then(setRecoverableBackups);
      if (progress.phase === 'completed') setNotice({ tone: 'good', text: progress.message ?? 'انتقال رسانه تأیید شد.' });
      if (progress.phase === 'completed-with-errors') setNotice({ tone: 'warning', text: progress.message ?? 'برخی فایل‌ها به بررسی نیاز دارند.' });
      if (progress.phase === 'cancelled') setNotice({ tone: 'warning', text: progress.message ?? 'کار لغو شد؛ نسخه‌های تأییدشده حفظ شدند.' });
      if (progress.phase === 'failed') setNotice({ tone: 'error', text: progress.message ?? 'عملیات رسانه انجام نشد.' });
    });
    return () => { alive = false; unsubscribe(); unsubscribeImport(); unsubscribeBackup(); };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), notice.tone === 'error' ? 7000 : 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const chooseLibrary = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await window.cutora.chooseLibrary();
      if (result.snapshot) {
        setSnapshot(result.snapshot);
        void window.cutora.getRecoverableImports().then(setRecoverableImports);
        void window.cutora.getRecoverableBackups().then(setRecoverableBackups);
        setNotice({ tone: 'good', text: 'کتابخانه آماده است؛ فایل‌های منبع هنوز تغییری نکرده‌اند.' });
      } else if (result.error) {
        setNotice({ tone: 'error', text: result.error });
      }
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'آماده‌سازی کتابخانه انجام نشد.' });
    } finally {
      setBusy(false);
    }
  };

  const chooseSource = async () => {
    setPlanning(true);
    setNotice(null);
    try {
      const result = await window.cutora.chooseSource();
      if (result.preview) setImportPreview(result.preview);
      if (result.error) setNotice({ tone: 'error', text: result.error });
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'بررسی منبع انجام نشد.' });
    } finally {
      setPlanning(false);
    }
  };

  const beginImport = async (planId: string, fileCount: number, totalBytes: number) => {
    setNotice(null);
    setImportProgress({
      jobId: planId, phase: 'copying', filesDone: 0, filesTotal: fileCount,
      bytesDone: 0, totalBytes,
    });
    try {
      const result = await window.cutora.startImport(planId);
      if (result.error) {
        setImportProgress(null);
        setNotice({ tone: 'error', text: result.error });
        void window.cutora.getRecoverableImports().then(setRecoverableImports);
      }
    } catch (error) {
      setImportProgress(null);
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'شروع ورود رسانه انجام نشد.' });
    }
  };

  const startImport = async () => {
    if (!importPreview) return;
    const preview = importPreview;
    setImportPreview(null);
    await beginImport(preview.planId, preview.fileCount, preview.totalBytes);
  };

  const resumeImport = async (item: ImportRecovery) => {
    if (!item.sourceAvailable) return;
    setRecoveryBusy(item.planId);
    await beginImport(item.planId, item.fileCount, item.totalBytes);
    setRecoveryBusy(null);
  };

  const cancelImport = async () => {
    if (!importProgress || !['copying'].includes(importProgress.phase)) return;
    await window.cutora.cancelImport(importProgress.jobId);
  };

  const chooseFfprobe = async () => {
    setBusy(true);
    try {
      const result = await window.cutora.chooseFfprobe();
      if (result.error) setNotice({ tone: 'error', text: result.error });
      else if (result.version) {
        setSnapshot(await window.cutora.getSnapshot());
        setNotice({ tone: 'good', text: `FFmpeg ${result.version} آمادهٔ بررسی محلی است${result.license ? `؛ مجوز build: ${result.license}` : ''}.` });
      }
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'تنظیم FFmpeg انجام نشد.' });
    } finally {
      setBusy(false);
    }
  };

  const probeSampleMedia = async () => {
    setBusy(true);
    setMediaProbe(null);
    try {
      const result = await window.cutora.probeSampleMedia();
      if (result.error) setNotice({ tone: 'error', text: result.error });
      if (result.result) {
        setMediaProbe(result.result);
        setNotice({ tone: 'good', text: result.result.thumbnailDataUrl ? 'اطلاعات فایل با FFprobe خوانده شد؛ thumbnail فقط یک فریم را نشان می‌دهد و decode کامل را تأیید نمی‌کند.' : 'اطلاعات metadata با FFprobe خوانده شد؛ برای این فایل فریم تصویری ساخته نشد.' });
      }
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'بررسی فایل انجام نشد.' });
    } finally {
      setBusy(false);
    }
  };

  const chooseBackupDestination = async () => {
    setBusy(true);
    try {
      const result = await window.cutora.chooseBackupDestination();
      if (result.preview) setBackupPreview(result.preview);
      if (result.error) setNotice({ tone: 'error', text: result.error });
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'پیش‌نمایش بکاپ انجام نشد.' });
    } finally { setBusy(false); }
  };

  const chooseManagedStorage = async (role: 'working' | 'archive') => {
    setBusy(true);
    try {
      const result = await window.cutora.chooseManagedStorage(role);
      if (result.error) setNotice({ tone: 'error', text: result.error });
      else if (result.root) {
        setSnapshot(await window.cutora.getSnapshot());
        setNotice({ tone: 'good', text: role === 'working' ? 'محل فضای کاری ذخیره شد؛ نسخه‌های اصلی حفظ می‌شوند.' : 'محل آرشیو ذخیره شد؛ آرشیو ابتدا با کپی تأییدشده ساخته می‌شود.' });
      }
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'تنظیم محل ذخیره انجام نشد.' });
    } finally { setBusy(false); }
  };

  const relinkManagedStorage = async (role: 'working' | 'archive') => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await window.cutora.relinkManagedStorage(role);
      if (result.error) setNotice({ tone: 'error', text: result.error });
      else if (result.relinked) {
        setSnapshot(await window.cutora.getSnapshot());
        setNotice({ tone: 'good', text: `${result.relinked.toLocaleString('fa-IR')} نسخه پس از بررسی کامل فایل‌ها دوباره متصل شد.` });
      }
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'اتصال دوباره انجام نشد.' });
    } finally { setBusy(false); }
  };

  const beginBackup = async () => {
    if (!backupPreview) return;
    const preview = backupPreview;
    setBackupPreview(null);
    setImportProgress(null);
    setNotice(null);
    setBackupProgress({ jobId: preview.planId, phase: 'copying', filesDone: 0, filesTotal: preview.assetCount, bytesDone: 0, totalBytes: preview.totalBytes });
    const result = await window.cutora.startBackup(preview.planId);
    if (result.error) { setBackupProgress(null); setNotice({ tone: 'error', text: result.error }); }
  };

  const chooseRestoreSource = async () => {
    setBusy(true);
    try {
      const result = await window.cutora.chooseRestoreSource();
      if (result.preview) setRestorePreview(result.preview);
      if (result.error) setNotice({ tone: 'error', text: result.error });
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'پیش‌نمایش بازیابی انجام نشد.' });
    } finally { setBusy(false); }
  };

  const beginRestore = async () => {
    if (!restorePreview) return;
    const preview = restorePreview;
    setRestorePreview(null);
    setImportProgress(null);
    setRestoreRunning(true);
    setNotice(null);
    setBackupProgress({ jobId: preview.planId, phase: 'copying', filesDone: 0, filesTotal: preview.assetCount + 1, bytesDone: 0, totalBytes: preview.totalBytes });
    try {
      const result = await window.cutora.restoreBackup(preview.planId);
      if (result.snapshot) {
        setSnapshot(result.snapshot);
        setNotice({ tone: 'good', text: 'کتابخانه از بکاپ به مسیر تازه بازیابی و دوباره باز شد.' });
        void window.cutora.getRecoverableImports().then(setRecoverableImports);
      }
      if (result.error) setNotice({ tone: 'error', text: result.error });
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'بازیابی انجام نشد.' });
    } finally { setRestoreRunning(false); }
  };

  const cancelBackup = async () => {
    if (backupProgress?.phase === 'copying') {
      await window.cutora.cancelBackup(backupProgress.jobId);
      return;
    }
    if (importProgress?.phase === 'copying') await window.cutora.cancelImport(importProgress.jobId);
  };

  return (
    <div className="app-frame" dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><Aperture size={23} strokeWidth={1.8} /></div>
          <div className="brand-name">cutora<span>{t('کاتورا', 'Your content workspace')}</span></div>
          <button className="icon-button brand-more" aria-label={t('تنظیمات نمایش', 'Display settings')} type="button" onClick={() => setPreferencesOpen(true)}><Settings2 size={18} /></button>
        </div>
        <button className="library-switcher" type="button" onClick={chooseLibrary} title={t('انتخاب یا پیداکردن کتابخانه', 'Choose or locate library')}>
          <span className="library-switcher-icon"><Library size={16} /></span>
          <div className="library-switcher-text"><span>{t('کتابخانهٔ فعلی', 'Current library')}</span><strong>{snapshot?.library.state === 'ready' ? t('کتابخانهٔ من', 'My library') : t('تنظیم نشده', 'Not configured')}</strong></div>
          <ChevronLeft size={15} className="switcher-chevron" />
        </button>
        <nav className="primary-nav" aria-label={t('بخش‌های برنامه', 'App sections')}>
          <span className="nav-caption">{t('فضای کار', 'Workspace')}</span>
          <NavigationItem icon={Library} label={t('خانه', 'Home')} active={section === 'خانه'} onClick={() => setSection('خانه')} />
          <NavigationItem icon={Video} label={t('کتابخانه', 'Library')} active={section === 'کتابخانه'} onSetup={chooseLibrary} disabled={snapshot?.library.state !== 'ready'} onClick={() => setSection('کتابخانه')} />
          <NavigationItem icon={Heart} label={t('منتخب‌ها', 'Favorites')} active={section === 'منتخب‌ها'} onSetup={chooseLibrary} disabled={snapshot?.library.state !== 'ready'} onClick={() => setSection('منتخب‌ها')} />
          <NavigationItem icon={Layers3} label={t('پروژه‌ها', 'Projects')} active={section === 'پروژه‌ها'} onSetup={chooseLibrary} disabled={snapshot?.library.state !== 'ready'} onClick={() => setSection('پروژه‌ها')} />
          <span className="nav-caption nav-caption--lower">{t('مدیریت رسانه', 'Media management')}</span>
          <NavigationItem icon={ArrowDownToLine} label={t('واردکردن فیلم‌ها', 'Import media')} onSetup={chooseLibrary} disabled={snapshot?.library.state !== 'ready'} onClick={() => void chooseSource()} />
          <NavigationItem icon={HardDrive} label={t('هاردها و بکاپ', 'Drives & backup')} active={section === 'هاردها و بکاپ'} onClick={() => setSection('هاردها و بکاپ')} />
          <NavigationItem icon={Clapperboard} label={t('انتخاب برای تدوین', 'Select for editing')} onSetup={chooseLibrary} disabled={snapshot?.library.state !== 'ready'} onClick={() => setSection('کتابخانه')} />
        </nav>
        <div className="sidebar-bottom">
          <div className="local-card">
            <span className="local-card-icon"><ShieldCheck size={17} /></span>
            <div><strong>{t('محلی و خصوصی', 'Local and private')}</strong><span>{t('فایل‌ها از دستگاه خارج نمی‌شوند', 'Your files stay on this device')}</span></div>
            <StatusDot tone="good" />
          </div>
          <button className="nav-item settings-nav" type="button" onClick={() => setPreferencesOpen(true)}>
            <Settings2 size={18} strokeWidth={1.8} /><span>{t('تنظیمات نمایش', 'Display settings')}</span>
          </button>
          <div className="user-line"><span className="user-avatar">{t('ک', 'C')}</span><div><strong>{t('فضای شخصی', 'Personal workspace')}</strong><span>Cutora {snapshot?.app.version ?? '—'}</span></div><CircleHelp size={16} /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Cutora</span><ChevronLeft size={14} /><strong>{({ 'خانه': t('خانه', 'Home'), 'کتابخانه': t('کتابخانه', 'Library'), 'منتخب‌ها': t('منتخب‌ها', 'Favorites'), 'پروژه‌ها': t('پروژه‌ها', 'Projects'), 'هاردها و بکاپ': t('هاردها و بکاپ', 'Drives & backup') } as Record<string, string>)[section] ?? section}</strong></div>
          <div className="topbar-actions">
            <div className="system-status"><StatusDot tone={snapshot?.library.state === 'ready' ? 'good' : 'quiet'} /><span>{snapshot?.library.state === 'ready' ? t('کتابخانه آماده', 'Library ready') : t('در انتظار راه‌اندازی', 'Setup needed')}</span></div>
            <span className="topbar-separator" />
            <button className="theme-switch" type="button" role="switch" aria-checked={theme === 'dark'} aria-label={t('تغییر تم روشن و تیره', 'Toggle light and dark theme')} title={theme === 'dark' ? t('تم روشن', 'Light theme') : t('تم تیره', 'Dark theme')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><span className="theme-switch-track"><Sun size={14} /><Moon size={14} /><span className="theme-switch-thumb" /></span></button>
            <button className="header-language" type="button" lang={locale} aria-label={t('تنظیمات زبان', 'Language settings')} onClick={() => setPreferencesOpen(true)}>{locale === 'fa' ? 'فا' : 'EN'}</button>
            <button className="icon-button" aria-label={t('تنظیمات نمایش', 'Display settings')} type="button" title={t('تنظیمات نمایش', 'Display settings')} onClick={() => setPreferencesOpen(true)}><Settings2 size={18} /></button>
            <button className="icon-button search-button" aria-label={t('جست‌وجو در کتابخانه', 'Search library')} type="button" title={t('جست‌وجو در نام فایل و پوشه', 'Search filenames and folders')} onClick={() => setSection('کتابخانه')} disabled={snapshot?.library.state !== 'ready'}><Search size={17} /></button>
            <button className="button button--small button--quiet top-import" type="button" onClick={chooseSource} disabled={snapshot?.library.state !== 'ready'}><Plus size={15} /> {t('واردکردن', 'Import')}</button>
          </div>
        </header>

        {section === 'پروژه‌ها' ? <div className="content-scroll content-scroll--library"><ProjectsView /></div> : section === 'کتابخانه' || section === 'منتخب‌ها' ? (
          <div className="content-scroll content-scroll--library">
            <LibraryView favoritesOnly={section === 'منتخب‌ها'} refreshKey={`${snapshot?.catalog.assets ?? 0}:${snapshot?.catalog.occurrences ?? 0}`} storage={snapshot?.storage} />
            <footer className="main-footer"><div className="footer-assurance"><ShieldCheck size={15} /><span>{t('اصل فایل‌ها تا زمان تأیید شما دست‌نخورده می‌مانند.', 'Original files stay untouched until you approve a specific operation.')}</span></div><div className="footer-links"><span>{t('محلی روی این دستگاه', 'Local on this device')}</span><span className="footer-dot">•</span><span>{t('اتصال ابری خاموش', 'Cloud connection off')}</span></div></footer>
          </div>
        ) : <div className="content-scroll">
          <section className="page-heading">
            <div>
              <div className="heading-label"><span className="heading-glyph">✳</span> {t('آرشیو شما، یک‌جا', 'Your archive, in one place')}</div>
              <h1>{t('فضای کار', 'Your workspace')} <span>{t('کاتورا', 'Cutora')}</span></h1>
            </div>
            <button className="icon-button filter-button" aria-label={t('فیلتر کتابخانه', 'Library filters')} title={t('فیلتر؛ پس از ورود رسانه فعال می‌شود', 'Filters become available after import')} disabled><ListFilter size={17} /></button>
          </section>

          {!loading && snapshot?.library.state === 'not-configured' && <EmptyLibrary onChooseLibrary={chooseLibrary} loading={busy} disabled={busy} />}

          <section className="integration-panel" aria-label={t('وضعیت ابزار رسانه', 'Media tools status')}>
            <div className="integration-mark"><MonitorPlay size={18} /></div>
            <div className="integration-copy">
              <p className="section-kicker">{t('ابزار محلی رسانه', 'Local media tools')}</p>
              <strong>{snapshot?.integrations.ffmpeg === 'available' ? t(`FFmpeg ${snapshot.integrations.ffmpegVersion ?? ''} آماده است`, `FFmpeg ${snapshot.integrations.ffmpegVersion ?? ''} ready`) : t('FFmpeg تنظیم نشده', 'FFmpeg not configured')}</strong>
              <span>{snapshot?.integrations.ffmpeg === 'available' ? t(`مجوز build: ${snapshot.integrations.ffmpegLicense ?? 'نامشخص'} · تحلیل metadata از داخل دستگاه`, `Build license: ${snapshot.integrations.ffmpegLicense ?? 'unknown'} · Local metadata analysis`) : t('برای metadata و ساخت preview، فایل FFprobe و FFmpeg هم‌پوشه را انتخاب کنید.', 'Choose FFprobe and FFmpeg in the same folder for metadata and previews.')}</span>
            </div>
            {snapshot?.integrations.ffmpeg === 'available' ? (
              <button className="button button--outline button--small" type="button" onClick={() => void probeSampleMedia()} disabled={busy}>{t('آزمایش فایل', 'Test a file')}</button>
            ) : (
              <button className="button button--outline button--small" type="button" onClick={() => void chooseFfprobe()} disabled={busy}>{busy ? <LoaderCircle className="spin" size={14} /> : null}{t('انتخاب FFprobe', 'Choose FFprobe')}</button>
            )}
          </section>

          <section className="backup-actions" id="backup-actions" aria-labelledby="backup-actions-title">
            <div className="backup-actions-copy"><div className="backup-actions-icon"><ShieldCheck size={18} /></div><div><p className="section-kicker">{t('نسخهٔ مستقل', 'Independent copy')}</p><h2 id="backup-actions-title">{t('بکاپ و بازیابی کتابخانه', 'Library backup & restore')}</h2><p>{snapshot?.backup.state === 'verified' ? t(`آخرین بکاپ تأییدشده روی دیسک جداگانه است · ${snapshot.backup.assetCount.toLocaleString('fa-IR')} فایل`, `Last backup verified on a separate drive · ${snapshot.backup.assetCount.toLocaleString('en-US')} files`) : snapshot?.backup.message ?? t('پیش از شروع، مقصد فیزیکی جداگانه و فهرست فایل‌ها بررسی می‌شوند.', 'The separate physical destination and file list are checked before copying.')}</p></div></div>
            <div className="backup-actions-buttons"><button className="button button--outline button--small" type="button" onClick={() => void chooseBackupDestination()} disabled={busy || planning || restoreRunning || backupProgress?.phase === 'copying' || snapshot?.library.state !== 'ready'}><Disc3 size={15} /> {snapshot?.backup.state === 'pending' ? t('تکمیل بکاپ', 'Complete backup') : t('پیش‌نمایش بکاپ', 'Preview backup')}</button><button className="button button--quiet button--small" type="button" onClick={() => void chooseRestoreSource()} disabled={busy || planning || restoreRunning || backupProgress?.phase === 'copying'}>{t('بازیابی از بکاپ', 'Restore from backup')}</button></div>
          </section>

          <section className="storage-roles" aria-labelledby="storage-roles-title">
            <div className="storage-roles-heading"><div><p className="section-kicker">{t('گردش‌کار SSD و HDD', 'SSD & HDD workflow')}</p><h2 id="storage-roles-title">{t('فضای کاری و مقصد آرشیو', 'Workspace & archive destinations')}</h2></div><span>{t('کپی با checksum · بدون حذف خودکار', 'Checksum verified · No automatic deletion')}</span></div>
            <div className="storage-role-grid">
              <article className="storage-role-card"><div className="storage-role-icon"><ArrowLeftToLine size={17} /></div><div><strong>{t('آماده‌سازی برای تدوین', 'Prepare for editing')}</strong><span>{snapshot?.storage.workspaceRoot ? t(`محل فعلی: ${storageDisplayName(snapshot.storage.workspaceRoot)}`, `Current location: ${storageDisplayName(snapshot.storage.workspaceRoot)}`) : t('هنوز محل فضای کاری انتخاب نشده است.', 'No workspace destination selected yet.')}</span></div><button className="button button--outline button--small" type="button" disabled={busy || snapshot?.library.state !== 'ready'} onClick={() => void chooseManagedStorage('working')}>{snapshot?.storage.workspaceRoot ? t('تغییر محل SSD', 'Change SSD destination') : t('انتخاب SSD', 'Choose SSD')}</button>{snapshot?.storage.workspaceRoot && <button className="button button--quiet button--small" type="button" disabled={busy || snapshot?.library.state !== 'ready'} onClick={() => void relinkManagedStorage('working')}>{t('پیداکردن بستهٔ جابه‌جا‌شده', 'Locate moved workspace')}</button>}</article>
              <article className="storage-role-card"><div className="storage-role-icon"><Archive size={17} /></div><div><strong>{t('کپی برای آرشیو', 'Copy to archive')}</strong><span>{snapshot?.storage.archiveRoot ? t(`محل فعلی: ${storageDisplayName(snapshot.storage.archiveRoot)}`, `Current location: ${storageDisplayName(snapshot.storage.archiveRoot)}`) : t('هنوز محل آرشیو HDD انتخاب نشده است.', 'No HDD archive destination selected yet.')}</span></div><button className="button button--outline button--small" type="button" disabled={busy || snapshot?.library.state !== 'ready'} onClick={() => void chooseManagedStorage('archive')}>{snapshot?.storage.archiveRoot ? t('تغییر محل HDD', 'Change HDD destination') : t('انتخاب HDD', 'Choose HDD')}</button>{snapshot?.storage.archiveRoot && <button className="button button--quiet button--small" type="button" disabled={busy || snapshot?.library.state !== 'ready'} onClick={() => void relinkManagedStorage('archive')}>{t('پیداکردن آرشیو جابه‌جا‌شده', 'Locate moved archive')}</button>}</article>
            </div>
          </section>

          {recoverableBackups.length > 0 && (
            <section className="recovery-panel" aria-labelledby="backup-recovery-title">
              <div className="recovery-heading"><div><p className="section-kicker">{t('بکاپ‌های ذخیره‌شده', 'Saved backups')}</p><h2 id="backup-recovery-title">{t('یک بکاپ برای ادامه آماده است', 'A backup is ready to resume')}</h2></div><span className="recovery-count">{number(recoverableBackups.length)}</span></div>
              <div className="recovery-list">{recoverableBackups.map((item) => (
                <article className="recovery-item" key={item.planId}>
                  <div className="recovery-icon"><Disc3 size={17} /></div>
                  <div className="recovery-copy"><strong>{item.state === 'copying' ? t('بکاپ قبلی ناتمام مانده', 'Previous backup was interrupted') : t('پیش‌نمایش بکاپ ذخیره شده', 'Saved backup preview')}</strong><span>{number(item.assetCount)} {t('فایل', 'files')} · {formatBytes(item.totalBytes, locale)} · {t(`دیسک «${item.destinationName}»`, `Drive “${item.destinationName}”`)}</span><span>{item.destinationAvailable ? t('با اتصال مقصد، hash فایل‌ها پیش از ادامه بررسی می‌شود.', 'File hashes are checked before resuming on the connected destination.') : t('مقصد در دسترس نیست؛ دیسک قبلی را وصل کنید.', 'Destination unavailable. Connect the previous drive.')}</span></div>
                  <button className="button button--outline button--small" type="button" disabled={!item.destinationAvailable || busy || planning || backupProgress?.phase === 'copying'} onClick={async () => { setImportProgress(null); setBackupProgress({ jobId: item.planId, phase: 'copying', filesDone: 0, filesTotal: item.assetCount, bytesDone: 0, totalBytes: item.totalBytes }); const result = await window.cutora.startBackup(item.planId); if (result.error) { setBackupProgress(null); setNotice({ tone: 'error', text: result.error }); } }}>{item.destinationAvailable ? t('ادامهٔ امن', 'Resume safely') : t('دیسک وصل نیست', 'Drive disconnected')}</button>
                </article>
              ))}</div>
            </section>
          )}

          {mediaProbe && (
            <section className="media-probe-result" aria-live="polite">
              {mediaProbe.thumbnailDataUrl && <img className="media-probe-thumbnail" src={mediaProbe.thumbnailDataUrl} alt={t('یک فریم نمونه از فایل انتخاب‌شده', 'One sample frame from the selected file')} />}
              <div><strong dir="auto">{mediaProbe.metadata.fileName}</strong><span>{mediaProbe.metadata.format ?? t('قالب نامشخص', 'Unknown format')} · {mediaProbe.metadata.durationSeconds === null ? t('مدت نامشخص', 'Unknown duration') : `${number(mediaProbe.metadata.durationSeconds, { maximumFractionDigits: 2 })} ${t('ثانیه', 'seconds')}`}</span></div>
              <div className="probe-streams">{mediaProbe.metadata.streams.map((stream, index) => <span key={`${stream.type}-${index}`}>{stream.type}: {stream.codec}{stream.width && stream.height ? ` · ${stream.width}×${stream.height}` : ''}{stream.channels ? ` · ${stream.channels} ${t('کانال', 'channels')}` : ''}</span>)}</div>
              <button className="icon-button" type="button" aria-label={t('بستن نتیجه', 'Close result')} onClick={() => setMediaProbe(null)}><X size={15} /></button>
            </section>
          )}

          {recoverableImports.length > 0 && (
            <section className="recovery-panel" aria-labelledby="recovery-title">
              <div className="recovery-heading"><div><p className="section-kicker">{t('کارهای ذخیره‌شده', 'Saved jobs')}</p><h2 id="recovery-title">{t('یک ورود قبلی نیاز به ادامه دارد', 'A previous import needs attention')}</h2></div><span className="recovery-count">{number(recoverableImports.length)}</span></div>
              <div className="recovery-list">
                {recoverableImports.map((item) => (
                  <article className="recovery-item" key={item.planId}>
                    <div className="recovery-icon"><ArrowDownToLine size={17} /></div>
                    <div className="recovery-copy"><strong>{item.sourceName ? t(`منبع «${item.sourceName}»`, `Source “${item.sourceName}”`) : t('طرح ورود نیاز به بررسی دارد', 'Import plan needs review')}</strong><span>{recoveryStateLabel(item.state, locale)} · {number(item.fileCount)} {t('فایل', 'files')} · {formatBytes(item.totalBytes, locale)}</span><span>{item.sourceAvailable ? t('منبع وصل است؛ تغییر فایل‌ها پیش از ادامه دوباره بررسی می‌شود.', 'Source connected. Changed files will be checked again before resuming.') : t('منبع فعلاً در دسترس نیست؛ پوشه را دوباره انتخاب کنید.', 'Source unavailable. Select the folder again.')}</span></div>
                    {item.sourceAvailable ? (
                      <button className="button button--outline button--small" type="button" onClick={() => void resumeImport(item)} disabled={recoveryBusy !== null || planning}>{recoveryBusy === item.planId ? <LoaderCircle className="spin" size={14} /> : null}{t('ادامهٔ امن', 'Resume safely')}</button>
                    ) : (
                      <button className="button button--quiet button--small" type="button" onClick={() => void chooseSource()} disabled={recoveryBusy !== null || planning}>{t('بازبینی منبع', 'Review source')}</button>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {loading ? (
            <section className="loading-state"><LoaderCircle className="spin" size={22} /><span>{t('در حال خواندن وضعیت کتابخانه…', 'Reading library status…')}</span></section>
          ) : snapshot?.library.state === 'not-configured' ? (
            null
          ) : snapshot ? (
            <LibraryOverview snapshot={snapshot} onChooseSource={chooseSource} onChooseLibrary={chooseLibrary} />
          ) : (
            <section className="loading-state"><X size={19} /><span>{t('وضعیت برنامه در دسترس نیست.', 'App status is unavailable.')}</span></section>
          )}

          <footer className="main-footer">
            <div className="footer-assurance"><ShieldCheck size={15} /><span>{t('اصل فایل‌ها تا زمان تأیید شما دست‌نخورده می‌مانند.', 'Original files stay untouched until you approve a specific operation.')}</span></div>
            <div className="footer-links"><span>{t('محلی روی این دستگاه', 'Local on this device')}</span><span className="footer-dot">•</span><span>{t('اتصال ابری خاموش', 'Cloud connection off')}</span></div>
          </footer>
        </div>}
      </main>

      {notice && (
        <div className={`toast toast--${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
          <span className="toast-icon">{notice.tone === 'good' ? <Check size={16} /> : notice.tone === 'warning' ? <CircleHelp size={16} /> : <X size={16} />}</span>
          <span>{notice.text}</span>
          <button className="toast-close" type="button" aria-label={t('بستن پیام', 'Dismiss message')} onClick={() => setNotice(null)}><X size={15} /></button>
        </div>
      )}

      {importPreview && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setImportPreview(null); }}>
          <section className="import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-title">
            <div className="dialog-heading"><div className="dialog-mark"><ArrowDownToLine size={19} /></div><div><p className="section-kicker">{t('پیش‌نمایش ورود', 'Import preview')}</p><h2 id="import-title" dir="auto">{t(`پوشهٔ «${importPreview.sourceName}»`, `Folder “${importPreview.sourceName}”`)}</h2></div><button className="icon-button" type="button" aria-label={t('بستن', 'Close')} onClick={() => setImportPreview(null)}><X size={17} /></button></div>
            <p className="dialog-copy">{t('منبع فقط خوانده می‌شود. ادامه، نسخهٔ تأییدشده‌ای در کتابخانه می‌سازد و فایل‌های هم‌محتوا را با hash کامل یکی می‌کند.', 'The source is read only. Continue to create verified copies in the library; files with identical full hashes share one asset.')}</p>
            <dl className="import-summary">
              <div><dt>{t('همهٔ فایل‌ها', 'All files')}</dt><dd>{number(importPreview.fileCount)}</dd></div>
              <div><dt>{t('رسانهٔ شناخته‌شده', 'Recognized media')}</dt><dd>{number(importPreview.mediaCount)}</dd></div>
              <div><dt>{t('همراه / ناشناخته', 'Companion / unknown')}</dt><dd>{number(importPreview.companionCount)} / {number(importPreview.unknownCount)}</dd></div>
              <div><dt>{t('حجم خوانده‌شده', 'Scanned size')}</dt><dd>{formatBytes(importPreview.totalBytes, locale)}</dd></div>
              <div><dt>{t('محتوای تکراری در منبع', 'Duplicate content in source')}</dt><dd>{number(importPreview.duplicateContentCount)}</dd></div>
              <div><dt>{t('از قبل در آرشیو', 'Already in library')}</dt><dd>{number(importPreview.alreadyInLibraryCount)}</dd></div>
              <div><dt>{t('پیوند / مورد نادیده', 'Links / skipped entries')}</dt><dd>{number(importPreview.skippedEntries)}</dd></div>
              <div><dt>{t('فضای آزاد مقصد', 'Destination free space')}</dt><dd>{importPreview.freeBytes === null ? t('قابل سنجش نبود', 'Unavailable') : formatBytes(importPreview.freeBytes, locale)}</dd></div>
            </dl>
            <div className="dialog-footnote"><ShieldCheck size={15} /> {t('هیچ فایلی از منبع حذف یا بازنویسی نمی‌شود.', 'No source file is deleted or overwritten.')}</div>
            <div className="dialog-actions"><button className="button button--quiet" type="button" onClick={() => setImportPreview(null)}>{t('بازگشت', 'Back')}</button><button className="button button--primary" type="button" onClick={() => void startImport()} disabled={importPreview.fileCount === 0}><ArrowDownToLine size={16} /> {t('شروع ورود تأییدشده', 'Start verified import')}</button></div>
          </section>
        </div>
      )}

      {planning && <div className="planning-pill"><LoaderCircle className="spin" size={16} /> {t('اسکن و محاسبهٔ hash کامل فایل‌ها…', 'Scanning files and calculating full hashes…')}</div>}
      {importProgress && (
        <section className={`import-progress import-progress--${importProgress.phase}`} aria-live="polite">
          <div className="progress-heading"><div><strong>{importProgress.paused ? t('ورود رسانه در مکث است', 'Import paused') : importProgress.phase === 'copying' ? t('ورود رسانه در حال انجام است', 'Import in progress') : importProgress.phase === 'completed' ? t('ورود تأیید شد', 'Import verified') : importProgress.phase === 'cancelled' ? t('ورود لغو شد', 'Import cancelled') : t('ورود نیاز به بررسی دارد', 'Import needs review')}</strong><span>{importProgress.paused ? t('ادامه دهید تا کپی امن از همان نقطه ادامه پیدا کند.', 'Resume to continue the safe copy from this point.') : importProgress.currentName ?? importProgress.message ?? t(`${number(importProgress.filesDone)} از ${number(importProgress.filesTotal)} فایل`, `${number(importProgress.filesDone)} of ${number(importProgress.filesTotal)} files`)}</span></div>{importProgress.phase === 'copying' ? <div className="progress-controls"><button className="button button--quiet button--small" type="button" aria-pressed={!!importProgress.paused} onClick={() => void window.cutora.setJobPaused(importProgress.jobId, !importProgress.paused)}>{importProgress.paused ? <Play size={13} /> : <Pause size={13} />}{importProgress.paused ? t('ادامه', 'Resume') : t('مکث', 'Pause')}</button><button className="button button--quiet button--small" type="button" onClick={() => void cancelImport()}>{t('لغو امن', 'Cancel safely')}</button></div> : <button className="icon-button" type="button" aria-label={t('بستن وضعیت', 'Close status')} onClick={() => setImportProgress(null)}><X size={15} /></button>}</div>
          <div className="progress-track"><span style={{ width: `${importProgress.filesTotal ? Math.min(100, importProgress.filesDone / importProgress.filesTotal * 100) : 0}%` }} /></div>
          <div className="progress-meta"><span>{number(importProgress.filesDone)} / {number(importProgress.filesTotal)} {t('فایل', 'files')}</span><span>{formatBytes(importProgress.bytesDone, locale)} / {formatBytes(importProgress.totalBytes, locale)}</span></div>
        </section>
      )}

      {backupProgress && (
        <section className={`import-progress import-progress--${backupProgress.phase}`} aria-live="polite">
          <div className="progress-heading"><div><strong>{backupProgress.paused ? (restoreRunning ? t('بازیابی در مکث است', 'Restore paused') : t('بکاپ در مکث است', 'Backup paused')) : restoreRunning ? t('بازیابی کتابخانه در حال انجام است', 'Restoring library') : backupProgress.phase === 'copying' ? t('بکاپ مستقل در حال انجام است', 'Independent backup in progress') : backupProgress.phase === 'completed' ? t('انتقال تأیید شد', 'Copy verified') : backupProgress.phase === 'cancelled' ? t('انتقال لغو شد', 'Copy cancelled') : t('انتقال نیاز به بررسی دارد', 'Copy needs review')}</strong><span>{backupProgress.paused ? t('ادامه دهید تا کار از همان نقطه ادامه پیدا کند.', 'Resume to continue from this point.') : backupProgress.currentName ?? backupProgress.message ?? t(`${number(backupProgress.filesDone)} از ${number(backupProgress.filesTotal)} فایل`, `${number(backupProgress.filesDone)} of ${number(backupProgress.filesTotal)} files`)}</span></div>{backupProgress.phase === 'copying' ? <div className="progress-controls"><button className="button button--quiet button--small" type="button" aria-pressed={!!backupProgress.paused} onClick={() => void window.cutora.setJobPaused(backupProgress.jobId, !backupProgress.paused)}>{backupProgress.paused ? <Play size={13} /> : <Pause size={13} />}{backupProgress.paused ? t('ادامه', 'Resume') : t('مکث', 'Pause')}</button><button className="button button--quiet button--small" type="button" onClick={() => void cancelBackup()}>{t('لغو امن', 'Cancel safely')}</button></div> : <button className="icon-button" type="button" aria-label={t('بستن وضعیت', 'Close status')} onClick={() => setBackupProgress(null)}><X size={15} /></button>}</div>
          <div className="progress-track"><span style={{ width: `${backupProgress.filesTotal ? Math.min(100, backupProgress.filesDone / backupProgress.filesTotal * 100) : 0}%` }} /></div>
          <div className="progress-meta"><span>{number(backupProgress.filesDone)} / {number(backupProgress.filesTotal)} {t('فایل', 'files')}</span><span>{formatBytes(backupProgress.bytesDone, locale)} / {formatBytes(backupProgress.totalBytes, locale)}</span></div>
        </section>
      )}

      {backupPreview && (
        <div className="dialog-backdrop" role="presentation"><section className="import-dialog" role="dialog" aria-modal="true" aria-labelledby="backup-title">
          <div className="dialog-heading"><div className="dialog-mark"><Disc3 size={19} /></div><div><p className="section-kicker">{t('پیش‌نمایش بکاپ', 'Backup preview')}</p><h2 id="backup-title">{t(`نسخه در دیسک «${backupPreview.destinationName}»`, `Copy on “${backupPreview.destinationName}”`)}</h2></div><button className="icon-button" type="button" aria-label={t('بستن', 'Close')} onClick={() => setBackupPreview(null)}><X size={17} /></button></div>
          <p className="dialog-copy">{t('فقط فایل‌های اصلیِ دارای checksum معتبر و snapshot سازگار فهرست کتابخانه کپی می‌شوند. فایل‌های موجود بازنویسی نمی‌شوند؛ منبع تا پایان تأیید دست‌نخورده می‌ماند.', 'Only original files with valid checksums and a compatible catalog snapshot are copied. Existing files are not overwritten; the source stays untouched during verification.')}</p>
          <dl className="import-summary"><div><dt>{t('فایل‌های یکتا', 'Unique files')}</dt><dd>{number(backupPreview.assetCount)}</dd></div><div><dt>{t('حجم کل رسانه', 'Total media size')}</dt><dd>{formatBytes(backupPreview.totalBytes, locale)}</dd></div><div><dt>{t('فضای تازهٔ لازم', 'New space needed')}</dt><dd>{formatBytes(backupPreview.copyBytes, locale)}</dd></div><div><dt>{t('فضای آزاد', 'Free space')}</dt><dd>{backupPreview.freeBytes === null ? t('قابل سنجش نبود', 'Unavailable') : formatBytes(backupPreview.freeBytes, locale)}</dd></div><div><dt>{t('مفقود / تغییرکرده', 'Missing / changed')}</dt><dd>{number(backupPreview.missingCount)} / {number(backupPreview.changedCount)}</dd></div></dl>
          {(backupPreview.missingCount > 0 || backupPreview.changedCount > 0) && <div className="dialog-footnote"><CircleHelp size={15} /> {t('تا رفع موارد مفقود یا تغییرکرده، بکاپ کامل آغاز نمی‌شود.', 'Resolve missing or changed files before starting a full backup.')}</div>}
          <div className="dialog-actions"><button className="button button--quiet" type="button" onClick={() => setBackupPreview(null)}>{t('بازگشت', 'Back')}</button><button className="button button--primary" type="button" onClick={() => void beginBackup()} disabled={backupPreview.missingCount > 0 || backupPreview.changedCount > 0}><Disc3 size={16} /> {t('شروع بکاپ تأییدشده', 'Start verified backup')}</button></div>
        </section></div>
      )}

      {restorePreview && (
        <div className="dialog-backdrop" role="presentation"><section className="import-dialog" role="dialog" aria-modal="true" aria-labelledby="restore-title">
          <div className="dialog-heading"><div className="dialog-mark"><ArrowDownToLine size={19} /></div><div><p className="section-kicker">{t('پیش‌نمایش بازیابی', 'Restore preview')}</p><h2 id="restore-title">{t(`ساخت کتابخانهٔ تازه در «${restorePreview.destinationName}»`, `Create a new library on “${restorePreview.destinationName}”`)}</h2></div><button className="icon-button" type="button" aria-label={t('بستن', 'Close')} onClick={() => setRestorePreview(null)}><X size={17} /></button></div>
          <p className="dialog-copy">{t('مقصد بازیابی پوشهٔ تازه‌ای به نام Cutora-Restored می‌گیرد. فایل‌های موجود در مقصد والد دست‌کاری نمی‌شوند و در صورت وجود پوشهٔ هم‌نام، عملیات متوقف می‌شود.', 'Restore creates a new Cutora-Restored folder. Existing files in the parent folder stay untouched; a folder name conflict stops the operation.')}</p>
          <dl className="import-summary"><div><dt>{t('بکاپ', 'Backup')}</dt><dd dir="auto">{restorePreview.backupName}</dd></div><div><dt>{t('فایل‌های یکتا', 'Unique files')}</dt><dd>{number(restorePreview.assetCount)}</dd></div><div><dt>{t('حجم رسانه', 'Media size')}</dt><dd>{formatBytes(restorePreview.totalBytes, locale)}</dd></div><div><dt>{t('مفقود / تغییرکرده', 'Missing / changed')}</dt><dd>{number(restorePreview.missingCount)} / {number(restorePreview.changedCount)}</dd></div><div><dt>{t('موارد موجود در والد مقصد', 'Items in destination parent')}</dt><dd>{number(restorePreview.conflicts)}</dd></div></dl>
          <div className="dialog-footnote"><ShieldCheck size={15} /> {t('پایگاه داده و رسانه جداگانه کپی و با checksum دوباره بررسی می‌شوند.', 'The database and media are copied separately and checked again with checksums.')}</div>
          <div className="dialog-actions"><button className="button button--quiet" type="button" onClick={() => setRestorePreview(null)}>{t('بازگشت', 'Back')}</button><button className="button button--primary" type="button" onClick={() => void beginRestore()} disabled={restorePreview.missingCount > 0 || restorePreview.changedCount > 0 || restoreRunning}><ArrowDownToLine size={16} /> {t('بازیابی به مسیر تازه', 'Restore to new location')}</button></div>
        </section></div>
      )}

      {preferencesOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreferencesOpen(false); }}>
          <section className="import-dialog preferences-dialog" role="dialog" aria-modal="true" aria-labelledby="preferences-title">
            <div className="dialog-heading"><div className="dialog-mark"><Settings2 size={19} /></div><div><p className="section-kicker">{t('نمایش برنامه', 'Appearance')}</p><h2 id="preferences-title">{t('تنظیمات ظاهر کاتورا', 'Cutora display settings')}</h2></div><button className="icon-button" type="button" aria-label={t('بستن', 'Close')} onClick={() => setPreferencesOpen(false)}><X size={17} /></button></div>
            <div className="preference-group"><strong>{t('تم', 'Theme')}</strong><div className="preference-options"><button className={theme === 'dark' ? 'preference-option is-active' : 'preference-option'} type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><Moon size={17} /> {t('تیره', 'Dark')}</button><button className={theme === 'light' ? 'preference-option is-active' : 'preference-option'} type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><Sun size={17} /> {t('روشن', 'Light')}</button></div></div>
            <div className="preference-group"><strong>{t('حرکت رابط', 'Motion')}</strong><div className="preference-options"><button className={motion === 'auto' ? 'preference-option is-active' : 'preference-option'} type="button" aria-pressed={motion === 'auto'} onClick={() => setMotion('auto')}>{t('حرکت نرم', 'Smooth motion')}</button><button className={motion === 'reduced' ? 'preference-option is-active' : 'preference-option'} type="button" aria-pressed={motion === 'reduced'} onClick={() => setMotion('reduced')}>{t('حرکت کمتر', 'Reduced motion')}</button></div></div>
            <div className="preference-group"><strong>{t('زبان', 'Language')}</strong><div className="preference-options"><button className={locale === 'fa' ? 'preference-option is-active' : 'preference-option'} type="button" aria-pressed={locale === 'fa'} onClick={() => setLocale('fa')}>فارسی</button><button className={locale === 'en' ? 'preference-option is-active' : 'preference-option'} type="button" aria-pressed={locale === 'en'} onClick={() => setLocale('en')}>English</button></div><p>{t('ترجمهٔ انگلیسی بخش‌های کتابخانه و انتقال در حال تکمیل است.', 'Library and transfer wording is still being translated.')}</p></div>
          </section>
        </div>
      )}

      <span className="future-integration" aria-hidden="true"><Sparkles size={14} /><span>{t('فقط قابلیت‌های آزموده‌شده فعال می‌شوند', 'Only verified capabilities become available')}</span><ArrowUpRight size={13} /></span>
    </div>
  );
}

function formatBytes(value: number, locale: 'fa' | 'en' = 'fa'): string {
  const numberLocale = locale === 'fa' ? 'fa-IR' : 'en-US';
  if (value < 1024) return `${value.toLocaleString(numberLocale)} ${locale === 'fa' ? 'بایت' : 'B'}`;
  const units = locale === 'fa' ? ['کیلوبایت', 'مگابایت', 'گیگابایت', 'ترابایت'] : ['KB', 'MB', 'GB', 'TB'];
  let size = value / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return `${size.toLocaleString(numberLocale, { maximumFractionDigits: 1 })} ${units[unit]}`;
}

function storageDisplayName(value: string): string {
  return value.replace(/[\\/]+$/u, '').split(/[\\/]/u).at(-1) || 'پوشهٔ انتخاب‌شده';
}

function recoveryStateLabel(state: ImportRecovery['state'], locale: 'fa' | 'en' = 'fa'): string {
  const labels = {
    planned: ['آمادهٔ شروع', 'Ready to start'],
    copying: ['اجرای قبلی ناتمام مانده', 'Previous run was interrupted'],
    completed_with_errors: ['برخی فایل‌ها کامل نشدند', 'Some files need review'],
    cancelled: ['ورود لغو شده', 'Import cancelled'],
  } as const;
  const label = labels[state as keyof typeof labels];
  return label ? label[locale === 'fa' ? 0 : 1] : locale === 'fa' ? 'ورود نیاز به بررسی دارد' : 'Import needs review';
}

function backupStateLabel(state: AppSnapshot['backup']['state']): string {
  if (state === 'pending') return 'در انتظار بکاپ';
  if (state === 'verified') return 'تأییدشده';
  if (state === 'offline') return 'آفلاین';
  if (state === 'needs-review') return 'نیاز به بررسی';
  return 'تنظیم نشده';
}
