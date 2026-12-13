import type { AuthStatusResponse, LifeOSBundle } from '../types/lifeos';

let memoryToken: string | null = null;
let memoryStepUpToken: string | null = null;
let memoryStepUpExpiresAt = 0;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
  if (!token) {
    clearStepUpToken();
  }
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setStepUpToken(token: string | null, expiresAt = 0): void {
  memoryStepUpToken = token;
  memoryStepUpExpiresAt = expiresAt;
}

export function clearStepUpToken(): void {
  memoryStepUpToken = null;
  memoryStepUpExpiresAt = 0;
}

export function isStepUpActive(): boolean {
  if (!memoryStepUpToken) return false;
  if (Date.now() >= memoryStepUpExpiresAt - 3000) {
    clearStepUpToken();
    return false;
  }
  return true;
}

export function getStepUpRemainingSeconds(): number {
  if (!isStepUpActive()) return 0;
  return Math.max(0, Math.ceil((memoryStepUpExpiresAt - Date.now()) / 1000));
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (isStepUpActive() && memoryStepUpToken) {
    headers.set('X-StepUp-Token', memoryStepUpToken);
  }

  const res = await fetch(url, { ...options, headers });
  const data = (await res.json()) as T & {
    ok?: boolean;
    error?: string;
    stepUpRequired?: boolean;
  };
  if (res.status === 401) {
    setAuthToken(null);
  }
  if (res.status === 403 && data.stepUpRequired) {
    clearStepUpToken();
  }
  return data;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  return requestJson<AuthStatusResponse>('/api/auth/status');
}

export async function loginAdmin(
  password: string,
): Promise<{
  ok: boolean;
  token?: string;
  hasPin?: boolean;
  error?: string;
  locked?: boolean;
  retryAfterSec?: number;
  remainingAttempts?: number;
}> {
  const res = await requestJson<{
    ok: boolean;
    token?: string;
    hasPin?: boolean;
    error?: string;
    locked?: boolean;
    retryAfterSec?: number;
    remainingAttempts?: number;
  }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
  if (res.ok && res.token) {
    setAuthToken(res.token);
  }
  return res;
}

export async function verifyStepUp(payload: {
  password: string;
  pin?: string;
  actionLabel?: string;
}): Promise<{
  ok: boolean;
  stepUpToken?: string;
  expiresAt?: number;
  error?: string;
  locked?: boolean;
  retryAfterSec?: number;
  remainingAttempts?: number;
}> {
  const res = await requestJson<{
    ok: boolean;
    stepUpToken?: string;
    expiresAt?: number;
    error?: string;
    locked?: boolean;
    retryAfterSec?: number;
    remainingAttempts?: number;
  }>('/api/auth/step-up', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res.ok && res.stepUpToken) {
    setStepUpToken(res.stepUpToken, res.expiresAt || Date.now() + 5 * 60 * 1000);
  }
  return res;
}

export async function manageSecurityControl(payload: {
  action: 'setPin' | 'removePin' | 'revokeAllSessions' | 'authorizeExport';
  password?: string;
  currentPin?: string;
  newPin?: string;
  exportKind?: string;
}): Promise<{
  ok: boolean;
  hasPin?: boolean;
  revoked?: boolean;
  authorized?: boolean;
  stepUpRequired?: boolean;
  error?: string;
}> {
  return requestJson('/api/auth/security', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchAppsScriptTemplate(): Promise<{ ok: boolean; code?: string; error?: string }> {
  return requestJson<{ ok: boolean; code?: string; error?: string }>('/api/setup/apps-script');
}

export async function callGas<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<{
  ok: boolean;
  data?: T;
  notConfigured?: boolean;
  missing?: string[];
  stepUpRequired?: boolean;
  error?: string;
  [key: string]: unknown;
}> {
  return requestJson('/api/gas', {
    method: 'POST',
    body: JSON.stringify({ action, payload }),
  });
}

export async function bootstrapLifeOS(): Promise<{
  ok: boolean;
  data?: LifeOSBundle;
  notConfigured?: boolean;
  missing?: string[];
  error?: string;
}> {
  return callGas<LifeOSBundle>('bootstrap');
}

export async function fetchPublicShowcase(): Promise<{
  ok: boolean;
  configured?: boolean;
  data?: {
    publicProfile: Record<string, string>;
    publicProjects: LifeOSBundle['publicProjects'];
    publicExperience: LifeOSBundle['publicExperience'];
    writings: LifeOSBundle['writings'];
  };
  error?: string;
}> {
  return requestJson('/api/public');
}
