import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type UIEvent } from 'react';
import { Archive, ArrowDownToLine, Check, FileImage, FileQuestion, FileVideo, FolderPlus, GitMerge, HardDrive, Heart, Layers3, LoaderCircle, Music2, Pause, Pencil, Play, Scissors, Search, ShieldCheck, Tag, Tags, Undo2, X } from 'lucide-react';
import type { AppSnapshot, ContentProject, ExternalArchivePreview, ExternalArchiveProgress, ExternalArchiveSource, LibraryAsset, LibraryAssetPage, LibraryLabel, LibraryLabelChange, LibraryLabelKind, LibraryThumbnail, TransferPreview, TransferProgress, TransferRecovery, TransferRole } from '../../shared/contracts';
import { useLanguage } from '../i18n';
import { MediaInspector } from './MediaInspector';
import { CategoryCreator, CategoryPicker } from './CategoryPicker';

const pageSize = 72;
const rowHeight = 298;

export function LibraryView({ favoritesOnly = false, refreshKey = '', storage }: { favoritesOnly?: boolean; refreshKey?: string; storage?: AppSnapshot['storage'] }) {
  const { text: t, number, locale } = useLanguage();
  const [assets, setAssets] = useState<LibraryAsset[]>([]);
  const [inspectedAsset, setInspectedAsset] = useState<LibraryAsset | null>(null);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [mediaKind, setMediaKind] = useState<'all' | 'video' | 'image' | 'audio'>('all');
  const [libraryLabels, setLibraryLabels] = useState<LibraryLabel[]>([]);
  const [eventFilter, setEventFilter] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [columns, setColumns] = useState(4);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(520);
  const [pendingFavorites, setPendingFavorites] = useState<Set<string>>(() => new Set());
  const [thumbnails, setThumbnails] = useState<Map<string, LibraryThumbnail>>(() => new Map());
  const [labelDialog, setLabelDialog] = useState<LibraryAsset | null>(null);
  const [labelManagerOpen, setLabelManagerOpen] = useState(false);
  const [managerKind, setManagerKind] = useState<LibraryLabelKind>('topic');
  const [renamingLabel, setRenamingLabel] = useState<LibraryLabel | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [mergeSource, setMergeSource] = useState<LibraryLabel | null>(null);
  const [mergeTargetName, setMergeTargetName] = useState('');
  const [splitLabel, setSplitLabel] = useState<LibraryLabel | null>(null);
  const [splitName, setSplitName] = useState('');
  const [splitMembers, setSplitMembers] = useState<LibraryAsset[]>([]);
  const [splitTotal, setSplitTotal] = useState(0);
  const [splitSelected, setSplitSelected] = useState<Set<string>>(() => new Set());
  const [splitLoading, setSplitLoading] = useState(false);
  const [labelBusy, setLabelBusy] = useState(false);
  const [lastLabelChange, setLastLabelChange] = useState<LibraryLabelChange | null>(null);
  const [archiveProgress, setArchiveProgress] = useState<ExternalArchiveProgress | null>(null);
  const [archivePreview, setArchivePreview] = useState<ExternalArchivePreview | null>(null);
  const [archiveMessage, setArchiveMessage] = useState<string | null>(null);
  const [externalArchives, setExternalArchives] = useState<ExternalArchiveSource[]>([]);
  const [catalogRefresh, setCatalogRefresh] = useState(0);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedAssetIds, setSelectedAssetIds] = useState<Set<string>>(() => new Set());
  const [transferPreview, setTransferPreview] = useState<TransferPreview | null>(null);
  const [transferProgress, setTransferProgress] = useState<TransferProgress | null>(null);
  const [transferRecovery, setTransferRecovery] = useState<TransferRecovery[]>([]);
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferMessage, setTransferMessage] = useState<string | null>(null);
  const [projectPickerOpen, setProjectPickerOpen] = useState(false);
  const [projects, setProjects] = useState<ContentProject[]>([]);
  const [chosenProjectId, setChosenProjectId] = useState('');
  const thumbnailRequested = useRef(new Set<string>());
  const loadingMoreRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);
  const labelFilters = useMemo<LibraryLabel[]>(() => [
    ...(eventFilter ? [{ kind: 'event' as const, name: eventFilter }] : []),
    ...(topicFilter ? [{ kind: 'topic' as const, name: topicFilter }] : []),
  ], [eventFilter, topicFilter]);

  useEffect(() => {
    void window.cutora.listLibraryLabels().then(setLibraryLabels).catch(() => setLibraryLabels([]));
    void window.cutora.listExternalArchives().then(setExternalArchives).catch(() => setExternalArchives([]));
    void window.cutora.getRecoverableTransfers().then(setTransferRecovery).catch(() => setTransferRecovery([]));
  }, [refreshKey, catalogRefresh]);

  useEffect(() => window.cutora.onTransferProgress((progress) => {
    if (progress.phase === 'copying') setTransferProgress(progress);
    else {
      setTransferProgress(null);
      if (progress.phase === 'completed') {
        setTransferMessage(progress.message ?? 'نسخهٔ مقصد checksum شد و ثبت شد.');
        setSelectionMode(false);
        setSelectedAssetIds(new Set());
        setCatalogRefresh((value) => value + 1);
      }
      if (progress.phase === 'cancelled') setTransferMessage(progress.message ?? 'انتقال لغو شد؛ نسخه‌های تأییدشده برای ادامه نگه داشته شدند.');
      if (progress.phase === 'failed') setError(progress.message ?? 'انتقال انجام نشد.');
      void window.cutora.getRecoverableTransfers().then(setTransferRecovery).catch(() => undefined);
    }
  }), []);

  useEffect(() => {
    if (eventFilter && !libraryLabels.some((label) => label.kind === 'event' && label.name === eventFilter)) setEventFilter('');
    if (topicFilter && !libraryLabels.some((label) => label.kind === 'topic' && label.name === topicFilter)) setTopicFilter('');
  }, [eventFilter, libraryLabels, topicFilter]);

  useEffect(() => window.cutora.onExternalArchiveProgress((progress) => {
    if (progress.phase === 'preview-ready' && progress.preview) { setArchivePreview(progress.preview); setArchiveProgress(null); }
    if (progress.phase === 'completed') {
      setArchiveProgress(null);
      setArchivePreview(null);
      setArchiveMessage(progress.message ?? 'فهرست آرشیو ثبت شد.');
      setCatalogRefresh((value) => value + 1);
    }
    if (progress.phase === 'relinked') {
      setArchiveProgress(null);
      setArchiveMessage(progress.message ?? 'آرشیو دوباره متصل شد.');
      setCatalogRefresh((value) => value + 1);
    }
    if (progress.phase === 'failed') { setArchiveProgress(null); setError(progress.message ?? 'index آرشیو انجام نشد.'); }
    if (progress.phase === 'cancelled') { setArchiveProgress(null); setArchiveMessage('عملیات متوقف شد؛ فایل‌های آرشیو تغییری نکردند.'); }
    if (progress.phase === 'scanning' || progress.phase === 'indexing' || progress.phase === 'relinking') setArchiveProgress(progress);
  }), []);

  const chooseExternalArchive = async () => {
    setError(null);
    setArchiveMessage(null);
    setArchivePreview(null);
    setArchiveProgress({ jobId: '', phase: 'scanning', filesDone: 0, filesTotal: null, bytesDone: 0, totalBytes: null, message: 'در انتظار انتخاب پوشه…' });
    try {
      const result = await window.cutora.chooseExternalArchive();
      if (result.error) { setArchiveProgress(null); setError(result.error); }
      else if (result.cancelled) setArchiveProgress(null);
      else if (result.jobId) setArchiveProgress((current) => current ? { ...current, jobId: result.jobId! } : current);
    } catch (reason) {
      setArchiveProgress(null);
      setError(reason instanceof Error ? reason.message : 'انتخاب آرشیو انجام نشد.');
    }
  };

  const confirmExternalArchiveIndex = async (preview: ExternalArchivePreview) => {
    try {
      setArchivePreview(null);
      setArchiveProgress({ jobId: preview.planId, planId: preview.planId, phase: 'indexing', filesDone: 0, filesTotal: preview.fileCount, bytesDone: 0, totalBytes: preview.totalBytes });
      const result = await window.cutora.startExternalArchiveIndex(preview.planId);
      if (result.error) { setArchiveProgress(null); setError(result.error); }
    } catch (reason) {
      setArchiveProgress(null);
      setError(reason instanceof Error ? reason.message : 'ثبت آرشیو انجام نشد.');
    }
  };

  const relinkArchive = async (source: ExternalArchiveSource) => {
    setError(null);
    setArchiveMessage(null);
    try {
      const result = await window.cutora.relinkExternalArchive(source.sourceId);
      if (result.error) setError(result.error);
      else if (result.cancelled) return;
      else if (result.jobId) setArchiveProgress({ jobId: result.jobId, phase: 'relinking', filesDone: 0, filesTotal: null, bytesDone: 0, totalBytes: null, message: 'در حال تطبیق محتوا…' });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'اتصال دوبارهٔ آرشیو انجام نشد.');
    }
  };

  const toggleSelection = (assetId: string) => {
    setSelectedAssetIds((current) => {
      const next = new Set(current);
      if (next.has(assetId)) next.delete(assetId);
      else if (next.size < 5000) next.add(assetId);
      else setError('در هر انتقال حداکثر ۵۰۰۰ رسانه انتخاب می‌شود.');
      return next;
    });
  };

  const selectAllResults = async () => {
    if (total > 5000) {
      setError('نتیجه‌ها بیش از ۵۰۰۰ مورد هستند؛ ابتدا با جست‌وجو یا فیلتر رویداد آن‌ها را محدود کنید.');
      return;
    }
    setTransferBusy(true);
    try {
      const ids: string[] = [];
      let offset = 0;
      while (offset < total) {
        const page = await window.cutora.listLibraryAssets({ search: search.trim(), mediaKind, favoritesOnly, labelFilters, offset, limit: 100 });
        ids.push(...page.items.map((asset) => asset.assetId));
        if (page.items.length === 0 || page.total !== total) throw new Error('نتایج کتابخانه هنگام انتخاب تغییر کرد؛ دوباره تلاش کنید.');
        offset += page.items.length;
      }
      setSelectedAssetIds(new Set(ids));
      setSelectionMode(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'انتخاب نتیجه‌های کتابخانه انجام نشد.');
    } finally { setTransferBusy(false); }
  };

  const requestTransferPreview = async (role: TransferRole) => {
    if (selectedAssetIds.size === 0 || transferBusy) return;
    setTransferBusy(true);
    setError(null);
    setTransferMessage(null);
    try {
      const result = await window.cutora.previewTransfer(role, [...selectedAssetIds]);
      if (result.error) setError(result.error);
      else if (result.preview) setTransferPreview(result.preview);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'پیش‌نمایش انتقال انجام نشد.');
    } finally { setTransferBusy(false); }
  };

  const startTransferJob = async (planId: string, role: TransferRole, filesTotal: number, totalBytes: number) => {
    setTransferBusy(true);
    setTransferMessage(null);
    setTransferProgress({ jobId: planId, role, phase: 'copying', filesDone: 0, filesTotal, bytesDone: 0, totalBytes, copiedCount: 0, reusedCount: 0 });
    try {
      const result = await window.cutora.startTransfer(planId);
      if (result.error) { setTransferProgress(null); setError(result.error); }
    } catch (reason) {
      setTransferProgress(null);
      setError(reason instanceof Error ? reason.message : 'شروع انتقال انجام نشد.');
    } finally { setTransferBusy(false); }
  };

  const confirmTransfer = async () => {
    if (!transferPreview) return;
    const preview = transferPreview;
    setTransferPreview(null);
    await startTransferJob(preview.planId, preview.role, preview.assetCount, preview.totalBytes);
  };

  const resumeTransfer = async (item: TransferRecovery) => {
    if (!item.destinationAvailable || transferBusy) return;
    await startTransferJob(item.planId, item.role, item.assetCount, item.totalBytes);
  };

  const openProjectPicker = async () => {
    if (selectedAssetIds.size === 0) return;
    setError(null);
    try {
      const available = await window.cutora.listProjects();
      setProjects(available);
      setChosenProjectId(available[0]?.projectId ?? '');
      setProjectPickerOpen(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'فهرست پروژه‌ها خوانده نشد.'); }
  };

  const addSelectionToProject = async () => {
    if (!chosenProjectId || selectedAssetIds.size === 0) return;
    setTransferBusy(true);
    try {
      const result = await window.cutora.addProjectAssets(chosenProjectId, [...selectedAssetIds]);
      setProjectPickerOpen(false);
      setTransferMessage(`${result.added.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} رسانه به پروژه افزوده شد؛ فهرست پروژه اکنون ${result.total.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} رسانه دارد.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'افزودن رسانه به پروژه انجام نشد.'); }
    finally { setTransferBusy(false); }
  };

  useEffect(() => {
    const element = gridRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const width = element.clientWidth;
      setColumns(Math.max(1, Math.min(6, Math.floor((width + 14) / 226))));
      setViewportHeight(element.clientHeight);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [loading, assets.length === 0]);

  useEffect(() => {
    const id = ++requestId.current;
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setAssets([]);
    setTotal(0);
    setScrollTop(0);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    const timer = window.setTimeout(() => {
      void window.cutora.listLibraryAssets({ search: search.trim(), mediaKind, favoritesOnly, labelFilters, offset: 0, limit: pageSize })
        .then((page: LibraryAssetPage) => {
          if (requestId.current !== id) return;
          setAssets(page.items);
          setTotal(page.total);
        })
        .catch((reason: unknown) => {
          if (requestId.current === id) setError(reason instanceof Error ? reason.message : 'خواندن کتابخانه انجام نشد.');
        })
        .finally(() => { if (requestId.current === id) setLoading(false); });
    }, search ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [search, mediaKind, favoritesOnly, labelFilters, refreshKey, catalogRefresh]);

  useEffect(() => {
    void window.cutora.getLastLabelChange().then(setLastLabelChange).catch(() => setLastLabelChange(null));
  }, [refreshKey]);

  const loadNextPage = useCallback(async () => {
    if (loading || loadingMoreRef.current || assets.length >= total) return;
    const id = requestId.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const page = await window.cutora.listLibraryAssets({ search: search.trim(), mediaKind, favoritesOnly, labelFilters, offset: assets.length, limit: pageSize });
      if (requestId.current === id) {
        setAssets((current) => [...current, ...page.items]);
        setTotal(page.total);
      }
    } catch (reason) {
      if (requestId.current === id) setError(reason instanceof Error ? reason.message : 'ادامهٔ فهرست خوانده نشد.');
    } finally {
      loadingMoreRef.current = false;
      if (requestId.current === id) setLoadingMore(false);
    }
  }, [assets.length, favoritesOnly, labelFilters, loading, loadingMore, mediaKind, search, total]);

  const handleScroll = useCallback((event: UIEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    setScrollTop(element.scrollTop);
    setViewportHeight(element.clientHeight);
    if (element.scrollHeight - element.scrollTop - element.clientHeight < rowHeight * 3) void loadNextPage();
  }, [loadNextPage]);

  const visibleRange = useMemo(() => {
    const rowCount = Math.ceil(assets.length / columns);
    const firstRow = Math.max(0, Math.floor(scrollTop / rowHeight) - 2);
    const visibleRows = Math.ceil(viewportHeight / rowHeight) + 4;
    const lastRow = Math.min(rowCount, firstRow + visibleRows);
    return { firstRow, lastRow, top: firstRow * rowHeight, bottom: Math.max(0, (rowCount - lastRow) * rowHeight) };
  }, [assets.length, columns, scrollTop, viewportHeight]);
  const visibleAssets = assets.slice(visibleRange.firstRow * columns, visibleRange.lastRow * columns);
  const visibleKey = visibleAssets.map((asset) => asset.assetId).join('|');

  useEffect(() => {
    thumbnailRequested.current.clear();
    setThumbnails(new Map());
  }, [refreshKey]);

  useEffect(() => {
    const pending = visibleAssets.filter((asset) => !thumbnailRequested.current.has(asset.assetId));
    for (const asset of pending) thumbnailRequested.current.add(asset.assetId);
    let cursor = 0;
    const worker = async () => {
      while (cursor < pending.length) {
        const asset = pending[cursor++];
        try {
          const result = await window.cutora.getLibraryThumbnail(asset.assetId);
          setThumbnails((current) => new Map(current).set(asset.assetId, result));
        } catch (reason) {
          setThumbnails((current) => new Map(current).set(asset.assetId, {
            state: 'error', dataUrl: null, message: reason instanceof Error ? reason.message : 'ساخت thumbnail انجام نشد.',
          }));
        }
      }
    };
    void Promise.all(Array.from({ length: Math.min(2, pending.length) }, () => worker()));
  }, [visibleKey, refreshKey]);

  const toggleFavorite = async (asset: LibraryAsset) => {
    if (pendingFavorites.has(asset.assetId)) return;
    setPendingFavorites((current) => new Set(current).add(asset.assetId));
    try {
      await window.cutora.setAssetFavorite(asset.assetId, !asset.favorite);
      if (favoritesOnly && asset.favorite) {
        setAssets((current) => current.filter((item) => item.assetId !== asset.assetId));
        setTotal((current) => Math.max(0, current - 1));
      } else {
        setAssets((current) => current.map((item) => item.assetId === asset.assetId ? { ...item, favorite: !asset.favorite } : item));
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ذخیرهٔ منتخب انجام نشد.');
    } finally {
      setPendingFavorites((current) => {
        const next = new Set(current);
        next.delete(asset.assetId);
        return next;
      });
    }
  };

  const updateAssetLabels = (assetId: string, update: (labels: LibraryLabel[]) => LibraryLabel[]) => {
    setAssets((current) => current.map((item) => item.assetId === assetId ? { ...item, labels: update(item.labels) } : item));
    setLabelDialog((current) => current?.assetId === assetId ? { ...current, labels: update(current.labels) } : current);
  };

  const removeLabel = async (asset: LibraryAsset, label: LibraryLabel) => {
    if (labelBusy) return;
    setLabelBusy(true);
    try {
      await window.cutora.removeAssetLabel(asset.assetId, label.name, label.kind);
      updateAssetLabels(asset.assetId, (labels) => labels.filter((current) => current.kind !== label.kind || current.name !== label.name));
      setLastLabelChange(await window.cutora.getLastLabelChange());
      setCatalogRefresh((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'حذف دسته‌بندی انجام نشد.');
    } finally {
      setLabelBusy(false);
    }
  };

  const undoLabelChange = async () => {
    if (!lastLabelChange || labelBusy) return;
    setLabelBusy(true);
    try {
      const undone = await window.cutora.undoLastLabelChange();
      if (undone) {
        setLastLabelChange(await window.cutora.getLastLabelChange());
        setCatalogRefresh((value) => value + 1);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'بازگردانی دسته‌بندی انجام نشد.');
    } finally {
      setLabelBusy(false);
    }
  };

  const openLabelManager = async () => {
    setLabelManagerOpen(true);
    try { setLibraryLabels(await window.cutora.listLibraryLabels()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'خواندن دسته‌بندی‌ها انجام نشد.'); }
  };

  const refreshLabelManagement = async () => {
    const [labels, change] = await Promise.all([window.cutora.listLibraryLabels(), window.cutora.getLastLabelChange()]);
    setLibraryLabels(labels);
    setLastLabelChange(change);
    setCatalogRefresh((value) => value + 1);
  };

  const toggleCategory = async (label: LibraryLabel, selected: boolean) => {
    if (!labelDialog || labelBusy) return;
    setLabelBusy(true);
    try {
      if (selected) {
        const saved = await window.cutora.addAssetLabel(labelDialog.assetId, label.name, label.kind);
        updateAssetLabels(labelDialog.assetId, labels => labels.some(item => item.name === saved.name && item.kind === saved.kind) ? labels : [...labels, saved]);
      } else {
        await window.cutora.removeAssetLabel(labelDialog.assetId, label.name, label.kind);
        updateAssetLabels(labelDialog.assetId, labels => labels.filter(item => item.name !== label.name || item.kind !== label.kind));
      }
      await refreshLabelManagement();
    } finally { setLabelBusy(false); }
  };

  const renameCategory = async (label: LibraryLabel, name: string) => {
    if (labelBusy) return;
    setLabelBusy(true);
    try {
      const changed = await window.cutora.renameLibraryLabel(label.name, name, label.kind);
      const nextName = changed?.name ?? name.trim();
      if (labelDialog) updateAssetLabels(labelDialog.assetId, labels => labels.map(item => item.name === label.name && item.kind === label.kind ? { ...item, name: nextName } : item));
      if (label.kind === 'topic') setTopicFilter(value => value === label.name ? nextName : value);
      else setEventFilter(value => value === label.name ? nextName : value);
      await refreshLabelManagement();
    } finally { setLabelBusy(false); }
  };

  const submitRenameLabel = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!renamingLabel || !renameValue.trim() || labelBusy) return;
    setLabelBusy(true);
    try {
      const oldName = renamingLabel.name;
      const result = await window.cutora.renameLibraryLabel(oldName, renameValue, renamingLabel.kind);
      if (result?.name) {
        if (renamingLabel.kind === 'event') setEventFilter((current) => current === oldName ? result.name : current);
        else setTopicFilter((current) => current === oldName ? result.name : current);
      }
      setRenamingLabel(null);
      setRenameValue('');
      await refreshLabelManagement();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تغییر نام دسته‌بندی انجام نشد.');
    } finally {
      setLabelBusy(false);
    }
  };

  const submitMergeLabels = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!mergeSource || !mergeTargetName || mergeSource.name === mergeTargetName || labelBusy) return;
    setLabelBusy(true);
    try {
      await window.cutora.mergeLibraryLabels(mergeSource.name, mergeTargetName, mergeSource.kind);
      if (mergeSource.kind === 'event') setEventFilter((current) => current === mergeSource.name ? mergeTargetName : current);
      else setTopicFilter((current) => current === mergeSource.name ? mergeTargetName : current);
      setMergeSource(null);
      setMergeTargetName('');
      await refreshLabelManagement();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ادغام دسته‌بندی‌ها انجام نشد.');
    } finally {
      setLabelBusy(false);
    }
  };

  const loadSplitMembers = async (label: LibraryLabel, offset: number) => {
    setSplitLoading(true);
    try {
      const page = await window.cutora.listLibraryAssets({
        search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [{ name: label.name, kind: label.kind }], offset, limit: 100,
      });
      setSplitMembers((current) => offset === 0 ? page.items : [...current, ...page.items]);
      setSplitTotal(page.total);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'خواندن رسانه‌های این دسته‌بندی انجام نشد.');
    } finally {
      setSplitLoading(false);
    }
  };

  const openSplitLabel = (label: LibraryLabel) => {
    setSplitLabel(label);
    setSplitName('');
    setSplitMembers([]);
    setSplitTotal(0);
    setSplitSelected(new Set());
    void loadSplitMembers(label, 0);
  };

  const toggleSplitAsset = (assetId: string) => {
    setSplitSelected((current) => {
      const next = new Set(current);
      if (next.has(assetId)) next.delete(assetId);
      else if (next.size < 5000) next.add(assetId);
      else setError('هر بار می‌توان حداکثر ۵۰۰۰ رسانه را جدا کرد.');
      return next;
    });
  };

  const submitSplitLabel = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!splitLabel || !splitName.trim() || splitSelected.size === 0 || labelBusy) return;
    setLabelBusy(true);
    try {
      await window.cutora.splitLibraryLabel(splitLabel.name, splitName, splitLabel.kind, [...splitSelected]);
      setSplitLabel(null);
      setSplitSelected(new Set());
      setSplitMembers([]);
      setSplitName('');
      await refreshLabelManagement();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'جداسازی رسانه‌ها انجام نشد.');
    } finally {
      setLabelBusy(false);
    }
  };

  return (
    <section className="library-page" aria-labelledby="library-heading">
      <header className="library-page-heading">
        <div>
          <p className="section-kicker">{t('مرور محلی · نتیجه‌ها شامل رسانه‌های آفلاین هم هستند', 'Local browsing · Offline media remains searchable')}</p>
          <h1 id="library-heading">{favoritesOnly ? t('منتخب‌های من', 'My favorites') : t('کتابخانه', 'Library')} <span>{number(total)}</span></h1>
        </div>
        <div className="library-page-actions">
          {!favoritesOnly && <button className="button button--outline button--small" type="button" onClick={() => void chooseExternalArchive()} disabled={!!archiveProgress}><FolderPlus size={15} /> {t('فقط به کتابخانه اضافه کن', 'Index external archive')}</button>}
          {!favoritesOnly && <button className="button button--outline button--small" type="button" onClick={() => void openLabelManager()}><Tags size={15} /> {t('مدیریت رویداد و موضوع', 'Manage events & topics')}</button>}
          <button className={`button button--outline button--small${selectionMode ? ' button--selected' : ''}`} type="button" aria-pressed={selectionMode} onClick={() => { setSelectionMode((current) => !current); setSelectedAssetIds(new Set()); }} disabled={!!transferProgress}><Check size={14} /> {selectionMode ? t('پایان انتخاب', 'Done selecting') : t('انتخاب برای انتقال', 'Select for transfer')}</button>
          <div className="library-safety"><ShieldCheck size={15} /> {t('اصل فایل‌ها فقط خوانده می‌شوند', 'Originals are read only')}</div>
        </div>
      </header>

      {selectionMode && <div className="selection-toolbar" role="group" aria-label={t('انتقال رسانه‌های انتخاب‌شده', 'Transfer selected media')}>
        <div><strong>{number(selectedAssetIds.size)} {t('رسانه انتخاب‌شده', 'selected')}</strong><span>{t('هر دو جریان فقط کپی می‌کنند؛ نسخهٔ مبدأ حذف نمی‌شود.', 'Both operations copy only; source files stay untouched.')}</span></div>
        <div className="selection-toolbar-actions">
          <button className="button button--quiet button--small" type="button" onClick={() => void selectAllResults()} disabled={transferBusy || total === 0}>{t('انتخاب همهٔ نتیجه‌ها', 'Select all results')}</button>
          <button className="button button--quiet button--small" type="button" onClick={() => setSelectedAssetIds(new Set())} disabled={selectedAssetIds.size === 0}>{t('پاک‌کردن انتخاب', 'Clear selection')}</button>
          <button className="button button--outline button--small" type="button" onClick={() => void openProjectPicker()} disabled={transferBusy || selectedAssetIds.size === 0}><Layers3 size={14} /> {t('افزودن به پروژه', 'Add to project')}</button>
          <button className="button button--outline button--small" type="button" onClick={() => void requestTransferPreview('working')} disabled={transferBusy || selectedAssetIds.size === 0 || !storage?.workspaceRoot} title={!storage?.workspaceRoot ? t('ابتدا در بخش هاردها و بکاپ محل فضای کاری را انتخاب کنید.', 'Choose a workspace drive in Drives & backup first.') : undefined}><ArrowDownToLine size={14} /> {t('برای تدوین آماده کن', 'Prepare for editing')}</button>
          <button className="button button--outline button--small" type="button" onClick={() => void requestTransferPreview('archive')} disabled={transferBusy || selectedAssetIds.size === 0 || !storage?.archiveRoot} title={!storage?.archiveRoot ? t('ابتدا در بخش هاردها و بکاپ محل آرشیو را انتخاب کنید.', 'Choose an archive drive in Drives & backup first.') : undefined}><Archive size={14} /> {t('کپی برای آرشیو', 'Copy to archive')}</button>
        </div>
      </div>}

      {archiveMessage && <div className="archive-inline-message" role="status">{archiveMessage}<button className="icon-button" type="button" aria-label={t('بستن پیام', 'Dismiss message')} onClick={() => setArchiveMessage(null)}><X size={14} /></button></div>}
      {transferMessage && <div className="archive-inline-message" role="status">{transferMessage}<button className="icon-button" type="button" aria-label={t("بستن پیام", "Dismiss message")} onClick={() => setTransferMessage(null)}><X size={14} /></button></div>}
      {externalArchives.filter((source) => source.availability !== 'online').map((source) => <div className="external-archive-offline" key={source.sourceId}>
        <div><HardDrive size={17} /><strong>{source.displayName}</strong><span>{source.availability === 'offline' ? 'متصل نیست · metadata و thumbnail ذخیره‌شده در دسترس‌اند' : 'وضعیت اتصال قابل تأیید نیست'}</span></div>
        <button className="button button--outline button--small" type="button" onClick={() => void relinkArchive(source)} disabled={!!archiveProgress}><FolderPlus size={14} />{t("پیدا کردن آرشیو", "Locate archive")}</button>
      </div>)}
      {archiveProgress && <div className="archive-progress" role="status">
        <div>{archiveProgress.paused ? <Pause size={16} /> : <LoaderCircle className="spin" size={16} />}<strong>{archiveProgress.paused ? 'کار آرشیو در مکث است' : archiveProgress.phase === 'scanning' ? 'بررسی فقط‌خواندنی آرشیو' : archiveProgress.phase === 'relinking' ? 'تطبیق و اتصال آرشیو' : 'ثبت فهرست آرشیو'}</strong>
          <span>{archiveProgress.paused ? 'ادامه دهید تا از همین نقطه پیش برود' : archiveProgress.filesTotal === null ? `${archiveProgress.filesDone.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} فایل بررسی شد` : `${archiveProgress.filesDone.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} از ${archiveProgress.filesTotal.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} فایل`}{!archiveProgress.paused && archiveProgress.currentName ? ` · ${archiveProgress.currentName}` : ''}</span>
        </div>
        {archiveProgress.jobId && ['scanning', 'indexing', 'relinking'].includes(archiveProgress.phase) && <div className="progress-controls"><button className="button button--quiet button--small" type="button" aria-pressed={!!archiveProgress.paused} onClick={() => void window.cutora.setJobPaused(archiveProgress.jobId, !archiveProgress.paused)}>{archiveProgress.paused ? <Play size={13} /> : <Pause size={13} />}{archiveProgress.paused ? 'ادامه' : 'مکث'}</button><button className="button button--quiet button--small" type="button" onClick={() => void window.cutora.cancelExternalArchiveIndex(archiveProgress.jobId)}>{t("لغو", "Cancel")}</button></div>}
      </div>}
      {transferProgress && <div className="transfer-progress" role="status" aria-live="polite">
        <div className="transfer-progress-heading"><div>{transferProgress.paused ? <Pause size={16} /> : <LoaderCircle className="spin" size={16} />}<strong>{transferProgress.paused ? 'انتقال در مکث است' : transferProgress.role === 'working' ? 'آماده‌سازی نسخهٔ کاری' : 'کپی تأییدشده برای آرشیو'}</strong><span>{transferProgress.paused ? 'ادامه دهید تا کار از همان نقطه پیش برود.' : transferProgress.currentName ?? transferProgress.message ?? `${transferProgress.filesDone.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} از ${transferProgress.filesTotal.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} رسانه`}</span></div>
          <div className="progress-controls"><button className="button button--quiet button--small" type="button" aria-pressed={!!transferProgress.paused} onClick={() => void window.cutora.setJobPaused(transferProgress.jobId, !transferProgress.paused)}>{transferProgress.paused ? <Play size={13} /> : <Pause size={13} />}{transferProgress.paused ? 'ادامه' : 'مکث'}</button><button className="button button--quiet button--small" type="button" onClick={() => void window.cutora.cancelTransfer(transferProgress.jobId)}>{t("لغو امن", "Cancel safely")}</button></div>
        </div>
        <div className="progress-track"><span style={{ width: `${transferProgress.totalBytes ? Math.min(100, transferProgress.bytesDone / transferProgress.totalBytes * 100) : transferProgress.filesTotal ? Math.min(100, transferProgress.filesDone / transferProgress.filesTotal * 100) : 0}%` }} /></div>
        <div className="progress-meta"><span>{transferProgress.filesDone.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} / {transferProgress.filesTotal.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} رسانه · کپی {transferProgress.copiedCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} · استفادهٔ مجدد {transferProgress.reusedCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</span><span>{formatAssetBytes(transferProgress.bytesDone, locale)} / {formatAssetBytes(transferProgress.totalBytes, locale)}</span></div>
      </div>}
      {transferRecovery.length > 0 && !transferProgress && <section className="transfer-recovery" aria-label={t("انتقال‌های قابل ادامه", "Resumable transfers")}>
        <strong>{t("انتقال ذخیره‌شده برای ادامه", "Saved transfers to resume")}</strong>
        {transferRecovery.map((item) => <article key={item.planId}><span>{item.role === 'working' ? 'نسخهٔ کاری' : 'آرشیو'} · {item.assetCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} رسانه · {formatAssetBytes(item.totalBytes, locale)} · {item.destinationName}</span><button className="button button--outline button--small" type="button" disabled={!item.destinationAvailable || transferBusy} onClick={() => void resumeTransfer(item)}>{item.destinationAvailable ? 'ادامهٔ امن' : 'مقصد وصل نیست'}</button></article>)}
      </section>}

      <div className="library-toolbar">
        <label className="library-search">
          <Search size={17} aria-hidden="true" />
          <input autoFocus aria-label={t('جست‌وجو در نام فایل و پوشه', 'Search filenames and folders')} placeholder={t('نام فایل یا پوشه را جست‌وجو کنید…', 'Search a filename or folder…')} value={search} onChange={(event) => setSearch(event.target.value)} />
          {search && <button type="button" className="library-clear" aria-label={t('پاک‌کردن جست‌وجو', 'Clear search')} onClick={() => setSearch('')}>×</button>}
        </label>
        <div className="library-filters" role="group" aria-label={t('نوع رسانه', 'Media type')}>
          {([
            ['all', 'همه'], ['video', 'ویدئو'], ['image', 'تصویر'], ['audio', 'صدا'],
          ] as const).map(([kind, label]) => <button key={kind} type="button" aria-pressed={mediaKind === kind} className={`filter-chip${mediaKind === kind ? ' filter-chip--active' : ''}`} onClick={() => setMediaKind(kind)}>{t(label, { all: 'All', video: 'Video', image: 'Image', audio: 'Audio' }[kind])}</button>)}
        </div>
        <div className="library-label-filters" role="group" aria-label={t('فیلتر رویداد و موضوع', 'Filter events and topics')}>
          <label><span>{t('رویداد', 'Event')}</span><select aria-label={t('فیلتر رویداد', 'Filter by event')} value={eventFilter} onChange={(event) => setEventFilter(event.target.value)}><option value="">{t('همهٔ رویدادها', 'All events')}</option>{libraryLabels.filter((label) => label.kind === 'event').map((label) => <option key={label.name} value={label.name}>{label.name}</option>)}</select></label>
          <label><span>{t('موضوع', 'Topic')}</span><select aria-label={t('فیلتر موضوع', 'Filter by topic')} value={topicFilter} onChange={(event) => setTopicFilter(event.target.value)}><option value="">{t('همهٔ موضوع‌ها', 'All topics')}</option>{libraryLabels.filter((label) => label.kind === 'topic').map((label) => <option key={label.name} value={label.name}>{label.name}</option>)}</select></label>
        </div>
      </div>

      {lastLabelChange && <div className="label-undo" role="status"><span>آخرین تغییر: {describeLabelChange(lastLabelChange, locale)}</span><button className="button button--quiet button--small" type="button" disabled={labelBusy} onClick={() => void undoLabelChange()}><Undo2 size={14} />{t("واگرد", "Undo")}</button></div>}

      {error && <div className="library-inline-error" role="alert"><span>{error}</span><button className="button button--quiet button--small" type="button" onClick={() => setError(null)}>{t('بستن', 'Close')}</button></div>}
      <div className={`library-browser-layout${inspectedAsset ? ' has-inspector' : ''}`}><div className="library-browser-results">
      {loading ? (
        <div className="library-loading" role="status"><LoaderCircle className="spin" size={22} /><span>{t('در حال جست‌وجوی فهرست کتابخانه…', 'Loading library…')}</span></div>
      ) : assets.length === 0 ? (
        <div className="library-empty"><div className="library-empty-icon"><Search size={22} /></div><strong>{search || mediaKind !== 'all' || favoritesOnly || eventFilter || topicFilter ? t('رسانه‌ای با این فیلتر پیدا نشد', 'No media matches these filters') : t('کتابخانه هنوز خالی است', 'Your library is empty')}</strong><span>{search ? t('نام فایل یا عبارت کوتاه‌تری را امتحان کنید.', 'Try a shorter filename or search phrase.') : t('از صفحهٔ خانه، پوشهٔ کارت یا دوربین را با پیش‌نمایش امن وارد کنید.', 'Import a camera or card folder from Home after reviewing the preview.')}</span></div>
      ) : (
        <>
          <div className="library-grid-viewport" ref={gridRef} onScroll={handleScroll} role="region" aria-label={t('رسانه‌های کتابخانه', 'Library media')} tabIndex={0}>
            <div className="library-grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, paddingTop: visibleRange.top, paddingBottom: visibleRange.bottom }}>
              {visibleAssets.map((asset) => <MediaCard key={asset.assetId} asset={asset} onInspect={() => setInspectedAsset(asset)} thumbnail={thumbnails.get(asset.assetId)} favoriteBusy={pendingFavorites.has(asset.assetId)} selectable={selectionMode} selected={selectedAssetIds.has(asset.assetId)} onToggleSelection={() => toggleSelection(asset.assetId)} onToggleFavorite={() => void toggleFavorite(asset)} onManageLabels={() => { setLabelDialog(asset); }} onRemoveLabel={(label) => void removeLabel(asset, label)} />)}
            </div>
          </div>
          <div className="library-results-footer" aria-live="polite">
            <span>{`نمایش ${assets.length.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} از ${total.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} مورد`}</span>
            {assets.length < total && <button className="button button--outline button--small" type="button" onClick={() => void loadNextPage()} disabled={loadingMore}>{loadingMore ? <LoaderCircle className="spin" size={14} /> : null}{t("موارد بعدی", "Load more")}</button>}
          </div>
        </>
      )}
      </div>
      {inspectedAsset && <MediaInspector key={inspectedAsset.assetId} asset={assets.find((asset) => asset.assetId === inspectedAsset.assetId) ?? inspectedAsset} thumbnail={thumbnails.get(inspectedAsset.assetId)} onClose={() => setInspectedAsset(null)} />}
      </div>
      {labelManagerOpen && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !labelBusy) setLabelManagerOpen(false); }}><section className="import-dialog label-manager-dialog" role="dialog" aria-modal="true" aria-labelledby="label-manager-title">
        <div className="dialog-heading"><div className="dialog-mark"><Tags size={18} /></div><div><p className="section-kicker">{t("دسته‌بندی مجازی کتابخانه", "Virtual library labels")}</p><h2 id="label-manager-title">{t("مدیریت رویداد و موضوع", "Manage events & topics")}</h2></div><button className="icon-button" type="button" aria-label={t("بستن", "Close")} disabled={labelBusy} onClick={() => setLabelManagerOpen(false)}><X size={17} /></button></div>
        <p className="dialog-copy">{t("نام‌ها و عضویت رسانه‌ها در کتابخانه تغییر می‌کنند؛ فایل اصلی جابه‌جا یا ویرایش نمی‌شود. هر تغییر را می‌توان از نوار واگرد برگرداند.", "Changes affect catalog names and membership. Original files stay in place. Use Undo to reverse a change.")}</p>
        {error && <div className="library-inline-error" role="alert">{error}<button className="icon-button" type="button" aria-label={t("بستن پیام خطا", "Dismiss error")} onClick={() => setError(null)}><X size={14} /></button></div>}
        <CategoryCreator disabled={labelBusy} onCreate={async (name, kind) => { await window.cutora.createLibraryLabel(name, kind); await refreshLabelManagement(); }} />
        <div className="label-manager-tabs" role="tablist" aria-label={t("نوع دسته‌بندی", "Label type")}>
          {([['topic', 'موضوع‌ها'], ['event', 'رویدادها']] as const).map(([kind, title]) => <button key={kind} className={`filter-chip${managerKind === kind ? ' filter-chip--active' : ''}`} type="button" role="tab" aria-selected={managerKind === kind} onClick={() => { setManagerKind(kind); setRenamingLabel(null); setMergeSource(null); setSplitLabel(null); }}>{title} <span>{libraryLabels.filter((label) => label.kind === kind).length.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</span></button>)}
        </div>
        <div className="label-manager-list" role="list" aria-label={managerKind === 'event' ? 'فهرست رویدادها' : 'فهرست موضوع‌ها'}>
          {libraryLabels.filter((label) => label.kind === managerKind).map((label) => {
            const mergeTargets = libraryLabels.filter((candidate) => candidate.kind === label.kind && candidate.name !== label.name);
            const isRenaming = renamingLabel?.kind === label.kind && renamingLabel.name === label.name;
            return <div className="label-manager-row" role="listitem" key={`${label.kind}:${label.name}`}>
              {isRenaming ? <form className="label-manager-rename" onSubmit={(event) => void submitRenameLabel(event)}>
                <label><span className="label-kind">{label.kind === 'event' ? 'رویداد' : 'موضوع'}</span><input autoFocus maxLength={64} value={renameValue} onChange={(event) => setRenameValue(event.target.value)} aria-label={`نام تازه برای ${label.name}`} /></label>
                <button className="icon-button label-manager-icon label-manager-icon--save" type="submit" aria-label={t("ذخیرهٔ نام تازه", "Save new name")} disabled={labelBusy || !renameValue.trim()}><Check size={15} /></button>
                <button className="icon-button label-manager-icon" type="button" aria-label={t("لغو تغییر نام", "Cancel rename")} disabled={labelBusy} onClick={() => { setRenamingLabel(null); setRenameValue(''); }}><X size={15} /></button>
              </form> : <>
                <div className="label-manager-name"><strong dir="auto" title={label.name}>{label.name}</strong><span>{(label.assetCount ?? 0).toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}{t("رسانه", "Media")}</span></div>
                <div className="label-manager-actions">
                  <button className="icon-button label-manager-icon" type="button" aria-label={`تغییر نام ${label.name}`} title={t("تغییر نام", "Rename")} disabled={labelBusy} onClick={() => { setRenamingLabel(label); setRenameValue(label.name); setMergeSource(null); setSplitLabel(null); }}><Pencil size={14} /></button>
                  <button className="icon-button label-manager-icon" type="button" aria-label={`ادغام ${label.name}`} title={t("ادغام با دسته‌بندی دیگر", "Merge into another label")} disabled={labelBusy || mergeTargets.length === 0} onClick={() => { setMergeSource(label); setMergeTargetName(mergeTargets[0]?.name ?? ''); setRenamingLabel(null); setSplitLabel(null); }}><GitMerge size={14} /></button>
                  <button className="icon-button label-manager-icon" type="button" aria-label={`جداسازی رسانه‌ها از ${label.name}`} title={t("جداسازی رسانه‌های منتخب", "Split selected media")} disabled={labelBusy || (label.assetCount ?? 0) === 0} onClick={() => { setMergeSource(null); setRenamingLabel(null); openSplitLabel(label); }}><Scissors size={14} /></button>
                </div>
              </>}
            </div>;
          })}
          {libraryLabels.filter((label) => label.kind === managerKind).length === 0 && <div className="label-empty">هنوز {managerKind === 'event' ? 'رویدادی' : 'موضوعی'} ثبت نشده است. از روی یک رسانه، نام تازه بسازید.</div>}
        </div>
        {mergeSource && <form className="label-manager-operation" onSubmit={(event) => void submitMergeLabels(event)}>
          <div><strong>ادغام «{mergeSource.name}»</strong><span>{t("رسانه‌های این دسته‌بندی به مقصد افزوده می‌شوند؛ نام مبدأ حذف می‌شود و واگرد هر دو را بازمی‌گرداند.", "Media will join the destination label. The source label is removed; Undo restores both.")}</span></div>
          <label><span>{t("ادغام در", "Merge into")}</span><select aria-label={t("دسته‌بندی مقصد", "Destination label")} value={mergeTargetName} onChange={(event) => setMergeTargetName(event.target.value)}>{libraryLabels.filter((label) => label.kind === mergeSource.kind && label.name !== mergeSource.name).map((label) => <option key={label.name} value={label.name}>{label.name}</option>)}</select></label>
          <div className="label-manager-operation-actions"><button className="button button--quiet button--small" type="button" disabled={labelBusy} onClick={() => setMergeSource(null)}>{t("لغو", "Cancel")}</button><button className="button button--primary button--small" type="submit" disabled={labelBusy || !mergeTargetName}><GitMerge size={14} />{t("ادغام دسته‌بندی", "Merge labels")}</button></div>
        </form>}
        {splitLabel && <section className="label-split-editor" aria-labelledby="label-split-title">
          <div className="label-split-heading"><div><strong id="label-split-title">جداسازی از «{splitLabel.name}»</strong><span>{splitSelected.size.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} انتخاب‌شده از {splitTotal.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}{t("رسانه", "Media")}</span></div><button className="icon-button label-manager-icon" type="button" aria-label={t("بستن جداسازی", "Close split")} disabled={labelBusy} onClick={() => setSplitLabel(null)}><X size={15} /></button></div>
          <form className="label-split-form" onSubmit={(event) => void submitSplitLabel(event)}>
            <label><span>{t("نام دسته‌بندی تازه", "New label name")}</span><input maxLength={64} value={splitName} onChange={(event) => setSplitName(event.target.value)} placeholder={t("نام دسته‌بندی جداشده", "Name for the split label")} /></label>
            <div className="label-split-members" aria-label={t("رسانه‌های دارای این دسته‌بندی", "Media with this label")}>
              {splitMembers.map((asset) => <label className="label-split-member" key={asset.assetId}><input type="checkbox" checked={splitSelected.has(asset.assetId)} onChange={() => toggleSplitAsset(asset.assetId)} disabled={labelBusy} /><span dir="auto" title={asset.relativePath ?? asset.fileName}><strong>{asset.fileName}</strong><small>{asset.relativePath ?? 'مسیر نسبی در دسترس نیست'}</small></span><Check size={14} aria-hidden="true" /></label>)}
              {splitMembers.length === 0 && !splitLoading && <div className="label-empty">{t("رسانه‌ای برای جداسازی پیدا نشد.", "No media available to split.")}</div>}
            </div>
            {splitMembers.length < splitTotal && <button className="button button--outline button--small label-split-more" type="button" disabled={splitLoading} onClick={() => void loadSplitMembers(splitLabel, splitMembers.length)}>{splitLoading ? <LoaderCircle className="spin" size={13} /> : null}{t("بارگذاری رسانه‌های بعدی", "Load more media")}</button>}
            <div className="label-manager-operation-actions"><button className="button button--quiet button--small" type="button" disabled={labelBusy} onClick={() => setSplitLabel(null)}>{t("لغو", "Cancel")}</button><button className="button button--primary button--small" type="submit" disabled={labelBusy || splitLoading || !splitName.trim() || splitSelected.size === 0}><Scissors size={14} /> جداسازی {splitSelected.size.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}{t("رسانه", "Media")}</button></div>
          </form>
        </section>}
      </section></div>}
      {labelDialog && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !labelBusy) setLabelDialog(null); }}><section className="import-dialog label-dialog" role="dialog" aria-modal="true" aria-labelledby="label-dialog-title">
        <div className="dialog-heading"><div className="dialog-mark"><Tag size={18} /></div><div><p className="section-kicker">{t("دسته‌بندی مجازی", "Virtual labels")}</p><h2 id="label-dialog-title" dir="auto">{labelDialog.fileName}</h2></div><button className="icon-button" type="button" aria-label={t("بستن", "Close")} disabled={labelBusy} onClick={() => setLabelDialog(null)}><X size={17} /></button></div>
        <p className="dialog-copy">{t("رویداد یا موضوع فقط در catalog ذخیره می‌شود و نام، محتوا و محل اصل فایل را تغییر نمی‌دهد.", "Events and topics are saved in the catalog. File names, content and original locations stay unchanged.")}</p>
        <CategoryPicker categories={libraryLabels} selected={labelDialog.labels} busy={labelBusy} onToggle={toggleCategory} onRename={renameCategory} onCreate={async (name, kind) => { const label = await window.cutora.createLibraryLabel(name, kind); await refreshLabelManagement(); await toggleCategory(label, true); }} />
      </section></div>}
      {projectPickerOpen && <div className="dialog-backdrop" role="presentation"><section className="import-dialog" role="dialog" aria-modal="true" aria-labelledby="project-picker-title">
        <div className="dialog-heading"><div className="dialog-mark"><Layers3 size={18} /></div><div><p className="section-kicker">{t("بدون کپی فایل", "No file copying")}</p><h2 id="project-picker-title">افزودن {selectedAssetIds.size.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} رسانه به پروژه</h2></div><button className="icon-button" type="button" aria-label={t("بستن", "Close")} onClick={() => setProjectPickerOpen(false)}><X size={17} /></button></div>
        {projects.length === 0 ? <p className="dialog-copy">{t("هنوز پروژه‌ای وجود ندارد. از بخش «پروژه‌ها» یک پروژه با نام پیج بسازید.", "Create a project with your page name in Projects first.")}</p> : <label className="project-picker-label">{t("پروژه و پیج", "Project and page")}<select value={chosenProjectId} onChange={(event) => setChosenProjectId(event.target.value)}>{projects.map((project) => <option key={project.projectId} value={project.projectId}>{project.name} · {project.pageName}</option>)}</select></label>}
        <div className="dialog-actions"><button className="button button--quiet" type="button" onClick={() => setProjectPickerOpen(false)}>{t("بازگشت", "Back")}</button><button className="button button--primary" type="button" onClick={() => void addSelectionToProject()} disabled={!chosenProjectId || transferBusy}>{t("افزودن به پروژه", "Add to project")}</button></div>
      </section></div>}
      {transferPreview && <div className="dialog-backdrop" role="presentation"><section className="import-dialog transfer-dialog" role="dialog" aria-modal="true" aria-labelledby="transfer-title">
        <div className="dialog-heading"><div className="dialog-mark">{transferPreview.role === 'working' ? <ArrowDownToLine size={18} /> : <Archive size={18} />}</div><div><p className="section-kicker">{t("پیش‌نمایش انتقال · فایل مبدأ حفظ می‌شود", "Transfer preview · Source files are retained")}</p><h2 id="transfer-title">{transferPreview.role === 'working' ? 'آماده‌سازی برای تدوین' : 'کپی برای آرشیو'} در «{transferPreview.destinationName}»</h2></div><button className="icon-button" type="button" aria-label={t("بستن", "Close")} onClick={() => setTransferPreview(null)}><X size={17} /></button></div>
        <p className="dialog-copy">{t("Cutora نسخه‌های انتخاب‌شده را با SHA-256 کامل به بستهٔ مدیریت‌شده کپی می‌کند. نسخهٔ اصلی و فایل‌های مبدأ حذف یا جابه‌جا نمی‌شوند؛ فایل مقصد متفاوت هم بازنویسی نخواهد شد.", "Cutora copies selected media into a managed package and checks full SHA-256 hashes. Originals stay in place and different destination files are never overwritten.")}</p>
        <dl className="import-summary"><div><dt>{t("رسانه‌های انتخاب‌شده", "Selected media")}</dt><dd>{transferPreview.assetCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</dd></div><div><dt>{t("کپی تازه", "New copies")}</dt><dd>{transferPreview.copyCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} · {formatAssetBytes(transferPreview.copyBytes, locale)}</dd></div><div><dt>{t("استفادهٔ مجدد از مقصد سالم", "Reuse verified destination")}</dt><dd>{transferPreview.reuseCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</dd></div><div><dt>{t("فضای آزاد مقصد", "Destination free space")}</dt><dd>{transferPreview.freeBytes === null ? 'قابل سنجش نبود' : formatAssetBytes(transferPreview.freeBytes, locale)}</dd></div></dl>
        <div className="dialog-footnote"><ShieldCheck size={15} />{t("این کار آرشیو/نسخهٔ کاری می‌سازد؛ cleanup یا آزادسازی فایل در این مرحله انجام نمی‌شود.", "This creates an archive or working copy. No files are removed to free space.")}</div>
        <div className="dialog-actions"><button className="button button--quiet" type="button" onClick={() => setTransferPreview(null)}>{t("بازگشت", "Back")}</button><button className="button button--primary" type="button" onClick={() => void confirmTransfer()} disabled={transferBusy}><Check size={15} />{t("شروع کپی تأییدشده", "Start verified copy")}</button></div>
      </section></div>}
      {archivePreview && <div className="dialog-backdrop" role="presentation"><section className="import-dialog archive-index-dialog" role="dialog" aria-modal="true" aria-labelledby="archive-index-title">
        <div className="dialog-heading"><div className="dialog-mark"><FolderPlus size={18} /></div><div><p className="section-kicker">{t("فقط index · بدون کپی یا جابه‌جایی", "Index only · No copying or moving")}</p><h2 id="archive-index-title" dir="auto">{archivePreview.sourceName}</h2></div><button className="icon-button" type="button" aria-label={t("بستن", "Close")} onClick={() => setArchivePreview(null)}><X size={17} /></button></div>
        <p className="dialog-copy">{t("Cutora نام و مسیر نسبی فایل‌ها و SHA-256 کامل را ثبت می‌کند. فایل‌های آرشیو دست‌نخورده می‌مانند و تازگی نسخهٔ خارجی تا بررسی دوباره «نامشخص» است.", "Cutora records file names, relative paths and full SHA-256 hashes. Archive files stay untouched. External copy freshness remains unknown until checked again.")}</p>
        <div className="archive-index-summary"><div><span>{t("فایل‌ها", "Files")}</span><strong>{archivePreview.fileCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</strong></div><div><span>{t("رسانه", "Media")}</span><strong>{archivePreview.mediaCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</strong></div><div><span>{t("همراه و ناشناخته", "Companion & unknown")}</span><strong>{(archivePreview.companionCount + archivePreview.unknownCount).toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</strong></div><div><span>{t("حجم بررسی‌شده", "Scanned size")}</span><strong>{formatAssetBytes(archivePreview.totalBytes, locale)}</strong></div></div>
        {(archivePreview.duplicateContentCount > 0 || archivePreview.skippedEntries > 0) && <p className="archive-index-note">محتوای تکراری: {archivePreview.duplicateContentCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')} · موردهای ردشده/سیستمی: {archivePreview.skippedEntries.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</p>}
        <div className="dialog-actions"><button className="button button--quiet" type="button" onClick={() => setArchivePreview(null)}>{t("فعلاً نه", "Not now")}</button><button className="button button--primary" type="button" onClick={() => void confirmExternalArchiveIndex(archivePreview)}><FolderPlus size={15} />{t("ثبت فهرست آرشیو", "Index archive")}</button></div>
      </section></div>}
    </section>
  );
}

function MediaCard({ asset, onInspect, thumbnail, favoriteBusy, selectable, selected, onToggleSelection, onToggleFavorite, onManageLabels, onRemoveLabel }: { asset: LibraryAsset; onInspect: () => void; thumbnail?: LibraryThumbnail; favoriteBusy: boolean; selectable: boolean; selected: boolean; onToggleSelection: () => void; onToggleFavorite: () => void; onManageLabels: () => void; onRemoveLabel: (label: LibraryLabel) => void }) {
  const { text: t, locale, number } = useLanguage();
  const Icon = asset.mediaKind === 'video' ? FileVideo : asset.mediaKind === 'image' ? FileImage : asset.mediaKind === 'audio' ? Music2 : FileQuestion;
  const sourceName = asset.externalSourceName ? t(`آرشیو ${asset.externalSourceName}`, `Archive ${asset.externalSourceName}`) : t('کتابخانه', 'Library');
  const availability = asset.availability === 'offline' ? `${sourceName} · ${t('متصل نیست', 'Offline')}` : asset.availability === 'online' ? `${sourceName}${asset.externalSourceId ? ` · ${t('hash جاری بررسی نشده', 'Current hash not checked')}` : ''}` : t('موقعیت نامشخص', 'Unknown location');
  const date = asset.modifiedMs === null ? null : new Date(asset.modifiedMs);
  return (
    <article className={`media-card${selected ? ' media-card--selected' : ''}`}>
      <div className={`media-card-preview media-card-preview--${asset.mediaKind}`}>
        <span className="media-kind-label">{asset.mediaKind === 'video' ? t('ویدئو', 'Video') : asset.mediaKind === 'image' ? t('تصویر', 'Image') : asset.mediaKind === 'audio' ? t('صدا', 'Audio') : t('نوع نامشخص', 'Unknown type')}</span>
        {thumbnail?.dataUrl ? <img className="media-card-thumbnail" src={thumbnail.dataUrl} alt={t(`پیش‌نمایش ${asset.fileName}`, `Preview of ${asset.fileName}`)} /> : <Icon size={35} strokeWidth={1.35} aria-hidden="true" />}
        {!thumbnail?.dataUrl && <span className="media-preview-note" title={thumbnail?.message}>{thumbnail?.state === 'unavailable' ? t('FFmpeg برای preview تنظیم نشده', 'FFmpeg is not configured') : thumbnail?.state === 'offline' ? t('نسخهٔ اصلی آفلاین است', 'Original is offline') : thumbnail?.state === 'no-preview' ? t('برای این رسانه تصویر ساخته نشد', 'No image preview available') : thumbnail?.state === 'error' ? t('ساخت preview ناموفق بود', 'Preview failed') : thumbnail?.state === 'created' || thumbnail?.state === 'cached' ? t('preview موجود نیست', 'Preview unavailable') : t('در حال آماده‌سازی preview…', 'Preparing preview…')}</span>}
        {selectable && <button className={`media-select-toggle${selected ? ' media-select-toggle--active' : ''}`} type="button" aria-label={selected ? t(`برداشتن انتخاب ${asset.fileName}`, `Deselect ${asset.fileName}`) : t(`انتخاب ${asset.fileName} برای انتقال`, `Select ${asset.fileName} for transfer`)} aria-pressed={selected} onClick={onToggleSelection}>{selected ? <Check size={15} /> : <span />}</button>}
        <button className={`favorite-toggle${asset.favorite ? ' favorite-toggle--active' : ''}`} type="button" aria-label={asset.favorite ? t(`حذف ${asset.fileName} از منتخب‌ها`, `Remove ${asset.fileName} from favorites`) : t(`افزودن ${asset.fileName} به منتخب‌ها`, `Add ${asset.fileName} to favorites`)} aria-pressed={asset.favorite} disabled={favoriteBusy} onClick={onToggleFavorite}><Heart size={17} fill={asset.favorite ? 'currentColor' : 'none'} /></button>
      </div>
      <div className="media-card-details">
        <button className="media-inspect-link" type="button" dir="auto" title={asset.fileName} onClick={onInspect}>{asset.fileName}</button>
        <div className="media-card-meta"><span>{formatAssetBytes(asset.sizeBytes, locale)}</span><span className="media-meta-dot">·</span><span>{availability}</span></div>
        {date && Number.isFinite(date.getTime()) ? <span className="media-card-date" title={t('تاریخ از زمان فایل source گرفته شده و تاریخ ضبط قطعی نیست', 'Date comes from the file timestamp and may not be the recording date')}>{t('تاریخ فایل', 'File date')} · {date.toLocaleDateString(locale === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US-u-ca-gregory')}</span> : <span className="media-card-date">{t('تاریخ ثبت نشده', 'No date recorded')}</span>}
        {asset.mediaHealth === 'invalid' ? <span className="media-health media-health--warning">{t('خوانایی رسانه نیاز به بررسی دارد', 'Media decoding needs review')}</span> : asset.mediaHealth === 'valid' ? <span className="media-health">{t('خوانایی رسانه بررسی شده', 'Media decoding checked')}</span> : <span className="media-health">{t('سلامت decode هنوز بررسی نشده', 'Decoding not checked yet')}</span>}
        {asset.labels.length > 0 && <div className="media-labels">{asset.labels.slice(0, 2).map((label) => <span className={`media-label media-label--${label.kind}`} key={`${label.kind}:${label.name}`}><span dir="auto">{label.name}</span><button type="button" aria-label={t(`برداشتن ${label.name}`, `Remove ${label.name}`)} onClick={() => onRemoveLabel(label)}><X size={10} /></button></span>)}{asset.labels.length > 2 && <span className="media-label-more">+{number(asset.labels.length - 2)}</span>}</div>}
        <button className="media-label-action" type="button" onClick={onManageLabels}><Tag size={12} /> {t('رویداد و موضوع', 'Event & topic')}</button>
      </div>
    </article>
  );
}

function formatAssetBytes(value: number, locale: 'fa' | 'en' = 'fa'): string {
  const numberLocale = locale === 'fa' ? 'fa-IR' : 'en-US';
  if (value < 1024) return `${value.toLocaleString(numberLocale)} ${locale === 'fa' ? 'بایت' : 'B'}`;
  const units = locale === 'fa' ? ['کیلوبایت', 'مگابایت', 'گیگابایت', 'ترابایت'] : ['KB', 'MB', 'GB', 'TB'];
  let amount = value / 1024;
  let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) { amount /= 1024; unit += 1; }
  return `${amount.toLocaleString(numberLocale, { maximumFractionDigits: 1 })} ${units[unit]}`;
}

function describeLabelChange(change: LibraryLabelChange, locale: 'fa' | 'en' = 'fa'): string {
  const count = change.affectedAssetCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US');
  if (change.action === 'added') return `«${change.name}» به یک رسانه افزوده شد.`;
  if (change.action === 'removed') return `«${change.name}» از یک رسانه برداشته شد.`;
  if (change.action === 'renamed') return `«${change.previousName}» به «${change.name}» تغییر نام یافت · ${count} رسانه.`;
  if (change.action === 'merged') return `«${change.previousName}» در «${change.name}» ادغام شد · ${count} رسانه.`;
  return `${count} رسانه از «${change.previousName}» به «${change.name}» منتقل شد.`;
}
