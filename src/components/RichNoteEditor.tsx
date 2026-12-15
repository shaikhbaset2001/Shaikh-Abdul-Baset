import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  AtSign,
  Calendar,
  CalendarPlus,
  Check,
  Copy,
  FileText,
  FolderOpen,
  GitBranch,
  Layers,
  Link2,
  Mail,
  Phone,
  Slash,
  Target,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatMentionToken,
  MENTION_TOKEN_REGEX,
  SLASH_COMMANDS,
  type BacklinkEntry,
  type MentionCandidate,
  type MentionEntityType,
} from '../lib/mentions';
import type { ActiveNavId, LangMode } from '../types/lifeos';

interface RichNoteEditorProps {
  lang: LangMode;
  value: string;
  onChange: (nextVal: string) => void;
  candidates: MentionCandidate[];
  placeholder?: string;
  rows?: number;
  compact?: boolean;
  onNavigate?: (nav: ActiveNavId) => void;
  onPushDateToCalendar?: (dateIso: string, contextTitle?: string) => void;
  onSpawnSubPlan?: () => void;
  contextTitle?: string;
}

type MentionCategoryFilter =
  | 'all'
  | 'finance'
  | 'domain'
  | 'contact'
  | 'date'
  | 'discipline'
  | 'media'
  | 'planner';

function chipIcon(type: MentionEntityType) {
  switch (type) {
    case 'finance':
    case 'account':
      return Wallet;
    case 'contact':
      return User;
    case 'date':
      return Calendar;
    case 'domain':
    case 'record':
      return Layers;
    case 'goal':
    case 'habit':
      return Target;
    case 'media':
      return FolderOpen;
    case 'plan':
      return GitBranch;
    default:
      return FileText;
  }
}

interface RichTextRendererProps {
  lang: LangMode;
  content: string;
  candidates: MentionCandidate[];
  onNavigate?: (nav: ActiveNavId) => void;
  onPushDateToCalendar?: (dateIso: string, contextTitle?: string) => void;
  onToggleCheckboxLine?: (lineIdx: number) => void;
  contextTitle?: string;
}

export const RichTextRenderer: React.FC<RichTextRendererProps> = ({
  lang,
  content,
  candidates,
  onNavigate,
  onPushDateToCalendar,
  onToggleCheckboxLine,
  contextTitle,
}) => {
  const [activeChip, setActiveChip] = useState<{
    type: MentionEntityType;
    id: string;
    label: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState('');

  const candidateMap = useMemo(() => {
    const m = new Map<string, MentionCandidate>();
    for (const c of candidates) {
      m.set(`${c.type}:${c.id}`, c);
    }
    return m;
  }, [candidates]);

  const copyValue = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(''), 1500);
  };

  const renderInlineTokens = (line: string, lineKey: string) => {
    const parts: React.ReactNode[] = [];
    const regex = new RegExp(MENTION_TOKEN_REGEX.source, 'gi');
    let lastIdx = 0;
    let match: RegExpExecArray | null = regex.exec(line);
    let idx = 0;

    while (match) {
      if (match.index > lastIdx) {
        parts.push(<span key={`${lineKey}-t-${idx}`}>{line.slice(lastIdx, match.index)}</span>);
      }
      const type = match[1].toLowerCase() as MentionEntityType;
      const id = match[2];
      const label = match[3];
      const Icon = chipIcon(type);

      parts.push(
        <button
          key={`${lineKey}-m-${idx}`}
          type="button"
          onClick={() => setActiveChip({ type, id, label })}
          className="mx-0.5 inline-flex items-center gap-1 rounded-md bg-teal-50 px-1.5 py-0.5 align-baseline text-xs font-medium text-teal-800 transition-colors hover:bg-teal-100 dark:bg-teal-950/70 dark:text-teal-300 dark:hover:bg-teal-900/70 cursor-pointer"
        >
          <Icon className="h-3 w-3 shrink-0" />
          <span className={type === 'date' || type === 'finance' ? 'font-mono tabular-nums' : ''}>
            {label}
          </span>
        </button>,
      );

      lastIdx = match.index + match[0].length;
      idx++;
      match = regex.exec(line);
    }

    if (lastIdx < line.length) {
      parts.push(<span key={`${lineKey}-end`}>{line.slice(lastIdx)}</span>);
    }
    return parts;
  };

  if (!content || !content.trim()) {
    return (
      <p className="text-xs text-slate-400 dark:text-slate-500">
        {lang === 'bn' ? 'এখনো কোনো নোট লেখা হয়নি।' : 'No notes written yet.'}
      </p>
    );
  }

  const lines = content.split('\n');
  const activeMeta = activeChip ? candidateMap.get(`${activeChip.type}:${activeChip.id}`) : undefined;

  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1.5" />;

        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={i} className="pt-2 text-sm font-bold text-slate-900 dark:text-white">
              {renderInlineTokens(trimmed.slice(4), `h3-${i}`)}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={i} className="pt-2 text-base font-bold text-slate-900 dark:text-white">
              {renderInlineTokens(trimmed.slice(3), `h2-${i}`)}
            </h3>
          );
        }
        if (/^- \[( |x|X)\] /.test(trimmed)) {
          const checked = /^- \[(x|X)\] /.test(trimmed);
          const body = trimmed.replace(/^- \[( |x|X)\] /, '');
          return (
            <div key={i} className="flex items-start gap-2 py-0.5">
              <button
                type="button"
                disabled={!onToggleCheckboxLine}
                onClick={() => onToggleCheckboxLine?.(i)}
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${
                  checked
                    ? 'border-teal-600 bg-teal-600 text-white'
                    : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                } ${onToggleCheckboxLine ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {checked && <Check className="h-3 w-3" />}
              </button>
              <span className={checked ? 'line-through text-slate-400' : ''}>
                {renderInlineTokens(body, `chk-${i}`)}
              </span>
            </div>
          );
        }
        if (trimmed.startsWith('> ')) {
          const calloutText = trimmed.replace(/^>\s*(\[![A-Z]+\]\s*)?/, '');
          return (
            <div
              key={i}
              className="my-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300"
            >
              {renderInlineTokens(calloutText, `q-${i}`)}
            </div>
          );
        }
        if (trimmed.startsWith('- ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
              <span>{renderInlineTokens(trimmed.slice(2), `li-${i}`)}</span>
            </div>
          );
        }
        if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
          if (/^\|[\s-|:]+\|$/.test(trimmed)) return null;
          const cells = trimmed
            .slice(1, -1)
            .split('|')
            .map((c) => c.trim());
          return (
            <div
              key={i}
              className="grid gap-2 border-b border-slate-200 py-1 text-xs dark:border-slate-800"
              style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}
            >
              {cells.map((cell, ci) => (
                <div key={ci} className="truncate font-mono text-slate-700 dark:text-slate-300">
                  {renderInlineTokens(cell, `tbl-${i}-${ci}`)}
                </div>
              ))}
            </div>
          );
        }
        return <p key={i}>{renderInlineTokens(line, `p-${i}`)}</p>;
      })}

      {/* Interactive Smart Chip Inspector Popover */}
      {activeChip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
          onClick={() => setActiveChip(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                  @{activeChip.type}
                </p>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {activeChip.label}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveChip(null)}
                className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeMeta?.subtitle && (
              <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
                {activeMeta.subtitle}
              </p>
            )}

            {activeMeta?.details && (
              <div className="mb-4 space-y-1.5 border-y border-slate-100 py-3 text-xs dark:border-slate-800">
                {Object.entries(activeMeta.details)
                  .filter(([, val]) => Boolean(val))
                  .map(([k, val]) => (
                    <div key={k} className="flex items-center justify-between gap-2">
                      <span className="capitalize text-slate-500">{k}</span>
                      <div className="flex items-center gap-1.5">
                        {k === 'email' ? (
                          <a
                            href={`mailto:${val}`}
                            className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline dark:text-teal-400"
                          >
                            <Mail className="h-3 w-3" />
                            <span>{val}</span>
                          </a>
                        ) : k === 'phone' ? (
                          <a
                            href={`tel:${val}`}
                            className="inline-flex items-center gap-1 font-mono text-teal-700 hover:underline dark:text-teal-400"
                          >
                            <Phone className="h-3 w-3" />
                            <span>{val}</span>
                          </a>
                        ) : (
                          <span className="font-mono text-slate-800 dark:text-slate-200">
                            {val}
                          </span>
                        )}
                        {(k === 'email' || k === 'phone' || k === 'url') && (
                          <button
                            type="button"
                            onClick={() => copyValue(k, val)}
                            className="rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            {copiedField === k ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              {activeChip.type === 'date' && onPushDateToCalendar && (
                <button
                  type="button"
                  onClick={() => {
                    const d = activeChip.id;
                    setActiveChip(null);
                    onPushDateToCalendar(d, contextTitle);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300 cursor-pointer"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'ক্যালেন্ডারে যোগ করুন' : 'Add to Calendar'}</span>
                </button>
              )}
              {activeMeta?.navTarget && onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    const target = activeMeta.navTarget!;
                    setActiveChip(null);
                    onNavigate(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 cursor-pointer"
                >
                  <span>{lang === 'bn' ? 'সোর্সে যান' : 'Jump to Source'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const RichNoteEditor: React.FC<RichNoteEditorProps> = ({
  lang,
  value,
  onChange,
  candidates,
  placeholder,
  rows = 6,
  compact = false,
  onNavigate,
  onPushDateToCalendar,
  onSpawnSubPlan,
  contextTitle,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [mode, setMode] = useState<'write' | 'split' | 'preview'>(compact ? 'write' : 'split');

  // Floating @ Mention state
  const [mentionTrigger, setMentionTrigger] = useState<{ start: number; query: string } | null>(
    null,
  );
  const [mentionCat, setMentionCat] = useState<MentionCategoryFilter>('all');
  const [mentionIdx, setMentionIdx] = useState(0);
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Floating / Slash command state
  const [slashTrigger, setSlashTrigger] = useState<{ start: number; query: string } | null>(null);
  const [slashIdx, setSlashIdx] = useState(0);

  const filteredMentions = useMemo(() => {
    if (!mentionTrigger) return [];
    const q = mentionTrigger.query.trim().toLowerCase();
    return candidates
      .filter((c) => {
        if (mentionCat !== 'all' && c.category !== mentionCat) return false;
        if (!q) return true;
        return c.searchBlob.includes(q);
      })
      .slice(0, 12);
  }, [candidates, mentionTrigger, mentionCat]);

  const filteredSlash = useMemo(() => {
    if (!slashTrigger) return [];
    const q = slashTrigger.query.trim().toLowerCase();
    return SLASH_COMMANDS.filter((cmd) => {
      if (cmd.action === 'subplan' && !onSpawnSubPlan) return false;
      if (!q) return true;
      return (
        cmd.command.toLowerCase().includes(q) ||
        cmd.labelEn.toLowerCase().includes(q) ||
        cmd.labelBn.toLowerCase().includes(q)
      );
    });
  }, [slashTrigger, onSpawnSubPlan]);

  const detectTriggers = (text: string, caret: number) => {
    const before = text.slice(0, caret);
    const atMatch = before.match(/(?:^|\s)@([^\s@\[\]]*)$/);
    if (atMatch) {
      const query = atMatch[1];
      const start = caret - query.length - 1;
      setMentionTrigger({ start, query });
      setMentionIdx(0);
      setSlashTrigger(null);
      return;
    }

    const slashMatch = before.match(/(?:^|\n)\/([^\s\/]*)$/);
    if (slashMatch) {
      const query = slashMatch[1];
      const start = caret - query.length - 1;
      setSlashTrigger({ start, query });
      setSlashIdx(0);
      setMentionTrigger(null);
      return;
    }

    setMentionTrigger(null);
    setSlashTrigger(null);
  };

  const replaceRange = (start: number, end: number, insertion: string) => {
    const next = value.slice(0, start) + insertion + value.slice(end);
    onChange(next);
    setMentionTrigger(null);
    setSlashTrigger(null);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        const pos = start + insertion.length;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(pos, pos);
      }
    });
  };

  const insertCandidate = (cand: MentionCandidate) => {
    const token = formatMentionToken(cand.type, cand.id, cand.label) + ' ';
    if (mentionTrigger && textareaRef.current) {
      const caret = textareaRef.current.selectionStart ?? value.length;
      replaceRange(mentionTrigger.start, caret, token);
    } else {
      const caret = textareaRef.current?.selectionStart ?? value.length;
      replaceRange(caret, caret, token);
    }
  };

  const insertDateToken = (isoDate: string) => {
    if (!isoDate) return;
    const token = formatMentionToken('date', isoDate, isoDate) + ' ';
    const caret = textareaRef.current?.selectionStart ?? value.length;
    if (mentionTrigger) {
      replaceRange(mentionTrigger.start, caret, token);
    } else if (slashTrigger) {
      replaceRange(slashTrigger.start, caret, token);
    } else {
      replaceRange(caret, caret, token);
    }
  };

  const executeSlashCommand = (cmd: (typeof SLASH_COMMANDS)[number]) => {
    const caret = textareaRef.current?.selectionStart ?? value.length;
    const start = slashTrigger ? slashTrigger.start : caret;
    if (cmd.action === 'date_picker') {
      replaceRange(start, caret, formatMentionToken('date', customDate, customDate) + ' ');
      return;
    }
    if (cmd.action === 'subplan') {
      replaceRange(start, caret, '');
      onSpawnSubPlan?.();
      return;
    }
    replaceRange(start, caret, cmd.snippet);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionTrigger && filteredMentions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIdx((prev) => (prev + 1) % filteredMentions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIdx((prev) => (prev - 1 + filteredMentions.length) % filteredMentions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        insertCandidate(filteredMentions[mentionIdx]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionTrigger(null);
        return;
      }
    }

    if (slashTrigger && filteredSlash.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIdx((prev) => (prev + 1) % filteredSlash.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIdx((prev) => (prev - 1 + filteredSlash.length) % filteredSlash.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        executeSlashCommand(filteredSlash[slashIdx]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashTrigger(null);
        return;
      }
    }
  };

  const handleTogglePreviewCheckbox = (lineIdx: number) => {
    const lines = value.split('\n');
    if (lineIdx < 0 || lineIdx >= lines.length) return;
    if (/^- \[ \] /.test(lines[lineIdx].trim())) {
      lines[lineIdx] = lines[lineIdx].replace('- [ ] ', '- [x] ');
    } else if (/^- \[(x|X)\] /.test(lines[lineIdx].trim())) {
      lines[lineIdx] = lines[lineIdx].replace(/- \[(x|X)\] /, '- [ ] ');
    }
    onChange(lines.join('\n'));
  };

  const openQuickMention = (cat: MentionCategoryFilter = 'all') => {
    const caret = textareaRef.current?.selectionStart ?? value.length;
    const prefix = caret > 0 && !/\s$/.test(value.slice(0, caret)) ? ' @' : '@';
    const next = value.slice(0, caret) + prefix + value.slice(caret);
    onChange(next);
    setMentionCat(cat);
    const triggerStart = caret + (prefix.length - 1);
    setMentionTrigger({ start: triggerStart, query: '' });
    setSlashTrigger(null);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        const pos = caret + prefix.length;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(pos, pos);
      }
    });
  };

  const openQuickSlash = () => {
    const caret = textareaRef.current?.selectionStart ?? value.length;
    const prefix = caret > 0 && !value.slice(0, caret).endsWith('\n') ? '\n/' : '/';
    const next = value.slice(0, caret) + prefix + value.slice(caret);
    onChange(next);
    const triggerStart = caret + (prefix.length - 1);
    setSlashTrigger({ start: triggerStart, query: '' });
    setMentionTrigger(null);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        const pos = caret + prefix.length;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(pos, pos);
      }
    });
  };

  return (
    <div className="relative rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-1.5 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => openQuickMention('all')}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/60 cursor-pointer"
          >
            <AtSign className="h-3 w-3" />
            <span>{lang === 'bn' ? 'মেনশন (@)' : 'Mention (@)'}</span>
          </button>
          <button
            type="button"
            onClick={() => openQuickMention('finance')}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Wallet className="h-3 w-3" />
            <span>{lang === 'bn' ? 'হিসাব' : 'Finance'}</span>
          </button>
          <button
            type="button"
            onClick={() => openQuickMention('contact')}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <User className="h-3 w-3" />
            <span>{lang === 'bn' ? 'কনট্যাক্ট' : 'Contact'}</span>
          </button>
          <button
            type="button"
            onClick={() => openQuickMention('date')}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Calendar className="h-3 w-3" />
            <span>{lang === 'bn' ? 'তারিখ' : 'Date'}</span>
          </button>
          <button
            type="button"
            onClick={openQuickSlash}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Slash className="h-3 w-3" />
            <span>{lang === 'bn' ? 'ব্লক (/)' : 'Blocks (/)'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5 text-[11px] dark:bg-slate-800">
          {(['write', 'split', 'preview'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded px-2 py-0.5 font-medium capitalize transition-colors cursor-pointer ${
                mode === m
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              {m === 'write'
                ? lang === 'bn'
                  ? 'লিখুন'
                  : 'Write'
                : m === 'split'
                  ? lang === 'bn'
                    ? 'স্প্লিট'
                    : 'Split'
                  : lang === 'bn'
                    ? 'প্রিভিউ'
                    : 'Preview'}
            </button>
          ))}
        </div>
      </div>

      {/* Editor Body */}
      <div
        className={
          mode === 'split'
            ? 'grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-2 md:divide-x md:divide-y-0 dark:divide-slate-800'
            : ''
        }
      >
        {(mode === 'write' || mode === 'split') && (
          <textarea
            ref={textareaRef}
            rows={rows}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              detectTriggers(e.target.value, e.target.selectionStart ?? e.target.value.length);
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              placeholder ||
              (lang === 'bn'
                ? 'লিখুন... @ চাপলে হিসাব, ডোমেইন, কনট্যাক্ট, তারিখ মেনশন করুন · / চাপলে চেকলিস্ট, টেবিল বা টেমপ্লেট যোগ করুন'
                : 'Type @ to mention Finance, Domains, Contacts, Dates, Goals or Media · Type / for checklists, tables & templates')
            }
            className="w-full resize-y bg-transparent p-3 text-sm text-slate-900 outline-hidden placeholder:text-slate-400 dark:text-slate-100"
          />
        )}

        {(mode === 'preview' || mode === 'split') && (
          <div className="min-h-[120px] p-3">
            <RichTextRenderer
              lang={lang}
              content={value}
              candidates={candidates}
              onNavigate={onNavigate}
              onPushDateToCalendar={onPushDateToCalendar}
              onToggleCheckboxLine={handleTogglePreviewCheckbox}
              contextTitle={contextTitle}
            />
          </div>
        )}
      </div>

      {/* Floating @ Mention Popover */}
      {mentionTrigger && (
        <div className="absolute left-3 top-12 z-40 w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-950">
          <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'all', bn: 'সব', en: 'All' },
                  { id: 'finance', bn: 'ফাইন্যান্স', en: 'Finance' },
                  { id: 'domain', bn: 'ডোমেইন', en: 'Domains' },
                  { id: 'contact', bn: 'কনট্যাক্ট', en: 'Contacts' },
                  { id: 'date', bn: 'তারিখ', en: 'Dates' },
                  { id: 'discipline', bn: 'গোল', en: 'Goals' },
                  { id: 'media', bn: 'মিডিয়া', en: 'Media' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMentionCat(tab.id);
                    setMentionIdx(0);
                  }}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                    mentionCat === tab.id
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {lang === 'bn' ? tab.bn : tab.en}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setMentionTrigger(null)}
              className="rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {mentionCat === 'date' && (
            <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-800">
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="button"
                onClick={() => insertDateToken(customDate)}
                className="rounded bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                {lang === 'bn' ? 'ইনসার্ট' : 'Insert Date'}
              </button>
            </div>
          )}

          <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80">
            {filteredMentions.length === 0 ? (
              <div className="px-3 py-5 text-center text-xs text-slate-500">
                {lang === 'bn' ? 'কোনো আইটেম পাওয়া যায়নি।' : 'No matching items found.'}
              </div>
            ) : (
              filteredMentions.map((item, idx) => {
                const Icon = chipIcon(item.type);
                const selected = idx === mentionIdx;
                return (
                  <button
                    key={`${item.type}-${item.id}`}
                    type="button"
                    onClick={() => insertCandidate(item)}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs cursor-pointer ${
                      selected
                        ? 'bg-teal-50 text-teal-900 dark:bg-teal-950/60 dark:text-teal-200'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {item.label}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                      {item.type}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Floating / Slash Command Popover */}
      {slashTrigger && (
        <div className="absolute left-3 top-12 z-40 w-full max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-950">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <span>{lang === 'bn' ? 'স্ল্যাশ ব্লক ও টেমপ্লেট (/)' : 'Slash Blocks & Templates (/)'}</span>
            <button
              type="button"
              onClick={() => setSlashTrigger(null)}
              className="rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80">
            {filteredSlash.map((cmd, idx) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => executeSlashCommand(cmd)}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs cursor-pointer ${
                  idx === slashIdx
                    ? 'bg-teal-50 text-teal-900 dark:bg-teal-950/60 dark:text-teal-200'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-900'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {lang === 'bn' ? cmd.labelBn : cmd.labelEn}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? cmd.descriptionBn : cmd.descriptionEn}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">{cmd.command}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface BacklinksPanelProps {
  lang: LangMode;
  backlinks: BacklinkEntry[];
  onNavigate?: (nav: ActiveNavId) => void;
}

export const BacklinksPanel: React.FC<BacklinksPanelProps> = ({
  lang,
  backlinks,
  onNavigate,
}) => {
  if (!backlinks || backlinks.length === 0) return null;

  return (
    <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <Link2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
        <span>
          {lang === 'bn'
            ? `উল্লিখিত হয়েছে (${backlinks.length})`
            : `Referenced In (${backlinks.length})`}
        </span>
      </div>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {backlinks.map((b) => (
          <li
            key={`${b.sourceType}-${b.sourceId}`}
            className="flex items-center justify-between gap-3 py-2 text-xs"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                {b.sourceTitle}{' '}
                <span className="font-normal text-slate-400">· {b.sourceType}</span>
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{b.snippet}</p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate(b.navTarget)}
                className="shrink-0 text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
              >
                {lang === 'bn' ? 'খুলুন' : 'Open'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
