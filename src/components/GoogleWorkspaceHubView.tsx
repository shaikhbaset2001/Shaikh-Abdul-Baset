import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarPlus,
  Check,
  CheckSquare,
  Circle,
  Cloud,
  ExternalLink,
  FolderPlus,
  Image as ImageIcon,
  Link2,
  ListChecks,
  LogOut,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { pickLabel } from '../i18n/translations';
import {
  createGoogleCalendarEvent,
  createGoogleTask,
  fetchGoogleCalendarEvents,
  fetchGoogleContacts,
  fetchGooglePhotos,
  fetchGoogleTasks,
  updateGoogleTaskStatus,
} from '../lib/api';
import type { GoogleUserSummary } from '../lib/googleAuth';
import { mergeContacts, type BacklinkEntry } from '../lib/mentions';
import type {
  ActiveNavId,
  ContactRecord,
  GoogleCalendarEvent,
  GooglePhotoItem,
  GoogleTaskItem,
  GoogleTaskListItem,
  LangMode,
  RoutineBlock,
  Workspace,
} from '../types/lifeos';
import { BacklinksPanel } from './RichNoteEditor';

declare global {
  interface Window {
    gapi?: {
      load: (lib: string, cb: () => void) => void;
    };
    google?: {
      picker?: {
        ViewId: { DOCS_IMAGES: string };
        Action: { PICKED: string };
        PickerBuilder: new () => {
          addView: (view: unknown) => unknown;
          setOAuthToken: (token: string) => unknown;
          setOrigin: (origin: string) => unknown;
          setCallback: (cb: (data: Record<string, unknown>) => void) => unknown;
          build: () => { setVisible: (v: boolean) => void };
        };
      };
    };
  }
}

interface GoogleWorkspaceHubViewProps {
  lang: LangMode;
  workspaces: Workspace[];
  sheetContacts: ContactRecord[];
  routineBlocks: RoutineBlock[];
  backlinksMap: Map<string, BacklinkEntry[]>;
  googleUser: GoogleUserSummary | null;
  googleToken: string | null;
  liveContacts: ContactRecord[];
  liveCalendarEvents: GoogleCalendarEvent[];
  saving: boolean;
  onGoogleConnect: () => Promise<void>;
  onGoogleDisconnect: () => Promise<void>;
  onUpdateLiveContacts: (contacts: ContactRecord[]) => void;
  onUpdateLiveCalendarEvents: (events: GoogleCalendarEvent[]) => void;
  onTokenExpired: () => void;
  onUpsertRow: (sheetName: string, row: Record<string, unknown>) => Promise<boolean>;
  onNavigate: (nav: ActiveNavId) => void;
}

interface PendingGoogleWrite {
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
}

function loadGooglePickerScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Browser required'));
      return;
    }
    if (window.google?.picker) {
      resolve();
      return;
    }
    const existing = document.querySelector('script[src="https://apis.google.com/js/api.js"]');
    const boot = () => {
      if (!window.gapi) {
        reject(new Error('Google API loader unavailable'));
        return;
      }
      window.gapi.load('picker', () => resolve());
    };
    if (existing) {
      boot();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.onload = boot;
    script.onerror = () => reject(new Error('Failed to load Google Picker script'));
    document.body.appendChild(script);
  });
}

export const GoogleWorkspaceHubView: React.FC<GoogleWorkspaceHubViewProps> = ({
  lang,
  workspaces,
  sheetContacts,
  routineBlocks,
  backlinksMap,
  googleUser,
  googleToken,
  liveContacts,
  liveCalendarEvents,
  saving,
  onGoogleConnect,
  onGoogleDisconnect,
  onUpdateLiveContacts,
  onUpdateLiveCalendarEvents,
  onTokenExpired,
  onUpsertRow,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'contacts' | 'photos' | 'calendar' | 'tasks'>('contacts');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [tokenExpiredBanner, setTokenExpiredBanner] = useState(false);

  // Contacts state
  const [contactSearch, setContactSearch] = useState('');
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [manualContact, setManualContact] = useState({
    full_name: '',
    email: '',
    phone: '',
    organization: '',
    role: '',
  });
  const [showManualContactForm, setShowManualContactForm] = useState(false);

  // Photos & Drive Picker state
  const [photos, setPhotos] = useState<GooglePhotoItem[]>([]);
  const [photoSearch, setPhotoSearch] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [photoTargetWs, setPhotoTargetWs] = useState('general');
  const [photoIsPublic, setPhotoIsPublic] = useState(false);
  const [albumLinkTitle, setAlbumLinkTitle] = useState('');
  const [albumLinkUrl, setAlbumLinkUrl] = useState('');

  // Calendar state
  const [calTitle, setCalTitle] = useState('');
  const [calDate, setCalDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [calStartTime, setCalStartTime] = useState('10:00');
  const [calEndTime, setCalEndTime] = useState('11:00');
  const [calDesc, setCalDesc] = useState('');

  // Tasks state
  const [taskLists, setTaskLists] = useState<GoogleTaskListItem[]>([]);
  const [activeTaskListId, setActiveTaskListId] = useState('@default');
  const [googleTasks, setGoogleTasks] = useState<GoogleTaskItem[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');

  // Mandatory explicit confirmation modal for every Google write
  const [pendingWrite, setPendingWrite] = useState<PendingGoogleWrite | null>(null);

  const activeWorkspaces = useMemo(
    () => workspaces.filter((w) => w.status !== 'deleted' && w.status !== 'archived'),
    [workspaces],
  );

  const mergedContacts = useMemo(
    () => mergeContacts(sheetContacts, liveContacts),
    [sheetContacts, liveContacts],
  );

  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    if (!q) return mergedContacts;
    return mergedContacts.filter(
      (c) =>
        (c.full_name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.organization || '').toLowerCase().includes(q),
    );
  }, [mergedContacts, contactSearch]);

  const handleApiError = (res: { ok: boolean; error?: string; googleTokenExpired?: boolean }) => {
    if (res.googleTokenExpired) {
      setTokenExpiredBanner(true);
      onTokenExpired();
      setErrorMsg(
        lang === 'bn'
          ? 'আপনার Google OAuth সেশন মেয়াদোত্তীর্ণ হয়েছে। আবার Connect করুন।'
          : 'Your Google OAuth session expired. Please reconnect your Google account.',
      );
      return true;
    }
    if (!res.ok) {
      setErrorMsg(res.error || 'Google API request failed.');
      return true;
    }
    return false;
  };

  const refreshContacts = async () => {
    if (!googleToken) return;
    setBusy(true);
    setErrorMsg('');
    const res = await fetchGoogleContacts(googleToken);
    setBusy(false);
    if (handleApiError(res)) return;
    setTokenExpiredBanner(false);
    onUpdateLiveContacts(res.contacts || []);
    setStatusMsg(
      lang === 'bn'
        ? `${(res.contacts || []).length} টি Google Contact লোড হয়েছে।`
        : `Loaded ${(res.contacts || []).length} Google Contacts.`,
    );
  };

  const refreshCalendar = async () => {
    if (!googleToken) return;
    setBusy(true);
    setErrorMsg('');
    const res = await fetchGoogleCalendarEvents(googleToken);
    setBusy(false);
    if (handleApiError(res)) return;
    setTokenExpiredBanner(false);
    onUpdateLiveCalendarEvents(res.events || []);
  };

  const refreshTasks = async (listId = activeTaskListId) => {
    if (!googleToken) return;
    setBusy(true);
    setErrorMsg('');
    const res = await fetchGoogleTasks(googleToken, listId);
    setBusy(false);
    if (handleApiError(res)) return;
    setTokenExpiredBanner(false);
    setTaskLists(res.taskLists || []);
    if (res.activeListId) setActiveTaskListId(res.activeListId);
    setGoogleTasks(res.tasks || []);
  };

  const refreshPhotos = async (query = photoSearch) => {
    if (!googleToken) return;
    setBusy(true);
    setErrorMsg('');
    const res = await fetchGooglePhotos(googleToken, query);
    setBusy(false);
    if (handleApiError(res)) return;
    setTokenExpiredBanner(false);
    setPhotos(res.photos || []);
  };

  useEffect(() => {
    if (!googleToken) return;
    if (activeTab === 'contacts' && liveContacts.length === 0) {
      refreshContacts();
    } else if (activeTab === 'calendar' && liveCalendarEvents.length === 0) {
      refreshCalendar();
    } else if (activeTab === 'tasks' && googleTasks.length === 0) {
      refreshTasks();
    } else if (activeTab === 'photos' && photos.length === 0) {
      refreshPhotos();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, googleToken]);

  const syncContactToSheet = async (c: ContactRecord) => {
    const ok = await onUpsertRow('Contacts_Directory', {
      ...c,
      source: c.source || 'google',
      updated_at: new Date().toISOString(),
    });
    if (ok) {
      setStatusMsg(
        lang === 'bn'
          ? `${c.full_name} আপনার Contacts_Directory শিটে সংরক্ষিত হয়েছে।`
          : `Saved ${c.full_name} into Contacts_Directory Sheet.`,
      );
    }
  };

  const syncBatchContactsToSheet = async () => {
    const unsynced = liveContacts.slice(0, 25);
    if (unsynced.length === 0) return;
    setBusy(true);
    let count = 0;
    for (const c of unsynced) {
      const ok = await onUpsertRow('Contacts_Directory', {
        ...c,
        source: 'google',
        updated_at: new Date().toISOString(),
      });
      if (ok) count++;
    }
    setBusy(false);
    setStatusMsg(
      lang === 'bn'
        ? `${count} টি Google কনট্যাক্ট Contacts_Directory শিটে সিংক হয়েছে।`
        : `Synced ${count} Google Contacts to Contacts_Directory Sheet.`,
    );
  };

  const handleSaveManualContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualContact.full_name.trim()) return;
    const ok = await onUpsertRow('Contacts_Directory', {
      id: `ct_${Date.now()}`,
      google_resource_name: '',
      full_name: manualContact.full_name.trim(),
      email: manualContact.email.trim(),
      phone: manualContact.phone.trim(),
      organization: manualContact.organization.trim(),
      role: manualContact.role.trim(),
      photo_url: '',
      notes: '',
      source: 'manual',
      updated_at: new Date().toISOString(),
    });
    if (ok) {
      setManualContact({ full_name: '', email: '', phone: '', organization: '', role: '' });
      setShowManualContactForm(false);
    }
  };

  const savePhotoToVault = async (item: {
    id: string;
    name: string;
    mimeType: string;
    previewUrl: string;
    driveUrl: string;
    sizeBytes?: number;
    tags?: string;
  }) => {
    const ok = await onUpsertRow('Media_Index', {
      id: `gp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      file_name: item.name,
      mime_type: item.mimeType || 'image/jpeg',
      size_bytes: item.sizeBytes || 0,
      drive_file_id: item.id,
      drive_url: item.driveUrl,
      preview_url: item.previewUrl,
      workspace_id: photoTargetWs,
      tags: item.tags || 'google-photos',
      is_public: photoIsPublic,
      uploaded_at: new Date().toISOString(),
    });
    if (ok) {
      setStatusMsg(
        lang === 'bn'
          ? `"${item.name}" Media Vault-এ যুক্ত হয়েছে — এখন যেকোনো নোটে @media দিয়ে মেনশন করা যাবে।`
          : `Saved "${item.name}" to Media Vault — now mentionable via @media anywhere.`,
      );
    }
  };

  const handleOpenGooglePicker = async () => {
    if (!googleToken) return;
    setErrorMsg('');
    try {
      await loadGooglePickerScript();
      if (!window.google?.picker) {
        throw new Error('Google Picker library failed to initialize.');
      }
      const origins = (window.location as unknown as { ancestorOrigins?: DOMStringList })
        .ancestorOrigins;
      const pickerOrigin =
        origins && origins.length > 0 ? origins[0] : window.location.origin;

      const builder = new window.google.picker.PickerBuilder();
      builder.addView(window.google.picker.ViewId.DOCS_IMAGES);
      builder.setOAuthToken(googleToken);
      builder.setOrigin(pickerOrigin);
      builder.setCallback((data: Record<string, unknown>) => {
        if (data.action === window.google?.picker?.Action.PICKED) {
          const docs = (data.docs as Array<Record<string, unknown>>) || [];
          for (const doc of docs) {
            const fileId = String(doc.id || '');
            const fileName = String(doc.name || 'Google Photo');
            const mimeType = String(doc.mimeType || 'image/jpeg');
            const url = String(doc.url || `https://drive.google.com/file/d/${fileId}/view`);
            const previewUrl = `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
            savePhotoToVault({
              id: fileId,
              name: fileName,
              mimeType,
              previewUrl,
              driveUrl: url,
              tags: 'google-picker',
            });
          }
        }
      });
      const picker = builder.build();
      picker.setVisible(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to launch Google Picker.');
    }
  };

  const handleSaveAlbumLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!albumLinkTitle.trim() || !albumLinkUrl.trim()) return;
    await savePhotoToVault({
      id: `album_${Date.now()}`,
      name: albumLinkTitle.trim(),
      mimeType: 'application/vnd.google-photos.album',
      previewUrl: '',
      driveUrl: albumLinkUrl.trim(),
      tags: 'google-photos-album',
    });
    setAlbumLinkTitle('');
    setAlbumLinkUrl('');
  };

  const requestCreateCalendarEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleToken || !calTitle.trim()) return;
    const startIso = `${calDate}T${calStartTime}:00Z`;
    const endIso = `${calDate}T${calEndTime}:00Z`;
    setPendingWrite({
      title: lang === 'bn' ? 'Google Calendar ইভেন্ট তৈরি নিশ্চিত করুন' : 'Confirm Google Calendar Event',
      description: `${calTitle.trim()} · ${calDate} (${calStartTime}–${calEndTime})`,
      onConfirm: async () => {
        setBusy(true);
        const res = await createGoogleCalendarEvent(googleToken, {
          summary: calTitle.trim(),
          description: calDesc.trim(),
          startIso,
          endIso,
        });
        setBusy(false);
        if (handleApiError(res)) return;
        setCalTitle('');
        setCalDesc('');
        setStatusMsg(lang === 'bn' ? 'ইভেন্ট Google Calendar-এ যুক্ত হয়েছে।' : 'Event added to Google Calendar.');
        await refreshCalendar();
      },
    });
  };

  const requestPushRoutineToCalendar = (block: RoutineBlock) => {
    if (!googleToken) return;
    const date = block.block_date || new Date().toISOString().slice(0, 10);
    const start = block.start_time || '09:00';
    const end = block.end_time || '10:00';
    setPendingWrite({
      title: lang === 'bn' ? 'রুটিন ব্লক ক্যালেন্ডারে পাঠান?' : 'Push Routine Block to Google Calendar?',
      description: `${block.title} · ${date} (${start}–${end})`,
      onConfirm: async () => {
        setBusy(true);
        const res = await createGoogleCalendarEvent(googleToken, {
          summary: block.title,
          description: block.notes || 'Synced from LifeOS Routine Block',
          startIso: `${date}T${start}:00Z`,
          endIso: `${date}T${end}:00Z`,
        });
        setBusy(false);
        if (handleApiError(res)) return;
        setStatusMsg(lang === 'bn' ? 'রুটিন ব্লক Google Calendar-এ যুক্ত হয়েছে।' : 'Routine block added to Calendar.');
        await refreshCalendar();
      },
    });
  };

  const requestCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleToken || !newTaskTitle.trim()) return;
    setPendingWrite({
      title: lang === 'bn' ? 'নতুন Google Task তৈরি নিশ্চিত করুন' : 'Confirm New Google Task',
      description: `${newTaskTitle.trim()}${newTaskDue ? ` · Due ${newTaskDue}` : ''}`,
      onConfirm: async () => {
        setBusy(true);
        const res = await createGoogleTask(googleToken, {
          listId: activeTaskListId,
          title: newTaskTitle.trim(),
          due: newTaskDue || undefined,
        });
        setBusy(false);
        if (handleApiError(res)) return;
        setNewTaskTitle('');
        setNewTaskDue('');
        setStatusMsg(lang === 'bn' ? 'টাস্ক Google Tasks-এ যুক্ত হয়েছে।' : 'Task added to Google Tasks.');
        await refreshTasks(activeTaskListId);
      },
    });
  };

  const requestToggleGoogleTask = (task: GoogleTaskItem) => {
    if (!googleToken) return;
    const nextCompleted = task.status !== 'completed';
    setPendingWrite({
      title: lang === 'bn' ? 'Google Task স্ট্যাটাস পরিবর্তন?' : 'Update Google Task Status?',
      description: `${task.title} -> ${nextCompleted ? 'Completed' : 'Needs Action'}`,
      onConfirm: async () => {
        setBusy(true);
        const res = await updateGoogleTaskStatus(googleToken, {
          listId: task.listId || activeTaskListId,
          taskId: task.id,
          completed: nextCompleted,
        });
        setBusy(false);
        if (handleApiError(res)) return;
        await refreshTasks(activeTaskListId);
      },
    });
  };

  const importTaskToTreePlan = async (task: GoogleTaskItem) => {
    const ok = await onUpsertRow('Plan_Nodes', {
      id: `pn_gt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      workspace_id: 'general',
      parent_id: '',
      title: task.title,
      node_type: 'task',
      status: task.status === 'completed' ? 'done' : 'todo',
      priority: 'medium',
      due_date: task.due ? task.due.slice(0, 10) : '',
      progress_pct: task.status === 'completed' ? 100 : 0,
      rich_content: task.notes || '',
      mentions_json: '[]',
      sort_order: Date.now() % 100000,
      is_public: false,
      google_task_id: task.id,
    });
    if (ok) {
      setStatusMsg(
        lang === 'bn'
          ? `"${task.title}" আপনার Tree Planner-এ ইমপোর্ট হয়েছে।`
          : `Imported "${task.title}" into your Tree Planner.`,
      );
    }
  };

  const selectedContact = mergedContacts.find((c) => c.id === selectedContactId) || null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'গুগল ওয়ার্কস্পেস লাইভ হাব' : 'Google Workspace Live Hub'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'Google Contacts (People API), Calendar, Tasks এবং Photos / Drive Picker সরাসরি OAuth সংযোগ'
              : 'Live OAuth integration for Google Contacts, Calendar, Tasks & Drive/Photos Picker (memory-only token)'}
          </p>
        </div>

        {googleUser && googleToken ? (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="min-w-0 text-right">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                {googleUser.displayName}
              </p>
              <p className="truncate font-mono text-[11px] text-slate-500">{googleUser.email}</p>
            </div>
            <button
              type="button"
              onClick={onGoogleDisconnect}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'বিচ্ছিন্ন' : 'Disconnect'}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onGoogleConnect}
            className="inline-flex items-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {/* Official Google 4-color G mark */}
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29A11.96 11.96 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>{lang === 'bn' ? 'Sign in with Google' : 'Sign in with Google'}</span>
          </button>
        )}
      </div>

      {/* Inline Token Expiry or Status Banners */}
      {tokenExpiredBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'Google অ্যাক্সেস টোকেন মেয়াদোত্তীর্ণ হয়েছে। লাইভ সিংক চালু রাখতে পুনরায় সাইন ইন করুন।'
                : 'Google OAuth access token expired. Reconnect to continue live syncing.'}
            </span>
          </div>
          <button
            type="button"
            onClick={onGoogleConnect}
            className="rounded-lg bg-amber-700 px-3 py-1 font-semibold text-white hover:bg-amber-800 cursor-pointer"
          >
            {lang === 'bn' ? 'পুনরায় যুক্ত করুন' : 'Reconnect Google'}
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg('')}
            className="text-emerald-700 hover:underline dark:text-emerald-300 cursor-pointer"
          >
            {lang === 'bn' ? 'বন্ধ' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            { id: 'contacts', icon: Users, bn: 'কনট্যাক্টস (People API)', en: 'Contacts' },
            { id: 'photos', icon: ImageIcon, bn: 'ফটোস ও ড্রাইভ পিকার', en: 'Photos & Picker' },
            { id: 'calendar', icon: Calendar, bn: 'ক্যালেন্ডার', en: 'Calendar' },
            { id: 'tasks', icon: ListChecks, bn: 'গুগল টাস্কস', en: 'Tasks' },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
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

      {/* Signed-out Clean Connect Callout for Live Tabs */}
      {!googleToken && activeTab !== 'contacts' && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <Cloud className="mx-auto mb-3 h-9 w-9 text-teal-600 dark:text-teal-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'লাইভ Google Workspace সংযুক্ত করুন'
              : 'Connect Your Google Workspace Account'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'সরাসরি আপনার Google Contacts, Calendar ইভেন্ট, Google Tasks এবং Google Drive/Photos পিকার ব্যবহার করতে নিচের বাটনে ক্লিক করুন। অ্যাক্সেস টোকেন কেবল ব্রাউজার মেমোরিতে থাকবে।'
              : 'Connect once with Google OAuth to browse live Contacts, Calendar events, Google Tasks, and your Google Drive / Photos images. Access tokens stay strictly in memory and are never persisted to disk.'}
          </p>
          <button
            type="button"
            onClick={onGoogleConnect}
            className="mt-5 inline-flex items-center gap-2.5 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-white cursor-pointer"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29A11.96 11.96 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>Sign in with Google</span>
          </button>
        </div>
      )}

      {/* TAB 1: CONTACTS (Google People API + Local Contacts_Directory Sheet) */}
      {activeTab === 'contacts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder={lang === 'bn' ? 'নাম, ইমেইল, ফোন বা প্রতিষ্ঠান খুঁজুন...' : 'Search name, email, phone, org...'}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowManualContactForm((p) => !p)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'ম্যানুয়াল কনট্যাক্ট' : 'Add Manual'}</span>
              </button>

              {googleToken && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={refreshContacts}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                    <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Sync Live'}</span>
                  </button>
                  {liveContacts.length > 0 && (
                    <button
                      type="button"
                      disabled={busy || saving}
                      onClick={syncBatchContactsToSheet}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>
                        {lang === 'bn' ? 'শিটে সিংক করুন (Top 25)' : 'Save to Sheet (Top 25)'}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {showManualContactForm && (
            <form
              onSubmit={handleSaveManualContact}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <input
                type="text"
                required
                value={manualContact.full_name}
                onChange={(e) => setManualContact({ ...manualContact, full_name: e.target.value })}
                placeholder={lang === 'bn' ? 'পূর্ণ নাম *' : 'Full Name *'}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="email"
                value={manualContact.email}
                onChange={(e) => setManualContact({ ...manualContact, email: e.target.value })}
                placeholder="Email"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={manualContact.phone}
                onChange={(e) => setManualContact({ ...manualContact, phone: e.target.value })}
                placeholder="Phone"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={manualContact.organization}
                onChange={(e) =>
                  setManualContact({ ...manualContact, organization: e.target.value })
                }
                placeholder={lang === 'bn' ? 'প্রতিষ্ঠান' : 'Organization'}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Contact'}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div
              className={`${
                selectedContact ? 'lg:col-span-7' : 'lg:col-span-12'
              } rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden`}
            >
              {filteredContacts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {googleToken
                    ? lang === 'bn'
                      ? 'কোনো কনট্যাক্ট পাওয়া যায়নি।'
                      : 'No contacts matched your search.'
                    : lang === 'bn'
                      ? 'আপনার Contacts_Directory শিট এখনো ফাঁকা। Google Sign-In করে লাইভ কনট্যাক্ট আনুন অথবা ম্যানুয়ালি যোগ করুন।'
                      : 'Your Contacts_Directory Sheet is empty. Sign in with Google above to load live Contacts, or add one manually.'}
                </div>
              ) : (
                <ul className="max-h-[520px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                  {filteredContacts.map((c) => {
                    const refs = (backlinksMap.get(`contact:${c.id}`) || []).length;
                    return (
                      <li
                        key={c.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedContactId(c.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                        >
                          {c.photo_url && !failedImages[c.id] ? (
                            <img
                              src={c.photo_url}
                              alt={c.full_name}
                              referrerPolicy="no-referrer"
                              onError={() => setFailedImages((p) => ({ ...p, [c.id]: true }))}
                              className="h-8 w-8 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {(c.full_name || '?').slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {c.full_name}
                              {refs > 0 && (
                                <span className="ml-2 font-mono text-[11px] font-normal text-teal-700 dark:text-teal-400">
                                  · {refs} {lang === 'bn' ? 'রেফ' : 'refs'}
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {[c.organization, c.phone, c.email].filter(Boolean).join(' · ') ||
                                c.source}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => syncContactToSheet(c)}
                          className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          {lang === 'bn' ? 'শিটে সেভ' : 'Save to Sheet'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {selectedContact && (
              <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {selectedContact.full_name}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {[selectedContact.role, selectedContact.organization]
                        .filter(Boolean)
                        .join(' · ') || selectedContact.source}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedContactId(null)}
                    className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {lang === 'bn' ? 'বন্ধ' : 'Close'}
                  </button>
                </div>

                <div className="space-y-2 text-xs">
                  {selectedContact.email && (
                    <a
                      href={`mailto:${selectedContact.email}`}
                      className="flex items-center gap-2 text-teal-700 hover:underline dark:text-teal-400"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>{selectedContact.email}</span>
                    </a>
                  )}
                  {selectedContact.phone && (
                    <a
                      href={`tel:${selectedContact.phone}`}
                      className="flex items-center gap-2 font-mono text-teal-700 hover:underline dark:text-teal-400"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{selectedContact.phone}</span>
                    </a>
                  )}
                </div>

                <BacklinksPanel
                  lang={lang}
                  backlinks={backlinksMap.get(`contact:${selectedContact.id}`) || []}
                  onNavigate={onNavigate}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PHOTOS & DRIVE PICKER */}
      {activeTab === 'photos' && googleToken && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenGooglePicker}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'Google Picker দিয়ে ছবি নির্বাচন' : 'Open Google Photos / Drive Picker'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => refreshPhotos(photoSearch)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                  <span>{lang === 'bn' ? 'ছবি রিফ্রেশ' : 'Reload Images'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={photoTargetWs}
                  onChange={(e) => setPhotoTargetWs(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="general">{lang === 'bn' ? 'সেভ টার্গেট: সাধারণ' : 'Save to: General'}</option>
                  {activeWorkspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {pickLabel(lang, w.name_bn, w.name_en)}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={photoIsPublic}
                    onChange={(e) => setPhotoIsPublic(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-teal-600"
                  />
                  <span>{lang === 'bn' ? 'পাবলিক গ্যালারি' : 'Public Gallery'}</span>
                </label>
              </div>
            </div>

            {/* Search Drive/Photos Images */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                refreshPhotos(photoSearch);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={photoSearch}
                onChange={(e) => setPhotoSearch(e.target.value)}
                placeholder={lang === 'bn' ? 'Google Drive / Photos ছবির নাম খুঁজুন...' : 'Search image filename...'}
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {lang === 'bn' ? 'খুঁজুন' : 'Search'}
              </button>
            </form>

            {/* Google Photos Shared Album Link Saver */}
            <form
              onSubmit={handleSaveAlbumLink}
              className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800"
            >
              <Link2 className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={albumLinkTitle}
                onChange={(e) => setAlbumLinkTitle(e.target.value)}
                placeholder={lang === 'bn' ? 'Google Photos অ্যালবাম নাম' : 'Google Photos album title'}
                className="w-44 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="url"
                value={albumLinkUrl}
                onChange={(e) => setAlbumLinkUrl(e.target.value)}
                placeholder="https://photos.app.goo.gl/..."
                className="min-w-[200px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={saving || !albumLinkTitle.trim() || !albumLinkUrl.trim()}
                className="rounded-lg border border-teal-700 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-50 dark:border-teal-500 dark:text-teal-300 cursor-pointer"
              >
                {lang === 'bn' ? 'অ্যালবাম যুক্ত করুন' : 'Pin Album to Vault'}
              </button>
            </form>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="aspect-4/3 bg-slate-100 dark:bg-slate-950">
                  {photo.thumbnailLink && !failedImages[photo.id] ? (
                    <img
                      src={photo.thumbnailLink}
                      alt={photo.name}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((p) => ({ ...p, [photo.id]: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-400">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}
                </div>
                <div className="p-2.5 space-y-2">
                  <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                    {photo.name}
                  </p>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        savePhotoToVault({
                          id: photo.id,
                          name: photo.name,
                          mimeType: photo.mimeType,
                          previewUrl:
                            photo.thumbnailLink ||
                            `https://drive.google.com/thumbnail?id=${photo.id}&sz=w1000`,
                          driveUrl:
                            photo.webViewLink ||
                            `https://drive.google.com/file/d/${photo.id}/view`,
                          sizeBytes: Number(photo.size || 0),
                        })
                      }
                      className="rounded bg-teal-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-teal-800 cursor-pointer"
                    >
                      {lang === 'bn' ? '+ ভল্টে সেভ' : '+ Save to Vault'}
                    </button>
                    {photo.webViewLink && (
                      <a
                        href={photo.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded p-1 text-slate-400 hover:text-teal-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: GOOGLE CALENDAR */}
      {activeTab === 'calendar' && googleToken && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'আসন্ন ৩০ দিনের ক্যালেন্ডার ইভেন্ট' : 'Upcoming 30-Day Calendar Events'}
              </h3>
              <button
                type="button"
                disabled={busy}
                onClick={refreshCalendar}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${busy ? 'animate-spin' : ''}`} />
                <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
              </button>
            </div>

            {liveCalendarEvents.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                {lang === 'bn' ? 'আগামী ৩০ দিনে কোনো ইভেন্ট নেই।' : 'No events scheduled in the next 30 days.'}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {liveCalendarEvents.map((ev) => (
                  <li key={ev.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{ev.summary}</p>
                      <p className="font-mono text-[11px] tabular-nums text-slate-500">
                        {ev.start.replace('T', ' ').slice(0, 16)}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </p>
                    </div>
                    {ev.htmlLink && (
                      <a
                        href={ev.htmlLink}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 text-teal-700 hover:underline dark:text-teal-400"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={requestCreateCalendarEvent}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3"
            >
              <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <CalendarPlus className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <span>{lang === 'bn' ? 'নতুন ক্যালেন্ডার ইভেন্ট' : 'Create Calendar Event'}</span>
              </h4>
              <input
                type="text"
                required
                value={calTitle}
                onChange={(e) => setCalTitle(e.target.value)}
                placeholder={lang === 'bn' ? 'ইভেন্টের নাম *' : 'Event title *'}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  value={calDate}
                  onChange={(e) => setCalDate(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="time"
                  value={calStartTime}
                  onChange={(e) => setCalStartTime(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="time"
                  value={calEndTime}
                  onChange={(e) => setCalEndTime(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <textarea
                rows={2}
                value={calDesc}
                onChange={(e) => setCalDesc(e.target.value)}
                placeholder={lang === 'bn' ? 'বিবরণ (ঐচ্ছিক)' : 'Description (optional)'}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
              >
                {lang === 'bn' ? 'Google Calendar-এ যোগ করুন' : 'Schedule on Google Calendar'}
              </button>
            </form>

            {routineBlocks.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-2">
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {lang === 'bn'
                    ? 'রুটিন টাইম ব্লক দ্রুত ক্যালেন্ডারে পাঠান'
                    : 'Push LifeOS Routine Blocks'}
                </h4>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {routineBlocks.slice(0, 6).map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {b.title}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {b.block_date} · {b.start_time}–{b.end_time}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => requestPushRoutineToCalendar(b)}
                        className="shrink-0 rounded border border-teal-600 px-2 py-1 text-[11px] font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-300 cursor-pointer"
                      >
                        {lang === 'bn' ? 'পাঠান' : 'Push'}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: GOOGLE TASKS */}
      {activeTab === 'tasks' && googleToken && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={activeTaskListId}
                onChange={(e) => {
                  setActiveTaskListId(e.target.value);
                  refreshTasks(e.target.value);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
              >
                {taskLists.length === 0 ? (
                  <option value="@default">Default List</option>
                ) : (
                  taskLists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => refreshTasks(activeTaskListId)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${busy ? 'animate-spin' : ''}`} />
                <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          <form onSubmit={requestCreateTask} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder={lang === 'bn' ? 'নতুন Google Task লিখুন...' : 'Add a new Google Task...'}
              className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="date"
              value={newTaskDue}
              onChange={(e) => setNewTaskDue(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={busy || !newTaskTitle.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'টাস্ক যোগ' : 'Add Task'}</span>
            </button>
          </form>

          {googleTasks.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              {lang === 'bn' ? 'এই লিস্টে কোনো Google Task নেই।' : 'No Google Tasks in this list.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {googleTasks.map((t) => {
                const done = t.status === 'completed';
                return (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => requestToggleGoogleTask(t)}
                        className={`shrink-0 cursor-pointer ${
                          done ? 'text-emerald-600' : 'text-slate-400 hover:text-teal-600'
                        }`}
                      >
                        {done ? (
                          <CheckSquare className="h-4 w-4" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`truncate font-medium ${
                            done
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {t.title}
                        </p>
                        {t.due && (
                          <p className="font-mono text-[11px] text-slate-400">
                            Due {t.due.slice(0, 10)}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => importTaskToTreePlan(t)}
                      className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-teal-700 hover:bg-teal-50 dark:border-slate-700 dark:text-teal-400 cursor-pointer"
                    >
                      {lang === 'bn' ? 'ট্রি প্ল্যানে আনুন' : 'Import to Tree Plan'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Mandatory Explicit Confirmation Modal before ANY Google Write */}
      {pendingWrite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setPendingWrite(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {pendingWrite.title}
            </h4>
            <p className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-300">
              {pendingWrite.description}
            </p>
            <p className="mt-2 text-[11px] text-slate-500">
              {lang === 'bn'
                ? 'এটি সরাসরি আপনার সংযুক্ত Google অ্যাকাউন্টে পরিবর্তন করবে।'
                : 'This action will write directly to your connected Google account.'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingWrite(null)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const fn = pendingWrite.onConfirm;
                  setPendingWrite(null);
                  await fn();
                }}
                className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                {lang === 'bn' ? 'নিশ্চিত করুন' : 'Confirm Action'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
