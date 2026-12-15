import React, { useMemo, useState } from 'react';
import {
  FileText,
  GitBranch,
  Globe,
  Link2,
  Pin,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { pickLabel } from '../i18n/translations';
import {
  serializeMentionsJson,
  stripMentionMarkup,
  type BacklinkEntry,
  type MentionCandidate,
} from '../lib/mentions';
import type {
  ActiveNavId,
  KnowledgeNote,
  LangMode,
  PlanNode,
  Workspace,
} from '../types/lifeos';
import { BacklinksPanel, RichNoteEditor } from './RichNoteEditor';
import { TreePlannerPanel } from './TreePlannerPanel';

interface KnowledgeHubViewProps {
  lang: LangMode;
  workspaces: Workspace[];
  planNodes: PlanNode[];
  notes: KnowledgeNote[];
  candidates: MentionCandidate[];
  backlinksMap: Map<string, BacklinkEntry[]>;
  saving: boolean;
  onUpsertRow: (sheetName: string, row: Record<string, unknown>) => Promise<boolean>;
  onDeleteRow: (sheetName: string, id: string) => Promise<boolean>;
  onBulkDeleteRows: (sheetName: string, ids: string[]) => Promise<boolean>;
  onBulkUpdateRows: (
    sheetName: string,
    ids: string[],
    patch: Record<string, unknown>,
  ) => Promise<boolean>;
  onNavigate: (nav: ActiveNavId) => void;
  onPushNodeToTask?: (node: PlanNode) => void;
  onPushDateToCalendar?: (dateIso: string, contextTitle?: string) => void;
}

function isTruthy(val: unknown): boolean {
  return val === true || String(val || '').toLowerCase() === 'true';
}

export const KnowledgeHubView: React.FC<KnowledgeHubViewProps> = ({
  lang,
  workspaces,
  planNodes,
  notes,
  candidates,
  backlinksMap,
  saving,
  onUpsertRow,
  onDeleteRow,
  onBulkDeleteRows,
  onBulkUpdateRows,
  onNavigate,
  onPushNodeToTask,
  onPushDateToCalendar,
}) => {
  const [tab, setTab] = useState<'tree' | 'notes' | 'backlinks'>('tree');
  const [treeWsFilter, setTreeWsFilter] = useState<string>('all');

  // Smart Notes state
  const [noteSearch, setNoteSearch] = useState('');
  const [noteWsFilter, setNoteWsFilter] = useState<string>('all');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);
  const [activeNote, setActiveNote] = useState<KnowledgeNote | null>(null);
  const [deleteNoteConfirmId, setDeleteNoteConfirmId] = useState<string | null>(null);
  const [bulkDeleteNotesConfirm, setBulkDeleteNotesConfirm] = useState(false);

  // Backlinks directory filter
  const [backlinkSearch, setBacklinkSearch] = useState('');

  const activeWorkspaces = useMemo(
    () => workspaces.filter((w) => w.status !== 'deleted' && w.status !== 'archived'),
    [workspaces],
  );

  const wsMap = useMemo(() => {
    const m = new Map<string, Workspace>();
    for (const w of workspaces) m.set(w.id, w);
    return m;
  }, [workspaces]);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        if (noteWsFilter !== 'all' && (n.workspace_id || 'general') !== noteWsFilter) return false;
        if (pinnedOnly && !isTruthy(n.pinned)) return false;
        if (!q) return true;
        return (
          (n.title || '').toLowerCase().includes(q) ||
          (n.content || '').toLowerCase().includes(q) ||
          (n.tags || '').toLowerCase().includes(q) ||
          (n.category || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const pDiff = Number(isTruthy(b.pinned)) - Number(isTruthy(a.pinned));
        if (pDiff !== 0) return pDiff;
        return String(b.updated_at || b.created_at || '').localeCompare(
          String(a.updated_at || a.created_at || ''),
        );
      });
  }, [notes, noteSearch, noteWsFilter, pinnedOnly]);

  const createNewNote = () => {
    const fresh: KnowledgeNote = {
      id: `kn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workspace_id: noteWsFilter !== 'all' ? noteWsFilter : 'general',
      title: '',
      category: 'note',
      tags: '',
      content: '',
      mentions_json: '[]',
      pinned: false,
      is_public: false,
    };
    setActiveNote(fresh);
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote || !activeNote.title.trim()) return;
    const payload: KnowledgeNote = {
      ...activeNote,
      mentions_json: serializeMentionsJson(activeNote.content || ''),
      updated_at: new Date().toISOString(),
    };
    const ok = await onUpsertRow('Knowledge_Notes', payload as unknown as Record<string, unknown>);
    if (ok) {
      setActiveNote(payload);
    }
  };

  const confirmDeleteNote = async () => {
    if (!deleteNoteConfirmId) return;
    const ok = await onDeleteRow('Knowledge_Notes', deleteNoteConfirmId);
    if (ok) {
      if (activeNote?.id === deleteNoteConfirmId) setActiveNote(null);
      setSelectedNoteIds((prev) => prev.filter((id) => id !== deleteNoteConfirmId));
      setDeleteNoteConfirmId(null);
    }
  };

  const confirmBulkDeleteNotes = async () => {
    if (selectedNoteIds.length === 0) return;
    const ok = await onBulkDeleteRows('Knowledge_Notes', selectedNoteIds);
    if (ok) {
      if (activeNote && selectedNoteIds.includes(activeNote.id)) setActiveNote(null);
      setSelectedNoteIds([]);
      setBulkDeleteNotesConfirm(false);
    }
  };

  const candidateLookup = useMemo(() => {
    const m = new Map<string, MentionCandidate>();
    for (const c of candidates) {
      m.set(`${c.type}:${c.id}`, c);
    }
    return m;
  }, [candidates]);

  const backlinkDirectory = useMemo(() => {
    const q = backlinkSearch.trim().toLowerCase();
    const list: Array<{
      key: string;
      type: string;
      label: string;
      navTarget?: ActiveNavId;
      entries: BacklinkEntry[];
    }> = [];
    for (const [key, entries] of backlinksMap.entries()) {
      const cand = candidateLookup.get(key);
      const [type, rawId] = key.split(':');
      const label = cand?.label || rawId || key;
      if (
        q &&
        !label.toLowerCase().includes(q) &&
        !type.toLowerCase().includes(q) &&
        !entries.some((e) => e.sourceTitle.toLowerCase().includes(q))
      ) {
        continue;
      }
      list.push({
        key,
        type,
        label,
        navTarget: cand?.navTarget,
        entries,
      });
    }
    return list.sort((a, b) => b.entries.length - a.entries.length);
  }, [backlinksMap, candidateLookup, backlinkSearch]);

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'ট্রি প্ল্যানার ও স্মার্ট নোটস' : 'Tree Planner & Smart Notes'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'বহু-স্তরের ট্রি প্ল্যান, @ মেনশন দিয়ে হিসাব/কনট্যাক্ট/ডোমেইন সংযুক্তি এবং ব্যাকলিংকস নেটওয়ার্ক'
              : 'Multi-level tree planning, Google Docs-style @ mentions, / slash templates & reverse backlinks'}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              { id: 'tree', icon: GitBranch, bn: 'ট্রি প্ল্যানার', en: 'Tree Planner' },
              { id: 'notes', icon: FileText, bn: 'স্মার্ট নোটস', en: 'Smart Notes' },
              { id: 'backlinks', icon: Link2, bn: 'ব্যাকলিংকস', en: 'Backlinks' },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-700 text-white dark:bg-teal-600'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? t.bn : t.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: MASTER TREE PLANNER */}
      {tab === 'tree' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'ডোমেইন ফিল্টার:' : 'Domain scope:'}
            </span>
            <select
              value={treeWsFilter}
              onChange={(e) => setTreeWsFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">{lang === 'bn' ? 'সকল ডোমেইন ও সাধারণ' : 'All Domains & General'}</option>
              <option value="general">{lang === 'bn' ? 'সাধারণ (General)' : 'General Only'}</option>
              {activeWorkspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {pickLabel(lang, w.name_bn, w.name_en)}
                </option>
              ))}
            </select>
          </div>

          <TreePlannerPanel
            lang={lang}
            workspaceId={treeWsFilter}
            workspaces={workspaces}
            nodes={planNodes}
            candidates={candidates}
            backlinksMap={backlinksMap}
            saving={saving}
            onUpsertRow={onUpsertRow}
            onDeleteRow={onDeleteRow}
            onBulkDeleteRows={onBulkDeleteRows}
            onBulkUpdateRows={onBulkUpdateRows}
            onNavigate={onNavigate}
            onPushNodeToTask={onPushNodeToTask}
            onPushDateToCalendar={onPushDateToCalendar}
          />
        </div>
      )}

      {/* TAB 2: SMART KNOWLEDGE NOTES */}
      {tab === 'notes' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Notes List */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={noteSearch}
                  onChange={(e) => setNoteSearch(e.target.value)}
                  placeholder={lang === 'bn' ? 'নোট খুঁজুন...' : 'Search notes...'}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <button
                type="button"
                onClick={createNewNote}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'নতুন নোট' : 'New Note'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={noteWsFilter}
                onChange={(e) => setNoteWsFilter(e.target.value)}
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="all">{lang === 'bn' ? 'সব ডোমেইন' : 'All Domains'}</option>
                <option value="general">{lang === 'bn' ? 'সাধারণ' : 'General'}</option>
                {activeWorkspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {pickLabel(lang, w.name_bn, w.name_en)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setPinnedOnly((p) => !p)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  pinnedOnly
                    ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <Pin className="h-3 w-3" />
                <span>{lang === 'bn' ? 'পিন করা' : 'Pinned'}</span>
              </button>
            </div>

            {selectedNoteIds.length > 0 && (
              <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs dark:border-rose-900 dark:bg-rose-950/40">
                <span className="font-medium text-rose-800 dark:text-rose-200">
                  {selectedNoteIds.length} {lang === 'bn' ? 'নির্বাচিত' : 'selected'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkDeleteNotesConfirm(true)}
                    className="rounded bg-rose-600 px-2 py-0.5 text-white hover:bg-rose-700 cursor-pointer"
                  >
                    {lang === 'bn' ? 'মুছুন' : 'Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedNoteIds([])}
                    className="text-slate-600 hover:underline dark:text-slate-300 cursor-pointer"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Clear'}
                  </button>
                </div>
              </div>
            )}

            <div className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {filteredNotes.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  {lang === 'bn' ? 'কোনো নোট পাওয়া যায়নি।' : 'No notes found.'}
                </p>
              ) : (
                filteredNotes.map((n) => {
                  const selected = activeNote?.id === n.id;
                  const ws = wsMap.get(n.workspace_id);
                  const preview = stripMentionMarkup(n.content || '').slice(0, 90);
                  return (
                    <div
                      key={n.id}
                      className={`flex items-start gap-2 px-2 py-2.5 transition-colors ${
                        selected
                          ? 'bg-teal-50/80 dark:bg-teal-950/50'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedNoteIds.includes(n.id)}
                        onChange={() =>
                          setSelectedNoteIds((prev) =>
                            prev.includes(n.id) ? prev.filter((x) => x !== n.id) : [...prev, n.id],
                          )
                        }
                        className="mt-1 h-3.5 w-3.5 rounded accent-teal-600 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => setActiveNote({ ...n })}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          {isTruthy(n.pinned) && (
                            <Pin className="h-3 w-3 shrink-0 text-teal-600 dark:text-teal-400" />
                          )}
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {n.title || (lang === 'bn' ? 'শিরোনামহীন নোট' : 'Untitled Note')}
                          </span>
                          {isTruthy(n.is_public) && (
                            <Globe className="h-3 w-3 shrink-0 text-teal-600 dark:text-teal-400" />
                          )}
                        </div>
                        {preview && (
                          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            {preview}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-slate-400">
                          {n.category || 'note'}
                          {ws ? ` · ${pickLabel(lang, ws.name_bn, ws.name_en)}` : ''}
                          {n.tags ? ` · ${n.tags}` : ''}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteNoteConfirmId(n.id)}
                        className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Note Editor */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            {!activeNote ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
                <FileText className="mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'বাম দিক থেকে নোট নির্বাচন করুন অথবা নতুন তৈরি করুন' : 'Select a note or create a new one'}
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'নোটের ভেতরে @ লিখে ফাইন্যান্স হিসাব, তারিখ, প্রজেক্ট, কনট্যাক্ট বা মিডিয়া ফাইল মেনশন করতে পারবেন।'
                    : 'Use @ inside any note to link finance transactions, dates, projects, Google Contacts, goals, or media.'}
                </p>
                <button
                  type="button"
                  onClick={createNewNote}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'প্রথম স্মার্ট নোট লিখুন' : 'Create Smart Note'}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={saveNote} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      required
                      value={activeNote.title}
                      onChange={(e) => setActiveNote({ ...activeNote, title: e.target.value })}
                      placeholder={lang === 'bn' ? 'নোটের শিরোনাম...' : 'Note title...'}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <select
                    value={activeNote.workspace_id || 'general'}
                    onChange={(e) => setActiveNote({ ...activeNote, workspace_id: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="general">{lang === 'bn' ? 'সাধারণ (General)' : 'General'}</option>
                    {activeWorkspaces.map((w) => (
                      <option key={w.id} value={w.id}>
                        {pickLabel(lang, w.name_bn, w.name_en)}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <select
                      value={activeNote.category || 'note'}
                      onChange={(e) => setActiveNote({ ...activeNote, category: e.target.value })}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="note">{lang === 'bn' ? 'নোট' : 'Note'}</option>
                      <option value="meeting">{lang === 'bn' ? 'মিটিং' : 'Meeting'}</option>
                      <option value="finance">{lang === 'bn' ? 'আর্থিক' : 'Finance'}</option>
                      <option value="decision">{lang === 'bn' ? 'সিদ্ধান্ত' : 'Decision'}</option>
                      <option value="research">{lang === 'bn' ? 'রিসার্চ' : 'Research'}</option>
                    </select>
                    <input
                      type="text"
                      value={activeNote.tags || ''}
                      onChange={(e) => setActiveNote({ ...activeNote, tags: e.target.value })}
                      placeholder={lang === 'bn' ? 'ট্যাগ (কমা দিয়ে)' : 'Tags (comma separated)'}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <RichNoteEditor
                  lang={lang}
                  value={activeNote.content || ''}
                  onChange={(val) => setActiveNote({ ...activeNote, content: val })}
                  candidates={candidates}
                  rows={10}
                  onNavigate={onNavigate}
                  onPushDateToCalendar={onPushDateToCalendar}
                  contextTitle={activeNote.title}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isTruthy(activeNote.pinned)}
                        onChange={(e) => setActiveNote({ ...activeNote, pinned: e.target.checked })}
                        className="h-4 w-4 rounded accent-teal-600"
                      />
                      <span>{lang === 'bn' ? 'পিন করে রাখুন' : 'Pin Note'}</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isTruthy(activeNote.is_public)}
                        onChange={(e) =>
                          setActiveNote({ ...activeNote, is_public: e.target.checked })
                        }
                        className="h-4 w-4 rounded accent-teal-600"
                      />
                      <span>
                        {lang === 'bn'
                          ? 'পাবলিক নোটে প্রকাশ করুন'
                          : 'Publish Public Note (private @mentions auto-scrubbed)'}
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>
                      {saving
                        ? lang === 'bn'
                          ? 'সংরক্ষণ হচ্ছে...'
                          : 'Saving...'
                        : lang === 'bn'
                          ? 'নোট সংরক্ষণ করুন'
                          : 'Save Note'}
                    </span>
                  </button>
                </div>

                <BacklinksPanel
                  lang={lang}
                  backlinks={backlinksMap.get(`note:${activeNote.id}`) || []}
                  onNavigate={onNavigate}
                />
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BACKLINKS DIRECTORY */}
      {tab === 'backlinks' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ব্যাকলিংকস ও কানেকশন ডিরেক্টরি' : 'Reverse Backlinks Directory'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'কোন হিসাব, কনট্যাক্ট, প্রজেক্ট, গোল বা তারিখ কোথায় মেনশন করা হয়েছে তার সম্পূর্ণ তালিকা'
                  : 'Every finance entry, contact, domain, goal, media file, or date referenced across your notes & plans'}
              </p>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={backlinkSearch}
                onChange={(e) => setBacklinkSearch(e.target.value)}
                placeholder={lang === 'bn' ? 'ব্যাকলিংক খুঁজুন...' : 'Filter linked entities...'}
                className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          {backlinkDirectory.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              {lang === 'bn'
                ? 'এখনো কোনো @ মেনশন লিংক তৈরি হয়নি। যেকোনো নোটে @ লিখে হিসাব, ডোমেইন বা কনট্যাক্ট যুক্ত করুন।'
                : 'No @ mention backlinks yet. Mention any Finance record, Contact, Domain, or Date inside a note or plan.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {backlinkDirectory.map((item) => (
                <div key={item.key} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] text-teal-700 dark:text-teal-400">
                        @{item.type}
                      </span>{' '}
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.label}
                      </span>
                      <span className="ml-2 font-mono text-xs text-slate-400">
                        · {item.entries.length} {lang === 'bn' ? 'উল্লেখ' : 'refs'}
                      </span>
                    </div>
                    {item.navTarget && (
                      <button
                        type="button"
                        onClick={() => onNavigate(item.navTarget!)}
                        className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
                      >
                        {lang === 'bn' ? 'সোর্সে যান' : 'Open Entity'}
                      </button>
                    )}
                  </div>
                  <div className="mt-2 ml-4 border-l border-slate-200 pl-3 space-y-1.5 dark:border-slate-800">
                    {item.entries.map((entry) => (
                      <div
                        key={`${entry.sourceType}-${entry.sourceId}`}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {entry.sourceTitle}
                          </span>{' '}
                          <span className="text-slate-400">· {entry.sourceType}</span>
                          <p className="truncate text-[11px] text-slate-500">{entry.snippet}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate(entry.navTarget)}
                          className="shrink-0 text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
                        >
                          {lang === 'bn' ? 'খুলুন' : 'View'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Custom Note Delete Confirmation Modal */}
      {(deleteNoteConfirmId || bulkDeleteNotesConfirm) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => {
            setDeleteNoteConfirmId(null);
            setBulkDeleteNotesConfirm(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'নোট মুছে ফেলবেন?' : 'Delete Knowledge Notes?'}
            </h4>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {bulkDeleteNotesConfirm
                ? lang === 'bn'
                  ? `নির্বাচিত ${selectedNoteIds.length} টি নোট স্থায়ীভাবে মুছে যাবে।`
                  : `${selectedNoteIds.length} selected notes will be permanently removed.`
                : lang === 'bn'
                  ? 'এই নোটটি স্থায়ীভাবে মুছে যাবে।'
                  : 'This note will be permanently deleted.'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteNoteConfirmId(null);
                  setBulkDeleteNotesConfirm(false);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={bulkDeleteNotesConfirm ? confirmBulkDeleteNotes : confirmDeleteNote}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                {lang === 'bn' ? 'নিশ্চিত মুছুন' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
