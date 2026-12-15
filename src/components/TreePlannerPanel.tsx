import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarPlus,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Circle,
  GitBranch,
  Globe,
  ListChecks,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { pickLabel } from '../i18n/translations';
import {
  serializeMentionsJson,
  type BacklinkEntry,
  type MentionCandidate,
} from '../lib/mentions';
import type {
  ActiveNavId,
  LangMode,
  PlanNode,
  PlanNodeStatus,
  PlanNodeType,
  Workspace,
} from '../types/lifeos';
import { BacklinksPanel, RichNoteEditor } from './RichNoteEditor';

interface TreePlannerPanelProps {
  lang: LangMode;
  workspaceId: string; // specific workspace ID or 'all'
  workspaces: Workspace[];
  nodes: PlanNode[];
  candidates: MentionCandidate[];
  backlinksMap: Map<string, BacklinkEntry[]>;
  saving: boolean;
  onUpsertRow: (sheetName: string, row: Record<string, unknown>) => Promise<boolean>;
  onDeleteRow: (sheetName: string, id: string) => Promise<boolean>;
  onBulkDeleteRows?: (sheetName: string, ids: string[]) => Promise<boolean>;
  onBulkUpdateRows?: (
    sheetName: string,
    ids: string[],
    patch: Record<string, unknown>,
  ) => Promise<boolean>;
  onNavigate?: (nav: ActiveNavId) => void;
  onPushNodeToTask?: (node: PlanNode) => void;
  onPushDateToCalendar?: (dateIso: string, contextTitle?: string) => void;
}

interface TreeItem {
  node: PlanNode;
  children: TreeItem[];
  computedProgress: number;
  depth: number;
}

function isTruthy(val: unknown): boolean {
  return val === true || String(val || '').toLowerCase() === 'true';
}

function nodeTypeLabel(lang: LangMode, type: string): string {
  const map: Record<string, { bn: string; en: string }> = {
    goal: { bn: 'গোল', en: 'Goal' },
    milestone: { bn: 'মাইলস্টোন', en: 'Milestone' },
    task: { bn: 'টাস্ক', en: 'Task' },
    note: { bn: 'নোট', en: 'Note' },
    decision: { bn: 'সিদ্ধান্ত', en: 'Decision' },
  };
  const found = map[type] || map.task;
  return lang === 'bn' ? found.bn : found.en;
}

function statusDotClass(status: string): string {
  switch (status) {
    case 'done':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'in_progress':
      return 'text-teal-600 dark:text-teal-400';
    case 'blocked':
      return 'text-rose-600 dark:text-rose-400';
    default:
      return 'text-slate-400 dark:text-slate-500';
  }
}

export const TreePlannerPanel: React.FC<TreePlannerPanelProps> = ({
  lang,
  workspaceId,
  workspaces,
  nodes,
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
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PlanNodeStatus>('all');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickType, setQuickType] = useState<PlanNodeType>('milestone');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  // Inspector form state
  const [draft, setDraft] = useState<PlanNode | null>(null);

  const activeWorkspaces = useMemo(
    () => workspaces.filter((w) => w.status !== 'deleted' && w.status !== 'archived'),
    [workspaces],
  );

  const workspaceMap = useMemo(() => {
    const m = new Map<string, Workspace>();
    for (const w of workspaces) m.set(w.id, w);
    return m;
  }, [workspaces]);

  const scopedNodes = useMemo(() => {
    const base =
      workspaceId === 'all'
        ? nodes
        : nodes.filter((n) => (n.workspace_id || 'general') === workspaceId);
    return [...base].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  }, [nodes, workspaceId]);

  const { roots, progressMap, flatOrder } = useMemo(() => {
    const byId = new Map<string, PlanNode>();
    const childrenByParent = new Map<string, PlanNode[]>();

    for (const n of scopedNodes) {
      byId.set(n.id, n);
    }

    for (const n of scopedNodes) {
      const pid = n.parent_id && byId.has(n.parent_id) ? n.parent_id : '__root__';
      const arr = childrenByParent.get(pid) || [];
      arr.push(n);
      childrenByParent.set(pid, arr);
    }

    const pMap = new Map<string, number>();

    const buildBranch = (parentId: string, depth: number, visited: Set<string>): TreeItem[] => {
      const kids = childrenByParent.get(parentId) || [];
      return kids
        .filter((k) => !visited.has(k.id))
        .map((node) => {
          const nextVisited = new Set(visited);
          nextVisited.add(node.id);
          const children = buildBranch(node.id, depth + 1, nextVisited);
          let computedProgress = 0;
          if (children.length > 0) {
            const sum = children.reduce((acc, c) => acc + c.computedProgress, 0);
            computedProgress = Math.round(sum / children.length);
          } else if (node.status === 'done') {
            computedProgress = 100;
          } else {
            computedProgress = Math.min(100, Math.max(0, Number(node.progress_pct || 0)));
          }
          pMap.set(node.id, computedProgress);
          return { node, children, computedProgress, depth };
        });
    };

    const treeRoots = buildBranch('__root__', 0, new Set());
    const ordered: TreeItem[] = [];
    const walk = (items: TreeItem[]) => {
      for (const it of items) {
        ordered.push(it);
        if (!collapsed[it.node.id]) {
          walk(it.children);
        }
      }
    };
    walk(treeRoots);

    return { roots: treeRoots, progressMap: pMap, flatOrder: ordered };
  }, [scopedNodes, collapsed]);

  const matchesFilter = (item: TreeItem): boolean => {
    const q = search.trim().toLowerCase();
    const matchSelf =
      (statusFilter === 'all' || item.node.status === statusFilter) &&
      (!q ||
        item.node.title.toLowerCase().includes(q) ||
        (item.node.rich_content || '').toLowerCase().includes(q) ||
        (item.node.node_type || '').toLowerCase().includes(q));
    if (matchSelf) return true;
    return item.children.some((c) => matchesFilter(c));
  };

  const filteredRoots = useMemo(
    () => roots.filter((r) => matchesFilter(r)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roots, search, statusFilter],
  );

  const summary = useMemo(() => {
    const total = scopedNodes.length;
    const done = scopedNodes.filter((n) => n.status === 'done').length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }, [scopedNodes]);

  const openInspector = (node: PlanNode) => {
    setSelectedNodeId(node.id);
    setDraft({ ...node });
  };

  const createNode = async (parentId: string, titleOverride?: string, typeOverride?: PlanNodeType) => {
    const title = (titleOverride ?? quickTitle).trim();
    if (!title) return;

    const siblings = scopedNodes.filter((n) => (n.parent_id || '') === parentId);
    const maxOrder = siblings.reduce((m, s) => Math.max(m, Number(s.sort_order || 0)), 0);
    const newId = `pn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const parentNode = scopedNodes.find((n) => n.id === parentId);
    const targetWs =
      workspaceId !== 'all'
        ? workspaceId
        : parentNode?.workspace_id || activeWorkspaces[0]?.id || 'general';

    const newNode: PlanNode = {
      id: newId,
      workspace_id: targetWs,
      parent_id: parentId,
      title,
      node_type: typeOverride || (parentId ? 'task' : quickType),
      status: 'todo',
      priority: 'medium',
      due_date: '',
      progress_pct: 0,
      rich_content: '',
      mentions_json: '[]',
      sort_order: maxOrder + 10,
      is_public: false,
    };

    const ok = await onUpsertRow('Plan_Nodes', newNode as unknown as Record<string, unknown>);
    if (ok) {
      if (!titleOverride) setQuickTitle('');
      if (parentId) {
        setCollapsed((prev) => ({ ...prev, [parentId]: false }));
      }
      openInspector(newNode);
    }
  };

  const toggleNodeStatus = async (node: PlanNode) => {
    const nextStatus: PlanNodeStatus = node.status === 'done' ? 'todo' : 'done';
    const updated: PlanNode = {
      ...node,
      status: nextStatus,
      progress_pct: nextStatus === 'done' ? 100 : 0,
    };
    const ok = await onUpsertRow('Plan_Nodes', updated as unknown as Record<string, unknown>);
    if (ok && draft?.id === node.id) {
      setDraft(updated);
    }
  };

  const indentNode = async (node: PlanNode) => {
    const siblings = scopedNodes.filter((n) => (n.parent_id || '') === (node.parent_id || ''));
    const idx = siblings.findIndex((s) => s.id === node.id);
    if (idx <= 0) return;
    const prevSibling = siblings[idx - 1];
    const updated: PlanNode = {
      ...node,
      parent_id: prevSibling.id,
      sort_order: Date.now() % 100000,
    };
    const ok = await onUpsertRow('Plan_Nodes', updated as unknown as Record<string, unknown>);
    if (ok) {
      setCollapsed((prev) => ({ ...prev, [prevSibling.id]: false }));
      if (draft?.id === node.id) setDraft(updated);
    }
  };

  const outdentNode = async (node: PlanNode) => {
    if (!node.parent_id) return;
    const parent = scopedNodes.find((n) => n.id === node.parent_id);
    const grandParentId = parent?.parent_id || '';
    const updated: PlanNode = {
      ...node,
      parent_id: grandParentId,
      sort_order: Number(parent?.sort_order || 0) + 5,
    };
    const ok = await onUpsertRow('Plan_Nodes', updated as unknown as Record<string, unknown>);
    if (ok && draft?.id === node.id) setDraft(updated);
  };

  const moveSibling = async (node: PlanNode, direction: -1 | 1) => {
    const siblings = scopedNodes.filter((n) => (n.parent_id || '') === (node.parent_id || ''));
    const idx = siblings.findIndex((s) => s.id === node.id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;
    const other = siblings[swapIdx];
    const orderA = Number(node.sort_order || idx * 10);
    const orderB = Number(other.sort_order || swapIdx * 10);
    const newOrderA = orderB === orderA ? orderB + direction : orderB;
    const newOrderB = orderA;

    await onUpsertRow('Plan_Nodes', {
      ...node,
      sort_order: newOrderA,
    } as unknown as Record<string, unknown>);
    await onUpsertRow('Plan_Nodes', {
      ...other,
      sort_order: newOrderB,
    } as unknown as Record<string, unknown>);
  };

  const saveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !draft.title.trim()) return;
    const payload: PlanNode = {
      ...draft,
      progress_pct: draft.status === 'done' ? 100 : Number(draft.progress_pct || 0),
      mentions_json: serializeMentionsJson(draft.rich_content || ''),
    };
    const ok = await onUpsertRow('Plan_Nodes', payload as unknown as Record<string, unknown>);
    if (ok) {
      setDraft(payload);
    }
  };

  const collectDescendantIds = (rootId: string): string[] => {
    const out: string[] = [rootId];
    const queue = [rootId];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const n of scopedNodes) {
        if (n.parent_id === cur && !out.includes(n.id)) {
          out.push(n.id);
          queue.push(n.id);
        }
      }
    }
    return out;
  };

  const confirmDeleteSingle = async () => {
    if (!deleteConfirmId) return;
    const ids = collectDescendantIds(deleteConfirmId);
    let ok = false;
    if (ids.length > 1 && onBulkDeleteRows) {
      ok = await onBulkDeleteRows('Plan_Nodes', ids);
    } else {
      ok = await onDeleteRow('Plan_Nodes', deleteConfirmId);
    }
    if (ok) {
      if (selectedNodeId && ids.includes(selectedNodeId)) {
        setSelectedNodeId(null);
        setDraft(null);
      }
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      setDeleteConfirmId(null);
    }
  };

  const handleBulkDone = async () => {
    if (selectedIds.length === 0 || !onBulkUpdateRows) return;
    const ok = await onBulkUpdateRows('Plan_Nodes', selectedIds, {
      status: 'done',
      progress_pct: 100,
    });
    if (ok) setSelectedIds([]);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0 || !onBulkDeleteRows) return;
    const allIds = Array.from(new Set(selectedIds.flatMap((id) => collectDescendantIds(id))));
    const ok = await onBulkDeleteRows('Plan_Nodes', allIds);
    if (ok) {
      if (selectedNodeId && allIds.includes(selectedNodeId)) {
        setSelectedNodeId(null);
        setDraft(null);
      }
      setSelectedIds([]);
      setBulkDeleteConfirm(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const renderTreeNodes = (items: TreeItem[]) => {
    return items.map((item) => {
      if (!matchesFilter(item)) return null;
      const { node, children, computedProgress } = item;
      const isCollapsed = Boolean(collapsed[node.id]);
      const isSelected = selectedNodeId === node.id;
      const isChecked = selectedIds.includes(node.id);
      const backlinksCount = (backlinksMap.get(`plan:${node.id}`) || []).length;
      const ws = workspaceMap.get(node.workspace_id);

      return (
        <div key={node.id}>
          <div
            className={`group flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm transition-colors ${
              isSelected
                ? 'bg-teal-50/90 text-teal-950 dark:bg-teal-950/50 dark:text-teal-100'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              {/* Bulk selection checkbox */}
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleSelect(node.id)}
                aria-label={`Select ${node.title}`}
                className="h-3.5 w-3.5 rounded border-slate-300 text-teal-600 accent-teal-600 cursor-pointer"
              />

              {/* Expand / Collapse */}
              <button
                type="button"
                onClick={() => setCollapsed((p) => ({ ...p, [node.id]: !p[node.id] }))}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer ${
                  children.length === 0 ? 'invisible' : ''
                }`}
              >
                {isCollapsed ? (
                  <ChevronRight className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {/* Status Toggle */}
              <button
                type="button"
                disabled={saving}
                onClick={() => toggleNodeStatus(node)}
                title={lang === 'bn' ? 'স্ট্যাটাস পরিবর্তন করুন' : 'Toggle status'}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded cursor-pointer ${statusDotClass(
                  node.status,
                )}`}
              >
                {node.status === 'done' ? (
                  <CheckSquare className="h-4 w-4" />
                ) : (
                  <Circle className="h-4 w-4" />
                )}
              </button>

              {/* Title + Metadata */}
              <button
                type="button"
                onClick={() => openInspector(node)}
                className="flex min-w-0 flex-1 flex-col text-left cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={`truncate font-medium ${
                      node.status === 'done'
                        ? 'text-slate-400 line-through dark:text-slate-500'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {node.title}
                  </span>
                  {isTruthy(node.is_public) && (
                    <Globe
                      className="h-3 w-3 shrink-0 text-teal-600 dark:text-teal-400"
                      aria-label="Public Roadmap"
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{nodeTypeLabel(lang, node.node_type)}</span>
                  {workspaceId === 'all' && ws && (
                    <span>· {pickLabel(lang, ws.name_bn, ws.name_en)}</span>
                  )}
                  {node.due_date && (
                    <span className="font-mono tabular-nums">· {node.due_date}</span>
                  )}
                  <span className="font-mono tabular-nums">· {computedProgress}%</span>
                  {backlinksCount > 0 && (
                    <span className="font-mono tabular-nums text-teal-700 dark:text-teal-400">
                      · {backlinksCount} {lang === 'bn' ? 'রেফ' : 'refs'}
                    </span>
                  )}
                </div>
              </button>
            </div>

            {/* Inline Tree Actions */}
            <div className="flex shrink-0 items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  createNode(
                    node.id,
                    lang === 'bn' ? 'নতুন সাব-টাস্ক' : 'New child step',
                    'task',
                  )
                }
                title={lang === 'bn' ? 'চাইল্ড নোড যোগ করুন' : 'Add child node'}
                className="rounded p-1 text-slate-500 hover:bg-slate-200/70 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => outdentNode(node)}
                title={lang === 'bn' ? 'বামে সরান (Outdent)' : 'Outdent'}
                className="rounded p-1 text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-700 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => indentNode(node)}
                title={lang === 'bn' ? 'ডানে সরান (Indent)' : 'Indent'}
                className="rounded p-1 text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-700 cursor-pointer"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => moveSibling(node, -1)}
                title={lang === 'bn' ? 'উপরে নিন' : 'Move up'}
                className="rounded p-1 text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-700 cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => moveSibling(node, 1)}
                title={lang === 'bn' ? 'নিচে নিন' : 'Move down'}
                className="rounded p-1 text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-700 cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => setDeleteConfirmId(node.id)}
                title={lang === 'bn' ? 'মুছুন' : 'Delete'}
                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {children.length > 0 && !isCollapsed && (
            <div className="ml-6 border-l border-slate-200 pl-2 dark:border-slate-800">
              {renderTreeNodes(children)}
            </div>
          )}
        </div>
      );
    });
  };

  const draftHasChildren = useMemo(
    () => (draft ? scopedNodes.some((n) => n.parent_id === draft.id) : false),
    [draft, scopedNodes],
  );

  const draftBacklinks = draft ? backlinksMap.get(`plan:${draft.id}`) || [] : [];

  return (
    <div className="space-y-4">
      {/* Top Toolbar & Quick Add */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'হায়ারার্কিকাল ট্রি প্ল্যানার' : 'Hierarchical Tree Planner'}
            </h3>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              · {summary.done}/{summary.total} ({summary.pct}%)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'bn' ? 'প্ল্যান খুঁজুন...' : 'Filter nodes...'}
                className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-hidden focus:border-teal-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PlanNodeStatus)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="all">{lang === 'bn' ? 'সব স্ট্যাটাস' : 'All Status'}</option>
              <option value="todo">{lang === 'bn' ? 'বাকি (Todo)' : 'Todo'}</option>
              <option value="in_progress">{lang === 'bn' ? 'চলমান' : 'In Progress'}</option>
              <option value="done">{lang === 'bn' ? 'সম্পন্ন' : 'Done'}</option>
              <option value="blocked">{lang === 'bn' ? 'ব্লকড' : 'Blocked'}</option>
            </select>
          </div>
        </div>

        {/* Quick Root Add Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createNode('');
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <select
            value={quickType}
            onChange={(e) => setQuickType(e.target.value as PlanNodeType)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="goal">{nodeTypeLabel(lang, 'goal')}</option>
            <option value="milestone">{nodeTypeLabel(lang, 'milestone')}</option>
            <option value="task">{nodeTypeLabel(lang, 'task')}</option>
            <option value="decision">{nodeTypeLabel(lang, 'decision')}</option>
            <option value="note">{nodeTypeLabel(lang, 'note')}</option>
          </select>
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={
              lang === 'bn'
                ? 'নতুন রুট প্ল্যান / গোল / মাইলস্টোন লিখুন...'
                : 'Add a new root goal, milestone, or plan node...'
            }
            className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-hidden focus:border-teal-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={saving || !quickTitle.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'রুট যোগ করুন' : 'Add Root'}</span>
          </button>
        </form>

        {/* Bulk Action Strip */}
        {selectedIds.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs dark:border-teal-900 dark:bg-teal-950/40">
            <span className="font-medium text-teal-900 dark:text-teal-200">
              {selectedIds.length} {lang === 'bn' ? 'টি নোড নির্বাচিত' : 'nodes selected'}
            </span>
            <div className="flex items-center gap-2">
              {onBulkUpdateRows && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleBulkDone}
                  className="inline-flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-white hover:bg-teal-800 cursor-pointer"
                >
                  <Check className="h-3 w-3" />
                  <span>{lang === 'bn' ? 'সম্পন্ন করুন' : 'Mark Done'}</span>
                </button>
              )}
              {onBulkDeleteRows && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setBulkDeleteConfirm(true)}
                  className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1 text-white hover:bg-rose-700 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-slate-600 hover:underline dark:text-slate-300 cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Clear'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Split: Tree List + Node Inspector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div
          className={`${
            draft ? 'lg:col-span-6' : 'lg:col-span-12'
          } rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900`}
        >
          {filteredRoots.length === 0 ? (
            <div className="py-12 text-center">
              <GitBranch className="mx-auto mb-2 h-7 w-7 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'এখনো কোনো ট্রি প্ল্যান নেই' : 'No plan nodes yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'উপরের ইনপুট থেকে প্রথম রুট প্ল্যান যোগ করুন এবং সাব-টাস্ক তৈরি করুন।'
                  : 'Create your first root goal or milestone above, then branch into child steps.'}
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">{renderTreeNodes(filteredRoots)}</div>
          )}
        </div>

        {/* Node Inspector Drawer/Panel */}
        {draft && (
          <form
            onSubmit={saveDraft}
            className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                  {lang === 'bn' ? 'প্ল্যান নোড ইন্সপেক্টর' : 'Plan Node Inspector'} ·{' '}
                  <span className="font-mono tabular-nums">
                    {progressMap.get(draft.id) ?? Number(draft.progress_pct || 0)}%
                  </span>
                </p>
                <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {draft.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedNodeId(null);
                  setDraft(null);
                }}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {lang === 'bn' ? 'শিরোনাম' : 'Title'}
                </label>
                <input
                  type="text"
                  required
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    {lang === 'bn' ? 'ধরন' : 'Type'}
                  </label>
                  <select
                    value={draft.node_type}
                    onChange={(e) => setDraft({ ...draft, node_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="goal">{nodeTypeLabel(lang, 'goal')}</option>
                    <option value="milestone">{nodeTypeLabel(lang, 'milestone')}</option>
                    <option value="task">{nodeTypeLabel(lang, 'task')}</option>
                    <option value="decision">{nodeTypeLabel(lang, 'decision')}</option>
                    <option value="note">{nodeTypeLabel(lang, 'note')}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    {lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}
                  </label>
                  <select
                    value={draft.status}
                    onChange={(e) => setDraft({ ...draft, status: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="todo">{lang === 'bn' ? 'বাকি' : 'Todo'}</option>
                    <option value="in_progress">{lang === 'bn' ? 'চলমান' : 'In Progress'}</option>
                    <option value="done">{lang === 'bn' ? 'সম্পন্ন' : 'Done'}</option>
                    <option value="blocked">{lang === 'bn' ? 'ব্লকড' : 'Blocked'}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    {lang === 'bn' ? 'শেষ তারিখ' : 'Due Date'}
                  </label>
                  <input
                    type="date"
                    value={draft.due_date || ''}
                    onChange={(e) => setDraft({ ...draft, due_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {workspaceId === 'all' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      {lang === 'bn' ? 'ডোমেইন / প্রজেক্ট' : 'Domain / Project'}
                    </label>
                    <select
                      value={draft.workspace_id || 'general'}
                      onChange={(e) => setDraft({ ...draft, workspace_id: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="general">{lang === 'bn' ? 'সাধারণ (General)' : 'General'}</option>
                      {activeWorkspaces.map((w) => (
                        <option key={w.id} value={w.id}>
                          {pickLabel(lang, w.name_bn, w.name_en)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    {lang === 'bn' ? 'অগ্রাধিকার' : 'Priority'}
                  </label>
                  <select
                    value={draft.priority || 'medium'}
                    onChange={(e) => setDraft({ ...draft, priority: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="low">{lang === 'bn' ? 'কম (Low)' : 'Low'}</option>
                    <option value="medium">{lang === 'bn' ? 'মাঝারি (Medium)' : 'Medium'}</option>
                    <option value="high">{lang === 'bn' ? 'জরুরি (High)' : 'High'}</option>
                  </select>
                </div>
              </div>

              {!draftHasChildren && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>{lang === 'bn' ? 'অগ্রগতি (%)' : 'Progress (%)'}</span>
                    <span className="font-mono tabular-nums">{Number(draft.progress_pct || 0)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Number(draft.progress_pct || 0)}
                    onChange={(e) => setDraft({ ...draft, progress_pct: Number(e.target.value) })}
                    className="w-full accent-teal-600"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  {lang === 'bn'
                    ? 'স্মার্ট নোট (@ মেনশন ও / ব্লক সাপোর্ট)'
                    : 'Smart Notes (@ mentions & / slash commands)'}
                </label>
                <RichNoteEditor
                  lang={lang}
                  value={draft.rich_content || ''}
                  onChange={(val) => setDraft({ ...draft, rich_content: val })}
                  candidates={candidates}
                  rows={5}
                  compact
                  onNavigate={onNavigate}
                  onPushDateToCalendar={onPushDateToCalendar}
                  onSpawnSubPlan={() =>
                    createNode(
                      draft.id,
                      lang === 'bn' ? 'নতুন সাব-টাস্ক' : 'New child step',
                      'task',
                    )
                  }
                  contextTitle={draft.title}
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTruthy(draft.is_public)}
                  onChange={(e) => setDraft({ ...draft, is_public: e.target.checked })}
                  className="h-4 w-4 rounded accent-teal-600"
                />
                <span>
                  {lang === 'bn'
                    ? 'পাবলিক রোডম্যাপে দেখান (ব্যক্তিগত @finance/@contact মেনশন স্বয়ংক্রিয়ভাবে বাদ যাবে)'
                    : 'Show on Public Roadmap (private @finance & @contact mentions are scrubbed automatically)'}
                </span>
              </label>

              {/* Quick Actions & Save */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      createNode(
                        draft.id,
                        lang === 'bn' ? 'নতুন সাব-টাস্ক' : 'New child step',
                        'task',
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? '+ চাইল্ড' : '+ Child'}</span>
                  </button>
                  {onPushNodeToTask && (
                    <button
                      type="button"
                      onClick={() => onPushNodeToTask(draft)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ListChecks className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                      <span>{lang === 'bn' ? 'Google Tasks' : 'Push Task'}</span>
                    </button>
                  )}
                  {onPushDateToCalendar && (
                    <button
                      type="button"
                      onClick={() =>
                        onPushDateToCalendar(
                          draft.due_date || new Date().toISOString().slice(0, 10),
                          draft.title,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                      <span>{lang === 'bn' ? 'Calendar' : 'Schedule'}</span>
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? (lang === 'bn' ? 'সংরক্ষণ...' : 'Saving...') : lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Node'}</span>
                </button>
              </div>
            </div>

            <BacklinksPanel lang={lang} backlinks={draftBacklinks} onNavigate={onNavigate} />
          </form>
        )}
      </div>

      {/* Custom Delete Confirmation Modal */}
      {(deleteConfirmId || bulkDeleteConfirm) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => {
            setDeleteConfirmId(null);
            setBulkDeleteConfirm(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'প্ল্যান নোড মুছে ফেলবেন?' : 'Delete Plan Nodes?'}
            </h4>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {bulkDeleteConfirm
                ? lang === 'bn'
                  ? `নির্বাচিত ${selectedIds.length} টি নোড এবং তাদের সকল চাইল্ড সাব-নোড স্থায়ীভাবে মুছে যাবে।`
                  : `All ${selectedIds.length} selected nodes and their nested children will be permanently deleted.`
                : lang === 'bn'
                  ? 'এই নোড এবং এর অধীনে থাকা সকল চাইল্ড নোড স্থায়ীভাবে মুছে যাবে।'
                  : 'This node and any child nodes under it will be permanently removed.'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmId(null);
                  setBulkDeleteConfirm(false);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={bulkDeleteConfirm ? handleBulkDelete : confirmDeleteSingle}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {lang === 'bn' ? 'নিশ্চিত মুছুন' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden reference to flatOrder to keep memo used cleanly */}
      <span className="sr-only">{flatOrder.length}</span>
    </div>
  );
};
