'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Globe, Mail, MapPin, Moon, Sun } from 'lucide-react';
import { marked } from 'marked';
import {
  PUBLIC_LANGUAGE_OPTIONS,
  PUBLIC_TRANSLATIONS,
  type PublicLanguageCode,
} from '@/i18n/publicTranslations';
import type {
  PublicExperienceItem,
  PublicGalleryItem,
  PublicNoteItem,
  PublicProjectItem,
  PublicRoadmapItem,
  ThemeMode,
  WritingItem,
} from '@/types/lifeos';

interface PublicShowcaseViewProps {
  initialProfile: Record<string, string>;
  initialProjects: PublicProjectItem[];
  initialExperience: PublicExperienceItem[];
  initialWritings: WritingItem[];
  initialRoadmaps?: PublicRoadmapItem[];
  initialNotes?: PublicNoteItem[];
  initialGallery?: PublicGalleryItem[];
}

function safeMarkdownToHtml(md: string): string {
  const html = marked.parse(md || '', { async: false }) as string;
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const PublicShowcaseView: React.FC<PublicShowcaseViewProps> = ({
  initialProfile,
  initialProjects,
  initialExperience,
  initialWritings,
  initialRoadmaps = [],
  initialNotes = [],
  initialGallery = [],
}) => {
  const [lang, setLang] = useState<PublicLanguageCode>('en');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [selectedArticle, setSelectedArticle] = useState<WritingItem | null>(null);
  const [selectedNote, setSelectedNote] = useState<PublicNoteItem | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem('public-site-lang') as PublicLanguageCode | null;
      if (savedLang && PUBLIC_TRANSLATIONS[savedLang]) {
        setLang(savedLang);
      }
      if (document.documentElement.classList.contains('dark')) {
        setTheme('dark');
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const currentLangOption = useMemo(
    () => PUBLIC_LANGUAGE_OPTIONS.find((opt) => opt.code === lang) || PUBLIC_LANGUAGE_OPTIONS[0],
    [lang],
  );

  const t = PUBLIC_TRANSLATIONS[lang] || PUBLIC_TRANSLATIONS.en;

  const handleLanguageChange = (nextCode: PublicLanguageCode) => {
    setLang(nextCode);
    try {
      localStorage.setItem('public-site-lang', nextCode);
    } catch {
      // ignore
    }
  };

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

  const profile = initialProfile || {};
  const displayName = (profile.full_name || '').trim() || 'Shaikh Abdul Baset';
  const headline = (profile.headline || '').trim() || t.defaultHeadline;
  const bio = (profile.bio || '').trim();

  const visibleProjects = useMemo(() => {
    return (initialProjects || [])
      .filter((item) => item.visible !== false && String(item.visible).toLowerCase() !== 'false')
      .sort((a, b) => Number(a.sort_order || 99) - Number(b.sort_order || 99));
  }, [initialProjects]);

  const visibleExperience = useMemo(() => {
    return (initialExperience || [])
      .filter((item) => item.visible !== false && String(item.visible).toLowerCase() !== 'false')
      .sort((a, b) => Number(a.sort_order || 99) - Number(b.sort_order || 99));
  }, [initialExperience]);

  const workItems = useMemo(
    () =>
      visibleExperience.filter(
        (item) => String(item.entry_type || 'experience').toLowerCase() !== 'education',
      ),
    [visibleExperience],
  );

  const educationItems = useMemo(
    () =>
      visibleExperience.filter(
        (item) => String(item.entry_type || '').toLowerCase() === 'education',
      ),
    [visibleExperience],
  );

  const writings = useMemo(() => {
    return (initialWritings || []).filter(
      (item) => String(item.status || 'published').toLowerCase() === 'published',
    );
  }, [initialWritings]);

  const roadmapRoots = useMemo(() => {
    const ids = new Set(initialRoadmaps.map((r) => r.id));
    return initialRoadmaps.filter((r) => !r.parent_id || !ids.has(r.parent_id));
  }, [initialRoadmaps]);

  const roadmapChildrenMap = useMemo(() => {
    const map = new Map<string, PublicRoadmapItem[]>();
    for (const item of initialRoadmaps) {
      if (!item.parent_id) continue;
      const list = map.get(item.parent_id) || [];
      list.push(item);
      map.set(item.parent_id, list);
    }
    return map;
  }, [initialRoadmaps]);

  const galleryItems = useMemo(
    () =>
      (initialGallery || []).filter(
        (g) => isSafeHttpUrl(g.preview_url) || isSafeHttpUrl(g.drive_url),
      ),
    [initialGallery],
  );

  const socialLinks = useMemo(() => {
    const items: Array<{ label: string; url: string }> = [];
    if (isSafeHttpUrl(profile.website_url)) items.push({ label: 'Website', url: profile.website_url });
    if (isSafeHttpUrl(profile.github_url)) items.push({ label: 'GitHub', url: profile.github_url });
    if (isSafeHttpUrl(profile.linkedin_url)) items.push({ label: 'LinkedIn', url: profile.linkedin_url });
    if (isSafeHttpUrl(profile.x_url)) items.push({ label: 'X / Twitter', url: profile.x_url });
    if (isSafeHttpUrl(profile.facebook_url)) items.push({ label: 'Facebook', url: profile.facebook_url });
    if (isSafeHttpUrl(profile.youtube_url)) items.push({ label: 'YouTube', url: profile.youtube_url });
    return items;
  }, [profile]);

  return (
    <div
      dir={currentLangOption.dir}
      lang={currentLangOption.code}
      className="min-h-screen bg-[#FAF9F6] text-slate-900 transition-colors dark:bg-[#0B0F17] dark:text-slate-100"
    >
      {/* 3-Zone Editorial Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#FAF9F6]/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B0F17]/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#about"
            onClick={() => setSelectedArticle(null)}
            className="text-base font-bold tracking-tight text-slate-900 hover:text-teal-700 dark:text-white dark:hover:text-teal-400"
          >
            {displayName}
          </a>

          {/* Zone 2: Section Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex dark:text-slate-300"
          >
            <a
              href="#about"
              onClick={() => {
                setSelectedArticle(null);
                setSelectedNote(null);
              }}
              className="transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              {t.navAbout}
            </a>
            <a
              href="#ventures"
              onClick={() => {
                setSelectedArticle(null);
                setSelectedNote(null);
              }}
              className="transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              {t.navVentures}
            </a>
            <a
              href="#experience"
              onClick={() => {
                setSelectedArticle(null);
                setSelectedNote(null);
              }}
              className="transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              {t.navExperience}
            </a>
            <a
              href="#writings"
              onClick={() => {
                setSelectedArticle(null);
                setSelectedNote(null);
              }}
              className="transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              {t.navWritings}
            </a>
            <a
              href="#contact"
              onClick={() => {
                setSelectedArticle(null);
                setSelectedNote(null);
              }}
              className="transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              {t.navContact}
            </a>
          </nav>

          {/* Zone 3: 20-Language Selector & Theme Toggle */}
          <div className="flex items-center gap-2.5">
            <div className="relative flex items-center">
              <Globe className="pointer-events-none absolute start-2.5 h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              <select
                aria-label="Select Language"
                value={lang}
                onChange={(e) => handleLanguageChange(e.target.value as PublicLanguageCode)}
                className="rounded-lg border border-slate-200 bg-white py-1.5 ps-8 pe-6 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 focus:border-teal-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 cursor-pointer"
              >
                {PUBLIC_LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeName} ({opt.englishName})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-14 sm:py-20">
        {selectedArticle ? (
          /* Full Article Reader Mode */
          <article className="mx-auto max-w-3xl space-y-6">
            <button
              type="button"
              onClick={() => setSelectedArticle(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-teal-700 uppercase hover:underline dark:text-teal-400 cursor-pointer"
            >
              <span>← {t.backToAll}</span>
            </button>

            <header className="space-y-3 border-b border-slate-200 pb-6 dark:border-slate-800">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>{selectedArticle.category || 'Essay'}</span>
                {selectedArticle.published_at && (
                  <span> · {selectedArticle.published_at.slice(0, 10)}</span>
                )}
                {selectedArticle.tags && <span> · {selectedArticle.tags}</span>}
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                {selectedArticle.title}
              </h1>
              {selectedArticle.subtitle && (
                <p className="text-lg leading-relaxed text-slate-600 dark:text-slate-300">
                  {selectedArticle.subtitle}
                </p>
              )}
            </header>

            {isSafeHttpUrl(selectedArticle.cover_url) && (
              <img
                src={selectedArticle.cover_url}
                alt={selectedArticle.title}
                referrerPolicy="no-referrer"
                className="max-h-96 w-full rounded-xl border border-slate-200 object-cover dark:border-slate-800"
              />
            )}

            <div
              className="prose prose-slate dark:prose-invert max-w-none leading-relaxed"
              dangerouslySetInnerHTML={{
                __html: safeMarkdownToHtml(selectedArticle.content_md),
              }}
            />
          </article>
        ) : selectedNote ? (
          /* Public Knowledge Note Reader Mode */
          <article className="mx-auto max-w-3xl space-y-6">
            <button
              type="button"
              onClick={() => setSelectedNote(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-teal-700 uppercase hover:underline dark:text-teal-400 cursor-pointer"
            >
              <span>← {t.backToAll}</span>
            </button>

            <header className="space-y-3 border-b border-slate-200 pb-6 dark:border-slate-800">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>{selectedNote.category || 'Note'}</span>
                {selectedNote.updated_at && (
                  <span className="font-mono"> · {selectedNote.updated_at.slice(0, 10)}</span>
                )}
                {selectedNote.tags && <span> · {selectedNote.tags}</span>}
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                {selectedNote.title}
              </h1>
            </header>

            <div
              className="prose prose-slate dark:prose-invert max-w-none leading-relaxed"
              dangerouslySetInnerHTML={{
                __html: safeMarkdownToHtml(selectedNote.content),
              }}
            />
          </article>
        ) : (
          <div className="space-y-24">
            {/* 1. Editorial Identity & Biography Hero */}
            <section id="about" className="scroll-mt-24">
              <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
                <div className="max-w-3xl space-y-5">
                  <div className="text-xs font-semibold tracking-widest text-teal-700 uppercase dark:text-teal-400">
                    {headline}
                  </div>
                  <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
                    {displayName}
                  </h1>
                  {bio ? (
                    <p className="max-w-[68ch] whitespace-pre-line text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
                      {bio}
                    </p>
                  ) : (
                    <p className="max-w-[65ch] text-base leading-relaxed text-slate-600 dark:text-slate-400">
                      {t.defaultBioNotice}
                    </p>
                  )}

                  {/* Unboxed inline metadata & quick links with middle-dot separators */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-2 text-sm text-slate-600 dark:text-slate-400">
                    {profile.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                        <span>{profile.location}</span>
                      </span>
                    )}
                    {profile.location && (profile.email || socialLinks.length > 0) && (
                      <span aria-hidden="true">·</span>
                    )}
                    {profile.email && (
                      <a
                        href={`mailto:${profile.email}`}
                        className="inline-flex items-center gap-1.5 font-medium text-slate-800 hover:text-teal-700 dark:text-slate-200 dark:hover:text-teal-400"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>{profile.email}</span>
                      </a>
                    )}
                    {socialLinks.map((item, idx) => (
                      <React.Fragment key={item.label}>
                        {(profile.email || idx > 0) && <span aria-hidden="true">·</span>}
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-slate-800 hover:text-teal-700 dark:text-slate-200 dark:hover:text-teal-400"
                        >
                          <span>{item.label}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {isSafeHttpUrl(profile.avatar_url) && (
                  <div className="shrink-0">
                    <img
                      src={profile.avatar_url}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="h-32 w-32 rounded-2xl border border-slate-200 object-cover sm:h-40 sm:w-40 dark:border-slate-800"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* 2. Ventures & Projects Showcase */}
            <section
              id="ventures"
              className="scroll-mt-24 border-t border-slate-200/80 pt-16 dark:border-slate-800/80"
            >
              <div className="mb-8 space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {t.venturesHeading}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">{t.venturesSub}</p>
              </div>

              {visibleProjects.length === 0 ? (
                <div className="rounded-xl border border-slate-200/80 bg-white p-6 text-sm text-slate-500 dark:border-slate-800/80 dark:bg-slate-900/50 dark:text-slate-400">
                  {t.venturesEmpty}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {visibleProjects.map((proj) => (
                    <div
                      key={proj.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-6 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <span>
                            {proj.role_or_tag || 'Venture'}
                            {proj.status ? ` · ${String(proj.status).toUpperCase()}` : ''}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                          {proj.title}
                        </h3>
                        {proj.description && (
                          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            {proj.description}
                          </p>
                        )}
                      </div>

                      {isSafeHttpUrl(proj.url) && (
                        <div className="mt-5 pt-2">
                          <a
                            href={proj.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                          >
                            <span>{t.visitProject}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 3. Experience & Education Timeline */}
            <section
              id="experience"
              className="scroll-mt-24 border-t border-slate-200/80 pt-16 dark:border-slate-800/80"
            >
              <div className="mb-8 space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {t.experienceHeading}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">{t.experienceSub}</p>
              </div>

              {visibleExperience.length === 0 ? (
                <div className="rounded-xl border border-slate-200/80 bg-white p-6 text-sm text-slate-500 dark:border-slate-800/80 dark:bg-slate-900/50 dark:text-slate-400">
                  {t.experienceEmpty}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
                  {/* Professional Experience Column */}
                  <div className="space-y-6">
                    <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                      {t.workColumn}
                    </h3>
                    {workItems.length === 0 ? (
                      <p className="text-sm text-slate-500 dark:text-slate-400">—</p>
                    ) : (
                      <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                        {workItems.map((item) => (
                          <div key={item.id} className="py-5 first:pt-0 last:pb-0">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                                {item.title}
                              </h4>
                              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                {item.start_date || ''}
                                {item.start_date ? ' — ' : ''}
                                {item.end_date || t.presentLabel}
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-medium text-teal-700 dark:text-teal-400">
                              {item.organization}
                              {item.location ? ` · ${item.location}` : ''}
                            </p>
                            {item.summary && (
                              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                                {item.summary}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Academic Background Column */}
                  <div className="space-y-6">
                    <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                      {t.educationColumn}
                    </h3>
                    {educationItems.length === 0 ? (
                      <p className="text-sm text-slate-500 dark:text-slate-400">—</p>
                    ) : (
                      <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                        {educationItems.map((item) => (
                          <div key={item.id} className="py-5 first:pt-0 last:pb-0">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                                {item.title}
                              </h4>
                              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                {item.start_date || ''}
                                {item.start_date ? ' — ' : ''}
                                {item.end_date || t.presentLabel}
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-medium text-teal-700 dark:text-teal-400">
                              {item.organization}
                              {item.location ? ` · ${item.location}` : ''}
                            </p>
                            {item.summary && (
                              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                                {item.summary}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* 4. Writings & Articles Blog Section */}
            <section
              id="writings"
              className="scroll-mt-24 border-t border-slate-200/80 pt-16 dark:border-slate-800/80"
            >
              <div className="mb-8 space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {t.writingsHeading}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">{t.writingsSub}</p>
              </div>

              {writings.length === 0 ? (
                <div className="rounded-xl border border-slate-200/80 bg-white p-6 text-sm text-slate-500 dark:border-slate-800/80 dark:bg-slate-900/50 dark:text-slate-400">
                  {t.writingsEmpty}
                </div>
              ) : (
                <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                  {writings.map((wr) => (
                    <article
                      key={wr.id}
                      className="flex flex-col justify-between gap-4 py-6 first:pt-0 sm:flex-row sm:items-baseline"
                    >
                      <div className="max-w-2xl space-y-1.5">
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          <span>{wr.category || 'Essay'}</span>
                          {wr.published_at && <span> · {wr.published_at.slice(0, 10)}</span>}
                          {wr.tags && <span> · {wr.tags}</span>}
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                          <button
                            type="button"
                            onClick={() => setSelectedArticle(wr)}
                            className="text-start transition-colors hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                          >
                            {wr.title}
                          </button>
                        </h3>
                        {wr.subtitle && (
                          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            {wr.subtitle}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedArticle(wr)}
                        className="shrink-0 self-start text-xs font-semibold text-teal-700 hover:underline sm:self-center dark:text-teal-400 cursor-pointer"
                      >
                        {t.readArticle} →
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Optional: Public Roadmaps & Milestones (only rendered when owner publishes roadmap nodes) */}
            {roadmapRoots.length > 0 && (
              <section
                id="roadmaps"
                className="scroll-mt-24 border-t border-slate-200/80 pt-16 dark:border-slate-800/80"
              >
                <div className="mb-8 space-y-1.5">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'পাবলিক রোডম্যাপ ও মাইলস্টোন' : 'Public Roadmaps & Milestones'}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'বর্তমান লক্ষ্য, চলমান উদ্যোগ ও মাইলস্টোনগুলোর অগ্রগতি।'
                      : 'Active initiatives and published milestones currently underway.'}
                  </p>
                </div>

                <div className="space-y-6">
                  {roadmapRoots.map((root) => {
                    const children = roadmapChildrenMap.get(root.id) || [];
                    const pct = Math.max(0, Math.min(100, Number(root.progress_pct) || 0));
                    return (
                      <div
                        key={root.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/60"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                            {root.title}
                          </h3>
                          <span className="font-mono text-xs tabular-nums text-teal-700 dark:text-teal-400">
                            {pct}%{root.due_date ? ` · ${root.due_date.slice(0, 10)}` : ''}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-teal-600 dark:bg-teal-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {root.summary && (
                          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            {root.summary}
                          </p>
                        )}
                        {children.length > 0 && (
                          <div className="mt-4 space-y-2.5 border-s border-slate-200 ps-4 dark:border-slate-800">
                            {children.map((child) => (
                              <div
                                key={child.id}
                                className="flex flex-wrap items-baseline justify-between gap-2 text-sm"
                              >
                                <span className="font-medium text-slate-800 dark:text-slate-200">
                                  {child.title}
                                </span>
                                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                  {child.status} · {Number(child.progress_pct) || 0}%
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Optional: Public Knowledge Notes (only rendered when owner marks notes public) */}
            {initialNotes.length > 0 && (
              <section
                id="notes"
                className="scroll-mt-24 border-t border-slate-200/80 pt-16 dark:border-slate-800/80"
              >
                <div className="mb-8 space-y-1.5">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'পাবলিক নোটস ও ব্রিফ' : 'Public Notes & Briefs'}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'প্রকাশিত গবেষণামূলক নোট ও ভাবনা।'
                      : 'Published working notes, frameworks, and field briefs.'}
                  </p>
                </div>

                <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                  {initialNotes.map((note) => (
                    <article
                      key={note.id}
                      className="flex flex-col justify-between gap-3 py-5 first:pt-0 sm:flex-row sm:items-baseline"
                    >
                      <div className="max-w-2xl space-y-1">
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          <span>{note.category || 'Note'}</span>
                          {note.updated_at && (
                            <span className="font-mono"> · {note.updated_at.slice(0, 10)}</span>
                          )}
                          {note.tags && <span> · {note.tags}</span>}
                        </div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          <button
                            type="button"
                            onClick={() => setSelectedNote(note)}
                            className="text-start transition-colors hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                          >
                            {note.title}
                          </button>
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedNote(note)}
                        className="shrink-0 self-start text-xs font-semibold text-teal-700 hover:underline sm:self-center dark:text-teal-400 cursor-pointer"
                      >
                        {t.readArticle} →
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* Optional: Public Visual Gallery (only rendered when owner marks media/photos public) */}
            {galleryItems.length > 0 && (
              <section
                id="gallery"
                className="scroll-mt-24 border-t border-slate-200/80 pt-16 dark:border-slate-800/80"
              >
                <div className="mb-8 space-y-1.5">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'ভিজ্যুয়াল গ্যালারি' : 'Visual Gallery'}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'নির্বাচিত পাবলিক ছবি ও ভিজ্যুয়াল আর্কাইভ।'
                      : 'Curated public photography and visual highlights.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3">
                  {galleryItems.map((img) => {
                    const src = isSafeHttpUrl(img.preview_url) ? img.preview_url : img.drive_url;
                    const failed = Boolean(brokenImages[img.id]);
                    return (
                      <a
                        key={img.id}
                        href={isSafeHttpUrl(img.drive_url) ? img.drive_url : src}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group overflow-hidden rounded-xl border border-slate-200/90 bg-white transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700"
                      >
                        <div className="aspect-4/3 w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                          {!failed && src ? (
                            <img
                              src={src}
                              alt={img.file_name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [img.id]: true }))
                              }
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                              {img.file_name}
                            </div>
                          )}
                        </div>
                        <div className="px-4 py-3">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                            {img.file_name}
                          </p>
                          {img.tags && (
                            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                              {img.tags}
                            </p>
                          )}
                        </div>
                      </a>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 5. Contact & Social Presence Section */}
            <section
              id="contact"
              className="scroll-mt-24 border-t border-slate-200/80 pt-16 dark:border-slate-800/80"
            >
              <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
                <div className="space-y-2">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {t.contactHeading}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{t.contactSub}</p>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium">
                  {profile.email && (
                    <a
                      href={`mailto:${profile.email}`}
                      className="inline-flex items-center gap-1.5 text-teal-700 hover:underline dark:text-teal-400"
                    >
                      <Mail className="h-4 w-4" />
                      <span>{profile.email}</span>
                    </a>
                  )}
                  {socialLinks.map((item) => (
                    <a
                      key={item.label}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-700 hover:text-teal-700 dark:text-slate-300 dark:hover:text-teal-400"
                    >
                      <span>{item.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200/80 py-8 dark:border-slate-800/80">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-6 text-xs text-slate-500 sm:flex-row dark:text-slate-400">
          <p>
            © {new Date().getFullYear()} {displayName}. {t.rightsReserved}
          </p>
          <div className="flex items-center gap-4">
            <a href="#about" className="hover:text-slate-800 dark:hover:text-slate-200">
              {t.navAbout}
            </a>
            <span>·</span>
            <a href="#ventures" className="hover:text-slate-800 dark:hover:text-slate-200">
              {t.navVentures}
            </a>
            <span>·</span>
            <a href="#writings" className="hover:text-slate-800 dark:hover:text-slate-200">
              {t.navWritings}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
