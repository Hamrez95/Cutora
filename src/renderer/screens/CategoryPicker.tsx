import { useState, type FormEvent } from 'react';
import { Pencil, Plus, X, Check } from 'lucide-react';
import type { LibraryLabel, LibraryLabelKind } from '../../shared/contracts';
import { useLanguage } from '../i18n';

export function CategoryCreator({ onCreate, disabled = false }: { onCreate: (name: string, kind: LibraryLabelKind) => Promise<void>; disabled?: boolean }) {
  const { text: t } = useLanguage();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<LibraryLabelKind>('topic');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true); setError('');
    try { await onCreate(name, kind); setName(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('ذخیره نشد.', 'Could not save.')); }
    finally { setBusy(false); }
  };
  return <form className="category-create" onSubmit={submit}>
    <label>{t('نام دسته‌بندی جدید', 'New category name')}<input maxLength={64} value={name} onChange={e => setName(e.target.value)} placeholder={t('مثلاً بازسازی خانه', 'e.g. Home renovation')} disabled={busy || disabled} required /></label>
    <label>{t('نوع', 'Type')}<select value={kind} onChange={e => setKind(e.target.value as LibraryLabelKind)} disabled={busy || disabled}><option value="topic">{t('موضوع', 'Topic')}</option><option value="event">{t('رویداد', 'Event')}</option></select></label>
    <button className="button button--primary button--small" type="submit" disabled={busy || disabled || !name.trim()}><Plus size={15} />{busy ? t('در حال ذخیره…', 'Saving…') : t('ساخت دسته‌بندی', 'Create category')}</button>
    {error && <p className="category-error" role="alert">{error}</p>}
  </form>;
}

export function CategoryPicker({ categories, selected, busy, onToggle, onCreate, onRename }: { categories: LibraryLabel[]; selected: LibraryLabel[]; busy: boolean; onToggle: (label: LibraryLabel, selected: boolean) => Promise<void>; onCreate: (name: string, kind: LibraryLabelKind) => Promise<void>; onRename: (label: LibraryLabel, name: string) => Promise<void> }) {
  const { text: t } = useLanguage();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<LibraryLabel | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const action = async (operation: () => Promise<void>) => { setError(''); try { await operation(); } catch (reason) { setError(reason instanceof Error ? reason.message : t('تغییر ذخیره نشد.', 'Could not save the change.')); } };
  const filtered = categories.filter(label => label.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  return <div className="category-picker">
    <label className="category-search">{t('از دسته‌بندی‌های خود انتخاب کنید', 'Choose from your categories')}<input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('جست‌وجوی دسته‌بندی…', 'Search categories…')} /></label>
    {error && <p className="category-error" role="alert">{error}</p>}
    <div className="category-options">
      {filtered.map(label => {
        const checked = selected.some(item => item.kind === label.kind && item.name === label.name);
        const isEditing = editing?.name === label.name && editing.kind === label.kind;
        return <div className={`category-option${checked ? ' is-selected' : ''}`} key={`${label.kind}:${label.name}`}>
          {isEditing ? <form className="category-rename" onSubmit={e => { e.preventDefault(); void action(async () => { await onRename(label, name); setEditing(null); }); }}><input aria-label={t('نام تازهٔ دسته‌بندی', 'New category name')} autoFocus maxLength={64} value={name} onChange={e => setName(e.target.value)} disabled={busy} /><button className="icon-button" type="submit" disabled={busy || !name.trim()} aria-label={t('ذخیرهٔ نام', 'Save name')}><Check size={16} /></button><button className="icon-button" type="button" disabled={busy} onClick={() => setEditing(null)} aria-label={t('لغو ویرایش', 'Cancel editing')}><X size={16} /></button></form> : <><label><input type="checkbox" checked={checked} disabled={busy} onChange={e => void action(() => onToggle(label, e.target.checked))} /><strong dir="auto">{label.name}</strong><small>{label.kind === 'topic' ? t('موضوع', 'Topic') : t('رویداد', 'Event')}</small></label><button className="icon-button" type="button" disabled={busy} aria-label={t(`ویرایش ${label.name}`, `Edit ${label.name}`)} title={t('ویرایش نام برای همهٔ ویدئوها', 'Rename for all videos')} onClick={() => { setEditing(label); setName(label.name); }}><Pencil size={15} /></button></>}
        </div>;
      })}
      {filtered.length === 0 && <p className="label-empty">{t('دسته‌بندی پیدا نشد؛ می‌توانید دسته‌بندی جدید بسازید.', 'No categories found. You can create a new one.')}</p>}
    </div>
    <p className="category-hint">{t('انتخاب‌ها همان لحظه ذخیره می‌شوند. ویرایش نام، در همهٔ ویدئوها اعمال می‌شود.', 'Selections save immediately. Renaming updates the category across all videos.')}</p>
    <button className="button button--outline button--small" type="button" aria-expanded={creating} onClick={() => setCreating(!creating)}><Plus size={15} />{t('افزودن دسته‌بندی جدید', 'Add new category')}</button>
    {creating && <CategoryCreator disabled={busy} onCreate={onCreate} />}
  </div>;
}
