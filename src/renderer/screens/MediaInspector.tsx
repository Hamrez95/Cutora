import { useEffect, useRef, useState } from 'react';
import { FileVideo, X } from 'lucide-react';
import type { LibraryAsset, LibraryThumbnail } from '../../shared/contracts';
import { useLanguage } from '../i18n';

export function MediaInspector({ asset, thumbnail, onClose }: { asset: LibraryAsset; thumbnail?: LibraryThumbnail; onClose: () => void }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [playback, setPlayback] = useState<{ url: string; token: string } | null>(null);
  const [proxyBusy, setProxyBusy] = useState(false);
  const [isProxy, setIsProxy] = useState(false);
  const proxyActive = useRef(false);
  const activeToken = useRef<string | null>(null);
  const mounted = useRef(true);
  const { text: t, locale, number } = useLanguage();
  const prepareProxy = async () => {
    proxyActive.current = true;
    setProxyBusy(true);
    setMessage('');
    try {
      const result = await window.cutora.prepareMediaProxy(asset.assetId);
      if (!mounted.current) { await window.cutora.releaseMediaPlayback(result.token); return; }
      if (activeToken.current) await window.cutora.releaseMediaPlayback(activeToken.current);
      activeToken.current = result.token;
      setPlayback(result);
      setIsProxy(true);
    } catch { if (mounted.current) setMessage(t('ساخت پیش‌نمایش متوقف شد یا ممکن نبود. اتصال فایل، تنظیم FFmpeg و فضای cache را بررسی کنید؛ اصل فایل حفظ شده است.', 'Preview stopped or could not be created. Check the source drive, FFmpeg and cache space. The original is unchanged.')); }
    finally { proxyActive.current = false; if (mounted.current) setProxyBusy(false); }
  };
  const preparePlayback = async () => {
    setBusy(true);
    setMessage('');
    try {
      const result = await window.cutora.prepareMediaPlayback(asset.assetId);
      if (!mounted.current) { await window.cutora.releaseMediaPlayback(result.token); return; }
      activeToken.current = result.token;
      setPlayback(result);
    } catch { if (mounted.current) setMessage(t('فایل آفلاین است یا این قالب برای پخش مستقیم پشتیبانی نمی‌شود.', 'The file is offline or its format cannot be played directly.')); }
    finally { if (mounted.current) setBusy(false); }
  };
  const locate = async (action: 'reveal' | 'copy-path') => {
    setBusy(true);
    setMessage('');
    try {
      await window.cutora.locateLibraryAsset(asset.assetId, action);
      if (action === 'copy-path') setMessage(t('مسیر فایل کپی شد.', 'File path copied.'));
    } catch {
      setMessage(t('فایل در دسترس نیست؛ دیسک را وصل و مسیر آرشیو را دوباره بررسی کنید.', 'File unavailable. Connect the drive and locate the archive again.'));
    } finally { setBusy(false); }
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (activeToken.current) void window.cutora.releaseMediaPlayback(activeToken.current).catch(() => undefined);
      if (proxyActive.current) void window.cutora.cancelMediaProxy(asset.assetId).catch(() => undefined);
    };
  }, []);
  return <section className="media-inspector media-inspector--docked" onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }} aria-labelledby="inspector-title">
    <div className="inspector-layout">
      <div className="inspector-preview">
        {playback ? asset.mediaKind === 'audio' ? <audio src={playback.url} controls preload="metadata" onError={() => setMessage(t('پخش این codec ممکن نشد؛ فایل اصلی تغییر نکرده است.', 'This codec could not be played. The original is unchanged.'))} /> : <video src={playback.url} poster={thumbnail?.dataUrl ?? undefined} controls playsInline preload="metadata" onError={() => setMessage(t('پخش این codec ممکن نشد؛ فایل اصلی تغییر نکرده است.', 'This codec could not be played. The original is unchanged.'))} /> : thumbnail?.dataUrl ? <img src={thumbnail.dataUrl} alt={t(`فریم نمونهٔ ${asset.fileName}`, `Sample frame of ${asset.fileName}`)} /> : <FileVideo size={56} strokeWidth={1} />}
        {!playback && ['video', 'audio'].includes(asset.mediaKind) && <button className="button button--primary" type="button" disabled={busy || proxyBusy} onClick={() => void preparePlayback()}>{t('پخش رسانه', 'Play media')}</button>}
        {asset.mediaKind === 'video' && !isProxy && <button className="button button--outline button--small" type="button" disabled={proxyBusy || busy} onClick={() => void prepareProxy()}>{proxyBusy ? t('در حال ساخت پیش‌نمایش سبک…', 'Preparing lightweight preview…') : t('ساخت پیش‌نمایش سبک', 'Create lightweight preview')}</button>}
        {proxyBusy && <button className="button button--quiet button--small" type="button" onClick={() => void window.cutora.cancelMediaProxy(asset.assetId)}>{t('لغو ساخت پیش‌نمایش', 'Cancel preview creation')}</button>}
        {isProxy && <span>{t('نسخهٔ سبک برای بازبینی؛ خروجی نهایی باید از اصل ساخته شود.', 'Lightweight review copy. Use originals for final rendering.')}</span>}
        <span>{playback ? t('پخش محلی از نسخهٔ ثبت‌شده؛ بررسی کامل سلامت جداگانه است.', 'Local playback from the registered copy. Full integrity checks are separate.') : t('فریم نمونه؛ برای دیدن ویدئو پخش رسانه را بزنید.', 'Sample frame. Select Play media to watch the video.')}</span>
      </div>
      <div className="inspector-details">
        <div className="inspector-heading"><h2 id="inspector-title" dir="auto">{asset.fileName}</h2><button className="icon-button" type="button" aria-label={t('بستن جزئیات', 'Close details')} onClick={onClose}><X size={20} /></button></div>
        <p>{t('اطلاعات رسانه از فهرست محلی کتابخانه', 'Media information from your local catalog')}</p>
        <dl>
          <div><dt>{t('نوع', 'Type')}</dt><dd>{asset.mediaKind}</dd></div>
          <div><dt>{t('حجم', 'Size')}</dt><dd>{number(asset.sizeBytes / 1024 / 1024, { maximumFractionDigits: 2 })} MB</dd></div>
          <div><dt>{t('اتصال', 'Availability')}</dt><dd>{asset.availability === 'online' ? t('آنلاین', 'Online') : asset.availability === 'offline' ? t('آفلاین', 'Offline') : t('نامشخص', 'Unknown')}</dd></div>
          <div><dt>{t('خوانایی رسانه', 'Media decoding')}</dt><dd>{asset.mediaHealth === 'valid' ? t('بررسی‌شده', 'Checked') : asset.mediaHealth === 'invalid' ? t('نیاز به بررسی', 'Needs review') : t('هنوز بررسی نشده', 'Not checked yet')}</dd></div>
          <div><dt>{t('تاریخ فایل', 'File date')}</dt><dd>{asset.modifiedMs === null ? t('نامشخص', 'Unknown') : new Date(asset.modifiedMs).toLocaleDateString(locale === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US-u-ca-gregory')}</dd></div>
        </dl>
        <p className="inspector-path" dir="auto">{asset.relativePath ?? asset.fileName}</p>
        <div className="inspector-labels"><button type="button" className="button button--outline button--small" disabled={busy} onClick={() => void locate('reveal')}>{t('نمایش در پوشه', 'Show in folder')}</button><button type="button" className="button button--quiet button--small" disabled={busy} onClick={() => void locate('copy-path')}>{t('کپی مسیر فایل', 'Copy file path')}</button></div>
        {message && <p role="status">{message}</p>}
        <div className="inspector-labels">{asset.labels.map((label) => <span key={`${label.kind}:${label.name}`} dir="auto">{label.name}</span>)}</div>
        <p className="inspector-note">{t('تاریخ فایل لزوماً تاریخ ضبط نیست. نسخهٔ مستقل بکاپ با آنلاین‌بودن فایل تفاوت دارد.', 'The file date may differ from the recording date. An online file does not establish an independent backup.')}</p>
      </div>
    </div>
  </section>;
}
