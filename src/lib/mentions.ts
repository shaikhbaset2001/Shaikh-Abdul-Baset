import { pickLabel } from '../i18n/translations';
import type { ActiveNavId, ContactRecord, LangMode, LifeOSBundle } from '../types/lifeos';

export type MentionEntityType =
  | 'finance'
  | 'account'
  | 'domain'
  | 'record'
  | 'contact'
  | 'date'
  | 'goal'
  | 'habit'
  | 'media'
  | 'plan'
  | 'note';

export interface MentionToken {
  type: MentionEntityType;
  id: string;
  label: string;
}

export interface MentionCandidate {
  type: MentionEntityType;
  category: 'finance' | 'domain' | 'contact' | 'date' | 'discipline' | 'media' | 'planner';
  id: string;
  label: string;
  subtitle: string;
  navTarget?: ActiveNavId;
  searchBlob: string;
  details?: Record<string, string>;
}

export interface BacklinkEntry {
  sourceType: 'note' | 'plan' | 'review' | 'record';
  sourceId: string;
  sourceTitle: string;
  navTarget: ActiveNavId;
  snippet: string;
}

export const MENTION_TOKEN_REGEX = /\[\[([a-z_]+):([^|\]]+)\|([^\]]+)\]\]/gi;

export function formatMentionToken(type: MentionEntityType, id: string, label: string): string {
  const cleanLabel = label.replace(/[\[\]|]/g, ' ').replace(/\s+/g, ' ').trim();
  return `[[${type}:${id}|${cleanLabel}]]`;
}

export function extractMentionTokens(text: string): MentionToken[] {
  if (!text) return [];
  const results: MentionToken[] = [];
  const seen = new Set<string>();
  const regex = new RegExp(MENTION_TOKEN_REGEX.source, 'gi');
  let match: RegExpExecArray | null = regex.exec(text);
  while (match) {
    const type = match[1].toLowerCase() as MentionEntityType;
    const id = match[2];
    const label = match[3];
    const key = `${type}:${id}`;
    if (!seen.has(key)) {
      seen.add(key);
      results.push({ type, id, label });
    }
    match = regex.exec(text);
  }
  return results;
}

export function serializeMentionsJson(text: string): string {
  const tokens = extractMentionTokens(text);
  return tokens.length > 0 ? JSON.stringify(tokens) : '[]';
}

export function stripMentionMarkup(text: string): string {
  if (!text) return '';
  return text.replace(MENTION_TOKEN_REGEX, (_m, _t, _id, label) => `@${label}`);
}

export function mergeContacts(
  sheetContacts: ContactRecord[] = [],
  liveGoogleContacts: ContactRecord[] = [],
): ContactRecord[] {
  const map = new Map<string, ContactRecord>();
  for (const c of sheetContacts) {
    const key = (c.google_resource_name || c.email || c.full_name || c.id).toLowerCase();
    map.set(key, c);
  }
  for (const g of liveGoogleContacts) {
    const key = (g.google_resource_name || g.email || g.full_name || g.id).toLowerCase();
    if (!map.has(key)) {
      map.set(key, g);
    } else {
      const existing = map.get(key)!;
      map.set(key, {
        ...existing,
        photo_url: g.photo_url || existing.photo_url,
        phone: g.phone || existing.phone,
        email: g.email || existing.email,
        organization: g.organization || existing.organization,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    String(a.full_name || '').localeCompare(String(b.full_name || '')),
  );
}

function addDaysIso(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function buildMentionCatalog(
  bundle: LifeOSBundle,
  liveGoogleContacts: ContactRecord[],
  lang: LangMode,
): MentionCandidate[] {
  const list: MentionCandidate[] = [];

  // 1. Smart Date Shortcuts
  const todayIso = addDaysIso(0);
  const tomorrowIso = addDaysIso(1);
  const nextWeekIso = addDaysIso(7);
  list.push(
    {
      type: 'date',
      category: 'date',
      id: todayIso,
      label: todayIso,
      subtitle: lang === 'bn' ? 'আজকের তারিখ (Today)' : 'Today',
      searchBlob: `today date আজ ${todayIso}`.toLowerCase(),
      details: { date: todayIso, label: lang === 'bn' ? 'আজ' : 'Today' },
    },
    {
      type: 'date',
      category: 'date',
      id: tomorrowIso,
      label: tomorrowIso,
      subtitle: lang === 'bn' ? 'আগামীকাল (Tomorrow)' : 'Tomorrow',
      searchBlob: `tomorrow date আগামীকাল ${tomorrowIso}`.toLowerCase(),
      details: { date: tomorrowIso, label: lang === 'bn' ? 'আগামীকাল' : 'Tomorrow' },
    },
    {
      type: 'date',
      category: 'date',
      id: nextWeekIso,
      label: nextWeekIso,
      subtitle: lang === 'bn' ? 'আগামী সপ্তাহ (+7 days)' : 'Next Week (+7d)',
      searchBlob: `next week date আগামী সপ্তাহ ${nextWeekIso}`.toLowerCase(),
      details: { date: nextWeekIso, label: lang === 'bn' ? 'আগামী সপ্তাহ' : 'Next Week' },
    },
  );

  // 2. Finance Accounts & Ledger Entries
  for (const acc of bundle.accounts) {
    if (acc.status === 'archived') continue;
    list.push({
      type: 'account',
      category: 'finance',
      id: acc.id,
      label: `${acc.name} (${acc.currency})`,
      subtitle: `${acc.account_type} · Opening ${acc.opening_balance} ${acc.currency}`,
      navTarget: 'finance',
      searchBlob: `finance account ${acc.name} ${acc.account_type} ${acc.currency}`.toLowerCase(),
      details: {
        kind: lang === 'bn' ? 'অ্যাকাউন্ট' : 'Account',
        currency: acc.currency,
        type: acc.account_type,
      },
    });
  }

  for (const tx of bundle.ledger.slice(0, 120)) {
    const sign = tx.tx_type === 'income' ? '+' : tx.tx_type === 'expense' ? '-' : '⇄';
    const label = `${tx.category} ${sign}${tx.amount} ${tx.currency} (${tx.tx_date})`;
    list.push({
      type: 'finance',
      category: 'finance',
      id: tx.id,
      label,
      subtitle: `${tx.tx_type} · ${tx.description || tx.tx_date}`,
      navTarget: 'finance',
      searchBlob: `finance ledger hisab হিসাব ${tx.category} ${tx.tx_type} ${tx.amount} ${tx.currency} ${tx.tx_date} ${tx.description}`.toLowerCase(),
      details: {
        kind: tx.tx_type,
        amount: `${sign}${tx.amount} ${tx.currency}`,
        date: tx.tx_date,
        description: tx.description || '',
      },
    });
  }

  // 3. Workspaces & Dynamic Domain Records
  const activeWorkspaces = bundle.workspaces.filter(
    (w) => w.status !== 'deleted' && w.status !== 'archived',
  );
  for (const ws of activeWorkspaces) {
    const wsName = pickLabel(lang, ws.name_bn, ws.name_en);
    list.push({
      type: 'domain',
      category: 'domain',
      id: ws.id,
      label: wsName,
      subtitle: `${ws.category} · ${ws.sheet_tab}`,
      navTarget: `ws:${ws.id}`,
      searchBlob: `domain workspace project ${ws.name_bn} ${ws.name_en} ${ws.category}`.toLowerCase(),
      details: {
        kind: lang === 'bn' ? 'ডোমেইন / প্রজেক্ট' : 'Workspace',
        category: ws.category,
      },
    });

    const recs = bundle.domainRecords[ws.id] || [];
    for (const rec of recs.slice(0, 60)) {
      const recTitle = String(rec.title || rec.name || rec.id || '');
      list.push({
        type: 'record',
        category: 'domain',
        id: `${ws.id}::${rec.id}`,
        label: `${wsName}: ${recTitle}`,
        subtitle: rec.status ? `${wsName} · ${String(rec.status)}` : wsName,
        navTarget: `ws:${ws.id}`,
        searchBlob: `record ${wsName} ${recTitle} ${String(rec.status || '')}`.toLowerCase(),
        details: {
          workspace: wsName,
          status: String(rec.status || ''),
        },
      });
    }
  }

  // 4. Contacts (Merged Live Google Contacts + Contacts_Directory Sheet)
  const contacts = mergeContacts(bundle.contacts || [], liveGoogleContacts);
  for (const c of contacts) {
    list.push({
      type: 'contact',
      category: 'contact',
      id: c.id,
      label: c.full_name,
      subtitle: [c.role, c.organization, c.phone || c.email].filter(Boolean).join(' · ') || c.source,
      navTarget: 'google_hub',
      searchBlob: `contact person মানুষ ${c.full_name} ${c.email} ${c.phone} ${c.organization} ${c.role}`.toLowerCase(),
      details: {
        email: c.email || '',
        phone: c.phone || '',
        organization: c.organization || '',
        role: c.role || '',
      },
    });
  }

  // 5. Discipline Goals & Habits
  for (const g of bundle.goals) {
    list.push({
      type: 'goal',
      category: 'discipline',
      id: g.id,
      label: g.title,
      subtitle: `${g.progress_percent}% · ${g.target_date || g.status}`,
      navTarget: 'discipline',
      searchBlob: `goal লক্ষ্য ${g.title} ${g.status}`.toLowerCase(),
      details: {
        progress: `${g.progress_percent}%`,
        target: g.target_date || '',
        status: g.status,
      },
    });
  }

  for (const h of bundle.habits) {
    const hTitle = pickLabel(lang, h.title_bn, h.title_en);
    list.push({
      type: 'habit',
      category: 'discipline',
      id: h.id,
      label: hTitle,
      subtitle: `${h.frequency} · ${h.target_per_week}/wk`,
      navTarget: 'discipline',
      searchBlob: `habit অভ্যাস ${h.title_bn} ${h.title_en} ${h.frequency}`.toLowerCase(),
      details: { frequency: h.frequency },
    });
  }

  // 6. Media Vault Files & Photos
  for (const m of bundle.media.slice(0, 80)) {
    list.push({
      type: 'media',
      category: 'media',
      id: m.id,
      label: m.file_name,
      subtitle: `${m.mime_type}${m.tags ? ` · ${m.tags}` : ''}`,
      navTarget: 'media',
      searchBlob: `media file photo ছবি ${m.file_name} ${m.tags} ${m.mime_type}`.toLowerCase(),
      details: {
        url: m.drive_url || m.preview_url || '',
        mime: m.mime_type,
        tags: m.tags || '',
      },
    });
  }

  // 7. Tree Plan Nodes & Knowledge Notes
  for (const p of (bundle.planNodes || []).slice(0, 100)) {
    list.push({
      type: 'plan',
      category: 'planner',
      id: p.id,
      label: p.title,
      subtitle: `${p.node_type} · ${p.status}${p.due_date ? ` · ${p.due_date}` : ''}`,
      navTarget: p.workspace_id && p.workspace_id !== 'general' ? `ws:${p.workspace_id}` : 'planner',
      searchBlob: `plan tree node ট্রি প্ল্যান ${p.title} ${p.node_type} ${p.status}`.toLowerCase(),
      details: {
        type: p.node_type,
        status: p.status,
        due: p.due_date || '',
      },
    });
  }

  for (const n of (bundle.knowledgeNotes || []).slice(0, 100)) {
    list.push({
      type: 'note',
      category: 'planner',
      id: n.id,
      label: n.title,
      subtitle: `${n.category}${n.tags ? ` · ${n.tags}` : ''}`,
      navTarget: n.workspace_id && n.workspace_id !== 'general' ? `ws:${n.workspace_id}` : 'planner',
      searchBlob: `note নোট ${n.title} ${n.category} ${n.tags}`.toLowerCase(),
      details: { category: n.category, tags: n.tags || '' },
    });
  }

  return list;
}

export function buildBacklinksIndex(
  bundle: LifeOSBundle,
  lang: LangMode,
): Map<string, BacklinkEntry[]> {
  const map = new Map<string, BacklinkEntry[]>();

  const pushEntry = (key: string, entry: BacklinkEntry) => {
    const existing = map.get(key) || [];
    if (!existing.some((e) => e.sourceType === entry.sourceType && e.sourceId === entry.sourceId)) {
      existing.push(entry);
      map.set(key, existing);
    }
  };

  const scanText = (
    text: string,
    sourceType: BacklinkEntry['sourceType'],
    sourceId: string,
    sourceTitle: string,
    navTarget: ActiveNavId,
  ) => {
    if (!text) return;
    const tokens = extractMentionTokens(text);
    if (tokens.length === 0) return;
    const snippet = stripMentionMarkup(text).replace(/\s+/g, ' ').trim().slice(0, 110);
    for (const tok of tokens) {
      pushEntry(`${tok.type}:${tok.id}`, {
        sourceType,
        sourceId,
        sourceTitle,
        navTarget,
        snippet,
      });
    }
  };

  for (const n of bundle.knowledgeNotes || []) {
    const nav: ActiveNavId =
      n.workspace_id && n.workspace_id !== 'general' ? `ws:${n.workspace_id}` : 'planner';
    scanText(n.content || '', 'note', n.id, n.title || 'Untitled Note', nav);
  }

  for (const p of bundle.planNodes || []) {
    const nav: ActiveNavId =
      p.workspace_id && p.workspace_id !== 'general' ? `ws:${p.workspace_id}` : 'planner';
    scanText(p.rich_content || '', 'plan', p.id, p.title || 'Untitled Plan', nav);
  }

  for (const r of bundle.reviews || []) {
    const combined = `${r.highlights || ''}\n${r.lessons || ''}\n${r.improvements || ''}`;
    scanText(combined, 'review', r.id, `${r.period_type} · ${r.period_label}`, 'discipline');
  }

  for (const ws of bundle.workspaces || []) {
    if (ws.status === 'deleted') continue;
    const wsName = pickLabel(lang, ws.name_bn, ws.name_en);
    const recs = bundle.domainRecords[ws.id] || [];
    for (const rec of recs) {
      const recTitle = `${wsName}: ${String(rec.title || rec.name || rec.id)}`;
      const blob = Object.values(rec)
        .filter((v) => typeof v === 'string' && v.includes('[['))
        .join('\n');
      if (blob) {
        scanText(blob, 'record', `${ws.id}::${rec.id}`, recTitle, `ws:${ws.id}`);
      }
    }
  }

  return map;
}

export interface SlashCommandItem {
  id: string;
  command: string;
  labelBn: string;
  labelEn: string;
  descriptionBn: string;
  descriptionEn: string;
  snippet: string;
  action?: 'date_picker' | 'subplan';
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: 'checklist',
    command: '/checklist',
    labelBn: 'চেকলিস্ট (Checklist)',
    labelEn: 'Task Checklist',
    descriptionBn: 'ইন্টারেক্টিভ টাস্ক লিস্ট যোগ করুন',
    descriptionEn: 'Insert an actionable checklist block',
    snippet: '\n- [ ] Action item 1\n- [ ] Action item 2\n',
  },
  {
    id: 'callout',
    command: '/callout',
    labelBn: 'কলআউট / গুরুত্বপূর্ণ নোট',
    labelEn: 'Key Decision Callout',
    descriptionBn: 'গুরুত্বপূর্ণ সিদ্ধান্ত বা হাইলাইট ব্লক',
    descriptionEn: 'Insert a highlighted summary or decision block',
    snippet: '\n> [!NOTE] Key takeaway or decision summary...\n',
  },
  {
    id: 'table',
    command: '/table',
    labelBn: 'টেবিল (Markdown Table)',
    labelEn: 'Comparison Table',
    descriptionBn: 'স্ট্রাকচার্ড কলাম ও ডেটা টেবিল',
    descriptionEn: 'Insert a structured 3-column table',
    snippet:
      '\n| Item | Owner / Metric | Target |\n| --- | --- | --- |\n| Entry 1 | — | — |\n',
  },
  {
    id: 'date',
    command: '/date',
    labelBn: 'স্মার্ট তারিখ চিপ',
    labelEn: 'Smart Date Chip',
    descriptionBn: 'ক্লিকেবল তারিখ ও ক্যালেন্ডার চিপ ইনসার্ট',
    descriptionEn: 'Insert an interactive date chip with Calendar action',
    snippet: '',
    action: 'date_picker',
  },
  {
    id: 'subplan',
    command: '/subplan',
    labelBn: 'ট্রি সাব-প্ল্যান তৈরি',
    labelEn: 'Create Child Tree Node',
    descriptionBn: 'এখান থেকেই নতুন ট্রি চাইল্ড টাস্ক যোগ করুন',
    descriptionEn: 'Spawn a linked child node in the Tree Planner',
    snippet: '',
    action: 'subplan',
  },
  {
    id: 'tpl_meeting',
    command: '/meeting',
    labelBn: 'টেমপ্লেট: মিটিং নোটস',
    labelEn: 'Template: Meeting Notes',
    descriptionBn: 'অ্যাজেন্ডা, আলোচনা ও অ্যাকশন আইটেম',
    descriptionEn: 'Attendees, agenda, decisions & next steps',
    snippet:
      '\n### Meeting Notes\n**Date:** ' +
      formatMentionToken('date', addDaysIso(0), addDaysIso(0)) +
      '\n**Participants:** \n\n**Key Discussion:**\n- \n\n**Action Items:**\n- [ ] \n',
  },
  {
    id: 'tpl_finance',
    command: '/finance-review',
    labelBn: 'টেমপ্লেট: আর্থিক বিশ্লেষণ',
    labelEn: 'Template: Financial Review',
    descriptionBn: 'আয়-ব্যয় রেফারেন্স ও বাজেট নোট',
    descriptionEn: 'Structured financial reflection with @finance mentions',
    snippet:
      '\n### Financial Review\n**Period:** ' +
      formatMentionToken('date', addDaysIso(0), addDaysIso(0)) +
      '\n**Referenced Transactions:** \n\n**Key Insights:**\n- \n\n**Next Financial Actions:**\n- [ ] \n',
  },
  {
    id: 'tpl_decision',
    command: '/decision',
    labelBn: 'টেমপ্লেট: ডিসিশন ম্যাট্রিক্স',
    labelEn: 'Template: Decision Brief',
    descriptionBn: 'সমস্যা, অপশন, ঝুঁকি ও চূড়ান্ত সিদ্ধান্ত',
    descriptionEn: 'Context, options evaluated, risks & final call',
    snippet:
      '\n### Decision Brief\n**Context:** \n**Options Considered:**\n1. \n2. \n\n**Final Decision & Rationale:**\n> [!NOTE] \n',
  },
];
