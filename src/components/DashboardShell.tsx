'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarPlus,
  CheckSquare,
  Cloud,
  Flame,
  FolderOpen,
  GitBranch,
  Globe,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import {
  bootstrapLifeOS,
  callGas,
  clearStepUpToken,
  createGoogleCalendarEvent,
  createGoogleTask,
  fetchAuthStatus,
  fetchGoogleContacts,
  isStepUpActive,
  setAuthToken,
} from '@/lib/api';
import {
  clearGoogleAccessToken,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
  subscribeGoogleAuth,
  type GoogleUserSummary,
} from '@/lib/googleAuth';
import { buildBacklinksIndex, buildMentionCatalog } from '@/lib/mentions';
import {
  getInactivityTimeoutMinutes,
  getLayoutPreferences,
} from '@/lib/systemConfig';
import { WorkspaceIcon } from '@/lib/workspaceIcons';
import { pickLabel, t } from '@/i18n/translations';
import type {
  ActiveNavId,
  ContactRecord,
  CoreNavId,
  GoogleCalendarEvent,
  LangMode,
  LifeOSBundle,
  MediaItem,
  PlanNode,
  SchemaField,
  SidebarGroup,
  ThemeMode,
  Workspace,
} from '@/types/lifeos';
import { AuthGate } from '@/components/AuthGate';
import { SetupAssistant } from '@/components/SetupAssistant';
import { OverviewView } from '@/components/OverviewView';
import { KnowledgeHubView } from '@/components/KnowledgeHubView';
import { DisciplineView } from '@/components/DisciplineView';
import { FinanceView } from '@/components/FinanceView';
import { DynamicDomainView } from '@/components/DynamicDomainView';
import { MediaVaultView } from '@/components/MediaVaultView';
import { GoogleWorkspaceHubView } from '@/components/GoogleWorkspaceHubView';
import { PublicSocialHubView } from '@/components/PublicSocialHubView';
import { WorkspaceModal } from '@/components/WorkspaceModal';
import { SidebarGroupModal } from '@/components/SidebarGroupModal';
import { SettingsView, type StepUpRequestOptions } from '@/components/SettingsView';
import { StepUpModal } from '@/components/StepUpModal';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';

interface InternalStepUpState extends StepUpRequestOptions {
  onCancel?: () => void;
}

type PendingGoogleAction =
  | { kind: 'calendar'; dateIso: string; title: string }
  | { kind: 'task'; node: PlanNode };

export function DashboardShell() {
  const router = useRouter();
  const [lang, setLang] = useState<LangMode>('bn');
  const [theme, setTheme] = useState<ThemeMode>('light');

  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [envPasswordConfigured, setEnvPasswordConfigured] = useState(false);
  const [missingEnv, setMissingEnv] = useState<string[]>([]);

  const [activeNav, setActiveNav] = useState<ActiveNavId>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [gasNotConfigured, setGasNotConfigured] = useState(false);
  const [gasError, setGasError] = useState('');
  const [bundle, setBundle] = useState<LifeOSBundle | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [displayCurrency, setDisplayCurrency] = useState<string>('BDT');
  const [showWorkspaceModal, setShowWorkspaceModal] = useState(false);
  const [workspaceDefaultCategory, setWorkspaceDefaultCategory] = useState<string>('life');
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [pendingStepUp, setPendingStepUp] = useState<InternalStepUpState | null>(null);

  // Memory-only Google Workspace OAuth state (never persisted in browser storage)
  const [googleUser, setGoogleUser] = useState<GoogleUserSummary | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [liveGoogleContacts, setLiveGoogleContacts] = useState<ContactRecord[]>([]);
  const [liveCalendarEvents, setLiveCalendarEvents] = useState<GoogleCalendarEvent[]>([]);
  const [pendingGoogleAction, setPendingGoogleAction] = useState<PendingGoogleAction | null>(null);
  const [googleActionBusy, setGoogleActionBusy] = useState(false);

  const currencyInitializedRef = useRef(false);
  const langOverrideRef = useRef(false);

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem('lifeos-lang');
      if (savedLang === 'en' || savedLang === 'bn') {
        setLang(savedLang);
        langOverrideRef.current = true;
      }
      if (document.documentElement.classList.contains('dark')) {
        setTheme('dark');
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (next === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    try {
      localStorage.setItem('lifeos-theme', next);
    } catch {
      // ignore
    }
  };

  const toggleLang = () => {
    const next: LangMode = lang === 'bn' ? 'en' : 'bn';
    langOverrideRef.current = true;
    setLang(next);
    try {
      localStorage.setItem('lifeos-lang', next);
    } catch {
      // ignore
    }
  };

  const applyDefaultLang = (next: LangMode) => {
    setLang(next);
    try {
      localStorage.setItem('lifeos-lang', next);
    } catch {
      // ignore
    }
  };

  const loadAuthAndBootstrap = useCallback(async () => {
    try {
      const status = await fetchAuthStatus();
      setAuthenticated(status.authenticated);
      setHasPin(Boolean(status.hasPin));
      setEnvPasswordConfigured(status.envPasswordConfigured);
      setMissingEnv(status.missingEnv || []);
      setAuthChecked(true);
    } catch {
      setAuthChecked(true);
    }
  }, []);

  const syncData = useCallback(async () => {
    setLoadingData(true);
    setGasError('');
    try {
      const res = await bootstrapLifeOS();
      if (res.notConfigured) {
        setGasNotConfigured(true);
        setMissingEnv(res.missing || []);
        setBundle(null);
      } else if (!res.ok) {
        setGasNotConfigured(true);
        setGasError(res.error || 'Failed to load data from Apps Script.');
      } else if (res.data) {
        setGasNotConfigured(false);
        setBundle(res.data);
        setHasPin(res.data.config?.security_pin_enabled === 'true');
        if (!currencyInitializedRef.current && res.data.config?.default_currency) {
          setDisplayCurrency(res.data.config.default_currency.toUpperCase());
          currencyInitializedRef.current = true;
        }
        if (
          !langOverrideRef.current &&
          (res.data.config?.default_lang === 'en' || res.data.config?.default_lang === 'bn')
        ) {
          setLang(res.data.config.default_lang);
        }
      }
    } catch {
      setGasError('Failed to connect to proxy server.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadAuthAndBootstrap();
  }, [loadAuthAndBootstrap]);

  useEffect(() => {
    if (authenticated) {
      syncData();
    }
  }, [authenticated, syncData]);

  // Subscribe to Firebase Google Auth state (only inside authenticated /admin)
  useEffect(() => {
    if (!authenticated) return;
    const unsub = subscribeGoogleAuth((user, accessToken) => {
      setGoogleUser(user);
      setGoogleToken(accessToken);
      if (!user) {
        setLiveGoogleContacts([]);
        setLiveCalendarEvents([]);
      }
    });
    return () => unsub();
  }, [authenticated]);

  const handleGoogleConnect = useCallback(async () => {
    try {
      const { user, accessToken } = await signInWithGoogleWorkspace();
      setGoogleUser(user);
      setGoogleToken(accessToken);
      showToast(
        lang === 'bn'
          ? `Google Workspace সংযুক্ত হয়েছে (${user.email})`
          : `Connected Google Workspace (${user.email})`,
      );
      // Preload live Google Contacts so @contact mentions work immediately everywhere
      const res = await fetchGoogleContacts(accessToken);
      if (res.ok && res.contacts) {
        setLiveGoogleContacts(res.contacts);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in cancelled.';
      showToast(msg);
    }
  }, [lang, showToast]);

  const handleGoogleDisconnect = useCallback(async () => {
    try {
      await signOutGoogleWorkspace();
    } finally {
      setGoogleUser(null);
      setGoogleToken(null);
      setLiveGoogleContacts([]);
      setLiveCalendarEvents([]);
      showToast(lang === 'bn' ? 'Google Workspace বিচ্ছিন্ন করা হয়েছে' : 'Disconnected Google Workspace');
    }
  }, [lang, showToast]);

  const handleGoogleTokenExpired = useCallback(() => {
    clearGoogleAccessToken();
    setGoogleToken(null);
    showToast(
      lang === 'bn'
        ? 'Google সেশন মেয়াদোত্তীর্ণ হয়েছে। পুনরায় কানেক্ট করুন।'
        : 'Google OAuth token expired. Please reconnect Google Workspace.',
    );
  }, [lang, showToast]);

  const handleLogout = useCallback(() => {
    clearStepUpToken();
    clearGoogleAccessToken();
    setAuthToken(null);
    setAuthenticated(false);
    setPendingStepUp(null);
    setPendingGoogleAction(null);
    setShowGlobalSearch(false);
    setGoogleUser(null);
    setGoogleToken(null);
    setLiveGoogleContacts([]);
    setLiveCalendarEvents([]);
    setBundle(null);
  }, []);

  // Configurable inactivity auto-logout safeguard
  useEffect(() => {
    if (!authenticated) return;
    const mins = getInactivityTimeoutMinutes(bundle?.config || {});
    const INACTIVITY_LIMIT_MS = mins * 60 * 1000;
    let timerId: ReturnType<typeof setTimeout> = setTimeout(() => {
      handleLogout();
    }, INACTIVITY_LIMIT_MS);

    const resetTimer = () => {
      clearTimeout(timerId);
      timerId = setTimeout(() => {
        handleLogout();
      }, INACTIVITY_LIMIT_MS);
    };

    const activityEvents = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'] as const;
    activityEvents.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));

    return () => {
      clearTimeout(timerId);
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [authenticated, bundle?.config, handleLogout]);

  // Global search keyboard shortcut (Ctrl+K / Cmd+K)
  useEffect(() => {
    if (!authenticated || !bundle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowGlobalSearch((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authenticated, bundle]);

  const requestStepUp = useCallback((opts: StepUpRequestOptions) => {
    if (isStepUpActive() && !opts.confirmPhrase) {
      void opts.onExecute();
      return;
    }
    setPendingStepUp(opts);
  }, []);

  const runWithStepUpResult = useCallback(
    (
      opts: Omit<StepUpRequestOptions, 'onExecute'>,
      fn: () => Promise<boolean>,
    ): Promise<boolean> => {
      if (isStepUpActive() && !opts.confirmPhrase) {
        return fn();
      }
      return new Promise<boolean>((resolve) => {
        setPendingStepUp({
          ...opts,
          onExecute: async () => {
            const ok = await fn();
            resolve(ok);
          },
          onCancel: () => {
            resolve(false);
          },
        });
      });
    },
    [],
  );

  const handleUpsertRow = async (
    sheetName: string,
    row: Record<string, unknown>,
  ): Promise<boolean> => {
    const exec = async (): Promise<boolean> => {
      setSaving(true);
      try {
        const res = await callGas('upsertRow', { sheetName, row });
        if (!res.ok) {
          showToast(res.error || 'Failed to save row.');
          return false;
        }
        await syncData();
        showToast(lang === 'bn' ? 'সংরক্ষিত হয়েছে' : 'Saved to Google Sheet');
        return true;
      } finally {
        setSaving(false);
      }
    };

    if (sheetName === 'Finance_Accounts') {
      return runWithStepUpResult(
        {
          title: lang === 'bn' ? 'ফাইন্যান্সিয়াল অ্যাকাউন্ট আপডেট' : 'Modify Financial Account',
          description:
            lang === 'bn'
              ? 'ফাইন্যান্সিয়াল অ্যাকাউন্ট তৈরি বা পরিবর্তনের জন্য সিকিউরিটি যাচাই প্রয়োজন।'
              : 'Step-up security verification is required to create or edit financial accounts.',
          actionLabel: 'upsert_finance_account',
        },
        exec,
      );
    }

    return exec();
  };

  const handleDeleteRow = async (sheetName: string, id: string): Promise<boolean> => {
    const exec = async (): Promise<boolean> => {
      setSaving(true);
      try {
        const res = await callGas('deleteRow', { sheetName, id });
        if (!res.ok) {
          showToast(res.error || 'Delete failed.');
          return false;
        }
        await syncData();
        showToast(lang === 'bn' ? 'মুছে ফেলা হয়েছে' : 'Deleted');
        return true;
      } finally {
        setSaving(false);
      }
    };

    if (sheetName === 'Finance_Accounts') {
      return runWithStepUpResult(
        {
          title: lang === 'bn' ? 'অ্যাকাউন্ট ডিলিট করুন' : 'Delete Financial Account',
          description:
            lang === 'bn'
              ? 'ফাইন্যান্সিয়াল অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলতে নিশ্চিত করুন।'
              : 'Confirm to permanently remove this financial account.',
          actionLabel: 'delete_finance_account',
          confirmPhrase: 'DELETE',
          dangerMode: true,
        },
        exec,
      );
    }

    return exec();
  };

  const handleBulkDeleteRowsAsync = (sheetName: string, ids: string[]): Promise<boolean> => {
    if (ids.length === 0) return Promise.resolve(false);
    return runWithStepUpResult(
      {
        title: lang === 'bn' ? `বাল্ক ডিলিট (${ids.length}টি)` : `Bulk Delete (${ids.length} rows)`,
        description:
          lang === 'bn'
            ? `${sheetName} থেকে নির্বাচিত ${ids.length}টি রেকর্ড স্থায়ীভাবে মুছে ফেলা হবে।`
            : `Permanently delete ${ids.length} selected record(s) from ${sheetName}.`,
        actionLabel: `bulk_delete_${sheetName}`,
        confirmPhrase: 'DELETE',
        dangerMode: true,
      },
      async () => {
        setSaving(true);
        try {
          const res = await callGas('bulkDeleteRows', { sheetName, ids });
          if (!res.ok) {
            showToast(res.error || 'Bulk delete failed');
            return false;
          }
          await syncData();
          showToast(
            lang === 'bn'
              ? `${ids.length}টি রেকর্ড মুছে ফেলা হয়েছে`
              : `Deleted ${ids.length} records`,
          );
          return true;
        } finally {
          setSaving(false);
        }
      },
    );
  };

  const handleBulkDeleteRows = (sheetName: string, ids: string[]) => {
    void handleBulkDeleteRowsAsync(sheetName, ids);
  };

  const handleBulkUpdateRows = async (
    sheetName: string,
    ids: string[],
    updates: Record<string, unknown>,
  ): Promise<boolean> => {
    if (ids.length === 0) return false;
    setSaving(true);
    try {
      const res = await callGas('bulkUpdateRows', { sheetName, ids, updates });
      if (!res.ok) {
        showToast(res.error || 'Bulk update failed');
        return false;
      }
      await syncData();
      showToast(
        lang === 'bn' ? `${ids.length}টি রেকর্ড আপডেট হয়েছে` : `Updated ${ids.length} records`,
      );
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleToggleHabitLog = async (habitId: string, dateStr: string) => {
    if (!bundle) return;
    const existing = bundle.habitLogs.find(
      (l) => l.habit_id === habitId && String(l.log_date).slice(0, 10) === dateStr,
    );
    const nextCompleted = !(existing && String(existing.completed) === 'true');
    await handleUpsertRow('Discipline_Habit_Logs', {
      id: existing?.id || `hlog_${habitId}_${dateStr}`,
      habit_id: habitId,
      log_date: dateStr,
      completed: nextCompleted,
    });
  };

  const handleCreateWorkspace = async (payload: {
    name_bn: string;
    name_en: string;
    category: string;
    icon: string;
  }): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await callGas('createWorkspace', payload);
      if (!res.ok) {
        showToast(res.error || 'Failed to create workspace');
        return false;
      }
      await syncData();
      const created = res.workspace as Workspace | undefined;
      if (created?.id) {
        setActiveNav(`ws:${created.id}`);
      }
      showToast(
        lang === 'bn'
          ? 'নতুন ওয়ার্কস্পেস, শিট ট্যাব ও ড্রাইভ ফোল্ডার তৈরি হয়েছে'
          : 'Workspace, Sheet Tab & Drive Folder created',
      );
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateWorkspace = async (ws: Partial<Workspace>): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await callGas('updateWorkspace', ws as Record<string, unknown>);
      if (!res.ok) {
        showToast(res.error || 'Update failed');
        return false;
      }
      await syncData();
      showToast(
        lang === 'bn'
          ? 'ডোমেইন ও ড্রাইভ ফোল্ডার আপডেট হয়েছে'
          : 'Workspace & Drive folder updated',
      );
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveWorkspace = async (id: string): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await callGas('deleteWorkspace', { id, hardDelete: false });
      if (!res.ok) {
        showToast(res.error || 'Archive failed');
        return false;
      }
      setActiveNav('overview');
      await syncData();
      showToast(lang === 'bn' ? 'ডোমেইন আর্কাইভ করা হয়েছে' : 'Workspace archived');
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreWorkspace = async (id: string): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await callGas('restoreWorkspace', { id });
      if (!res.ok) {
        showToast(res.error || 'Restore failed');
        return false;
      }
      await syncData();
      showToast(lang === 'bn' ? 'ওয়ার্কস্পেস ও ড্রাইভ রিস্টোর হয়েছে' : 'Workspace restored');
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handlePermanentDeleteWorkspace = (ws: Workspace) => {
    const confirmName = (ws.name_en || ws.name_bn || 'DELETE').trim();
    requestStepUp({
      title: lang === 'bn' ? 'ওয়ার্কস্পেস স্থায়ীভাবে ডিলিট করুন' : 'Permanently Delete Workspace',
      description:
        lang === 'bn'
          ? `"${pickLabel(lang, ws.name_bn, ws.name_en)}" ওয়ার্কস্পেস, এর Google Sheet ট্যাব ("${ws.sheet_tab}") এবং Google Drive ফোল্ডার স্থায়ীভাবে মুছে ফেলা হবে। এটি আর ফেরত আনা যাবে না।`
          : `Permanently purge "${pickLabel(lang, ws.name_bn, ws.name_en)}", its Sheet tab ("${ws.sheet_tab}"), and trash its Google Drive folder.`,
      actionLabel: `permanent_delete_ws_${ws.id}`,
      confirmPhrase: confirmName,
      dangerMode: true,
      onExecute: async () => {
        setSaving(true);
        try {
          const res = await callGas('deleteWorkspace', { id: ws.id, hardDelete: true });
          if (!res.ok) {
            showToast(res.error || 'Permanent delete failed');
            return;
          }
          if (activeNav === `ws:${ws.id}`) {
            setActiveNav('overview');
          }
          await syncData();
          showToast(
            lang === 'bn'
              ? 'ওয়ার্কস্পেস, শিট ট্যাব ও ড্রাইভ ফোল্ডার স্থায়ীভাবে মুছে ফেলা হয়েছে'
              : 'Workspace, Sheet tab & Drive folder permanently deleted',
          );
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleSaveSchemaField = async (
    field: Partial<SchemaField> & { old_field_key?: string },
  ): Promise<boolean> => {
    return runWithStepUpResult(
      {
        title: lang === 'bn' ? 'ডাইনামিক স্কিমা পরিবর্তন' : 'Save Workspace Schema Field',
        description:
          lang === 'bn'
            ? 'কাস্টম ফিল্ড যোগ বা এডিট করলে Google Sheet-এর কলাম হেডারও আপডেট হবে।'
            : 'Saving schema changes modifies the live Google Sheet column structure.',
        actionLabel: 'save_schema_field',
      },
      async () => {
        setSaving(true);
        try {
          const res = await callGas('saveSchemaField', field as Record<string, unknown>);
          if (!res.ok) {
            showToast(res.error || 'Schema save failed');
            return false;
          }
          await syncData();
          showToast(lang === 'bn' ? 'স্কিমা সংরক্ষিত হয়েছে' : 'Schema updated');
          return true;
        } finally {
          setSaving(false);
        }
      },
    );
  };

  const handleDeleteSchemaField = async (
    id: string,
    deleteColumn = false,
  ): Promise<boolean> => {
    return runWithStepUpResult(
      {
        title: lang === 'bn' ? 'স্কিমা ফিল্ড ডিলিট' : 'Delete Schema Field',
        description: deleteColumn
          ? lang === 'bn'
            ? 'ফিল্ডটি এবং এর Google Sheet কলাম স্থায়ীভাবে মুছে ফেলা হবে।'
            : 'Delete this field definition AND permanently drop its Google Sheet column.'
          : lang === 'bn'
            ? 'এই ফিল্ডের ডেফিনিশন মুছে ফেলা হবে (শিটের কলাম অক্ষত থাকবে)।'
            : 'Remove this field definition from the workspace schema.',
        actionLabel: 'delete_schema_field',
        confirmPhrase: deleteColumn ? 'DELETE' : undefined,
        dangerMode: deleteColumn,
      },
      async () => {
        setSaving(true);
        try {
          const res = await callGas('deleteSchemaField', { id, deleteColumn });
          if (!res.ok) {
            showToast(res.error || 'Schema delete failed');
            return false;
          }
          await syncData();
          showToast(lang === 'bn' ? 'ফিল্ড মুছে ফেলা হয়েছে' : 'Field removed');
          return true;
        } finally {
          setSaving(false);
        }
      },
    );
  };

  const handleUploadMedia = async (payload: {
    fileName: string;
    mimeType: string;
    base64Data: string;
    workspaceId: string;
    tags: string;
    isPublic: boolean;
  }): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await callGas('uploadMedia', payload);
      if (!res.ok) {
        showToast(res.error || 'Upload failed');
        return false;
      }
      await syncData();
      showToast(lang === 'bn' ? 'গুগল ড্রাইভে আপলোড সম্পন্ন' : 'Uploaded to Google Drive');
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateMedia = async (payload: {
    id: string;
    file_name: string;
    workspace_id: string;
    tags: string;
    is_public: boolean;
  }): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await callGas('updateMedia', payload);
      if (!res.ok) {
        showToast(res.error || 'Media update failed');
        return false;
      }
      await syncData();
      showToast(lang === 'bn' ? 'মিডিয়া আপডেট হয়েছে' : 'Media updated & synced with Drive');
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMedia = async (item: MediaItem): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await callGas('deleteMedia', {
        id: item.id,
        driveFileId: item.drive_file_id,
      });
      if (!res.ok) {
        showToast(res.error || 'Delete media failed');
        return false;
      }
      await syncData();
      showToast(lang === 'bn' ? 'ফাইল ডিলিট হয়েছে' : 'Media moved to Drive Trash');
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleBulkDeleteMedia = (items: MediaItem[]) => {
    if (items.length === 0) return;
    requestStepUp({
      title: lang === 'bn' ? `বাল্ক মিডিয়া ডিলিট (${items.length}টি)` : `Bulk Delete Media (${items.length})`,
      description:
        lang === 'bn'
          ? `নির্বাচিত ${items.length}টি ফাইল Google Drive-এর Trash-এ পাঠানো হবে এবং ইনডেক্স থেকে মুছে ফেলা হবে।`
          : `Move ${items.length} selected file(s) to Google Drive Trash and remove from Media Index.`,
      actionLabel: 'bulk_delete_media',
      confirmPhrase: 'DELETE',
      dangerMode: true,
      onExecute: async () => {
        setSaving(true);
        try {
          for (const item of items) {
            await callGas('deleteMedia', {
              id: item.id,
              driveFileId: item.drive_file_id,
            });
          }
          await syncData();
          showToast(
            lang === 'bn'
              ? `${items.length}টি মিডিয়া ফাইল ট্র্যাশে পাঠানো হয়েছে`
              : `Moved ${items.length} files to Drive Trash`,
          );
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleUpdateConfig = async (updates: Record<string, string>): Promise<boolean> => {
    return runWithStepUpResult(
      {
        title: lang === 'bn' ? 'সিস্টেম কনফিগারেশন আপডেট' : 'Update System Configuration',
        description:
          lang === 'bn'
            ? 'সিস্টেম কনফিগারেশন, মুদ্রা বা লেআউট পরিবর্তন করতে যাচাই প্রয়োজন।'
            : 'Verify your credentials to update system configuration or exchange rates.',
        actionLabel: 'update_system_config',
      },
      async () => {
        setSaving(true);
        try {
          const res = await callGas('updateConfig', updates);
          if (!res.ok) {
            showToast(res.error || 'Config update failed');
            return false;
          }
          await syncData();
          showToast(lang === 'bn' ? 'সেটিংস আপডেট হয়েছে' : 'Configuration updated');
          return true;
        } finally {
          setSaving(false);
        }
      },
    );
  };

  const handleUpdatePublicProfile = async (profile: Record<string, string>): Promise<boolean> => {
    return runWithStepUpResult(
      {
        title: lang === 'bn' ? 'পাবলিক প্রোফাইল আপডেট' : 'Update Public Profile',
        description:
          lang === 'bn'
            ? 'পাবলিক পোর্টফোলিও প্রোফাইলের তথ্য পরিবর্তন করতে সিকিউরিটি যাচাই প্রয়োজন।'
            : 'Step-up security verification is required to publish profile changes.',
        actionLabel: 'update_public_profile',
      },
      async () => {
        setSaving(true);
        try {
          const res = await callGas('updatePublicProfile', profile);
          if (!res.ok) {
            showToast(res.error || 'Public profile update failed');
            return false;
          }
          await syncData();
          showToast(lang === 'bn' ? 'পাবলিক প্রোফাইল আপডেট হয়েছে' : 'Public profile updated');
          return true;
        } finally {
          setSaving(false);
        }
      },
    );
  };

  const handlePushDateToCalendar = useCallback((dateIso: string, contextTitle?: string) => {
    setPendingGoogleAction({
      kind: 'calendar',
      dateIso,
      title: (contextTitle || '').trim() || `LifeOS Reminder (${dateIso})`,
    });
  }, []);

  const handlePushNodeToTask = useCallback((node: PlanNode) => {
    setPendingGoogleAction({ kind: 'task', node });
  }, []);

  const executePendingGoogleAction = async () => {
    if (!pendingGoogleAction || !googleToken) return;
    setGoogleActionBusy(true);
    try {
      if (pendingGoogleAction.kind === 'calendar') {
        const day = pendingGoogleAction.dateIso.slice(0, 10);
        const res = await createGoogleCalendarEvent(googleToken, {
          summary: pendingGoogleAction.title,
          description: 'Scheduled from LifeOS Command Center',
          startIso: `${day}T09:00:00Z`,
          allDayDate: day,
        });
        if (res.googleTokenExpired) {
          handleGoogleTokenExpired();
          return;
        }
        if (!res.ok) {
          showToast(res.error || 'Failed to add Calendar event');
          return;
        }
        showToast(
          lang === 'bn'
            ? 'Google Calendar-এ ইভেন্ট যোগ হয়েছে'
            : 'Event added to Google Calendar',
        );
        setPendingGoogleAction(null);
      } else {
        const node = pendingGoogleAction.node;
        const res = await createGoogleTask(googleToken, {
          title: node.title,
          notes: node.rich_content ? node.rich_content.slice(0, 1000) : `LifeOS Plan Node (${node.node_type})`,
          due: node.due_date ? node.due_date.slice(0, 10) : undefined,
        });
        if (res.googleTokenExpired) {
          handleGoogleTokenExpired();
          return;
        }
        if (!res.ok) {
          showToast(res.error || 'Failed to push Google Task');
          return;
        }
        if (res.task?.id) {
          await handleUpsertRow('Plan_Nodes', {
            ...node,
            google_task_id: res.task.id,
          });
        }
        showToast(
          lang === 'bn' ? 'Google Tasks-এ পুশ সম্পন্ন' : 'Pushed plan node to Google Tasks',
        );
        setPendingGoogleAction(null);
      }
    } finally {
      setGoogleActionBusy(false);
    }
  };

  const mentionCandidates = useMemo(
    () => (bundle ? buildMentionCatalog(bundle, liveGoogleContacts, lang) : []),
    [bundle, liveGoogleContacts, lang],
  );

  const backlinksMap = useMemo(
    () => (bundle ? buildBacklinksIndex(bundle, lang) : new Map()),
    [bundle, lang],
  );

  const openPublicRoute = () => {
    router.push('/');
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm text-slate-500 dark:bg-slate-900 dark:text-slate-400">
        {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...'}
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AuthGate
        envPasswordConfigured={envPasswordConfigured}
        lang={lang}
        theme={theme}
        onToggleLang={toggleLang}
        onToggleTheme={toggleTheme}
        onAuthenticated={() => {
          setAuthenticated(true);
          void loadAuthAndBootstrap();
        }}
        onOpenPublic={openPublicRoute}
      />
    );
  }

  const brandTitle =
    pickLabel(lang, bundle?.config?.app_title_bn, bundle?.config?.app_title_en) || t(lang, 'brand');

  const layoutPrefs = getLayoutPreferences(bundle?.config || {});

  const coreNavMeta: Record<CoreNavId, { icon: typeof LayoutDashboard; label: string }> = {
    overview: { icon: LayoutDashboard, label: t(lang, 'overview') },
    planner: { icon: GitBranch, label: t(lang, 'planner') },
    discipline: { icon: Flame, label: t(lang, 'discipline') },
    finance: { icon: Wallet, label: t(lang, 'finance') },
    media: { icon: FolderOpen, label: t(lang, 'media') },
    google_hub: { icon: Cloud, label: t(lang, 'googleHub') },
    public_hub: { icon: Globe, label: t(lang, 'publicHub') },
    settings: { icon: Settings, label: t(lang, 'settings') },
  };

  const sidebarGroups: SidebarGroup[] = (
    bundle?.sidebarGroups && bundle.sidebarGroups.length > 0
      ? [...bundle.sidebarGroups]
      : [
          {
            id: 'grp_life',
            slug: 'life',
            name_bn: 'লাইফ ডোমেইনসমূহ',
            name_en: 'Life Domains',
            sort_order: 1,
          },
          {
            id: 'grp_business',
            slug: 'business',
            name_bn: 'বিজনেস ও প্রজেক্ট',
            name_en: 'Businesses & Projects',
            sort_order: 2,
          },
        ]
  ).sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));

  const activeWorkspaces = (bundle?.workspaces || [])
    .filter((w) => w.status !== 'deleted' && w.status !== 'archived')
    .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));

  const knownGroupSlugs = new Set(sidebarGroups.map((g) => g.slug));
  const orphanWorkspaces = activeWorkspaces.filter(
    (w) =>
      !knownGroupSlugs.has(w.category) &&
      !(w.category === 'project' && knownGroupSlugs.has('business')),
  );

  const openNewWorkspaceModal = (categorySlug: string) => {
    setWorkspaceDefaultCategory(categorySlug);
    setShowWorkspaceModal(true);
  };

  const selectedWorkspace = activeNav.startsWith('ws:')
    ? activeWorkspaces.find((w) => w.id === activeNav.slice(3))
    : undefined;

  const currentBreadcrumb = (() => {
    if (activeNav === 'overview') return t(lang, 'overview');
    if (activeNav === 'planner') return t(lang, 'planner');
    if (activeNav === 'discipline') return t(lang, 'discipline');
    if (activeNav === 'finance') return t(lang, 'finance');
    if (activeNav === 'media') return t(lang, 'media');
    if (activeNav === 'google_hub') return t(lang, 'googleHub');
    if (activeNav === 'public_hub') return t(lang, 'publicHub');
    if (activeNav === 'settings') return t(lang, 'settings');
    if (selectedWorkspace)
      return pickLabel(lang, selectedWorkspace.name_bn, selectedWorkspace.name_en);
    return brandTitle;
  })();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-slate-200 bg-slate-50 px-3 py-5 dark:border-slate-800 dark:bg-slate-950">
      <div className="space-y-6 overflow-y-auto">
        <div className="flex items-center justify-between px-2">
          <span className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-white">
            {brandTitle}
          </span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-slate-500 lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1">
          {layoutPrefs.coreNavOrder.map((navId) => {
            const meta = coreNavMeta[navId];
            const Icon = meta.icon;
            const active = activeNav === navId;
            return (
              <button
                key={navId}
                type="button"
                onClick={() => {
                  setActiveNav(navId);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-700 text-white dark:bg-teal-600'
                    : 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{meta.label}</span>
              </button>
            );
          })}
        </nav>

        {sidebarGroups.map((grp) => {
          const groupSpaces = activeWorkspaces.filter(
            (w) =>
              w.category === grp.slug ||
              (grp.slug === 'business' &&
                w.category === 'project' &&
                !knownGroupSlugs.has('project')),
          );

          return (
            <div key={grp.id}>
              <div className="mb-1.5 flex items-center justify-between px-3">
                <p className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {pickLabel(lang, grp.name_bn, grp.name_en)}
                </p>
                <button
                  type="button"
                  disabled={gasNotConfigured}
                  onClick={() => openNewWorkspaceModal(grp.slug)}
                  aria-label={`Add item to ${grp.name_en}`}
                  className="rounded p-0.5 text-teal-700 hover:bg-teal-50 disabled:opacity-40 dark:text-teal-400 dark:hover:bg-teal-950/60 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <nav className="space-y-1">
                {groupSpaces.map((ws) => {
                  const navId: ActiveNavId = `ws:${ws.id}`;
                  const active = activeNav === navId;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => {
                        setActiveNav(navId);
                        setSidebarOpen(false);
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-700 text-white dark:bg-teal-600'
                          : 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <WorkspaceIcon name={ws.icon} />
                      <span className="truncate">{pickLabel(lang, ws.name_bn, ws.name_en)}</span>
                    </button>
                  );
                })}
                {groupSpaces.length === 0 && (
                  <button
                    type="button"
                    disabled={gasNotConfigured}
                    onClick={() => openNewWorkspaceModal(grp.slug)}
                    className="flex w-full items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:border-teal-600 hover:text-teal-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {lang === 'bn' ? 'নতুন ডোমেইন / সেকশন' : 'Add New Space'}
                    </span>
                  </button>
                )}
              </nav>
            </div>
          );
        })}

        {orphanWorkspaces.length > 0 && (
          <div>
            <p className="mb-1.5 px-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'অন্যান্য সেকশন' : 'Other Spaces'}
            </p>
            <nav className="space-y-1">
              {orphanWorkspaces.map((ws) => {
                const navId: ActiveNavId = `ws:${ws.id}`;
                const active = activeNav === navId;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(navId);
                      setSidebarOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-teal-700 text-white dark:bg-teal-600'
                        : 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <WorkspaceIcon name={ws.icon} />
                    <span className="truncate">{pickLabel(lang, ws.name_bn, ws.name_en)}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        <div>
          <button
            type="button"
            disabled={gasNotConfigured}
            onClick={() => setShowGroupModal(true)}
            className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span className="truncate">
              {lang === 'bn' ? 'সেকশন গ্রুপ সাজান / যোগ করুন' : 'Manage Sidebar Groups'}
            </span>
          </button>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200/60 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>{t(lang, 'logout')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div className="flex-1 bg-black/40" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs sm:px-6 dark:border-slate-800 dark:bg-slate-950/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-700 lg:hidden dark:border-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base dark:text-white">
              {currentBreadcrumb}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {bundle && !gasNotConfigured && (
              <button
                type="button"
                onClick={() => setShowGlobalSearch(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden md:inline">
                  {lang === 'bn' ? 'সার্চ' : 'Search'}
                </span>
                <kbd className="hidden sm:inline font-mono text-[10px] text-slate-400">
                  ⌘K
                </kbd>
              </button>
            )}
            <button
              type="button"
              onClick={openPublicRoute}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{t(lang, 'publicPreview')}</span>
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label={lang === 'bn' ? 'স্ক্রিন লক' : 'Lock screen'}
              title={lang === 'bn' ? 'স্ক্রিন লক' : 'Lock screen'}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              <Lock className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={syncData}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>{loadingData ? t(lang, 'syncing') : t(lang, 'syncNow')}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          {toastMsg && (
            <div className="mb-4 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/60 dark:text-teal-200">
              {toastMsg}
            </div>
          )}

          {gasNotConfigured || !bundle ? (
            loadingData && !gasNotConfigured ? (
              <div className="space-y-4">
                <div className="h-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
                <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              </div>
            ) : (
              <SetupAssistant
                lang={lang}
                missingEnv={missingEnv}
                connectionError={gasError}
                onConnected={syncData}
              />
            )
          ) : (
            <>
              {activeNav === 'overview' && (
                <OverviewView
                  lang={lang}
                  bundle={bundle}
                  displayCurrency={displayCurrency}
                  onNavigate={setActiveNav}
                  onToggleHabitToday={(habitId) =>
                    handleToggleHabitLog(habitId, new Date().toISOString().slice(0, 10))
                  }
                  onCreateWorkspace={() => openNewWorkspaceModal(sidebarGroups[0]?.slug || 'life')}
                />
              )}

              {activeNav === 'planner' && (
                <KnowledgeHubView
                  lang={lang}
                  workspaces={activeWorkspaces}
                  planNodes={bundle.planNodes || []}
                  notes={bundle.knowledgeNotes || []}
                  candidates={mentionCandidates}
                  backlinksMap={backlinksMap}
                  saving={saving}
                  onUpsertRow={handleUpsertRow}
                  onDeleteRow={handleDeleteRow}
                  onBulkDeleteRows={handleBulkDeleteRowsAsync}
                  onBulkUpdateRows={handleBulkUpdateRows}
                  onNavigate={setActiveNav}
                  onPushNodeToTask={handlePushNodeToTask}
                  onPushDateToCalendar={handlePushDateToCalendar}
                />
              )}

              {activeNav === 'discipline' && (
                <DisciplineView
                  lang={lang}
                  bundle={bundle}
                  candidates={mentionCandidates}
                  saving={saving}
                  onUpsertRow={handleUpsertRow}
                  onDeleteRow={handleDeleteRow}
                  onBulkDeleteRows={handleBulkDeleteRows}
                  onBulkUpdateRows={handleBulkUpdateRows}
                  onToggleHabitLog={handleToggleHabitLog}
                  onNavigate={setActiveNav}
                  onPushDateToCalendar={handlePushDateToCalendar}
                />
              )}

              {activeNav === 'finance' && (
                <FinanceView
                  lang={lang}
                  bundle={bundle}
                  backlinksMap={backlinksMap}
                  displayCurrency={displayCurrency}
                  saving={saving}
                  onChangeCurrency={setDisplayCurrency}
                  onUpsertRow={handleUpsertRow}
                  onDeleteRow={handleDeleteRow}
                  onBulkDeleteRows={handleBulkDeleteRows}
                  onBulkUpdateRows={handleBulkUpdateRows}
                  onUpdateConfig={handleUpdateConfig}
                  onNavigate={setActiveNav}
                />
              )}

              {activeNav === 'media' && (
                <MediaVaultView
                  lang={lang}
                  bundle={bundle}
                  saving={saving}
                  onUploadMedia={handleUploadMedia}
                  onUpdateMedia={handleUpdateMedia}
                  onDeleteMedia={handleDeleteMedia}
                  onBulkDeleteMedia={handleBulkDeleteMedia}
                />
              )}

              {activeNav === 'google_hub' && (
                <GoogleWorkspaceHubView
                  lang={lang}
                  workspaces={activeWorkspaces}
                  sheetContacts={bundle.contacts || []}
                  routineBlocks={bundle.routineBlocks || []}
                  backlinksMap={backlinksMap}
                  googleUser={googleUser}
                  googleToken={googleToken}
                  liveContacts={liveGoogleContacts}
                  liveCalendarEvents={liveCalendarEvents}
                  saving={saving}
                  onGoogleConnect={handleGoogleConnect}
                  onGoogleDisconnect={handleGoogleDisconnect}
                  onUpdateLiveContacts={setLiveGoogleContacts}
                  onUpdateLiveCalendarEvents={setLiveCalendarEvents}
                  onTokenExpired={handleGoogleTokenExpired}
                  onUpsertRow={handleUpsertRow}
                  onNavigate={setActiveNav}
                />
              )}

              {activeNav === 'public_hub' && (
                <PublicSocialHubView
                  lang={lang}
                  bundle={bundle}
                  saving={saving}
                  onUpdatePublicProfile={handleUpdatePublicProfile}
                  onUpsertRow={handleUpsertRow}
                  onDeleteRow={handleDeleteRow}
                  onBulkDeleteRows={handleBulkDeleteRows}
                  onBulkUpdateRows={handleBulkUpdateRows}
                  onOpenPublicPreview={openPublicRoute}
                />
              )}

              {activeNav === 'settings' && (
                <SettingsView
                  lang={lang}
                  bundle={bundle}
                  saving={saving}
                  hasPin={hasPin}
                  onRefresh={syncData}
                  onUpdateConfig={handleUpdateConfig}
                  onRestoreWorkspace={handleRestoreWorkspace}
                  onPermanentDeleteWorkspace={handlePermanentDeleteWorkspace}
                  onRequestStepUp={requestStepUp}
                  onLockNow={handleLogout}
                  onChangeLangDefault={applyDefaultLang}
                  onToast={showToast}
                />
              )}

              {selectedWorkspace && (
                <DynamicDomainView
                  lang={lang}
                  workspace={selectedWorkspace}
                  allWorkspaces={activeWorkspaces}
                  groups={sidebarGroups}
                  fields={bundle.schemas.filter((s) => s.workspace_id === selectedWorkspace.id)}
                  records={bundle.domainRecords[selectedWorkspace.id] || []}
                  planNodes={bundle.planNodes || []}
                  knowledgeNotes={bundle.knowledgeNotes || []}
                  candidates={mentionCandidates}
                  backlinksMap={backlinksMap}
                  saving={saving}
                  onUpsertRow={handleUpsertRow}
                  onDeleteRow={handleDeleteRow}
                  onBulkDeleteRows={handleBulkDeleteRows}
                  onBulkUpdateRows={handleBulkUpdateRows}
                  onSaveSchemaField={handleSaveSchemaField}
                  onDeleteSchemaField={handleDeleteSchemaField}
                  onUpdateWorkspace={handleUpdateWorkspace}
                  onArchiveWorkspace={handleArchiveWorkspace}
                  onPermanentDeleteWorkspace={handlePermanentDeleteWorkspace}
                  onNavigate={setActiveNav}
                  onPushNodeToTask={handlePushNodeToTask}
                  onPushDateToCalendar={handlePushDateToCalendar}
                />
              )}
            </>
          )}
        </main>
      </div>

      {showWorkspaceModal && (
        <WorkspaceModal
          lang={lang}
          saving={saving}
          groups={sidebarGroups}
          defaultCategory={workspaceDefaultCategory}
          onClose={() => setShowWorkspaceModal(false)}
          onCreate={handleCreateWorkspace}
        />
      )}

      {showGroupModal && (
        <SidebarGroupModal
          lang={lang}
          saving={saving}
          groups={sidebarGroups}
          workspaces={activeWorkspaces}
          onClose={() => setShowGroupModal(false)}
          onSaveGroup={(grp) => handleUpsertRow('_Sidebar_Groups', grp)}
          onDeleteGroup={(id) => handleDeleteRow('_Sidebar_Groups', id)}
        />
      )}

      {bundle && (
        <GlobalSearchModal
          open={showGlobalSearch}
          lang={lang}
          bundle={bundle}
          liveGoogleContacts={liveGoogleContacts}
          onClose={() => setShowGlobalSearch(false)}
          onNavigate={setActiveNav}
        />
      )}

      {pendingGoogleAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => !googleActionBusy && setPendingGoogleAction(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="rounded-lg border border-slate-200 p-2 text-teal-700 dark:border-slate-800 dark:text-teal-400">
                {pendingGoogleAction.kind === 'calendar' ? (
                  <CalendarPlus className="h-4 w-4" />
                ) : (
                  <CheckSquare className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {pendingGoogleAction.kind === 'calendar'
                    ? lang === 'bn'
                      ? 'Google Calendar-এ ইভেন্ট যোগ করুন'
                      : 'Add Event to Google Calendar'
                    : lang === 'bn'
                      ? 'Google Tasks-এ পুশ করুন'
                      : 'Push Node to Google Tasks'}
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {pendingGoogleAction.kind === 'calendar'
                    ? lang === 'bn'
                      ? `"${pendingGoogleAction.title}" (${pendingGoogleAction.dateIso}) আপনার Google Calendar-এ তৈরি করা হবে।`
                      : `Create "${pendingGoogleAction.title}" on ${pendingGoogleAction.dateIso} in your primary Google Calendar.`
                    : lang === 'bn'
                      ? `"${pendingGoogleAction.node.title}" আপনার Google Tasks তালিকায় যোগ করা হবে।`
                      : `Create "${pendingGoogleAction.node.title}" in your default Google Tasks list.`}
                </p>
              </div>
            </div>

            {!googleToken ? (
              <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {lang === 'bn'
                    ? 'এই কাজটির জন্য প্রথমে Google Workspace অ্যাকাউন্ট কানেক্ট করুন।'
                    : 'Connect your Google Workspace account first to authorize this write.'}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingGoogleAction(null)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleGoogleConnect();
                    }}
                    className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
                  >
                    {lang === 'bn' ? 'Sign in with Google' : 'Sign in with Google'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={googleActionBusy}
                  onClick={() => setPendingGoogleAction(null)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={googleActionBusy}
                  onClick={executePendingGoogleAction}
                  className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 cursor-pointer"
                >
                  {googleActionBusy
                    ? lang === 'bn'
                      ? 'প্রক্রিয়াধীন...'
                      : 'Sending...'
                    : lang === 'bn'
                      ? 'নিশ্চিত করুন'
                      : 'Confirm & Write'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <StepUpModal
        open={Boolean(pendingStepUp)}
        lang={lang}
        hasPin={hasPin}
        requireAuth={!isStepUpActive()}
        title={pendingStepUp?.title || ''}
        description={pendingStepUp?.description || ''}
        actionLabel={pendingStepUp?.actionLabel || ''}
        confirmPhrase={pendingStepUp?.confirmPhrase}
        dangerMode={pendingStepUp?.dangerMode}
        onClose={() => {
          const cancelCb = pendingStepUp?.onCancel;
          setPendingStepUp(null);
          if (cancelCb) cancelCb();
        }}
        onVerified={async () => {
          const exec = pendingStepUp?.onExecute;
          setPendingStepUp(null);
          if (exec) {
            await exec();
          }
        }}
      />
    </div>
  );
}
