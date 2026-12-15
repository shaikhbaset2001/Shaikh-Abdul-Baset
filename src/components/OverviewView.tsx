import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  GitBranch,
  Plus,
  Target,
  Wallet,
} from 'lucide-react';
import { pickLabel } from '../i18n/translations';
import { stripMentionMarkup } from '../lib/mentions';
import {
  convertCurrency,
  formatMoneyValue,
  getCurrencies,
  getLayoutPreferences,
} from '../lib/systemConfig';
import type { ActiveNavId, LifeOSBundle, LangMode } from '../types/lifeos';

interface OverviewViewProps {
  lang: LangMode;
  bundle: LifeOSBundle;
  displayCurrency: string;
  onNavigate: (nav: ActiveNavId) => void;
  onToggleHabitToday: (habitId: string) => void;
  onCreateWorkspace?: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  lang,
  bundle,
  displayCurrency,
  onNavigate,
  onToggleHabitToday,
  onCreateWorkspace,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);
  const currencies = getCurrencies(bundle.config);
  const layoutPrefs = getLayoutPreferences(bundle.config);

  const toDisplayCurrency = (amount: number, currency: string): number =>
    convertCurrency(amount, currency, displayCurrency, currencies);

  const formatMoney = (val: number): string =>
    formatMoneyValue(val, displayCurrency, currencies);

  // Habits today
  const activeHabits = bundle.habits.filter((h) => String(h.active) !== 'false');
  const todayLogMap = new Map<string, boolean>();
  for (const log of bundle.habitLogs) {
    if (String(log.log_date).slice(0, 10) === today && String(log.completed) === 'true') {
      todayLogMap.set(log.habit_id, true);
    }
  }
  const completedHabitsCount = activeHabits.filter((h) => todayLogMap.get(h.id)).length;

  // Routine blocks today
  const todayBlocks = bundle.routineBlocks
    .filter((b) => String(b.block_date).slice(0, 10) === today)
    .sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
  const doneBlocksCount = todayBlocks.filter((b) => b.status === 'done').length;

  // Active goals
  const activeGoals = bundle.goals.filter((g) => g.status !== 'completed');
  const avgGoalProgress =
    activeGoals.length > 0
      ? Math.round(
          activeGoals.reduce((sum, g) => sum + (Number(g.progress_percent) || 0), 0) /
            activeGoals.length,
        )
      : 0;

  // Net Liquid Balance across all active accounts
  const accountBalances = new Map<string, { balance: number; currency: string }>();
  for (const acc of bundle.accounts) {
    if (acc.status === 'archived') continue;
    accountBalances.set(acc.id, {
      balance: Number(acc.opening_balance) || 0,
      currency: acc.currency || 'BDT',
    });
  }
  for (const tx of bundle.ledger) {
    const amt = Number(tx.amount) || 0;
    const src = accountBalances.get(tx.account_id);
    if (src) {
      if (tx.tx_type === 'income') src.balance += amt;
      else if (tx.tx_type === 'expense') src.balance -= amt;
      else if (tx.tx_type === 'transfer') src.balance -= amt;
    }
    if (tx.tx_type === 'transfer' && tx.to_account_id) {
      const dst = accountBalances.get(tx.to_account_id);
      if (dst) dst.balance += amt;
    }
  }
  let totalLiquid = 0;
  accountBalances.forEach((v) => {
    totalLiquid += toDisplayCurrency(v.balance, v.currency);
  });

  // Monthly cashflow
  let monthIncome = 0;
  let monthExpense = 0;
  for (const tx of bundle.ledger) {
    if (!String(tx.tx_date).startsWith(currentMonth)) continue;
    const val = toDisplayCurrency(Number(tx.amount) || 0, tx.currency || 'BDT');
    if (tx.tx_type === 'income') monthIncome += val;
    if (tx.tx_type === 'expense') monthExpense += val;
  }

  const activeWorkspaces = bundle.workspaces.filter((w) => w.status !== 'deleted' && w.status !== 'archived');

  const kpisSection = (
    <div key="kpis" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{lang === 'bn' ? 'আজকের হ্যাবিট' : "Today's Habits"}</span>
            <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {completedHabitsCount} / {activeHabits.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('discipline')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
          >
            <span>{lang === 'bn' ? 'ডিসিপ্লিন দেখুন' : 'Open Discipline'}</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{lang === 'bn' ? 'আজকের টাইম ব্লক' : "Today's Time Blocks"}</span>
            <Clock className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {doneBlocksCount} / {todayBlocks.length}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{today}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{lang === 'bn' ? 'সক্রিয় লক্ষ্য (Goals)' : 'Active Goals'}</span>
            <Target className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {activeGoals.length}{' '}
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              ({avgGoalProgress}%)
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'গড় অগ্রগতি' : 'Average progress'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>
              {lang === 'bn' ? `মোট তরল ব্যালেন্স (${displayCurrency})` : `Liquid Balance (${displayCurrency})`}
            </span>
            <Wallet className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatMoney(totalLiquid)}
          </div>
          <p className="mt-2 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            +{formatMoney(monthIncome)} / -{formatMoney(monthExpense)} ({currentMonth})
          </p>
        </div>
      </div>
  );

  const todaySplitSection = (
    <div key="today_split" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'আজকের হ্যাবিট চেকলিস্ট' : "Today's Habit Checklist"}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('discipline')}
              className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
            >
              {lang === 'bn' ? 'সবগুলো পরিচালনা' : 'Manage'}
            </button>
          </div>

          {activeHabits.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'কোনো দৈনিক হ্যাবিট এখনো যোগ করা হয়নি।'
                  : 'No daily habits configured yet.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('discipline')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'প্রথম হ্যাবিট যোগ করুন' : 'Add First Habit'}</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {activeHabits.map((habit) => {
                const done = Boolean(todayLogMap.get(habit.id));
                return (
                  <li key={habit.id} className="flex items-center justify-between py-3">
                    <button
                      type="button"
                      onClick={() => onToggleHabitToday(habit.id)}
                      className="flex items-center gap-3 text-left cursor-pointer"
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-slate-300 dark:text-slate-600" />
                      )}
                      <span
                        className={`text-sm font-medium ${
                          done
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {pickLabel(lang, habit.title_bn, habit.title_en)}
                      </span>
                    </button>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {habit.frequency}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'আজকের সময় ব্লক' : "Today's Schedule"}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('discipline')}
              className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
            >
              {lang === 'bn' ? 'প্ল্যানার খুলুন' : 'Open Planner'}
            </button>
          </div>

          {todayBlocks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'আজকের জন্য কোনো টাইম ব্লক নির্ধারণ করা হয়নি।'
                  : 'No time blocks scheduled for today.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('discipline')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'সময় ব্লক যোগ করুন' : 'Schedule Time Block'}</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {todayBlocks.map((blk) => (
                <li key={blk.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {blk.title}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {blk.start_time} – {blk.end_time} · {blk.priority}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      blk.status === 'done'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : blk.status === 'in_progress'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {blk.status === 'done'
                      ? lang === 'bn'
                        ? 'সম্পন্ন'
                        : 'Done'
                      : blk.status === 'in_progress'
                        ? lang === 'bn'
                          ? 'চলমান'
                          : 'In Progress'
                        : lang === 'bn'
                          ? 'পরিকল্পিত'
                          : 'Planned'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
  );

  const workspacesSection = (
    <div key="workspaces" className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'জীবনের ডোমেইন ও বিজনেস ওয়ার্কস্পেসসমূহ'
              : 'Life Domains & Business Workspaces'}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {activeWorkspaces.length} {lang === 'bn' ? 'টি সক্রিয়' : 'active'}
          </span>
        </div>

        {activeWorkspaces.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center dark:border-slate-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'কোনো লাইফ ডোমেইন বা বিজনেস ওয়ার্কস্পেস এখনো যোগ করা হয়নি।'
                : 'No life domains or business workspaces added yet.'}
            </p>
            {onCreateWorkspace && (
              <button
                type="button"
                onClick={onCreateWorkspace}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {lang === 'bn' ? 'প্রথম ডোমেইন / সেকশন তৈরি করুন' : 'Create First Space'}
                </span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeWorkspaces.map((ws) => {
              const count = (bundle.domainRecords[ws.id] || []).length;
              const fieldCount = bundle.schemas.filter((s) => s.workspace_id === ws.id).length;
              const matchedGroup = (bundle.sidebarGroups || []).find(
                (g) => g.slug === ws.category || (ws.category === 'project' && g.slug === 'business'),
              );
              const groupLabel = matchedGroup
                ? pickLabel(lang, matchedGroup.name_bn, matchedGroup.name_en)
                : ws.category === 'life'
                  ? lang === 'bn'
                    ? 'লাইফ ডোমেইন'
                    : 'Life Domain'
                  : lang === 'bn'
                    ? 'বিজনেস / প্রজেক্ট'
                    : 'Business / Project';

              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => onNavigate(`ws:${ws.id}`)}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-4 text-left transition-colors hover:border-teal-600/50 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-teal-500/50 dark:hover:bg-slate-900 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {pickLabel(lang, ws.name_bn, ws.name_en)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {groupLabel} · <span className="font-mono tabular-nums">{count}</span>{' '}
                      {lang === 'bn' ? 'রেকর্ড' : 'records'} ·{' '}
                      <span className="font-mono tabular-nums">{fieldCount}</span>{' '}
                      {lang === 'bn' ? 'ফিল্ড' : 'fields'}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              );
            })}
          </div>
        )}
      </div>
  );

  const activePlans = (bundle.planNodes || [])
    .filter((n) => n.status !== 'done')
    .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'))
    .slice(0, 5);

  const pinnedNotes = (bundle.knowledgeNotes || [])
    .slice()
    .sort((a, b) => {
      const p = Number(String(b.pinned) === 'true') - Number(String(a.pinned) === 'true');
      if (p !== 0) return p;
      return String(b.updated_at || '').localeCompare(String(a.updated_at || ''));
    })
    .slice(0, 5);

  const plannerSummarySection = (
    <div key="planner_summary" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <GitBranch className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>{lang === 'bn' ? 'সক্রিয় ট্রি প্ল্যান ও মাইলস্টোন' : 'Active Tree Plans'}</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
          >
            {lang === 'bn' ? 'প্ল্যানার খুলুন' : 'Open Planner'}
          </button>
        </div>
        {activePlans.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'কোনো সক্রিয় ট্রি প্ল্যান নেই। প্ল্যানার ট্যাব থেকে নতুন ট্রি গোল তৈরি করুন।'
              : 'No active plan nodes yet. Create a hierarchical roadmap in Tree Planner.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {activePlans.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      p.workspace_id && p.workspace_id !== 'general'
                        ? `ws:${p.workspace_id}`
                        : 'planner',
                    )
                  }
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {p.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {p.node_type}
                    {p.due_date ? ` · ${p.due_date}` : ''}
                  </p>
                </button>
                <span className="font-mono text-xs font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                  {Number(p.progress_pct || 0)}%
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <FileText className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>{lang === 'bn' ? 'পিন ও সাম্প্রতিক স্মার্ট নোটস' : 'Pinned & Recent Smart Notes'}</span>
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
          >
            {lang === 'bn' ? 'সব নোট দেখুন' : 'All Notes'}
          </button>
        </div>
        {pinnedNotes.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'কোনো স্মার্ট নোট নেই। @ মেনশন দিয়ে আপনার প্রথম নোট লিখুন।'
              : 'No smart notes yet. Write a note with @ mentions in Tree Planner & Notes.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {pinnedNotes.map((n) => (
              <li key={n.id} className="py-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      n.workspace_id && n.workspace_id !== 'general'
                        ? `ws:${n.workspace_id}`
                        : 'planner',
                    )
                  }
                  className="block w-full text-left cursor-pointer"
                >
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {n.title || 'Untitled Note'}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {stripMentionMarkup(n.content || '').slice(0, 90) || n.category}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );

  const sectionsMap = {
    kpis: kpisSection,
    today_split: todaySplitSection,
    workspaces: workspacesSection,
  };

  return (
    <div className="space-y-8">
      {layoutPrefs.overviewSectionOrder.map((secId) => sectionsMap[secId])}
      {plannerSummarySection}
    </div>
  );
};
