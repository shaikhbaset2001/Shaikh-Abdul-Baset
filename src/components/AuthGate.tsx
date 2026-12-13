import React, { useState } from 'react';
import { Eye, EyeOff, Globe, Lock, Moon, ShieldAlert, Sun } from 'lucide-react';
import { loginAdmin } from '../lib/api';
import type { LangMode, ThemeMode } from '../types/lifeos';

interface AuthGateProps {
  envPasswordConfigured: boolean;
  lang: LangMode;
  theme: ThemeMode;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onAuthenticated: () => void;
  onOpenPublic: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  envPasswordConfigured,
  lang,
  theme,
  onToggleLang,
  onToggleTheme,
  onAuthenticated,
  onOpenPublic,
}) => {
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!envPasswordConfigured) {
      setError(
        lang === 'bn'
          ? 'সার্ভারে ADMIN_PASSWORD এনভায়রনমেন্ট ভ্যারিয়েবল সেট করা নেই। Vercel অথবা .env ফাইলে ADMIN_PASSWORD যুক্ত করুন।'
          : 'ADMIN_PASSWORD is not configured on the server. Set ADMIN_PASSWORD in your environment variables to enable login.',
      );
      return;
    }

    setLoading(true);
    try {
      const res = await loginAdmin(password);
      if (!res.ok) {
        if (res.locked && res.retryAfterSec) {
          const mins = Math.ceil(res.retryAfterSec / 60);
          setError(
            lang === 'bn'
              ? `একাধিক ভুল প্রচেষ্টার কারণে লগইন সাময়িকভাবে লক করা হয়েছে। ${mins} মিনিট পর আবার চেষ্টা করুন।`
              : `Too many failed login attempts. Access is locked for ${mins} minute(s).`,
          );
        } else {
          setError(
            res.error ||
              (lang === 'bn' ? 'অ্যাডমিন পাসওয়ার্ড সঠিক নয়।' : 'Invalid admin password.'),
          );
        }
      } else {
        onAuthenticated();
      }
    } catch {
      setError(lang === 'bn' ? 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' : 'Failed to reach server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-8 dark:bg-slate-900">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Shaikh Abdul Baset · Command
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenPublic}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'পাবলিক ওয়েবসাইট' : 'Public Website'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleLang}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'bn' ? 'EN' : 'বাংলা'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <main className="mx-auto my-8 w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
            {envPasswordConfigured ? (
              <Lock className="h-5 w-5" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            )}
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'প্রাইভেট কমান্ড সেন্টার' : 'Private Command Center'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {envPasswordConfigured
                ? lang === 'bn'
                  ? 'সার্ভারের ADMIN_PASSWORD দিয়ে প্রবেশ করুন।'
                  : 'Authenticate with your server ADMIN_PASSWORD.'
                : lang === 'bn'
                  ? 'নিরাপত্তার স্বার্থে ADMIN_PASSWORD কনফিগার করা আবশ্যক।'
                  : 'Server ADMIN_PASSWORD environment variable is required.'}
            </p>
          </div>
        </div>

        {!envPasswordConfigured && (
          <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50/80 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            {lang === 'bn'
              ? 'সার্ভার এনভায়রনমেন্টে ADMIN_PASSWORD সেট করা নেই। কেউ যাতে পাবলিকলি পাসওয়ার্ড সেট করতে না পারে, তাই ব্রাউজার থেকে পাসওয়ার্ড সেটআপ বন্ধ রাখা হয়েছে। আপনার সার্ভার বা Vercel Environment Variables-এ ADMIN_PASSWORD যুক্ত করুন।'
              : 'ADMIN_PASSWORD is not set in server environment variables. Browser-based password claiming is disabled so visitors can never claim access. Add ADMIN_PASSWORD in your environment variables.'}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'অ্যাডমিন পাসওয়ার্ড (ADMIN_PASSWORD)' : 'Admin Password'}
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                disabled={!envPasswordConfigured || loading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  lang === 'bn' ? 'আপনার গোপন পাসওয়ার্ড লিখুন' : 'Enter ADMIN_PASSWORD'
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                aria-label="Toggle password visibility"
                className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !envPasswordConfigured}
            className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
          >
            {loading
              ? lang === 'bn'
                ? 'যাচাই হচ্ছে...'
                : 'Verifying...'
              : lang === 'bn'
                ? 'কমান্ড সেন্টারে প্রবেশ করুন'
                : 'Unlock Command Center'}
          </button>
        </form>
      </main>

      <div className="mx-auto w-full max-w-md text-center text-xs text-slate-500 dark:text-slate-400">
        {lang === 'bn'
          ? '১৫ মিনিট নিষ্ক্রিয় থাকলে সেশন স্বয়ংক্রিয়ভাবে লক হয়ে যাবে'
          : 'Protected by Brute-Force Lockout & 15-Minute Inactivity Auto-Lock'}
      </div>
    </div>
  );
};
