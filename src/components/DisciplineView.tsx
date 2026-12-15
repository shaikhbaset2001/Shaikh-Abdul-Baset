import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Flame,
  Pencil,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { pickLabel } from '../i18n/translations';
import type { MentionCandidate } from '../lib/mentions';
import { DEFAULT_DISCIPLINE_PRIORITIES, getStringListConfig } from '../lib/systemConfig';
import type {
  ActiveNavId,
  GoalMilestone,
  Habit,
  LangMode,
  LifeOSBundle,
  ReviewJournal,
  RoutineBlock,
} from '../types/lifeos';
import { RichNoteEditor, RichTextRenderer } from './RichNoteEditor';

interface DisciplineViewProps {
  lang: LangMode;
  bundle: LifeOSBundle;
  candidates?: MentionCandidate[];
  saving: boolean;
  onUpsertRow: (sheetName: string, row: Record<string, unknown>) => Promise<boolean>;
  onDeleteRow: (sheetName: string, id: string) => Promise<boolean>;
  onBulkDeleteRows: (sheetName: string, ids: string[]) => void;
  onBulkUpdateRows: (
    sheetName: string,
    ids: string[],
    updates: Record<string, unknown>,
  ) => Promise<boolean>;
  onToggleHabitLog: (habitId: string, dateStr: string) => Promise<void>;
  onNavigate?: (nav: ActiveNavId) => void;
  onPushDateToCalendar?: (dateIso: string, contextTitle?: string) => void;
}

type DisciplineTab = 'habits' | 'routine' | 'reviews' | 'goals';

function getLast7Days(): string[] {
  const days: string[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

export const DisciplineView: React.FC<DisciplineViewProps> = ({
  lang,
  bundle,
  candidates = [],
  saving,
  onUpsertRow,
  onDeleteRow,
  onBulkDeleteRows,
  onBulkUpdateRows,
  onToggleHabitLog,
  onNavigate,
  onPushDateToCalendar,
}) => {
  const [activeTab, setActiveTab] = useState<DisciplineTab>('habits');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Selection state per tab
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const priorityOptions = useMemo(
    () =>
      getStringListConfig(
        bundle.config,
        'discipline_priorities_json',
        DEFAULT_DISCIPLINE_PRIORITIES,
      ),
    [bundle.config],
  );

  const defaultDomain = bundle.workspaces[0]?.id || 'general';

  // Habit form state
  const [showHabitForm, setShowHabitForm] = useState(false);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [habitBn, setHabitBn] = useState('');
  const [habitEn, setHabitEn] = useState('');
  const [habitDomain, setHabitDomain] = useState(defaultDomain);
  const [habitFreq, setHabitFreq] = useState<'daily' | 'weekly'>('daily');
  const [habitTarget, setHabitTarget] = useState('7');
  const [habitActive, setHabitActive] = useState(true);

  // Routine form state
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [blkDate, setBlkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [blkTitle, setBlkTitle] = useState('');
  const [blkStart, setBlkStart] = useState('08:00');
  const [blkEnd, setBlkEnd] = useState('09:00');
  const [blkDomain, setBlkDomain] = useState(defaultDomain);
  const [blkPriority, setBlkPriority] = useState(priorityOptions[0] || 'high');
  const [blkStatus, setBlkStatus] = useState<'planned' | 'in_progress' | 'done'>('planned');
  const [blkNotes, setBlkNotes] = useState('');

  // Review form state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [revType, setRevType] = useState<'weekly' | 'monthly'>('weekly');
  const [revLabel, setRevLabel] = useState('');
  const [revHighlights, setRevHighlights] = useState('');
  const [revLessons, setRevLessons] = useState('');
  const [revImprovements, setRevImprovements] = useState('');
  const [revMood, setRevMood] = useState('8');

  // Goal form state
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDomain, setGoalDomain] = useState(defaultDomain);
  const [goalDate, setGoalDate] = useState('');
  const [goalStatus, setGoalStatus] = useState<'active' | 'completed' | 'paused'>('active');
  const [goalNotes, setGoalNotes] = useState('');
  const [goalMilestonesText, setGoalMilestonesText] = useState('');
  const [editingGoalOriginalMilestones, setEditingGoalOriginalMilestones] = useState<
    Array<{ id: string; text: string; done: boolean }>
  >([]);

  const switchTab = (tab: DisciplineTab) => {
    setActiveTab(tab);
    setSelectedIds([]);
    setSearchQuery('');
    setStatusFilter('all');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const getDomainName = (id: string) => {
    if (!id || id === 'general') return lang === 'bn' ? 'সাধারণ' : 'General';
    const ws = bundle.workspaces.find((w) => w.id === id);
    return ws ? pickLabel(lang, ws.name_bn, ws.name_en) : id;
  };

  const last7Days = useMemo(() => getLast7Days(), []);

  const logLookup = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const log of bundle.habitLogs) {
      if (String(log.completed) === 'true') {
        map.set(`${log.habit_id}::${String(log.log_date).slice(0, 10)}`, true);
      }
    }
    return map;
  }, [bundle.habitLogs]);

  const computeStreak = (habitId: string): number => {
    let streak = 0;
    const cursor = new Date();
    for (let i = 0; i < 365; i++) {
      const dateStr = cursor.toISOString().slice(0, 10);
      if (logLookup.get(`${habitId}::${dateStr}`)) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  };

  // --- HABIT HANDLERS ---
  const resetHabitForm = () => {
    setEditingHabitId(null);
    setHabitBn('');
    setHabitEn('');
    setHabitDomain(defaultDomain);
    setHabitFreq('daily');
    setHabitTarget('7');
    setHabitActive(true);
    setShowHabitForm(false);
  };

  const startEditHabit = (habit: Habit) => {
    setEditingHabitId(habit.id);
    setHabitBn(habit.title_bn || '');
    setHabitEn(habit.title_en || '');
    setHabitDomain(habit.domain_id || defaultDomain);
    setHabitFreq(habit.frequency === 'weekly' ? 'weekly' : 'daily');
    setHabitTarget(String(habit.target_per_week || '7'));
    setHabitActive(String(habit.active) !== 'false');
    setShowHabitForm(true);
  };

  const handleSaveHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitBn.trim() && !habitEn.trim()) return;
    const ok = await onUpsertRow('Discipline_Habits', {
      ...(editingHabitId ? { id: editingHabitId } : {}),
      title_bn: habitBn.trim() || habitEn.trim(),
      title_en: habitEn.trim() || habitBn.trim(),
      domain_id: habitDomain,
      frequency: habitFreq,
      target_per_week: Number(habitTarget) || 7,
      active: habitActive,
    } satisfies Partial<Habit>);
    if (ok) resetHabitForm();
  };

  // --- ROUTINE BLOCK HANDLERS ---
  const resetBlockForm = () => {
    setEditingBlockId(null);
    setBlkDate(selectedDate);
    setBlkTitle('');
    setBlkStart('08:00');
    setBlkEnd('09:00');
    setBlkDomain(defaultDomain);
    setBlkPriority(priorityOptions[0] || 'high');
    setBlkStatus('planned');
    setBlkNotes('');
    setShowBlockForm(false);
  };

  const startEditBlock = (blk: RoutineBlock) => {
    setEditingBlockId(blk.id);
    setBlkDate(String(blk.block_date).slice(0, 10) || selectedDate);
    setBlkTitle(blk.title || '');
    setBlkStart(blk.start_time || '08:00');
    setBlkEnd(blk.end_time || '09:00');
    setBlkDomain(blk.domain_id || defaultDomain);
    setBlkPriority(blk.priority || priorityOptions[0] || 'high');
    setBlkStatus(
      blk.status === 'done' ? 'done' : blk.status === 'in_progress' ? 'in_progress' : 'planned',
    );
    setBlkNotes(blk.notes || '');
    setShowBlockForm(true);
  };

  const handleSaveBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blkTitle.trim()) return;
    const ok = await onUpsertRow('Routine_Blocks', {
      ...(editingBlockId ? { id: editingBlockId } : {}),
      block_date: blkDate || selectedDate,
      start_time: blkStart,
      end_time: blkEnd,
      title: blkTitle.trim(),
      domain_id: blkDomain,
      priority: blkPriority,
      status: blkStatus,
      notes: blkNotes.trim(),
    } satisfies Partial<RoutineBlock>);
    if (ok) resetBlockForm();
  };

  const handleCycleBlockStatus = async (block: RoutineBlock) => {
    const nextStatus =
      block.status === 'planned'
        ? 'in_progress'
        : block.status === 'in_progress'
          ? 'done'
          : 'planned';
    await onUpsertRow('Routine_Blocks', { ...block, status: nextStatus });
  };

  // --- REVIEW HANDLERS ---
  const resetReviewForm = () => {
    setEditingReviewId(null);
    setRevType('weekly');
    setRevLabel('');
    setRevHighlights('');
    setRevLessons('');
    setRevImprovements('');
    setRevMood('8');
    setShowReviewForm(false);
  };

  const startEditReview = (rev: ReviewJournal) => {
    setEditingReviewId(rev.id);
    setRevType(rev.period_type === 'monthly' ? 'monthly' : 'weekly');
    setRevLabel(rev.period_label || '');
    setRevHighlights(rev.highlights || '');
    setRevLessons(rev.lessons || '');
    setRevImprovements(rev.improvements || '');
    setRevMood(String(rev.mood_score || '8'));
    setShowReviewForm(true);
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revLabel.trim()) return;
    const ok = await onUpsertRow('Reviews_Journal', {
      ...(editingReviewId ? { id: editingReviewId } : {}),
      period_type: revType,
      period_label: revLabel.trim(),
      highlights: revHighlights.trim(),
      lessons: revLessons.trim(),
      improvements: revImprovements.trim(),
      mood_score: Number(revMood) || 8,
    } satisfies Partial<ReviewJournal>);
    if (ok) resetReviewForm();
  };

  // --- GOAL HANDLERS ---
  const resetGoalForm = () => {
    setEditingGoalId(null);
    setGoalTitle('');
    setGoalDomain(defaultDomain);
    setGoalDate('');
    setGoalStatus('active');
    setGoalNotes('');
    setGoalMilestonesText('');
    setEditingGoalOriginalMilestones([]);
    setShowGoalForm(false);
  };

  const startEditGoal = (goal: GoalMilestone) => {
    let parsed: Array<{ id: string; text: string; done: boolean }> = [];
    try {
      parsed = JSON.parse(goal.milestones_json || '[]');
    } catch {
      parsed = [];
    }
    setEditingGoalId(goal.id);
    setGoalTitle(goal.title || '');
    setGoalDomain(goal.domain_id || defaultDomain);
    setGoalDate(goal.target_date ? String(goal.target_date).slice(0, 10) : '');
    setGoalStatus(
      goal.status === 'completed' ? 'completed' : goal.status === 'paused' ? 'paused' : 'active',
    );
    setGoalNotes(goal.notes || '');
    setEditingGoalOriginalMilestones(parsed);
    setGoalMilestonesText(parsed.map((m) => m.text).join('\n'));
    setShowGoalForm(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const prevDoneByText = new Map(
      editingGoalOriginalMilestones.map((m) => [m.text.trim(), Boolean(m.done)]),
    );
    const milestones = goalMilestonesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text, idx) => ({
        id: `ms_${idx}`,
        text,
        done: prevDoneByText.get(text) || false,
      }));

    const doneCount = milestones.filter((m) => m.done).length;
    const pct =
      milestones.length > 0
        ? Math.round((doneCount / milestones.length) * 100)
        : goalStatus === 'completed'
          ? 100
          : 0;

    const ok = await onUpsertRow('Goals_Milestones', {
      ...(editingGoalId ? { id: editingGoalId } : {}),
      title: goalTitle.trim(),
      domain_id: goalDomain,
      target_date: goalDate,
      progress_percent: pct,
      status: goalStatus,
      milestones_json: JSON.stringify(milestones),
      notes: goalNotes.trim(),
    } satisfies Partial<GoalMilestone>);
    if (ok) resetGoalForm();
  };

  const handleToggleMilestone = async (goal: GoalMilestone, milestoneId: string) => {
    let list: Array<{ id: string; text: string; done: boolean }> = [];
    try {
      list = JSON.parse(goal.milestones_json || '[]');
    } catch {
      list = [];
    }
    const updated = list.map((m) => (m.id === milestoneId ? { ...m, done: !m.done } : m));
    const doneCount = updated.filter((m) => m.done).length;
    const pct = updated.length > 0 ? Math.round((doneCount / updated.length) * 100) : 0;
    const status = updated.length > 0 && doneCount === updated.length ? 'completed' : 'active';
    await onUpsertRow('Goals_Milestones', {
      ...goal,
      milestones_json: JSON.stringify(updated),
      progress_percent: pct,
      status,
    });
  };

  // Filtered lists
  const filteredHabits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bundle.habits.filter((h) => {
      if (domainFilter !== 'all' && h.domain_id !== domainFilter) return false;
      if (statusFilter === 'active' && String(h.active) === 'false') return false;
      if (statusFilter === 'paused' && String(h.active) !== 'false') return false;
      if (!q) return true;
      return (
        String(h.title_bn).toLowerCase().includes(q) ||
        String(h.title_en).toLowerCase().includes(q)
      );
    });
  }, [bundle.habits, searchQuery, domainFilter, statusFilter]);

  const filteredBlocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bundle.routineBlocks
      .filter((b) => {
        if (String(b.block_date).slice(0, 10) !== selectedDate) return false;
        if (domainFilter !== 'all' && b.domain_id !== domainFilter) return false;
        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        if (!q) return true;
        return (
          String(b.title).toLowerCase().includes(q) ||
          String(b.notes || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
  }, [bundle.routineBlocks, selectedDate, domainFilter, statusFilter, searchQuery]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bundle.reviews.filter((r) => {
      if (statusFilter !== 'all' && r.period_type !== statusFilter) return false;
      if (!q) return true;
      return (
        String(r.period_label).toLowerCase().includes(q) ||
        String(r.highlights).toLowerCase().includes(q) ||
        String(r.lessons).toLowerCase().includes(q) ||
        String(r.improvements).toLowerCase().includes(q)
      );
    });
  }, [bundle.reviews, searchQuery, statusFilter]);

  const filteredGoals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bundle.goals.filter((g) => {
      if (domainFilter !== 'all' && g.domain_id !== domainFilter) return false;
      if (statusFilter !== 'all' && g.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(g.title).toLowerCase().includes(q) ||
        String(g.notes || '').toLowerCase().includes(q)
      );
    });
  }, [bundle.goals, searchQuery, domainFilter, statusFilter]);

  const sheetForTab: Record<DisciplineTab, string> = {
    habits: 'Discipline_Habits',
    routine: 'Routine_Blocks',
    reviews: 'Reviews_Journal',
    goals: 'Goals_Milestones',
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            { id: 'habits', icon: Flame, bn: 'হ্যাবিট ও স্ট্রিক', en: 'Habits & Streaks' },
            { id: 'routine', icon: CalendarClock, bn: 'টাইম ব্লকিং রুটিন', en: 'Time Blocking' },
            { id: 'reviews', icon: BookOpen, bn: 'সাপ্তাহিক / মাসিক রিভিউ', en: 'Reviews & Journal' },
            { id: 'goals', icon: Target, bn: 'গোল ও মাইলস্টোন', en: 'Goals & Milestones' },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? tab.bn : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* Shared Search / Filter / Bulk Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'bn' ? 'অনুসন্ধান করুন...' : 'Search...'}
            className="w-48 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          {activeTab !== 'reviews' && (
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">{lang === 'bn' ? 'সকল ডোমেইন' : 'All Domains'}</option>
              <option value="general">{lang === 'bn' ? 'সাধারণ' : 'General'}</option>
              {bundle.workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {pickLabel(lang, w.name_bn, w.name_en)}
                </option>
              ))}
            </select>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">{lang === 'bn' ? 'সব অবস্থা' : 'All Statuses'}</option>
            {activeTab === 'habits' && (
              <>
                <option value="active">{lang === 'bn' ? 'সক্রিয়' : 'Active'}</option>
                <option value="paused">{lang === 'bn' ? 'বিরত (Paused)' : 'Paused'}</option>
              </>
            )}
            {activeTab === 'routine' && (
              <>
                <option value="planned">Planned</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </>
            )}
            {activeTab === 'reviews' && (
              <>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </>
            )}
            {activeTab === 'goals' && (
              <>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="paused">Paused</option>
              </>
            )}
          </select>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-slate-500">
              {selectedIds.length} {lang === 'bn' ? 'নির্বাচিত' : 'selected'}
            </span>
            {activeTab === 'routine' && (
              <button
                type="button"
                onClick={async () => {
                  await onBulkUpdateRows('Routine_Blocks', selectedIds, { status: 'done' });
                  setSelectedIds([]);
                }}
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
              >
                {lang === 'bn' ? 'সব Done করুন' : 'Mark Done'}
              </button>
            )}
            {activeTab === 'goals' && (
              <button
                type="button"
                onClick={async () => {
                  await onBulkUpdateRows('Goals_Milestones', selectedIds, { status: 'completed' });
                  setSelectedIds([]);
                }}
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
              >
                {lang === 'bn' ? 'সব Completed করুন' : 'Mark Completed'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onBulkDeleteRows(sheetForTab[activeTab], selectedIds);
                setSelectedIds([]);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'বাল্ক ডিলিট' : 'Bulk Delete'}</span>
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: HABITS */}
      {activeTab === 'habits' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'দৈনিক হ্যাবিট ও ৭-দিনের স্ট্রিক' : 'Daily Habits & 7-Day Streak'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'প্রতিদিন টিক চিহ্ন দিয়ে আপনার ডিসিপ্লিন স্ট্রিক ধরে রাখুন।'
                  : 'Check off daily routines to build verifiable streaks.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetHabitForm();
                setShowHabitForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন হ্যাবিট' : 'Add Habit'}</span>
            </button>
          </div>

          {showHabitForm && (
            <form
              onSubmit={handleSaveHabit}
              className="mb-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'হ্যাবিটের নাম (বাংলা)' : 'Habit Title (Bangla)'}
                </label>
                <input
                  type="text"
                  value={habitBn}
                  onChange={(e) => setHabitBn(e.target.value)}
                  placeholder="যেমন: ফজরের পর ৩০ মিনিট পড়া"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'হ্যাবিটের নাম (English)' : 'Habit Title (English)'}
                </label>
                <input
                  type="text"
                  value={habitEn}
                  onChange={(e) => setHabitEn(e.target.value)}
                  placeholder="e.g., 30m Morning Reading"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'ডোমেইন' : 'Domain'}
                </label>
                <select
                  value={habitDomain}
                  onChange={(e) => setHabitDomain(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="general">{lang === 'bn' ? 'সাধারণ (General)' : 'General'}</option>
                  {bundle.workspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {pickLabel(lang, w.name_bn, w.name_en)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'ফ্রিকোয়েন্সি' : 'Frequency'}
                  </label>
                  <select
                    value={habitFreq}
                    onChange={(e) => setHabitFreq(e.target.value as 'daily' | 'weekly')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="daily">{lang === 'bn' ? 'দৈনিক' : 'Daily'}</option>
                    <option value="weekly">{lang === 'bn' ? 'সাপ্তাহিক' : 'Weekly'}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'লক্ষ্য/সপ্তাহ' : 'Days/Wk'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={habitTarget}
                    onChange={(e) => setHabitTarget(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={habitActive}
                      onChange={(e) => setHabitActive(e.target.checked)}
                    />
                    <span>{lang === 'bn' ? 'সক্রিয়' : 'Active'}</span>
                  </label>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={resetHabitForm}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {editingHabitId
                    ? lang === 'bn'
                      ? 'আপডেট সেভ করুন'
                      : 'Update Habit'
                    : lang === 'bn'
                      ? 'হ্যাবিট সংরক্ষণ করুন'
                      : 'Save Habit'}
                </button>
              </div>
            </form>
          )}

          {filteredHabits.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'কোনো হ্যাবিট পাওয়া যায়নি।'
                  : 'No matching habits found.'}
              </p>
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
                          filteredHabits.length > 0 &&
                          filteredHabits.every((h) => selectedIds.includes(h.id))
                        }
                        onChange={(e) =>
                          setSelectedIds(
                            e.target.checked ? filteredHabits.map((h) => h.id) : [],
                          )
                        }
                      />
                    </th>
                    <th className="py-2.5 pr-4">{lang === 'bn' ? 'হ্যাবিট' : 'Habit'}</th>
                    {last7Days.map((d) => (
                      <th key={d} className="px-2 py-2.5 text-center font-mono">
                        {d.slice(5)}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right">{lang === 'bn' ? 'স্ট্রিক' : 'Streak'}</th>
                    <th className="py-2.5 pl-2 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredHabits.map((habit) => {
                    const streak = computeStreak(habit.id);
                    const isPaused = String(habit.active) === 'false';
                    return (
                      <tr key={habit.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/50">
                        <td className="py-3 pr-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(habit.id)}
                            onChange={() => toggleSelect(habit.id)}
                          />
                        </td>
                        <td className="py-3 pr-4">
                          <p
                            className={`font-medium ${
                              isPaused
                                ? 'text-slate-400 line-through'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {pickLabel(lang, habit.title_bn, habit.title_en)}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {getDomainName(habit.domain_id)} · {habit.frequency}
                            {isPaused ? ' · Paused' : ''}
                          </p>
                        </td>
                        {last7Days.map((day) => {
                          const checked = Boolean(logLookup.get(`${habit.id}::${day}`));
                          return (
                            <td key={day} className="px-2 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => onToggleHabitLog(habit.id, day)}
                                aria-label={`Toggle ${habit.title_en} on ${day}`}
                                className="inline-flex items-center justify-center rounded-md p-1 transition hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                {checked ? (
                                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Circle className="h-5 w-5 text-slate-300 dark:text-slate-600" />
                                )}
                              </button>
                            </td>
                          );
                        })}
                        <td className="px-3 py-3 text-right font-mono text-xs font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                          {streak}d
                        </td>
                        <td className="py-3 pl-2 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEditHabit(habit)}
                            aria-label="Edit habit"
                            className="mr-1 rounded p-1.5 text-slate-400 hover:text-teal-700 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRow('Discipline_Habits', habit.id)}
                            aria-label="Delete habit"
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TIME BLOCKING ROUTINE */}
      {activeTab === 'routine' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'টাইম ব্লকিং ও দৈনিক রুটিন' : 'Daily Time Blocking Planner'}
              </h2>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                resetBlockForm();
                setShowBlockForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন সময় ব্লক' : 'Add Time Block'}</span>
            </button>
          </div>

          {showBlockForm && (
            <form
              onSubmit={handleSaveBlock}
              className="mb-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">
                  {lang === 'bn' ? 'কাজের শিরোনাম' : 'Block Title'}
                </label>
                <input
                  type="text"
                  required
                  value={blkTitle}
                  onChange={(e) => setBlkTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {lang === 'bn' ? 'তারিখ' : 'Date'}
                </label>
                <input
                  type="date"
                  value={blkDate}
                  onChange={(e) => setBlkDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {lang === 'bn' ? 'শুরুর সময়' : 'Start Time'}
                </label>
                <input
                  type="time"
                  value={blkStart}
                  onChange={(e) => setBlkStart(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {lang === 'bn' ? 'শেষের সময়' : 'End Time'}
                </label>
                <input
                  type="time"
                  value={blkEnd}
                  onChange={(e) => setBlkEnd(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {lang === 'bn' ? 'ডোমেইন' : 'Domain'}
                </label>
                <select
                  value={blkDomain}
                  onChange={(e) => setBlkDomain(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="general">{lang === 'bn' ? 'সাধারণ (General)' : 'General'}</option>
                  {bundle.workspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {pickLabel(lang, w.name_bn, w.name_en)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {lang === 'bn' ? 'গুরুত্ব (Priority)' : 'Priority'}
                </label>
                <select
                  value={blkPriority}
                  onChange={(e) => setBlkPriority(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {!priorityOptions.includes(blkPriority) && (
                    <option value={blkPriority}>{blkPriority}</option>
                  )}
                  {priorityOptions.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {lang === 'bn' ? 'অবস্থা (Status)' : 'Status'}
                </label>
                <select
                  value={blkStatus}
                  onChange={(e) =>
                    setBlkStatus(e.target.value as 'planned' | 'in_progress' | 'done')
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="planned">Planned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {lang === 'bn' ? 'নোট (ঐচ্ছিক)' : 'Notes (Optional)'}
                </label>
                <input
                  type="text"
                  value={blkNotes}
                  onChange={(e) => setBlkNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-3">
                <button
                  type="button"
                  onClick={resetBlockForm}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-slate-700 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  {editingBlockId
                    ? lang === 'bn'
                      ? 'আপডেট সেভ করুন'
                      : 'Update Block'
                    : lang === 'bn'
                      ? 'সংরক্ষণ করুন'
                      : 'Save Block'}
                </button>
              </div>
            </form>
          )}

          {filteredBlocks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? `${selectedDate} তারিখের জন্য কোনো সময় ব্লক নেই।`
                  : `No time blocks scheduled for ${selectedDate}.`}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredBlocks.map((blk) => (
                <div key={blk.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(blk.id)}
                      onChange={() => toggleSelect(blk.id)}
                    />
                    <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {blk.start_time} – {blk.end_time}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {blk.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {getDomainName(blk.domain_id)} · {blk.priority}
                        {blk.notes ? ` · ${blk.notes}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCycleBlockStatus(blk)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        blk.status === 'done'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : blk.status === 'in_progress'
                            ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {blk.status}
                    </button>
                    {onPushDateToCalendar && (
                      <button
                        type="button"
                        onClick={() =>
                          onPushDateToCalendar(
                            String(blk.block_date).slice(0, 10) || selectedDate,
                            `${blk.title} (${blk.start_time}–${blk.end_time})`,
                          )
                        }
                        title={lang === 'bn' ? 'Google Calendar-এ পাঠান' : 'Push to Google Calendar'}
                        className="rounded p-1.5 text-slate-400 hover:text-teal-700 cursor-pointer"
                      >
                        <CalendarPlus className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startEditBlock(blk)}
                      aria-label="Edit block"
                      className="rounded p-1.5 text-slate-400 hover:text-teal-700 cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRow('Routine_Blocks', blk.id)}
                      aria-label="Delete block"
                      className="rounded p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: WEEKLY & MONTHLY REVIEWS */}
      {activeTab === 'reviews' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'সাপ্তাহিক ও মাসিক রিভিউ জার্নাল' : 'Weekly & Monthly Review Journal'}
            </h2>
            <button
              type="button"
              onClick={() => {
                resetReviewForm();
                setShowReviewForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন রিভিউ লিখুন' : 'New Review'}</span>
            </button>
          </div>

          {showReviewForm && (
            <form
              onSubmit={handleSaveReview}
              className="mb-6 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'রিভিউ ধরন' : 'Period Type'}
                  </label>
                  <select
                    value={revType}
                    onChange={(e) => setRevType(e.target.value as 'weekly' | 'monthly')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="weekly">{lang === 'bn' ? 'সাপ্তাহিক' : 'Weekly'}</option>
                    <option value="monthly">{lang === 'bn' ? 'মাসিক' : 'Monthly'}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'সময়কাল লেবেল' : 'Period Label'}
                  </label>
                  <input
                    type="text"
                    required
                    value={revLabel}
                    onChange={(e) => setRevLabel(e.target.value)}
                    placeholder="e.g., 2026-W50 / Dec 2026"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'সন্তুষ্টি স্কোর (১-১০)' : 'Score (1-10)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={revMood}
                    onChange={(e) => setRevMood(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {lang === 'bn'
                    ? 'প্রধান অর্জন ও হাইলাইটস (@ মেনশন সাপোর্ট)'
                    : 'Key Highlights & Wins (@ mentions supported)'}
                </label>
                <RichNoteEditor
                  lang={lang}
                  value={revHighlights}
                  onChange={setRevHighlights}
                  candidates={candidates}
                  rows={3}
                  compact
                  onNavigate={onNavigate}
                  onPushDateToCalendar={onPushDateToCalendar}
                  contextTitle={revLabel}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'শিক্ষা (Lessons Learned)' : 'Lessons Learned'}
                  </label>
                  <RichNoteEditor
                    lang={lang}
                    value={revLessons}
                    onChange={setRevLessons}
                    candidates={candidates}
                    rows={3}
                    compact
                    onNavigate={onNavigate}
                    onPushDateToCalendar={onPushDateToCalendar}
                    contextTitle={revLabel}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'পরবর্তী উন্নতির ক্ষেত্র' : 'Next Improvements'}
                  </label>
                  <RichNoteEditor
                    lang={lang}
                    value={revImprovements}
                    onChange={setRevImprovements}
                    candidates={candidates}
                    rows={3}
                    compact
                    onNavigate={onNavigate}
                    onPushDateToCalendar={onPushDateToCalendar}
                    contextTitle={revLabel}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetReviewForm}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-slate-700 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  {editingReviewId
                    ? lang === 'bn'
                      ? 'আপডেট সেভ করুন'
                      : 'Update Review'
                    : lang === 'bn'
                      ? 'রিভিউ সেভ করুন'
                      : 'Save Review'}
                </button>
              </div>
            </form>
          )}

          {filteredReviews.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'এখনো কোনো সাপ্তাহিক বা মাসিক রিভিউ পাওয়া যায়নি।'
                  : 'No weekly or monthly reviews found.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(rev.id)}
                        onChange={() => toggleSelect(rev.id)}
                      />
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {rev.period_label}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {rev.period_type} · {lang === 'bn' ? 'স্কোর' : 'Score'}:{' '}
                          <span className="font-mono">{rev.mood_score}/10</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditReview(rev)}
                        aria-label="Edit review"
                        className="rounded p-1.5 text-slate-400 hover:text-teal-700 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRow('Reviews_Journal', rev.id)}
                        aria-label="Delete review"
                        className="rounded p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 text-xs text-slate-700 sm:grid-cols-3 dark:text-slate-300">
                    <div>
                      <p className="mb-1 font-semibold text-slate-900 dark:text-white">
                        {lang === 'bn' ? 'হাইলাইটস' : 'Highlights'}
                      </p>
                      <RichTextRenderer
                        lang={lang}
                        content={rev.highlights || ''}
                        candidates={candidates}
                        onNavigate={onNavigate}
                        onPushDateToCalendar={onPushDateToCalendar}
                        contextTitle={rev.period_label}
                      />
                    </div>
                    <div>
                      <p className="mb-1 font-semibold text-slate-900 dark:text-white">
                        {lang === 'bn' ? 'শিক্ষা' : 'Lessons'}
                      </p>
                      <RichTextRenderer
                        lang={lang}
                        content={rev.lessons || ''}
                        candidates={candidates}
                        onNavigate={onNavigate}
                        onPushDateToCalendar={onPushDateToCalendar}
                        contextTitle={rev.period_label}
                      />
                    </div>
                    <div>
                      <p className="mb-1 font-semibold text-slate-900 dark:text-white">
                        {lang === 'bn' ? 'পরবর্তী পদক্ষেপ' : 'Improvements'}
                      </p>
                      <RichTextRenderer
                        lang={lang}
                        content={rev.improvements || ''}
                        candidates={candidates}
                        onNavigate={onNavigate}
                        onPushDateToCalendar={onPushDateToCalendar}
                        contextTitle={rev.period_label}
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: GOALS & MILESTONES */}
      {activeTab === 'goals' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'গোল এবং মাইলস্টোন ট্র্যাকার' : 'Goals & Milestones Tracker'}
            </h2>
            <button
              type="button"
              onClick={() => {
                resetGoalForm();
                setShowGoalForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন গোল যোগ করুন' : 'Add Goal'}</span>
            </button>
          </div>

          {showGoalForm && (
            <form
              onSubmit={handleSaveGoal}
              className="mb-6 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'গোলের শিরোনাম' : 'Goal Title'}
                  </label>
                  <input
                    type="text"
                    required
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'ডোমেইন' : 'Domain'}
                  </label>
                  <select
                    value={goalDomain}
                    onChange={(e) => setGoalDomain(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="general">{lang === 'bn' ? 'সাধারণ (General)' : 'General'}</option>
                    {bundle.workspaces.map((w) => (
                      <option key={w.id} value={w.id}>
                        {pickLabel(lang, w.name_bn, w.name_en)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'টার্গেট তারিখ' : 'Target Date'}
                  </label>
                  <input
                    type="date"
                    value={goalDate}
                    onChange={(e) => setGoalDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'নোট' : 'Notes'}
                  </label>
                  <input
                    type="text"
                    value={goalNotes}
                    onChange={(e) => setGoalNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'অবস্থা' : 'Status'}
                  </label>
                  <select
                    value={goalStatus}
                    onChange={(e) =>
                      setGoalStatus(e.target.value as 'active' | 'completed' | 'paused')
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="paused">Paused</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {lang === 'bn'
                    ? 'মাইলস্টোন তালিকা (প্রতি লাইনে একটি করে লিখুন)'
                    : 'Milestones (one per line)'}
                </label>
                <textarea
                  rows={3}
                  value={goalMilestonesText}
                  onChange={(e) => setGoalMilestonesText(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'ধাপ ১: রিসার্চ সম্পন্ন\nধাপ ২: প্ল্যান চূড়ান্ত'
                      : 'Step 1: Complete research\nStep 2: Launch milestone'
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetGoalForm}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-slate-700 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  {editingGoalId
                    ? lang === 'bn'
                      ? 'আপডেট সেভ করুন'
                      : 'Update Goal'
                    : lang === 'bn'
                      ? 'গোল সংরক্ষণ করুন'
                      : 'Save Goal'}
                </button>
              </div>
            </form>
          )}

          {filteredGoals.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'এখনো কোনো গোল যোগ করা হয়নি।'
                  : 'No matching goals or milestones found.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredGoals.map((goal) => {
                let milestones: Array<{ id: string; text: string; done: boolean }> = [];
                try {
                  milestones = JSON.parse(goal.milestones_json || '[]');
                } catch {
                  milestones = [];
                }
                const pct = Number(goal.progress_percent) || 0;
                return (
                  <div
                    key={goal.id}
                    className="rounded-lg border border-slate-200 p-5 dark:border-slate-800"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={selectedIds.includes(goal.id)}
                          onChange={() => toggleSelect(goal.id)}
                        />
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            {goal.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {getDomainName(goal.domain_id)} ·{' '}
                            {goal.target_date ? `${String(goal.target_date).slice(0, 10)} · ` : ''}
                            {goal.status} · <span className="font-mono">{pct}%</span>
                          </p>
                          {goal.notes && (
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                              {goal.notes}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditGoal(goal)}
                          aria-label="Edit goal"
                          className="rounded p-1 text-slate-400 hover:text-teal-700 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRow('Goals_Milestones', goal.id)}
                          aria-label="Delete goal"
                          className="rounded p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="h-full w-full">
                        <rect x="0" y="0" width={pct} height="4" fill="#0f766e" />
                      </svg>
                    </div>

                    {milestones.length > 0 && (
                      <ul className="mt-4 space-y-2">
                        {milestones.map((ms) => (
                          <li key={ms.id}>
                            <button
                              type="button"
                              onClick={() => handleToggleMilestone(goal, ms.id)}
                              className="flex items-center gap-2 text-left text-xs cursor-pointer"
                            >
                              {ms.done ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                              ) : (
                                <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                              )}
                              <span
                                className={
                                  ms.done
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-700 dark:text-slate-300'
                                }
                              >
                                {ms.text}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
