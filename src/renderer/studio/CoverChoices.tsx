import { useState } from 'react';
import { useLanguage } from '../i18n';

export function CoverChoices({ url, frames, selected, onSelect, disabled }: {
  url: string; frames: number; selected: number; onSelect: (frame: number) => void; disabled: boolean;
}) {
  const { text: t, number } = useLanguage();
  const [loaded, setLoaded] = useState<number[]>([]);
  const [failed, setFailed] = useState(false);
  const positions = [...new Set([Math.floor(frames / 4), Math.floor(frames * 3 / 4), selected])];
  return <div className="cd-row">
    {positions.map(frame => <button key={frame} className="s-button cd-cover" type="button"
      aria-pressed={frame === selected} disabled={disabled || !loaded.includes(frame)} onClick={() => onSelect(frame)}>
      <video src={url} muted playsInline preload="auto"
        onLoadedMetadata={event => { event.currentTarget.currentTime = (frame + .5) / 25; }}
        onSeeked={() => setLoaded(list => list.includes(frame) ? list : [...list, frame])}
        onError={() => setFailed(true)} />
      {t('فریم', 'Frame')} {number(frame)} · {(frame / 25).toFixed(2)} {t('ثانیه', 's')}
    </button>)}
    {failed && <small role="status">{t('نمایش فریم ممکن نشد. شمارهٔ فریم را وارد کن.', 'Frame unavailable. Enter a frame number.')}</small>}
  </div>;
}
