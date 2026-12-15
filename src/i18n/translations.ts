import type { LangMode } from '../types/lifeos';

export const copy = {
  bn: {
    brand: 'LifeOS কমান্ড',
    overview: 'ওভারভিউ / Overview',
    planner: 'ট্রি প্ল্যানার ও নোটস',
    discipline: 'ডিসিপ্লিন ও রুটিন',
    finance: 'অর্থনীতি ও হিসাব',
    media: 'ড্রাইভ মিডিয়া ভল্ট',
    googleHub: 'গুগল হাব (Contacts/Cal)',
    publicHub: 'পাবলিক প্রোফাইল ও সোশ্যাল',
    settings: 'সেটআপ ও সেটিংস',
    lifeDomains: 'লাইফ ডোমেইনসমূহ',
    businesses: 'বিজনেস ও প্রজেক্ট',
    addBusiness: 'নতুন বিজনেস / প্রজেক্ট',
    publicPreview: 'পাবলিক পেজ দেখুন',
    backToDashboard: 'ড্যাশবোর্ডে ফিরুন',
    logout: 'লগআউট',
    syncNow: 'সিঙ্ক করুন',
    syncing: 'সিঙ্ক হচ্ছে...',
    save: 'সংরক্ষণ করুন',
    saving: 'সংরক্ষণ হচ্ছে...',
    cancel: 'বাতিল',
    delete: 'মুছুন',
    edit: 'সম্পাদনা',
    addEntry: 'নতুন এন্ট্রি যোগ করুন',
    noData: 'এখনো কোনো তথ্য যোগ করা হয়নি',
    currency: 'মুদ্রা',
    search: 'অনুসন্ধান করুন...',
  },
  en: {
    brand: 'LifeOS Command',
    overview: 'Overview',
    planner: 'Tree Planner & Notes',
    discipline: 'Discipline & Routine',
    finance: 'Finance & Accounts',
    media: 'Drive Media Vault',
    googleHub: 'Google Workspace Hub',
    publicHub: 'Public & Social Hub',
    settings: 'Setup & Settings',
    lifeDomains: 'Life Domains',
    businesses: 'Businesses & Projects',
    addBusiness: 'New Business / Project',
    publicPreview: 'View Public Page',
    backToDashboard: 'Back to Dashboard',
    logout: 'Sign Out',
    syncNow: 'Sync Data',
    syncing: 'Syncing...',
    save: 'Save',
    saving: 'Saving...',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    addEntry: 'Add New Entry',
    noData: 'No records added yet',
    currency: 'Currency',
    search: 'Search records...',
  },
} as const;

export function t(lang: LangMode, key: keyof typeof copy.bn): string {
  return copy[lang][key];
}

export function pickLabel(lang: LangMode, bn?: string, en?: string): string {
  if (lang === 'bn') return bn || en || '';
  return en || bn || '';
}
