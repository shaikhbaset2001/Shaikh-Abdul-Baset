import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Pencil,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { pickLabel } from '../i18n/translations';
import { WORKSPACE_ICON_OPTIONS, WorkspaceIcon } from '../lib/workspaceIcons';
import type {
  DynamicRecord,
  FieldType,
  LangMode,
  SchemaField,
  SidebarGroup,
  Workspace,
} from '../types/lifeos';

interface DynamicDomainViewProps {
  lang: LangMode;
  workspace: Workspace;
  groups: SidebarGroup[];
  fields: SchemaField[];
  records: DynamicRecord[];
  saving: boolean;
  onUpsertRow: (sheetName: string, row: Record<string, unknown>) => Promise<boolean>;
  onDeleteRow: (sheetName: string, id: string) => Promise<boolean>;
  onBulkDeleteRows: (sheetName: string, ids: string[]) => void;
  onBulkUpdateRows: (
    sheetName: string,
    ids: string[],
    updates: Record<string, unknown>,
  ) => Promise<boolean>;
  onSaveSchemaField: (field: Partial<SchemaField> & { old_field_key?: string }) => Promise<boolean>;
  onDeleteSchemaField: (id: string, deleteColumn?: boolean) => Promise<boolean>;
  onUpdateWorkspace: (ws: Partial<Workspace>) => Promise<boolean>;
  onArchiveWorkspace: (id: string) => Promise<boolean>;
  onPermanentDeleteWorkspace: (ws: Workspace) => void;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const DynamicDomainView: React.FC<DynamicDomainViewProps> = ({
  lang,
  workspace,
  groups,
  fields,
  records,
  saving,
  onUpsertRow,
  onDeleteRow,
  onBulkDeleteRows,
  onBulkUpdateRows,
  onSaveSchemaField,
  onDeleteSchemaField,
  onUpdateWorkspace,
  onArchiveWorkspace,
  onPermanentDeleteWorkspace,
}) => {
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showSchemaEditor, setShowSchemaEditor] = useState(false);
  const [showRecordForm, setShowRecordForm] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});

  // Workspace settings edit state
  const [editingWsName, setEditingWsName] = useState(false);
  const [wsNameBn, setWsNameBn] = useState(workspace.name_bn);
  const [wsNameEn, setWsNameEn] = useState(workspace.name_en);
  const [wsCategory, setWsCategory] = useState(workspace.category);
  const [wsIcon, setWsIcon] = useState(workspace.icon || 'Briefcase');
  const [wsSortOrder, setWsSortOrder] = useState(String(workspace.sort_order ?? '1'));

  // Schema field form state (add or edit)
  const [editingField, setEditingField] = useState<SchemaField | null>(null);
  const [fldKey, setFldKey] = useState('');
  const [fldBn, setFldBn] = useState('');
  const [fldEn, setFldEn] = useState('');
  const [fldType, setFldType] = useState<FieldType>('text');
  const [fldOptions, setFldOptions] = useState('');
  const [fldRequired, setFldRequired] = useState(false);
  const [deletingFieldConfirm, setDeletingFieldConfirm] = useState<string | null>(null);
  const [deleteSheetColChecked, setDeleteSheetColChecked] = useState(false);

  // Reset local view state when switching workspaces
  useEffect(() => {
    setSearch('');
    setFilterCat('all');
    setFilterStatus('all');
    setSelectedIds([]);
    setShowSchemaEditor(false);
    setShowRecordForm(false);
    setEditingRecordId(null);
    setFormValues({});
    setEditingWsName(false);
    setWsNameBn(workspace.name_bn);
    setWsNameEn(workspace.name_en);
    setWsCategory(workspace.category);
    setWsIcon(workspace.icon || 'Briefcase');
    setWsSortOrder(String(workspace.sort_order ?? '1'));
    setEditingField(null);
    setDeletingFieldConfirm(null);
  }, [workspace.id, workspace.name_bn, workspace.name_en, workspace.category, workspace.icon, workspace.sort_order]);

  const sortedFields = useMemo(
    () =>
      [...fields].sort(
        (a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0),
      ),
    [fields],
  );

  const visibleFields = useMemo(
    () => sortedFields.filter((f) => String(f.visible) !== 'false'),
    [sortedFields],
  );

  // Detect optional category & status select options for filter dropdowns
  const { catOptions, statusOptions } = useMemo(() => {
    const parseOpts = (f?: SchemaField): string[] => {
      if (!f || f.field_type !== 'select') return [];
      try {
        const arr = JSON.parse(f.options_json || '[]');
        return Array.isArray(arr) ? arr.map(String) : [];
      } catch {
        return [];
      }
    };
    const catFld = sortedFields.find((f) => f.field_key === 'category');
    const stFld = sortedFields.find((f) => f.field_key === 'status');
    return {
      catOptions: parseOpts(catFld),
      statusOptions: parseOpts(stFld),
    };
  }, [sortedFields]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (filterCat !== 'all' && String(rec.category ?? '') !== filterCat) return false;
      if (filterStatus !== 'all' && String(rec.status ?? '') !== filterStatus) return false;
      if (!q) return true;
      return visibleFields.some((f) =>
        String(rec[f.field_key] ?? '')
          .toLowerCase()
          .includes(q),
      );
    });
  }, [records, search, filterCat, filterStatus, visibleFields]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const openNewRecord = () => {
    setEditingRecordId(null);
    const init: Record<string, string> = {};
    for (const f of visibleFields) {
      init[f.field_key] = '';
    }
    setFormValues(init);
    setShowRecordForm(true);
  };

  const openEditRecord = (rec: DynamicRecord) => {
    setEditingRecordId(rec.id);
    const init: Record<string, string> = {};
    for (const f of visibleFields) {
      const val = rec[f.field_key];
      init[f.field_key] =
        f.field_type === 'date' && val ? String(val).slice(0, 10) : String(val ?? '');
    }
    setFormValues(init);
    setShowRecordForm(true);
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = { ...formValues };
    if (editingRecordId) {
      payload.id = editingRecordId;
    }
    const ok = await onUpsertRow(workspace.sheet_tab, payload);
    if (ok) {
      setShowRecordForm(false);
      setEditingRecordId(null);
      setFormValues({});
    }
  };

  const resetFieldForm = () => {
    setEditingField(null);
    setFldKey('');
    setFldBn('');
    setFldEn('');
    setFldType('text');
    setFldOptions('');
    setFldRequired(false);
  };

  const startEditField = (fld: SchemaField) => {
    setEditingField(fld);
    setFldKey(fld.field_key || '');
    setFldBn(fld.label_bn || '');
    setFldEn(fld.label_en || '');
    setFldType((fld.field_type as FieldType) || 'text');
    try {
      const arr = JSON.parse(fld.options_json || '[]');
      setFldOptions(Array.isArray(arr) ? arr.join(', ') : '');
    } catch {
      setFldOptions('');
    }
    setFldRequired(String(fld.required) === 'true');
  };

  const handleSaveField = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawKey = (fldKey || fldEn)
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!rawKey) return;

    const optsArray =
      fldType === 'select'
        ? fldOptions
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

    const ok = await onSaveSchemaField({
      ...(editingField ? { id: editingField.id, old_field_key: editingField.field_key } : {}),
      workspace_id: workspace.id,
      field_key: rawKey,
      label_bn: fldBn.trim() || fldEn.trim() || rawKey,
      label_en: fldEn.trim() || fldBn.trim() || rawKey,
      field_type: fldType,
      options_json: JSON.stringify(optsArray),
      required: fldRequired,
      sort_order: editingField ? editingField.sort_order : sortedFields.length + 1,
      visible: editingField ? editingField.visible : true,
    });

    if (ok) {
      resetFieldForm();
    }
  };

  const handleMoveField = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= sortedFields.length) return;
    const current = sortedFields[index];
    const neighbor = sortedFields[targetIdx];
    const currentOrder = Number(current.sort_order) || index + 1;
    const neighborOrder = Number(neighbor.sort_order) || targetIdx + 1;
    await onSaveSchemaField({ ...current, sort_order: neighborOrder });
    await onSaveSchemaField({ ...neighbor, sort_order: currentOrder });
  };

  const handleToggleFieldVisibility = async (fld: SchemaField) => {
    const currentlyVisible = String(fld.visible) !== 'false';
    await onSaveSchemaField({
      ...fld,
      visible: !currentlyVisible,
    });
  };

  const handleSaveWorkspaceTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onUpdateWorkspace({
      ...workspace,
      name_bn: wsNameBn.trim() || workspace.name_bn,
      name_en: wsNameEn.trim() || workspace.name_en,
      category: wsCategory || workspace.category,
      icon: wsIcon || workspace.icon,
      sort_order: Number(wsSortOrder) || workspace.sort_order || 1,
    });
    if (ok) setEditingWsName(false);
  };

  return (
    <div className="space-y-6">
      {/* Workspace Header Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-teal-700 dark:border-slate-800 dark:bg-slate-900 dark:text-teal-400">
              <WorkspaceIcon name={workspace.icon} className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {pickLabel(lang, workspace.name_bn, workspace.name_en)}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingWsName(!editingWsName)}
                  aria-label="Edit workspace settings"
                  className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Sheet Tab: <span className="font-mono">{workspace.sheet_tab}</span> ·{' '}
                <span className="font-mono tabular-nums">{records.length}</span>{' '}
                {lang === 'bn' ? 'টি রেকর্ড' : 'records'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSchemaEditor(!showSchemaEditor)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showSchemaEditor
                  ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'ফিল্ড এডিটর (Schema)' : 'Customize Fields'}</span>
            </button>

            <button
              type="button"
              onClick={() => onArchiveWorkspace(workspace.id)}
              className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-50 dark:border-amber-900/50 dark:text-amber-300 dark:hover:bg-amber-950/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'bn' ? 'আর্কাইভ' : 'Archive'}
            </button>

            <button
              type="button"
              onClick={() => onPermanentDeleteWorkspace(workspace)}
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'স্থায়ী ডিলিট' : 'Purge'}</span>
            </button>

            <button
              type="button"
              onClick={openNewRecord}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন রেকর্ড' : 'Add Record'}</span>
            </button>
          </div>
        </div>

        {editingWsName && (
          <form
            onSubmit={handleSaveWorkspaceTitle}
            className="mt-4 space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'বাংলা নাম' : 'Bangla Name'}
                </label>
                <input
                  type="text"
                  value={wsNameBn}
                  onChange={(e) => setWsNameBn(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'ইংরেজি নাম (ড্রাইভ ফোল্ডার সহ সিংক হবে)' : 'English Name (syncs Drive folder)'}
                </label>
                <input
                  type="text"
                  value={wsNameEn}
                  onChange={(e) => setWsNameEn(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'সাইডবার গ্রুপ' : 'Sidebar Group'}
                </label>
                <select
                  value={wsCategory}
                  onChange={(e) => setWsCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.slug}>
                      {pickLabel(lang, g.name_bn, g.name_en)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'ক্রম (Order)' : 'Sort Order'}
                </label>
                <input
                  type="number"
                  value={wsSortOrder}
                  onChange={(e) => setWsSortOrder(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {lang === 'bn' ? 'আইকন পরিবর্তন করুন' : 'Change Icon'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WORKSPACE_ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={lang === 'bn' ? opt.label_bn : opt.label_en}
                    onClick={() => setWsIcon(opt.id)}
                    className={`rounded-lg border p-2 transition-colors cursor-pointer ${
                      wsIcon === opt.id
                        ? 'border-teal-600 bg-teal-50 text-teal-700 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-300'
                        : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    <WorkspaceIcon name={opt.id} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingWsName(false)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                {lang === 'bn' ? 'আপডেট সংরক্ষণ করুন' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Dynamic Schema Editor Panel (Step-Up gated on server) */}
      {showSchemaEditor && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? 'কাস্টম ফিল্ড ও গুগল শিট কলাম ম্যানেজার'
                  : 'Custom Fields & Sheet Column Manager'}
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'ফিল্ড যোগ/এডিট/অর্ডার পরিবর্তন করলে গুগল শিটের কলামও সিংক হবে (স্টেপ-আপ যাচাই প্রযোজ্য)।'
                  : 'Adding, editing, or deleting columns syncs Google Sheet headers (Step-Up protected).'}
              </p>
            </div>
            {editingField && (
              <button
                type="button"
                onClick={resetFieldForm}
                className="text-xs text-slate-500 underline cursor-pointer"
              >
                {lang === 'bn' ? '+ নতুন ফিল্ড মোডে ফিরুন' : 'Switch to Add New Field'}
              </button>
            )}
          </div>

          <form
            onSubmit={handleSaveField}
            className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-7 dark:border-slate-800 dark:bg-slate-900"
          >
            <input
              type="text"
              value={fldBn}
              onChange={(e) => setFldBn(e.target.value)}
              placeholder={lang === 'bn' ? 'লেবেল (বাংলা)' : 'Label (Bangla)'}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={fldEn}
              onChange={(e) => setFldEn(e.target.value)}
              placeholder="Label (English)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={fldKey}
              onChange={(e) => setFldKey(e.target.value)}
              placeholder="field_key (auto)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={fldType}
              onChange={(e) => setFldType(e.target.value as FieldType)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="text">Text</option>
              <option value="textarea">Long Text</option>
              <option value="number">Number</option>
              <option value="currency">Currency</option>
              <option value="date">Date</option>
              <option value="select">Dropdown Select</option>
              <option value="url">URL / Drive Link</option>
            </select>
            <input
              type="text"
              disabled={fldType !== 'select'}
              value={fldOptions}
              onChange={(e) => setFldOptions(e.target.value)}
              placeholder={fldType === 'select' ? 'Opt1, Opt2, Opt3' : 'Options (select only)'}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950"
            />
            <label className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 cursor-pointer">
              <input
                type="checkbox"
                checked={fldRequired}
                onChange={(e) => setFldRequired(e.target.checked)}
              />
              <span>{lang === 'bn' ? 'বাধ্যতামূলক' : 'Required'}</span>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              {editingField
                ? lang === 'bn'
                  ? 'আপডেট সেভ'
                  : 'Update Field'
                : lang === 'bn'
                  ? '+ ফিল্ড যোগ'
                  : '+ Add Field'}
            </button>
          </form>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">Order</th>
                  <th className="py-2 pr-3">Key</th>
                  <th className="py-2 pr-3">Bangla / English</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Visible</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedFields.map((fld, idx) => {
                  const vis = String(fld.visible) !== 'false';
                  const confirmingDelete = deletingFieldConfirm === fld.id;
                  return (
                    <tr key={fld.id}>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveField(idx, -1)}
                          className="mr-1 rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sortedFields.length - 1}
                          onClick={() => handleMoveField(idx, 1)}
                          className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </td>
                      <td className="py-2 pr-3 font-mono text-slate-600 dark:text-slate-300">
                        {fld.field_key}
                      </td>
                      <td className="py-2 pr-3 font-medium">
                        {fld.label_bn} / {fld.label_en}
                        {String(fld.required) === 'true' && (
                          <span className="ml-1 text-red-600">*</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 font-mono">{fld.field_type}</td>
                      <td className="py-2 pr-3">
                        <button
                          type="button"
                          onClick={() => handleToggleFieldVisibility(fld)}
                          className="rounded border border-slate-200 px-2 py-0.5 text-[11px] dark:border-slate-700 cursor-pointer"
                        >
                          {vis ? (lang === 'bn' ? 'দৃশ্যমান' : 'Visible') : lang === 'bn' ? 'লুকানো' : 'Hidden'}
                        </button>
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        {confirmingDelete ? (
                          <div className="inline-flex items-center gap-2 rounded border border-red-200 bg-red-50 px-2 py-1 dark:border-red-900/50 dark:bg-red-950/30">
                            <label className="inline-flex items-center gap-1 text-[11px] text-red-700 dark:text-red-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={deleteSheetColChecked}
                                onChange={(e) => setDeleteSheetColChecked(e.target.checked)}
                              />
                              <span>{lang === 'bn' ? 'শিট কলামসহ?' : 'Drop Sheet col?'}</span>
                            </label>
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteSchemaField(fld.id, deleteSheetColChecked);
                                setDeletingFieldConfirm(null);
                                setDeleteSheetColChecked(false);
                              }}
                              className="font-semibold text-red-700 underline cursor-pointer"
                            >
                              {lang === 'bn' ? 'নিশ্চিত' : 'Yes'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingFieldConfirm(null);
                                setDeleteSheetColChecked(false);
                              }}
                              className="text-slate-500 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditField(fld)}
                              className="mr-2 text-slate-400 hover:text-teal-700 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingFieldConfirm(fld.id);
                                setDeleteSheetColChecked(false);
                              }}
                              className="text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dynamic Record Form */}
      {showRecordForm && (
        <form
          onSubmit={handleSaveRecord}
          className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
        >
          <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
            {editingRecordId
              ? lang === 'bn'
                ? 'রেকর্ড সম্পাদনা করুন'
                : 'Edit Record'
              : lang === 'bn'
                ? 'নতুন রেকর্ড যোগ করুন'
                : 'Add New Record'}
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {visibleFields.map((fld) => {
              const label = pickLabel(lang, fld.label_bn, fld.label_en);
              const isRequired = String(fld.required) === 'true';
              const value = formValues[fld.field_key] ?? '';
              let options: string[] = [];
              if (fld.field_type === 'select') {
                try {
                  options = JSON.parse(fld.options_json || '[]');
                } catch {
                  options = [];
                }
              }

              return (
                <div
                  key={fld.id}
                  className={fld.field_type === 'textarea' ? 'sm:col-span-2' : ''}
                >
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {label} {isRequired && <span className="text-red-600">*</span>}
                  </label>

                  {fld.field_type === 'textarea' ? (
                    <textarea
                      rows={3}
                      required={isRequired}
                      value={value}
                      onChange={(e) =>
                        setFormValues({ ...formValues, [fld.field_key]: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    />
                  ) : fld.field_type === 'select' ? (
                    <select
                      required={isRequired}
                      value={value}
                      onChange={(e) =>
                        setFormValues({ ...formValues, [fld.field_key]: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="">{lang === 'bn' ? 'নির্বাচন করুন' : 'Select...'}</option>
                      {options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={
                        fld.field_type === 'date'
                          ? 'date'
                          : fld.field_type === 'number' || fld.field_type === 'currency'
                            ? 'number'
                            : fld.field_type === 'url'
                              ? 'url'
                              : 'text'
                      }
                      step={
                        fld.field_type === 'number' || fld.field_type === 'currency'
                          ? 'any'
                          : undefined
                      }
                      required={isRequired}
                      value={value}
                      onChange={(e) =>
                        setFormValues({ ...formValues, [fld.field_key]: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowRecordForm(false)}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-slate-700 cursor-pointer"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Record'}
            </button>
          </div>
        </form>
      )}

      {/* Records Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'bn' ? 'রেকর্ড অনুসন্ধান করুন...' : 'Search records...'}
              className="w-56 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            {catOptions.length > 0 && (
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">{lang === 'bn' ? 'সব ক্যাটাগরি' : 'All Categories'}</option>
                {catOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
            {statusOptions.length > 0 && (
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">{lang === 'bn' ? 'সব অবস্থা' : 'All Statuses'}</option>
                {statusOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {statusOptions.length > 0 && (
                <select
                  defaultValue=""
                  onChange={async (e) => {
                    const nextStatus = e.target.value;
                    if (!nextStatus) return;
                    await onBulkUpdateRows(workspace.sheet_tab, selectedIds, { status: nextStatus });
                    setSelectedIds([]);
                  }}
                  className="rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1.5 text-xs font-medium text-teal-800 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300"
                >
                  <option value="">
                    {lang === 'bn' ? 'বাল্ক অবস্থা পরিবর্তন...' : 'Set Status...'}
                  </option>
                  {statusOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => {
                  onBulkDeleteRows(workspace.sheet_tab, selectedIds);
                  setSelectedIds([]);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {lang === 'bn'
                    ? `বাল্ক ডিলিট (${selectedIds.length})`
                    : `Bulk Delete (${selectedIds.length})`}
                </span>
              </button>
            </div>
          )}
        </div>

        {filteredRecords.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'এই সেকশনে এখনো কোনো রেকর্ড নেই।'
                : 'No records added in this section yet.'}
            </p>
            <button
              type="button"
              onClick={openNewRecord}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'প্রথম রেকর্ড যোগ করুন' : 'Add First Record'}</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-2">
                    <input
                      type="checkbox"
                      checked={
                        filteredRecords.length > 0 &&
                        filteredRecords.every((r) => selectedIds.includes(r.id))
                      }
                      onChange={(e) =>
                        setSelectedIds(
                          e.target.checked ? filteredRecords.map((r) => r.id) : [],
                        )
                      }
                    />
                  </th>
                  {visibleFields.map((fld) => (
                    <th key={fld.id} className="py-2.5 pr-4 whitespace-nowrap">
                      {pickLabel(lang, fld.label_bn, fld.label_en)}
                    </th>
                  ))}
                  <th className="py-2.5 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/50">
                    <td className="py-3 pr-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(rec.id)}
                        onChange={() => toggleSelect(rec.id)}
                      />
                    </td>
                    {visibleFields.map((fld) => {
                      const rawVal = rec[fld.field_key];
                      const strVal = String(rawVal ?? '');
                      return (
                        <td
                          key={fld.id}
                          className="max-w-xs truncate py-3 pr-4 text-slate-700 dark:text-slate-300"
                        >
                          {fld.field_type === 'url' && strVal && isSafeHttpUrl(strVal) ? (
                            <a
                              href={strVal}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
                            >
                              <span>{lang === 'bn' ? 'লিঙ্ক' : 'Open'}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : fld.field_type === 'date' && strVal ? (
                            <span className="font-mono text-xs">{strVal.slice(0, 10)}</span>
                          ) : fld.field_type === 'number' || fld.field_type === 'currency' ? (
                            <span className="font-mono tabular-nums">{strVal || '—'}</span>
                          ) : (
                            strVal || '—'
                          )}
                        </td>
                      );
                    })}
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditRecord(rec)}
                        aria-label="Edit record"
                        className="mr-1 rounded p-1.5 text-slate-400 hover:text-teal-700 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRow(workspace.sheet_tab, rec.id)}
                        aria-label="Delete record"
                        className="rounded p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
