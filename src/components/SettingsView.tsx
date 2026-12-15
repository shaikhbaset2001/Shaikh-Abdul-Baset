import React, { useEffect, useMemo, useState } from 'react';
import {
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Download,
  ExternalLink,
  FolderSync,
  HardDrive,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  callGas,
  clearStepUpToken,
  getStepUpRemainingSeconds,
  manageSecurityControl,
} from '../lib/api';
import {
  DEFAULT_ACCOUNT_TYPES,
  DEFAULT_DISCIPLINE_PRIORITIES,
  DEFAULT_FINANCE_CATEGORIES,
  getCurrencies,
  getInactivityTimeoutMinutes,
  getLayoutPreferences,
  getStringListConfig,
} from '../lib/systemConfig';
import { pickLabel } from '../i18n/translations';
import type {
  CoreNavId,
  CurrencyConfig,
  LangMode,
  LifeOSBundle,
  StorageAuditExtraTab,
  StorageAuditFolder,
  Workspace,
} from '../types/lifeos';
import { SetupAssistant } from './SetupAssistant';

export interface StepUpRequestOptions {
  title: string;
  description: string;
  actionLabel: string;
  confirmPhrase?: string;
  dangerMode?: boolean;
  onExecute: () => Promise<void> | void;
}

interface SettingsViewProps {
  lang: LangMode;
  bundle: LifeOSBundle;
  saving: boolean;
  hasPin: boolean;
  onRefresh: () => Promise<void>;
  onUpdateConfig: (updates: Record<string, string>) => Promise<boolean>;
  onRestoreWorkspace: (id: string) => Promise<boolean>;
  onPermanentDeleteWorkspace: (ws: Workspace) => void;
  onRequestStepUp: (opts: StepUpRequestOptions) => void;
  onLockNow: () => void;
  onChangeLangDefault: (l: LangMode) => void;
  onToast: (msg: string) => void;
}

type SettingsTab = 'general' | 'taxonomies' | 'archived' | 'diagnostics' | 'security' | 'backup';

function toCsvCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  bundle,
  saving,
  hasPin,
  onRefresh,
  onUpdateConfig,
  onRestoreWorkspace,
  onPermanentDeleteWorkspace,
  onRequestStepUp,
  onLockNow,
  onChangeLangDefault,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [stepUpSecs, setStepUpSecs] = useState(() => getStepUpRemainingSeconds());

  useEffect(() => {
    const id = setInterval(() => {
      setStepUpSecs(getStepUpRemainingSeconds());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // TAB 1: General & Layout
  const [appTitleBn, setAppTitleBn] = useState(bundle.config.app_title_bn || 'LifeOS কমান্ড');
  const [appTitleEn, setAppTitleEn] = useState(bundle.config.app_title_en || 'LifeOS Command');
  const [defaultLang, setDefaultLang] = useState<LangMode>(
    bundle.config.default_lang === 'en' ? 'en' : 'bn',
  );
  const [defaultCurrency, setDefaultCurrency] = useState(bundle.config.default_currency || 'BDT');
  const [timeoutMins, setTimeoutMins] = useState(
    String(getInactivityTimeoutMinutes(bundle.config)),
  );
  const [layoutPrefs, setLayoutPrefs] = useState(() => getLayoutPreferences(bundle.config));

  // TAB 2: Currencies & Taxonomies
  const [currencies, setCurrencies] = useState<CurrencyConfig[]>(() => getCurrencies(bundle.config));
  const [newCurrCode, setNewCurrCode] = useState('');
  const [newCurrSym, setNewCurrSym] = useState('');
  const [newCurrRate, setNewCurrRate] = useState('');

  const [financeCats, setFinanceCats] = useState<string[]>(() =>
    getStringListConfig(bundle.config, 'finance_categories_json', DEFAULT_FINANCE_CATEGORIES),
  );
  const [newCatInput, setNewCatInput] = useState('');

  const [accountTypes, setAccountTypes] = useState<string[]>(() =>
    getStringListConfig(bundle.config, 'account_types_json', DEFAULT_ACCOUNT_TYPES),
  );
  const [newAccTypeInput, setNewAccTypeInput] = useState('');

  const [priorities, setPriorities] = useState<string[]>(() =>
    getStringListConfig(bundle.config, 'discipline_priorities_json', DEFAULT_DISCIPLINE_PRIORITIES),
  );
  const [newPriorityInput, setNewPriorityInput] = useState('');

  // TAB 4: Drive & Sheet Diagnostics
  const [scanning, setScanning] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [driveFolders, setDriveFolders] = useState<StorageAuditFolder[] | null>(null);
  const [extraTabs, setExtraTabs] = useState<StorageAuditExtraTab[]>([]);
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([]);

  // TAB 5: Security & PIN
  const [pinPassword, setPinPassword] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinSaving, setPinSaving] = useState(false);
  const [pinMsg, setPinMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditFilter, setAuditFilter] = useState('all');

  // TAB 6: Backup CSV selector
  const [csvModule, setCsvModule] = useState('Finance_Ledger');

  const archivedWorkspaces = useMemo(
    () => bundle.workspaces.filter((w) => w.status === 'archived'),
    [bundle.workspaces],
  );

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return (bundle.auditLogs || []).filter((log) => {
      if (auditFilter !== 'all' && log.status !== auditFilter) return false;
      if (!q) return true;
      return (
        String(log.event_type).toLowerCase().includes(q) ||
        String(log.target).toLowerCase().includes(q) ||
        String(log.details).toLowerCase().includes(q) ||
        String(log.ip_address).toLowerCase().includes(q)
      );
    });
  }, [bundle.auditLogs, auditSearch, auditFilter]);

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    return copy;
  };

  const navLabel = (id: CoreNavId): string => {
    const labels: Record<CoreNavId, { bn: string; en: string }> = {
      overview: { bn: 'ওভারভিউ', en: 'Overview' },
      planner: { bn: 'ট্রি প্ল্যানার ও নোটস', en: 'Tree Planner & Notes' },
      discipline: { bn: 'ডিসিপ্লিন ও রুটিন', en: 'Discipline & Routine' },
      finance: { bn: 'অর্থনীতি ও হিসাব', en: 'Finance & Accounts' },
      media: { bn: 'ড্রাইভ মিডিয়া ভল্ট', en: 'Drive Media Vault' },
      google_hub: { bn: 'গুগল ওয়ার্কস্পেস হাব', en: 'Google Workspace Hub' },
      public_hub: { bn: 'পাবলিক ও সোশ্যাল হাব', en: 'Public & Social Hub' },
      settings: { bn: 'সিস্টেম সেটিংস', en: 'System Settings' },
    };
    return lang === 'bn' ? labels[id].bn : labels[id].en;
  };

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    onRequestStepUp({
      title: lang === 'bn' ? 'সিস্টেম সেটিংস আপডেট করুন' : 'Update System Settings',
      description:
        lang === 'bn'
          ? 'অ্যাপের নাম, ডিফল্ট ভাষা, লগআউট সময় এবং নেভিগেশন লেআউট আপডেট করতে যাচাই প্রয়োজন।'
          : 'Verify your credentials to update branding, language, session timeout, and navigation layout.',
      actionLabel: 'update_general_settings',
      onExecute: async () => {
        const ok = await onUpdateConfig({
          app_title_bn: appTitleBn.trim() || 'LifeOS কমান্ড',
          app_title_en: appTitleEn.trim() || 'LifeOS Command',
          default_lang: defaultLang,
          default_currency: defaultCurrency,
          inactivity_timeout_mins: String(Math.max(1, Math.min(240, Number(timeoutMins) || 15))),
          layout_preferences_json: JSON.stringify(layoutPrefs),
        });
        if (ok) {
          onChangeLangDefault(defaultLang);
        }
      },
    });
  };

  const handleSaveTaxonomies = () => {
    const usdItem = currencies.find((c) => c.code === 'USD');
    onRequestStepUp({
      title: lang === 'bn' ? 'মুদ্রা ও ক্যাটাগরি সেভ করুন' : 'Save Currencies & Categories',
      description:
        lang === 'bn'
          ? 'মাল্টি-কারেন্সি এক্সচেঞ্জ রেট ও কাস্টম ক্যাটাগরি আপডেট করতে যাচাই প্রয়োজন।'
          : 'Verify credentials to save multi-currency rates and custom system taxonomies.',
      actionLabel: 'update_taxonomies',
      onExecute: async () => {
        await onUpdateConfig({
          currencies_json: JSON.stringify(currencies),
          usd_to_bdt_rate: String(usdItem ? usdItem.rateToBdt : bundle.config.usd_to_bdt_rate || 120),
          finance_categories_json: JSON.stringify(financeCats),
          account_types_json: JSON.stringify(accountTypes),
          discipline_priorities_json: JSON.stringify(priorities),
        });
      },
    });
  };

  const handleAddCurrency = () => {
    const code = newCurrCode.trim().toUpperCase();
    const rate = Number(newCurrRate);
    if (!code || !Number.isFinite(rate) || rate <= 0) return;
    if (currencies.some((c) => c.code === code)) return;
    setCurrencies([
      ...currencies,
      { code, symbol: newCurrSym.trim() || code, rateToBdt: rate },
    ]);
    setNewCurrCode('');
    setNewCurrSym('');
    setNewCurrRate('');
  };

  const handleScanStorage = async () => {
    setScanning(true);
    setSelectedFolderIds([]);
    try {
      const res = await callGas<{
        driveFolders?: StorageAuditFolder[];
        extraTabs?: StorageAuditExtraTab[];
      }>('auditStorage');
      if (res.ok) {
        setDriveFolders((res.driveFolders as StorageAuditFolder[]) || []);
        setExtraTabs((res.extraTabs as StorageAuditExtraTab[]) || []);
      } else {
        onToast(res.error || 'Storage audit failed');
      }
    } finally {
      setScanning(false);
    }
  };

  const handleSyncMismatchFolder = (folder: StorageAuditFolder) => {
    onRequestStepUp({
      title: lang === 'bn' ? 'ড্রাইভ ফোল্ডার রিনেম সিংক' : 'Sync Drive Folder Name',
      description:
        lang === 'bn'
          ? `"${folder.folderName}" ফোল্ডারটি রিনেম করে "${folder.matchedWorkspaceName}" করা হবে।`
          : `Rename Drive folder "${folder.folderName}" to match "${folder.matchedWorkspaceName}".`,
      actionLabel: 'sync_drive_folder_name',
      onExecute: async () => {
        const res = await callGas('cleanupDriveFolders', {
          operations: [
            {
              action: 'rename_sync',
              folderId: folder.folderId,
              workspaceId: folder.matchedWorkspaceId,
            },
          ],
        });
        if (res.ok) {
          onToast(lang === 'bn' ? 'ড্রাইভ ফোল্ডার সিংক হয়েছে' : 'Drive folder renamed');
          await handleScanStorage();
        }
      },
    });
  };

  const handleTrashSelectedOrphans = () => {
    if (selectedFolderIds.length === 0) return;
    onRequestStepUp({
      title: lang === 'bn' ? 'অব্যবহৃত ড্রাইভ ফোল্ডার ট্র্যাশে পাঠান' : 'Trash Unused Drive Folders',
      description:
        lang === 'bn'
          ? `${selectedFolderIds.length}টি অব্যবহৃত ফোল্ডার Google Drive-এর Trash-এ পাঠানো হবে।`
          : `Move ${selectedFolderIds.length} selected orphaned folder(s) to Google Drive Trash.`,
      actionLabel: 'cleanup_orphan_drive_folders',
      confirmPhrase: 'DELETE',
      dangerMode: true,
      onExecute: async () => {
        setCleaning(true);
        try {
          const ops = selectedFolderIds.map((folderId) => ({ action: 'trash', folderId }));
          const res = await callGas('cleanupDriveFolders', { operations: ops });
          if (res.ok) {
            onToast(
              lang === 'bn'
                ? 'নির্বাচিত অব্যবহৃত ফোল্ডার ড্রাইভ ট্র্যাশে পাঠানো হয়েছে'
                : 'Selected unused folders moved to Drive Trash',
            );
            await handleScanStorage();
          }
        } finally {
          setCleaning(false);
        }
      },
    });
  };

  const handleDeleteExtraTab = (tabName: string) => {
    onRequestStepUp({
      title: lang === 'bn' ? 'অব্যবহৃত শিট ট্যাব ডিলিট' : 'Delete Extra Sheet Tab',
      description:
        lang === 'bn'
          ? `Google Sheet থেকে "${tabName}" ট্যাবটি স্থায়ীভাবে মুছে ফেলা হবে।`
          : `Permanently delete sheet tab "${tabName}" from your Google Spreadsheet.`,
      actionLabel: `delete_tab_${tabName}`,
      confirmPhrase: tabName,
      dangerMode: true,
      onExecute: async () => {
        const res = await callGas('cleanupDriveFolders', {
          operations: [{ action: 'delete_tab', tabName }],
        });
        if (res.ok) {
          onToast(lang === 'bn' ? 'শিট ট্যাব ডিলিট হয়েছে' : 'Sheet tab deleted');
          await handleScanStorage();
        }
      },
    });
  };

  const handleSetOrRotatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    setPinSaving(true);
    try {
      const res = await manageSecurityControl({
        action: 'setPin',
        password: pinPassword,
        currentPin: hasPin ? currentPin : undefined,
        newPin,
      });
      if (!res.ok) {
        setPinMsg({ ok: false, text: res.error || 'Failed to set PIN' });
        return;
      }
      setPinPassword('');
      setCurrentPin('');
      setNewPin('');
      setPinMsg({
        ok: true,
        text: lang === 'bn' ? '৬-ডিজিট সিকিউরিটি পিন সংরক্ষিত হয়েছে।' : '6-digit Security PIN saved.',
      });
      await onRefresh();
    } finally {
      setPinSaving(false);
    }
  };

  const handleRemovePin = async () => {
    setPinMsg(null);
    setPinSaving(true);
    try {
      const res = await manageSecurityControl({
        action: 'removePin',
        password: pinPassword,
        currentPin,
      });
      if (!res.ok) {
        setPinMsg({ ok: false, text: res.error || 'Failed to remove PIN' });
        return;
      }
      setPinPassword('');
      setCurrentPin('');
      setNewPin('');
      setPinMsg({
        ok: true,
        text: lang === 'bn' ? 'সিকিউরিটি পিন অপসারণ করা হয়েছে।' : 'Security PIN removed.',
      });
      await onRefresh();
    } finally {
      setPinSaving(false);
    }
  };

  const handleKillSwitch = () => {
    onRequestStepUp({
      title: lang === 'bn' ? 'সব সক্রিয় সেশন বাতিল (Kill-Switch)' : 'Revoke All Active Sessions',
      description:
        lang === 'bn'
          ? 'এটি কার্যকর করলে বর্তমানে লগইন থাকা সব ব্রাউজার ও ডিভাইসের সেশন তাৎক্ষণিকভাবে বাতিল হয়ে যাবে।'
          : 'This immediately invalidates all active session and step-up tokens across every browser and device.',
      actionLabel: 'revoke_all_sessions',
      confirmPhrase: 'REVOKE',
      dangerMode: true,
      onExecute: async () => {
        const res = await manageSecurityControl({ action: 'revokeAllSessions' });
        if (res.ok) {
          onLockNow();
        } else {
          onToast(res.error || 'Failed to revoke sessions');
        }
      },
    });
  };

  const handleExportJson = () => {
    onRequestStepUp({
      title: lang === 'bn' ? 'সম্পূর্ণ JSON ব্যাকআপ ডাউনলোড' : 'Download Full JSON Backup',
      description:
        lang === 'bn'
          ? 'আপনার সম্পূর্ণ ডেটাবেস ব্যাকআপ ডাউনলোড করতে সিকিউরিটি ভেরিফিকেশন সম্পন্ন করুন।'
          : 'Verify credentials to authorize and audit-log full JSON backup download.',
      actionLabel: 'export_json_backup',
      onExecute: async () => {
        const auth = await manageSecurityControl({
          action: 'authorizeExport',
          exportKind: 'full_json_bundle',
        });
        if (!auth.ok) {
          onToast(auth.error || 'Export authorization failed');
          return;
        }
        const exportObj = {
          exportedAt: new Date().toISOString(),
          schemaVersion: bundle.config.schema_version || '2.3.0',
          ...bundle,
        };
        const dateStr = new Date().toISOString().slice(0, 10);
        downloadTextFile(
          `LifeOS_Backup_${dateStr}.json`,
          JSON.stringify(exportObj, null, 2),
          'application/json;charset=utf-8',
        );
        await onRefresh();
      },
    });
  };

  const handleExportCsv = () => {
    onRequestStepUp({
      title: lang === 'bn' ? `CSV এক্সপোর্ট (${csvModule})` : `Export CSV (${csvModule})`,
      description:
        lang === 'bn'
          ? 'নির্বাচিত মডিউলের ডেটা CSV ফরম্যাটে ডাউনলোড করতে যাচাই করুন।'
          : 'Verify credentials to download CSV export.',
      actionLabel: `export_csv_${csvModule}`,
      onExecute: async () => {
        const auth = await manageSecurityControl({
          action: 'authorizeExport',
          exportKind: `csv_${csvModule}`,
        });
        if (!auth.ok) {
          onToast(auth.error || 'Export authorization failed');
          return;
        }

        let rows: Array<Record<string, unknown>> = [];
        if (csvModule === 'Finance_Ledger') rows = bundle.ledger as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Finance_Accounts') rows = bundle.accounts as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Finance_Budgets') rows = bundle.budgets as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Finance_Portfolio') rows = bundle.portfolio as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Discipline_Habits') rows = bundle.habits as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Routine_Blocks') rows = bundle.routineBlocks as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Reviews_Journal') rows = bundle.reviews as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Goals_Milestones') rows = bundle.goals as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Plan_Nodes') rows = (bundle.planNodes || []) as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Knowledge_Notes') rows = (bundle.knowledgeNotes || []) as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Contacts_Directory') rows = (bundle.contacts || []) as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Media_Index') rows = bundle.media as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Public_Projects') rows = bundle.publicProjects as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Public_Experience') rows = bundle.publicExperience as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Writings') rows = bundle.writings as unknown as Array<Record<string, unknown>>;
        else if (csvModule === 'Social_Drafts') rows = bundle.socialDrafts as unknown as Array<Record<string, unknown>>;
        else if (csvModule.startsWith('ws:')) {
          const wsId = csvModule.slice(3);
          rows = (bundle.domainRecords[wsId] || []) as Array<Record<string, unknown>>;
        }

        const headerSet = new Set<string>();
        for (const r of rows) {
          Object.keys(r).forEach((k) => headerSet.add(k));
        }
        const headers = Array.from(headerSet);
        const lines = [
          headers.map(toCsvCell).join(','),
          ...rows.map((r) => headers.map((h) => toCsvCell(r[h])).join(',')),
        ];
        const dateStr = new Date().toISOString().slice(0, 10);
        downloadTextFile(
          `LifeOS_${csvModule.replace('ws:', '')}_${dateStr}.csv`,
          lines.join('\n'),
          'text/csv;charset=utf-8',
        );
        await onRefresh();
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* System Control Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'সিস্টেম কমান্ড ও সেটিংস সেন্টার' : 'System Command & Settings Center'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Schema <span className="font-mono">{bundle.config.schema_version || '2.3.0'}</span> ·{' '}
            {hasPin
              ? lang === 'bn'
                ? '৬-ডিজিট পিন সক্রিয়'
                : '6-Digit PIN Enabled'
              : lang === 'bn'
                ? 'পিন সেট করা হয়নি'
                : 'PIN Not Set'}{' '}
            ·{' '}
            {stepUpSecs > 0 ? (
              <span className="font-mono text-emerald-700 dark:text-emerald-400">
                {lang === 'bn' ? `অ্যাডমিন আনলকড (${stepUpSecs}s)` : `Elevated (${stepUpSecs}s)`}
              </span>
            ) : (
              <span>{lang === 'bn' ? 'সুরক্ষিত (Step-Up Lock)' : 'Step-Up Protected'}</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stepUpSecs > 0 ? (
            <button
              type="button"
              onClick={() => {
                clearStepUpToken();
                setStepUpSecs(0);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300 whitespace-nowrap cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'এলিভেশন লক করুন' : 'Lock Elevation'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onRequestStepUp({
                  title: lang === 'bn' ? 'অ্যাডমিন এলিভেশন আনলক' : 'Unlock Elevated Controls',
                  description:
                    lang === 'bn'
                      ? 'আগামী ৫ মিনিটের জন্য সেটিংস, স্কিমা ও সুরক্ষিত কাজের অ্যাক্সেস আনলক করুন।'
                      : 'Unlock elevated controls for 5 minutes.',
                  actionLabel: 'manual_step_up_unlock',
                  onExecute: () => {
                    setStepUpSecs(getStepUpRemainingSeconds());
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Unlock className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? '৫ মি. আনলক' : 'Unlock (5m)'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowCodeModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <Terminal className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>{lang === 'bn' ? 'Code.gs গাইড' : 'Code.gs Guide'}</span>
          </button>

          <button
            type="button"
            onClick={onLockNow}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 whitespace-nowrap cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'স্ক্রিন লক' : 'Lock Screen'}</span>
          </button>
        </div>
      </div>

      {/* Settings Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            { id: 'general', bn: 'সাধারণ ও লেআউট', en: 'General & Layout' },
            { id: 'taxonomies', bn: 'মুদ্রা ও ক্যাটাগরি', en: 'Currencies & Categories' },
            {
              id: 'archived',
              bn: `আর্কাইভড (${archivedWorkspaces.length})`,
              en: `Archived (${archivedWorkspaces.length})`,
            },
            { id: 'diagnostics', bn: 'ড্রাইভ ও শিট সিংক', en: 'Drive & Sheet Sync' },
            { id: 'security', bn: 'সিকিউরিটি, পিন ও অডিট', en: 'Security & Audit Log' },
            { id: 'backup', bn: 'ব্যাকআপ (JSON / CSV)', en: 'Backup & Export' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {lang === 'bn' ? tab.bn : tab.en}
          </button>
        ))}
      </div>

      {/* TAB 1: GENERAL & DYNAMIC LAYOUT */}
      {activeTab === 'general' && (
        <form
          onSubmit={handleSaveGeneral}
          className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'অ্যাপের নাম (বাংলা)' : 'App Title (Bangla)'}
              </label>
              <input
                type="text"
                value={appTitleBn}
                onChange={(e) => setAppTitleBn(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'অ্যাপের নাম (English)' : 'App Title (English)'}
              </label>
              <input
                type="text"
                value={appTitleEn}
                onChange={(e) => setAppTitleEn(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ডিফল্ট ভাষা' : 'Default Language'}
              </label>
              <select
                value={defaultLang}
                onChange={(e) => setDefaultLang(e.target.value as LangMode)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="bn">বাংলা (Bangla)</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ডিফল্ট মুদ্রা' : 'Default Currency'}
              </label>
              <select
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'অটো লগআউট সময় (মিনিট)' : 'Inactivity Auto-Logout (Minutes)'}
              </label>
              <input
                type="number"
                min={1}
                max={240}
                value={timeoutMins}
                onChange={(e) => setTimeoutMins(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 md:grid-cols-2 dark:border-slate-800">
            <div>
              <h3 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'সাইডবার মডিউল অর্ডার' : 'Sidebar Navigation Order'}
              </h3>
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {layoutPrefs.coreNavOrder.map((navId, idx) => (
                  <div key={navId} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {navLabel(navId)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setLayoutPrefs({
                            ...layoutPrefs,
                            coreNavOrder: moveItem(layoutPrefs.coreNavOrder, idx, -1),
                          })
                        }
                        className="rounded p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === layoutPrefs.coreNavOrder.length - 1}
                        onClick={() =>
                          setLayoutPrefs({
                            ...layoutPrefs,
                            coreNavOrder: moveItem(layoutPrefs.coreNavOrder, idx, 1),
                          })
                        }
                        className="rounded p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ওভারভিউ সেকশন অর্ডার' : 'Overview Section Order'}
              </h3>
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {layoutPrefs.overviewSectionOrder.map((secId, idx) => (
                  <div key={secId} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {secId === 'kpis'
                        ? lang === 'bn'
                          ? 'প্রধান KPI কার্ড'
                          : 'Top KPI Cards'
                        : secId === 'today_split'
                          ? lang === 'bn'
                            ? 'আজকের হ্যাবিট ও রুটিন'
                            : "Today's Habits & Schedule"
                          : lang === 'bn'
                            ? 'ডোমেইন ও বিজনেস ডিরেক্টরি'
                            : 'Workspaces Directory'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setLayoutPrefs({
                            ...layoutPrefs,
                            overviewSectionOrder: moveItem(layoutPrefs.overviewSectionOrder, idx, -1),
                          })
                        }
                        className="rounded p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === layoutPrefs.overviewSectionOrder.length - 1}
                        onClick={() =>
                          setLayoutPrefs({
                            ...layoutPrefs,
                            overviewSectionOrder: moveItem(layoutPrefs.overviewSectionOrder, idx, 1),
                          })
                        }
                        className="rounded p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 cursor-pointer"
            >
              {lang === 'bn' ? 'সেটিংস সংরক্ষণ করুন' : 'Save General & Layout'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: CURRENCIES & DYNAMIC TAXONOMIES */}
      {activeTab === 'taxonomies' && (
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'মাল্টি-কারেন্সি ও এক্সচেঞ্জ রেট (BDT ভিত্তি)' : 'Multi-Currency & Exchange Rates (Base BDT)'}
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Symbol</th>
                    <th className="py-2 pr-3">1 Unit = ? BDT</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {currencies.map((c, idx) => (
                    <tr key={c.code}>
                      <td className="py-2 pr-3 font-mono font-semibold">{c.code}</td>
                      <td className="py-2 pr-3">
                        <input
                          type="text"
                          value={c.symbol}
                          onChange={(e) => {
                            const next = [...currencies];
                            next[idx] = { ...c, symbol: e.target.value };
                            setCurrencies(next);
                          }}
                          className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                        />
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          type="number"
                          step="0.01"
                          disabled={c.code === 'BDT'}
                          value={c.rateToBdt}
                          onChange={(e) => {
                            const next = [...currencies];
                            next[idx] = { ...c, rateToBdt: Number(e.target.value) || 1 };
                            setCurrencies(next);
                          }}
                          className="w-28 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </td>
                      <td className="py-2 text-right">
                        {c.code !== 'BDT' && c.code !== 'USD' && (
                          <button
                            type="button"
                            onClick={() => setCurrencies(currencies.filter((x) => x.code !== c.code))}
                            className="rounded p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="EUR / SAR / GBP"
                value={newCurrCode}
                onChange={(e) => setNewCurrCode(e.target.value.toUpperCase())}
                className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                placeholder="Symbol (€)"
                value={newCurrSym}
                onChange={(e) => setNewCurrSym(e.target.value)}
                className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Rate in BDT"
                value={newCurrRate}
                onChange={(e) => setNewCurrRate(e.target.value)}
                className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="button"
                onClick={handleAddCurrency}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'মুদ্রা যোগ' : 'Add Currency'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 md:grid-cols-3 dark:border-slate-800">
            {/* Finance Categories */}
            <div>
              <h4 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ফাইন্যান্স ক্যাটাগরি' : 'Finance Categories'}
              </h4>
              <div className="mb-2 flex gap-1.5">
                <input
                  type="text"
                  value={newCatInput}
                  onChange={(e) => setNewCatInput(e.target.value)}
                  placeholder={lang === 'bn' ? 'নতুন ক্যাটাগরি' : 'New category'}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = newCatInput.trim();
                    if (v && !financeCats.includes(v)) {
                      setFinanceCats([...financeCats, v]);
                      setNewCatInput('');
                    }
                  }}
                  className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                >
                  +
                </button>
              </div>
              <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-xs dark:divide-slate-800 dark:border-slate-800">
                {financeCats.map((cat) => (
                  <li key={cat} className="flex items-center justify-between px-3 py-1.5">
                    <span>{cat}</span>
                    <button
                      type="button"
                      onClick={() => setFinanceCats(financeCats.filter((x) => x !== cat))}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Account Types */}
            <div>
              <h4 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'অ্যাকাউন্টের ধরন' : 'Account Types'}
              </h4>
              <div className="mb-2 flex gap-1.5">
                <input
                  type="text"
                  value={newAccTypeInput}
                  onChange={(e) => setNewAccTypeInput(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: crypto_wallet' : 'New account type'}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = newAccTypeInput.trim();
                    if (v && !accountTypes.includes(v)) {
                      setAccountTypes([...accountTypes, v]);
                      setNewAccTypeInput('');
                    }
                  }}
                  className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                >
                  +
                </button>
              </div>
              <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-xs dark:divide-slate-800 dark:border-slate-800">
                {accountTypes.map((tp) => (
                  <li key={tp} className="flex items-center justify-between px-3 py-1.5">
                    <span className="font-mono">{tp}</span>
                    <button
                      type="button"
                      onClick={() => setAccountTypes(accountTypes.filter((x) => x !== tp))}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Discipline Priorities */}
            <div>
              <h4 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'রুটিন প্রায়োরিটি লেভেল' : 'Discipline Priorities'}
              </h4>
              <div className="mb-2 flex gap-1.5">
                <input
                  type="text"
                  value={newPriorityInput}
                  onChange={(e) => setNewPriorityInput(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: critical' : 'New priority'}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = newPriorityInput.trim();
                    if (v && !priorities.includes(v)) {
                      setPriorities([...priorities, v]);
                      setNewPriorityInput('');
                    }
                  }}
                  className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                >
                  +
                </button>
              </div>
              <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-xs dark:divide-slate-800 dark:border-slate-800">
                {priorities.map((pr) => (
                  <li key={pr} className="flex items-center justify-between px-3 py-1.5">
                    <span>{pr}</span>
                    <button
                      type="button"
                      onClick={() => setPriorities(priorities.filter((x) => x !== pr))}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveTaxonomies}
              disabled={saving}
              className="rounded-lg bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 cursor-pointer"
            >
              {lang === 'bn' ? 'মুদ্রা ও ক্যাটাগরি সংরক্ষণ করুন' : 'Save Taxonomies & Currencies'}
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: ARCHIVED WORKSPACES (RESTORE OR PERMANENT DELETE) */}
      {activeTab === 'archived' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'আর্কাইভ করা ডোমেইন ও ওয়ার্কস্পেস' : 'Archived Domains & Workspaces'}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'আর্কাইভ করা সেকশনগুলোর গুগল শিট ও ড্রাইভ ফোল্ডার নিরাপদ থাকে। এখান থেকে রিস্টোর অথবা স্টেপ-আপ যাচাইসহ স্থায়ীভাবে মুছে ফেলতে পারবেন।'
              : 'Archived spaces keep their Google Sheet tab and Drive folder intact. Restore them or permanently purge with step-up verification.'}
          </p>

          {archivedWorkspaces.length === 0 ? (
            <div className="mt-5 rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {lang === 'bn' ? 'কোনো আর্কাইভড ডোমেইন নেই।' : 'No archived workspaces.'}
            </div>
          ) : (
            <div className="mt-5 divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {archivedWorkspaces.map((ws) => (
                <div key={ws.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {pickLabel(lang, ws.name_bn, ws.name_en)}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                      Tab: {ws.sheet_tab} · Group: {ws.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => onRestoreWorkspace(ws.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5 text-teal-600" />
                      <span>{lang === 'bn' ? 'রিস্টোর করুন' : 'Restore'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => onPermanentDeleteWorkspace(ws)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{lang === 'bn' ? 'স্থায়ী ডিলিট' : 'Permanent Delete'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DRIVE & SHEET SYNC DIAGNOSTICS */}
      {activeTab === 'diagnostics' && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? 'Google Drive ও Google Sheet হেলথ ও ক্লিনআপ টুল'
                  : 'Google Drive & Sheet Audit & Orphan Cleanup'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'ড্রাইভের Life_Domains, Businesses ও Workspaces ফোল্ডার স্ক্যান করে পুরোনো বা অব্যবহৃত ফোল্ডার ট্র্যাশ করুন বা নাম সিংক করুন।'
                  : 'Scan Drive folders and Sheet tabs to find orphaned, mismatched, or leftover folders and clean them safely.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleScanStorage}
              disabled={scanning}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
              <span>
                {scanning
                  ? lang === 'bn'
                    ? 'স্ক্যান হচ্ছে...'
                    : 'Scanning...'
                  : lang === 'bn'
                    ? 'ড্রাইভ ও শিট স্ক্যান করুন'
                    : 'Scan Drive & Sheet'}
              </span>
            </button>
          </div>

          {driveFolders === null ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <HardDrive className="mx-auto mb-2 h-6 w-6 text-slate-400" />
              {lang === 'bn'
                ? 'ড্রাইভ ফোল্ডার অবস্থা দেখতে ওপরের "ড্রাইভ ও শিট স্ক্যান করুন" বাটনে ক্লিক করুন।'
                : 'Click "Scan Drive & Sheet" above to inspect folder linkage inside LifeOS_Master_Storage.'}
            </div>
          ) : (
            <>
              {selectedFolderIds.length > 0 && (
                <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs dark:border-red-900/50 dark:bg-red-950/40">
                  <span className="font-medium text-red-800 dark:text-red-200">
                    {selectedFolderIds.length}{' '}
                    {lang === 'bn' ? 'টি ফোল্ডার নির্বাচিত' : 'folder(s) selected'}
                  </span>
                  <button
                    type="button"
                    disabled={cleaning}
                    onClick={handleTrashSelectedOrphans}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {lang === 'bn'
                        ? 'নির্বাচিত ফোল্ডার ট্র্যাশে পাঠান'
                        : 'Move Selected to Drive Trash'}
                    </span>
                  </button>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-2 w-8">Sel</th>
                      <th className="py-2 pr-3">{lang === 'bn' ? 'ড্রাইভ ফোল্ডার' : 'Drive Folder'}</th>
                      <th className="py-2 pr-3">{lang === 'bn' ? 'গ্রুপ ফোল্ডার' : 'Parent'}</th>
                      <th className="py-2 pr-3">{lang === 'bn' ? 'ফাইল' : 'Files'}</th>
                      <th className="py-2 pr-3">{lang === 'bn' ? 'অবস্থা' : 'Sync Status'}</th>
                      <th className="py-2 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {driveFolders.map((f) => {
                      const isOrphanOrArchived = f.status === 'orphan';
                      const checked = selectedFolderIds.includes(f.folderId);
                      return (
                        <tr key={f.folderId} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/50">
                          <td className="py-2.5 pr-2">
                            {isOrphanOrArchived && (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setSelectedFolderIds(
                                    e.target.checked
                                      ? [...selectedFolderIds, f.folderId]
                                      : selectedFolderIds.filter((id) => id !== f.folderId),
                                  )
                                }
                              />
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">
                            {f.folderName}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-slate-500">{f.parentGroup}</td>
                          <td className="py-2.5 pr-3 font-mono tabular-nums">{f.fileCount}</td>
                          <td className="py-2.5 pr-3">
                            {f.status === 'linked' && (
                              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                Linked ({f.matchedWorkspaceName})
                              </span>
                            )}
                            {f.status === 'archived_ws' && (
                              <span className="font-medium text-amber-700 dark:text-amber-400">
                                Archived Workspace ({f.matchedWorkspaceName})
                              </span>
                            )}
                            {f.status === 'name_mismatch' && (
                              <span className="font-medium text-amber-700 dark:text-amber-400">
                                Name Mismatch -&gt; {f.matchedWorkspaceName}
                              </span>
                            )}
                            {f.status === 'orphan' && (
                              <span className="font-semibold text-red-600 dark:text-red-400">
                                Orphaned (No Active Workspace)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              {f.status === 'name_mismatch' && (
                                <button
                                  type="button"
                                  onClick={() => handleSyncMismatchFolder(f)}
                                  className="inline-flex items-center gap-1 rounded border border-amber-300 px-2 py-1 text-[11px] font-medium text-amber-800 dark:border-amber-800 dark:text-amber-300 cursor-pointer"
                                >
                                  <FolderSync className="h-3 w-3" />
                                  <span>{lang === 'bn' ? 'রিনেম সিংক' : 'Sync Name'}</span>
                                </button>
                              )}
                              <a
                                href={f.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-teal-700 hover:underline dark:text-teal-400"
                              >
                                <span>Drive</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {extraTabs.length > 0 && (
                <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                  <h4 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'অতিরিক্ত/অসংযুক্ত শিট ট্যাব' : 'Unlinked / Extra Sheet Tabs'}
                  </h4>
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {extraTabs.map((t) => (
                      <div key={t.tabName} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span>
                          <strong className="font-mono">{t.tabName}</strong> · {t.rowCount} rows
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteExtraTab(t.tabName)}
                          className="rounded border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 cursor-pointer"
                        >
                          {lang === 'bn' ? 'ট্যাব ডিলিট' : 'Delete Tab'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 5: SECURITY, PIN & AUDIT LOG */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* 6-Digit PIN Card */}
            <form
              onSubmit={handleSetOrRotatePin}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="mb-3 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? '৬-ডিজিট সেকেন্ডারি সিকিউরিটি পিন' : '6-Digit Secondary Security PIN'}
                </h3>
              </div>
              <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'সেট করা থাকলে স্থায়ী ডিলিট, ক্লিনআপ ও সেটিংস পরিবর্তনে পাসওয়ার্ডের সাথে এই পিনও যাচাই হবে।'
                  : 'When enabled, destructive actions and critical config changes require both ADMIN_PASSWORD and this salted-hash PIN.'}
              </p>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'বর্তমান অ্যাডমিন পাসওয়ার্ড' : 'Current Admin Password'}
                  </label>
                  <input
                    type="password"
                    required
                    value={pinPassword}
                    onChange={(e) => setPinPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                {hasPin && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      {lang === 'bn' ? 'বর্তমান ৬-ডিজিট পিন' : 'Current 6-Digit PIN'}
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value.replace(/\D+/g, '').slice(0, 6))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tracking-widest dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    {lang === 'bn' ? 'নতুন ৬-ডিজিট পিন' : 'New 6-Digit PIN'}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D+/g, '').slice(0, 6))}
                    placeholder="6 digits (e.g. 482910)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tracking-widest dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>

              {pinMsg && (
                <p
                  className={`mt-3 text-xs font-medium ${
                    pinMsg.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {pinMsg.text}
                </p>
              )}

              <div className="mt-4 flex flex-wrap justify-between gap-2">
                {hasPin ? (
                  <button
                    type="button"
                    disabled={pinSaving}
                    onClick={handleRemovePin}
                    className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 cursor-pointer"
                  >
                    {lang === 'bn' ? 'পিন মুছে ফেলুন' : 'Disable PIN'}
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={pinSaving || newPin.length !== 6}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 cursor-pointer"
                >
                  {hasPin
                    ? lang === 'bn'
                      ? 'পিন আপডেট করুন'
                      : 'Update PIN'
                    : lang === 'bn'
                      ? 'পিন চালু করুন'
                      : 'Enable 6-Digit PIN'}
                </button>
              </div>
            </form>

            {/* Session Kill-Switch Card */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-red-600 dark:text-red-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {lang === 'bn'
                      ? 'জরুরি সেশন কিল-সুইচ ও সার্ভার সুরক্ষা'
                      : 'Global Session Kill-Switch & Hardening'}
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {lang === 'bn'
                    ? 'অন্য কোনো ব্রাউজার বা ডিভাইসে আপনার অ্যাডমিন সেশন চালু থাকলে বা সন্দেহজনক কিছু মনে হলে এই কিল-সুইচ ব্যবহার করে সার্ভার থেকে সব সক্রিয় টোকেন তাৎক্ষণিক বাতিল করুন।'
                    : 'Invalidate all previously issued Bearer & Step-Up tokens across every device by rotating the server session epoch.'}
                </p>
                <div className="mt-4 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <p className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>
                      {lang === 'bn'
                        ? 'বর্তমান সেশন ইপক (Epoch):'
                        : 'Active Session Epoch:'}{' '}
                      <span className="font-mono">{bundle.config.session_epoch || '1'}</span>
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>
                      {lang === 'bn'
                        ? 'ব্রুট-ফোর্স লকআউট: ৫ বার ভুলে ১৫ মিনিট ব্লক'
                        : 'Brute-Force Guard: 5 attempts -> 15m lockout'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleKillSwitch}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>
                    {lang === 'bn'
                      ? 'সব ডিভাইস থেকে সেশন বাতিল করুন (Kill-Switch)'
                      : 'Revoke All Active Sessions Now'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Immutable Audit Log Table */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'bn'
                    ? 'অপরিবর্তনীয় সিকিউরিটি অডিট লগ (_Security_Audit_Log)'
                    : 'Immutable Security Audit Log'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'সকল লগইন প্রচেষ্টা, স্টেপ-আপ যাচাই, স্থায়ী ডিলিট ও ব্যাকআপ এক্সপোর্ট এখানে সংরক্ষিত থাকে।'
                    : 'Append-only server audit trail of logins, step-up checks, purges, and exports.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder={lang === 'bn' ? 'ইভেন্ট বা IP খুঁজুন...' : 'Search event or IP...'}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <select
                  value={auditFilter}
                  onChange={(e) => setAuditFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="all">{lang === 'bn' ? 'সব স্ট্যাটাস' : 'All Statuses'}</option>
                  <option value="success">Success</option>
                  <option value="failed">Failed</option>
                  <option value="locked">Locked</option>
                  <option value="warning">Warning</option>
                  <option value="info">Info</option>
                </select>
              </div>
            </div>

            {filteredAudits.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800">
                {lang === 'bn' ? 'কোনো অডিট লগ পাওয়া যায়নি।' : 'No audit log entries recorded yet.'}
              </div>
            ) : (
              <div className="max-h-96 overflow-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Event</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">IP</th>
                      <th className="py-2 pr-3">Target</th>
                      <th className="py-2">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredAudits.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/50">
                        <td className="py-2 pr-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {String(log.timestamp).slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="py-2 pr-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {log.event_type}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={`font-semibold uppercase ${
                              log.status === 'failed' || log.status === 'locked'
                                ? 'text-red-600 dark:text-red-400'
                                : log.status === 'warning'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-2 pr-3 font-mono text-slate-500">{log.ip_address}</td>
                        <td className="py-2 pr-3 font-mono text-slate-600 dark:text-slate-300">
                          {log.target}
                        </td>
                        <td className="py-2 text-slate-600 dark:text-slate-300">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: BACKUP & EXPORT */}
      {activeTab === 'backup' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'পূর্ণ ডেটাবেস ব্যাকআপ (JSON)' : 'Full System Backup (JSON)'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'সকল ডোমেইন, স্কিমা, ডিসিপ্লিন, ফাইন্যান্স, মিডিয়া ইনডেক্স ও পাবলিক কনটেন্টের সম্পূর্ণ ব্যাকআপ ফাইল ডাউনলোড করুন (সিকিউরিটি যাচাইসহ)।'
                : 'Download a complete snapshot of all workspaces, records, finance, discipline, and public CMS tables (step-up protected).'}
            </p>
            <button
              type="button"
              onClick={handleExportJson}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>{lang === 'bn' ? 'সম্পূর্ণ JSON ডাউনলোড' : 'Download Full JSON'}</span>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'মডিউল ভিত্তিক CSV এক্সপোর্ট' : 'Per-Module Spreadsheet Export (CSV)'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'যেকোনো নির্দিষ্ট মডিউল বা ডোমেইনের ডেটা Excel/CSV আকারে ডাউনলোড করুন।'
                : 'Export any core module or custom workspace table directly as CSV.'}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <select
                value={csvModule}
                onChange={(e) => setCsvModule(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="Finance_Ledger">Finance_Ledger</option>
                <option value="Finance_Accounts">Finance_Accounts</option>
                <option value="Finance_Budgets">Finance_Budgets</option>
                <option value="Finance_Portfolio">Finance_Portfolio</option>
                <option value="Discipline_Habits">Discipline_Habits</option>
                <option value="Routine_Blocks">Routine_Blocks</option>
                <option value="Reviews_Journal">Reviews_Journal</option>
                <option value="Goals_Milestones">Goals_Milestones</option>
                <option value="Plan_Nodes">Plan_Nodes</option>
                <option value="Knowledge_Notes">Knowledge_Notes</option>
                <option value="Contacts_Directory">Contacts_Directory</option>
                <option value="Media_Index">Media_Index</option>
                <option value="Public_Projects">Public_Projects</option>
                <option value="Public_Experience">Public_Experience</option>
                <option value="Writings">Writings</option>
                <option value="Social_Drafts">Social_Drafts</option>
                {bundle.workspaces.map((w) => (
                  <option key={w.id} value={`ws:${w.id}`}>
                    {pickLabel(lang, w.name_bn, w.name_en)} ({w.sheet_tab})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'CSV ডাউনলোড' : 'Download CSV'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* On-Demand Code.gs Setup & Update Modal */}
      {showCodeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'Google Apps Script (Code.gs v2.3.0) গাইড ও কোড' : 'Google Apps Script (Code.gs v2.3.0)'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCodeModal(false)}
                className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <SetupAssistant
              lang={lang}
              missingEnv={[]}
              onConnected={async () => {
                setShowCodeModal(false);
                await onRefresh();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
