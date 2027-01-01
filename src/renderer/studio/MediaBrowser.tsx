import { CreativeShelf } from './CreativeShelf';
import { CreativePicker } from './CreativePicker';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  Clock3,
  Copy,
  Film,
  Folder,
  FolderInput,
  MoreVertical,
  Pencil,
  Play,
  RefreshCw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { reelRequestCount, reelUsage } from '../../shared/reel-usage';
import type { ReelUsage, SpeechReview } from '../../shared/studio';
import type { FolderLibrary, FolderMedia, FolderQuery, ReelBatch, ReelCaptionStyle, ReelComparisonStyle, ReelHistory } from '../../shared/studio';
import { useLanguage } from '../i18n';
import { looks, preset, type Look } from '../../shared/story-look';
import { CoverChoices } from './CoverChoices';
import type { DirectorMessage } from '../../shared/director-local';
import { LocalDirector } from './LocalDirector';
import { TimedReview } from './TimedReview';
import { StyleSamples } from './StyleSamples';
import { ShotChecklist } from './ShotChecklist';
import { maxFusionShots, proposeRecut, parseFusionShots, parseStorySrt, proposeStories, storyDuration, shotWarning, storyCueFrames, storyShotAt, type Story } from '../../shared/reel-story';
import { errorText, MediaThumb, Modal } from './Primitives';
import { DatePicker } from './DatePicker';
import { AnalysisPanel } from './AnalysisPanel';

interface Props {
  desk?: boolean;
  initialSources?: {sources:FolderMedia[]; tags:string[]};
  onEdit: (sources:FolderMedia[], tags?:string[])=>void;
  onHandoff: ()=>void;
  tagMode?: boolean;
  folder: FolderLibrary | null;
  tags: string[];
  search: string;
  revision: number;
  onCreateLibrary?: () => void;
  onError: (s: string) => void;
  onTag: (a: FolderMedia) => void;
  onRename: (a: FolderMedia) => void;
  onDelete: (a: FolderMedia) => Promise<boolean>;
  onTransfer: (a: FolderMedia[], mode: 'copy' | 'move' | 'export') => void;
}
function ReelPlayer({ url, cuts, onError, reviewing, onComment }: {
  onComment?: (frame:number)=>void;
  reviewing: boolean;
  url: string;
  cuts?: ReelBatch['items'][number]['cuts'];
  onError: () => void;
}) {
  const { text: t, number } = useLanguage();
  const player = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (reviewing) player.current?.pause();
  }, [reviewing]);
  const starts = storyCueFrames(cuts ?? []);
  return <>
    <video ref={player} src={url} controls playsInline preload="metadata"
      aria-label={t('پیش‌نمایش ریل', 'Reel preview')} onError={onError}
      onLoadedMetadata={() => setReady(true)}
      onTimeUpdate={cuts?.length ? event => setActive(storyShotAt(starts, event.currentTarget.currentTime)) : undefined} />
    {onComment && <button className="s-button" disabled={!ready} onClick={()=>{
      const video=player.current;
      if (!video) return;
      video.pause();
      onComment(Math.max(0,Math.min(Math.round(video.duration*25)-1,Math.floor(video.currentTime*25))));
    }}>{t('نظر و اصلاح این لحظه','Comment on this moment')}</button>}
    {cuts && cuts.length > 1 && !cuts[0].simultaneous && <label className="s-shot-jump">
      {t('رفتن به نما', 'Jump to shot')}
      <select disabled={!ready} value={active} onChange={event => {
        const index = Number(event.target.value);
        if (!player.current || starts[index] === undefined) return;
        player.current.currentTime = starts[index] / 25;
        setActive(index);
      }}>
        {cuts.map((cut, index) => <option key={index} value={index}>
          {number(index + 1)} · {(starts[index] / 25).toFixed(2)} {t('ثانیه', 's')} · {cut.name || '#' + (cut.source + 1)}
        </option>)}
      </select>
    </label>}
  </>;
}

export function MediaBrowser({
  desk = false,
  onEdit, onHandoff, initialSources,
  tagMode = false,
  folder,
  tags,
  search,
  revision,
  onCreateLibrary,
  onError,
  onTag,
  onRename,
  onDelete,
  onTransfer,
}: Props) {
  const { text: t, locale, number } = useLanguage();
  const [assets, setAssets] = useState<FolderMedia[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [thumbnailAttempt, setThumbnailAttempt] = useState(0);
  const [thumbnailErrors, setThumbnailErrors] = useState(false);
  const previewUnavailable = useCallback(() => setThumbnailErrors(true), []);
  const [days, setDays] = useState<Array<{ date: string; count: number }>>([]);
  useEffect(() => {
    let current = true;
    void window.cutora
      .folderDays(folder?.id || null)
      .then((d) => {
        if (current) setDays(d);
      })
      .catch((e) => onError(errorText(e)));
    return () => {
      current = false;
    };
  }, [folder?.id, revision]);
  const [date, setDate] = useState('');
  const [sort, setSort] = useState<NonNullable<FolderQuery['sort']>>('newest');
  const [fromTime, setFromTime] = useState('');
  const [toTime, setToTime] = useState('');
  const [selected, setSelected] = useState(() => new Map<string,FolderMedia>());
  const [reelBatch, setReelBatch] = useState<ReelBatch | null>(null);
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [batchExpanded, setBatchExpanded] = useState(false);
  const [history, setHistory] = useState<ReelHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [switchingBatch, setSwitchingBatch] = useState(false);
  const usageLabel = ({ reserved, unknownItems }: ReelUsage) => unknownItems
    ? t(`ثبت‌شده: ${number(reserved)} · نامشخص: ${number(unknownItems)} مورد`,
      `Recorded: ${number(reserved)} · Unknown: ${number(unknownItems)} items`)
    : number(reserved);

  const refreshHistory = async () => {
    setHistoryLoading(true);
    setHistoryError(false);
    try {
      setHistory(await window.cutora.reelFactoryHistory());
    } catch {
      setHistoryError(true);
    } finally {
      setHistoryLoading(false);
    }
  };
  const selectReelBatch = async (id: string) => {
    setSwitchingBatch(true);
    try {
      const status = await window.cutora.reelFactoryStatus(id);
      localStorage.setItem('cutora-reel-factory-batch', status.id);
      setStatusUnavailable(false);
      setReelBatch(status);
      setHistoryOpen(false);
      setBatchExpanded(true);
      setReelPreviewIndex(null);
      if (status.items.length===1) pendingPreview.current=status.id;
    } catch {
      setHistoryError(true);
    } finally {
      setSwitchingBatch(false);
    }
  };
  const [sendingReels, setSendingReels] = useState(false);
  useEffect(() => {
    if (!desk) return;
    const id = localStorage.getItem('cutora-reel-factory-batch');
    let active = true;
    if (id) void window.cutora.reelFactoryStatus(id).then((status) => {
      if (active) {
        setReelBatch((current) => current ?? status);
        if (!initialSources) {
          setBatchExpanded(true);
          if (status.items.length===1) pendingPreview.current=status.id;
        }
      }
    }).catch(() => { if (active) setStatusUnavailable(true); });
    return () => { active = false; };
  }, []);
  const activeReelBatch = reelBatch?.items.some(({ state }) =>
    ['queued', 'preparing', 'transcribing', 'planning', 'rendering', 'finalizing'].includes(state));
  const reelBatchId = reelBatch?.id;
  useEffect(() => {
    if (!reelBatchId) return;
    let active = true;
    const timer = setInterval(() => {
      void window.cutora.reelFactoryStatus(reelBatchId).then((status) => {
        if (active) { setReelBatch(current => current?.id === status.id ? status : current); setStatusUnavailable(false); }
      }).catch(() => { if (active) setStatusUnavailable(true); });
    }, 2500);
    return () => { active = false; clearInterval(timer); };
  }, [reelBatchId]);
  const [reelPreviewIndex, setReelPreviewIndex] = useState<number | null>(null);
  const pendingPreview = useRef<string | undefined>(undefined);
  const singleState = reelBatch?.items.length === 1 ? reelBatch.items[0].state : undefined;
  useEffect(() => {
    if (!reelBatchId || pendingPreview.current !== reelBatchId) return;
    if (!batchExpanded || historyOpen || singleState === 'failed' || singleState === 'needs-review') {
      pendingPreview.current = undefined;
    } else if (singleState === 'preview-ready') {
      pendingPreview.current = undefined;
      setComparisonStyle(undefined);
      setReelPreviewIndex(0);
    }
  }, [reelBatchId, singleState, batchExpanded, historyOpen]);
  const [reelPlayback, setReelPlayback] = useState<{ key: string; token: string; url: string } | null>(null);
  const [failedPlayback, setFailedPlayback] = useState<string>();
  const [comparisonStyle, setComparisonStyle] = useState<ReelComparisonStyle>();
  // Do not expose approval for the new selection while the old token is still mounted.
  const playbackKey = [reelBatchId, reelPreviewIndex, comparisonStyle,
    reelPreviewIndex === null ? undefined : reelBatch?.items[reelPreviewIndex]?.storyHash].join(':');
  const reelPreview = reelPlayback?.key === playbackKey ? reelPlayback : null;
  const reelPreviewError = failedPlayback === playbackKey;
  const [comparisonChoice, setComparisonChoice] = useState<ReelComparisonStyle>('plain');
  const [comparisonLaunch, setComparisonLaunch] = useState<string>();
  const selectedReel = reelPreviewIndex !== null ? reelBatch?.items[reelPreviewIndex] : undefined;
  const activeVariant = comparisonStyle ? selectedReel?.captionComparisons?.[comparisonStyle] : undefined;
  const comparisonStage = selectedReel?.captionComparisons?.[comparisonChoice]?.state;
  const comparisonKey = `${reelBatchId}:${reelPreviewIndex}:${comparisonChoice}`;
  useEffect(() => {
    if (!comparisonLaunch) return;
    if (comparisonLaunch !== comparisonKey || comparisonStage === 'rendering' || comparisonStage === 'ready') {
      setComparisonLaunch(undefined);
      return;
    }
    const timer = setTimeout(() => setComparisonLaunch(undefined), 15_000);
    return () => clearTimeout(timer);
  }, [comparisonLaunch, comparisonKey, comparisonStage]);
  useEffect(() => {
    if (!reelBatchId || reelPreviewIndex === null || historyOpen) return;
    let active = true;
    let token: string | undefined;
    const release = (value: string) => void window.cutora.releaseMediaPlayback(value).catch(() => undefined);
    setReelPlayback(null);
    setFailedPlayback(undefined);
    void window.cutora.prepareReelFactoryPreview(reelBatchId, reelPreviewIndex, comparisonStyle).then(value => {
      if (!active) { release(value.token); return; }
      token = value.token;
      setReelPlayback({ ...value, key: playbackKey });
    }).catch(() => { if (active) setFailedPlayback(playbackKey); });
    return () => { active = false; if (token) release(token); };
  }, [reelBatchId, reelPreviewIndex, historyOpen, comparisonStyle, playbackKey]);
  const [inspected, setInspected] = useState<FolderMedia | null>(null);
  const previewVideo=useRef<HTMLVideoElement>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteFile = async (asset: FolderMedia) => {
    if (deleting) return;
    setDeleting(true);
    setPlayback(null);
    try { if (await onDelete(asset)) { setInspected(null); setSelected(new Map()); } }
    finally { setDeleting(false); }
  };
  const [menu, setMenu] = useState<FolderMedia | null>(null);
  const [top, setTop] = useState(0);
  const [columns, setColumns] = useState(3);
  const [height, setHeight] = useState(600);
  const grid = useRef<HTMLDivElement>(null);
  const request = useRef(0);
  const [playback, setPlayback] = useState<{
    url: string;
    token: string;
  } | null>(null);
  const [playError, setPlayError] = useState('');
  const query: FolderQuery = {
    ...(folder ? { folderId: folder.id } : {}),
    search,
    sort,
    tags,
    date: date || undefined,
    fromTime: fromTime || undefined,
    toTime: toTime || undefined,
    offset: 0,
    limit: 72,
  };
  const queryKey = JSON.stringify(query);
  useEffect(() => { if (!desk) setSelected(new Map()); setInspected(null); setAssets([]); }, [queryKey,desk]);
  useEffect(() => {
    const id = ++request.current;
    setLoading(true);
    setTop(0);
    if (grid.current) grid.current.scrollTop = 0;
    void window.cutora
      .listFolderMedia(JSON.parse(queryKey))
      .then((p) => {
        if (id === request.current) {
          setAssets(p.items);
          setTotal(p.total);
        }
      })
      .catch((e) => {
        if (id === request.current) onError(errorText(e));
      })
      .finally(() => {
        if (id === request.current) setLoading(false);
      });
  }, [queryKey, revision]);
  useEffect(() => {
    const element = grid.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setColumns(entry.contentRect.width < 620 ? 2 : 3);
      setHeight(entry.contentRect.height);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    setPlayback(null);
    setPlayError('');
    if (!inspected || !['video', 'audio'].includes(inspected.mediaKind)) return;
    let current = true;
    let token: string | null = null;
    void window.cutora
      .folderPlayback(inspected.folderId, inspected.assetId)
      .then((p) => {
        token = p.token;
        if (current) setPlayback(p);
        else void window.cutora.releaseMediaPlayback(p.token);
      })
      .catch((e) => {
        if (current) setPlayError(errorText(e));
      });
    return () => {
      current = false;
      if (token) void window.cutora.releaseMediaPlayback(token).catch(() => undefined);
    };
  }, [inspected?.assetId, inspected?.folderId, revision]);
  useEffect(() => {
    if (inspected) {
      const updated = assets.find(
        (a) => a.assetId === inspected.assetId && a.folderId === inspected.folderId,
      );
      if (updated) setInspected(updated);
    }
  }, [assets]);
  const [moreBusy, setMoreBusy] = useState(false);
  const loadMore = async () => {
    if (moreBusy || assets.length >= total) return;
    setMoreBusy(true);
    const id = request.current;
    try {
      const p = await window.cutora.listFolderMedia({
        ...JSON.parse(queryKey),
        offset: assets.length,
      });
      if (id === request.current) setAssets((a) => [...a, ...p.items]);
    } catch (e) {
      onError(errorText(e));
    } finally {
      setMoreBusy(false);
    }
  };
  const toggle = (a: FolderMedia) =>
    setSelected((s) => {
      const next = new Map(s);
      const key = `${a.folderId}:${a.assetId}`;
      if (next.has(key)) next.delete(key);
      else next.set(key,a);
      return next;
    });
  const selectAll = async () => {
    if (total > 5000) {
      onError(
        t(
          'برای انتخاب همه، اول نتیجه‌ها رو به کمتر از ۵۰۰۰ برسون.',
          'Narrow the results to fewer than 5,000 first.',
        ),
      );
      return;
    }
    setLoading(true);
    const queryRequest = request.current;
    try {
      const all: FolderMedia[] = [];
      for (let offset = 0; offset < total; offset += 100) {
        const p = await window.cutora.listFolderMedia({
          ...JSON.parse(queryKey),
          offset,
          limit: 100,
        });
        all.push(...p.items);
        if (!p.items.length) break;
      }
      if (request.current === queryRequest) {
        setAssets(all);
        setSelected(new Map(all.map((a) => [`${a.folderId}:${a.assetId}`,a])));
      }
    } catch (e) {
      onError(errorText(e));
    } finally {
      if (request.current === queryRequest) setLoading(false);
    }
  };
  const picked = desk ? [...selected.values()] : assets.filter((a) => selected.has(`${a.folderId}:${a.assetId}`));
  const pickedVideos = picked.filter((a) => a.mediaKind === 'video');
  const [models, setModels] = useState<{ slug: string; name: string }[]>([]);
  const [connecting, setConnecting] = useState(false);
  const [model, setModel] = useState('');
  const [captionStyle, setCaptionStyle] = useState<ReelCaptionStyle>('default');
  const captionChoices: Record<ReelCaptionStyle, string> = {
    default: t('زیرنویس پیش‌فرض', 'Default captions'), plain: t('عبارتی', 'Phrase captions'),
    color: t('کلمه‌ای: تغییر رنگ', 'Word-by-word: color'), fill: t('کلمه‌ای: پرشدن', 'Word-by-word: fill'),
  };
  const toggleConnection = async () => {
    setConnecting(true);
    try {
      if (models.length) {
        await window.cutora.disconnectChatGPT();
        setModels([]);
        setModel('');
      } else {
        const choices = await window.cutora.connectChatGPT();
        setModels(choices);
        setModel(choices[0].slug);
      }
    } catch (error) { onError(errorText(error)); }
    finally { setConnecting(false); }
  };
  const [review, setReview] = useState<(SpeechReview & { edited?: boolean; frame?:number; imported?: boolean; initialStyle?: SpeechReview["style"]; id: string; index: number; texts: string[] }) | null>(null);
  const [resolveBusy,setResolveBusy] = useState(false);
  const [copied,setCopied] = useState<string>();
  const [verified,setVerified] = useState<string>();
  const resolveProject = async (id:string,index:number,action:'copy'|'verify') => {
    if (resolveBusy) return;
    setResolveBusy(true);
    try {
      await window.cutora.resolveProject(id,index,action);
      if (action === 'copy') setCopied(`${id}:${index}`);
      else setVerified(`${id}:${index}`);
    } catch (error) { onError(errorText(error)); }
    finally { setResolveBusy(false); }
  };
  const resolveActions = (id: string, index: number) => (
    <div className="s-outline s-resolve-actions">
      <strong>{t('بستهٔ داوینچی آماده است','Resolve package ready')}</strong>
      {verified !== `${id}:${index}` && <small>{t('در داوینچی یک پروژه باز کن. با F6 کنسول Lua را باز کن، فرمان را بچسبان و Enter بزن. پس از رندر، خروجی را بررسی کن.',
        'Open a project in Resolve. Press F6, paste the command in the Lua console and press Enter. Verify after rendering.')}</small>}
      {verified === `${id}:${index}` && <div className="cd-row">
        <small>{t('خروجی‌های جداگانه · قاب کامل با حاشیهٔ سیاه','Additional exports · full frame with black padding')}</small>
        {(['square','landscape','vertical'] as const).map(preset=><button key={preset} className="s-button" disabled={resolveBusy}
          onClick={async()=>{
            setResolveBusy(true);
            try { await window.cutora.exportResolveVersion(id,index,preset); }
            catch(error) { onError(errorText(error)); }
            finally { setResolveBusy(false); }
          }}>{preset==='square'?t('مربع ۱:۱','Square 1:1'):preset==='landscape'?t('افقی ۱۶:۹','Landscape 16:9'):t('عمودی ۷۲۰p','Portrait 720p')}</button>)}
      </div>}
      {verified === `${id}:${index}` && <small role="status">
        {t('پروژه و ویدیو بررسی شدند. گزارش در پوشهٔ خروجی ذخیره شد.', 'Project and video checked. Report saved in the export folder.')}
      </small>}
      <div className="cd-row">
        <button className="s-button" disabled={resolveBusy}
          onClick={()=>void window.cutora.openProductionResolve().catch(error=>onError(errorText(error)))}>
          {t('باز کردن داوینچی','Open Resolve')}
        </button>
        <button className="s-button" disabled={resolveBusy} onClick={()=>void resolveProject(id,index,'copy')}>
          {copied===`${id}:${index}` ? t('فرمان کپی شد','Copied') : t('کپی فرمان داوینچی','Copy Resolve command')}
        </button>
        <button className="s-button" disabled={resolveBusy} onClick={()=>void resolveProject(id,index,'verify')}>
          {resolveBusy ? t('در حال بررسی…','Checking…') : t('بررسی و باز کردن پروژه و ویدیو','Verify and open project and video')}
        </button>
        <button className="s-button" onClick={()=>void window.cutora.openStoryDelivery(id,index).catch(e=>onError(errorText(e)))}>
          {t('پوشهٔ بسته','Package folder')}
        </button>
      </div>
    </div>
  );
  const [reviewBusy, setReviewBusy] = useState(false);
  const speechAudio = useRef<HTMLAudioElement>(null);
  const subtitleInput = useRef<HTMLTextAreaElement>(null);
  const cutList = useRef<HTMLTextAreaElement>(null);
  const [listening, setListening] = useState<number>();
  const [audioUnavailable, setAudioUnavailable] = useState(false);
  const reviewUrl = review && review.id === reelBatchId && review.index === reelPreviewIndex && !audioUnavailable
    ? reelPreview?.url : undefined;
  const attachSpeechAudio = useCallback((audio: HTMLAudioElement | null) => {
    speechAudio.current?.pause();
    speechAudio.current = audio;
  }, []);
  const editSpeech = async (id: string, index: number, frame?:number) => {
    setReviewBusy(true);
    try {
      const data = await window.cutora.readStorySpeech(id, index);
      setListening(undefined);
      setAudioUnavailable(false);
      setReview({ ...data, frame, initialStyle:data.style, id, index, texts: data.cues.map(cue => cue.text) });
    } catch (error) {
      onError(errorText(error));
    } finally { setReviewBusy(false); }
  };
  const submitSpeech = async () => {
    if (!review || reviewBusy) return;
    setReviewBusy(true);
    try {
      const texts = review.imported ? review.cues.map((cue,i)=>({...cue,text:review.texts[i]})) : review.texts;
      const batch = await window.cutora.reviseStorySpeech(review.id, review.index, review.hash, texts, review.style,
        review.edited ? { ...review.presentation, title: review.title, coverDesign:review.coverDesign,
          ...(review.clicks ? {clicks:review.clicks} : {}) } : undefined);
      if (!batch) return;
      localStorage.setItem('cutora-reel-factory-batch', batch.id);
      pendingPreview.current = batch.id;
      setReelBatch(batch);
      setComparisonStyle(undefined);
      setReelPreviewIndex(null);
      setStatusUnavailable(false);
      setReview(null);
      if (historyOpen && !historyLoading) void refreshHistory();
    } catch (error) {
      onError(errorText(error));
    } finally { setReviewBusy(false); }
  };
  const updateCover = (coverFrame: number) => {
    if (!review) return;
    const social = { caption: '', hashtags: '', description: '', ...review.presentation?.social, coverFrame };
    setReview({ ...review, edited: true, presentation: { ...review.presentation, social } });
  };
  const [messages,setMessages] = useState<DirectorMessage[]>([]);
  const [lastDraft, setLastDraft] = useState<{ key: string; batchId: string; sources: FolderMedia[]; stories: Story[]; messages: DirectorMessage[] } | null>(null);
  const [drafts, setDrafts] = useState<Story[] | null>(null);
  const [draftSources, setDraftSources] = useState<FolderMedia[]>([]);
  const [hasTinyAsr, setHasTinyAsr] = useState<boolean>();
  const editing = !!drafts;
  useEffect(() => {
    if (!editing) return;
    let active = true;
    setHasTinyAsr(undefined);
    void window.cutora.tinyAsrInstalled().then(value => {
      if (active) setHasTinyAsr(value);
    }, () => { if (active) setHasTinyAsr(false); });
    return () => { active = false; };
  }, [editing]);
  const draftKey = pickedVideos.map(v => `${v.folderId}:${v.assetId}`).join(',');
  const enqueueLock = useRef(false);
  const [savedDrafts, setSavedDrafts] = useState<Awaited<ReturnType<typeof window.cutora.listDirectorDrafts>>>();
  const [saved, setSaved] = useState<{stories: Story[]; messages: DirectorMessage[]}>();
  const [brief,setBrief] = useState('');
  const [suggestion,setSuggestion] = useState<import('../../shared/story-proposal').StoryProposal>();
  const suggest = async () => {
    if (!drafts || !brief.trim() || enqueueLock.current) return;
    enqueueLock.current = true;
    setSendingReels(true);
    setSuggestion(undefined);
    try {
      const proposal = await window.cutora.suggestStory(
        draftSources.map(({folderId,assetId})=>({folderId,assetId})),drafts[0],brief.trim());
      setSuggestion(proposal);
    } catch (error) { onError(errorText(error)); }
    finally { enqueueLock.current = false; setSendingReels(false); }
  };
  const saveDraft = async () => {
    if (!drafts || enqueueLock.current) return;
    enqueueLock.current = true;
    setSendingReels(true);
    try {
      await window.cutora.saveDirectorDraft(draftSources.map(({folderId, assetId}) => ({folderId, assetId})), drafts, messages);
      setSaved({stories: drafts, messages});
      setSavedDrafts(undefined);
    } catch (error) { onError(errorText(error)); }
    finally { enqueueLock.current = false; setSendingReels(false); }
  };
  const restoreDraft = async (id?: string) => {
    if (enqueueLock.current) return;
    enqueueLock.current = true;
    setSendingReels(true);
    try {
      if (!id) {
        setSavedDrafts(await window.cutora.listDirectorDrafts());
        return;
      }
      const snapshot = await window.cutora.loadDirectorDraft(id);
      setMessages(snapshot.messages);
      setSuggestion(undefined);
      setDraftSources(snapshot.files);
      setRecut(undefined);
      setDrafts(snapshot.stories);
      setSaved({stories: snapshot.stories, messages: snapshot.messages});
      setSavedDrafts(undefined);
    } catch (error) { onError(errorText(error)); }
    finally { enqueueLock.current = false; setSendingReels(false); }
  };
  const sendReels = async (stories?: Story[], sources = pickedVideos) => {
    if (enqueueLock.current || !sources.length) return;
    enqueueLock.current = true;
    setSendingReels(true);
    try {
      const batch = await window.cutora.sendToReelFactory(
        sources.map(({ folderId, assetId }) => ({ folderId, assetId })), stories ? undefined : model || undefined, stories ? 'default' : captionStyle, stories, stories ? messages : undefined,
      );
      localStorage.setItem('cutora-reel-factory-batch', batch.id);
      if (stories) setLastDraft({key: sources.map(v => `${v.folderId}:${v.assetId}`).join(','), batchId:batch.id, sources, stories, messages});
      setDrafts(null);
      pendingPreview.current = stories?.length === 1 ? batch.id : undefined;
      setReelBatch(batch);
      setReelPreviewIndex(null);
      setHistoryOpen(false);
      setBatchExpanded(true);
      setStatusUnavailable(false);
    } catch (error) {
      onError(errorText(error));
    } finally { enqueueLock.current = false; setSendingReels(false); }
  };
  const [recut,setRecut] = useState<{index:number; from:number}[]>();
  const [editRecut,setEditRecut] = useState(false);
  const reopen = async (id: string, changeCuts?: {frame?:number}) => {
    if (enqueueLock.current) return;
    enqueueLock.current = true;
    setSendingReels(true);
    try {
      const saved = !changeCuts && reelBatch?.id === id && !reelBatch.canReopen && lastDraft?.batchId === id
        ? { files: lastDraft.sources, stories: lastDraft.stories, messages: lastDraft.messages }
        : await window.cutora.reopenStory(id);
      const cuts = selectedReel?.cuts;
      const proposal = changeCuts && cuts && saved.stories.length===1
        ? proposeRecut(saved.stories[0],saved.files,cuts,
            changeCuts.frame===undefined ? undefined : storyShotAt(storyCueFrames(cuts),changeCuts.frame/25))
        : undefined;
      setMessages(saved.messages);
      setSuggestion(undefined);
      setDraftSources(saved.files);
      setRecut(changeCuts ? proposal?.changes ?? [] : undefined);
      setEditRecut(!proposal);
      setReview(null);
      setDrafts(proposal ? [proposal.story] : saved.stories);
    } catch (error) { onError(errorText(error)); }
    finally { enqueueLock.current = false; setSendingReels(false); }
  };
  const startStory = (series: boolean, sources = pickedVideos, storyTags=tags) => {
    if (!desk) {
      onEdit(sources,series ? storyTags : []);
      return;
    }
    try {
      if (sources.some(a => a.availability === 'offline')) throw Error(t('فایل آفلاین است؛ کتابخانه را دوباره وصل کن.', 'A file is offline; reconnect its library.'));
      const next = proposeStories(sources, series, locale === 'fa', storyTags);
      setMessages([]);
      setDraftSources(sources);
      setSuggestion(undefined);
      setBrief('');
      setRecut(undefined);
      setDrafts(next);
    }
    catch (error) { onError(errorText(error)); }
  };
  useEffect(()=>{
    if (!initialSources || !desk) return;
    startStory(initialSources.tags.length===2,initialSources.sources,initialSources.tags);
    onHandoff();
  },[initialSources,desk]);
  const reelSendButton = (
    <details className="s-advanced-actions">
    <summary>{t('گزینه‌های پیشرفته', 'Advanced options')}</summary>
    <div className="s-advanced-controls">
    <button className="s-button" disabled={sendingReels || connecting} onClick={() => void toggleConnection()}>
      {connecting ? t('ورود را در مرورگر کامل کنید…', 'Finish in browser…') :
        models.length ? t('قطع اتصال ChatGPT', 'Disconnect ChatGPT') : t('ورود با ChatGPT', 'Sign in with ChatGPT')}
    </button>
    {models.length > 0 && <button className="s-button" onClick={() => void window.cutora.chatGPTUsage()}>
      {t('مدیریت مصرف', 'Manage usage')}
    </button>}
    <select className="s-button" aria-label={t('مدل تدوین', 'Editing model')}
      disabled={connecting || sendingReels} value={model} onChange={event => setModel(event.target.value)}>
      <option value="">{t('محلی · Qwen', 'Local · Qwen')}</option>
      {models.map(m => <option key={m.slug} value={m.slug}>{m.name}</option>)}
    </select>
    <select className="s-button" aria-label={t('سبک زیرنویس ریل', 'Reel caption style')}
      disabled={sendingReels} value={captionStyle} onChange={event => {
        const value = event.target.value;
        if (value === 'default' || value === 'plain' || value === 'color' || value === 'fill') setCaptionStyle(value);
      }}>
      {Object.entries(captionChoices).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
    <button className="s-button" disabled={connecting || sendingReels || !pickedVideos.length} onClick={() => void sendReels()}>
      <Film size={18} />
      {sendingReels ? t('در حال ارسال…', 'Sending…') : t('هر فایل یک ریل', 'One reel per clip')}
    </button>
    {lastDraft?.key === draftKey && pickedVideos.length > 0 && <button className="s-button" disabled={sendingReels}
      onClick={() => void reopen(lastDraft.batchId)}>{t('ویرایش و مقایسهٔ مجدد', 'Revise and compare')}</button>}
    {tagMode && <button className="s-button" disabled={sendingReels || pickedVideos.length < 2 || tags.length !== 2} onClick={() => startStory(true)}>{t('سه روایت از دو تگ · محلی', 'Three stories from two tags · local')}</button>}
    </div>
    </details>
  );
  const pickReasons = {
    visual: t('بازهٔ تصویری با امتیاز بالاتر', 'Higher visual score'),
    similar: t('میانه؛ تفاوت کافی نبود', 'Middle · similar samples'),
    sparse: t('میانه؛ نمونه‌ها برای مقایسه کافی نبود', 'Middle · sparse samples'),
    unavailable: t('میانه؛ تحلیل تصویر در دسترس نبود', 'Middle · analysis unavailable'),
    manual: t('شروع دستی', 'Manual start'),
    whole: t('تمام بخش', 'Whole section'),
  };
  const rowHeight = 334;
  const rows = Math.ceil(assets.length / columns);
  const start = Math.max(0, Math.floor(top / rowHeight) - 1);
  const end = Math.min(rows, start + Math.ceil(height / rowHeight) + 3);
  return (
    <div className={`s-browser ${desk?'s-desk':''} ${desk && (historyOpen || savedDrafts || (reelBatch && batchExpanded))?'s-show-results':''}`}>
      {desk && <div className="s-desk-bar">
        {(historyOpen || savedDrafts || (batchExpanded && reelBatch)) ? <button className="s-button s-primary" onClick={()=>{
          setHistoryOpen(false);
          setSavedDrafts(undefined);
          setBatchExpanded(false);
          setReelPreviewIndex(null);
        }}>{t('انتخاب ویدئو و شروع تدوین','Select video and start editing')}</button> :
          <button className="s-button s-primary" disabled={loading || sendingReels || !pickedVideos.length} onClick={()=>onEdit(pickedVideos,[])}>
            {t('شروع تولید محتوا','Start creating content')}
          </button>}
        {!historyOpen && !savedDrafts && !(batchExpanded && reelBatch) &&
          <button className="s-button" disabled={loading || sendingReels || !pickedVideos.length}
            onClick={()=>startStory(false)}>{t('پیش‌نمایش سریع محلی','Local quick preview')}</button>}

        {reelBatch && <button className="s-button" aria-pressed={batchExpanded} onClick={()=>{
          if (reelBatch.items.length===1 && reelPreviewIndex===null) pendingPreview.current=reelBatch.id;
          setHistoryOpen(false);
          setSavedDrafts(undefined);
          setBatchExpanded(true);
        }}>{t('تدوین فعلی','Current edit')}{activeReelBatch && ' · '+t('در حال پردازش','Processing')}</button>}
        <button className="s-button" aria-pressed={historyOpen} onClick={()=>{
          setSavedDrafts(undefined);
          setHistoryOpen(!historyOpen);
          setBatchExpanded(false);
          setReelPreviewIndex(null);
          if (!historyOpen) void refreshHistory();
        }}>{t('تاریخچهٔ تدوین','Edit history')}</button>
        <button className="s-button" disabled={sendingReels} aria-pressed={!!savedDrafts} onClick={()=>{
          setHistoryOpen(false);
          setBatchExpanded(false);
          setReelPreviewIndex(null);
          if (savedDrafts) setSavedDrafts(undefined);
          else void restoreDraft();
        }}>{t('پیش‌نویس‌های ذخیره‌شده','Saved drafts')}</button>
      </div>}
      {review && <Modal wide title={t('بازبینی پیش‌نمایش و کاور', 'Review preview and cover')}
        onClose={() => { if (!reviewBusy) setReview(null); }}>
        {review.frame === undefined && <p>{t('نام‌ها و عددها را بررسی کن. پیش‌نمایش قبلی در تاریخچه می‌ماند.',
          'Check names and numbers. The previous preview stays in history.')}</p>}
        {review.frame !== undefined && <TimedReview review={review} frame={review.frame}
          recut={reelBatch?.items.length===1 && selectedReel?.cuts?.length ? frame=>void reopen(review.id,{frame}) : undefined}
          cuts={storyCueFrames(selectedReel?.cuts??[])} disabled={reviewBusy||sendingReels} onError={onError}
          update={patch=>setReview(current=>current?.hash===review.hash ? {...current,...patch} : current)}/>}
        {review.fusion && review.cues.length > 0 && <details>
          <summary>{t('جایگزینی زیرنویس با SRT','Replace captions from SRT')}</summary>
          <label>{t('متن SRT را اینجا بچسبان. هر عبارت باید داخل یک نما باشد.','Paste SRT here. Each cue must fit within one shot.')}
            <textarea dir="auto" maxLength={65536} rows={4} disabled={reviewBusy} ref={subtitleInput}/>
          </label>
          <button className="s-button" disabled={reviewBusy} onClick={()=>{
            try {
              const cues = parseStorySrt(subtitleInput.current?.value ?? '', review.frames);
              setReview({...review, imported:true, edited:true, cues, texts:cues.map(cue=>cue.text)});
              setListening(undefined);
              speechAudio.current?.pause();
            } catch(error) { onError(errorText(error)); }
          }}>{t('اعمال زیرنویس','Apply captions')}</button>
        </details>}
        {review.cues.length > 0 && <div className="s-speech-review">
          {review.cues.map((cue, i) => <div key={i}>
            {reviewUrl &&
              <button type="button" className="s-button" disabled={reviewBusy}
                aria-label={t('شنیدن عبارت', 'Listen to phrase') + ' ' + number(i + 1)}
                aria-pressed={listening === i} onClick={() => {
                  const audio = speechAudio.current;
                  if (!audio) return;
                  audio.pause();
                  if (listening === i) { setListening(undefined); return; }
                  audio.currentTime = Math.max(0, cue.startMs - 160) / 1000;
                  setListening(i);
                  void audio.play().catch(error => {
                    if (error.name !== 'AbortError' && speechAudio.current === audio) setAudioUnavailable(true);
                  });
                }}>{listening === i ? t('توقف', 'Stop') : t('شنیدن', 'Listen')}</button>}
            <span dir="ltr">{(cue.startMs / 1000).toFixed(2)} – {(cue.endMs / 1000).toFixed(2)} s</span>
            <input aria-label={t('متن عبارت', 'Phrase text') + ' ' + number(i + 1)} dir="auto" maxLength={80} disabled={reviewBusy} value={review.texts[i]}
              onChange={event => setReview({ ...review, texts: review.texts.map((v, j) => i === j ? event.target.value : v) })} />
          </div>)}
        </div>}
        {review.cues.length > 0 && reviewUrl &&
          <audio ref={attachSpeechAudio} src={reviewUrl} preload="metadata"
            onError={() => setAudioUnavailable(true)}
            onEnded={() => setListening(undefined)}
            onTimeUpdate={event => {
              if (listening !== undefined && !event.currentTarget.seeking &&
                  event.currentTarget.currentTime * 1000 >= review.cues[listening].endMs + 160) {
                event.currentTarget.pause();
                setListening(undefined);
              }
            }} />}
        {audioUnavailable && <small role="status">{t('پخش صدا ممکن نشد. هنوز می‌توانی متن را اصلاح کنی.', 'Audio unavailable. You can still edit the text.')}</small>}
        <div className="cd-row">
          {review.cues.length > 0 && <label>{t('جای زیرنویس','Placement')}
            <select disabled={reviewBusy} value={review.presentation?.captionPosition??'bottom'}
              onChange={e=>setReview({...review,edited:true,presentation:{...review.presentation,
                captionPosition:e.target.value as Story['captionPosition']}})}>
              <option value="top">{t('بالا','Top')}</option><option value="middle">{t('وسط','Middle')}</option>
              <option value="bottom">{t('پایین','Bottom')}</option>
            </select>
          </label>}
          <label>{t('رنگ','Look')}
            <select disabled={reviewBusy} value={review.presentation?.grade?.look??''}
              onChange={e=>setReview({...review,edited:true,presentation:{...review.presentation,
                grade:e.target.value?preset(e.target.value as Look):undefined}})}>
              <option value="">{t('بدون پریست','No preset')}</option>
              {Object.entries(looks).map(([id,item])=><option key={id} value={id}>{t(item.fa,item.en)}</option>)}
            </select>
          </label>
          {review.presentation?.grade && <label><input disabled={reviewBusy} type="checkbox"
            checked={review.presentation.grade.assumeSDR} onChange={e=>setReview({...review,edited:true,
              presentation:{...review.presentation,grade:{...review.presentation!.grade!,assumeSDR:e.target.checked}}})}/>
            {t('تأیید SDR برای فایل بدون اطلاعات رنگ','Confirm SDR for untagged sources')}</label>}
          <label>{t('فریم کاور','Cover frame')}
            <input disabled={reviewBusy} type="number" min={0} max={review.frames - 1} value={review.presentation?.social?.coverFrame??10}
              onChange={e=>updateCover(+e.target.value)}/>
          </label>
        </div>
        {reviewUrl && review.covers && <div className="s-ai-covers">
          {review.covers.map((title,index)=>{
            const frame = Math.floor(review.frames * [0.72,0.48,0.96][index]);
            return <button className="s-button" key={index} disabled={reviewBusy} aria-pressed={review.coverDesign===index}
              onClick={()=>setReview({...review,edited:true,coverDesign:index,presentation:{...review.presentation,
                social:{caption:'',hashtags:'',description:'',...review.presentation?.social,coverFrame:frame}}})}>
              <video src={reviewUrl} muted preload="auto" onLoadedMetadata={event=>{event.currentTarget.currentTime=frame/25;}}/>
              <strong>{title}</strong>
            </button>;
          })}
        </div>}
        {reviewUrl && <CoverChoices url={reviewUrl} frames={review.frames} selected={review.presentation?.social?.coverFrame??10}
          disabled={reviewBusy} onSelect={updateCover}/>}
        <label>{t('عنوان خروجی','Output title')}
          <input dir="auto" maxLength={90} value={review.title} disabled={reviewBusy}
            onChange={e=>setReview({...review,edited:true,title:e.target.value})}/>
        </label>
        <details>
          <summary>{t('متن انتشار و هشتگ‌ها','Publication copy and hashtags')}</summary>
          {(['caption','hashtags','description'] as const).map((key,i)=><label key={key}>
            {[t('کپشن','Caption'),t('هشتگ‌ها','Hashtags'),t('توضیحات','Description')][i]}
            <textarea dir="auto" rows={2} maxLength={2000} disabled={reviewBusy} value={review.presentation?.social?.[key]??''}
              onChange={e=>setReview({...review,edited:true,presentation:{...review.presentation,
                social:{caption:'',hashtags:'',description:'',coverFrame:10,...review.presentation?.social,[key]:e.target.value}}})}/>
          </label>)}
        </details>
        {review.cues.length > 0 && review.style !== 'clean' && <small>{t('با تأیید خروجی، متن بازبینی‌شده کنار ویدیو با فرمت SRT و VTT ذخیره می‌شود.',
          'Approving the export saves reviewed SRT and VTT files beside the video.')}</small>}
        {review.cues.length > 0 && !review.fusion && <label>{t('ظاهر زیرنویس','Caption style')}
          <select disabled={reviewBusy} value={review.style??'standard'}
            onChange={event=>setReview({...review,style:event.target.value as SpeechReview['style']})}>
            <option value="standard">{t('سفید ساده','Classic')}</option>
            <option value="box">{t('زمینهٔ تیره','Dark background')}</option>
            <option value="lime">{t('سبز لیمویی','Lime')}</option>
            <option value="outline">{t('دورخط پررنگ','Heavy outline')}</option>
            <option value="pulse">{t('متحرک · تأکید رنگی','Animated · color emphasis')}</option>
            <option value="cinema">{t('سینمایی','Cinema')}</option>
            <option value="clean">{t('بدون نوشته، با صدا','Clean with sound')}</option>
          </select>
        </label>}
        <button className="s-button s-primary s-review-submit" disabled={reviewBusy || !review.title.trim() || (review.presentation?.social?.coverFrame??10) >= review.frames || review.texts.some(v => !v.trim() || v.length > 80) ||
          (!review.cues.length && !review.edited)} onClick={() => void submitSpeech()}>
          {reviewBusy ? t('در حال ثبت…', 'Saving…') : review.cues.length && !review.edited && review.style === review.initialStyle && review.texts.every((v, i) => v.trim() === review.cues[i].text)
            ? t('تأیید متن و ساخت پیش‌نمایش بازبینی‌شده', 'Confirm captions and build reviewed preview')
            : t('ساخت پیش‌نمایش اصلاح‌شده', 'Create revised preview')}
        </button>
      </Modal>}
      {drafts && <Modal wide title={recut ? t('بازبینی برش‌ها','Review cuts') : t('آماده‌سازی محتوا', 'Prepare content')} onClose={() => { if (!sendingReels) setDrafts(null); }}>
        <div className="s-story-content">
        {recut && <section className="s-recut-summary">
          <strong dir="auto">{drafts[0].title}</strong>
          {!editRecut && <div>{number(recut.length)} {t('نما برای برش دوباره','shots to recut')} · {number(drafts[0].shots.length)} {t('نما در کل','total shots')}
            {' · '}<bdi>{storyDuration(drafts[0],draftSources)?.total}</bdi> {t('ثانیه','s')}</div>}
          {(!editRecut || !recut.length) && <small>{recut.length ? t('کاتورا برای نماهای مشخص‌شده، بخش تازه‌ای را با بررسی نور، جزئیات و حرکت انتخاب می‌کند. مدت و ترتیب فعلی حفظ می‌شود.',
            'Cutora picks new segments using light, detail and motion. The current duration and order are preserved.')
            : t('بازهٔ آزاد برای این برش پیدا نشد. در تنظیمات برش، شروع یا مدت نما را تغییر بده.',
              'No alternative range found. Adjust the start or duration under trims.')}</small>}
          {recut.length>0 && !editRecut && <details>
            <summary>{t('نماهای انتخاب‌شده','Selected shots')}</summary>
            {recut.map(c=><div key={c.index}>
              {t('نما','Shot')} {number(c.index+1)} · <bdi>{draftSources[drafts[0].shots[c.index]?.source]?.fileName}</bdi>
              {' · '}{t('شروع قبلی','Previous start')} <bdi>{c.from.toFixed(2)} s</bdi>
            </div>)}
          </details>}
          <small>{t('با تأیید، یک پیش‌نمایش جدا ساخته می‌شود. اگر زیرنویس گفتاری فعال باشد، متن از صدای تازه گرفته می‌شود.',
            'Approval builds a separate preview. Speech captions are regenerated from the new audio.')}</small>
        </section>}
        {!recut && <p>{drafts.length === 3
          ? t('دو روایت اول از نیمهٔ اول ویدیوها ساخته می‌شوند. جمع‌بندی از نیمهٔ دوم استفاده می‌کند.',
              'The first two stories use the first halves. The recap uses the second halves.')
          : t('صدای اصلی حفظ می‌شود. هر نما تا ۱۵ ثانیه است.', 'Original audio is retained. Each shot is up to 15 seconds.')}</p>}
        {recut && !editRecut && drafts[0].speechEngine && hasTinyAsr===false && <p role="alert">
          {t('مدل تلگرام در دسترس نیست. در تنظیمات دستی زیرنویس، Whisper را انتخاب کن.','TinyASR is unavailable. Choose Whisper in manual caption settings.')}
        </p>}
        {recut && !editRecut && <button className="s-button" onClick={()=>setEditRecut(true)}>
          {t('تنظیم دستی برش‌ها و سبک','Adjust trims and style')}
        </button>}
        {(!recut || editRecut) && <>
        <div className="s-story-grid">
          {drafts.map((draft, i) => {
            const duration = storyDuration(draft, draftSources);
            const change = (patch: Partial<Story>) => {
              setSuggestion(undefined);
              setDrafts(drafts.map((d, j) => i === j ? {...d, ...patch} : d));
            };
            return <fieldset key={i}>
              <legend>{t('روایت', 'Story')} {number(i+1)} · {number(draft.shots.length)} {t('نما', 'shots')}</legend>
              <div className="s-desk-clips">
                {draft.shots.map((s,n)=><bdi key={n}>{draftSources[s.source]?.fileName}</bdi>)}
              </div>
              {duration && <div className="s-story-duration">
                <label>{t('مدت کل (ثانیه)', 'Total seconds')}
                  <input type="number" min={duration.min} max={duration.max} step="0.04"
                    key={duration.total} defaultValue={duration.total}
                    onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                    onBlur={event => {
                      const field = event.currentTarget;
                      const shots = duration.resize(field.valueAsNumber);
                      if (shots && field.valueAsNumber !== duration.total) change({shots});
                      else field.value = String(duration.total);
                    }}/>
                </label>
                <small>{t('از','From')} {duration.min} {t('تا','to')} {duration.max} {t('ثانیه · مدت نماها دوباره تقسیم می‌شود.','seconds · redistributes shot lengths.')}</small>
              </div>}
              {drafts.length === 1 && draft.shots.length >= 3 && draft.shots.length === draftSources.length && draft.audioSource === undefined &&
                <details className="s-outline s-story-brief">
                  <summary>{t('پیشنهاد داستان و کاور','Story and cover suggestions')}</summary>
                  <label>{t('داستان ویدیو','Story brief')}
                    <input maxLength={300} disabled={sendingReels} value={brief}
                      placeholder={t('مثلاً از انتخاب کاشی تا برگشت به خانه','From choosing tiles to returning home')}
                      onChange={event=>{setBrief(event.target.value);setSuggestion(undefined);}}/>
                  </label>
                  <button className="s-button" disabled={sendingReels || !brief.trim()} onClick={()=>void suggest()}>
                    {sendingReels ? t('در حال بررسی نماها…','Reviewing shots…') : t('پیشنهاد روایت و ۳ کاور با هوش مصنوعی محلی','Suggest a story and 3 covers locally')}
                  </button>
                  {suggestion && <div>
                    <strong>{suggestion.title}</strong>
                    <p>{suggestion.chapters.join(' ← ')}</p>
                    <bdi>{suggestion.order.map(n=>draftSources[draft.shots[n].source].fileName).join(' · ')}</bdi>
                    <button className="s-button" onClick={()=>{
                      change({title:suggestion.title,chapters:suggestion.chapters,covers:suggestion.covers,
                        coverDesign:0, social:{caption:'',hashtags:'',description:'',...draft.social,
                          coverFrame:Math.floor((duration?.total ?? 1)*25*.72)},shots:suggestion.order.map(n=>draft.shots[n])});
                      setSuggestion(undefined);
                    }}>{t('اعمال روایت و کاورها','Use story and covers')}</button>
                  </div>}
                  {draft.chapters && <details>
                    <summary>{draft.chapters.join(' ← ')}</summary>
                    {(['chapters','covers'] as const).map(key=>draft[key]?.map((label,n)=><label key={key+n}>
                      {key==='chapters' ? t('بخش','Chapter') : t('کاور','Cover')} {number(n+1)}
                      <input value={label} maxLength={40} onChange={event=>change({
                        [key]:draft[key]?.map((v,j)=>j===n?event.target.value:v)
                      })}/>
                    </label>))}
                  </details>}
                </details>}
              {drafts.length === 1 && <label>
                {t('خروجی تدوین','Editing output')}
                <select value={draft.fusion?'resolve':'local'} onChange={event=>{
                  const fusion=event.target.value==='resolve';
                  change(fusion ? {fusion,aspect:draft.aspect??'portrait',motion:'push',
                    style:draft.speech?'pulse':undefined} : {fusion:undefined,clicks:undefined});
                }}>
                  <option value="local" disabled={draft.shots.length !== draftSources.length}>{t('ویدیوی کاتورا','Cutora video')}</option>
                  <option value="resolve" disabled={!!draft.layers?.length || !!draft.overlay || draft.audioSource !== undefined}>
                    {t('داوینچی و فیوژن · کهربایی','Resolve and Fusion · Amber')}
                  </option>
                </select>
              </label>}
              {(draft.layers?.length || draft.overlay || draft.audioSource !== undefined) && <small>
                {t('برای سبک کهربایی، چیدمان چندقابی و المان‌های متحرک را از تنظیمات بردار.',
                  'Remove stacked video and motion overlays to select Amber.')}
              </small>}
              {draft.fusion && <div className="s-outline">
                <label>{t('عنوان داستان','Story title')}
                  <input maxLength={90} value={draft.title} onChange={event=>change({title:event.target.value})}/>
                </label>
                <small>{t('نوشته‌ها و موشن روی لایه‌های جدا · اجرای نهایی در داوینچی','Separate motion and title layers · finish in Resolve')}</small>
                <details>
                  <summary>{t('ترتیب نماها و تیتر هر نما','Shot order and headings')}</summary>
                  <details>
                    <summary>{t('چسباندن فهرست برش‌ها','Paste cut list')}</summary>
                    <label>{t('هر سطر با تب جدا شود. نام فایل، شروع و مدت به ثانیه، کادر از صفر تا صد، تیتر اختیاری',
                      'Tab-separated rows. File, start and duration in seconds, framing 0–100, optional heading')}
                      <textarea dir="ltr" rows={5} ref={cutList} maxLength={8192}
                        placeholder={draftSources[0]?.fileName+'\t0\t4\t50'}/>
                    </label>
                    <button className="s-button" onClick={()=>{
                      try { change({shots:parseFusionShots(cutList.current?.value ?? '',draftSources)}); }
                      catch(error) { onError(errorText(error)); }
                    }}>{t('اعمال برش‌ها','Apply cuts')}</button>
                  </details>
                  <small>{t('برای هر برش از یک فایل، زمان شروع و مدت جداگانه در تنظیمات برش وارد کن.',
                    'Set separate, non-overlapping ranges for each cut in the trim settings.')}</small>
                  {draft.shots.map((shot,j)=><div key={j} className="cd-row">
                    <bdi>{draftSources[shot.source]?.fileName}</bdi>
                    <button type="button" className="s-button" disabled={draft.shots.length >= maxFusionShots}
                      onClick={()=>{
                        const shots = [...draft.shots];
                        const start = shot.offset ?? 0;
                        const length = shot.seconds ?? 4;
                        shots[j] = {...shot,avoidStart:undefined,offset:start,seconds:length};
                        shots.splice(j+1,0,{...shot,avoidStart:undefined,text:'',offset:Math.round((start+length)*25)/25,seconds:2});
                        change({shots});
                      }}>{t('برش دیگر','Another cut')}</button>
                    {draft.shots.filter(s=>s.source===shot.source).length>1 && <button className="s-button"
                      onClick={()=>change({shots:draft.shots.filter((_,k)=>k!==j)})}>{t('حذف نما','Remove shot')}</button>}
                    <input placeholder={t('تیتر نما','Shot heading')} aria-label={t('تیتر نما','Shot heading')+' '+number(j+1)} maxLength={80} value={shot.text}
                      onChange={event=>change({shots:draft.shots.map((s,k)=>j===k?{...s,text:event.target.value}:s)})}/>
                    {j>0 && <button className="s-button" onClick={()=>{
                      const shots=[...draft.shots];
                      [shots[j-1],shots[j]]=[shots[j],shots[j-1]];
                      change({shots});
                    }}>{t('بالا','Up')}</button>}
                  </div>)}
                </details>
              </div>}
              <label>{t('قاب', 'Frame')}
                <select disabled={draft.audioSource!==undefined} value={draft.aspect} onChange={e => change({aspect:e.target.value as Story['aspect']})}>
                  <option value="portrait">{t('عمودی', 'Portrait')} 9:16</option><option value="landscape">{t('افقی', 'Landscape')} 16:9</option><option value="square">{t('مربع', 'Square')} 1:1</option>
                </select>
              </label>
              <label>{t('زیرنویس', 'Captions')}
                <select value={draft.speech ? draft.speechEngine ?? 'speech' : draft.captions ? 'labels' : 'off'}
                  onChange={e => {
                    const choice = e.target.value;
                    change({speech:choice === 'speech' || choice === 'tinyasr-fa', captions:choice === 'labels',
                      style:choice === 'speech' || choice === 'tinyasr-fa' ? draft.style ?? 'pulse' : undefined,
                      speechEngine:choice === 'tinyasr-fa' ? 'tinyasr-fa' : undefined});
                  }}>
                  <option value="off">{t('بدون متن', 'None')}</option>
                  <option value="labels">{t('متن دستی نما', 'Shot labels')}</option>
                  <option value="speech">{t('گفتار فارسی · Whisper', 'Persian speech · Whisper')}</option>
                  <option value="tinyasr-fa" disabled={!hasTinyAsr}>
                    {t('فارسی · TinyASR تلگرام', 'Persian · Telegram TinyASR')}
                    {hasTinyAsr === false ? t(' (نیاز به نصب)', ' (setup required)') : ''}
                  </option>
                </select>
              </label>
              {!draft.fusion && <StyleSamples story={draft} onChange={change}/>}
              {draft.fusion && <label>{t('حرکت نما','Camera motion')}
                <select value={draft.motion} onChange={event=>change({motion:event.target.value as Story['motion']})}>
                  <option value="push">{t('نزدیک‌شدن آرام','Gentle push')}</option>
                  <option value="cut">{t('قاب ثابت','Static')}</option>
                </select>
              </label>}
              {draft.color === 'natural' && !draft.grade && <button type="button" className="s-button"
                onClick={() => change({grade:{...preset('natural'),exposure:0.2,sharpen:true}})}>
                {t('کمی روشن‌تر و واضح‌تر','Lift brightness and sharpen')}
              </button>}
              {draft.speechEngine && hasTinyAsr === false && <small role="alert">
                {t('مدل تلگرام نصب نیست. برای ادامه، Whisper را انتخاب کن.', 'Install TinyASR or choose Whisper to continue.')}
              </small>}
              {draft.speech && <small>{t('متن آزمایشی را پیش از خروجی بازبینی کن.', 'Review the experimental transcript before exporting.')}</small>}
              <details className="s-story-advanced" open={!!recut || undefined}>
                <summary>{t('عنوان، برش، رنگ و موشن', 'Title, trims, color and motion')}</summary>
              {!draft.fusion && <label>{t('عنوان روایت', 'Story title')}
                <input aria-label={t('عنوان روایت', 'Story title')} maxLength={90} value={draft.title} onChange={e => change({title:e.target.value})}/>
              </label>}
              <label>{t('رنگ و نور', 'Color & light preset')}
                <select value={draft.grade?.look ?? ''} onChange={e => change({color:'natural', grade:e.target.value ? preset(e.target.value as Look) : undefined})}>
                  <option value="">{t('بدون اصلاح (پیشنهاد شروع)', 'Original (recommended start)')}</option>
                  {Object.entries(looks).map(([id,look]) => <option key={id} value={id}>{t(look.fa,look.en)}</option>)}
                </select>
              </label>
              {draft.grade && <label><input type="checkbox" checked={draft.grade.assumeSDR} onChange={e=>change({grade:{...draft.grade!,assumeSDR:e.target.checked}})}/>{t('اگر اطلاعات رنگ ثبت نشده، مطمئنم ویدئو SDR است.', 'If color metadata is missing, I know this video is SDR.')}</label>}
              <details hidden={draft.fusion}>
                <summary>{t('ریتم، موشن و چیدمان', 'Pace, motion and layout')}</summary>
                <CreativePicker layers={draft.layers ?? (draft.overlay ? [draft.overlay] : [])} change={layers=>change({layers,overlay:undefined})}/>
              {draft.shots.length>=2 && draft.shots.length<=3 && <label>
                {t('چیدمان و صدای اصلی','Layout and main audio')}
                <select value={draft.audioSource??''} onChange={e=>change(e.target.value===''?
                    {audioSource:undefined}:{audioSource:Number(e.target.value),aspect:'portrait'})}>
                  <option value="">{t('پشت سر هم','Sequential')}</option>
                  {draft.shots.map(s=><option key={s.source} value={s.source}>
                    {t('هم‌زمان با صدای','Stack with audio from')} {draftSources[s.source]?.fileName}
                  </option>)}
                </select>
                {draft.audioSource!==undefined && <small>{t('مدت همهٔ ردیف‌ها برابر کوتاه‌ترین برش است. فقط صدای فایل انتخابی پخش می‌شود.',
                  'Rows play for the shortest cut. Only the selected audio is heard.')}</small>}
              </label>}
              <label>{t('ریتم', 'Pace')}
                <select value={draft.pace} onChange={e => change({pace:e.target.value as Story['pace']})}>
                  <option value="quick">{t('سریع', 'Quick')}</option><option value="normal">{t('معمولی', 'Normal')}</option><option value="slow">{t('آرام', 'Slow')}</option>
                </select>
              </label>
              <label>{t('رنگ', 'Color')}
                <select value={draft.color} onChange={e => change({color:e.target.value as Story['color'],grade:undefined})}>
                  <option value="natural">{t('طبیعی', 'Natural')}</option><option value="warm">{t('گرم', 'Warm')}</option><option value="mono">{t('سیاه‌وسفید', 'Monochrome')}</option>
                </select>
              </label>
              {!draft.fusion && <label>{t('حرکت و گذار', 'Motion and transition')}
                <select value={draft.motion} onChange={e => change({motion:e.target.value as Story['motion']})}>
                  <option value="cut">{t('برش', 'Cut')}</option><option value="push">{t('حرکت دوربین','Camera push')}</option><option value="fade">{t('محو', 'Fade')}</option>
                </select>
              </label>}
              <div className="s-story-pick">
                <label>{t('انتخاب تصویری نما', 'Visual selection')}
                  <input type="checkbox" checked={!!draft.smart} onChange={e => change({smart:e.target.checked, shots:draft.shots.map(s=>({...s,avoidStart:undefined}))})}/>
                </label>
                <small>{draft.smart
                  ? t('نور، جزئیات و حرکت روی دستگاه بررسی می‌شود. شروع دستی اولویت دارد.',
                      'Checks light, detail and motion locally. Manual starts take priority.')
                  : t('اگر شروع را خالی بگذاری، از وسط بخش برش می‌خورد.', 'Leave start blank to use the middle.')}</small>
              </div>
              </details>

              {draft.shots.map((shot, j) => {
                const warning = shotWarning(shot, draftSources[shot.source]?.duration);
                return <div key={j} className="s-story-shot">
                  <strong><bdi>{draftSources[shot.source]?.fileName}</bdi></strong>
                  {draft.fusion && <label>{t('کانون افقی کادر','Horizontal crop focus')}
                    <input type="range" min={0} max={1} step={.001} value={shot.focus ?? .5}
                      onChange={event=>change({shots:draft.shots.map((s,k)=>j===k?{...s,focus:event.target.valueAsNumber}:s)})}/>
                  </label>}
                  {draft.audioSource!==undefined && <label>{t('کانون عمودی قاب','Vertical crop focus')}
                    <input type="range" min="0" max="1" step="0.01" value={shot.focus??.5}
                      onChange={e=>change({shots:draft.shots.map((v,k)=>k===j?{...v,focus:Number(e.target.value)}:v)})}/>
                  </label>}
                  <small>{shot.part === 'all' ? t('کل فایل', 'Full source') : shot.part === 'first' ? t('نیمهٔ اول', 'First half') : t('نیمهٔ دوم', 'Second half')}</small>
                  {(['offset', 'seconds'] as const).map(field => <label key={field}>
                    {field === 'offset' ? t('شروع در این بخش (ثانیه)', 'Offset in section (s)') : t('مدت (ثانیه)', 'Length (s)')}
                    <input type="number" step="0.04" min={field === 'offset' ? 0 : 1.52} max={field === 'offset' ? 86400 : 15}
                      placeholder={field === 'offset' && draft.smart ? t('تصویری', 'Visual') : t('خودکار', 'Auto')} value={shot[field] ?? ''}
                      onChange={event => change({shots:draft.shots.map((s,k) => k === j ?
                        {...s, avoidStart:field==='offset' ? undefined : s.avoidStart, [field]:event.target.value === '' ? undefined : event.target.valueAsNumber} : s)})} />
                  </label>)}
                  {warning && <small role="status" className="s-story-warning">{warning === 'short'
                    ? t('این بخش احتمالاً کوتاه است. شروع یا مدت را کمتر کن.', 'This section may be too short. Reduce the start or length.')
                    : warning === 'length' ? t('مدت باید بین ۱٫۵۲ و ۱۵ ثانیه باشد.', 'Length must be 1.52–15 s.')
                      : t('شروع باید بین صفر و ۸۶۴۰۰ ثانیه باشد.', 'Start must be 0–86400 s.')}</small>}
                  {!draft.fusion && j > 0 && <button className="s-button" onClick={() => {
                    const shots = [...draft.shots];
                    [shots[j-1], shots[j]] = [shots[j], shots[j-1]];
                    change({shots});
                  }}>{t('انتقال به بالا', 'Move up')}</button>}
                  {!draft.fusion && draft.captions && <input maxLength={80} aria-label={t('متن نما', 'Shot text')} value={shot.text} onChange={e =>
                    change({shots:draft.shots.map((s,k) => k === j ? {...s,text:e.target.value} : s)})}/>}
              </div>;
              })}
              </details>
              {draft.shots.some(s => shotWarning(s, draftSources[s.source]?.duration)) && <small role="alert">
                {t('در تنظیمات برش، شروع یا مدت نما را اصلاح کن.', 'Adjust the start or length under trims.')}
              </small>}
            </fieldset>;
          })}
        </div>
        <details className="s-story-advanced">
          <summary>{drafts.some(d=>d.fusion) ? t('ذخیرهٔ پیش‌نویس','Save draft')
            : t('دستیار تدوین، تمپلیت رنگ، کاور و نماهای اضافی', 'Editing assistant, color looks, cover and extra shots')}</summary>
          <div className="cd-row">
            <button type="button" className="s-button" disabled={sendingReels || (saved?.stories === drafts && saved.messages === messages)}
              onClick={() => void saveDraft()}>{t('ذخیرهٔ پیش‌نویس و گفت‌وگو', 'Save draft and conversation')}</button>
            <small role="status">{saved?.stories === drafts && saved.messages === messages
              ? t('در این پروژه ذخیره شد.', 'Saved in this project.')
              : t('برای ادامه بعد از بستن پنجره، پیش‌نویس را ذخیره کن.', 'Save to continue after closing this window.')}</small>
          </div>
          {!drafts.some(d=>d.fusion) && <>
            <LocalDirector messages={messages} setMessages={setMessages} drafts={drafts} files={draftSources} context={draftSources.map(file=>file.fileName).join(' · ')} onChange={setDrafts}/>
            <ShotChecklist files={draftSources} drafts={drafts} onChange={setDrafts}/>
          </>}
        </details>
        </>}
        </div>
        <div className="s-story-actions">
          {recut && <button className="s-button" disabled={sendingReels} onClick={()=>setDrafts(null)}>{t('انصراف','Cancel')}</button>}
          <button className="s-button s-primary"
            disabled={sendingReels || drafts.some(d => [...d.chapters??[], ...d.covers??[]].some(text=>!text.trim()) || (d.speechEngine && !hasTinyAsr) || !d.title.trim() || d.shots.some(s => shotWarning(s, draftSources[s.source]?.duration)))}
            onClick={() => void sendReels(drafts, draftSources)}>
            {sendingReels ? t('در حال ثبت…', 'Queueing…') : drafts.length === 1
              ? recut ? t('تأیید برش‌ها و ساخت پیش‌نمایش','Approve cuts and build preview') : t('ساخت پیش‌نمایش', 'Build preview') : t('ساخت سه پیش‌نمایش', 'Build three previews')}
          </button>
        </div>
      </Modal>}
      {desk && !batchExpanded && !historyOpen && !savedDrafts && <div className="s-desk-hint">
        {pickedVideos.length ? t('ویدیوها به ترتیب انتخابت چیده شده‌اند. برای تنظیم مدت و سبک، شروع تولید محتوا را بزن.','Clips follow selection order. Start creating content to choose duration and style.')
          : t('یک یا چند ویدیو انتخاب کن. برای تدوین یک ویدیو، دکمهٔ زیر آن را بزن.','Select clips or edit one video using its button.')}
      </div>}
      <div className="s-filterbar">
        <div className="s-date-filter">
          <CalendarDays size={18} />
          <span>{t('روز فیلم‌برداری', 'Recorded on')}</span>
          <DatePicker
            label={t('روز فیلم‌برداری', 'Recording date')}
            value={date}
            onChange={setDate}
          />
        </div>
        <label>
          <Clock3 size={18} />
          {t('از ساعت', 'From')}
          <input
            type="time"
            aria-label={t('از ساعت', 'From time')}
            value={fromTime}
            onChange={(e) => setFromTime(e.target.value)}
          />
        </label>
        <label>
          {t('تا', 'To')}
          <input
            type="time"
            aria-label={t('تا ساعت', 'To time')}
            value={toTime}
            onChange={(e) => setToTime(e.target.value)}
          />
        </label>
        <button
          className="s-button s-quiet"
          onClick={() => {
            setDate('');
            setFromTime('');
            setToTime('');
          }}
        >
          {t('همه روزها', 'All days')}
        </button>
        <label>
          {t('ترتیب نمایش', 'Sort by')}
          <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
            <option value="newest">{t('زمان ضبط · جدیدترین', 'Recording time · newest')}</option>
            <option value="oldest">{t('زمان ضبط · قدیمی‌ترین', 'Recording time · oldest')}</option>
            <option value="name">{t('نام فایل', 'File name')}</option>
            <option value="largest">{t('حجم · بزرگ‌ترین', 'Size · largest')}</option>
            <option value="longest">{t('مدت · طولانی‌ترین', 'Duration · longest')}</option>
          </select>
        </label>
        <span className="s-spacer" />
        {thumbnailErrors && (
          <button
            className="s-button s-quiet"
            onClick={() => {
              setThumbnailErrors(false);
              setThumbnailAttempt((value) => value + 1);
            }}
          >
            <RefreshCw size={16} />
            {t('بارگذاری دوبارهٔ تصاویر', 'Retry previews')}
          </button>
        )}
        <button className="s-button s-quiet" disabled={loading} onClick={() => void selectAll()}>
          <Check size={16} />
          {t('انتخاب همه', 'Select all')}
        </button>
      </div>
      {days.length > 0 && (
        <div className="s-day-chips">
          <button className={!date ? 'selected' : ''} onClick={() => setDate('')}>
            {t('همه روزها', 'All days')}
          </button>
          {days.map((d, i) => (
            <button
              key={d.date}
              className={date === d.date ? 'selected' : ''}
              onClick={() => setDate(d.date)}
            >
              {t('روز', 'Day')} {number(i + 1)} ·{' '}
              {new Date(d.date + 'T12:00:00').toLocaleDateString(
                locale === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US-u-ca-gregory',
                { month: 'short', day: 'numeric' },
              )}
            </button>
          ))}
        </div>
      )}
      <div className="s-browser-count">
        <span>
          {tags.join(' + ') || folder?.name || t('همه ویدئوها', 'All videos')}{' '}
          <small>
            {number(total)} {t('ویدئو و تصویر', 'media items')}
          </small>
        </span>
        {!desk && <span>
          {t(
            'روز و ساعت از زمان ضبط خوانده می‌شه؛ اگر نباشه، از تاریخ فایل استفاده می‌کنیم.',
            'Sorted by recording time; unknown times show the file date.',
          )}
        </span>}
      </div>
      <div className={`s-browser-layout ${inspected ? 'has-inspector' : ''}`}>
        <div
          ref={grid}
          className="s-grid-viewport"
          onScroll={(e) => {
            const el = e.currentTarget;
            setTop(el.scrollTop);
            if (el.scrollHeight - el.scrollTop - el.clientHeight < 650) void loadMore();
          }}
        >
          {loading ? (
            <div className="s-empty">
              <RefreshCw className="s-spin" />
              {t('دارم ویدئوها رو می‌خونم…', 'Loading your videos…')}
            </div>
          ) : total === 0 ? (
            <div className="s-empty">
              <Folder size={44} />
              <h3>{t('اینجا هنوز ویدئویی نیست', 'No videos here yet')}</h3>
              {onCreateLibrary ? <>
                <p>{t('برای انتخاب ویدئو، پوشهٔ فیلم‌ها را به کاتورا اضافه کن.', 'Add a video folder to Cutora to select clips.')}</p>
                <button className="s-button s-primary" onClick={onCreateLibrary}>{t('ساخت کتابخانه', 'Create a library')}</button>
              </> : <p>{t('فیلترها رو پاک کن یا از بالای صفحه پوشه رو دوباره بخون.', 'Clear the filters or refresh the folder.')}</p>}
            </div>
          ) : (
            <div className="s-virtual-grid" style={{ height: rows * rowHeight }}>
              {Array.from({ length: end - start }, (_, n) => start + n).map((row) => (
                <div
                  className="s-grid-row"
                  style={{
                    top: row * rowHeight,
                    gridTemplateColumns: `repeat(${columns},minmax(0,1fr))`,
                  }}
                  key={row}
                >
                  {assets.slice(row * columns, (row + 1) * columns).map((a) => (
                    <article
                      className={`s-media-card ${inspected?.assetId === a.assetId ? 'is-inspected' : ''} ${selected.has(`${a.folderId}:${a.assetId}`) ? 'is-picked' : ''}`}
                      key={`${a.folderId}:${a.assetId}:${a.relativePath}`}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setMenu(a);
                      }}
                    >
                      <button
                        className="s-thumb-button"
                        aria-label={`${t('پخش', 'Play')} ${a.fileName}`}
                        onClick={() => setInspected(a)}
                      >
                        <MediaThumb
                          asset={a}
                          attempt={thumbnailAttempt}
                          onUnavailable={previewUnavailable}
                        />
                      </button>
                      <input
                        className="s-card-check"
                        type="checkbox"
                        aria-label={`${t('انتخاب', 'Select')} ${a.fileName}`}
                        checked={selected.has(`${a.folderId}:${a.assetId}`)}
                        onChange={() => toggle(a)}
                      />
                      {desk && a.mediaKind === 'video' && <button className="s-card-edit" type="button"
                        disabled={loading || sendingReels || a.availability === 'offline'}
                        aria-label={`${t('تدوین', 'Edit')} ${a.fileName}`} onClick={() => startStory(false, [a])}>
                        <Film size={15}/> {t('تدوین این ویدئو', 'Edit this video')}
                      </button>}
                      <div className="s-card-content">
                        <div className="s-card-title">
                          <button onClick={() => setInspected(a)} dir="auto">
                            {a.fileName}
                          </button>
                          <button
                            className="s-icon"
                            aria-label={t('گزینه‌های ویدئو', 'Video options')}
                            onClick={() => setMenu(a)}
                          >
                            <MoreVertical size={18} />
                          </button>
                        </div>
                        <div className="s-card-meta">
                          <Clock3 size={14} />
                          {(a.captureMs ?? a.modifiedMs)
                            ? new Date((a.captureMs ?? a.modifiedMs)!).toLocaleString(
                                locale === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US-u-ca-gregory',
                                {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit',
                                },
                              )
                            : t('زمان ضبط نامعلوم', 'Recording time unknown')}
                          {a.captureMs == null && a.modifiedMs != null && <span>{t('تاریخ فایل', 'File date')}</span>}
                          {a.availability === 'offline' && <span>{t('آفلاین', 'Offline')}</span>}
                        </div>
                        <div className="s-tags-line">
                          {a.labels.slice(0, 2).map((l) => (
                            <span key={l.kind + l.name}>{l.name}</span>
                          ))}
                          {!folder && (
                            <span className="mint">
                              <Folder size={12} />
                              {a.folderName}
                            </span>
                          )}
                          <button aria-label={t('افزودن تگ', 'Add tag')} onClick={() => onTag(a)}>
                            <Tag size={14} />
                            {!a.labels.length ? t('تگ بزن', 'Add tag') : ''}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ))}
            </div>
          )}
          {moreBusy && <p className="s-loading-more">{t('چند ویدئوی بعدی…', 'Loading more…')}</p>}
        </div>
        {inspected && (
          <aside className="s-inspector" key={inspected.folderId + inspected.assetId}>
            <button
              className="s-icon s-inspector-close"
              aria-label={t('بستن پیش‌نمایش', 'Close preview')}
              onClick={() => setInspected(null)}
            >
              <X size={18} />
            </button>
            <div className="s-player">
              {playback ? (
                inspected.mediaKind === 'audio' ? (
                  <audio src={playback.url} controls />
                ) : (
                  <video
                    ref={previewVideo}
                    src={playback.url}
                    controls
                    playsInline
                    preload="metadata"
                    onError={() =>
                      setPlayError(
                        t(
                          'این ویدئو به پیش‌نمایش سبک نیاز داره؛ از ورود و پشتیبان، کتابخانه رو باز کن.',
                          'This codec needs a lightweight preview. Open Library from Import and backup.',
                        ),
                      )
                    }
                  />
                )
              ) : (
                <MediaThumb
                  asset={inspected}
                  playable={false}
                  attempt={thumbnailAttempt}
                  onUnavailable={previewUnavailable}
                />
              )}
            </div>
            {playError && <p role="status">{playError}</p>}
            <h3 dir="auto">{inspected.fileName}</h3>
            {inspected.mediaKind === 'video' && <button className="s-button s-primary s-edit-clip" disabled={loading || sendingReels || inspected.availability === 'offline'}
              onClick={() => startStory(false, [inspected])}><Film size={18}/>{t('شروع تولید محتوا', 'Start creating content')}</button>}
            <button
              className="s-button s-quiet"
              onClick={() => {
                setPlayback(null);
                onRename(inspected);
              }}
            >
              <Pencil size={16} />
              {t('تغییر اسم واقعی فایل', 'Rename file')}
            </button>
            <div className="s-inspector-date">
              <CalendarDays size={18} />
              {(inspected.captureMs ?? inspected.modifiedMs)
                ? new Date((inspected.captureMs ?? inspected.modifiedMs)!).toLocaleDateString(
                    locale === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US-u-ca-gregory',
                  )
                : t('تاریخ ضبط نامعلوم', 'Unknown recording date')}
              <Clock3 size={17} />
              {(inspected.captureMs ?? inspected.modifiedMs)
                ? new Date((inspected.captureMs ?? inspected.modifiedMs)!).toLocaleTimeString(
                    locale === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US-u-ca-gregory',
                    { hour: '2-digit', minute: '2-digit', second: '2-digit' },
                  )
                : '—'}
            </div>
            <small>
              {inspected.captureMs == null
                ? t('بر اساس تاریخ فایل:', 'Using file date:')
                : t('تاریخ فایل:', 'File date:')}{' '}
              {inspected.modifiedMs
                ? new Date(inspected.modifiedMs).toLocaleString(
                    locale === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US-u-ca-gregory',
                  )
                : '—'}
            </small>
            <h4>{t('تگ‌ها', 'Tags')}</h4>
            <div className="s-tags-line">
              {inspected.labels.map((l) => (
                <span key={l.kind + l.name}>{l.name}</span>
              ))}
              <button onClick={() => onTag(inspected)}>+ {t('افزودن تگ', 'Add tag')}</button>
            </div>
            {['video','image'].includes(inspected.mediaKind)&&<AnalysisPanel key={inspected.assetId} asset={inspected} seek={seconds=>{if(previewVideo.current)previewVideo.current.currentTime=seconds;}} accepted={name=>setInspected(a=>a?{...a,labels:[...a.labels,{name,kind:'topic'}]}:a)}/>}
            <div className="s-inspector-actions">
              <button className="s-button s-delete-file" disabled={deleting} onClick={() => void deleteFile(inspected)}><Trash2 size={18} />{t('حذف فایل', 'Delete file')}</button>
              <button className="s-button s-tinted" onClick={() => onTransfer([inspected], 'move')}>
                <FolderInput size={18} />
                {t('انتقال به کتابخانه…', 'Move to library…')}
              </button>
              <button
                className="s-button"
                onClick={() =>
                  void window.cutora
                    .folderReveal(inspected.folderId, inspected.assetId)
                    .catch((e) => onError(errorText(e)))
                }
              >
                <Folder size={18} />
                {t('نمایش در پوشه', 'Show in folder')}
              </button>
            </div>
          </aside>
        )}
      </div>
      {picked.length > 0 && (
        <div className="s-selection s-production-selection">
          <button
            className="s-icon"
            aria-label={t('برداشتن انتخاب‌ها', 'Clear selection')}
            onClick={() => setSelected(new Map())}
          >
            <X size={18} />
          </button>
          <strong>
            {number(picked.length)} {t('فایل انتخاب شده', 'files selected')}
          </strong>
          {desk && <div className="s-desk-clips">
            {picked.map(a=><button className="s-button" key={a.folderId+':'+a.assetId} onClick={()=>toggle(a)}
              aria-label={t('حذف از انتخاب','Remove from selection')+' '+a.fileName}>
              <bdi>{a.fileName}</bdi><X size={14}/>
            </button>)}
          </div>}
          <span className="s-spacer" />
          {!desk && <button className="s-button s-primary" disabled={loading || sendingReels || !pickedVideos.length} onClick={() => startStory(false)}><Film size={18}/>{t('تدوین در میز محتوا', 'Edit in content desk')}</button>}
          {!pickedVideos.length && <small>{t('برای تدوین، حداقل یک ویدئو انتخاب کن.', 'Select at least one video to edit.')}</small>}
          {desk ? <>{reelSendButton}<CreativeShelf /></> : <>
          {tagMode && tags.length===2 && <button className="s-button" disabled={pickedVideos.length<2} onClick={()=>startStory(true)}>
            {t('سه روایت از دو تگ','Three stories from two tags')}</button>}
          <button className="s-button" onClick={() => onTransfer(picked, 'move')}>
            <FolderInput size={17} />
            {t('انتقال به کتابخانه…', 'Move to library…')}
          </button>
          <button className="s-button" onClick={() => onTransfer(picked, 'export')}>
            <Copy size={18} />
            {t('کپی در یک پوشه…', 'Copy to a folder…')}
          </button></>}
        </div>
      )}
      {desk && (historyOpen || savedDrafts || batchExpanded || statusUnavailable) && <section className={`s-reel-batch ${batchExpanded || historyOpen || savedDrafts ? 'is-expanded' : ''}`}>
        {historyOpen && <button type="button" className="s-button" disabled={historyLoading || switchingBatch} onClick={() => void refreshHistory()}>
          {t('به‌روزرسانی', 'Refresh')}
        </button>}
        {savedDrafts && <div className="s-advanced-controls">
          {savedDrafts.unreadable > 0 && <small role="alert">{number(savedDrafts.unreadable)} {t('پیش‌نویس خوانده نشد.', 'drafts could not be read.')}</small>}
          {savedDrafts.drafts.length === 0 && !savedDrafts.unreadable && <small role="status">{t('در این پروژه پیش‌نویسی ذخیره نشده است.', 'No saved drafts in this project.')}</small>}
          {savedDrafts.drafts.map(entry => <button type="button" className="s-button" key={entry.id} disabled={sendingReels}
            onClick={() => void restoreDraft(entry.id)}>
            <bdi>{entry.title}</bdi> · {number(entry.count)} {t('روایت', 'stories')} · {new Date(entry.createdAt).toLocaleString(locale)}
          </button>)}
        </div>}
        {historyOpen && <div id="reel-history-list" aria-busy={historyLoading || switchingBatch}>
          {historyLoading && <p role="status">{t('در حال خواندن تاریخچه…', 'Loading history…')}</p>}
          {historyError && <p role="alert">{t('تاریخچه یا دسته در دسترس نبود. دوباره به‌روزرسانی کن.', 'History or batch unavailable. Try refreshing.')}</p>}
          {history && <>
            {!history.batches.length && history.unreadable === 0 && <p>{t('هنوز دسته‌ای ثبت نشده.', 'No batches yet.')}</p>}
            {history.unreadable > 0 && <p role="status">{number(history.unreadable)} {t('دسته فعلاً خوانده نشد.', 'batches could not be read.')}</p>}
            {history.truncated && <p>{t('۵۰ دستهٔ اخیر نمایش داده می‌شوند.', 'Showing the latest 50 batches.')}</p>}
            {history.batches.length > 0 && <p>
              <strong>{t('تلاش‌های ثبت‌شدهٔ مدل در دسته‌های خوانده‌شده', 'Recorded model attempts in readable batches')}</strong>
              <br />ChatGPT: {usageLabel(history.usage.chatgpt)} · {t('محلی', 'Local')}: {usageLabel(history.usage.local)}
              <br /><small>{t('این عدد توکن، هزینه یا تأیید دریافت درخواست توسط سرویس نیست.', 'Not tokens, cost, or confirmation that the provider received the request.')}</small>
            </p>}
            {history.batches.map(batch => (
              <div className="s-reel-batch-item" key={batch.id}>
                <span>{batch.createdAt ? new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en', { dateStyle: 'medium', timeStyle: 'short' }).format(batch.createdAt) : batch.id.slice(0, 8)}</span>
                <small>{number(batch.items)} {t('ویدیو', 'videos')} · {batch.story ? t('روایت محلی', 'Local story') : batch.chatgptModel || 'Qwen'}</small>
                <small>{t('تلاش مدل', 'Model attempts')}: {usageLabel(batch.usage)}</small>
                <button type="button" className="s-button" disabled={switchingBatch || reelBatch?.id === batch.id} onClick={() => void selectReelBatch(batch.id)}>
                  {reelBatch?.id === batch.id ? t('در حال نمایش', 'Viewing') : t('نمایش وضعیت', 'View status')}
                </button>
              </div>
            ))}
          </>}
        </div>}
      {statusUnavailable && batchExpanded && !historyOpen && <p role="alert">{t('وضعیت فعلی ریل فکتوری در دسترس نیست. اطلاعات قبلی ممکن است تغییر کرده باشد.', 'Reel Factory status unavailable. Previous data may be stale.')}</p>}
      {batchExpanded && !reelBatch && !historyOpen && <p className="s-quick-summary">{t('هنوز پیش‌نمایشی نساخته‌ای. یک ویدئو انتخاب کن و شروع تولید محتوا را بزن.', 'No preview yet. Select a video and start creating content.')}</p>}
      {batchExpanded && reelBatch && !historyOpen && (
        <div>
          <div className="s-selection">
          <strong>{t('تدوین و خروجی', 'Editing & export')} · {reelBatch.items[0]?.engine === 'local-story' ? t('روایت محلی', 'Local story') : reelBatch.chatgptModel || 'Qwen'}</strong>
          {reelBatch.chatgptModel && <small>{t('تلاش مدل در این دسته', 'Model attempts in this batch')}: {usageLabel(reelUsage(reelBatch.items))}</small>}
          {reelBatch.captionStyle && reelBatch.captionStyle !== 'default' && <small>{captionChoices[reelBatch.captionStyle]}</small>}
          {reelBatch.items.length > 1 && <span>
            {reelBatch.items.some(item => item.state === 'resolve-ready') &&
              <>{number(reelBatch.items.filter(item => item.state === 'resolve-ready').length)} {t('بستهٔ داوینچی', 'Resolve packages')} · </>}
            {number(reelBatch.items.filter(({ state }) => state === 'preview-ready').length)} {t('پیش‌نمایش آماده', 'previews ready')}
            {' · '}
            {number(reelBatch.items.filter(({ state }) => state === 'delivered').length)} {t('خروجی نهایی', 'final exports')}
            {' · '}
            {number(reelBatch.items.filter(({ state }) => state === 'needs-review' || state === 'failed').length)} {t('نیاز به بررسی', 'need attention')}
            {activeReelBatch && ` · ${t('در حال پردازش', 'Processing')}`}
          </span>}
          {!reelBatch.chatgptModel && reelBatch.items.some(r => r.state === 'queued' || r.state === 'paused') &&
            (['pause', 'resume', 'cancel'] as const).map(command => {
              const paused = reelBatch.items.some(r => r.state === 'paused');
              if ((command === 'pause' && paused) || (command === 'resume' && !paused)) return null;
              return <button key={command} className="s-button" onClick={() => {
                if (command === 'cancel' && !window.confirm(t('موارد شروع‌نشده لغو شوند؟ خروجی‌های آماده حفظ می‌شوند.', 'Cancel pending items? Existing results will stay.'))) return;
                void window.cutora.controlReelQueue(reelBatch.id, command).catch(e => onError(errorText(e)));
              }}>{command === 'pause' ? t('توقف پس از این مورد', 'Pause after item')
                : command === 'resume' ? t('ادامهٔ صف', 'Resume queue') : t('لغو موارد باقی‌مانده', 'Cancel pending')}</button>;
            })}
          {!activeReelBatch && (reelBatch.canReopen || lastDraft?.batchId === reelBatch.id) && <button className="s-button" disabled={sendingReels} onClick={() => void reopen(reelBatch.id)}>{t('ویرایش و ساخت پیش‌نمایش تازه', 'Edit and build a new preview')}</button>}
          <button className="s-button" onClick={() => void window.cutora.openReelFactoryBatch(reelBatch.id).catch((error) => onError(errorText(error)))}>
            {t('باز کردن پوشهٔ دسته', 'Open batch folder')}
          </button>
          <button className="s-icon" aria-label={t('بستن پیگیری', 'Dismiss batch status')} onClick={() => {
            localStorage.removeItem('cutora-reel-factory-batch');
            setReelBatch(null);
            setReelPreviewIndex(null);
            setStatusUnavailable(false);
          }}>
            <X size={18} />
          </button>
          </div>
          {reelBatch.items.map((item, index) => (
            <div className="s-reel-batch-item" key={index}>
              <span dir="auto">{item.name}</span>
              {item.engine !== 'local-story' && <small>{t('تلاش مدل', 'Model attempts')}: {reelRequestCount(item.modelRequests) === undefined
                ? t('نامشخص', 'Unknown') : number(item.modelRequests!)}</small>}
              {item.reason === 'master-silent' && <small>{t('فایل انتخابی صدا ندارد. برای چیدمان هم‌زمان یک فایل صدادار انتخاب کن.', 'Select a row with an audio track.')}</small>}
              {item.reason === 'asset-missing' && <small>{t('فایل المان موجود نیست یا تغییر کرده. پوشهٔ دارایی‌ها را بررسی کن.', 'Check the local motion files.')}</small>}
              {item.reason === 'tinyasr-unavailable' && <small role="alert">{t('تشخیص گفتار با TinyASR انجام نشد. نصب مدل و Node را بررسی کن یا در ویرایش از Whisper استفاده کن.', 'TinyASR failed. Check the model and Node installation or choose Whisper when editing.')}</small>}
              {item.reason === 'story-asr' && <small>{t('استخراج صدا یا تشخیص محلی گفتار ناموفق بود. نصب FFmpeg و مدل Whisper را بررسی کن.', 'Check FFmpeg and local Whisper installation.')}</small>}
              {item.reason === 'story-sdr' && <small>{t('پریست رنگ با مشخصات یکی از نماها سازگار نیست. دامنهٔ کامل به BT.709 هشت‌بیتی نیاز دارد. برای HDR یا ویدیوی چرخیده، اصلاح رنگ را خاموش کن.', 'Grading requires unrotated 8-bit SDR. Check color metadata.')}</small>}
              {item.reason === 'story-cover' && <small>{t('فریم کاور را داخل مدت روایت انتخاب کن.', 'Choose a cover frame within this story.')}</small>}
              {item.cuts && <details><summary>{t('بازه‌های برش به ثانیه', 'Source cuts in seconds')}</summary>
                {item.cuts.map(c => <div className="s-cut-info" key={c.source}>
                  <bdi>{c.name || `#${c.source + 1}`}</bdi>
                  <span dir="ltr">{c.start.toFixed(2)} – {(c.start+c.length).toFixed(2)}</span>
                  {c.pick && <small>{pickReasons[c.pick]}</small>}
                </div>)}
              </details>}
              {item.reason === 'project-budget' && <small>{t('سقف پروژه پر شده یا تنظیمات با پروژهٔ ثبت‌شده هم‌خوان نیست.', 'Project limit reached or configuration mismatch.')}</small>}
              {item.reason === 'ledger-unavailable' && <small>{t('ثبت تلاش ممکن نشد. درخواستی ارسال نشد.', 'Attempt ledger unavailable.')}</small>}
              {item.reason === 'plan-budget' && <small>{t('سقف درخواست این ویدیو پر شد', 'Model request cap reached for this video')}</small>}
              {item.state === 'paused' && <small>{t('متوقف شده', 'Paused')}</small>}
              {item.state === 'cancelled' && <small>{t('لغو شده', 'Cancelled')}</small>}
              {item.state === 'queued' && <small>{t('در صف', 'Queued')}</small>}
              {item.state === 'preparing' && <small>{t('آماده‌سازی محلی', 'Preparing locally')}</small>}
              {item.state === 'transcribing' && <small>{t('تشخیص گفتار روی رایانه', 'Transcribing locally')}</small>}
              {item.state === 'planning' && <small>{t('انتخاب برش‌ها با', 'Selecting cuts with')} {reelBatch.chatgptModel || 'Qwen'}</small>}
              {item.state === 'rendering' && <small role="status">{t('در حال ساخت پیش‌نمایش… پس از آماده شدن، ویدیو اینجا باز می‌شود.', 'Building preview… The video will open here when ready.')}</small>}
              {item.reason === 'chatgpt-auth' && <small>{t('ورود به ChatGPT را تکرار کنید', 'Sign in to ChatGPT again')}</small>}
              {item.reason === 'chatgpt-limit' && <button className="s-button" onClick={() => void window.cutora.chatGPTUsage()}>
                {t('محدودیت درخواست یا سهمیه · مدیریت مصرف', 'Request or usage limit · Manage usage')}</button>}
              {item.reason === 'chatgpt-unavailable' && <small>{t('پاسخ معتبر دریافت نشد؛ اتصال و مدل را بررسی کنید', 'No valid response. Check connection and model.')}</small>}
              {item.engine === 'local-visual' && <small>{t('انتخاب نما روی رایانه، بدون درخواست مدل تدوین', 'Local shot selection, no editing-model requests')}</small>}
              {item.reason === 'visual-unavailable' && <small>{t('نمای مناسب برای پیش‌نمایش پیدا نشد', 'No usable shot found for preview')}</small>}
              {item.reason === 'no-speech' && <small>{t('گفتار پیدا نشد', 'No speech detected')}</small>}
              {item.reason === 'plan-unavailable' && <small>{t('متن آماده است؛ سناریو نیاز به بررسی دارد', 'Transcript ready; review the story plan')}</small>}
              {item.reason === 'source-changed' && <small>{t('فایل منبع تغییر کرده', 'Source file changed')}</small>}
              {item.reason === 'plan-changed' && <small>{t('پیش‌نمایش یا طرح تغییر کرده', 'Preview or edit plan changed')}</small>}
              {item.reason === 'interrupted' && <small>{t('پردازش قبلی قطع شد؛ برای جلوگیری از تکرار خودکار متوقف مانده.', 'The earlier run stopped; no automatic retry was made.')}</small>}
              {item.reason === 'story-footage' && <small>{t('بازه یا مدت ویدئو قابل پردازش نبود؛ کلیپ و زمان برش را بررسی کن.', 'The source or range could not be processed; check the clip and trim.')}</small>}
              {item.reason === 'runtime' && <small>{t('خطای اجرا؛ گزارش را در پوشهٔ دسته ببین', 'Runtime error; see the batch log')}</small>}
              {(item.state === 'preview-ready' || item.state === 'delivered' || item.state === 'resolve-ready') && (
                <>
                  <button className="s-button" onClick={() => { setComparisonStyle(undefined); setReelPreviewIndex(index); }}>
                    {item.state === 'resolve-ready' ? t('دیدن پیش‌نمایش', 'View preview') : t('دیدن پیش‌نمایش و تأیید', 'Review preview & approve')}
                  </button>

                </>
              )}
              {item.state === 'delivered' && item.engine === 'local-story' && reelPreviewIndex !== index && <button
                type="button" className="s-button s-primary" onClick={() => void window.cutora.openStoryDelivery(reelBatch.id, index).catch(error => onError(errorText(error)))}>
                {t('باز کردن پوشهٔ خروجی', 'Open export folder')}
              </button>}
              {item.state === 'resolve-ready' && reelPreviewIndex !== index && resolveActions(reelBatch.id, index)}
              {item.state === 'finalizing' && <small>{t('در حال رندر نهایی', 'Rendering final reel')}</small>}
            </div>
          ))}
          {reelPreviewIndex !== null && (
            <div className="s-reel-inline-preview">
              <strong dir="auto">{reelBatch.items[reelPreviewIndex]?.name}</strong>
              <button type="button" className="s-button" onClick={() => setReelPreviewIndex(null)}>
                {t('بستن پیش‌نمایش', 'Close preview')}
              </button>
              {selectedReel?.state === 'delivered' && selectedReel.engine === 'local-story' && <button
                type="button" className="s-button s-primary" onClick={() => void window.cutora.openStoryDelivery(reelBatch.id, reelPreviewIndex).catch(error => onError(errorText(error)))}>
                {t('باز کردن پوشهٔ خروجی', 'Open export folder')}
              </button>}
              {reelPreview && selectedReel?.engine==='local-story' && reelBatch.items.length===1 && selectedReel.cuts?.length &&
                <button className="s-button" disabled={sendingReels} onClick={()=>void reopen(reelBatch.id,{})}>
                  {t('پیشنهاد برش تازه','Suggest new cuts')}
                </button>}
              {reelPreview && selectedReel?.engine === 'local-story' &&
                <button className="s-button" disabled={reviewBusy} onClick={() => void editSpeech(reelBatch.id, reelPreviewIndex)}>
                  {selectedReel.hasSpeech ? t('ویرایش زیرنویس و کاور', 'Edit captions and cover') : t('کاور، رنگ و متن انتشار', 'Cover, color and copy')}
                </button>}
              {selectedReel && !selectedReel.engine && ['preview-ready', 'delivered'].includes(selectedReel.state) && (
                <div className="s-reel-caption-compare">
                  <select className="s-button" aria-label={t('سبک زیرنویس برای مقایسه', 'Caption comparison style')}
                    value={comparisonChoice} onChange={event => {
                      const style = event.target.value;
                      if (style === 'plain' || style === 'color' || style === 'fill' || style === 'clean') setComparisonChoice(style);
                    }}>
                    {(['plain', 'color', 'fill', 'clean'] as const).map(style => <option key={style} value={style}>{style === 'clean' ? t('بدون زیرنویس با صدا', 'Clean with audio') : captionChoices[style]}</option>)}
                  </select>
                  <button type="button" className="s-button"
                    disabled={comparisonStage === 'rendering' || comparisonLaunch === comparisonKey}
                    onClick={() => {
                      if (comparisonStage === 'ready' && selectedReel.captionComparisons?.[comparisonChoice]?.snapshotHash) { setComparisonStyle(comparisonChoice); return; }
                      setComparisonLaunch(comparisonKey);
                      void window.cutora.compareReelFactoryCaptions(reelBatch.id, reelPreviewIndex, comparisonChoice)
                        .catch(error => { setComparisonLaunch(undefined); onError(errorText(error)); });
                    }}>
                    {comparisonStage === 'ready' && selectedReel.captionComparisons?.[comparisonChoice]?.snapshotHash ? t('پخش نسخهٔ مقایسه', 'Play comparison')
                      : comparisonStage === 'rendering' || comparisonLaunch === comparisonKey
                        ? t('در حال آماده‌سازی نسخه…', 'Preparing comparison…')
                        : t('ساخت نسخهٔ مقایسه', 'Build comparison')}
                  </button>
                  {comparisonStyle && <button className="s-button" type="button" onClick={() => setComparisonStyle(undefined)}>
                    {t('پخش پیش‌نمایش اولیه', 'Play original preview')}
                  </button>}
                  {comparisonStage === 'failed' && <small role="status">{t('نسخهٔ مقایسه ساخته نشد؛ پیش‌نمایش اصلی دست‌نخورده است.', 'Comparison failed; the original preview is unchanged.')}</small>}
                  <small>{comparisonStyle === 'clean' ? t('بدون زیرنویس با صدا', 'Clean with audio') :
                    comparisonStyle ? captionChoices[comparisonStyle] : t('پیش‌نمایش اولیه', 'Original preview')}</small>
                </div>
              )}
              {reelPreviewError
                ? <p role="alert">{t('پخش در برنامه ممکن نشد.', 'Could not play in the app.')} {<button className="s-button" onClick={() => {
                  void window.cutora.openReelFactoryPreview(reelBatch.id, reelPreviewIndex, comparisonStyle).catch(error => onError(errorText(error)));
                }}>{t('پخش با برنامهٔ سیستم', 'Open in system player')}</button>}</p>
                : reelPreview
                  ? <ReelPlayer reviewing={!!review} key={reelPreview.token} url={reelPreview.url} cuts={selectedReel?.cuts}
                      onComment={selectedReel?.engine==='local-story' ? frame=>void editSpeech(reelBatch.id,reelPreviewIndex,frame) : undefined}
                      onError={() => setFailedPlayback(playbackKey)} />
                  : <p role="status">{t('در حال آماده‌سازی پخش…', 'Preparing playback…')}</p>}
              {selectedReel?.state === 'resolve-ready' && resolveActions(reelBatch.id, reelPreviewIndex)}
              {selectedReel?.gradeComparison && <details>
                <summary>{t('مقایسهٔ رنگ · فریم ۱۰ از نمای اول','Grade comparison · frame 10 of first shot')}</summary>
                <p>{t('چپ تصویر اصلی، راست اصلاح‌شده · قبل از متن و موشن','Original on left, graded on right · before text and motion')}</p>
                <img style={{maxWidth:'100%'}} alt={t('قبل و بعد از اصلاح','Before and after')} src={'data:image/jpeg;base64,'+selectedReel.gradeComparison}/>
              </details>}
              {activeVariant?.exportState === 'delivered' && <p role="status">{t('نسخهٔ انتخابی در پوشهٔ دسته ذخیره شد.', 'Selected version saved in batch folder.')}</p>}
              {activeVariant?.exportState === 'failed' && <p role="alert">{t('خروجی ساخته نشد. نسخه و فایل‌های مبدا را بررسی کن.', 'Export failed. Check source and version.')}</p>}
              {activeVariant?.exportState === 'finalizing' && <p role="status">{t('در حال ساخت نسخهٔ منتخب…', 'Exporting selection…')}</p>}
              {reelPreview && !review && !drafts && (comparisonStyle
                ? activeVariant?.state === 'ready' && activeVariant.snapshotHash && activeVariant.renderHash &&
                  activeVariant.exportState !== 'delivered' && activeVariant.exportState !== 'finalizing'
                : selectedReel?.state === 'preview-ready') && (
                selectedReel?.fusion && selectedReel.hasSpeech && !selectedReel.reviewed
                  ? <button className="s-button s-primary" onClick={()=>void editSpeech(reelBatch.id,reelPreviewIndex)}>
                    {t('بازبینی زیرنویس پیش از ساخت پروژه','Review captions before building the project')}
                  </button>
                  : <button className="s-button s-primary" onClick={() => void window.cutora.approveReelFactoryPreview(
                  reelBatch.id, reelPreviewIndex, locale, comparisonStyle, activeVariant?.renderHash, reelPreview.token
                ).catch(error => onError(errorText(error)))}>
                  {selectedReel?.fusion ? t('تأیید و ساخت بستهٔ داوینچی','Approve and build Resolve package')
                    : t('تأیید و خروجی همین نسخه', 'Approve and export this version')}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      </section>}
      {menu && (
        <div
          className="s-menu-overlay"
          onClick={() => setMenu(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setMenu(null);
          }}
        >
          <div role="menu" className="s-context-menu" onClick={(e) => e.stopPropagation()}>
            <strong dir="auto">{menu.fileName}</strong>
            {[
              {
                label: t('پخش ویدئو', 'Play video'),
                icon: Play,
                run: () => setInspected(menu),
              },
              {
                label: t('تغییر اسم واقعی فایل', 'Rename file'),
                icon: Pencil,
                run: () => onRename(menu),
              },
              {
                label: t('افزودن تگ', 'Add tag'),
                icon: Tag,
                run: () => onTag(menu),
              },
              {
                label: t('انتقال به کتابخانه…', 'Move to library…'),
                icon: FolderInput,
                run: () => onTransfer([menu], 'move'),
              },
              {
                label: t('کپی در پوشه…', 'Copy to folder…'),
                icon: Copy,
                run: () => onTransfer([menu], 'export'),
              },
              {
                label: t('حذف فایل', 'Delete file'),
                icon: Trash2,
                run: () => void deleteFile(menu),
                danger: true,
              },
              {
                label: t('نمایش در پوشه', 'Show in folder'),
                icon: Folder,
                run: () =>
                  void window.cutora
                    .folderReveal(menu.folderId, menu.assetId)
                    .catch((e) => onError(errorText(e))),
              },
            ].map((item) => (
              <button
                key={item.label}
                role="menuitem"
                className={item.danger ? 's-delete-file' : undefined}
                disabled={deleting}
                onClick={() => {
                  item.run();
                  setMenu(null);
                }}
              >
                <item.icon size={18} />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
