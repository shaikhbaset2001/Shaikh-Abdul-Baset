import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, FileText, Pencil, Trash2, Upload } from 'lucide-react';
import { pickLabel } from '../i18n/translations';
import type { LangMode, LifeOSBundle, MediaItem } from '../types/lifeos';

interface MediaVaultViewProps {
  lang: LangMode;
  bundle: LifeOSBundle;
  saving: boolean;
  onUploadMedia: (payload: {
    fileName: string;
    mimeType: string;
    base64Data: string;
    workspaceId: string;
    tags: string;
    isPublic: boolean;
  }) => Promise<boolean>;
  onUpdateMedia: (payload: {
    id: string;
    file_name: string;
    workspace_id: string;
    tags: string;
    is_public: boolean;
  }) => Promise<boolean>;
  onDeleteMedia: (item: MediaItem) => Promise<boolean>;
  onBulkDeleteMedia: (items: MediaItem[]) => void;
}

export const MediaVaultView: React.FC<MediaVaultViewProps> = ({
  lang,
  bundle,
  saving,
  onUploadMedia,
  onUpdateMedia,
  onDeleteMedia,
  onBulkDeleteMedia,
}) => {
  const [workspaceId, setWorkspaceId] = useState(bundle.workspaces[0]?.id || 'general');
  const [tags, setTags] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [search, setSearch] = useState('');
  const [filterWs, setFilterWs] = useState('all');
  const [filterVisibility, setFilterVisibility] = useState<'all' | 'public' | 'private'>('all');
  const [uploadError, setUploadError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Edit media state
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editWorkspaceId, setEditWorkspaceId] = useState('general');
  const [editTags, setEditTags] = useState('');
  const [editPublic, setEditPublic] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 6.5 * 1024 * 1024) {
      setUploadError(
        lang === 'bn'
          ? 'অ্যাপস স্ক্রিপ্ট ব্রিজের মাধ্যমে সরাসরি আপলোডের সর্বোচ্চ সীমা ৬.৫ MB।'
          : 'Direct Apps Script upload supports files up to 6.5 MB.',
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const result = String(reader.result || '');
      const base64Data = result.includes(',') ? result.split(',')[1] : result;
      const ok = await onUploadMedia({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data,
        workspaceId,
        tags: tags.trim(),
        isPublic,
      });
      if (ok) {
        setTags('');
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const filteredMedia = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.media.filter((m) => {
      if (filterWs !== 'all' && m.workspace_id !== filterWs) return false;
      const pub = String(m.is_public) === 'true';
      if (filterVisibility === 'public' && !pub) return false;
      if (filterVisibility === 'private' && pub) return false;
      if (!q) return true;
      return (
        String(m.file_name).toLowerCase().includes(q) ||
        String(m.tags).toLowerCase().includes(q)
      );
    });
  }, [bundle.media, search, filterWs, filterVisibility]);

  const startEdit = (item: MediaItem) => {
    setEditingItem(item);
    setEditName(item.file_name || '');
    setEditWorkspaceId(item.workspace_id || 'general');
    setEditTags(item.tags || '');
    setEditPublic(String(item.is_public) === 'true');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editName.trim()) return;
    const ok = await onUpdateMedia({
      id: editingItem.id,
      file_name: editName.trim(),
      workspace_id: editWorkspaceId,
      tags: editTags.trim(),
      is_public: editPublic,
    });
    if (ok) {
      setEditingItem(null);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const copyUrl = async (item: MediaItem) => {
    try {
      await navigator.clipboard.writeText(item.drive_url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const formatBytes = (b: number | string) => {
    const bytes = Number(b) || 0;
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const getWsLabel = (id: string) => {
    if (!id || id === 'general') return lang === 'bn' ? 'সাধারণ' : 'General';
    const ws = bundle.workspaces.find((w) => w.id === id);
    return ws ? pickLabel(lang, ws.name_bn, ws.name_en) : id;
  };

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {lang === 'bn'
            ? 'গুগল ড্রাইভ ডিরেক্ট ফাইল আপলোডার'
            : 'Google Drive Direct Uploader'}
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {lang === 'bn'
            ? 'আপলোড করা ফাইল আপনার সিলেক্ট করা ওয়ার্কস্পেস অনুযায়ী স্বয়ংক্রিয়ভাবে নির্দিষ্ট ড্রাইভ ফোল্ডারে সেভ হবে।'
            : 'Uploaded files are automatically routed into the selected workspace folder in your Google Drive.'}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
          <select
            value={workspaceId}
            onChange={(e) => setWorkspaceId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="general">{lang === 'bn' ? 'সাধারণ (General)' : 'General'}</option>
            {bundle.workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {pickLabel(lang, w.name_bn, w.name_en)}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder={lang === 'bn' ? 'ট্যাগ (যেমন: রসিদ, এনআইডি)' : 'Tags (e.g. receipt, contract)'}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />

          <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>{lang === 'bn' ? 'পাবলিক শেয়ারিং ফোল্ডারে রাখুন' : 'Store in Public_Media'}</span>
          </label>

          <label className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 cursor-pointer">
            <Upload className="h-4 w-4" />
            <span>
              {saving
                ? lang === 'bn'
                  ? 'আপলোড হচ্ছে...'
                  : 'Uploading...'
                : lang === 'bn'
                  ? 'ফাইল নির্বাচন ও আপলোড'
                  : 'Choose & Upload File'}
            </span>
            <input
              type="file"
              disabled={saving}
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        {uploadError && (
          <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">{uploadError}</p>
        )}
      </div>

      {/* Inline Media Edit Form */}
      {editingItem && (
        <form
          onSubmit={handleSaveEdit}
          className="rounded-xl border border-teal-300 bg-teal-50/40 p-5 dark:border-teal-800 dark:bg-teal-950/20"
        >
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'ফাইল রিনেম, ফোল্ডার পরিবর্তন ও শেয়ারিং এডিট'
              : 'Edit Media File, Folder & Sharing'}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="File name"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={editWorkspaceId}
              onChange={(e) => setEditWorkspaceId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="general">{lang === 'bn' ? 'সাধারণ (General)' : 'General'}</option>
              {bundle.workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {pickLabel(lang, w.name_bn, w.name_en)}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={editTags}
              onChange={(e) => setEditTags(e.target.value)}
              placeholder="Tags"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={editPublic}
                onChange={(e) => setEditPublic(e.target.checked)}
              />
              <span>{lang === 'bn' ? 'পাবলিক শেয়ার (Anyone w/ link)' : 'Public Anyone w/ Link'}</span>
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 cursor-pointer"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              {lang === 'bn' ? 'ড্রাইভে আপডেট করুন' : 'Update in Drive'}
            </button>
          </div>
        </form>
      )}

      {/* Media Grid */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'bn' ? 'ফাইল বা ট্যাগ খুঁজুন...' : 'Search files or tags...'}
              className="w-52 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={filterWs}
              onChange={(e) => setFilterWs(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">{lang === 'bn' ? 'সব ফোল্ডার' : 'All Workspaces'}</option>
              <option value="general">{lang === 'bn' ? 'সাধারণ' : 'General'}</option>
              {bundle.workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {pickLabel(lang, w.name_bn, w.name_en)}
                </option>
              ))}
            </select>
            <select
              value={filterVisibility}
              onChange={(e) => setFilterVisibility(e.target.value as 'all' | 'public' | 'private')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">{lang === 'bn' ? 'সব শেয়ারিং' : 'All Sharing'}</option>
              <option value="public">{lang === 'bn' ? 'পাবলিক ফাইল' : 'Public Only'}</option>
              <option value="private">{lang === 'bn' ? 'প্রাইভেট ফাইল' : 'Private Only'}</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {filteredMedia.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(
                    selectedIds.length === filteredMedia.length
                      ? []
                      : filteredMedia.map((m) => m.id),
                  )
                }
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium dark:border-slate-700 cursor-pointer"
              >
                {selectedIds.length === filteredMedia.length
                  ? lang === 'bn'
                    ? 'সব আনসিলেক্ট'
                    : 'Deselect All'
                  : lang === 'bn'
                    ? 'সব নির্বাচন'
                    : 'Select All'}
              </button>
            )}
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const targets = bundle.media.filter((m) => selectedIds.includes(m.id));
                  onBulkDeleteMedia(targets);
                  setSelectedIds([]);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {lang === 'bn'
                    ? `ডিলিট (${selectedIds.length})`
                    : `Delete (${selectedIds.length})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {filteredMedia.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'ড্রাইভ মিডিয়া ভল্টে এখনো কোনো ফাইল নেই।'
                : 'No files uploaded to Drive Media Vault yet.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMedia.map((item) => {
              const pub = String(item.is_public) === 'true';
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 shrink-0"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleSelect(item.id)}
                    />
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.file_name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{formatBytes(item.size_bytes)}</span> ·{' '}
                        {getWsLabel(item.workspace_id)} · {pub ? 'Public' : 'Private'}
                        {item.tags ? ` · ${item.tags}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <a
                        href={item.drive_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
                      >
                        <span>{lang === 'bn' ? 'ড্রাইভে খুলুন' : 'Open'}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => copyUrl(item)}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedId === item.id ? 'Copied' : 'Copy Link'}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        aria-label="Edit media file"
                        className="rounded p-1 text-slate-400 hover:text-teal-700 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMedia(item)}
                        aria-label="Delete media file"
                        className="rounded p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
