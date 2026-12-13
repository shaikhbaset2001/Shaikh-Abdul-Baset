import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Globe, Plus, Trash2 } from 'lucide-react';
import { pickLabel } from '../i18n/translations';
import type {
  LangMode,
  LifeOSBundle,
  PublicExperienceItem,
  PublicProjectItem,
  SocialDraft,
  WritingItem,
} from '../types/lifeos';

interface PublicSocialHubViewProps {
  lang: LangMode;
  bundle: LifeOSBundle;
  saving: boolean;
  onUpdatePublicProfile: (profile: Record<string, string>) => Promise<boolean>;
  onUpsertRow: (sheetName: string, row: Record<string, unknown>) => Promise<boolean>;
  onDeleteRow: (sheetName: string, id: string) => Promise<boolean>;
  onBulkDeleteRows: (sheetName: string, ids: string[]) => void;
  onBulkUpdateRows: (
    sheetName: string,
    ids: string[],
    updates: Record<string, unknown>,
  ) => Promise<boolean>;
  onOpenPublicPreview: () => void;
}

type HubTab = 'profile' | 'projects' | 'experience' | 'writings' | 'social';

export const PublicSocialHubView: React.FC<PublicSocialHubViewProps> = ({
  lang,
  bundle,
  saving,
  onUpdatePublicProfile,
  onUpsertRow,
  onDeleteRow,
  onBulkDeleteRows,
  onBulkUpdateRows,
  onOpenPublicPreview,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>('profile');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // 1. Public Profile & Social Links Form
  const [fullName, setFullName] = useState(bundle.publicProfile.full_name || 'Shaikh Abdul Baset');
  const [headline, setHeadline] = useState(bundle.publicProfile.headline || '');
  const [bio, setBio] = useState(bundle.publicProfile.bio || '');
  const [location, setLocation] = useState(bundle.publicProfile.location || '');
  const [avatarUrl, setAvatarUrl] = useState(bundle.publicProfile.avatar_url || '');
  const [email, setEmail] = useState(bundle.publicProfile.email || '');
  const [websiteUrl, setWebsiteUrl] = useState(bundle.publicProfile.website_url || '');
  const [githubUrl, setGithubUrl] = useState(bundle.publicProfile.github_url || '');
  const [linkedinUrl, setLinkedinUrl] = useState(bundle.publicProfile.linkedin_url || '');
  const [xUrl, setXUrl] = useState(bundle.publicProfile.x_url || '');
  const [facebookUrl, setFacebookUrl] = useState(bundle.publicProfile.facebook_url || '');
  const [youtubeUrl, setYoutubeUrl] = useState(bundle.publicProfile.youtube_url || '');
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    setFullName(bundle.publicProfile.full_name || 'Shaikh Abdul Baset');
    setHeadline(bundle.publicProfile.headline || '');
    setBio(bundle.publicProfile.bio || '');
    setLocation(bundle.publicProfile.location || '');
    setAvatarUrl(bundle.publicProfile.avatar_url || '');
    setEmail(bundle.publicProfile.email || '');
    setWebsiteUrl(bundle.publicProfile.website_url || '');
    setGithubUrl(bundle.publicProfile.github_url || '');
    setLinkedinUrl(bundle.publicProfile.linkedin_url || '');
    setXUrl(bundle.publicProfile.x_url || '');
    setFacebookUrl(bundle.publicProfile.facebook_url || '');
    setYoutubeUrl(bundle.publicProfile.youtube_url || '');
  }, [bundle.publicProfile]);

  // 2. Public Ventures & Projects Form
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projTitle, setProjTitle] = useState('');
  const [projRoleOrTag, setProjRoleOrTag] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projUrl, setProjUrl] = useState('');
  const [projStatus, setProjStatus] = useState('active');
  const [projSortOrder, setProjSortOrder] = useState('1');
  const [projVisible, setProjVisible] = useState(true);

  // 3. Public Experience & Education Form
  const [showExpForm, setShowExpForm] = useState(false);
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [expType, setExpType] = useState<'experience' | 'education'>('experience');
  const [expTitle, setExpTitle] = useState('');
  const [expOrg, setExpOrg] = useState('');
  const [expLocation, setExpLocation] = useState('');
  const [expStartDate, setExpStartDate] = useState('');
  const [expEndDate, setExpEndDate] = useState('');
  const [expSummary, setExpSummary] = useState('');
  const [expSortOrder, setExpSortOrder] = useState('1');
  const [expVisible, setExpVisible] = useState(true);

  // 4. Writings Form
  const [showWriteForm, setShowWriteForm] = useState(false);
  const [editingWriteId, setEditingWriteId] = useState<string | null>(null);
  const [wrTitle, setWrTitle] = useState('');
  const [wrSubtitle, setWrSubtitle] = useState('');
  const [wrCategory, setWrCategory] = useState('');
  const [wrTags, setWrTags] = useState('');
  const [wrCoverUrl, setWrCoverUrl] = useState('');
  const [wrContent, setWrContent] = useState('');
  const [wrStatus, setWrStatus] = useState<'draft' | 'published'>('draft');

  // 5. Social Drafts Form
  const [showSocialForm, setShowSocialForm] = useState(false);
  const [editingSocialId, setEditingSocialId] = useState<string | null>(null);
  const [socPlatform, setSocPlatform] = useState('Facebook');
  const [socWs, setSocWs] = useState(bundle.workspaces[0]?.id || 'general');
  const [socTitle, setSocTitle] = useState('');
  const [socCaption, setSocCaption] = useState('');
  const [socMediaUrl, setSocMediaUrl] = useState('');
  const [socSchedule, setSocSchedule] = useState('');
  const [socStatus, setSocStatus] = useState<'idea' | 'draft' | 'ready' | 'published'>('draft');

  const switchTab = (tab: HubTab) => {
    setActiveTab(tab);
    setSelectedIds([]);
    setSearchQuery('');
    setStatusFilter('all');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onUpdatePublicProfile({
      full_name: fullName.trim() || 'Shaikh Abdul Baset',
      headline: headline.trim(),
      bio: bio.trim(),
      location: location.trim(),
      avatar_url: avatarUrl.trim(),
      email: email.trim(),
      website_url: websiteUrl.trim(),
      github_url: githubUrl.trim(),
      linkedin_url: linkedinUrl.trim(),
      x_url: xUrl.trim(),
      facebook_url: facebookUrl.trim(),
      youtube_url: youtubeUrl.trim(),
    });
    if (ok) {
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    }
  };

  const resetProjectForm = () => {
    setEditingProjectId(null);
    setProjTitle('');
    setProjRoleOrTag('');
    setProjDesc('');
    setProjUrl('');
    setProjStatus('active');
    setProjSortOrder('1');
    setProjVisible(true);
    setShowProjectForm(false);
  };

  const startEditProject = (item: PublicProjectItem) => {
    setEditingProjectId(item.id);
    setProjTitle(item.title || '');
    setProjRoleOrTag(item.role_or_tag || '');
    setProjDesc(item.description || '');
    setProjUrl(item.url || '');
    setProjStatus(item.status || 'active');
    setProjSortOrder(String(item.sort_order ?? '1'));
    setProjVisible(item.visible !== false && String(item.visible).toLowerCase() !== 'false');
    setShowProjectForm(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim()) return;
    const ok = await onUpsertRow('Public_Projects', {
      ...(editingProjectId ? { id: editingProjectId } : {}),
      title: projTitle.trim(),
      role_or_tag: projRoleOrTag.trim(),
      description: projDesc.trim(),
      url: projUrl.trim(),
      status: projStatus,
      sort_order: Number(projSortOrder) || 1,
      visible: projVisible,
    } satisfies Partial<PublicProjectItem>);
    if (ok) {
      resetProjectForm();
    }
  };

  const resetExpForm = () => {
    setEditingExpId(null);
    setExpType('experience');
    setExpTitle('');
    setExpOrg('');
    setExpLocation('');
    setExpStartDate('');
    setExpEndDate('');
    setExpSummary('');
    setExpSortOrder('1');
    setExpVisible(true);
    setShowExpForm(false);
  };

  const startEditExp = (item: PublicExperienceItem) => {
    setEditingExpId(item.id);
    setExpType(item.entry_type === 'education' ? 'education' : 'experience');
    setExpTitle(item.title || '');
    setExpOrg(item.organization || '');
    setExpLocation(item.location || '');
    setExpStartDate(item.start_date || '');
    setExpEndDate(item.end_date || '');
    setExpSummary(item.summary || '');
    setExpSortOrder(String(item.sort_order ?? '1'));
    setExpVisible(item.visible !== false && String(item.visible).toLowerCase() !== 'false');
    setShowExpForm(true);
  };

  const handleSaveExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim()) return;
    const ok = await onUpsertRow('Public_Experience', {
      ...(editingExpId ? { id: editingExpId } : {}),
      entry_type: expType,
      title: expTitle.trim(),
      organization: expOrg.trim(),
      location: expLocation.trim(),
      start_date: expStartDate.trim(),
      end_date: expEndDate.trim(),
      summary: expSummary.trim(),
      sort_order: Number(expSortOrder) || 1,
      visible: expVisible,
    } satisfies Partial<PublicExperienceItem>);
    if (ok) {
      resetExpForm();
    }
  };

  const resetWritingForm = () => {
    setEditingWriteId(null);
    setWrTitle('');
    setWrSubtitle('');
    setWrCategory('');
    setWrTags('');
    setWrCoverUrl('');
    setWrContent('');
    setWrStatus('draft');
    setShowWriteForm(false);
  };

  const startEditWriting = (item: WritingItem) => {
    setEditingWriteId(item.id);
    setWrTitle(item.title || '');
    setWrSubtitle(item.subtitle || '');
    setWrCategory(item.category || '');
    setWrTags(item.tags || '');
    setWrCoverUrl(item.cover_url || '');
    setWrContent(item.content_md || '');
    setWrStatus(item.status === 'published' ? 'published' : 'draft');
    setShowWriteForm(true);
  };

  const handleSaveWriting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wrTitle.trim()) return;
    const slug = wrTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const ok = await onUpsertRow('Writings', {
      ...(editingWriteId ? { id: editingWriteId } : {}),
      slug: slug || `post-${Date.now()}`,
      title: wrTitle.trim(),
      subtitle: wrSubtitle.trim(),
      category: wrCategory.trim(),
      tags: wrTags.trim(),
      cover_url: wrCoverUrl.trim(),
      content_md: wrContent,
      status: wrStatus,
      published_at: wrStatus === 'published' ? new Date().toISOString() : '',
    } satisfies Partial<WritingItem>);
    if (ok) {
      resetWritingForm();
    }
  };

  const handleToggleWritingPublish = async (item: WritingItem) => {
    const next = item.status === 'published' ? 'draft' : 'published';
    await onUpsertRow('Writings', {
      ...item,
      status: next,
      published_at:
        next === 'published' ? item.published_at || new Date().toISOString() : item.published_at,
    });
  };

  const resetSocialForm = () => {
    setEditingSocialId(null);
    setSocPlatform('Facebook');
    setSocWs(bundle.workspaces[0]?.id || 'general');
    setSocTitle('');
    setSocCaption('');
    setSocMediaUrl('');
    setSocSchedule('');
    setSocStatus('draft');
    setShowSocialForm(false);
  };

  const startEditSocial = (item: SocialDraft) => {
    setEditingSocialId(item.id);
    setSocPlatform(item.platform || 'Facebook');
    setSocWs(item.workspace_id || bundle.workspaces[0]?.id || 'general');
    setSocTitle(item.title || '');
    setSocCaption(item.caption || '');
    setSocMediaUrl(item.media_url || '');
    setSocSchedule(item.scheduled_at ? String(item.scheduled_at).slice(0, 16) : '');
    setSocStatus(
      item.status === 'idea' || item.status === 'ready' || item.status === 'published'
        ? item.status
        : 'draft',
    );
    setShowSocialForm(true);
  };

  const handleSaveSocialDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!socTitle.trim() && !socCaption.trim()) return;
    const ok = await onUpsertRow('Social_Drafts', {
      ...(editingSocialId ? { id: editingSocialId } : {}),
      platform: socPlatform,
      workspace_id: socWs,
      title: socTitle.trim(),
      caption: socCaption.trim(),
      media_url: socMediaUrl.trim(),
      scheduled_at: socSchedule,
      status: socStatus,
    } satisfies Partial<SocialDraft>);
    if (ok) {
      resetSocialForm();
    }
  };

  const publicProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (bundle.publicProjects || []).filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(p.title).toLowerCase().includes(q) ||
        String(p.role_or_tag).toLowerCase().includes(q) ||
        String(p.description).toLowerCase().includes(q)
      );
    });
  }, [bundle.publicProjects, searchQuery, statusFilter]);

  const publicExperience = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (bundle.publicExperience || []).filter((e) => {
      if (statusFilter !== 'all' && e.entry_type !== statusFilter) return false;
      if (!q) return true;
      return (
        String(e.title).toLowerCase().includes(q) ||
        String(e.organization).toLowerCase().includes(q) ||
        String(e.summary).toLowerCase().includes(q)
      );
    });
  }, [bundle.publicExperience, searchQuery, statusFilter]);

  const filteredWritings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bundle.writings.filter((w) => {
      if (statusFilter !== 'all' && w.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(w.title).toLowerCase().includes(q) ||
        String(w.category).toLowerCase().includes(q) ||
        String(w.tags).toLowerCase().includes(q)
      );
    });
  }, [bundle.writings, searchQuery, statusFilter]);

  const filteredSocials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bundle.socialDrafts.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter && s.platform !== statusFilter)
        return false;
      if (!q) return true;
      return (
        String(s.title).toLowerCase().includes(q) ||
        String(s.caption).toLowerCase().includes(q) ||
        String(s.platform).toLowerCase().includes(q)
      );
    });
  }, [bundle.socialDrafts, searchQuery, statusFilter]);

  const sheetForTab: Record<Exclude<HubTab, 'profile'>, string> = {
    projects: 'Public_Projects',
    experience: 'Public_Experience',
    writings: 'Writings',
    social: 'Social_Drafts',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              { id: 'profile', bn: 'পরিচিতি ও সোশ্যাল লিংক', en: 'Profile & Links' },
              { id: 'projects', bn: 'বিজনেস ও প্রজেক্ট শোকেস', en: 'Ventures & Projects' },
              { id: 'experience', bn: 'অভিজ্ঞতা ও শিক্ষা', en: 'Experience & Education' },
              { id: 'writings', bn: 'লেখা ও আর্টিকেল ব্লগ', en: 'Writings & Blog' },
              { id: 'social', bn: 'সোশ্যাল কন্টেন্ট ড্রাফট', en: 'Social Drafts' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {lang === 'bn' ? tab.bn : tab.en}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenPublicPreview}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Globe className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <span>{lang === 'bn' ? 'লাইভ পাবলিক ওয়েবসাইট (/)' : 'View Live Website (/)'}</span>
        </button>
      </div>

      {activeTab !== 'profile' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'খুঁজুন...' : 'Search...'}
              className="w-52 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">{lang === 'bn' ? 'সকল' : 'All'}</option>
              {activeTab === 'projects' && (
                <>
                  <option value="active">Active</option>
                  <option value="launched">Launched</option>
                  <option value="building">Building</option>
                  <option value="archived">Archived</option>
                </>
              )}
              {activeTab === 'experience' && (
                <>
                  <option value="experience">Experience</option>
                  <option value="education">Education</option>
                </>
              )}
              {activeTab === 'writings' && (
                <>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </>
              )}
              {activeTab === 'social' && (
                <>
                  <option value="idea">Idea</option>
                  <option value="draft">Draft</option>
                  <option value="ready">Ready</option>
                  <option value="published">Published</option>
                  <option value="Facebook">Facebook</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="YouTube">YouTube</option>
                </>
              )}
            </select>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeTab === 'writings' && (
                <button
                  type="button"
                  onClick={async () => {
                    await onBulkUpdateRows('Writings', selectedIds, {
                      status: 'published',
                      published_at: new Date().toISOString(),
                    });
                    setSelectedIds([]);
                  }}
                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 cursor-pointer"
                >
                  {lang === 'bn' ? 'সব পাবলিশ করুন' : 'Publish Selected'}
                </button>
              )}
              {activeTab === 'social' && (
                <button
                  type="button"
                  onClick={async () => {
                    await onBulkUpdateRows('Social_Drafts', selectedIds, { status: 'ready' });
                    setSelectedIds([]);
                  }}
                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 cursor-pointer"
                >
                  {lang === 'bn' ? 'Ready করুন' : 'Mark Ready'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onBulkDeleteRows(sheetForTab[activeTab], selectedIds);
                  setSelectedIds([]);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {lang === 'bn' ? `মুছুন (${selectedIds.length})` : `Delete (${selectedIds.length})`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: PUBLIC PROFILE & SOCIAL LINKS */}
      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
        >
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'পাবলিক পরিচিতি, বায়ো এবং সোশ্যাল মিডিয়া লিংক'
              : 'Public Identity, Biography & Social Channels'}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'মূল ডোমেইনের (/) হোমপেজে প্রদর্শিত আপনার নাম, বায়ো এবং যোগাযোগের লিংকসমূহ এখান থেকে নিয়ন্ত্রণ করুন।'
              : 'Manage the identity, biography, and social links displayed on your root public website (/).'}
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">
                {lang === 'bn' ? 'পূর্ণ নাম (Full Name)' : 'Full Name'}
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Shaikh Abdul Baset"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                {lang === 'bn' ? 'পদবি / হেডলাইন (Headline)' : 'Headline / Role'}
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Entrepreneur, Software Engineer & Writer"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                {lang === 'bn' ? 'অবস্থান (Location)' : 'Location'}
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Dhaka, Bangladesh"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                {lang === 'bn' ? 'পাবলিক ইমেইল (Email)' : 'Public Email'}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                {lang === 'bn' ? 'প্রোফাইল ছবির লিংক (Avatar URL)' : 'Avatar Image URL'}
              </label>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                {lang === 'bn' ? 'ব্যক্তিগত ওয়েবসাইট লিংক' : 'Website URL'}
              </label>
              <input
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">GitHub URL</label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/shaikhbaset2001"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">LinkedIn URL</label>
              <input
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">X / Twitter URL</label>
              <input
                type="url"
                value={xUrl}
                onChange={(e) => setXUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Facebook URL</label>
              <input
                type="url"
                value={facebookUrl}
                onChange={(e) => setFacebookUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">YouTube URL</label>
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">
                {lang === 'bn' ? 'সংক্ষিপ্ত পরিচিতি (Biography)' : 'Biography'}
              </label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between">
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              {profileSaved
                ? lang === 'bn'
                  ? 'পাবলিক প্রোফাইল সংরক্ষিত হয়েছে।'
                  : 'Public profile saved.'
                : ''}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              {lang === 'bn' ? 'প্রোফাইল সংরক্ষণ করুন' : 'Save Public Profile'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: PUBLIC VENTURES & PROJECTS SHOWCASE */}
      {activeTab === 'projects' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'বিজনেস ও প্রজেক্ট শোকেস' : 'Public Ventures & Projects'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'হোমপেজের Ventures & Projects সেকশনে প্রদর্শিত উদ্যোগ এবং প্রজেক্টসমূহ।'
                  : 'Manage the ventures, businesses, and software projects featured on your public homepage.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetProjectForm();
                setShowProjectForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন প্রজেক্ট / বিজনেস' : 'Add Venture / Project'}</span>
            </button>
          </div>

          {showProjectForm && (
            <form
              onSubmit={handleSaveProject}
              className="mb-6 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={projTitle}
                  onChange={(e) => setProjTitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'প্রজেক্ট বা বিজনেসের নাম' : 'Venture / Project Title'}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={projRoleOrTag}
                  onChange={(e) => setProjRoleOrTag(e.target.value)}
                  placeholder={
                    lang === 'bn' ? 'আপনার ভূমিকা বা ক্যাটাগরি (যেমন: Founder)' : 'Role or Tag (e.g., Founder / SaaS)'
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="url"
                  value={projUrl}
                  onChange={(e) => setProjUrl(e.target.value)}
                  placeholder={lang === 'bn' ? 'প্রজেক্ট ওয়েবসাইট লিংক (https://...)' : 'External URL (https://...)'}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={projStatus}
                    onChange={(e) => setProjStatus(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="active">Active</option>
                    <option value="launched">Launched</option>
                    <option value="building">Building</option>
                    <option value="archived">Archived</option>
                  </select>
                  <input
                    type="number"
                    value={projSortOrder}
                    onChange={(e) => setProjSortOrder(e.target.value)}
                    placeholder="Order (1, 2...)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <textarea
                rows={3}
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
                placeholder={lang === 'bn' ? 'সংক্ষিপ্ত বিবরণ...' : 'Short description of the venture or project...'}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={projVisible}
                    onChange={(e) => setProjVisible(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>{lang === 'bn' ? 'পাবলিক ওয়েবসাইটে প্রদর্শন করুন' : 'Visible on public website'}</span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={resetProjectForm}
                    className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-slate-700 cursor-pointer"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Project'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {publicProjects.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'এখনো কোনো পাবলিক প্রজেক্ট বা বিজনেস যুক্ত করা হয়নি।'
                  : 'No public projects or ventures added yet.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {publicProjects.map((proj) => (
                <div key={proj.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="flex items-start gap-3 max-w-xl">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={selectedIds.includes(proj.id)}
                      onChange={() => toggleSelect(proj.id)}
                    />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {proj.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {proj.role_or_tag || 'Venture'} · {proj.status || 'active'} ·{' '}
                        {proj.visible === false || String(proj.visible).toLowerCase() === 'false'
                          ? 'Hidden'
                          : 'Public'}
                      </p>
                      {proj.description && (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          {proj.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditProject(proj)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium dark:border-slate-700 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRow('Public_Projects', proj.id)}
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

      {/* TAB 3: PUBLIC EXPERIENCE & EDUCATION */}
      {activeTab === 'experience' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'অভিজ্ঞতা ও শিক্ষাগত যোগ্যতা' : 'Public Experience & Education'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'হোমপেজের পেশাগত অভিজ্ঞতা ও শিক্ষাগত যোগ্যতার টাইমলাইন এখান থেকে আপডেট করুন।'
                  : 'Manage your professional career timeline and academic background shown on your public homepage.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetExpForm();
                setShowExpForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন এন্ট্রি যুক্ত করুন' : 'Add Timeline Entry'}</span>
            </button>
          </div>

          {showExpForm && (
            <form
              onSubmit={handleSaveExperience}
              className="mb-6 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <select
                  value={expType}
                  onChange={(e) => setExpType(e.target.value as 'experience' | 'education')}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="experience">
                    {lang === 'bn' ? 'পেশাগত অভিজ্ঞতা (Experience)' : 'Professional Experience'}
                  </option>
                  <option value="education">
                    {lang === 'bn' ? 'শিক্ষাগত যোগ্যতা (Education)' : 'Academic Education'}
                  </option>
                </select>
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder={
                    lang === 'bn' ? 'পদবি বা ডিগ্রির নাম' : 'Role Title or Degree'
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  required
                  value={expOrg}
                  onChange={(e) => setExpOrg(e.target.value)}
                  placeholder={
                    lang === 'bn' ? 'প্রতিষ্ঠান / বিশ্ববিদ্যালয়' : 'Organization or Institution'
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={expLocation}
                  onChange={(e) => setExpLocation(e.target.value)}
                  placeholder={lang === 'bn' ? 'অবস্থান (যেমন: Dhaka)' : 'Location'}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  value={expSortOrder}
                  onChange={(e) => setExpSortOrder(e.target.value)}
                  placeholder="Sort Order (1, 2...)"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={expStartDate}
                  onChange={(e) => setExpStartDate(e.target.value)}
                  placeholder={lang === 'bn' ? 'শুরুর সাল/তারিখ (যেমন: 2022)' : 'Start Date (e.g., 2022)'}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={expEndDate}
                  onChange={(e) => setExpEndDate(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'শেষের সাল (চলমান হলে খালি রাখুন)'
                      : 'End Date (leave blank for Present)'
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <textarea
                rows={3}
                value={expSummary}
                onChange={(e) => setExpSummary(e.target.value)}
                placeholder={lang === 'bn' ? 'দায়িত্ব বা অর্জনের সংক্ষিপ্ত বিবরণ...' : 'Key responsibilities, achievements, or honors...'}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={expVisible}
                    onChange={(e) => setExpVisible(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>{lang === 'bn' ? 'পাবলিক ওয়েবসাইটে প্রদর্শন করুন' : 'Visible on public website'}</span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={resetExpForm}
                    className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-slate-700 cursor-pointer"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Entry'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {publicExperience.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'এখনো কোনো অভিজ্ঞতা বা শিক্ষার তথ্য যুক্ত করা হয়নি।'
                  : 'No experience or education entries added yet.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {publicExperience.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="flex items-start gap-3 max-w-xl">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleSelect(item.id)}
                    />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.entry_type === 'education' ? 'Education' : 'Experience'} ·{' '}
                        {item.organization}
                        {item.start_date ? ` · ${item.start_date} — ${item.end_date || 'Present'}` : ''}
                      </p>
                      {item.summary && (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          {item.summary}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditExp(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium dark:border-slate-700 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRow('Public_Experience', item.id)}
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

      {/* TAB 4: WRITINGS & ARTICLES BLOG */}
      {activeTab === 'writings' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'লেখাসমূহ ও আর্টিকেল পাবলিশার' : 'Writings & Articles'}
            </h2>
            <button
              type="button"
              onClick={() => {
                resetWritingForm();
                setShowWriteForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন লেখা' : 'New Article'}</span>
            </button>
          </div>

          {showWriteForm && (
            <form
              onSubmit={handleSaveWriting}
              className="mb-6 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={wrTitle}
                  onChange={(e) => setWrTitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'শিরোনাম' : 'Article Title'}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={wrSubtitle}
                  onChange={(e) => setWrSubtitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'উপ-শিরোনাম' : 'Subtitle'}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={wrCategory}
                  onChange={(e) => setWrCategory(e.target.value)}
                  placeholder={lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={wrTags}
                  onChange={(e) => setWrTags(e.target.value)}
                  placeholder={lang === 'bn' ? 'ট্যাগসমূহ (কমা দিয়ে)' : 'Tags (comma separated)'}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="url"
                  value={wrCoverUrl}
                  onChange={(e) => setWrCoverUrl(e.target.value)}
                  placeholder={lang === 'bn' ? 'কভার ছবির লিংক (ঐচ্ছিক)' : 'Cover Image URL (optional)'}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={wrStatus}
                  onChange={(e) => setWrStatus(e.target.value as 'draft' | 'published')}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="draft">{lang === 'bn' ? 'ড্রাফট (Draft)' : 'Draft'}</option>
                  <option value="published">
                    {lang === 'bn' ? 'প্রকাশিত (Published)' : 'Published'}
                  </option>
                </select>
              </div>
              <textarea
                rows={7}
                required
                value={wrContent}
                onChange={(e) => setWrContent(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'Markdown ফরম্যাটে মূল লেখা লিখুন...'
                    : 'Write article content in Markdown...'
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetWritingForm}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-slate-700 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Article'}
                </button>
              </div>
            </form>
          )}

          {filteredWritings.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'কোনো লেখা পাওয়া যায়নি।'
                  : 'No writings or articles found.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredWritings.map((wr) => (
                <div key={wr.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={selectedIds.includes(wr.id)}
                      onChange={() => toggleSelect(wr.id)}
                    />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{wr.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {wr.category || 'Uncategorized'} · {wr.status}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditWriting(wr)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium dark:border-slate-700 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleWritingPublish(wr)}
                      className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium dark:border-slate-700 cursor-pointer"
                    >
                      {wr.status === 'published'
                        ? lang === 'bn'
                          ? 'ড্রাফট করুন'
                          : 'Unpublish'
                        : lang === 'bn'
                          ? 'পাবলিশ করুন'
                          : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRow('Writings', wr.id)}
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

      {/* TAB 5: SOCIAL CONTENT DRAFTS */}
      {activeTab === 'social' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? 'সোশ্যাল মিডিয়া কন্টেন্ট ড্রাফট ও ক্যালেন্ডার'
                  : 'Social Media Content Drafts & Calendar'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'ভবিষ্যতে Meta (FB/IG/Threads/WA), YouTube ও LinkedIn অটো-পাবলিশিংয়ের জন্য প্রস্তুত স্কিমা।'
                  : 'Ready schema for Facebook, Instagram, Threads, WhatsApp, YouTube & LinkedIn publishing pipelines.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetSocialForm();
                setShowSocialForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন কন্টেন্ট ড্রাফট' : 'New Post Draft'}</span>
            </button>
          </div>

          {showSocialForm && (
            <form
              onSubmit={handleSaveSocialDraft}
              className="mb-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <select
                value={socPlatform}
                onChange={(e) => setSocPlatform(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="Facebook">Facebook</option>
                <option value="Instagram">Instagram</option>
                <option value="Threads">Threads</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="YouTube">YouTube</option>
                <option value="LinkedIn">LinkedIn</option>
              </select>
              <select
                value={socWs}
                onChange={(e) => setSocWs(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {bundle.workspaces.length === 0 && (
                  <option value="general">{lang === 'bn' ? 'সাধারণ (General)' : 'General'}</option>
                )}
                {bundle.workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {pickLabel(lang, w.name_bn, w.name_en)}
                  </option>
                ))}
              </select>
              <select
                value={socStatus}
                onChange={(e) =>
                  setSocStatus(e.target.value as 'idea' | 'draft' | 'ready' | 'published')
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="idea">Idea</option>
                <option value="draft">Draft</option>
                <option value="ready">Ready to Publish</option>
                <option value="published">Published</option>
              </select>
              <input
                type="text"
                value={socTitle}
                onChange={(e) => setSocTitle(e.target.value)}
                placeholder={lang === 'bn' ? 'ক্যাম্পেইন / টপিক শিরোনাম' : 'Topic / Title'}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="datetime-local"
                value={socSchedule}
                onChange={(e) => setSocSchedule(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="url"
                value={socMediaUrl}
                onChange={(e) => setSocMediaUrl(e.target.value)}
                placeholder={lang === 'bn' ? 'মিডিয়া / ড্রাইভ লিংক' : 'Media / Drive URL'}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-3 dark:border-slate-700 dark:bg-slate-950"
              />
              <textarea
                rows={3}
                value={socCaption}
                onChange={(e) => setSocCaption(e.target.value)}
                placeholder={
                  lang === 'bn' ? 'পোস্টের ক্যাপশন বা স্ক্রিপ্ট...' : 'Caption or script...'
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-3 dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex justify-end gap-2 sm:col-span-3">
                <button
                  type="button"
                  onClick={resetSocialForm}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-slate-700 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {editingSocialId
                    ? lang === 'bn'
                      ? 'আপডেট সেভ করুন'
                      : 'Update Draft'
                    : lang === 'bn'
                      ? 'ড্রাফট সেভ করুন'
                      : 'Save Draft'}
                </button>
              </div>
            </form>
          )}

          {filteredSocials.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'কোনো সোশ্যাল কন্টেন্ট ড্রাফট পাওয়া যায়নি।'
                  : 'No social content drafts found.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredSocials.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelect(item.id)}
                      />
                      <div>
                        <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                          {item.platform} · {item.status}
                          {item.scheduled_at
                            ? ` · ${String(item.scheduled_at).replace('T', ' ')}`
                            : ''}
                        </p>
                        <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                          {item.title || item.platform}
                        </h3>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditSocial(item)}
                        aria-label="Edit social draft"
                        className="rounded p-1 text-slate-400 hover:text-teal-700 cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRow('Social_Drafts', item.id)}
                        aria-label="Delete social draft"
                        className="rounded p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {item.caption && (
                    <p className="mt-2 whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-300">
                      {item.caption}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
