import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { callAppsScript, getGasConfigStatus } from '@/lib/server/gasClient';

interface RateLimitBucket {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number;
}

interface AuthGlobalState {
  runtimeFallbackSecret: string;
  rateLimitMap: Map<string, RateLimitBucket>;
  stepUpRateLimitMap: Map<string, RateLimitBucket>;
  sessionEpoch: string;
  securityPinHash: string;
  securityStateFetchedAt: number;
}

const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours max session token lifetime
const STEP_UP_TTL_MS = 5 * 60 * 1000; // 5 minutes step-up elevation window
const SECURITY_STATE_CACHE_MS = 20 * 1000; // 20s cache

const g = globalThis as typeof globalThis & { __lifeosAuthState?: AuthGlobalState };
if (!g.__lifeosAuthState) {
  g.__lifeosAuthState = {
    runtimeFallbackSecret: crypto.randomBytes(32).toString('hex'),
    rateLimitMap: new Map<string, RateLimitBucket>(),
    stepUpRateLimitMap: new Map<string, RateLimitBucket>(),
    sessionEpoch: '1',
    securityPinHash: '',
    securityStateFetchedAt: 0,
  };
}

const state = g.__lifeosAuthState;

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  const envSeed = `${process.env.ADMIN_PASSWORD || ''}:${process.env.APPS_SCRIPT_SECRET || ''}`;
  if (envSeed !== ':') {
    return crypto
      .createHmac('sha256', 'lifeos-derived-session-key')
      .update(envSeed)
      .digest('hex');
  }
  return state.runtimeFallbackSecret;
}

export function isEnvPasswordConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim() || 'unknown';
  }
  return req.headers.get('x-real-ip') || 'unknown';
}

function checkBucketRateLimit(
  map: Map<string, RateLimitBucket>,
  ip: string,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = map.get(ip);
  if (!bucket) return { allowed: true, retryAfterSec: 0 };

  if (bucket.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((bucket.lockedUntil - now) / 1000),
    };
  }

  if (now - bucket.firstFailureAt > WINDOW_MS) {
    map.delete(ip);
    return { allowed: true, retryAfterSec: 0 };
  }

  return { allowed: true, retryAfterSec: 0 };
}

function recordBucketFailure(
  map: Map<string, RateLimitBucket>,
  ip: string,
): { locked: boolean; retryAfterSec: number; remaining: number } {
  const now = Date.now();
  const existing = map.get(ip);

  if (!existing || now - existing.firstFailureAt > WINDOW_MS) {
    map.set(ip, {
      failures: 1,
      firstFailureAt: now,
      lockedUntil: 0,
    });
    return { locked: false, retryAfterSec: 0, remaining: MAX_FAILED_ATTEMPTS - 1 };
  }

  existing.failures += 1;
  if (existing.failures >= MAX_FAILED_ATTEMPTS) {
    existing.lockedUntil = now + LOCKOUT_MS;
    map.set(ip, existing);
    return {
      locked: true,
      retryAfterSec: Math.ceil(LOCKOUT_MS / 1000),
      remaining: 0,
    };
  }

  map.set(ip, existing);
  return {
    locked: false,
    retryAfterSec: 0,
    remaining: Math.max(0, MAX_FAILED_ATTEMPTS - existing.failures),
  };
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  return checkBucketRateLimit(state.rateLimitMap, ip);
}

export function recordFailedLogin(ip: string): {
  locked: boolean;
  retryAfterSec: number;
  remaining: number;
} {
  return recordBucketFailure(state.rateLimitMap, ip);
}

export function clearFailedLogins(ip: string): void {
  state.rateLimitMap.delete(ip);
}

export function checkStepUpRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  return checkBucketRateLimit(state.stepUpRateLimitMap, ip);
}

export function recordFailedStepUp(ip: string): {
  locked: boolean;
  retryAfterSec: number;
  remaining: number;
} {
  return recordBucketFailure(state.stepUpRateLimitMap, ip);
}

export function clearFailedStepUp(ip: string): void {
  state.stepUpRateLimitMap.delete(ip);
}

export function verifyAdminPassword(password: string): boolean {
  if (!password || !isEnvPasswordConfigured()) {
    return false;
  }

  const expected = process.env.ADMIN_PASSWORD!.trim();
  const expectedDigest = crypto.createHash('sha256').update(expected).digest();
  const actualDigest = crypto.createHash('sha256').update(password).digest();
  return crypto.timingSafeEqual(expectedDigest, actualDigest);
}

export function hashSecurityPin(pin: string): string {
  if (!/^\d{6}$/.test(pin)) {
    throw new Error('Security PIN must be exactly 6 digits.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecurityPinHash(pin: string, storedHash: string): boolean {
  if (!/^\d{6}$/.test(pin) || !storedHash || !storedHash.includes(':')) {
    return false;
  }
  const [salt, hashHex] = storedHash.split(':');
  if (!salt || !hashHex) return false;
  try {
    const derived = crypto.scryptSync(pin, salt, 32);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export async function syncSecurityStateFromGas(force = false): Promise<{
  sessionEpoch: string;
  securityPinHash: string;
  hasPin: boolean;
}> {
  const now = Date.now();
  if (!force && state.securityStateFetchedAt > 0 && now - state.securityStateFetchedAt < SECURITY_STATE_CACHE_MS) {
    return {
      sessionEpoch: state.sessionEpoch,
      securityPinHash: state.securityPinHash,
      hasPin: Boolean(state.securityPinHash),
    };
  }

  if (!getGasConfigStatus().configured) {
    return {
      sessionEpoch: state.sessionEpoch,
      securityPinHash: state.securityPinHash,
      hasPin: Boolean(state.securityPinHash),
    };
  }

  try {
    const res = await callAppsScript('getSecurityState', {});
    if (res.ok) {
      const epoch = typeof res.sessionEpoch === 'string' && res.sessionEpoch.trim() ? res.sessionEpoch.trim() : '1';
      const pinHash = typeof res.securityPinHash === 'string' ? res.securityPinHash.trim() : '';
      state.sessionEpoch = epoch;
      state.securityPinHash = pinHash;
      state.securityStateFetchedAt = Date.now();
    }
  } catch {
    // retain last known server state on transient network failure
  }

  return {
    sessionEpoch: state.sessionEpoch,
    securityPinHash: state.securityPinHash,
    hasPin: Boolean(state.securityPinHash),
  };
}

export function updateCachedSecurityState(patch: {
  sessionEpoch?: string;
  securityPinHash?: string;
}): void {
  if (patch.sessionEpoch !== undefined) {
    state.sessionEpoch = patch.sessionEpoch;
  }
  if (patch.securityPinHash !== undefined) {
    state.securityPinHash = patch.securityPinHash;
  }
  state.securityStateFetchedAt = Date.now();
}

export function issueSessionToken(epoch?: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const activeEpoch = epoch || state.sessionEpoch || '1';
  const payload = Buffer.from(
    JSON.stringify({
      sub: 'admin',
      epoch: activeEpoch,
      iat: Date.now(),
      exp: expiresAt,
      nonce: crypto.randomBytes(12).toString('hex'),
    }),
  ).toString('base64url');

  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  return { token: `${payload}.${signature}`, expiresAt };
}

export function issueStepUpToken(epoch?: string): { stepUpToken: string; expiresAt: number } {
  const expiresAt = Date.now() + STEP_UP_TTL_MS;
  const activeEpoch = epoch || state.sessionEpoch || '1';
  const payload = Buffer.from(
    JSON.stringify({
      sub: 'admin',
      scope: 'stepup',
      epoch: activeEpoch,
      iat: Date.now(),
      exp: expiresAt,
      nonce: crypto.randomBytes(12).toString('hex'),
    }),
  ).toString('base64url');

  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  return { stepUpToken: `${payload}.${signature}`, expiresAt };
}

function verifySignedToken(
  token: string,
  expectedScope?: string,
  expectedEpoch?: string,
): boolean {
  if (!token || !token.includes('.')) return false;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return false;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      sub?: string;
      scope?: string;
      epoch?: string;
      exp?: number;
    };
    if (decoded.sub !== 'admin' || typeof decoded.exp !== 'number') {
      return false;
    }
    if (expectedScope && decoded.scope !== expectedScope) {
      return false;
    }
    if (!expectedScope && decoded.scope === 'stepup') {
      return false;
    }
    if (expectedEpoch && decoded.epoch && decoded.epoch !== expectedEpoch) {
      return false;
    }
    return decoded.exp > Date.now();
  } catch {
    return false;
  }
}

export function verifySessionToken(token: string, expectedEpoch?: string): boolean {
  return verifySignedToken(token, undefined, expectedEpoch);
}

export function verifyBearerRequest(req: NextRequest): boolean {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  return verifySessionToken(token, state.sessionEpoch);
}

export async function verifyBearerRequestAsync(req: NextRequest): Promise<boolean> {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const sec = await syncSecurityStateFromGas();
  return verifySessionToken(token, sec.sessionEpoch);
}

export async function verifyStepUpRequestAsync(req: NextRequest): Promise<boolean> {
  const token = (req.headers.get('x-stepup-token') || '').trim();
  if (!token) return false;
  const sec = await syncSecurityStateFromGas();
  return verifySignedToken(token, 'stepup', sec.sessionEpoch);
}

export async function logSecurityEvent(params: {
  event_type: string;
  ip_address: string;
  target: string;
  status: 'success' | 'failed' | 'locked' | 'info' | 'warning';
  details: string;
}): Promise<void> {
  if (!getGasConfigStatus().configured) return;
  try {
    await callAppsScript('appendAuditLog', {
      timestamp: new Date().toISOString(),
      event_type: params.event_type,
      actor: 'admin',
      ip_address: params.ip_address,
      target: params.target,
      status: params.status,
      details: params.details,
    });
  } catch {
    // non-fatal audit logging failure
  }
}
