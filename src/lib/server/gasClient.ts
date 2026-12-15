import type {
  PublicExperienceItem,
  PublicGalleryItem,
  PublicNoteItem,
  PublicProjectItem,
  PublicRoadmapItem,
  WritingItem,
} from '@/types/lifeos';

export interface GasConfigStatus {
  configured: boolean;
  missing: string[];
  urlValid: boolean;
}

export interface PublicBundleData {
  publicProfile: Record<string, string>;
  publicProjects: PublicProjectItem[];
  publicExperience: PublicExperienceItem[];
  writings: WritingItem[];
  publicRoadmaps: PublicRoadmapItem[];
  publicNotes: PublicNoteItem[];
  publicGallery: PublicGalleryItem[];
}

function scrubPublicMentionText(text: string): string {
  if (!text) return '';
  return String(text).replace(
    /\[\[([a-z_]+):([^|\]]+)\|([^\]]+)\]\]/gi,
    (_m, type: string, _id: string, label: string) => {
      const lower = String(type || '').toLowerCase();
      if (lower === 'date') return label;
      if (lower === 'finance' || lower === 'contact') return '[Private Reference]';
      return label;
    },
  );
}

const ALLOWED_GAS_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

const g = globalThis as typeof globalThis & {
  __lifeosPublicCache?: { expiresAt: number; data: PublicBundleData } | null;
};

export function validateGasUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_GAS_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export function getGasConfigStatus(): GasConfigStatus {
  const url = (process.env.APPS_SCRIPT_URL || '').trim();
  const secret = (process.env.APPS_SCRIPT_SECRET || '').trim();
  const missing: string[] = [];
  if (!url) missing.push('APPS_SCRIPT_URL');
  if (!secret) missing.push('APPS_SCRIPT_SECRET');
  const urlValid = url ? validateGasUrl(url) : false;
  return {
    configured: missing.length === 0 && urlValid,
    missing,
    urlValid,
  };
}

export function invalidatePublicBundleCache(): void {
  g.__lifeosPublicCache = null;
}

export function getCachedPublicBundle(): PublicBundleData | null {
  const cache = g.__lifeosPublicCache;
  if (!cache) return null;
  if (Date.now() > cache.expiresAt) {
    g.__lifeosPublicCache = null;
    return null;
  }
  return cache.data;
}

export function setCachedPublicBundle(data: PublicBundleData): void {
  g.__lifeosPublicCache = {
    expiresAt: Date.now() + 30_000,
    data,
  };
}

export async function callAppsScript<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<{
  ok: boolean;
  data?: T;
  notConfigured?: boolean;
  missing?: string[];
  error?: string;
  [key: string]: unknown;
}> {
  const status = getGasConfigStatus();
  if (!status.configured) {
    return {
      ok: false,
      notConfigured: true,
      missing: status.missing,
      error:
        !status.urlValid && status.missing.length === 0
          ? 'Invalid APPS_SCRIPT_URL: must be an https://script.google.com/... Web App URL'
          : `Missing server configuration: ${status.missing.join(', ')}`,
    };
  }

  const url = process.env.APPS_SCRIPT_URL!.trim();
  const secret = process.env.APPS_SCRIPT_SECRET!.trim();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        secret,
        action,
        payload,
      }),
      redirect: 'follow',
      signal: controller.signal,
      cache: 'no-store',
    });

    const text = await response.text();
    const trimmed = text.trim();

    if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) {
      return {
        ok: false,
        error:
          'Google Apps Script returned an HTML login page instead of JSON. Please verify your Web App deployment is set to "Execute as: Me" and "Who has access: Anyone".',
      };
    }

    return JSON.parse(trimmed) as { ok: boolean; data?: T; error?: string };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to connect to Google Apps Script';
    return {
      ok: false,
      error: `Apps Script proxy error: ${msg}`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

const EMPTY_PUBLIC_BUNDLE: PublicBundleData = {
  publicProfile: {},
  publicProjects: [],
  publicExperience: [],
  writings: [],
  publicRoadmaps: [],
  publicNotes: [],
  publicGallery: [],
};

export async function getPublicShowcaseBundle(): Promise<{
  ok: boolean;
  configured: boolean;
  cached?: boolean;
  data: PublicBundleData;
}> {
  const gasStatus = getGasConfigStatus();
  if (!gasStatus.configured) {
    return {
      ok: true,
      configured: false,
      data: EMPTY_PUBLIC_BUNDLE,
    };
  }

  const cached = getCachedPublicBundle();
  if (cached) {
    return { ok: true, configured: true, cached: true, data: cached };
  }

  const result = await callAppsScript<Partial<PublicBundleData>>('getPublicBundle', {});
  if (!result.ok || !result.data) {
    // Never leak internal Apps Script errors to public visitors
    return {
      ok: true,
      configured: false,
      data: EMPTY_PUBLIC_BUNDLE,
    };
  }

  const rawRoadmaps = Array.isArray(result.data.publicRoadmaps) ? result.data.publicRoadmaps : [];
  const rawNotes = Array.isArray(result.data.publicNotes) ? result.data.publicNotes : [];
  const rawGallery = Array.isArray(result.data.publicGallery) ? result.data.publicGallery : [];

  const normalized: PublicBundleData = {
    publicProfile: result.data.publicProfile || {},
    publicProjects: Array.isArray(result.data.publicProjects) ? result.data.publicProjects : [],
    publicExperience: Array.isArray(result.data.publicExperience)
      ? result.data.publicExperience
      : [],
    writings: Array.isArray(result.data.writings) ? result.data.writings : [],
    publicRoadmaps: rawRoadmaps.map((item) => ({
      ...item,
      summary: scrubPublicMentionText(item.summary || ''),
    })),
    publicNotes: rawNotes.map((note) => ({
      ...note,
      content: scrubPublicMentionText(note.content || ''),
    })),
    publicGallery: rawGallery,
  };

  setCachedPublicBundle(normalized);
  return { ok: true, configured: true, cached: false, data: normalized };
}
