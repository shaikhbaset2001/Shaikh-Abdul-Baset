import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Flame,
  FolderOpen,
  Globe,
  Layers,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { pickLabel } from '../i18n/translations';
import type { ActiveNavId, LangMode, LifeOSBundle } from '../types/lifeos';

interface GlobalSearchModalProps {
  open: boolean;
  lang: LangMode;
  bundle: LifeOSBundle;
  onClose: () => void;
  onNavigate: (nav: ActiveNavId) => void;
}

interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  nav: ActiveNavId;
  kind: 'workspace' | 'discipline' | 'finance' | 'media' | 'public';
  searchBlob: string;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  lang,
  bundle,
  onClose,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const index = useMemo<SearchHit[]>(() => {
    const items: SearchHit[] = [];

    const activeWorkspaces = bundle.workspaces.filter(
      (w) => w.status !== 'deleted' && w.status !== 'archived',
    );
    const wsNameMap = new Map(
      activeWorkspaces.map((w) => [w.id, pickLabel(lang, w.name_bn, w.name_en)]),
    );

    for (const ws of activeWorkspaces) {
      const label = pickLabel(lang, ws.name_bn, ws.name_en);
      items.push({
        id: `ws-${ws.id}`,
        title: label,
        subtitle: `${ws.category} · ${ws.sheet_tab}`,
        category: lang === 'bn' ? 'ওয়ার্কস্পেস' : 'Workspace',
        nav: `ws:${ws.id}`,
        kind: 'workspace',
        searchBlob: `${ws.name_bn} ${ws.name_en} ${ws.category} ${ws.sheet_tab}`.toLowerCase(),
      });

      const recs = bundle.domainRecords[ws.id] || [];
      for (const rec of recs) {
        const recTitle = String(rec.title || rec.name || rec.id || '');
        const vals = Object.entries(rec)
          .filter(([k]) => k !== 'id')
          .map(([, v]) => String(v ?? ''))
          .join(' ');
        items.push({
          id: `dom-${ws.id}-${String(rec.id)}`,
          title: recTitle,
          subtitle: `${label}${rec.status ? ` · ${String(rec.status)}` : ''}`,
          category: label,
          nav: `ws:${ws.id}`,
          kind: 'workspace',
          searchBlob: `${label} ${vals}`.toLowerCase(),
        });
      }
    }

    for (const h of bundle.habits) {
      const title = pickLabel(lang, h.title_bn, h.title_en);
      items.push({
        id: `hab-${h.id}`,
        title,
        subtitle: `${h.frequency} · ${wsNameMap.get(h.domain_id) || 'General'}`,
        category: lang === 'bn' ? 'হ্যাবিট' : 'Habit',
        nav: 'discipline',
        kind: 'discipline',
        searchBlob: `${h.title_bn} ${h.title_en} ${h.frequency}`.toLowerCase(),
      });
    }

    for (const b of bundle.routineBlocks) {
      items.push({
        id: `blk-${b.id}`,
        title: b.title,
        subtitle: `${b.block_date} · ${b.start_time}–${b.end_time} · ${b.status}`,
        category: lang === 'bn' ? 'টাইম ব্লক' : 'Schedule',
        nav: 'discipline',
        kind: 'discipline',
        searchBlob: `${b.title} ${b.block_date} ${b.priority} ${b.notes || ''}`.toLowerCase(),
      });
    }

    for (const r of bundle.reviews) {
      items.push({
        id: `rev-${r.id}`,
        title: `${r.period_type} · ${r.period_label}`,
        subtitle: r.highlights || r.lessons || r.improvements,
        category: lang === 'bn' ? 'জার্নাল' : 'Review',
        nav: 'discipline',
        kind: 'discipline',
        searchBlob: `${r.period_type} ${r.period_label} ${r.highlights} ${r.lessons} ${r.improvements}`.toLowerCase(),
      });
    }

    for (const g of bundle.goals) {
      items.push({
        id: `goal-${g.id}`,
        title: g.title,
        subtitle: `${g.progress_percent}% · ${g.target_date || g.status}`,
        category: lang === 'bn' ? 'গোল' : 'Goal',
        nav: 'discipline',
        kind: 'discipline',
        searchBlob: `${g.title} ${g.status} ${g.notes || ''}`.toLowerCase(),
      });
    }

    for (const a of bundle.accounts) {
      items.push({
        id: `acc-${a.id}`,
        title: a.name,
        subtitle: `${a.account_type} · ${a.currency} ${a.opening_balance}`,
        category: lang === 'bn' ? 'অ্যাকাউন্ট' : 'Account',
        nav: 'finance',
        kind: 'finance',
        searchBlob: `${a.name} ${a.account_type} ${a.currency}`.toLowerCase(),
      });
    }

    for (const tx of bundle.ledger) {
      items.push({
        id: `tx-${tx.id}`,
        title: `${tx.category} (${tx.tx_type}) · ${tx.amount} ${tx.currency}`,
        subtitle: `${tx.tx_date}${tx.description ? ` · ${tx.description}` : ''}`,
        category: lang === 'bn' ? 'লেনদেন' : 'Ledger',
        nav: 'finance',
        kind: 'finance',
        searchBlob: `${tx.category} ${tx.tx_type} ${tx.description} ${tx.tx_date} ${tx.amount}`.toLowerCase(),
      });
    }

    for (const p of bundle.portfolio) {
      items.push({
        id: `port-${p.id}`,
        title: p.name,
        subtitle: `${p.asset_class} · ${p.current_value} ${p.currency}`,
        category: lang === 'bn' ? 'পোর্টফোলিও' : 'Portfolio',
        nav: 'finance',
        kind: 'finance',
        searchBlob: `${p.name} ${p.asset_class} ${p.notes || ''}`.toLowerCase(),
      });
    }

    for (const m of bundle.media) {
      items.push({
        id: `med-${m.id}`,
        title: m.file_name,
        subtitle: `${m.mime_type}${m.tags ? ` · ${m.tags}` : ''}`,
        category: lang === 'bn' ? 'মিডিয়া' : 'Media',
        nav: 'media',
        kind: 'media',
        searchBlob: `${m.file_name} ${m.tags} ${m.mime_type}`.toLowerCase(),
      });
    }

    for (const w of bundle.writings) {
      items.push({
        id: `wrt-${w.id}`,
        title: w.title,
        subtitle: `${w.status} · ${w.published_at || ''}`,
        category: lang === 'bn' ? 'প্রবন্ধ' : 'Writing',
        nav: 'public_hub',
        kind: 'public',
        searchBlob: `${w.title} ${w.subtitle} ${w.category} ${w.tags}`.toLowerCase(),
      });
    }

    for (const s of bundle.socialDrafts) {
      items.push({
        id: `soc-${s.id}`,
        title: `${s.platform} · ${(s.title || s.caption).slice(0, 60)}`,
        subtitle: `${s.status} · ${s.scheduled_at}`,
        category: lang === 'bn' ? 'সোশ্যাল ড্রাফট' : 'Social Draft',
        nav: 'public_hub',
        kind: 'public',
        searchBlob: `${s.platform} ${s.title} ${s.caption} ${s.status}`.toLowerCase(),
      });
    }

    return items;
  }, [bundle, lang]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return index.slice(0, 12);
    return index.filter((item) => item.searchBlob.includes(q)).slice(0, 25);
  }, [index, query]);

  if (!open) return null;

  const KindIcon = (kind: SearchHit['kind']) => {
    if (kind === 'discipline') return Flame;
    if (kind === 'finance') return Wallet;
    if (kind === 'media') return FolderOpen;
    if (kind === 'public') return Globe;
    return Layers;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-16 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'bn'
                ? 'ডোমেইন, লেনদেন, হ্যাবিট, ফাইল বা ড্রাফট খুঁজুন...'
                : 'Search workspaces, ledger, habits, media, or writings...'
            }
            className="w-full bg-transparent text-sm text-slate-900 outline-hidden placeholder:text-slate-400 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-slate-500">
              {lang === 'bn' ? 'কোনো মিল পাওয়া যায়নি।' : 'No matching records found.'}
            </div>
          ) : (
            results.map((hit) => {
              const Icon = KindIcon(hit.kind);
              return (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => {
                    onNavigate(hit.nav);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {hit.title}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {hit.category} · {hit.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          <span>
            {lang === 'bn'
              ? `মোট ${index.length}টি রেকর্ড ইনডেক্সড`
              : `${index.length} records indexed`}
          </span>
          <span className="font-mono">ESC</span>
        </div>
      </div>
    </div>
  );
};
