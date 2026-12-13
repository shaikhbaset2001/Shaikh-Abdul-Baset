import React, { useEffect, useState } from 'react';
import { AlertTriangle, Lock, ShieldCheck, X } from 'lucide-react';
import { verifyStepUp } from '../lib/api';
import type { LangMode } from '../types/lifeos';

interface StepUpModalProps {
  open: boolean;
  lang: LangMode;
  hasPin: boolean;
  requireAuth: boolean;
  title: string;
  description: string;
  actionLabel: string;
  confirmPhrase?: string;
  dangerMode?: boolean;
  onClose: () => void;
  onVerified: () => void;
}

export const StepUpModal: React.FC<StepUpModalProps> = ({
  open,
  lang,
  hasPin,
  requireAuth,
  title,
  description,
  actionLabel,
  confirmPhrase,
  dangerMode = false,
  onClose,
  onVerified,
}) => {
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [typedPhrase, setTypedPhrase] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (open) {
      setPassword('');
      setPin('');
      setTypedPhrase('');
      setErrorMsg('');
    }
  }, [open]);

  if (!open) return null;

  const phraseMatched = !confirmPhrase || typedPhrase.trim() === confirmPhrase.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!phraseMatched) {
      setErrorMsg(
        lang === 'bn'
          ? `নিশ্চিত করতে হুবহু "${confirmPhrase}" লিখুন।`
          : `Please type "${confirmPhrase}" exactly to confirm.`,
      );
      return;
    }

    if (!requireAuth) {
      onVerified();
      return;
    }

    if (!password) {
      setErrorMsg(lang === 'bn' ? 'অ্যাডমিন পাসওয়ার্ড লিখুন।' : 'Administrator password is required.');
      return;
    }
    if (hasPin && !/^\d{6}$/.test(pin.trim())) {
      setErrorMsg(
        lang === 'bn' ? '৬-ডিজিটের সিকিউরিটি পিন লিখুন।' : 'Enter your 6-digit security PIN.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyStepUp({
        password,
        pin: pin.trim(),
        actionLabel,
      });
      if (!res.ok) {
        setErrorMsg(res.error || (lang === 'bn' ? 'যাচাই ব্যর্থ হয়েছে।' : 'Verification failed.'));
        return;
      }
      onVerified();
    } catch {
      setErrorMsg(lang === 'bn' ? 'নেটওয়ার্ক ত্রুটি।' : 'Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                dangerMode
                  ? 'border-red-200 bg-red-50 text-red-600 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400'
                  : 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-900/60 dark:bg-teal-950/50 dark:text-teal-400'
              }`}
            >
              {dangerMode ? <AlertTriangle className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'উচ্চ-সুরক্ষা স্টেপ-আপ ভেরিফিকেশন'
                  : 'High-Security Step-Up Verification'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {description}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {requireAuth ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'অ্যাডমিন পাসওয়ার্ড (ADMIN_PASSWORD)' : 'Administrator Password'}
                </label>
                <input
                  type="password"
                  autoFocus
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              {hasPin && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? '৬-ডিজিট সিকিউরিটি পিন (PIN)' : '6-Digit Security PIN'}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D+/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tracking-widest text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'যাচাই সম্পন্ন হলে পরবর্তী ৫ মিনিট অন্যান্য গুরুত্বপূর্ণ কাজের জন্য পুনরায় পাসওয়ার্ড লাগবে না।'
                  : 'Once verified, your elevated session remains unlocked for 5 minutes.'}
              </p>
            </>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>
                {lang === 'bn'
                  ? '৫-মিনিট স্টেপ-আপ সেশন সক্রিয় রয়েছে।'
                  : '5-minute step-up authorization is active.'}
              </span>
            </div>
          )}

          {confirmPhrase && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn'
                  ? `নিশ্চিত করতে নিচে "${confirmPhrase}" লিখুন:`
                  : `Type "${confirmPhrase}" below to confirm:`}
              </label>
              <input
                type="text"
                required
                autoFocus={!requireAuth}
                value={typedPhrase}
                onChange={(e) => setTypedPhrase(e.target.value)}
                placeholder={confirmPhrase}
                className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-red-800 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting || !phraseMatched}
              className={`rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer ${
                dangerMode
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600'
              }`}
            >
              {submitting
                ? lang === 'bn'
                  ? 'যাচাই হচ্ছে...'
                  : 'Verifying...'
                : dangerMode
                  ? lang === 'bn'
                    ? 'নিশ্চিত ও কার্যকর করুন'
                    : 'Confirm & Execute'
                  : lang === 'bn'
                    ? 'যাচাই ও সংরক্ষণ'
                    : 'Verify & Proceed'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
