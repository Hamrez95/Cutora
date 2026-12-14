import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Film, Play, X } from 'lucide-react';
import type { FolderMedia } from '../../shared/studio';
import art from '../assets/studio/library-art.png';
import { ThumbnailRequestCache } from './thumbnail-cache';
import { useLanguage } from '../i18n';
export const StudioFeedback = createContext('');

export function FilmLogo() {
  return (
    <svg viewBox="0 0 100 104" aria-hidden="true" className="film-logo">
      <path
        d="M79 15 33 33v44l46 12v-16L49 65V47l30-11V15ZM33 33 22 39v43l45 15 12-8M49 47 33 43M49 65 33 69"
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <path
        d="m40 27 1 13m17-19v13m13-19v14M40 78v12m17-7v12m15-9v8"
        stroke="currentColor"
        strokeWidth="4"
      />
    </svg>
  );
}
export function CoverArt({ type = 'lavender' }: { type?: string }) {
  const viewBox =
    type === 'mint'
      ? '486 209 365 199'
      : type === 'peach'
        ? '61 209 365 199'
        : type === 'camera'
          ? '138 867 310 105'
          : '912 209 374 199';
  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={`cover-art ${type === 'camera' ? 'camera-art' : ''}`}
    >
      <image href={art} width="1586" height="992" />
    </svg>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const error = useContext(StudioFeedback);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const dialog = ref.current!;
    dialog.showModal();
    return () => {
      dialog.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`s-modal ${wide ? 's-modal--wide' : ''}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby={titleId}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <button className="s-icon" aria-label="بستن / Close" onClick={onClose}>
          <X size={22} />
        </button>
      </header>
      {error && (
        <p className="s-dialog-error" role="alert">
          {error}
        </p>
      )}
      {children}
    </dialog>
  );
}
const thumbnailRequests = new ThumbnailRequestCache();
export function MediaThumb({
  asset,
  playable = true,
  attempt = 0,
  onUnavailable,
}: {
  asset: Pick<FolderMedia, 'assetId' | 'folderId' | 'availability' | 'mediaKind' | 'duration'>;
  playable?: boolean;
  attempt?: number;
  onUnavailable?: () => void;
}) {
  const { text: t } = useLanguage();
  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const thumbnailKey = `${asset.folderId}:${asset.assetId}`;
    if (attempt) thumbnailRequests.invalidate(thumbnailKey);
    setThumbnail(null);
    setState('loading');
    setMessage('');
    const load = async (retry: number): Promise<void> => {
      try {
        const result = await thumbnailRequests.load(thumbnailKey, () =>
          window.cutora.folderThumbnail(asset.folderId, asset.assetId),
        );
        if (!active) return;
        setThumbnail(result.dataUrl);
        setMessage(result.message || '');
        setState(result.dataUrl ? 'ready' : 'unavailable');
        if (!result.dataUrl && result.state !== 'no-preview') onUnavailable?.();
      } catch (error) {
        if (!active) return;
        if (retry < 2) {
          retryTimer = setTimeout(
            () => {
              void load(retry + 1);
            },
            500 * (retry + 1),
          );
          return;
        }
        setState('unavailable');
        setMessage(errorText(error));
        onUnavailable?.();
      }
    };
    void load(0);
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [asset.assetId, asset.folderId, asset.availability, attempt]);
  return (
    <div className="s-media-image" data-preview-state={state}>
      {thumbnail ? (
        <img
          src={thumbnail}
          alt=""
          decoding="async"
          onError={() => {
            thumbnailRequests.invalidate(`${asset.folderId}:${asset.assetId}`);
            setThumbnail(null);
            setState('unavailable');
            setMessage(
              t(
                'تصویر خوانده نشد؛ بارگذاری دوبارهٔ تصاویر را بزن.',
                'Image could not be read. Retry previews.',
              ),
            );
            onUnavailable?.();
          }}
        />
      ) : (
        <div className="s-media-placeholder">
          <Film size={34} />
        </div>
      )}
      {state !== 'ready' && (
        <span className="s-preview-status" title={message}>
          {state === 'loading'
            ? t('در حال آماده‌سازی تصویر…', 'Preparing preview…')
            : t('پیش‌نمایش آماده نشد', 'Preview unavailable')}
        </span>
      )}
      {playable && asset.mediaKind === 'video' && (
        <span className="s-play">
          <Play size={22} fill="currentColor" />
        </span>
      )}
      {asset.duration !== null && (
        <span className="s-duration">
          {Math.floor(asset.duration / 60)}:
          {String(Math.floor(asset.duration % 60)).padStart(2, '0')}
        </span>
      )}
    </div>
  );
}
export function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
